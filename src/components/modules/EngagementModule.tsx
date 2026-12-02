import React, { useMemo, useState } from 'react';
import { BookOpen, Pause, Play, Plus, Send } from 'lucide-react';
import { useBusinessOs } from '../../lib/store';
import { formatDateShort } from '../../lib/utils';
import type { EngagementItem } from '../../types/os';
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

export function EngagementModule({
  mode,
}: {
  mode: 'communications' | 'followups' | 'knowledge';
}) {
  const { state, addEngagementItem, updateEngagementItem, notify } = useBusinessOs();
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    title: '',
    counterparty: '',
    channel: mode === 'knowledge' ? 'All AI Agents' : 'Email',
    content: '',
  });

  const itemType: EngagementItem['itemType'] =
    mode === 'communications'
      ? 'communication'
      : mode === 'followups'
        ? 'followup'
        : 'knowledge';

  const items = useMemo(
    () => state.engagementItems.filter((e) => e.itemType === itemType),
    [itemType, state.engagementItems]
  );

  const meta = {
    communications: {
      title: 'Customer Communication Hub',
      subtitle: 'Review AI-drafted client updates, approve outbound messages, and maintain full multi-channel communication logs.',
      cta: 'Compose Message',
    },
    followups: {
      title: 'Automated Follow-Up Sequences',
      subtitle: 'Configure recurring sales qualification and invoice dunning cadences executed automatically by specialized agents.',
      cta: 'New Sequence',
    },
    knowledge: {
      title: 'Business Knowledge Base',
      subtitle: 'Authorized SOPs, pricing guardrails, and delivery playbooks injected directly into server-side AI Agent reasoning context.',
      cta: 'Add SOP Article',
    },
  }[mode];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      setFormError('Title and content are required.');
      return;
    }
    setFormError('');
    await addEngagementItem({
      itemType,
      title: form.title.trim(),
      counterparty: form.counterparty.trim() || 'Workspace Audience',
      channel: form.channel,
      status:
        mode === 'communications'
          ? 'draft_ready'
          : mode === 'followups'
            ? 'active'
            : 'published',
      content: form.content.trim(),
      scheduledAt: new Date().toISOString(),
    });
    setForm({
      title: '',
      counterparty: '',
      channel: mode === 'knowledge' ? 'All AI Agents' : 'Email',
      content: '',
    });
    setModalOpen(false);
    notify('Saved', `${form.title.trim()} added to ${meta.title}.`, 'success');
  };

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

      {items.length === 0 ? (
        <Card>
          <EmptyState
            title={`No ${mode} records yet`}
            description="Create a structured record to ground autonomous communications and agent playbooks."
            action={<Button onClick={() => setModalOpen(true)}>{meta.cta}</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((item) => (
            <Card key={item.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400">
                      {item.counterparty} · {item.channel}
                    </p>
                    <h2 className="text-sm font-bold text-[#0B1F3A] dark:text-white mt-0.5">
                      {item.title}
                    </h2>
                  </div>
                  <StatusText status={item.status} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {item.content}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-400">
                  Updated {formatDateShort(item.updatedAt)}
                </span>
                <div className="flex items-center gap-2">
                  {mode === 'communications' && item.status !== 'sent' && (
                    <Button
                      size="sm"
                      onClick={() => {
                        void updateEngagementItem(item.id, { status: 'sent' });
                        notify('Communication sent', `Dispatched "${item.title}" via ${item.channel}.`, 'success');
                      }}
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Approve & Send</span>
                    </Button>
                  )}
                  {mode === 'followups' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const next = item.status === 'active' ? 'paused' : 'active';
                        void updateEngagementItem(item.id, { status: next });
                        notify(
                          next === 'active' ? 'Sequence resumed' : 'Sequence paused',
                          item.title,
                          'info'
                        );
                      }}
                    >
                      {item.status === 'active' ? (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Resume</span>
                        </>
                      )}
                    </Button>
                  )}
                  {mode === 'knowledge' && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Indexed for Agents</span>
                    </span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={meta.cta} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && <p className="text-xs text-red-600">{formError}</p>}
          <div>
            <FieldLabel htmlFor="eng-title">Title / Subject *</FieldLabel>
            <Input
              id="eng-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={
                mode === 'knowledge'
                  ? 'e.g. Enterprise Onboarding SLA Policy'
                  : 'e.g. Q4 Executive Check-in'
              }
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <FieldLabel htmlFor="eng-counterparty">
                {mode === 'knowledge' ? 'Owner Department' : 'Recipient / Segment'}
              </FieldLabel>
              <Input
                id="eng-counterparty"
                value={form.counterparty}
                onChange={(e) => setForm({ ...form, counterparty: e.target.value })}
                placeholder={mode === 'knowledge' ? 'Commercial Ops' : 'Client Name · Company'}
              />
            </div>
            <div>
              <FieldLabel htmlFor="eng-channel">
                {mode === 'knowledge' ? 'Authorized Agents' : 'Channel'}
              </FieldLabel>
              <Select
                id="eng-channel"
                value={form.channel}
                onChange={(e) => setForm({ ...form, channel: e.target.value })}
              >
                {mode === 'knowledge' ? (
                  <>
                    <option value="All AI Agents">All AI Agents</option>
                    <option value="Sales & Finance Agents">Sales & Finance Agents</option>
                    <option value="Project Agent">Project Agent</option>
                    <option value="Customer Success Agent">Customer Success Agent</option>
                  </>
                ) : (
                  <>
                    <option value="Email">Email</option>
                    <option value="Client Portal">Client Portal</option>
                    <option value="Email + Portal">Email + Portal</option>
                  </>
                )}
              </Select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="eng-content">Body / Policy Rules *</FieldLabel>
            <Textarea
              id="eng-content"
              rows={4}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write clear instructions, sequence steps, or client communication text..."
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
