import React, { useMemo, useState } from 'react';
import { Download, Plus, RotateCcw, ShieldCheck } from 'lucide-react';
import { computeExecutiveKpis } from '../../lib/policyEngine';
import { useBusinessOs } from '../../lib/store';
import { formatCurrency, formatDateShort } from '../../lib/utils';
import type { CurrencyCode, WorkspaceSettings } from '../../types/os';
import {
  Button,
  Card,
  FieldLabel,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusText,
} from '../ui/Primitives';

export function GovernanceAdminModule({
  mode,
}: {
  mode: 'team' | 'billing' | 'audit' | 'settings';
}) {
  const {
    state,
    capabilities,
    addAutomationItem,
    updateWorkspaceSettings,
    exportWorkspaceJson,
    resetDemoWorkspace,
    darkMode,
    toggleDarkMode,
    notify,
  } = useBusinessOs();

  const [auditFilter, setAuditFilter] = useState('all');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: '',
    role: 'Delivery Director',
    policyMode: 'Projects, Portal & Deliverables',
  });

  const [settingsDraft, setSettingsDraft] = useState<WorkspaceSettings>(state.workspace);

  const kpis = useMemo(() => computeExecutiveKpis(state), [state]);

  const handleDownloadExport = () => {
    const json = exportWorkspaceJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `autonomaos-workspace-${state.workspace.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Data export downloaded', 'Complete tenant JSON snapshot exported.', 'success');
  };

  if (mode === 'team') {
    const members = state.automationItems.filter((a) => a.itemType === 'teamMember');

    const handleInvite = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!inviteForm.name.trim()) return;
      await addAutomationItem({
        itemType: 'teamMember',
        name: inviteForm.name.trim(),
        category: inviteForm.role,
        status: 'active',
        policyMode: inviteForm.policyMode,
        summary: `Assigned RBAC role ${inviteForm.role} with scoped module permissions.`,
      });
      setInviteForm({
        name: '',
        role: 'Delivery Director',
        policyMode: 'Projects, Portal & Deliverables',
      });
      setInviteOpen(false);
      notify('Team member added', `${inviteForm.name.trim()} provisioned with RBAC scope.`, 'success');
    };

    return (
      <div className="space-y-6">
        <PageHeader
          title="Team & Permissions Management"
          subtitle="Role-Based Access Control (RBAC) governing human approval authority across financial, legal, delivery, and security workflows."
          action={
            <Button onClick={() => setInviteOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>Add Team Member</span>
            </Button>
          }
        />

        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-[#F8FAFD] dark:bg-[#0A1324]">
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Approval Authority Scope</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3.5 px-4 font-semibold text-[#0B1F3A] dark:text-white">
                      {m.name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{m.category}</td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      <p className="font-medium text-[#0B1F3A] dark:text-slate-200">{m.policyMode}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.summary}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={m.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal open={inviteOpen} title="Provision Team Member" onClose={() => setInviteOpen(false)}>
          <form onSubmit={handleInvite} className="space-y-4">
            <div>
              <FieldLabel htmlFor="tm-name">Full Name *</FieldLabel>
              <Input
                id="tm-name"
                value={inviteForm.name}
                onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                placeholder="e.g. Jordan Reyes"
              />
            </div>
            <div>
              <FieldLabel htmlFor="tm-role">RBAC Role</FieldLabel>
              <Select
                id="tm-role"
                value={inviteForm.role}
                onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
              >
                <option value="Admin · Operations">Admin · Operations</option>
                <option value="Finance Controller">Finance Controller</option>
                <option value="Delivery Director">Delivery Director</option>
                <option value="Viewer (Read-Only)">Viewer (Read-Only)</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="tm-scope">Approval Scope</FieldLabel>
              <Input
                id="tm-scope"
                value={inviteForm.policyMode}
                onChange={(e) => setInviteForm({ ...inviteForm, policyMode: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Member</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  if (mode === 'billing') {
    const tiers: Array<{
      id: WorkspaceSettings['planTier'];
      name: string;
      audience: string;
      price: string;
      limits: string;
    }> = [
      {
        id: 'growth',
        name: 'Growth OS',
        audience: 'For early-stage operations teams',
        price: '$299 / month',
        limits: 'Up to 3 AI agents · 5 seats · 2,500 automated runs/mo',
      },
      {
        id: 'enterprise',
        name: 'Enterprise OS',
        audience: 'For scaling multi-department businesses',
        price: '$899 / month',
        limits: 'All 5 AI agents · 25 seats · Unlimited approvals & audit logs',
      },
      {
        id: 'autonomous_scale',
        name: 'Autonomous Scale',
        audience: 'For global multi-entity enterprises',
        price: '$2,400 / month',
        limits: 'Dedicated tenant SLA · Custom webhooks · Unlimited seats & runs',
      },
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          title="Subscription & Billing Management"
          subtitle="Manage platform plan tiers, metered AI orchestration usage, and payment infrastructure."
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Current Plan</p>
            <p className="text-lg font-bold text-[#0B1F3A] dark:text-white mt-1 capitalize">
              {state.workspace.planTier.replace('_', ' ')}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Metered AI Spend (MTD)</p>
            <p className="font-mono text-lg font-bold text-[#1D4ED8] dark:text-blue-400 tabular-nums mt-1">
              ${kpis.totalAgentSpendUsd.toFixed(2)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Active Team Seats</p>
            <p className="font-mono text-lg font-bold text-[#0B1F3A] dark:text-white tabular-nums mt-1">
              {state.automationItems.filter((a) => a.itemType === 'teamMember').length} seats
            </p>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {tiers.map((tier) => {
            const current = state.workspace.planTier === tier.id;
            return (
              <Card
                key={tier.id}
                className={`p-5 flex flex-col justify-between gap-4 ${
                  current ? 'ring-2 ring-[#1D4ED8] dark:ring-blue-500' : ''
                }`}
              >
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                    {tier.audience}
                  </p>
                  <h2 className="text-lg font-bold text-[#0B1F3A] dark:text-white">{tier.name}</h2>
                  <p className="font-mono text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                    {tier.price}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                    {tier.limits}
                  </p>
                </div>
                <Button
                  variant={current ? 'secondary' : 'primary'}
                  disabled={current}
                  onClick={() => void updateWorkspaceSettings({ planTier: tier.id })}
                >
                  {current ? 'Active Plan' : `Switch to ${tier.name}`}
                </Button>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  if (mode === 'audit') {
    const filteredLogs = state.auditLogs.filter((l) =>
      auditFilter === 'all' ? true : l.outcome === auditFilter
    );

    return (
      <div className="space-y-6">
        <PageHeader
          title="Audit Logs & Security Center"
          subtitle="Immutable append-only audit trail covering every AI recommendation, tool call, human approval, and blocked prompt-injection event."
          action={
            <Button variant="secondary" onClick={handleDownloadExport}>
              <Download className="w-4 h-4" />
              <span>Export Audit & Data (JSON)</span>
            </Button>
          }
        />

        {/* Verified Security Controls Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Tenant Isolation</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Firestore rules enforce ownerId & Master Gate checks across all 9 collections.
            </p>
          </Card>
          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Prompt-Injection Guard</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {state.workspace.promptInjectionGuard
                ? 'Active server-side scanning before Gemini execution.'
                : 'Currently paused in Settings.'}
            </p>
          </Card>
          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Webhook Signatures</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              HMAC-SHA256 constant-time verification for Stripe & Razorpay webhooks.
            </p>
          </Card>
          <Card className="p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>Immutable Ledger</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Audit records deny update/delete; terminal approvals lock permanently.
            </p>
          </Card>
        </div>

        {/* Filterable Audit Table */}
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
              Immutable Event Trail ({filteredLogs.length})
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200 dark:border-slate-700">
              {(['all', 'executed', 'queued_approval', 'approved', 'rejected', 'blocked'] as const).map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAuditFilter(key)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      auditFilter === key
                        ? 'bg-white dark:bg-[#1D4ED8] text-[#0B1F3A] dark:text-white shadow-xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-[#0B1F3A] dark:hover:text-white'
                    }`}
                  >
                    {key === 'all' ? 'All' : key.replace('_', ' ')}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-[#F8FAFD] dark:bg-[#0A1324]">
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action & Details</th>
                  <th className="py-3 px-4">Module / Risk</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-4 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#F4F8FC]/60 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <p className="font-semibold text-[#0B1F3A] dark:text-white">{log.actor}</p>
                      <p className="text-[11px] text-slate-400">{log.actorType}</p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#0B1F3A] dark:text-slate-100">{log.action}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {log.details}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {log.targetModule} · {log.riskLevel}
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={log.outcome} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateShort(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    );
  }

  // Global Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateWorkspaceSettings({
      companyName: settingsDraft.companyName.trim() || state.workspace.companyName,
      currency: settingsDraft.currency,
      timezone: settingsDraft.timezone,
      autoApproveInvoiceLimit: Math.max(0, Number(settingsDraft.autoApproveInvoiceLimit) || 0),
      autoApproveRefundLimit: Math.max(0, Number(settingsDraft.autoApproveRefundLimit) || 0),
      autoApproveDiscountPct: Math.min(50, Math.max(0, Number(settingsDraft.autoApproveDiscountPct) || 0)),
      promptInjectionGuard: settingsDraft.promptInjectionGuard,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Workspace Settings"
        subtitle="Configure organization profile, autonomous financial safety thresholds, prompt-injection defense, and data portability."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-8 p-6">
          <form onSubmit={handleSaveSettings} className="space-y-5">
            <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
              Organization & Financial Safety Thresholds
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FieldLabel htmlFor="set-company">Organization Name</FieldLabel>
                <Input
                  id="set-company"
                  value={settingsDraft.companyName}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, companyName: e.target.value })
                  }
                />
              </div>
              <div>
                <FieldLabel htmlFor="set-currency">Base Currency</FieldLabel>
                <Select
                  id="set-currency"
                  value={settingsDraft.currency}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      currency: e.target.value as CurrencyCode,
                    })
                  }
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="INR">INR (₹)</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <FieldLabel htmlFor="set-inv-limit">
                  Auto-Approve Invoice Limit ({settingsDraft.currency})
                </FieldLabel>
                <Input
                  id="set-inv-limit"
                  type="number"
                  min="0"
                  step="250"
                  value={settingsDraft.autoApproveInvoiceLimit}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      autoApproveInvoiceLimit: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div>
                <FieldLabel htmlFor="set-ref-limit">
                  Auto-Approve Refund Limit ({settingsDraft.currency})
                </FieldLabel>
                <Input
                  id="set-ref-limit"
                  type="number"
                  min="0"
                  step="50"
                  value={settingsDraft.autoApproveRefundLimit}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      autoApproveRefundLimit: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div>
                <FieldLabel htmlFor="set-disc-limit">Max Autonomous Discount (%)</FieldLabel>
                <Input
                  id="set-disc-limit"
                  type="number"
                  min="0"
                  max="50"
                  value={settingsDraft.autoApproveDiscountPct}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      autoApproveDiscountPct: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>

            <label className="flex items-start gap-3 p-3.5 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200 dark:border-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.promptInjectionGuard}
                onChange={(e) =>
                  setSettingsDraft({ ...settingsDraft, promptInjectionGuard: e.target.checked })
                }
                className="mt-0.5 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <div>
                <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                  Enforce Server-Side Prompt-Injection & Policy Override Guard
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Blocks directives attempting to override system prompts, bypass human approvals,
                  or execute unrestricted queries before reaching Gemini.
                </p>
              </div>
            </label>

            <div className="flex justify-end">
              <Button type="submit">Save Governance Policy</Button>
            </div>
          </form>
        </Card>

        <Card className="lg:col-span-4 p-6 space-y-5">
          <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
            Appearance & Data Portability
          </h2>
          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <p>
              Workspace Tenant ID:{' '}
              <span className="font-mono text-[#0B1F3A] dark:text-white">{state.workspace.id}</span>
            </p>
            <p>
              Firebase Project:{' '}
              <span className="font-mono text-[#0B1F3A] dark:text-white">
                {capabilities?.firebaseProjectId || 'Provisioned'}
              </span>
            </p>
            <p>
              Current Thresholds:{' '}
              <span className="font-mono tabular-nums">
                {formatCurrency(state.workspace.autoApproveInvoiceLimit, state.workspace.currency)}{' '}
                inv · {formatCurrency(state.workspace.autoApproveRefundLimit, state.workspace.currency)}{' '}
                refund · {state.workspace.autoApproveDiscountPct}% disc
              </span>
            </p>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <Button variant="secondary" onClick={toggleDarkMode} className="w-full">
              {darkMode ? 'Switch to Light Enterprise Theme' : 'Switch to Deep Navy Console'}
            </Button>
            <Button variant="secondary" onClick={handleDownloadExport} className="w-full">
              <Download className="w-4 h-4" />
              <span>Export All Workspace Data (JSON)</span>
            </Button>
            <Button variant="ghost" onClick={resetDemoWorkspace} className="w-full text-red-600 dark:text-red-400">
              <RotateCcw className="w-4 h-4" />
              <span>Clear Local Session Data</span>
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
