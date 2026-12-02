import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Plus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { evaluatePolicyGate } from '../../lib/policyEngine';
import { useBusinessOs } from '../../lib/store';
import { formatCurrency, formatDateShort } from '../../lib/utils';
import type { CommercialDoc } from '../../types/os';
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

export function CommercialFinanceModule({
  mode,
}: {
  mode: 'proposals' | 'agreements' | 'invoices';
}) {
  const {
    state,
    capabilities,
    addCommercialDoc,
    updateCommercialDoc,
    acceptProposalAndProvision,
    createPaymentSession,
    notify,
  } = useBusinessOs();

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [paymentLinks, setPaymentLinks] = useState<Record<string, string>>({});

  const docType: CommercialDoc['docType'] =
    mode === 'proposals' ? 'proposal' : mode === 'agreements' ? 'agreement' : 'invoice';

  const [form, setForm] = useState({
    clientName: '',
    title: '',
    amount: '',
    discountPct: '0',
    dueDate: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
    paymentProvider: 'stripe' as 'stripe' | 'razorpay' | 'bank_wire',
    summary: '',
  });

  const docs = useMemo(
    () => state.commercialDocs.filter((d) => d.docType === docType),
    [docType, state.commercialDocs]
  );

  const currency = state.workspace.currency;

  const livePolicyPreview = useMemo(() => {
    const amountNum = Number(form.amount) || 0;
    const discountNum = Number(form.discountPct) || 0;
    return evaluatePolicyGate(
      {
        actionType:
          docType === 'agreement'
            ? 'sign_agreement'
            : docType === 'proposal'
              ? 'generate_proposal'
              : 'create_invoice',
        amount: amountNum,
        discountPct: discountNum,
        isLegalCommitment: docType === 'agreement',
      },
      state.workspace
    );
  }, [docType, form.amount, form.discountPct, state.workspace]);

  const meta = {
    proposals: {
      title: 'Proposals & Quotations',
      subtitle:
        'Generate template-bound quotes. Accepting a proposal automatically issues a 50% kickoff invoice and provisions a delivery project.',
      cta: 'Generate Proposal',
      prefix: 'PROP',
    },
    agreements: {
      title: 'Agreements & Legal Documents',
      subtitle:
        'Manage MSAs, SOWs, and DPAs. Legal commitments automatically trigger mandatory human sign-off in the Approval Queue.',
      cta: 'Draft Agreement',
      prefix: 'MSA',
    },
    invoices: {
      title: 'Invoices & Payment Management',
      subtitle:
        'Track accounts receivable, dispatch dunning reminders, and generate idempotent Stripe or Razorpay payment links via server APIs.',
      cta: 'Create Invoice',
      prefix: 'INV',
    },
  }[mode];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.clientName.trim() || !form.title.trim()) {
      setFormError('Client name and document title are required.');
      return;
    }
    const amt = Number(form.amount);
    const disc = Number(form.discountPct) || 0;
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Enter a valid positive monetary amount.');
      return;
    }
    setFormError('');
    const refCode = `${meta.prefix}-2026-${Math.floor(100 + Math.random() * 899)}`;
    await addCommercialDoc({
      docType,
      referenceCode: refCode,
      clientName: form.clientName.trim(),
      title: form.title.trim(),
      amount: amt,
      discountPct: disc,
      currency,
      status:
        docType === 'agreement'
          ? 'pending_review'
          : livePolicyPreview.requiresHumanApproval
            ? 'pending_review'
            : 'sent',
      dueDate: form.dueDate,
      paymentProvider: docType === 'invoice' ? form.paymentProvider : undefined,
      summary: form.summary.trim() || `${meta.title} record for ${form.clientName.trim()}.`,
    });
    setForm({
      clientName: '',
      title: '',
      amount: '',
      discountPct: '0',
      dueDate: new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
      paymentProvider: 'stripe',
      summary: '',
    });
    setModalOpen(false);
  };

  const handlePaymentCheckout = async (invoiceId: string, provider: 'stripe' | 'razorpay') => {
    setBusyPaymentId(`${invoiceId}_${provider}`);
    const result = await createPaymentSession(invoiceId, provider);
    setBusyPaymentId(null);
    if (result.ok && result.checkoutUrl) {
      setPaymentLinks((prev) => ({ ...prev, [invoiceId]: result.checkoutUrl! }));
    }
  };

  const totalAmount = docs.reduce((acc, d) => acc + d.amount, 0);
  const collectedAmount = docs
    .filter((d) => d.status === 'paid' || d.status === 'accepted' || d.status === 'executed')
    .reduce((acc, d) => acc + d.amount, 0);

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

      {/* Top Financial Summary Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Document Volume</p>
          <p className="font-mono text-xl font-bold text-[#0B1F3A] dark:text-white tabular-nums mt-1">
            {formatCurrency(totalAmount, currency)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'invoices' ? 'Collected (Paid)' : mode === 'proposals' ? 'Accepted Value' : 'Executed Contracts'}
          </p>
          <p className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {formatCurrency(collectedAmount, currency)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {mode === 'invoices' ? 'Payment Gateways' : 'Autonomous Policy Ceiling'}
          </p>
          <p className="text-xs font-semibold text-[#0B1F3A] dark:text-white mt-1.5">
            {mode === 'invoices'
              ? `Stripe: ${capabilities?.stripeConfigured ? 'Live' : 'Key Required'} · Razorpay: ${capabilities?.razorpayConfigured ? 'Live' : 'Key Required'}`
              : `Auto <= ${formatCurrency(state.workspace.autoApproveInvoiceLimit, currency)} · Max ${state.workspace.autoApproveDiscountPct}% discount`}
          </p>
        </Card>
      </div>

      {/* Main Document Table */}
      <Card className="overflow-hidden">
        {docs.length === 0 ? (
          <EmptyState
            title={`No ${mode} yet`}
            description="Create a governed commercial record to track approvals, payments, and delivery kickoffs."
            action={<Button onClick={() => setModalOpen(true)}>{meta.cta}</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-[#F8FAFD] dark:bg-[#0A1324]">
                  <th className="py-3 px-4">Reference & Title</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Due / Expiry</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {docs.map((docItem) => (
                  <tr
                    key={docItem.id}
                    className="hover:bg-[#F4F8FC]/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-mono text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                        {docItem.referenceCode}
                        {docItem.discountPct ? ` · ${docItem.discountPct}% discount` : ''}
                      </p>
                      <p className="font-semibold text-[#0B1F3A] dark:text-white">
                        {docItem.title}
                      </p>
                      {docItem.summary && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {docItem.summary}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#0B1F3A] dark:text-slate-200">
                      {docItem.clientName}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusText status={docItem.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
                      {formatCurrency(docItem.amount, docItem.currency)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateShort(docItem.dueDate)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {mode === 'proposals' && docItem.status !== 'accepted' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => void acceptProposalAndProvision(docItem.id)}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Accept & Provision</span>
                          </Button>
                        )}
                        {mode === 'agreements' && docItem.status !== 'executed' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => {
                              void updateCommercialDoc(docItem.id, { status: 'executed' });
                              notify('Agreement executed', `${docItem.referenceCode} marked executed.`, 'success');
                            }}
                          >
                            Mark Executed
                          </Button>
                        )}
                        {mode === 'invoices' && docItem.status !== 'paid' && (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => {
                                void updateCommercialDoc(docItem.id, { status: 'paid' });
                                notify('Payment recorded', `${docItem.referenceCode} reconciled as paid.`, 'success');
                              }}
                            >
                              Mark Paid
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busyPaymentId === `${docItem.id}_stripe`}
                              onClick={() => void handlePaymentCheckout(docItem.id, 'stripe')}
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>Stripe</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busyPaymentId === `${docItem.id}_razorpay`}
                              onClick={() => void handlePaymentCheckout(docItem.id, 'razorpay')}
                            >
                              <span>Razorpay</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                notify(
                                  'Reminder logged',
                                  `Finance Agent queued payment reminder for ${docItem.referenceCode}.`,
                                  'info'
                                )
                              }
                            >
                              <Send className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                        {paymentLinks[docItem.id] && (
                          <a
                            href={paymentLinks[docItem.id]}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                          >
                            <span>Open Checkout</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Creation Modal with Live Policy Gate Evaluation */}
      <Modal open={modalOpen} title={meta.cta} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg p-3">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <FieldLabel htmlFor="doc-client">Client Name *</FieldLabel>
              <Input
                id="doc-client"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                placeholder="e.g. Client Company Name"
              />
            </div>
            <div>
              <FieldLabel htmlFor="doc-due">Due / Effective Date</FieldLabel>
              <Input
                id="doc-due"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="doc-title">Document Title *</FieldLabel>
            <Input
              id="doc-title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Enterprise Platform Annual Implementation"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <FieldLabel htmlFor="doc-amount">Amount ({currency}) *</FieldLabel>
              <Input
                id="doc-amount"
                type="number"
                min="1"
                step="50"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="12000"
              />
            </div>
            {mode === 'proposals' ? (
              <div>
                <FieldLabel htmlFor="doc-discount">Discount (%)</FieldLabel>
                <Input
                  id="doc-discount"
                  type="number"
                  min="0"
                  max="50"
                  value={form.discountPct}
                  onChange={(e) => setForm({ ...form, discountPct: e.target.value })}
                />
              </div>
            ) : mode === 'invoices' ? (
              <div>
                <FieldLabel htmlFor="doc-provider">Payment Provider</FieldLabel>
                <Select
                  id="doc-provider"
                  value={form.paymentProvider}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      paymentProvider: e.target.value as 'stripe' | 'razorpay' | 'bank_wire',
                    })
                  }
                >
                  <option value="stripe">Stripe</option>
                  <option value="razorpay">Razorpay</option>
                  <option value="bank_wire">Enterprise Wire</option>
                </Select>
              </div>
            ) : (
              <div />
            )}
          </div>

          {/* Live Financial Safety Policy Preview */}
          <div className="p-3 rounded-lg bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200 dark:border-slate-700 text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[#0B1F3A] dark:text-white">
              <ShieldAlert className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
              <span>
                Policy Verdict:{' '}
                {livePolicyPreview.requiresHumanApproval
                  ? 'Human Approval Required'
                  : 'Pre-Authorized'}
              </span>
            </div>
            <p className="text-slate-600 dark:text-slate-300">{livePolicyPreview.reason}</p>
          </div>

          <div>
            <FieldLabel htmlFor="doc-summary">Scope & Terms Summary</FieldLabel>
            <Textarea
              id="doc-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="Milestone schedule, payment terms, or SLA notes..."
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save {meta.prefix}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
