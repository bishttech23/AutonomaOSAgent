import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  CheckSquare,
  CreditCard,
  FileSignature,
  FileText,
  FolderKanban,
  GitBranch,
  Globe,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Moon,
  Plug,
  Receipt,
  RefreshCw,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserPlus,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { useBusinessOs } from '../../lib/store';
import { cn } from '../../lib/utils';
import type { ModuleId } from '../../types/os';
import { Button } from '../ui/Primitives';

export interface NavItem {
  id: ModuleId;
  label: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  // Command
  { id: 'overview', label: 'Command Center', group: 'Command', icon: LayoutDashboard },
  { id: 'agents', label: 'AI Agents', group: 'Command', icon: Bot },
  // Revenue & CRM
  { id: 'crm', label: 'CRM & Accounts', group: 'Revenue & CRM', icon: Users },
  { id: 'leads', label: 'Lead Qualification', group: 'Revenue & CRM', icon: UserPlus },
  { id: 'pipeline', label: 'Sales Pipeline', group: 'Revenue & CRM', icon: Briefcase },
  { id: 'proposals', label: 'Proposals & Quotes', group: 'Revenue & CRM', icon: FileText },
  { id: 'agreements', label: 'Agreements & Docs', group: 'Revenue & CRM', icon: FileSignature },
  // Finance & Delivery
  { id: 'invoices', label: 'Invoices & Payments', group: 'Finance & Delivery', icon: Receipt },
  { id: 'projects', label: 'Projects & Tasks', group: 'Finance & Delivery', icon: FolderKanban },
  { id: 'portal', label: 'Client Portal', group: 'Finance & Delivery', icon: Globe },
  { id: 'deliverables', label: 'Deliverables & Approvals', group: 'Finance & Delivery', icon: CheckSquare },
  // Lifecycle
  { id: 'communications', label: 'Communications', group: 'Customer Lifecycle', icon: Mail },
  { id: 'followups', label: 'Automated Follow-ups', group: 'Customer Lifecycle', icon: Repeat },
  { id: 'retention', label: 'Retention & Renewals', group: 'Customer Lifecycle', icon: RefreshCw },
  // Intelligence & Automation
  { id: 'analytics', label: 'Financial Analytics', group: 'Intelligence', icon: BarChart3 },
  { id: 'workflows', label: 'Workflow Builder', group: 'Intelligence', icon: GitBranch },
  { id: 'knowledge', label: 'Knowledge Base', group: 'Intelligence', icon: BookOpen },
  { id: 'integrations', label: 'Integrations', group: 'Intelligence', icon: Plug },
  // Governance
  { id: 'team', label: 'Team & Permissions', group: 'Governance', icon: UsersRound },
  { id: 'billing', label: 'Subscription & Billing', group: 'Governance', icon: CreditCard },
  { id: 'audit', label: 'Audit & Security', group: 'Governance', icon: ShieldCheck },
  { id: 'settings', label: 'Global Settings', group: 'Governance', icon: Settings },
  { id: 'docs', label: 'Documentation & Setup', group: 'Governance', icon: BookOpen },
];

const NAV_GROUPS = [
  'Command',
  'Revenue & CRM',
  'Finance & Delivery',
  'Customer Lifecycle',
  'Intelligence',
  'Governance',
];

