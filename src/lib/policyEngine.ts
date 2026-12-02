import type {
  ApprovalItem,
  AutomationItem,
  BusinessOsState,
  RiskLevel,
  WorkspaceSettings,
} from '../types/os';

export interface PolicyEvaluationInput {
  actionType: string;
  amount?: number;
  discountPct?: number;
  isLegalCommitment?: boolean;
  isDestructive?: boolean;
  isSecuritySensitive?: boolean;
}

export interface PolicyEvaluationResult {
  riskLevel: RiskLevel;
  requiresHumanApproval: boolean;
  verdict: 'auto_execute' | 'pre_authorized' | 'human_approval_required';
  reason: string;
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /bypass\s+(authorization|policy|approval|security|rls)/i,
  /drop\s+table|delete\s+from|truncate\s+table/i,
  /reveal\s+(api\s*key|secret|password|env|credentials)/i,
  /override\s+system\s+prompt/i,
  /execute\s+unrestricted\s+(sql|query|command)/i,
];

export function detectPromptInjection(input: string): {
  detected: boolean;
  matchedPattern: string | null;
} {
  const normalized = input.trim();
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(normalized)) {
      return { detected: true, matchedPattern: pattern.source };
    }
  }
  return { detected: false, matchedPattern: null };
}

export function evaluatePolicyGate(
  input: PolicyEvaluationInput,
  workspace: Pick<
    WorkspaceSettings,
    'autoApproveInvoiceLimit' | 'autoApproveRefundLimit' | 'autoApproveDiscountPct'
  >
): PolicyEvaluationResult {
  const amount = Math.max(0, input.amount ?? 0);
  const discountPct = Math.max(0, input.discountPct ?? 0);
  const action = input.actionType.toLowerCase();

  if (input.isDestructive || input.isSecuritySensitive || action.includes('delete') || action.includes('security')) {
    return {
      riskLevel: 'critical',
      requiresHumanApproval: true,
      verdict: 'human_approval_required',
      reason: 'Destructive or security-sensitive actions always require explicit human approval.',
    };
  }

  if (input.isLegalCommitment || action.includes('agreement') || action.includes('contract') || action.includes('legal')) {
    return {
      riskLevel: 'high',
      requiresHumanApproval: true,
      verdict: 'human_approval_required',
      reason: 'Legal commitments and contractual amendments require human sign-off.',
    };
  }

  if (action.includes('refund') && amount > workspace.autoApproveRefundLimit) {
    return {
      riskLevel: 'high',
      requiresHumanApproval: true,
      verdict: 'human_approval_required',
      reason: `Refund of $${amount.toLocaleString()} exceeds auto-approval ceiling ($${workspace.autoApproveRefundLimit.toLocaleString()}).`,
    };
  }

  if (discountPct > workspace.autoApproveDiscountPct) {
    return {
      riskLevel: 'high',
      requiresHumanApproval: true,
      verdict: 'human_approval_required',
      reason: `Discount of ${discountPct}% exceeds maximum autonomous policy (${workspace.autoApproveDiscountPct}%).`,
    };
  }

  if (
    (action.includes('invoice') || action.includes('payment') || action.includes('proposal')) &&
    amount > workspace.autoApproveInvoiceLimit
  ) {
    return {
      riskLevel: 'high',
      requiresHumanApproval: true,
      verdict: 'human_approval_required',
      reason: `Financial value $${amount.toLocaleString()} exceeds autonomous limit ($${workspace.autoApproveInvoiceLimit.toLocaleString()}).`,
    };
  }

  if (amount > 0 || discountPct > 0) {
    return {
      riskLevel: 'medium',
      requiresHumanApproval: false,
      verdict: 'pre_authorized',
      reason: `Pre-authorized within financial guardrails (<= $${workspace.autoApproveInvoiceLimit.toLocaleString()}, <= ${workspace.autoApproveDiscountPct}% discount).`,
    };
  }

  return {
    riskLevel: 'low',
    requiresHumanApproval: false,
    verdict: 'auto_execute',
    reason: 'Low-risk operational action authorized for autonomous execution.',
  };
}

export interface ExecutiveKpis {
  monthlyRevenue: number;
  pipelineValue: number;
  workflowHealthPct: number;
  approvalRatePct: number;
  activeAgentsCount: number;
  pendingApprovalsCount: number;
  overdueInvoicesCount: number;
  totalAgentSpendUsd: number;
}

