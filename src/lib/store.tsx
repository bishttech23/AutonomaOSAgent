import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  canTransitionApproval,
  createIdempotencyKey,
  evaluatePolicyGate,
} from './policyEngine';
import { createInitialWorkspaceState } from './seedData';
import { makeSafeId } from './utils';
import type {
  AgentActionPlan,
  AgentRole,
  ApprovalItem,
  AuditLogEntry,
  AutomationItem,
  BusinessOsState,
  CommercialDoc,
  CrmEntity,
  DeliveryItem,
  EngagementItem,
  ModuleId,
  RiskLevel,
  WorkspaceSettings,
} from '../types/os';

export interface ServerCapabilities {
  geminiConfigured: boolean;
  stripeConfigured: boolean;
  stripeWebhookConfigured: boolean;
  razorpayConfigured: boolean;
  razorpayWebhookConfigured: boolean;
  firebaseProjectId: string;
  model: string;
}

interface ToastNotification {
  id: string;
  title: string;
  detail?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

interface BusinessOsContextValue {
  state: BusinessOsState;
  user: User | null;
  authReady: boolean;
  syncMode: 'cloud' | 'workspace_preview';
  capabilities: ServerCapabilities | null;
  activeModule: ModuleId;
  setActiveModule: (module: ModuleId) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toasts: ToastNotification[];
  dismissToast: (id: string) => void;
  notify: (title: string, detail?: string, tone?: ToastNotification['tone']) => void;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  signInWithEmail: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName: string,
    companyName: string
  ) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signOutUser: () => Promise<void>;
  // Domain mutations
  addCrmEntity: (
    item: Omit<CrmEntity, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<CrmEntity>;
  updateCrmEntity: (id: string, patch: Partial<CrmEntity>) => Promise<void>;
  qualifyLeadToDeal: (leadId: string) => Promise<void>;
  addCommercialDoc: (
    item: Omit<CommercialDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<CommercialDoc>;
  updateCommercialDoc: (id: string, patch: Partial<CommercialDoc>) => Promise<void>;
  acceptProposalAndProvision: (proposalId: string) => Promise<void>;
  createPaymentSession: (
    invoiceId: string,
    provider: 'stripe' | 'razorpay'
  ) => Promise<{ ok: boolean; checkoutUrl?: string; message: string }>;
  addDeliveryItem: (
    item: Omit<DeliveryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<DeliveryItem>;
  updateDeliveryItem: (id: string, patch: Partial<DeliveryItem>) => Promise<void>;
  addEngagementItem: (
    item: Omit<EngagementItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<EngagementItem>;
  updateEngagementItem: (id: string, patch: Partial<EngagementItem>) => Promise<void>;
  addAutomationItem: (
    item: Omit<AutomationItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<AutomationItem>;
  updateAutomationItem: (id: string, patch: Partial<AutomationItem>) => Promise<void>;
  deleteRecord: (
    col: 'crmEntities' | 'commercialDocs' | 'deliveryItems' | 'engagementItems' | 'automationItems',
    id: string,
    label: string
  ) => Promise<void>;
  reviewApproval: (approvalId: string, decision: 'approved' | 'rejected') => Promise<void>;
  queueApproval: (
    item: Omit<ApprovalItem, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
  ) => Promise<ApprovalItem>;
  updateWorkspaceSettings: (patch: Partial<WorkspaceSettings>) => Promise<void>;
  executeAiAgent: (agentRole: AgentRole, directive: string) => Promise<{
    ok: boolean;
    plan?: AgentActionPlan;
    error?: string;
    blocked?: boolean;
  }>;
  exportWorkspaceJson: () => string;
  resetDemoWorkspace: () => void;
}

const BusinessOsContext = createContext<BusinessOsContextValue | null>(null);

function stripUndefined<T extends object>(obj: T): T {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  ) as T;
}

export function BusinessOsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<BusinessOsState>(() =>
    createInitialWorkspaceState('local_session')
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncMode, setSyncMode] = useState<'cloud' | 'workspace_preview'>('workspace_preview');
  const pendingCompanyNameRef = useRef<string>('');
  const [capabilities, setCapabilities] = useState<ServerCapabilities | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [darkMode, setDarkMode] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, detail?: string, tone: ToastNotification['tone'] = 'info') => {
      const id = makeSafeId('toast');
      setToasts((prev) => [{ id, title, detail, tone }, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  // Fetch honest server integration capabilities
  useEffect(() => {
    let active = true;
    fetch('/api/system/capabilities')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerCapabilities | null) => {
        if (active && data) {
          setCapabilities(data);
        }
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      active = false;
    };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setSyncMode('workspace_preview');
      }
    });
    return unsubscribe;
  }, []);

  // Bootstrap and subscribe to multi-tenant Firestore collections when user is signed in
  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    const uid = user.uid;
    const workspaceRef = doc(db, 'workspaces', uid);
    let cancelled = false;
    const unsubs: Array<() => void> = [];

    async function bootstrapAndSubscribe() {
      try {
        const wsSnap = await getDoc(workspaceRef);
        if (!wsSnap.exists()) {
          const companyName =
            pendingCompanyNameRef.current.trim() ||
            (user!.displayName ? `${user!.displayName}'s Workspace` : 'My Business Workspace');
          pendingCompanyNameRef.current = '';
          const seeded = createInitialWorkspaceState(uid, {
            companyName,
            ownerName: user!.displayName || 'Workspace Owner',
            ownerEmail: user!.email || '',
          });
          const nowIso = new Date().toISOString();
          const batch = writeBatch(db);

          batch.set(doc(db, 'users', uid), {
            uid,
            email: user!.email || 'owner@autonomaos.app',
            displayName: (user!.displayName || 'Workspace Owner').slice(0, 120),
            role: 'owner',
            workspaceId: uid,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          batch.set(workspaceRef, seeded.workspace);

          for (const item of seeded.crmEntities) {
            batch.set(doc(db, 'workspaces', uid, 'crmEntities', item.id), stripUndefined(item));
          }
          for (const item of seeded.commercialDocs) {
            batch.set(doc(db, 'workspaces', uid, 'commercialDocs', item.id), stripUndefined(item));
          }
          for (const item of seeded.deliveryItems) {
            batch.set(doc(db, 'workspaces', uid, 'deliveryItems', item.id), stripUndefined(item));
          }
          for (const item of seeded.engagementItems) {
            batch.set(doc(db, 'workspaces', uid, 'engagementItems', item.id), stripUndefined(item));
          }
          for (const item of seeded.automationItems) {
            batch.set(doc(db, 'workspaces', uid, 'automationItems', item.id), stripUndefined(item));
          }
          for (const item of seeded.approvals) {
            batch.set(doc(db, 'workspaces', uid, 'approvals', item.id), stripUndefined(item));
          }
          for (const item of seeded.auditLogs) {
            batch.set(doc(db, 'workspaces', uid, 'auditLogs', item.id), stripUndefined(item));
          }

          await batch.commit();
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.WRITE, `workspaces/${uid}`);
        }
        return;
      }

      if (cancelled) return;
      setSyncMode('cloud');

      unsubs.push(
        onSnapshot(
          workspaceRef,
          (snap) => {
            if (snap.exists()) {
              setState((prev) => ({ ...prev, workspace: snap.data() as WorkspaceSettings }));
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `workspaces/${uid}`)
        )
      );

      const subcollections = [
        'crmEntities',
        'commercialDocs',
        'deliveryItems',
        'engagementItems',
        'automationItems',
        'approvals',
        'auditLogs',
      ] as const;

      for (const sub of subcollections) {
        const colPath = `workspaces/${uid}/${sub}`;
        const q = query(collection(db, colPath), where('ownerId', '==', uid));
        unsubs.push(
          onSnapshot(
            q,
            (snap) => {
              const rows = snap.docs
                .map((d) => d.data())
                .sort((a, b) =>
                  String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
                );
              setState((prev) => ({ ...prev, [sub]: rows }));
            },
            (err) => handleFirestoreError(err, OperationType.LIST, colPath)
          )
        );
      }
    }

    void bootstrapAndSubscribe();
    return () => {
      cancelled = true;
      for (const unsub of unsubs) unsub();
    };
  }, [authReady, user]);

  const ownerId = user?.uid ?? 'local_session';
  const actorLabel = user?.displayName || user?.email || 'Workspace Owner';

  const appendAuditLog = useCallback(
    async (entry: Omit<AuditLogEntry, 'id' | 'ownerId' | 'createdAt'>) => {
      const fullEntry: AuditLogEntry = {
        ...entry,
        id: makeSafeId('audit'),
        ownerId,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        auditLogs: [fullEntry, ...prev.auditLogs],
      }));
      if (syncMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/auditLogs/${fullEntry.id}`;
        try {
          await setDoc(doc(db, path), fullEntry);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      }
    },
    [ownerId, syncMode, user]
  );

  const persistCollectionDoc = useCallback(
    async (
      col:
        | 'crmEntities'
        | 'commercialDocs'
        | 'deliveryItems'
        | 'engagementItems'
        | 'automationItems'
        | 'approvals',
      id: string,
      payload: Record<string, unknown>,
      mode: 'create' | 'update'
    ) => {
      if (syncMode !== 'cloud' || !user) return;
      const path = `workspaces/${user.uid}/${col}/${id}`;
      try {
        if (mode === 'create') {
          await setDoc(doc(db, path), stripUndefined(payload));
        } else {
          await updateDoc(doc(db, path), stripUndefined(payload));
        }
      } catch (err) {
        handleFirestoreError(
          err,
          mode === 'create' ? OperationType.CREATE : OperationType.UPDATE,
          path
        );
      }
    },
    [syncMode, user]
  );

  const formatAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/email-already-in-use') return 'An account with this email already exists. Please sign in instead.';
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Invalid email or password. Please check your credentials and try again.';
    }
    if (code === 'auth/weak-password') return 'Password must be at least 6 characters long.';
    if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
    if (code === 'auth/operation-not-allowed') {
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Continue with Google right now or enable Email/Password in Firebase Console.';
    }
    if (code === 'auth/unauthorized-domain') {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'your-domain.vercel.app';
      return `Domain "${host}" is not authorized in Firebase yet. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
    }
    if (code === 'auth/popup-closed-by-user') return 'Sign-in popup was closed before completing.';
    return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  };

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify('Signed in with Google', 'Multi-tenant Firestore cloud sync is active.', 'success');
      return { ok: true };
    } catch (err) {
      const msg = formatAuthError(err);
      notify('Sign-in failed', msg, 'error');
      return { ok: false, error: msg };
    }
  }, [notify]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        notify('Signed in', 'Connected to your encrypted Firestore workspace.', 'success');
        return { ok: true };
      } catch (err) {
        const msg = formatAuthError(err);
        notify('Sign-in failed', msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [notify]
  );

  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName: string, companyName: string) => {
      try {
        pendingCompanyNameRef.current = companyName.trim() || 'My Business Workspace';
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 120) });
        }
        notify('Workspace created', 'Your clean multi-tenant Firestore workspace is ready.', 'success');
        return { ok: true };
      } catch (err) {
        pendingCompanyNameRef.current = '';
        const msg = formatAuthError(err);
        notify('Account creation failed', msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [notify]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      try {
        await sendPasswordResetEmail(auth, email.trim());
        notify('Reset email sent', 'Check your inbox for password reset instructions.', 'success');
        return { ok: true };
      } catch (err) {
        const msg = formatAuthError(err);
        notify('Reset failed', msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [notify]
  );

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setState(createInitialWorkspaceState('local_session'));
    notify('Signed out', 'Your session has been closed safely.', 'info');
  }, [notify]);

  const addCrmEntity = useCallback(
    async (item: Omit<CrmEntity, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: CrmEntity = {
        ...item,
        id: makeSafeId(item.entityType),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, crmEntities: [record, ...prev.crmEntities] }));
      await persistCollectionDoc('crmEntities', record.id, record as unknown as Record<string, unknown>, 'create');
      await appendAuditLog({
        actor: actorLabel,
        actorType: 'human',
        action: `Created ${record.entityType}: ${record.company}`,
        targetModule: record.entityType === 'lead' ? 'leads' : record.entityType === 'deal' ? 'pipeline' : 'crm',
        riskLevel: 'low',
        outcome: 'executed',
        details: `${record.title} ($${record.value.toLocaleString()})`,
      });
      return record;
    },
    [actorLabel, appendAuditLog, ownerId, persistCollectionDoc]
  );

  const updateCrmEntity = useCallback(
    async (id: string, patch: Partial<CrmEntity>) => {
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        crmEntities: prev.crmEntities.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt } : item
        ),
      }));
      await persistCollectionDoc('crmEntities', id, { ...patch, updatedAt }, 'update');
    },
    [persistCollectionDoc]
  );

  const qualifyLeadToDeal = useCallback(
    async (leadId: string) => {
      const lead = state.crmEntities.find((e) => e.id === leadId);
      if (!lead) return;
      await updateCrmEntity(leadId, { status: 'converted', score: Math.max(85, lead.score ?? 85) });
      const deal = await addCrmEntity({
        entityType: 'deal',
        title: lead.title,
        company: lead.company,
        contactName: lead.contactName,
        contactEmail: lead.contactEmail,
        status: 'discovery',
        value: lead.value,
        score: Math.max(85, lead.score ?? 85),
        source: lead.source || 'Qualified Lead',
        assignedAgent: 'sales',
        nextActionDate: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
        notes: `Promoted from Lead ${lead.id}. ${lead.notes || ''}`.trim(),
      });
      notify(
        'Lead qualified to Sales Pipeline',
        `${deal.company} (${deal.title}) added to Discovery stage.`,
        'success'
      );
    },
    [addCrmEntity, notify, state.crmEntities, updateCrmEntity]
  );

  const queueApproval = useCallback(
    async (item: Omit<ApprovalItem, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const approval: ApprovalItem = {
        ...item,
        id: makeSafeId('appr'),
        ownerId,
        status: item.riskLevel === 'critical' ? 'escalated' : 'pending',
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, approvals: [approval, ...prev.approvals] }));
      await persistCollectionDoc(
        'approvals',
        approval.id,
        approval as unknown as Record<string, unknown>,
        'create'
      );
      await appendAuditLog({
        actor: `${item.agentRole.toUpperCase()} Agent`,
        actorType: 'agent',
        action: `Queued human approval: ${item.title}`,
        targetModule: 'deliverables',
        riskLevel: item.riskLevel,
        outcome: 'queued_approval',
        details: item.rationale,
      });
      return approval;
    },
    [appendAuditLog, ownerId, persistCollectionDoc]
  );

  const addCommercialDoc = useCallback(
    async (item: Omit<CommercialDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const docRecord: CommercialDoc = {
        ...item,
        id: makeSafeId(item.docType),
        ownerId,
        idempotencyKey:
          item.idempotencyKey || createIdempotencyKey(item.docType, item.referenceCode),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, commercialDocs: [docRecord, ...prev.commercialDocs] }));
      await persistCollectionDoc(
        'commercialDocs',
        docRecord.id,
        docRecord as unknown as Record<string, unknown>,
        'create'
      );

      // Evaluate financial safety policy gate automatically
      const gate = evaluatePolicyGate(
        {
          actionType:
            docRecord.docType === 'agreement'
              ? 'sign_agreement'
              : docRecord.docType === 'proposal'
                ? 'generate_proposal'
                : 'create_invoice',
          amount: docRecord.amount,
          discountPct: docRecord.discountPct ?? 0,
          isLegalCommitment: docRecord.docType === 'agreement',
        },
        state.workspace
      );

      if (gate.requiresHumanApproval) {
        await queueApproval({
          title: `${docRecord.referenceCode}: ${docRecord.title}`,
          agentRole: docRecord.docType === 'invoice' ? 'finance' : 'sales',
          actionType: docRecord.docType,
          riskLevel: gate.riskLevel,
          amount: docRecord.amount,
          rationale: gate.reason,
        });
        notify(
          'Human approval required',
          `${docRecord.referenceCode} queued by policy gate: ${gate.reason}`,
          'warning'
        );
      } else {
        await appendAuditLog({
          actor: actorLabel,
          actorType: 'human',
          action: `Created ${docRecord.docType} ${docRecord.referenceCode}`,
          targetModule:
            docRecord.docType === 'proposal'
              ? 'proposals'
              : docRecord.docType === 'agreement'
                ? 'agreements'
                : 'invoices',
          riskLevel: gate.riskLevel,
          outcome: 'executed',
          details: `${docRecord.clientName} · ${docRecord.currency} ${docRecord.amount.toLocaleString()}`,
        });
      }

      return docRecord;
    },
    [actorLabel, appendAuditLog, notify, ownerId, persistCollectionDoc, queueApproval, state.workspace]
  );

  const updateCommercialDoc = useCallback(
    async (id: string, patch: Partial<CommercialDoc>) => {
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        commercialDocs: prev.commercialDocs.map((docItem) =>
          docItem.id === id ? { ...docItem, ...patch, updatedAt } : docItem
        ),
      }));
      await persistCollectionDoc('commercialDocs', id, { ...patch, updatedAt }, 'update');
      if (patch.status) {
        const target = state.commercialDocs.find((d) => d.id === id);
        await appendAuditLog({
          actor: actorLabel,
          actorType: 'human',
          action: `Updated ${target?.referenceCode || id} status to ${patch.status}`,
          targetModule: target?.docType === 'invoice' ? 'invoices' : 'proposals',
          riskLevel: 'low',
          outcome: 'executed',
          details: `${target?.clientName || 'Client'} updated to ${patch.status}.`,
        });
      }
    },
    [actorLabel, appendAuditLog, persistCollectionDoc, state.commercialDocs]
  );

  const addDeliveryItem = useCallback(
    async (item: Omit<DeliveryItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: DeliveryItem = {
        ...item,
        id: makeSafeId(item.itemType),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, deliveryItems: [record, ...prev.deliveryItems] }));
      await persistCollectionDoc(
        'deliveryItems',
        record.id,
        record as unknown as Record<string, unknown>,
        'create'
      );
      await appendAuditLog({
        actor: actorLabel,
        actorType: 'human',
        action: `Created ${record.itemType}: ${record.title}`,
        targetModule: record.itemType === 'deliverable' ? 'deliverables' : 'projects',
        riskLevel: 'low',
        outcome: 'executed',
        details: `Client: ${record.clientName} · Priority: ${record.priority}`,
      });
      return record;
    },
    [actorLabel, appendAuditLog, ownerId, persistCollectionDoc]
  );

  const updateDeliveryItem = useCallback(
    async (id: string, patch: Partial<DeliveryItem>) => {
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        deliveryItems: prev.deliveryItems.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt } : item
        ),
      }));
      await persistCollectionDoc('deliveryItems', id, { ...patch, updatedAt }, 'update');
      if (patch.status) {
        const target = state.deliveryItems.find((d) => d.id === id);
        await appendAuditLog({
          actor: actorLabel,
          actorType: 'human',
          action: `Updated ${target?.itemType || 'item'} "${target?.title || id}" to ${patch.status}`,
          targetModule: target?.itemType === 'deliverable' ? 'deliverables' : 'projects',
          riskLevel: 'low',
          outcome: 'executed',
          details: `Progress: ${patch.progressPct ?? target?.progressPct ?? 0}%`,
        });
      }
    },
    [actorLabel, appendAuditLog, persistCollectionDoc, state.deliveryItems]
  );

  // Autonomous Proposal Acceptance -> Auto-Issue Deposit Invoice + Kickoff Project & Task
  const acceptProposalAndProvision = useCallback(
    async (proposalId: string) => {
      const proposal = state.commercialDocs.find((d) => d.id === proposalId);
      if (!proposal) return;
      await updateCommercialDoc(proposalId, { status: 'accepted' });

      const depositAmount = Math.round(proposal.amount * 0.5);
      const invRef = `INV-${Math.floor(8800 + Math.random() * 1000)}`;
      await addCommercialDoc({
        docType: 'invoice',
        referenceCode: invRef,
        title: `50% Kickoff Deposit — ${proposal.title}`,
        clientName: proposal.clientName,
        status: 'sent',
        amount: depositAmount,
        currency: proposal.currency,
        dueDate: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
        paymentProvider: 'stripe',
        summary: `Auto-generated upon acceptance of ${proposal.referenceCode}.`,
      });

      const project = await addDeliveryItem({
        itemType: 'project',
        title: `${proposal.clientName} — ${proposal.title}`,
        clientName: proposal.clientName,
        status: 'in_progress',
        priority: 'high',
        assignee: 'Project Agent',
        progressPct: 15,
        dueDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
        description: `Auto-provisioned from accepted proposal ${proposal.referenceCode}.`,
      });

      await addDeliveryItem({
        itemType: 'task',
        parentId: project.id,
        title: `Kickoff onboarding & Client Portal invite (${proposal.clientName})`,
        clientName: proposal.clientName,
        status: 'todo',
        priority: 'high',
        assignee: 'Project Agent',
        progressPct: 0,
        dueDate: new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10),
        description: 'Automated task generated by Project Delivery Agent.',
      });

      notify(
        'Proposal accepted & workflow provisioned',
        `Issued deposit invoice ${invRef} and created kickoff project for ${proposal.clientName}.`,
        'success'
      );
    },
    [addCommercialDoc, addDeliveryItem, notify, state.commercialDocs, updateCommercialDoc]
  );

  const createPaymentSession = useCallback(
    async (invoiceId: string, provider: 'stripe' | 'razorpay') => {
      const invoice = state.commercialDocs.find((d) => d.id === invoiceId);
      if (!invoice) {
        return { ok: false, message: 'Invoice not found.' };
      }
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        const token = await user.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      }

      try {
        const res = await fetch('/api/payments/create-session', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            provider,
            invoiceId: invoice.id,
            referenceCode: invoice.referenceCode,
            amount: invoice.amount,
            currency: invoice.currency,
            clientName: invoice.clientName,
            idempotencyKey:
              invoice.idempotencyKey || createIdempotencyKey(provider, invoice.referenceCode),
          }),
        });
        const data = (await res.json()) as {
          checkoutUrl?: string;
          error?: string;
          configured?: boolean;
        };
        if (!res.ok) {
          const msg = data.error || 'Payment gateway is not configured.';
          notify(`${provider === 'stripe' ? 'Stripe' : 'Razorpay'} setup required`, msg, 'warning');
          return { ok: false, message: msg };
        }
        await appendAuditLog({
          actor: 'Finance Agent',
          actorType: 'agent',
          action: `Generated ${provider} checkout session for ${invoice.referenceCode}`,
          targetModule: 'invoices',
          riskLevel: 'low',
          outcome: 'executed',
          details: `Idempotent payment link created for ${invoice.currency} ${invoice.amount.toLocaleString()}.`,
        });
        notify('Payment session created', `Checkout link ready for ${invoice.referenceCode}.`, 'success');
        return { ok: true, checkoutUrl: data.checkoutUrl, message: 'Payment session created.' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Network error contacting payment API.';
        notify('Payment API error', msg, 'error');
        return { ok: false, message: msg };
      }
    },
    [appendAuditLog, notify, state.commercialDocs, user]
  );

  const addEngagementItem = useCallback(
    async (item: Omit<EngagementItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: EngagementItem = {
        ...item,
        id: makeSafeId(item.itemType),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, engagementItems: [record, ...prev.engagementItems] }));
      await persistCollectionDoc(
        'engagementItems',
        record.id,
        record as unknown as Record<string, unknown>,
        'create'
      );
      await appendAuditLog({
        actor: actorLabel,
        actorType: 'human',
        action: `Added ${record.itemType}: ${record.title}`,
        targetModule:
          record.itemType === 'knowledge'
            ? 'knowledge'
            : record.itemType === 'followup'
              ? 'followups'
              : 'communications',
        riskLevel: 'low',
        outcome: 'executed',
        details: record.counterparty || 'Internal workspace record',
      });
      return record;
    },
    [actorLabel, appendAuditLog, ownerId, persistCollectionDoc]
  );

  const updateEngagementItem = useCallback(
    async (id: string, patch: Partial<EngagementItem>) => {
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        engagementItems: prev.engagementItems.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt } : item
        ),
      }));
      await persistCollectionDoc('engagementItems', id, { ...patch, updatedAt }, 'update');
    },
    [persistCollectionDoc]
  );

  const addAutomationItem = useCallback(
    async (item: Omit<AutomationItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: AutomationItem = {
        ...item,
        id: makeSafeId(item.itemType),
        ownerId,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, automationItems: [record, ...prev.automationItems] }));
      await persistCollectionDoc(
        'automationItems',
        record.id,
        record as unknown as Record<string, unknown>,
        'create'
      );
      await appendAuditLog({
        actor: actorLabel,
        actorType: 'human',
        action: `Created ${record.itemType}: ${record.name}`,
        targetModule: record.itemType === 'workflow' ? 'workflows' : 'agents',
        riskLevel: 'low',
        outcome: 'executed',
        details: record.summary,
      });
      return record;
    },
    [actorLabel, appendAuditLog, ownerId, persistCollectionDoc]
  );

  const updateAutomationItem = useCallback(
    async (id: string, patch: Partial<AutomationItem>) => {
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        automationItems: prev.automationItems.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt } : item
        ),
      }));
      await persistCollectionDoc('automationItems', id, { ...patch, updatedAt }, 'update');
    },
    [persistCollectionDoc]
  );

  const deleteRecord = useCallback(
    async (
      col: 'crmEntities' | 'commercialDocs' | 'deliveryItems' | 'engagementItems' | 'automationItems',
      id: string,
      label: string
    ) => {
      setState((prev) => ({
        ...prev,
        [col]: (prev[col] as Array<{ id: string }>).filter((i) => i.id !== id),
      }));
      if (syncMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}/${col}/${id}`;
        try {
          await deleteDoc(doc(db, path));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
      await appendAuditLog({
        actor: actorLabel,
        actorType: 'human',
        action: `Deleted record: ${label}`,
        targetModule: col,
        riskLevel: 'medium',
        outcome: 'executed',
        details: `Record ${id} removed by authorized operator.`,
      });
    },
    [actorLabel, appendAuditLog, syncMode, user]
  );

  const reviewApproval = useCallback(
    async (approvalId: string, decision: 'approved' | 'rejected') => {
      const target = state.approvals.find((a) => a.id === approvalId);
      if (!target) return;
      if (!canTransitionApproval(target.status, decision)) {
        notify('Approval locked', 'Terminal approval decisions cannot be modified.', 'warning');
        return;
      }
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        approvals: prev.approvals.map((a) =>
          a.id === approvalId ? { ...a, status: decision, reviewedBy: actorLabel, updatedAt } : a
        ),
      }));
      await persistCollectionDoc(
        'approvals',
        approvalId,
        { status: decision, reviewedBy: actorLabel, updatedAt },
        'update'
      );
      await appendAuditLog({
        actor: actorLabel,
        actorType: 'human',
        action: `${decision === 'approved' ? 'Approved' : 'Rejected'} ${target.title}`,
        targetModule: 'overview',
        riskLevel: target.riskLevel,
        outcome: decision,
        details: `Decision recorded on ${target.actionType} ($${target.amount.toLocaleString()}).`,
      });
      notify(
        decision === 'approved' ? 'Action approved' : 'Action rejected',
        `${target.title} recorded in immutable audit trail.`,
        decision === 'approved' ? 'success' : 'info'
      );
    },
    [actorLabel, appendAuditLog, notify, persistCollectionDoc, state.approvals]
  );

  const updateWorkspaceSettings = useCallback(
    async (patch: Partial<WorkspaceSettings>) => {
      const updatedAt = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        workspace: { ...prev.workspace, ...patch, updatedAt },
      }));
      if (syncMode === 'cloud' && user) {
        const path = `workspaces/${user.uid}`;
        try {
          await updateDoc(doc(db, path), stripUndefined({ ...patch, updatedAt }));
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
      await appendAuditLog({
        actor: actorLabel,
        actorType: 'human',
        action: 'Updated workspace governance & settings',
        targetModule: 'settings',
        riskLevel: 'medium',
        outcome: 'executed',
        details: `Changed keys: ${Object.keys(patch).join(', ')}`,
      });
      notify('Settings saved', 'Workspace policies updated across all agents.', 'success');
    },
    [actorLabel, appendAuditLog, notify, syncMode, user]
  );

  const executeAiAgent = useCallback(
    async (agentRole: AgentRole, directive: string) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (user) {
        const token = await user.getIdToken();
        headers.Authorization = `Bearer ${token}`;
      }

      const openDeals = state.crmEntities.filter(
        (e) => e.entityType === 'deal' && e.status !== 'closed_lost'
      );
      const overdueInvoices = state.commercialDocs.filter(
        (d) => d.docType === 'invoice' && d.status === 'overdue'
      );
      const activeProjects = state.deliveryItems.filter(
        (d) => d.itemType === 'project' && d.status === 'in_progress'
      );
      const pendingApprovals = state.approvals.filter(
        (a) => a.status === 'pending' || a.status === 'escalated'
      );
      const knowledgeSnippets = state.engagementItems
        .filter((e) => e.itemType === 'knowledge')
        .slice(0, 4)
        .map((k) => `${k.title}: ${k.content.slice(0, 260)}`);

      const recentRecordsSummary = [
        `Leads: ${state.crmEntities
          .filter((e) => e.entityType === 'lead')
          .slice(0, 4)
          .map((l) => `${l.company} (${l.status}, $${l.value})`)
          .join('; ')}`,
        `Invoices: ${state.commercialDocs
          .filter((d) => d.docType === 'invoice')
          .slice(0, 4)
          .map((i) => `${i.referenceCode} ${i.clientName} ${i.status} $${i.amount}`)
          .join('; ')}`,
        `Projects: ${activeProjects
          .slice(0, 3)
          .map((p) => `${p.title} (${p.progressPct}%)`)
          .join('; ')}`,
      ].join('\n');

      try {
        const res = await fetch('/api/agents/execute', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            agentRole,
            directive,
            workspacePolicy: {
              companyName: state.workspace.companyName,
              currency: state.workspace.currency,
              autoApproveInvoiceLimit: state.workspace.autoApproveInvoiceLimit,
              autoApproveRefundLimit: state.workspace.autoApproveRefundLimit,
              autoApproveDiscountPct: state.workspace.autoApproveDiscountPct,
              promptInjectionGuard: state.workspace.promptInjectionGuard,
            },
            businessContext: {
              leadsCount: state.crmEntities.filter((e) => e.entityType === 'lead').length,
              openDealsValue: openDeals.reduce((acc, d) => acc + d.value, 0),
              overdueInvoicesCount: overdueInvoices.length,
              activeProjectsCount: activeProjects.length,
              pendingApprovalsCount: pendingApprovals.length,
              knowledgeSnippets,
              recentRecordsSummary,
            },
          }),
        });

        const data = (await res.json()) as AgentActionPlan & {
          error?: string;
          blocked?: boolean;
          policyReason?: string;
        };

        if (!res.ok) {
          if (data.blocked) {
            await appendAuditLog({
              actor: 'Prompt Guard',
              actorType: 'system',
              action: `Blocked unsafe directive to ${agentRole.toUpperCase()} Agent`,
              targetModule: 'agents',
              riskLevel: 'critical',
              outcome: 'blocked',
              details: data.policyReason || data.error || 'Blocked by server security guard.',
            });
          }
          return { ok: false, error: data.error || 'Agent execution failed.', blocked: data.blocked };
        }

        // Update the specialized agent's real cumulative API cost
        const matchingAgent = state.automationItems.find(
          (a) => a.itemType === 'agent' && a.category === agentRole
        );
        if (matchingAgent) {
          const updatedCost =
            Math.round(((matchingAgent.costUsd ?? 0) + data.usage.estimatedCostUsd) * 10000) / 10000;
          await updateAutomationItem(matchingAgent.id, { costUsd: updatedCost });
        }

        // Record execution run & organically execute approved mutations (or queue high-risk actions)
        const hasQueued = data.recommendedActions.some((a) => a.requiresHumanApproval);
        await addAutomationItem({
          itemType: 'agentRun',
          name: `${agentRole.replace('_', ' ').toUpperCase()} Agent · ${directive.slice(0, 72)}`,
          category: agentRole,
          status: hasQueued ? 'queued_approval' : 'completed',
          policyMode: hasQueued ? 'human_approval_required' : 'auto_execute',
          summary: data.summary,
          metricValue: data.usage.latencyMs,
          costUsd: data.usage.estimatedCostUsd,
        });

        let autoExecutedMutations = 0;
        const nextWeekIso = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

        for (const rec of data.recommendedActions) {
          if (rec.requiresHumanApproval) {
            await queueApproval({
              title: rec.title,
              agentRole,
              actionType: rec.actionType,
              riskLevel: rec.riskLevel as RiskLevel,
              amount: rec.amount,
              rationale: `${rec.rationale} Policy: ${rec.policyReason}`,
            });
          } else {
            const clientLabel = String(rec.payload?.clientName || state.workspace.companyName || 'Workspace');
            const actionLower = rec.actionType.toLowerCase();

            // Organically execute controlled workspace mutations within approved policy bounds
            if (actionLower.includes('followup') || rec.targetModule === 'followups') {
              await addEngagementItem({
                itemType: 'followup',
                title: rec.title.slice(0, 150),
                counterparty: clientLabel,
                channel: 'Email',
                status: 'scheduled',
                content: rec.rationale,
                scheduledAt: nextWeekIso,
              });
              autoExecutedMutations += 1;
            } else if (
              actionLower.includes('communication') ||
              actionLower.includes('notify') ||
              actionLower.includes('reminder') ||
              rec.targetModule === 'communications'
            ) {
              await addEngagementItem({
                itemType: 'communication',
                title: rec.title.slice(0, 150),
                counterparty: clientLabel,
                channel: 'Email',
                status: 'draft',
                content: rec.rationale,
                scheduledAt: nextWeekIso,
              });
              autoExecutedMutations += 1;
            } else if (
              actionLower.includes('task') ||
              actionLower.includes('milestone') ||
              actionLower.includes('deliverable') ||
              rec.targetModule === 'projects' ||
              rec.targetModule === 'deliverables'
            ) {
              await addDeliveryItem({
                itemType: actionLower.includes('deliverable') ? 'deliverable' : 'task',
                title: rec.title.slice(0, 150),
                clientName: clientLabel,
                status: actionLower.includes('deliverable') ? 'pending_approval' : 'todo',
                priority: rec.riskLevel === 'high' ? 'high' : 'medium',
                assignee: `${agentRole.toUpperCase()} Agent`,
                progressPct: 0,
                dueDate: nextWeekIso,
                description: rec.rationale,
              });
              autoExecutedMutations += 1;
            } else if (actionLower.includes('proposal') && rec.amount > 0) {
              await addCommercialDoc({
                docType: 'proposal',
                referenceCode: `PROP-${Date.now().toString().slice(-4)}`,
                title: rec.title.slice(0, 150),
                clientName: clientLabel,
                status: 'draft',
                amount: rec.amount,
                discountPct: rec.discountPct || 0,
                currency: state.workspace.currency,
                dueDate: nextWeekIso,
                summary: rec.rationale,
              });
              autoExecutedMutations += 1;
            } else if (actionLower.includes('invoice') && rec.amount > 0) {
              const refCode = `INV-${Date.now().toString().slice(-4)}`;
              await addCommercialDoc({
                docType: 'invoice',
                referenceCode: refCode,
                title: rec.title.slice(0, 150),
                clientName: clientLabel,
                status: 'draft',
                amount: rec.amount,
                currency: state.workspace.currency,
                dueDate: nextWeekIso,
                idempotencyKey: createIdempotencyKey('agent_inv', refCode),
                summary: rec.rationale,
              });
              autoExecutedMutations += 1;
            } else if (actionLower.includes('renewal') || actionLower.includes('churn')) {
              await addCrmEntity({
                entityType: 'renewal',
                title: rec.title.slice(0, 150),
                company: clientLabel,
                contactName: 'Account Contact',
                status: actionLower.includes('churn') ? 'at_risk' : 'upcoming',
                value: rec.amount || 0,
                assignedAgent: 'customer_success',
                nextActionDate: nextWeekIso,
                notes: rec.rationale,
              });
              autoExecutedMutations += 1;
            } else {
              // Executive reports, coordination, or prioritization create an actionable knowledge brief
              await addEngagementItem({
                itemType: 'knowledge',
                title: rec.title.slice(0, 150),
                counterparty: `${agentRole.toUpperCase()} Agent Brief`,
                channel: 'Executive Brief',
                status: 'published',
                content: `${rec.rationale}\n\nPolicy verdict: ${rec.policyReason}`,
              });
              autoExecutedMutations += 1;
            }

            await appendAuditLog({
              actor: `${agentRole.replace('_', ' ').toUpperCase()} Agent`,
              actorType: 'agent',
              action: rec.title,
              targetModule: rec.targetModule,
              riskLevel: rec.riskLevel as RiskLevel,
              outcome: 'executed',
              details: `${rec.rationale} (${rec.policyReason})`,
            });
          }
        }

        if (autoExecutedMutations > 0) {
          notify(
            `${agentRole.replace('_', ' ').toUpperCase()} Agent executed ${autoExecutedMutations} action${autoExecutedMutations > 1 ? 's' : ''}`,
            'Real records were created and audited in your workspace.',
            'success'
          );
        }

        return { ok: true, plan: data };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to reach AI orchestration server.',
        };
      }
    },
    [
      addAutomationItem,
      addCommercialDoc,
      addCrmEntity,
      addDeliveryItem,
      addEngagementItem,
      appendAuditLog,
      notify,
      queueApproval,
      state,
      updateAutomationItem,
      user,
    ]
  );

  const exportWorkspaceJson = useCallback(() => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        workspaceId: state.workspace.id,
        ...state,
      },
      null,
      2
    );
  }, [state]);

  const resetDemoWorkspace = useCallback(() => {
    setState(
      createInitialWorkspaceState(ownerId, {
        companyName: state.workspace.companyName,
        ownerName: user?.displayName || 'Workspace Owner',
        ownerEmail: user?.email || '',
      })
    );
    notify('Session cleared', 'Workspace reset to a clean empty state with zero records.', 'info');
  }, [notify, ownerId, state.workspace.companyName, user]);

  const value = useMemo<BusinessOsContextValue>(
    () => ({
      state,
      user,
      authReady,
      syncMode,
      capabilities,
      activeModule,
      setActiveModule,
      darkMode,
      toggleDarkMode,
      globalSearch,
      setGlobalSearch,
      toasts,
      dismissToast,
      notify,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOutUser,
      addCrmEntity,
      updateCrmEntity,
      qualifyLeadToDeal,
      addCommercialDoc,
      updateCommercialDoc,
      acceptProposalAndProvision,
      createPaymentSession,
      addDeliveryItem,
      updateDeliveryItem,
      addEngagementItem,
      updateEngagementItem,
      addAutomationItem,
      updateAutomationItem,
      deleteRecord,
      reviewApproval,
      queueApproval,
      updateWorkspaceSettings,
      executeAiAgent,
      exportWorkspaceJson,
      resetDemoWorkspace,
    }),
    [
      state,
      user,
      authReady,
      syncMode,
      capabilities,
      activeModule,
      darkMode,
      toggleDarkMode,
      globalSearch,
      toasts,
      dismissToast,
      notify,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOutUser,
      addCrmEntity,
      updateCrmEntity,
      qualifyLeadToDeal,
      addCommercialDoc,
      updateCommercialDoc,
      acceptProposalAndProvision,
      createPaymentSession,
      addDeliveryItem,
      updateDeliveryItem,
      addEngagementItem,
      updateEngagementItem,
      addAutomationItem,
      updateAutomationItem,
      deleteRecord,
      reviewApproval,
      queueApproval,
      updateWorkspaceSettings,
      executeAiAgent,
      exportWorkspaceJson,
      resetDemoWorkspace,
    ]
  );

  return <BusinessOsContext.Provider value={value}>{children}</BusinessOsContext.Provider>;
}

export function useBusinessOs() {
  const ctx = useContext(BusinessOsContext);
  if (!ctx) {
    throw new Error('useBusinessOs must be used within BusinessOsProvider');
  }
  return ctx;
}
