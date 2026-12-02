import React from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        'bg-white dark:bg-[#0D182E] border border-slate-200/90 dark:border-slate-800/90 rounded-xl',
        className
      )}
    >
      {children}
    </section>
  );
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[#0B1F3A] hover:bg-[#13325C] text-white dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]',
    secondary:
      'bg-white hover:bg-[#F4F8FC] text-[#0B1F3A] border border-slate-200 dark:bg-[#132240] dark:hover:bg-[#1A2D52] dark:text-slate-100 dark:border-slate-700',
    ghost:
      'bg-transparent hover:bg-[#EDF3FA] text-slate-700 dark:text-slate-300 dark:hover:bg-slate-800/70',
    danger:
      'bg-red-600 hover:bg-red-700 text-white dark:bg-red-600 dark:hover:bg-red-500',
    success:
      'bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-600 dark:hover:bg-emerald-500',
  };
  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'px-3 py-1.5 text-xs font-medium min-h-[32px]',
    md: 'px-4 py-2 text-sm font-medium min-h-[38px]',
  };

  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
    >
      {children}
    </label>
  );
}

export function Input({
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full px-3 py-2 text-sm bg-white dark:bg-[#091224] text-[#0B1F3A] dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] transition-colors',
        className
      )}
      {...props}
    />
  );
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full px-3 py-2 text-sm bg-white dark:bg-[#091224] text-[#0B1F3A] dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] transition-colors',
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full px-3 py-2 text-sm bg-white dark:bg-[#091224] text-[#0B1F3A] dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB] transition-colors resize-y',
        className
      )}
      {...props}
    />
  );
}

export function StatusText({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  let color = 'text-slate-600 dark:text-slate-400';
  if (
    ['active', 'paid', 'approved', 'completed', 'executed', 'connected', 'published', 'enabled', 'qualified', 'accepted', 'expansion_ready'].includes(
      normalized
    )
  ) {
    color = 'text-emerald-700 dark:text-emerald-400';
  } else if (
    ['pending', 'pending_review', 'awaiting_client', 'sent', 'draft', 'draft_ready', 'in_progress', 'discovery', 'proposal_sent', 'negotiation', 'queued_approval', 'requires_credentials', 'new'].includes(
      normalized
    )
  ) {
    color = 'text-amber-700 dark:text-amber-400';
  } else if (
    ['overdue', 'rejected', 'escalated', 'blocked', 'at_risk', 'critical', 'closed_lost'].includes(
      normalized
    )
  ) {
    color = 'text-red-700 dark:text-red-400';
  }

  const label = status
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <span className={cn('text-xs font-semibold whitespace-nowrap', color)}>
      {label}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-2">
      <div className="space-y-1 min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A] dark:text-white text-balance">
          {title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          {subtitle}
        </p>
      </div>
      {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F3A]/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#0D182E] border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-12 px-6 text-center space-y-3">
      <h3 className="text-sm font-semibold text-[#0B1F3A] dark:text-slate-100">{title}</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{description}</p>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
