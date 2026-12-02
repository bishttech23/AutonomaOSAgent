import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search, Trash2 } from 'lucide-react';
import { useBusinessOs } from '../../lib/store';
import { formatCurrency, formatDateShort } from '../../lib/utils';
import type { CrmEntity } from '../../types/os';
import {
  Button,
  Card,
  EmptyState,
  FieldLabel,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusText,
  Textarea,
} from '../ui/Primitives';

const PIPELINE_STAGES: Array<{ id: string; label: string; prob: number }> = [
  { id: 'discovery', label: 'Discovery', prob: 0.35 },
  { id: 'proposal_sent', label: 'Proposal Sent', prob: 0.6 },
  { id: 'negotiation', label: 'Negotiation', prob: 0.8 },
  { id: 'closed_won', label: 'Closed Won', prob: 1.0 },
];

export function RevenueCrmModule({
  mode,
}: {
  mode: 'crm' | 'leads' | 'pipeline' | 'retention';
}) {
  const {
    state,
    addCrmEntity,
    updateCrmEntity,
    qualifyLeadToDeal,
    addCommercialDoc,
    deleteRecord,
    setActiveModule,
    notify,
  } = useBusinessOs();

  const [filterText, setFilterText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    company: '',
    title: '',
    contactName: '',
    contactEmail: '',
    value: '',
    source: 'Enterprise Inbound',
    notes: '',
  });

  const entityType: CrmEntity['entityType'] =
    mode === 'leads'
      ? 'lead'
      : mode === 'pipeline'
        ? 'deal'
        : mode === 'retention'
          ? 'renewal'
          : 'customer';

  const items = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return state.crmEntities.filter((e) => {
      if (e.entityType !== entityType) return false;
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (!q) return true;
      return (
        e.company.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.contactName.toLowerCase().includes(q)
      );
    });
  }, [entityType, filterText, state.crmEntities, statusFilter]);

  const currency = state.workspace.currency;

  const meta = {
    crm: {
      title: 'Customer Relationship Management',
      subtitle: 'Unified enterprise accounts, contacts, lifetime contract values, and Customer Success health.',
      cta: 'Add Customer',
    },
    leads: {
      title: 'Lead Acquisition & Qualification',
      subtitle: 'Score incoming prospects, enforce ICP fit criteria, and promote qualified leads directly into the Sales Pipeline.',
      cta: 'Add Lead',
    },
    pipeline: {
      title: 'Sales Pipeline',
      subtitle: 'Track deals across Discovery, Proposal Sent, Negotiation, and Closed Won with weighted revenue forecasting.',
      cta: 'New Deal',
    },
    retention: {
      title: 'Customer Retention & Renewals',
      subtitle: 'Monitor upcoming renewals, expansion opportunities, and churn risk flags coordinated by the Customer Success Agent.',
      cta: 'Track Renewal',
    },
  }[mode];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim() || !form.title.trim() || !form.contactName.trim()) {
      setFormError('Company name, opportunity title, and contact name are required.');
      return;
    }
    const parsedVal = Number(form.value);
    if (!Number.isFinite(parsedVal) || parsedVal < 0) {
      setFormError('Enter a valid non-negative contract value.');
      return;
    }
    setFormError('');
    await addCrmEntity({
      entityType,
      company: form.company.trim(),
      title: form.title.trim(),
      contactName: form.contactName.trim(),
      contactEmail: form.contactEmail.trim() || undefined,
      value: parsedVal,
      status:
        entityType === 'lead'
          ? 'new'
          : entityType === 'deal'
            ? 'discovery'
            : entityType === 'renewal'
              ? 'upcoming'
              : 'active',
      score: entityType === 'lead' ? 82 : 90,
      source: form.source,
      assignedAgent: entityType === 'customer' || entityType === 'renewal' ? 'customer_success' : 'sales',
      nextActionDate: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
      notes: form.notes.trim() || undefined,
    });
    setForm({
      company: '',
      title: '',
      contactName: '',
      contactEmail: '',
      value: '',
      source: 'Enterprise Inbound',
      notes: '',
    });
    setModalOpen(false);
    notify('Record added', `${form.company.trim()} saved to ${meta.title}.`, 'success');
  };

  const handleCreateProposalFromDeal = async (deal: CrmEntity) => {
    const ref = `PROP-2026-${Math.floor(100 + Math.random() * 899)}`;
    await addCommercialDoc({
      docType: 'proposal',
      referenceCode: ref,
      title: deal.title,
      clientName: deal.company,
      status: 'sent',
      amount: deal.value,
      discountPct: 5,
      currency,
      dueDate: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
      summary: `Generated from pipeline deal (${deal.company}) for ${deal.contactName}.`,
    });
    await updateCrmEntity(deal.id, { status: 'proposal_sent' });
    notify('Proposal created', `${ref} generated and deal moved to Proposal Sent.`, 'success');
    setActiveModule('proposals');
  };

  const totalValue = items.reduce((acc, i) => acc + i.value, 0);
  const weightedForecast =
    mode === 'pipeline'
      ? items.reduce((acc, d) => {
          const st = PIPELINE_STAGES.find((s) => s.id === d.status);
          return acc + d.value * (st?.prob ?? 0.5);
        }, 0)
      : totalValue;

  return (
    <div className="space-y-6">
      <PageHeader
        title={meta.title}
        subtitle={meta.subtitle}
        action={
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>{meta.cta}</span>
          </Button>
        }
      />

      {/* Summary & Search Toolbar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
        <Card className="lg:col-span-5 p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {mode === 'pipeline' ? 'Total Pipeline / Weighted Forecast' : 'Active Portfolio Value'}
            </p>
            <p className="font-mono text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums mt-0.5">
              {formatCurrency(totalValue, currency)}
              {mode === 'pipeline' && (
                <span className="text-sm font-medium text-[#1D4ED8] dark:text-blue-400 ml-2">
                  / {formatCurrency(Math.round(weightedForecast), currency)}
                </span>
              )}
            </p>
          </div>
          <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {items.length} records
          </p>
        </Card>

        <div className="lg:col-span-7 flex flex-wrap items-center gap-3 justify-end">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={`Search ${mode}...`}
              className="pl-9"
              aria-label={`Search ${mode}`}
            />
          </div>
          {mode !== 'pipeline' && (
            <Select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-44"
            >
              <option value="all">All Statuses</option>
              {mode === 'leads' && (
                <>
                  <option value="new">New</option>
                  <option value="qualified">Qualified</option>
                  <option value="converted">Converted</option>
                </>
              )}
              {mode === 'crm' && (
                <>
                  <option value="active">Active</option>
                  <option value="at_risk">At Risk</option>
                </>
              )}
              {mode === 'retention' && (
                <>
                  <option value="expansion_ready">Expansion Ready</option>
                  <option value="at_risk">At Risk</option>
                  <option value="renewed">Renewed</option>
                </>
              )}
            </Select>
          )}
        </div>
      </div>

      {/* Pipeline Kanban View vs Structured Table View */}
      {mode === 'pipeline' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {PIPELINE_STAGES.map((stage, stageIdx) => {
            const stageDeals = items.filter((d) => d.status === stage.id);
            const stageTotal = stageDeals.reduce((acc, d) => acc + d.value, 0);
            const nextStage = PIPELINE_STAGES[stageIdx + 1];

            return (
              <Card key={stage.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                  <div>
                    <h2 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                      {stage.label}
                    </h2>
                    <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatCurrency(stageTotal, currency)} · {Math.round(stage.prob * 100)}% prob
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                    {stageDeals.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {stageDeals.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No deals in stage</p>
                  ) : (
                    stageDeals.map((deal) => (
                      <div
                        key={deal.id}
                        className="p-3.5 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700/80 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0B1F3A] dark:text-white truncate">
                              {deal.company}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                              {deal.title}
                            </p>
                          </div>
                        </div>
                        <p className="font-mono text-sm font-bold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                          {formatCurrency(deal.value, currency)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {deal.contactName} · Next {formatDateShort(deal.nextActionDate)}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {nextStage && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                void updateCrmEntity(deal.id, { status: nextStage.id });
                                notify(
                                  'Deal advanced',
                                  `${deal.company} moved to ${nextStage.label}.`,
                                  'success'
                                );
                              }}
                            >
                              <span>Move to {nextStage.label}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Button>
                          )}
                          {stage.id !== 'closed_won' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void handleCreateProposalFromDeal(deal)}
                            >
                              Proposal
                            </Button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          {items.length === 0 ? (
            <EmptyState
              title={`No ${mode} records match`}
              description="Adjust your search filter or add a new record to begin automated lifecycle tracking."
              action={<Button onClick={() => setModalOpen(true)}>{meta.cta}</Button>}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-[#F8FAFD] dark:bg-[#0A1324]">
                    <th className="py-3 px-4">Company & Opportunity</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Score</th>
                    <th className="py-3 px-4 text-right">Value</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-[#F4F8FC]/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#0B1F3A] dark:text-white">
                          {item.company}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">{item.title}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-[#0B1F3A] dark:text-slate-200">{item.contactName}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.contactEmail || item.source || 'Direct'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={item.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {item.score ?? '—'}/100
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
                        {formatCurrency(item.value, currency)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {mode === 'leads' && item.status !== 'converted' && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => void qualifyLeadToDeal(item.id)}
                            >
                              Qualify to Pipeline
                            </Button>
                          )}
                          {mode === 'retention' && item.status !== 'renewed' && (
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                void updateCrmEntity(item.id, { status: 'renewed', score: 96 });
                                notify('Renewal confirmed', `${item.company} marked renewed.`, 'success');
                              }}
                            >
                              Mark Renewed
                            </Button>
                          )}
                          {mode === 'crm' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setActiveModule('portal')}
                            >
                              Client Portal
                            </Button>
                          )}
                          <button
                            type="button"
                            aria-label={`Delete ${item.company}`}
                            onClick={() => void deleteRecord('crmEntities', item.id, item.company)}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Create Record Modal with Explicit Validation */}
      <Modal open={modalOpen} title={meta.cta} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-3">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <FieldLabel htmlFor="crm-company">Company Name *</FieldLabel>
              <Input
                id="crm-company"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                placeholder="e.g. Apex Precision Robotics"
              />
            </div>
            <div>
              <FieldLabel htmlFor="crm-contact">Primary Contact *</FieldLabel>
              <Input
                id="crm-contact"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                placeholder="e.g. Claire Bennett"
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="crm-title">Opportunity / Account Title *</FieldLabel>
            <Input
              id="crm-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Global Quote-to-Cash Autonomous Deployment"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <FieldLabel htmlFor="crm-email">Contact Email</FieldLabel>
              <Input
                id="crm-email"
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                placeholder="name@company.com"
              />
            </div>
            <div>
              <FieldLabel htmlFor="crm-value">Contract Value ({currency}) *</FieldLabel>
              <Input
                id="crm-value"
                type="number"
                min="0"
                step="100"
                value={form.value}
                onChange={(e) => setForm({ ...form, value: e.target.value })}
                placeholder="48000"
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="crm-notes">Operational Notes</FieldLabel>
            <Textarea
              id="crm-notes"
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Scope, key stakeholders, or qualification context..."
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Record</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