export function AppShell({
  children,
  onOpenAuth,
  onSignedOut,
  onGoHome,
}: {
  children: React.ReactNode;
  onOpenAuth?: () => void;
  onSignedOut?: () => void;
  onGoHome?: () => void;
}) {
  const {
    state,
    user,
    syncMode,
    activeModule,
    setActiveModule,
    darkMode,
    toggleDarkMode,
    globalSearch,
    setGlobalSearch,
    signInWithGoogle,
    signOutUser,
    toasts,
    dismissToast,
  } = useBusinessOs();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeNav = NAV_ITEMS.find((i) => i.id === activeModule) ?? NAV_ITEMS[0];
  const pendingApprovalCount = state.approvals.filter(
    (a) => a.status === 'pending' || a.status === 'escalated'
  ).length;

  // Cmd/Ctrl+K shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; title: string; subtitle: string; module: ModuleId }> = [];

    for (const nav of NAV_ITEMS) {
      if (nav.label.toLowerCase().includes(q) || nav.group.toLowerCase().includes(q)) {
        results.push({
          id: `nav_${nav.id}`,
          title: nav.label,
          subtitle: `Module · ${nav.group}`,
          module: nav.id,
        });
      }
    }
    for (const e of state.crmEntities) {
      if (
        e.company.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.contactName.toLowerCase().includes(q)
      ) {
        results.push({
          id: e.id,
          title: `${e.company} — ${e.title}`,
          subtitle: `${e.entityType.toUpperCase()} · ${e.status}`,
          module: e.entityType === 'lead' ? 'leads' : e.entityType === 'deal' ? 'pipeline' : e.entityType === 'renewal' ? 'retention' : 'crm',
        });
      }
    }
    for (const d of state.commercialDocs) {
      if (
        d.referenceCode.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        d.clientName.toLowerCase().includes(q)
      ) {
        results.push({
          id: d.id,
          title: `${d.referenceCode} · ${d.title}`,
          subtitle: `${d.docType.toUpperCase()} · ${d.clientName}`,
          module: d.docType === 'invoice' ? 'invoices' : d.docType === 'agreement' ? 'agreements' : 'proposals',
        });
      }
    }
    for (const p of state.deliveryItems) {
      if (p.title.toLowerCase().includes(q) || p.clientName.toLowerCase().includes(q)) {
        results.push({
          id: p.id,
          title: p.title,
          subtitle: `${p.itemType.toUpperCase()} · ${p.clientName}`,
          module: p.itemType === 'deliverable' ? 'deliverables' : 'projects',
        });
      }
    }
    return results.slice(0, 8);
  }, [globalSearch, state.commercialDocs, state.crmEntities, state.deliveryItems]);

  const handleSelectModule = (id: ModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
    setSearchFocused(false);
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#0B1F3A] text-slate-200 dark:bg-[#070E1D] border-r border-[#153158] dark:border-slate-800/90">
      {/* Brand header */}
      <div className="h-[60px] px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectModule('overview')}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-md"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon
              points="14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5"
              fill="url(#autonoma_hex)"
              stroke="#60A5FA"
              strokeWidth="1.25"
            />
            <polygon points="14,6 21,10 14,14 7,10" fill="#93C5FD" fillOpacity="0.85" />
            <polygon points="14,14 21,10 21,18 14,22" fill="#2563EB" fillOpacity="0.9" />
            <defs>
              <linearGradient id="autonoma_hex" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
                <stop stopColor="#3B82F6" />
                <stop offset="1" stopColor="#1E3A8A" />
              </linearGradient>
            </defs>
          </svg>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            AutonomaOS
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation groups */}
      <nav
        aria-label="Primary Workspace Navigation"
        className="flex-1 overflow-y-auto px-3 py-3 space-y-3.5"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group}>
            <p className="px-3 mb-1 text-[11px] font-semibold text-blue-200/60 tracking-wide">
              {group}
            </p>
            <ul className="space-y-0.5">
              {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                const badgeCount =
                  item.id === 'deliverables' && pendingApprovalCount > 0
                    ? pendingApprovalCount
                    : null;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectModule(item.id)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'w-full flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors duration-150 text-left',
                        active
                          ? 'bg-[#1D4ED8] text-white shadow-sm'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={cn(
                            'w-4 h-4 shrink-0',
                            active ? 'text-white' : 'text-blue-300/75'
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount !== null && (
                        <span className="font-mono text-[11px] font-semibold text-blue-100 tabular-nums">
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Governance & Mode Footer */}
      <div className="p-3.5 border-t border-white/10 space-y-2.5 shrink-0">
        <div className="px-2.5 py-2 rounded-lg bg-white/[0.05] text-xs space-y-1">
          <div className="flex items-center justify-between text-slate-300">
            <span className="font-medium truncate">{state.workspace.companyName}</span>
            <Activity className="w-3.5 h-3.5 text-blue-300 shrink-0" />
          </div>
          <p className="text-[11px] text-blue-200/70">
            {syncMode === 'cloud'
              ? 'Firestore Cloud Sync Active'
              : 'Local Session · Sign in to Save'}
          </p>
        </div>

        <button
          type="button"
          onClick={toggleDarkMode}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.07] transition-colors"
        >
          <span className="flex items-center gap-2">
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light Enterprise Theme' : 'Deep Navy Console'}</span>
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4F8FC] dark:bg-[#080F1E] text-[#0B1F3A] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[272px] h-full shadow-2xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Dismiss navigation drawer"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-[#0B1F3A]/50"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb — Global Search — Account/Auth CTA */}
        <header className="sticky top-0 z-30 h-[60px] px-4 sm:px-6 bg-white/95 dark:bg-[#0B1426]/95 backdrop-blur border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Menu toggle (mobile) + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm whitespace-nowrap">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                {activeNav.group}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">/</span>
              <span className="font-semibold text-[#0B1F3A] dark:text-white">
                {activeNav.label}
              </span>
            </div>
          </div>

          {/* Zone 2: Functional Global Command Search */}
          <div className="relative flex-1 max-w-md hidden md:block">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              aria-label="Search modules, clients, invoices, projects, and approvals"
              placeholder="Search workflows, clients, invoices, agents..."
              className="w-full pl-9 pr-12 py-1.5 text-sm bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/90 dark:border-slate-700/80 rounded-lg text-[#0B1F3A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]/30 focus:border-[#2563EB]"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-slate-400 pointer-events-none">
              ⌘K
            </span>

            {searchFocused && globalSearch.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-[#0D182E] border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden z-40">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-slate-500">
                    No matching records for &ldquo;{globalSearch}&rdquo;.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                    {searchResults.map((hit) => (
                      <li key={hit.id}>
                        <button
                          type="button"
                          onMouseDown={() => {
                            handleSelectModule(hit.module);
                            setGlobalSearch('');
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-[#F4F8FC] dark:hover:bg-slate-800/70 transition-colors"
                        >
                          <p className="text-xs font-semibold text-[#0B1F3A] dark:text-slate-100 truncate">
                            {hit.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {hit.subtitle}
                          </p>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Zone 3: Single Account / Auth Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            {onGoHome && !user && (
              <button
                type="button"
                onClick={onGoHome}
                className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0B1F3A] dark:hover:text-white cursor-pointer"
              >
                Home
              </button>
            )}
            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:block text-right">
                  <p className="text-xs font-semibold text-[#0B1F3A] dark:text-white leading-tight whitespace-nowrap">
                    {user.displayName || 'Workspace Owner'}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight whitespace-nowrap">
                    {user.email}
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await signOutUser();
                    onSignedOut?.();
                  }}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </Button>
              </div>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => (onOpenAuth ? onOpenAuth() : void signInWithGoogle())}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In / Sign Up</span>
              </Button>
            )}
          </div>
        </header>

        {/* Viewport Workspace Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1680px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Non-blocking Toast Feedback */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={cn(
                'pointer-events-auto bg-white dark:bg-[#0D182E] border rounded-xl p-3.5 shadow-lg flex items-start justify-between gap-3',
                t.tone === 'error'
                  ? 'border-red-300 dark:border-red-800'
                  : t.tone === 'warning'
                    ? 'border-amber-300 dark:border-amber-800'
                    : t.tone === 'success'
                      ? 'border-emerald-300 dark:border-emerald-800'
                      : 'border-slate-200 dark:border-slate-700'
              )}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0B1F3A] dark:text-white">{t.title}</p>
                {t.detail && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">
                    {t.detail}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