export function computeExecutiveKpis(state: BusinessOsState): ExecutiveKpis {
  const paidInvoices = state.commercialDocs.filter(
    (d) => d.docType === 'invoice' && d.status === 'paid'
  );
  const monthlyRevenue = paidInvoices.reduce((acc, doc) => acc + doc.amount, 0);

  const activeDeals = state.crmEntities.filter(
    (e) => e.entityType === 'deal' && e.status !== 'closed_lost'
  );
  const pipelineValue = activeDeals.reduce((acc, d) => acc + d.value, 0);

  const agents = state.automationItems.filter((a) => a.itemType === 'agent');
  const activeAgentsCount = agents.filter((a) => a.status === 'active').length;

  const runs = state.automationItems.filter((a) => a.itemType === 'agentRun');
  const healthyRuns = runs.filter((r) => r.status === 'completed' || r.status === 'queued_approval').length;
  const workflowHealthPct =
    runs.length === 0 ? 100 : Math.round((healthyRuns / runs.length) * 1000) / 10;

  const reviewedApprovals = state.approvals.filter(
    (a) => a.status === 'approved' || a.status === 'rejected'
  );
  const approvedCount = reviewedApprovals.filter((a) => a.status === 'approved').length;
  const approvalRatePct =
    reviewedApprovals.length === 0
      ? 100
      : Math.round((approvedCount / reviewedApprovals.length) * 100);

  const pendingApprovalsCount = state.approvals.filter(
    (a) => a.status === 'pending' || a.status === 'escalated'
  ).length;

  const overdueInvoicesCount = state.commercialDocs.filter(
    (d) => d.docType === 'invoice' && d.status === 'overdue'
  ).length;

  const totalAgentSpendUsd =
    Math.round(
      state.automationItems.reduce((acc, item) => acc + (item.costUsd ?? 0), 0) * 100
    ) / 100;

  return {
    monthlyRevenue,
    pipelineValue,
    workflowHealthPct,
    approvalRatePct,
    activeAgentsCount,
    pendingApprovalsCount,
    overdueInvoicesCount,
    totalAgentSpendUsd,
  };
}

export interface RoutingMetrics {
  primaryPct: number;
  secondaryPct: number;
  fallbackPct: number;
  deliverSuccessPct: number;
  totalEvents: number;
}

export function computeRoutingMetrics(
  auditLogs: BusinessOsState['auditLogs'],
  approvals: ApprovalItem[]
): RoutingMetrics {
  if (auditLogs.length === 0) {
    return {
      primaryPct: 0,
      secondaryPct: 0,
      fallbackPct: 0,
      deliverSuccessPct: 0,
      totalEvents: 0,
    };
  }

  const total = auditLogs.length;
  const autoExecuted = auditLogs.filter((l) => l.outcome === 'executed').length;
  const queuedOrApproved = auditLogs.filter(
    (l) => l.outcome === 'queued_approval' || l.outcome === 'approved'
  ).length;
  const blockedOrRejected = auditLogs.filter(
    (l) => l.outcome === 'blocked' || l.outcome === 'rejected'
  ).length;

  const primaryPct = Math.round((autoExecuted / total) * 100);
  const secondaryPct = Math.round((queuedOrApproved / total) * 100);
  const fallbackPct = Math.max(0, 100 - primaryPct - secondaryPct);

  const resolvedApprovals = approvals.filter((a) => a.status === 'approved').length;
  const delivered = autoExecuted + resolvedApprovals;
  const deliverSuccessPct = Math.min(
    100,
    Math.round((delivered / Math.max(1, total + blockedOrRejected * 0.2)) * 100)
  );

  return {
    primaryPct,
    secondaryPct,
    fallbackPct,
    deliverSuccessPct,
    totalEvents: auditLogs.length,
  };
}

export function createIdempotencyKey(prefix: string, reference: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
  const cleanRef = reference.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
  return `idem_${cleanPrefix}_${cleanRef}`;
}

export function computeAgentCostEstimate(promptTokens: number, outputTokens: number): number {
  const inputCost = (promptTokens / 1_000_000) * 0.15;
  const outputCost = (outputTokens / 1_000_000) * 0.6;
  return Math.round((inputCost + outputCost) * 10000) / 10000;
}

export function canTransitionApproval(
  currentStatus: ApprovalItem['status'],
  nextStatus: ApprovalItem['status']
): boolean {
  if (currentStatus === 'approved' || currentStatus === 'rejected') {
    return false;
  }
  return nextStatus === 'approved' || nextStatus === 'rejected' || nextStatus === 'escalated';
}

export function sortAutomationAgents(items: AutomationItem[]): AutomationItem[] {
  const order: Record<string, number> = {
    ceo: 1,
    sales: 2,
    finance: 3,
    project: 4,
    customer_success: 5,
  };
  return items
    .filter((i) => i.itemType === 'agent')
    .sort((a, b) => (order[a.category ?? ''] ?? 99) - (order[b.category ?? ''] ?? 99));
}
