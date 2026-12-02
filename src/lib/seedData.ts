import type { BusinessOsState } from '../types/os';

export interface CleanWorkspaceOptions {
  companyName?: string;
  ownerName?: string;
  ownerEmail?: string;
}

/**
 * Creates a clean, production-ready workspace with zero dummy/fake business data.
 * Only system AI agent profiles (at $0.00 spend) and the owner's account record are initialized.
 */
export function createInitialWorkspaceState(
  ownerId = 'local_session',
  options?: CleanWorkspaceOptions
): BusinessOsState {
  const now = new Date().toISOString();
  const timezone =
    typeof Intl !== 'undefined' && Intl.DateTimeFormat().resolvedOptions().timeZone
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : 'UTC';
  const companyName = (options?.companyName || 'My Business Workspace').trim().slice(0, 120);
  const ownerName = (options?.ownerName || 'Workspace Owner').trim().slice(0, 120);
  const ownerEmail = (options?.ownerEmail || '').trim().slice(0, 254);

  return {
    workspace: {
      id: ownerId,
      ownerId,
      companyName,
      currency: 'USD',
      timezone,
      autoApproveInvoiceLimit: 5000,
      autoApproveRefundLimit: 500,
      autoApproveDiscountPct: 15,
      promptInjectionGuard: true,
      planTier: 'growth',
      createdAt: now,
      updatedAt: now,
    },
    crmEntities: [],
    commercialDocs: [],
    deliveryItems: [],
    engagementItems: [],
    automationItems: [
      {
        id: 'agent_ceo',
        ownerId,
        itemType: 'agent',
        name: 'CEO Agent',
        category: 'ceo',
        status: 'active',
        policyMode: 'Executive Oversight',
        summary:
          'Prioritizes live operations, coordinates specialized agents, synthesizes executive briefs, and escalates legal or capital commitments.',
        metricValue: 100,
        costUsd: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'agent_sales',
        ownerId,
        itemType: 'agent',
        name: 'Sales Agent',
        category: 'sales',
        status: 'active',
        policyMode: 'Pre-Authorized (<=15% disc)',
        summary:
          'Qualifies real inbound leads, progresses pipeline deals, drafts proposals within discount guardrails, and schedules follow-ups.',
        metricValue: 100,
        costUsd: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'agent_finance',
        ownerId,
        itemType: 'agent',
        name: 'Finance Agent',
        category: 'finance',
        status: 'active',
        policyMode: 'Guarded (<=$5,000 auto)',
        summary:
          'Creates invoices within policy limits, drafts overdue reminders, reconciles receivables, and queues refunds over threshold for approval.',
        metricValue: 100,
        costUsd: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'agent_project',
        ownerId,
        itemType: 'agent',
        name: 'Project Agent',
        category: 'project',
        status: 'active',
        policyMode: 'Autonomous Delivery',
        summary:
          'Creates kickoff tasks, schedules delivery milestones, drafts client progress updates, and requests deliverable approvals.',
        metricValue: 100,
        costUsd: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'agent_cs',
        ownerId,
        itemType: 'agent',
        name: 'Customer Success Agent',
        category: 'customer_success',
        status: 'active',
        policyMode: 'Assisted Retention',
        summary:
          'Monitors real account health, drafts client communications, identifies renewal opportunities, and flags churn risk.',
        metricValue: 100,
        costUsd: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'int_gemini',
        ownerId,
        itemType: 'integration',
        name: 'Google Gemini Server API',
        category: 'AI Reasoning',
        status: 'connected',
        policyMode: 'Server-side proxy',
        summary:
          'Server-side @google/genai orchestration with structured JSON schemas, policy gate enforcement, and prompt-injection defense.',
        metricValue: 100,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'int_firebase',
        ownerId,
        itemType: 'integration',
        name: 'Firebase Auth & Firestore',
        category: 'Identity & Database',
        status: 'connected',
        policyMode: 'Multi-tenant UID isolation',
        summary:
          'Real-time cloud persistence and authentication isolated per workspace owner via deployed Firestore security rules.',
        metricValue: 100,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'int_stripe',
        ownerId,
        itemType: 'integration',
        name: 'Stripe Payments & Webhooks',
        category: 'Payments',
        status: 'not_configured',
        policyMode: 'STRIPE_SECRET_KEY required',
        summary:
          'Real server-side Stripe Checkout Sessions and HMAC-SHA256 webhook verification. Activates automatically once server secrets are set.',
        metricValue: 0,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'int_razorpay',
        ownerId,
        itemType: 'integration',
        name: 'Razorpay Payment Links',
        category: 'Payments',
        status: 'not_configured',
        policyMode: 'RAZORPAY_KEY_ID required',
        summary:
          'Real server-side Razorpay Payment Links and webhook signature verification. Activates automatically once server secrets are set.',
        metricValue: 0,
        createdAt: now,
        updatedAt: now,
      },
      ...(ownerEmail
        ? [
            {
              id: 'member_owner',
              ownerId,
              itemType: 'teamMember' as const,
              name: ownerName,
              category: 'Owner',
              status: 'active',
              policyMode: 'Full Policy & Billing Control',
              summary: `${ownerEmail} · Primary workspace owner with full approval authority.`,
              createdAt: now,
              updatedAt: now,
            },
          ]
        : []),
    ],
    approvals: [],
    auditLogs: [],
  };
}
