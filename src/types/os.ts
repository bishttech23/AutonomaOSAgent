export type ModuleId =
  | 'overview'
  | 'agents'
  | 'crm'
  | 'leads'
  | 'pipeline'
  | 'proposals'
  | 'agreements'
  | 'invoices'
  | 'projects'
  | 'portal'
  | 'deliverables'
  | 'communications'
  | 'followups'
  | 'retention'
  | 'analytics'
  | 'workflows'
  | 'knowledge'
  | 'integrations'
  | 'team'
  | 'billing'
  | 'audit'
  | 'settings'
  | 'docs';

export type AgentRole = 'ceo' | 'sales' | 'finance' | 'project' | 'customer_success';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR';

export interface WorkspaceSettings {
  id: string;
  ownerId: string;
  companyName: string;
  currency: CurrencyCode;
  timezone: string;
  autoApproveInvoiceLimit: number;
  autoApproveRefundLimit: number;
  autoApproveDiscountPct: number;
  promptInjectionGuard: boolean;
  planTier: 'growth' | 'enterprise' | 'autonomous_scale';
  createdAt: string;
  updatedAt: string;
}

export interface CrmEntity {
  id: string;
  ownerId: string;
  entityType: 'lead' | 'customer' | 'deal' | 'renewal';
  title: string;
  company: string;
  contactName: string;
  contactEmail?: string;
  status: string;
  value: number;
  score?: number;
  source?: string;
  assignedAgent?: AgentRole;
  nextActionDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CommercialDoc {
  id: string;
  ownerId: string;
  docType: 'proposal' | 'agreement' | 'invoice';
  referenceCode: string;
  title: string;
  clientName: string;
  status: string;
  amount: number;
  discountPct?: number;
  currency: CurrencyCode;
  dueDate?: string;
  paymentProvider?: 'stripe' | 'razorpay' | 'bank_wire';
  idempotencyKey?: string;
  summary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryItem {
  id: string;
  ownerId: string;
  itemType: 'project' | 'task' | 'deliverable';
  parentId?: string;
  title: string;
  clientName: string;
  status: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignee?: string;
  progressPct: number;
  dueDate?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EngagementItem {
  id: string;
  ownerId: string;
  itemType: 'communication' | 'followup' | 'knowledge';
  title: string;
  counterparty?: string;
  channel?: string;
  status: string;
  content: string;
  scheduledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationItem {
  id: string;
  ownerId: string;
  itemType: 'agent' | 'agentRun' | 'workflow' | 'integration' | 'teamMember';
  name: string;
  category?: string;
  status: string;
  policyMode?: string;
  summary: string;
  metricValue?: number;
  costUsd?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalItem {
  id: string;
  ownerId: string;
  title: string;
  agentRole: AgentRole;
  actionType: string;
  riskLevel: RiskLevel;
  amount: number;
  rationale: string;
  status: 'pending' | 'approved' | 'rejected' | 'escalated';
  reviewedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  ownerId: string;
  actor: string;
  actorType: 'human' | 'agent' | 'workflow' | 'system';
  action: string;
  targetModule: string;
  riskLevel: RiskLevel;
  outcome: 'executed' | 'queued_approval' | 'approved' | 'rejected' | 'blocked';
  details: string;
  createdAt: string;
}

export interface AgentActionPlan {
  summary: string;
  confidence: number;
  recommendedActions: {
    actionType: string;
    targetModule: string;
    title: string;
    rationale: string;
    amount: number;
    discountPct: number;
    riskLevel: RiskLevel;
    requiresHumanApproval: boolean;
    policyReason: string;
    payload: Record<string, string | number | boolean>;
  }[];
  usage: {
    model: string;
    promptTokens: number;
    outputTokens: number;
    estimatedCostUsd: number;
    latencyMs: number;
  };
}

export interface BusinessOsState {
  workspace: WorkspaceSettings;
  crmEntities: CrmEntity[];
  commercialDocs: CommercialDoc[];
  deliveryItems: DeliveryItem[];
  engagementItems: EngagementItem[];
  automationItems: AutomationItem[];
  approvals: ApprovalItem[];
  auditLogs: AuditLogEntry[];
}
