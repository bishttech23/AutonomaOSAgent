import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Briefcase,
  CheckCircle2,
  Database,
  Lock,
  Server,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import { Button, Card } from '../ui/Primitives';

interface DocumentationPageProps {
  standalone?: boolean;
  onBackHome?: () => void;
  onNavigateAuth?: (mode: 'signin' | 'signup') => void;
}

export function DocumentationPage({
  standalone = false,
  onBackHome,
  onNavigateAuth,
}: DocumentationPageProps) {
  return (
    <div className={standalone ? 'min-h-screen bg-[#F4F8FC] text-[#0B1F3A]' : 'space-y-6'}>
      {standalone && (
        <header className="sticky top-0 z-30 h-[64px] bg-white/95 backdrop-blur border-b border-slate-200/80">
          <div className="max-w-[1200px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {onBackHome && (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Home</span>
                </button>
              )}
              <span className="text-slate-300">|</span>
              <span className="font-display text-sm font-bold text-[#0B1F3A]">
                AutonomaOS Documentation
              </span>
            </div>
            {onNavigateAuth && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateAuth('signin')}
                  className="text-sm font-semibold text-[#0B1F3A] hover:text-[#1D4ED8] cursor-pointer"
                >
                  Sign In
                </button>
                <Button size="sm" onClick={() => onNavigateAuth('signup')}>
                  <span>Create Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            )}
          </div>
        </header>
      )}

      <div className={standalone ? 'max-w-[1200px] mx-auto px-5 sm:px-8 py-10 space-y-8' : 'space-y-6'}>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
            Architecture, Deployment & Commercialization Guide
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A] dark:text-white">
            How AutonomaOS Works, Deploys, and Scales
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
            A transparent technical and operational manual covering real-data execution, how the five AI agents operate organically, server installation, what activates automatically on deploy, and how to package and sell the platform.
          </p>
        </div>

        {/* Section 1: Real Data & Organic AI Agents */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Bot className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
              1. Real Data Architecture & How the 5 Agents Work Organically
            </h2>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            AutonomaOS ships with <strong>zero fake or placeholder business data</strong>. Every new workspace starts cleanly at $0 revenue, $0 pipeline, $0.00 AI spend, and zero records. Every KPI, chart, and routing percentage is computed live from your real records stored in Firestore.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="p-4 rounded-xl bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700 space-y-2">
              <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                End-to-End Execution Flow
              </p>
              <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>You add real leads, deals, proposals, invoices, projects, or SOPs.</li>
                <li>When you invoke an agent (CEO, Sales, Finance, Project, or Customer Success), the client sends your live workspace context and directive to <span className="font-mono">POST /api/agents/execute</span>.</li>
                <li>The Express server validates the schema with Zod, runs the Prompt-Injection Guard, and calls the live Gemini API (<span className="font-mono">gemini-4-hydrogen</span>) with strict JSON schemas.</li>
                <li>Every recommended action is evaluated server-side by <span className="font-mono">evaluatePolicyGate()</span> against your workspace&apos;s financial and legal ceilings.</li>
                <li>Low-risk and pre-authorized actions <strong>organically create real records</strong> (tasks, follow-ups, drafts, proposals, invoices, briefs) in Firestore and increment real token spend. High-risk actions pause in the Human Approval Queue.</li>
              </ol>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700 space-y-2">
              <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                Instant Triggers vs. Scheduled Background Automation
              </p>
              <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
                <li>
                  <strong className="text-[#0B1F3A] dark:text-white">Works Immediately (Event-Driven):</strong> Lead qualification to pipeline, proposal acceptance auto-issuing a 50% deposit invoice + delivery project, on-demand AI agent execution creating real workspace items, and real-time Stripe/Razorpay webhook verification.
                </li>
                <li>
                  <strong className="text-[#0B1F3A] dark:text-white">Requires Cron / Scheduler (Time-Based):</strong> Hands-free overnight follow-ups, recurring monthly billing runs, or automated email sending require connecting a scheduler (Google Cloud Scheduler or Linux cron) and an email provider (Resend / SendGrid / SMTP) on your server.
                </li>
              </ul>
            </div>
          </div>
        </Card>

        {/* Section 2: Server Installation & Deployment */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Server className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
              2. How to Install & Deploy on Your Own Server
            </h2>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            AutonomaOS runs both on <strong>Vercel</strong> (via <span className="font-mono">vercel.json</span> and the serverless <span className="font-mono">/api/index.ts</span> handler for all <span className="font-mono">/api/*</span> AI and payment routes) and as a standard Node.js monolith on <strong>Google Cloud Run</strong>, <strong>Linux VPS</strong>, or <strong>Docker</strong>. On Vercel, import your GitHub repo, add <span className="font-mono">GEMINI_API_KEY</span> in Project Settings → Environment Variables, and add your <span className="font-mono">*.vercel.app</span> domain to Firebase Authorized Domains.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#0B1F3A] text-slate-100 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                <Terminal className="w-4 h-4" />
                <span>Server Installation Commands (Node.js 20+)</span>
              </div>
              <pre className="font-mono text-xs leading-relaxed overflow-x-auto text-slate-200">
{`# 1. Install dependencies
npm install

# 2. Configure server environment variables (.env)
GEMINI_API_KEY="your_live_gemini_api_key"
APP_URL="https://app.yourdomain.com"
# Optional payment gateways:
STRIPE_SECRET_KEY="sk_live_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
RAZORPAY_KEY_ID="rzp_live_..."
RAZORPAY_KEY_SECRET="..."
RAZORPAY_WEBHOOK_SECRET="..."

# 3. Build production frontend bundle
npm run build

# 4. Start production Express server on port 3000
NODE_ENV=production npm start`}
              </pre>
            </div>

            <div className="p-4 rounded-xl bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700 space-y-3">
              <p className="text-xs font-bold text-[#0B1F3A] dark:text-white">
                Firebase Configuration Checklist (Required Once)
              </p>
              <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  In <strong>Firebase Console → Authentication → Sign-in method</strong>, ensure both <strong>Google</strong> and <strong>Email/Password</strong> providers are enabled.
                </li>
                <li>
                  In <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>, add your production domain (e.g. <span className="font-mono">app.yourdomain.com</span>).
                </li>
                <li>
                  Deploy <span className="font-mono">firestore.rules</span> so multi-tenant UID isolation and append-only audit logs are enforced at the database layer.
                </li>
                <li>
                  Point your HTTPS reverse proxy (Cloud Run, Cloudflare, or Nginx + Let&apos;s Encrypt) to port <span className="font-mono">3000</span>.
                </li>
              </ol>
            </div>
          </div>
        </Card>

        {/* Section 3: What Works Automatically After Upload */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
              3. After Uploading to a Server: What Works Automatically vs. Needs Keys?
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 pr-4 font-semibold">Capability</th>
                  <th className="py-2.5 px-4 font-semibold">Works Automatically After Upload?</th>
                  <th className="py-2.5 pl-4 font-semibold">Requirement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#0B1F3A] dark:text-white">Home, Auth, & All 22 Modules</td>
                  <td className="py-3 px-4 text-emerald-700 dark:text-emerald-400 font-semibold">Yes — Immediate</td>
                  <td className="py-3 pl-4">Runs on <span className="font-mono">npm run build && npm start</span></td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#0B1F3A] dark:text-white">Multi-Tenant User Accounts & Firestore Sync</td>
                  <td className="py-3 px-4 text-emerald-700 dark:text-emerald-400 font-semibold">Yes — Automatic per User</td>
                  <td className="py-3 pl-4">Add your domain to Firebase Authorized Domains & enable Email/Password in Firebase Auth</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#0B1F3A] dark:text-white">5 Live AI Agents & Policy Guard</td>
                  <td className="py-3 px-4 text-emerald-700 dark:text-emerald-400 font-semibold">Yes — Automatic</td>
                  <td className="py-3 pl-4">Set <span className="font-mono">GEMINI_API_KEY</span> in server environment variables</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#0B1F3A] dark:text-white">Stripe & Razorpay Payment Links / Webhooks</td>
                  <td className="py-3 px-4 text-amber-700 dark:text-amber-400 font-semibold">Activates Once Keys Set</td>
                  <td className="py-3 pl-4">Add Stripe/Razorpay env keys & point webhook URL to <span className="font-mono">/api/webhooks/stripe</span> or <span className="font-mono">/api/webhooks/razorpay</span></td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#0B1F3A] dark:text-white">Unattended Scheduled Emails / Cron Jobs</td>
                  <td className="py-3 px-4 text-amber-700 dark:text-amber-400 font-semibold">Requires External Scheduler + SMTP</td>
                  <td className="py-3 pl-4">Attach Cloud Scheduler + transactional email API (e.g. Resend/SendGrid) for background dispatch</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        {/* Section 4: How to Sell & Commercialize */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Briefcase className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400" />
            <h2 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
              4. How to Package & Sell AutonomaOS
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-700 space-y-2">
              <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                Model A: Multi-Tenant SaaS Subscription
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Host one central AutonomaOS server on Cloud Run. Customers visit your Home Page, create an account, and automatically receive an isolated <span className="font-mono">workspaces/{'{uid}'}</span> database namespace. Charge monthly recurring tiers ($99–$999/mo) via Stripe Billing or Razorpay Subscriptions and gate usage by workspace plan tier.
              </p>
            </div>
            <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-700 space-y-2">
              <p className="text-sm font-bold text-[#0B1F3A] dark:text-white">
                Model B: White-Label Enterprise / Agency Installation
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Deploy a dedicated Cloud Run + Firebase instance for each mid-market client under their own domain, using their own <span className="font-mono">GEMINI_API_KEY</span> and Stripe/Razorpay accounts. Sell as a high-ticket setup fee ($3,000–$15,000) plus monthly operations retainer.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F4F8FC] dark:bg-[#111E38] border border-slate-200/80 dark:border-slate-700 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#1D4ED8] dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 leading-relaxed">
              <p className="font-bold text-[#0B1F3A] dark:text-white">Pre-Launch Security Checklist Before Selling to Paying Customers</p>
              <p>
                Review and customize <span className="font-mono">firestore.rules</span> for multi-member team RBAC, enforce Firebase Auth Bearer token verification on all <span className="font-mono">/api/*</span> endpoints in production, add per-tenant Gemini usage quotas tied to paid subscriptions, and configure automated Firestore daily backups.
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
