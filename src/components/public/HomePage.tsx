import React from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Database,
  Layers,
  Lock,
  Server,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import { Button } from '../ui/Primitives';

interface HomePageProps {
  onNavigateAuth: (mode: 'signin' | 'signup') => void;
  onOpenDocs: () => void;
  onEnterWorkspace?: () => void;
  isSignedIn: boolean;
}

const AGENT_SPECS = [
  {
    name: 'CEO Agent',
    role: 'Executive Prioritization & Oversight',
    detail:
      'Analyzes real pipeline, receivables, and delivery load across your workspace, produces executive briefs, and routes high-stakes decisions to human sign-off.',
    tools: 'prioritize_operations · coordinate_agents · generate_executive_report · escalate_approval',
  },
  {
    name: 'Sales Agent',
    role: 'Lead Qualification & Proposals',
    detail:
      'Evaluates inbound leads, drafts policy-compliant proposals within discount limits, and schedules structured follow-up sequences.',
    tools: 'qualify_lead · advance_deal · generate_proposal · schedule_followup',
  },
  {
    name: 'Finance Agent',
    role: 'Invoicing & Financial Safety',
    detail:
      'Drafts invoices within authorized thresholds, flags overdue receivables, tracks Stripe/Razorpay payments, and enforces refund ceilings.',
    tools: 'create_invoice · send_payment_reminder · reconcile_payment · request_refund_approval',
  },
  {
    name: 'Project Agent',
    role: 'Delivery & Milestone Execution',
    detail:
      'Creates kickoff tasks after accepted proposals, tracks delivery milestones, drafts client status updates, and requests deliverable sign-offs.',
    tools: 'create_project_tasks · update_milestone · notify_client_progress · request_deliverable_approval',
  },
  {
    name: 'Customer Success Agent',
    role: 'Retention, Support & Renewals',
    detail:
      'Drafts client communications, flags churn indicators from real account records, and generates renewal playbooks.',
    tools: 'draft_client_communication · flag_churn_risk · create_renewal_opportunity · schedule_qbr',
  },
];

const MODULE_DOMAINS = [
  {
    title: '01. Command & AI Orchestration',
    modules: ['Executive Command Center', 'Autonomous AI Agent Console'],
    summary: 'Real-time operational visibility, live Gemini orchestration, policy routing, and approval governance.',
  },
  {
    title: '02. Revenue & CRM Operations',
    modules: ['CRM & Accounts', 'Lead Qualification', 'Sales Pipeline', 'Proposals & Quotes', 'Agreements & Docs'],
    summary: 'End-to-end commercial flow from inbound lead capture to accepted proposal and signed agreement.',
  },
  {
    title: '03. Finance & Project Delivery',
    modules: ['Invoices & Payments', 'Projects & Tasks', 'Client Portal', 'Deliverables & Approvals'],
    summary: 'Accepting a proposal automatically issues a 50% deposit invoice and provisions a delivery project.',
  },
  {
    title: '04. Customer Lifecycle',
    modules: ['Customer Communications', 'Automated Follow-ups', 'Retention & Renewals'],
    summary: 'Centralized outreach drafts, scheduled follow-ups, and renewal risk tracking tied directly to CRM records.',
  },
  {
    title: '05. Intelligence & Automation',
    modules: ['Revenue & Financial Analytics', 'Workflow Builder', 'Business Knowledge Base', 'Integration Marketplace'],
    summary: 'Live financial breakdowns computed strictly from workspace records, SOP grounding, and real API status.',
  },
  {
    title: '06. Enterprise Governance',
    modules: ['Team & Permissions', 'Subscription & Billing', 'Audit Logs & Security Center', 'Global Settings'],
    summary: 'Immutable append-only audit logs, configurable financial limits, prompt-injection defense, and JSON export.',
  },
];

