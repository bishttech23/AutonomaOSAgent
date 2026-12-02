import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Globe, Plus, ShieldCheck, X } from 'lucide-react';
import { useBusinessOs } from '../../lib/store';
import { formatCurrency, formatDateShort } from '../../lib/utils';
import type { DeliveryItem } from '../../types/os';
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

export function DeliveryPortalModule({
  mode,
}: {
  mode: 'projects' | 'portal' | 'deliverables';
}) {
  const {
    state,
    addDeliveryItem,
    updateDeliveryItem,
    reviewApproval,
    notify,
  } = useBusinessOs();

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'project' | 'task' | 'deliverable'>('project');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    title: '',
    clientName: '',
    priority: 'high' as DeliveryItem['priority'],
    assignee: 'Project Agent',
    dueDate: new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10),
    description: '',
  });

  const projects = useMemo(
    () => state.deliveryItems.filter((d) => d.itemType === 'project'),
    [state.deliveryItems]
  );
  const tasks = useMemo(
    () => state.deliveryItems.filter((d) => d.itemType === 'task'),
    [state.deliveryItems]
  );
  const deliverables = useMemo(
    () => state.deliveryItems.filter((d) => d.itemType === 'deliverable'),
    [state.deliveryItems]
  );

  const clientNames = useMemo(() => {
    const set = new Set<string>();
    for (const c of state.crmEntities.filter((e) => e.entityType === 'customer')) set.add(c.company);
    for (const p of projects) set.add(p.clientName);
    return Array.from(set);
  }, [projects, state.crmEntities]);

  const [selectedClient, setSelectedClient] = useState(clientNames[0] || '');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.clientName.trim()) {
      setFormError('Title and client name are required.');
      return;
    }
    setFormError('');
    await addDeliveryItem({
      itemType: modalType,
      title: form.title.trim(),
      clientName: form.clientName.trim(),
      status:
        modalType === 'deliverable'
          ? 'awaiting_client'
          : modalType === 'task'
            ? 'todo'
            : 'in_progress',
      priority: form.priority,
      assignee: form.assignee.trim() || 'Project Agent',
      progressPct: modalType === 'deliverable' ? 100 : modalType === 'project' ? 10 : 0,
      dueDate: form.dueDate,
      description: form.description.trim() || undefined,
    });
    setForm({
      title: '',
      clientName: selectedClient,
      priority: 'high',
      assignee: 'Project Agent',
      dueDate: new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10),
      description: '',
    });
    setModalOpen(false);
    notify('Delivery record created', `Added ${modalType}: ${form.title.trim()}.`, 'success');
  };

  if (mode === 'portal') {
    const clientProjects = projects.filter((p) => p.clientName === selectedClient);
    const clientDeliverables = deliverables.filter((d) => d.clientName === selectedClient);
    const clientInvoices = state.commercialDocs.filter(
      (d) => d.docType === 'invoice' && d.clientName === selectedClient
    );

    return (
      <div className="space-y-6">
        <PageHeader
          title="Client Portal"
          subtitle="Live client-facing workspace view showing active milestones, invoices, and interactive deliverable sign-off."
          action={
            <div className="w-60">
              <Select
                aria-label="Preview client portal for account"
                value={selectedClient}
                onChange={(e) => setSelectedClient(e.target.value)}
              >
                {clientNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
          }
        />

        <Card className="p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#0B1F3A] dark:bg-[#1D4ED8] text-white flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                  {selectedClient} — Executive Delivery Portal
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tenant-isolated client access · Managed by {state.workspace.companyName}
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {clientProjects.length} active projects · {clientDeliverables.length} deliverables
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Milestones & Progress */}
            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                Active Delivery Milestones
              </h3>
              {clientProjects.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No active projects assigned to this client yet.
                </p>
              ) : (
                clientProjects.map((proj) => (
                  <div
                    key={proj.id}
                    className="p-4 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700/80 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
                        {proj.title}
                      </p>
                      <span className="font-mono text-xs font-bold text-[#1D4ED8] dark:text-blue-400 tabular-nums">
                        {proj.progressPct}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
                        style={{ width: `${proj.progressPct}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {proj.description} · Target {formatDateShort(proj.dueDate)}
                    </p>
                  </div>
                ))
              )}

              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white pt-2">
                Deliverables Awaiting Client Sign-Off
              </h3>
              <div className="space-y-2.5">
                {clientDeliverables.length === 0 ? (
                  <p className="text-xs text-slate-500">No deliverables shared yet.</p>
                ) : (
                  clientDeliverables.map((del) => (
                    <div
                      key={del.id}
                      className="p-4 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                          {del.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {del.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StatusText status={del.status} />
                        {del.status !== 'approved' && (
                          <Button
                            size="sm"
                            onClick={() => {
                              void updateDeliveryItem(del.id, { status: 'approved' });
                              notify(
                                'Deliverable approved',
                                `${del.title} signed off via Client Portal.`,
                                'success'
                              );
                            }}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Sign Off</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Client Billing Summary */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                Shared Invoices & Statements
              </h3>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                {clientInvoices.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500">No invoices issued for this account.</p>
                ) : (
                  clientInvoices.map((inv) => (
                    <div key={inv.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                          {inv.referenceCode}
                        </p>
                        <p className="text-xs font-medium text-[#0B1F3A] dark:text-white truncate">
                          {inv.title}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-xs font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                          {formatCurrency(inv.amount, inv.currency)}
                        </p>
                        <StatusText status={inv.status} />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  if (mode === 'deliverables') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Deliverables & Human Approval Center"
          subtitle="Review high-risk AI recommendations (financial limits, legal commitments, refunds) alongside client deliverable sign-offs."
          action={
            <Button
              onClick={() => {
                setModalType('deliverable');
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Request Deliverable Sign-Off</span>
            </Button>
          }
        />

        {/* High-Risk Human Approval Queue */}
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Human-in-the-Loop Governance Approvals
              </h2>
            </div>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {state.approvals.length} total requests
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-[#F8FAFD] dark:bg-[#0A1324]">
                  <th className="py-3 px-4">Request & Policy Rationale</th>
                  <th className="py-3 px-4">Agent / Risk</th>
                  <th className="py-3 px-4 text-right">Exposure</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {state.approvals.map((app) => {
                  const isOpen = app.status === 'pending' || app.status === 'escalated';
                  return (
                    <tr key={app.id} className="hover:bg-[#F4F8FC]/60 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 max-w-md">
                        <p className="font-semibold text-[#0B1F3A] dark:text-white">{app.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {app.rationale}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-[#0B1F3A] dark:text-slate-200">
                          {app.agentRole.replace('_', ' ').toUpperCase()} Agent
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {app.riskLevel.toUpperCase()} risk
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
                        {formatCurrency(app.amount, state.workspace.currency)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusText status={app.status} />
                        {app.reviewedBy && (
                          <p className="text-[11px] text-slate-400 mt-0.5">By {app.reviewedBy}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {isOpen ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              onClick={() => void reviewApproval(app.id, 'approved')}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void reviewApproval(app.id, 'rejected')}
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-mono">Locked</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Client Deliverables Table */}
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
              Client Deliverables Queue
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {deliverables.map((del) => (
              <div
                key={del.id}
                className="px-5 py-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
                    {del.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {del.clientName} · Reviewer: {del.assignee} · Due {formatDateShort(del.dueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusText status={del.status} />
                  {del.status !== 'approved' && (
                    <Button
                      size="sm"
                      onClick={() => {
                        void updateDeliveryItem(del.id, { status: 'approved' });
                        notify('Deliverable approved', `${del.title} marked approved.`, 'success');
                      }}
                    >
                      Approve Deliverable
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Modal open={modalOpen} title="Request Deliverable Sign-Off" onClose={() => setModalOpen(false)}>
          <form onSubmit={handleCreate} className="space-y-4">
            {formError && <p className="text-xs text-red-600">{formError}</p>}
            <div>
              <FieldLabel htmlFor="del-title">Deliverable Title *</FieldLabel>
              <Input
                id="del-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Phase 2 Production Readiness Sign-Off"
              />
            </div>
            <div>
              <FieldLabel htmlFor="del-client">Client Name *</FieldLabel>
              <Input
                id="del-client"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel htmlFor="del-desc">Acceptance Criteria</FieldLabel>
              <Textarea
                id="del-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Publish Deliverable</Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Projects & Tasks View
  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects & Task Management"
        subtitle="Coordinate milestones, deadlines, and automated tasks provisioned by the Project Delivery Agent."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setModalType('task');
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Add Task</span>
            </Button>
            <Button
              onClick={() => {
                setModalType('project');
                setModalOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </Button>
          </div>
        }
      />

      {/* Active Projects Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {projects.length === 0 ? (
          <Card className="lg:col-span-2">
            <EmptyState
              title="No active projects"
              description="Accept a proposal or create a new project to kick off autonomous milestone tracking."
              action={
                <Button
                  onClick={() => {
                    setModalType('project');
                    setModalOpen(true);
                  }}
                >
                  Create Project
                </Button>
              }
            />
          </Card>
        ) : (
          projects.map((proj) => (
            <Card key={proj.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                    {proj.clientName}
                  </p>
                  <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white mt-0.5">
                    {proj.title}
                  </h2>
                </div>
                <StatusText status={proj.status} />
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {proj.description}
              </p>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Lead: {proj.assignee} · Due {formatDateShort(proj.dueDate)}
                  </span>
                  <span className="font-mono font-bold text-[#0B1F3A] dark:text-white tabular-nums">
                    {proj.progressPct}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
                    style={{ width: `${proj.progressPct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {proj.progressPct < 100 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const nextPct = Math.min(100, proj.progressPct + 15);
                      void updateDeliveryItem(proj.id, {
                        progressPct: nextPct,
                        status: nextPct === 100 ? 'completed' : 'in_progress',
                      });
                    }}
                  >
                    Advance Milestone (+15%)
                  </Button>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Tasks Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
            Scheduled Delivery Tasks
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {tasks.length} tasks
          </span>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.map((task) => {
            const done = task.status === 'completed';
            return (
              <div
                key={task.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p
                    className={`text-xs font-semibold ${
                      done
                        ? 'line-through text-slate-400'
                        : 'text-[#0B1F3A] dark:text-white'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {task.clientName} · {task.assignee} · Priority {task.priority.toUpperCase()} ·
                    Due {formatDateShort(task.dueDate)}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusText status={task.status} />
                  <Button
                    size="sm"
                    variant={done ? 'ghost' : 'secondary'}
                    onClick={() =>
                      void updateDeliveryItem(task.id, {
                        status: done ? 'in_progress' : 'completed',
                        progressPct: done ? 50 : 100,
                      })
                    }
                  >
                    {done ? 'Reopen' : 'Complete'}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Modal
        open={modalOpen}
        title={modalType === 'project' ? 'New Delivery Project' : 'Add Delivery Task'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && <p className="text-xs text-red-600">{formError}</p>}
          <div>
            <FieldLabel htmlFor="proj-title">Title *</FieldLabel>
            <Input
              id="proj-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Automated ERP Billing Migration"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <FieldLabel htmlFor="proj-client">Client Name *</FieldLabel>
              <Input
                id="proj-client"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              />
            </div>
            <div>
              <FieldLabel htmlFor="proj-due">Target Deadline</FieldLabel>
              <Input
                id="proj-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <FieldLabel htmlFor="proj-priority">Priority</FieldLabel>
              <Select
                id="proj-priority"
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as DeliveryItem['priority'] })
                }
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
            </div>
            <div>
              <FieldLabel htmlFor="proj-assignee">Assignee / Agent</FieldLabel>
              <Input
                id="proj-assignee"
                value={form.assignee}
                onChange={(e) => setForm({ ...form, assignee: e.target.value })}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="proj-desc">Description</FieldLabel>
            <Textarea
              id="proj-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
