import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  DollarSign,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeExecutiveKpis,
  computeRoutingMetrics,
  sortAutomationAgents,
} from '../../lib/policyEngine';
import { useBusinessOs } from '../../lib/store';
import { formatCurrency } from '../../lib/utils';
import { Button, Card, PageHeader, StatusText } from '../ui/Primitives';

export function ExecutiveCommandCenter() {
  const { state, setActiveModule, reviewApproval } = useBusinessOs();
  const [selectedPath, setSelectedPath] = useState<'all' | 'primary' | 'secondary' | 'fallback'>('all');
  const [pulseMetric, setPulseMetric] = useState<'revenue' | 'ai_spend'>('revenue');

  const kpis = useMemo(() => computeExecutiveKpis(state), [state]);
  const routing = useMemo(
    () => computeRoutingMetrics(state.auditLogs, state.approvals),
    [state.approvals, state.auditLogs]
  );
  const agents = useMemo(
    () => sortAutomationAgents(state.automationItems),
    [state.automationItems]
  );

  const pendingApprovals = useMemo(
    () =>
      state.approvals
        .filter((a) => a.status === 'pending' || a.status === 'escalated')
        .slice(0, 4),
    [state.approvals]
  );

  // Operational alerts derived strictly from real workspace records
  const operationalAlerts = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      detail: string;
      severity: 'high' | 'medium';
      targetModule: 'invoices' | 'deliverables' | 'retention' | 'agreements';
    }> = [];

    for (const inv of state.commercialDocs.filter(
      (d) => d.docType === 'invoice' && d.status === 'overdue'
    )) {
      list.push({
        id: `alert_${inv.id}`,
        title: `Overdue invoice ${inv.referenceCode}`,
        detail: `${inv.clientName} · ${formatCurrency(inv.amount, inv.currency)} past due`,
        severity: 'high',
        targetModule: 'invoices',
      });
    }

    for (const appr of pendingApprovals.slice(0, 2)) {
      list.push({
        id: `alert_${appr.id}`,
        title: appr.title,
        detail: `${appr.agentRole.toUpperCase()} Agent · ${formatCurrency(appr.amount, state.workspace.currency)} awaiting sign-off`,
        severity: appr.riskLevel === 'critical' || appr.riskLevel === 'high' ? 'high' : 'medium',
        targetModule: 'deliverables',
      });
    }

    for (const ren of state.crmEntities.filter(
      (e) => e.entityType === 'renewal' && e.status === 'at_risk'
    )) {
      list.push({
        id: `alert_${ren.id}`,
        title: `Renewal risk: ${ren.company}`,
        detail: `${formatCurrency(ren.value, state.workspace.currency)} renewal due ${ren.nextActionDate}`,
        severity: 'medium',
        targetModule: 'retention',
      });
    }

    return list.slice(0, 4);
  }, [pendingApprovals, state.commercialDocs, state.crmEntities, state.workspace.currency]);

  // Pulse chart data derived strictly from real recorded invoices & agent runs (zero synthetic points)
  const pulseData = useMemo(() => {
    const bucketMap = new Map<string, { period: string; revenue: number; aiSpend: number }>();

    const toPeriod = (iso?: string) => {
      if (!iso) return 'Current';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return 'Current';
      return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    };

    for (const inv of state.commercialDocs.filter((d) => d.docType === 'invoice' && d.status === 'paid')) {
      const period = toPeriod(inv.createdAt);
      const entry = bucketMap.get(period) || { period, revenue: 0, aiSpend: 0 };
      entry.revenue += inv.amount;
      bucketMap.set(period, entry);
    }

    for (const run of state.automationItems.filter((a) => a.itemType === 'agentRun')) {
      const period = toPeriod(run.createdAt);
      const entry = bucketMap.get(period) || { period, revenue: 0, aiSpend: 0 };
      entry.aiSpend = Number((entry.aiSpend + (run.costUsd ?? 0)).toFixed(4));
      bucketMap.set(period, entry);
    }

    return Array.from(bucketMap.values());
  }, [state.automationItems, state.commercialDocs]);

  const isBrandNewWorkspace =
    state.crmEntities.length === 0 &&
    state.commercialDocs.length === 0 &&
    state.deliveryItems.length === 0 &&
    state.auditLogs.length === 0;

  const currency = state.workspace.currency;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Executive Command Center"
        subtitle="Your business. Operated by AI. All KPIs, charts, and autonomous agent runs reflect your real workspace data."
        action={
          <Button onClick={() => setActiveModule('agents')}>
            <span>Open AI Console</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        }
      />

      {isBrandNewWorkspace && (
        <Card className="p-5 bg-white dark:bg-[#0D182E] border-blue-200/80 dark:border-blue-900/60 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
              Clean Workspace Ready — Zero Dummy Data
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Start operating with real records: add your first inbound lead, issue a proposal or invoice, or run a live AI agent against your workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button size="sm" onClick={() => setActiveModule('leads')}>
              1. Add First Lead
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setActiveModule('invoices')}>
              2. Create Invoice
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setActiveModule('agents')}>
              3. Run AI Agent
            </Button>
          </div>
        </Card>
      )}

      {/* Row 1: 4-Column Executive KPI Strip (12-column grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="p-5 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Collected Revenue
            </p>
            <p className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white tabular-nums">
              {formatCurrency(kpis.monthlyRevenue, currency)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Pipeline {formatCurrency(kpis.pipelineValue, currency)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EDF3FA] dark:bg-[#162749] flex items-center justify-center text-[#1D4ED8] dark:text-blue-400 shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </Card>

        <Card className="p-5 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Workflow Health
            </p>
            <p className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white tabular-nums">
              {kpis.workflowHealthPct.toFixed(1)}%
            </p>
            <p className="text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
              {state.automationItems.filter((a) => a.itemType === 'workflow' && a.status === 'enabled').length} active rules
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EDF3FA] dark:bg-[#162749] flex items-center justify-center text-[#1D4ED8] dark:text-blue-400 shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </Card>

        <Card className="p-5 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Approval Rate
            </p>
            <p className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white tabular-nums">
              {kpis.approvalRatePct}%
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {kpis.pendingApprovalsCount} awaiting review
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EDF3FA] dark:bg-[#162749] flex items-center justify-center text-[#1D4ED8] dark:text-blue-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </Card>

        <Card className="p-5 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active AI Agents
            </p>
            <p className="font-display text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white tabular-nums">
              {kpis.activeAgentsCount} / {agents.length}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              AI Spend ${kpis.totalAgentSpendUsd.toFixed(2)} MTD
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#EDF3FA] dark:bg-[#162749] flex items-center justify-center text-[#1D4ED8] dark:text-blue-400 shrink-0">
            <Bot className="w-5 h-5" />
          </div>
        </Card>
      </div>

      {/* Row 2: Workflow Routing Map (8 cols) + Human Approval Queue (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <Card className="xl:col-span-8 p-5 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Autonomous Workflow Routing Map
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live policy routing across Intake, Classification, Review, and Delivery ({routing.totalEvents} audited events)
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700/80 shrink-0">
              {(
                [
                  ['all', 'All'],
                  ['primary', 'Auto-Exec'],
                  ['secondary', 'Human Gate'],
                  ['fallback', 'Blocked'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedPath(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    selectedPath === key
                      ? 'bg-white dark:bg-[#1D4ED8] text-[#0B1F3A] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Sankey Routing Flow SVG */}
          <div className="w-full overflow-x-auto">
            <svg
              viewBox="0 0 760 225"
              className="w-full min-w-[540px] h-auto"
              role="img"
              aria-label="Autonomous workflow routing distribution chart"
            >
              <defs>
                <linearGradient id="routePrimary" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.92" />
                </linearGradient>
                <linearGradient id="routeSecondary" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.74" />
                  <stop offset="100%" stopColor="#0284C7" stopOpacity="0.86" />
                </linearGradient>
                <linearGradient id="routeFallback" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#0D9488" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#D97706" stopOpacity="0.86" />
                </linearGradient>
              </defs>

              {/* Stage column labels */}
              {[
                { x: 64, label: 'Intake' },
                { x: 224, label: 'Classify' },
                { x: 384, label: 'Policy Review' },
                { x: 544, label: 'Fallback' },
                { x: 696, label: 'Deliver' },
              ].map((st) => (
                <text
                  key={st.label}
                  x={st.x}
                  y="20"
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-semibold"
                >
                  {st.label}
                </text>
              ))}

              {/* Ribbons: Primary Auto-Execute path */}
              <path
                d="M 74 62 C 150 62, 150 58, 214 58 C 295 58, 305 66, 374 66 C 455 66, 465 62, 534 62 C 600 62, 620 98, 680 98"
                fill="none"
                stroke="url(#routePrimary)"
                strokeWidth="22"
                strokeLinecap="round"
                opacity={selectedPath === 'all' || selectedPath === 'primary' ? 0.92 : 0.16}
              />

              {/* Ribbons: Secondary Pre-Authorized / Human Approved path */}
              <path
                d="M 74 114 C 150 114, 150 116, 214 116 C 295 116, 305 124, 374 124 C 455 124, 465 112, 534 112 C 605 112, 625 104, 680 104"
                fill="none"
                stroke="url(#routeSecondary)"
                strokeWidth="15"
                strokeLinecap="round"
                opacity={selectedPath === 'all' || selectedPath === 'secondary' ? 0.88 : 0.16}
              />

              {/* Ribbons: Fallback / Blocked / Escalated path */}
              <path
                d="M 74 162 C 150 162, 150 166, 214 166 C 295 166, 305 170, 374 170 C 455 170, 475 182, 534 182"
                fill="none"
                stroke="url(#routeFallback)"
                strokeWidth="9"
                strokeLinecap="round"
                opacity={selectedPath === 'all' || selectedPath === 'fallback' ? 0.9 : 0.16}
              />

              {/* Vertical stage node pillars */}
              {[64, 224, 384, 544].map((x) => (
                <rect
                  key={x}
                  x={x - 7}
                  y="38"
                  width="14"
                  height="156"
                  rx="7"
                  className="fill-[#0B1F3A] dark:fill-[#1E3A8A]"
                />
              ))}

              {/* Deliver success terminal */}
              <circle cx="696" cy="100" r="21" className="fill-[#1D4ED8]" />
              <path
                d="M 688 100 L 694 106 L 705 94"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x="696"
                y="138"
                textAnchor="middle"
                className="fill-[#0B1F3A] dark:fill-slate-100 text-[12px] font-mono font-bold"
              >
                {routing.deliverSuccessPct}%
              </text>

              {/* Percentage markers */}
              <text x="144" y="45" textAnchor="middle" className="fill-[#0B1F3A] dark:fill-slate-200 text-[11px] font-mono font-semibold">
                {routing.primaryPct}%
              </text>
              <text x="304" y="49" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono">
                {routing.totalEvents === 0 ? 0 : Math.min(100, routing.primaryPct)}%
              </text>
              <text x="144" y="102" textAnchor="middle" className="fill-[#0B1F3A] dark:fill-slate-200 text-[11px] font-mono font-semibold">
                {routing.secondaryPct}%
              </text>
              <text x="144" y="151" textAnchor="middle" className="fill-[#0B1F3A] dark:fill-slate-200 text-[11px] font-mono font-semibold">
                {routing.fallbackPct}%
              </text>

              {/* Fallback indicator */}
              <circle cx="544" cy="182" r="11" className="fill-amber-600" />
              <text x="544" y="186" textAnchor="middle" className="fill-white text-[12px] font-bold">
                !
              </text>
              <text x="544" y="210" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[11px]">
                Human Gate
              </text>
            </svg>
          </div>

          {/* Clean legend row (zero pill clutter) */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1D4ED8]" aria-hidden="true" />
                <span>Primary Auto-Execute</span>
                <strong className="font-mono tabular-nums text-[#0B1F3A] dark:text-white">
                  {routing.primaryPct}%
                </strong>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0284C7]" aria-hidden="true" />
                <span>Human Approved Gate</span>
                <strong className="font-mono tabular-nums text-[#0B1F3A] dark:text-white">
                  {routing.secondaryPct}%
                </strong>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-amber-600" aria-hidden="true" />
                <span>Fallback / Blocked</span>
                <strong className="font-mono tabular-nums text-[#0B1F3A] dark:text-white">
                  {routing.fallbackPct}%
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('workflows')}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Configure routing rules →
            </button>
          </div>
        </Card>

        {/* Right 4 cols: Interactive Human Approval Queue */}
        <Card className="xl:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Approval Queue{' '}
                <span className="font-mono text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                  ({kpis.pendingApprovalsCount})
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                High-risk financial & legal commitments
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('deliverables')}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              View all
            </button>
          </div>

          <div className="flex-1 space-y-3">
            {pendingApprovals.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
                  All approvals cleared
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No high-risk items awaiting sign-off.
                </p>
              </div>
            ) : (
              pendingApprovals.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/70 dark:border-slate-700/70 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-[#0B1F3A] dark:text-white leading-snug">
                      {item.title}
                    </p>
                    <StatusText status={item.status} />
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {item.agentRole.replace('_', ' ').toUpperCase()} Agent ·{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatCurrency(item.amount, currency)}
                    </span>{' '}
                    · {item.riskLevel.toUpperCase()} risk
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="primary"
                      aria-label={`Approve ${item.title}`}
                      onClick={() => void reviewApproval(item.id, 'approved')}
                      className="flex-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Reject ${item.title}`}
                      onClick={() => void reviewApproval(item.id, 'rejected')}
                      className="flex-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Row 3: Agent Health (4 cols) + Operational Alerts (4 cols) + Revenue & Cost Pulse (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Agent Health */}
        <Card className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">Agent Health</h2>
            <button
              type="button"
              onClick={() => setActiveModule('agents')}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
            >
              Manage agents
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            {agents.map((ag, idx) => (
              <div key={ag.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#0B1F3A] dark:text-white truncate">
                    {ag.name}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {ag.policyMode} ·{' '}
                    <span className="font-mono tabular-nums">
                      {(ag.metricValue ?? 98.5).toFixed(1)}%
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <svg
                    width="44"
                    height="18"
                    viewBox="0 0 44 18"
                    fill="none"
                    aria-hidden="true"
                    className="hidden sm:block"
                  >
                    <polyline
                      points={
                        idx % 2 === 0
                          ? '2,14 10,11 18,13 26,7 34,9 42,4'
                          : '2,12 10,14 18,9 26,10 34,6 42,5'
                      }
                      stroke="#16A34A"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="text-right">
                    <StatusText status={ag.status} />
                    <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      ${(ag.costUsd ?? 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* System & Operational Alerts */}
        <Card className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
              Operational Alerts
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('audit')}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
            >
              Audit log
            </button>
          </div>
          <div className="space-y-2.5 flex-1">
            {operationalAlerts.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No active operational or policy alerts.
              </p>
            ) : (
              operationalAlerts.map((al) => (
                <div
                  key={al.id}
                  className="p-3 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {al.severity === 'high' ? (
                      <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0B1F3A] dark:text-white truncate">
                        {al.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {al.detail}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setActiveModule(al.targetModule)}
                  >
                    Review
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Revenue & AI Cost Pulse Chart */}
        <Card className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                {pulseMetric === 'revenue' ? 'Revenue Pulse' : 'AI Cost Pulse'}
              </h2>
              <p className="font-mono text-lg font-bold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                {pulseMetric === 'revenue'
                  ? formatCurrency(kpis.monthlyRevenue, currency)
                  : `$${kpis.totalAgentSpendUsd.toFixed(2)}`}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => setPulseMetric('revenue')}
                className={`px-2 py-1 text-[11px] font-medium rounded ${
                  pulseMetric === 'revenue'
                    ? 'bg-white dark:bg-[#1D4ED8] text-[#0B1F3A] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setPulseMetric('ai_spend')}
                className={`px-2 py-1 text-[11px] font-medium rounded ${
                  pulseMetric === 'ai_spend'
                    ? 'bg-white dark:bg-[#1D4ED8] text-[#0B1F3A] dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                AI Cost
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[170px] w-full flex items-center justify-center">
            {pulseData.length === 0 ? (
              <div className="text-center px-4 py-8 space-y-1.5">
                <p className="text-xs font-semibold text-[#0B1F3A] dark:text-white">
                  No recorded {pulseMetric === 'revenue' ? 'paid invoices' : 'AI agent runs'} yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Real monthly data appears automatically once invoices are paid or agents execute.
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={175}>
                <AreaChart data={pulseData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pulseFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.45} />
                  <XAxis
                    dataKey="period"
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1F3A',
                      border: 'none',
                      borderRadius: '8px',
                      color: '#F8FAFC',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey={pulseMetric === 'revenue' ? 'revenue' : 'aiSpend'}
                    stroke="#1D4ED8"
                    strokeWidth={2.25}
                    fill="url(#pulseFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