export function HomePage({
  onNavigateAuth,
  onOpenDocs,
  onEnterWorkspace,
  isSignedIn,
}: HomePageProps) {
  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0B1F3A] flex flex-col overflow-x-clip">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 h-[68px] bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-[1280px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-2 sm:gap-6">
          <a
            href="#top"
            className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md shrink-0"
          >
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
              <polygon
                points="14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5"
                fill="url(#home_hex)"
                stroke="#2563EB"
                strokeWidth="1.25"
              />
              <polygon points="14,6 21,10 14,14 7,10" fill="#93C5FD" fillOpacity="0.9" />
              <polygon points="14,14 21,10 21,18 14,22" fill="#1D4ED8" fillOpacity="0.95" />
              <defs>
                <linearGradient id="home_hex" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#3B82F6" />
                  <stop offset="1" stopColor="#0B1F3A" />
                </linearGradient>
              </defs>
            </svg>
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0B1F3A]">
              AutonomaOS
            </span>
          </a>

          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#agents" className="hover:text-[#0B1F3A] hover:underline underline-offset-4">
              AI Agents
            </a>
            <a href="#modules" className="hover:text-[#0B1F3A] hover:underline underline-offset-4">
              22 Modules
            </a>
            <a href="#architecture" className="hover:text-[#0B1F3A] hover:underline underline-offset-4">
              Architecture
            </a>
            <button
              type="button"
              onClick={onOpenDocs}
              className="hover:text-[#0B1F3A] hover:underline underline-offset-4 cursor-pointer"
            >
              Documentation
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isSignedIn && onEnterWorkspace ? (
              <Button size="sm" onClick={onEnterWorkspace}>
                <span>Dashboard</span>
                <ArrowRight className="w-4 h-4 hidden sm:inline" />
              </Button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signin')}
                  className="px-2 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-[#0B1F3A] hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Sign In
                </button>
                <Button size="sm" onClick={() => onNavigateAuth('signup')}>
                  <span className="sm:hidden">Get Started</span>
                  <span className="hidden sm:inline">Create Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="bg-gradient-to-b from-[#F4F8FC] via-[#F8FBFF] to-white border-b border-slate-200/80">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-semibold tracking-wider uppercase text-[#1D4ED8]">
                Autonomous Business Operating System
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-[#0B1F3A] leading-[1.08]">
                Your business.
                <br />
                Operated by AI.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                Unify CRM, proposals, agreements, invoicing, project delivery, client portals, and financial intelligence inside one workspace—operated by five specialized AI agents with hard server-side approval gates and zero dummy data.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                {isSignedIn && onEnterWorkspace ? (
                  <Button size="md" onClick={onEnterWorkspace}>
                    <span>Enter Command Center</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                ) : (
                  <Button size="md" onClick={() => onNavigateAuth('signup')}>
                    <span>Create Clean Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                )}
                <Button variant="secondary" size="md" onClick={onOpenDocs}>
                  <BookOpen className="w-4 h-4" />
                  <span>Read System Documentation</span>
                </Button>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <span>100% real user data (starts clean at $0)</span>
                <span aria-hidden="true">·</span>
                <span>Server-side Gemini reasoning</span>
                <span aria-hidden="true">·</span>
                <span>Multi-tenant Firestore isolation</span>
              </div>
            </div>

            {/* Right Architectural Execution Blueprint */}
            <div className="lg:col-span-5">
              <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 sm:p-7 shadow-xl border border-[#1B3A63] space-y-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-white">
                      Controlled Execution Pipeline
                    </h2>
                    <p className="text-xs text-blue-200/80 mt-0.5">
                      Every AI action passes through server validation
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0" />
                </div>

                <ol className="space-y-4">
                  <li className="flex items-start gap-3.5">
                    <span className="font-mono text-xs font-bold text-blue-300 mt-0.5">01</span>
                    <div>
                      <p className="text-sm font-semibold text-white">Live Workspace Context</p>
                      <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                        Reads strictly your tenant&apos;s real leads, invoices, projects, and SOPs from Firestore.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3.5">
                    <span className="font-mono text-xs font-bold text-blue-300 mt-0.5">02</span>
                    <div>
                      <p className="text-sm font-semibold text-white">Prompt-Injection & Schema Guard</p>
                      <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                        Express server validates payloads with Zod and blocks unauthorized override attempts before calling Gemini.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3.5">
                    <span className="font-mono text-xs font-bold text-blue-300 mt-0.5">03</span>
                    <div>
                      <p className="text-sm font-semibold text-white">Financial & Legal Policy Gate</p>
                      <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                        Low-risk tasks execute organically into your workspace; high-risk refunds, discounts, and contracts pause for human approval.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3.5">
                    <span className="font-mono text-xs font-bold text-blue-300 mt-0.5">04</span>
                    <div>
                      <p className="text-sm font-semibold text-white">Immutable Audit Ledger</p>
                      <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                        Every recommendation, token cost, mutation, and human decision is stored in an append-only audit log.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* 5 Specialized Autonomous Agents */}
        <section id="agents" className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <div className="max-w-2xl space-y-2 mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Agent Orchestration Layer
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
              Five specialized agents operating on real business records
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Each agent has a strict responsibility contract, explicit allowed backend tools, real token cost tracking, and policy-bound autonomy.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {AGENT_SPECS.map((agent) => (
              <div
                key={agent.name}
                className="bg-white border border-slate-200/90 rounded-xl p-6 flex flex-col justify-between gap-4 hover:border-[#2563EB]/40 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#EDF3FA] text-[#1D4ED8] flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#0B1F3A]">{agent.name}</h3>
                      <p className="text-xs text-slate-500">{agent.role}</p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{agent.detail}</p>
                </div>
                <p className="font-mono text-[11px] text-slate-500 pt-3 border-t border-slate-100 leading-relaxed break-words">
                  {agent.tools}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 22 Integrated Operating Modules */}
        <section id="modules" className="bg-[#F4F8FC] border-y border-slate-200/80">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-20">
            <div className="max-w-2xl space-y-2 mb-10">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                Unified Operating Platform
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                22 connected modules replacing fragmented SaaS tools
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Every new account begins completely empty—no placeholder companies, fabricated metrics, or synthetic charts. Data flows cleanly across all 22 modules as you operate.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {MODULE_DOMAINS.map((domain) => (
                <div
                  key={domain.title}
                  className="bg-white border border-slate-200/90 rounded-xl p-6 space-y-3"
                >
                  <h3 className="font-display text-base font-bold text-[#0B1F3A]">
                    {domain.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{domain.summary}</p>
                  <ul className="space-y-1.5 pt-2 border-t border-slate-100">
                    {domain.modules.map((mod) => (
                      <li key={mod} className="flex items-center gap-2 text-xs font-medium text-[#0B1F3A]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                        <span>{mod}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Production Architecture & Deployment Summary */}
        <section id="architecture" className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
                Production & Self-Hosting Ready
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A]">
                Built to deploy on Cloud Run, VPS, or SaaS infrastructure
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                AutonomaOS runs as a maintainable full-stack Node.js + React + TypeScript monolith backed by Firebase Authentication, multi-tenant Firestore, server-side Gemini orchestration, and Stripe/Razorpay webhooks.
              </p>
              <div className="pt-2">
                <Button variant="secondary" onClick={onOpenDocs}>
                  <BookOpen className="w-4 h-4" />
                  <span>Full Installation, Deployment & Sales Guide</span>
                </Button>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl border border-slate-200/90 bg-white space-y-2">
                <Database className="w-5 h-5 text-[#1D4ED8]" />
                <h3 className="text-sm font-bold text-[#0B1F3A]">Multi-Tenant Isolation</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Every signed-up user owns an isolated <span className="font-mono">workspaces/{'{uid}'}</span> tenant enforced by deployed Firestore security rules.
                </p>
              </div>
              <div className="p-5 rounded-xl border border-slate-200/90 bg-white space-y-2">
                <Lock className="w-5 h-5 text-[#1D4ED8]" />
                <h3 className="text-sm font-bold text-[#0B1F3A]">Server-Side Secrets Only</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Gemini, Stripe, and Razorpay keys never touch the browser. All payment webhooks verify HMAC-SHA256 signatures.
                </p>
              </div>
              <div className="p-5 rounded-xl border border-slate-200/90 bg-white space-y-2">
                <Server className="w-5 h-5 text-[#1D4ED8]" />
                <h3 className="text-sm font-bold text-[#0B1F3A]">Single-Command Server Boot</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Build once with <span className="font-mono">npm run build</span> and serve API + UI together on port 3000 with <span className="font-mono">npm start</span>.
                </p>
              </div>
              <div className="p-5 rounded-xl border border-slate-200/90 bg-white space-y-2">
                <Workflow className="w-5 h-5 text-[#1D4ED8]" />
                <h3 className="text-sm font-bold text-[#0B1F3A]">Honest Integration Status</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  No mocked payment links or fake connectors. Stripe and Razorpay activate automatically once you configure your keys.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-[#F4F8FC]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-[#0B1F3A]">
            <Layers className="w-4 h-4 text-[#1D4ED8]" />
            <span>AutonomaOS — Autonomous Business Operating System</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={onOpenDocs} className="hover:text-[#0B1F3A] cursor-pointer">
              Documentation
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('signin')}
              className="hover:text-[#0B1F3A] cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => onNavigateAuth('signup')}
              className="hover:text-[#0B1F3A] cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
