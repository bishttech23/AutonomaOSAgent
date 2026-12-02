import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { z } from 'zod';
import {
  computeAgentCostEstimate,
  detectPromptInjection,
  evaluatePolicyGate,
} from '../lib/policyEngine';

function resolveFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID) {
    return process.env.FIREBASE_PROJECT_ID;
  }
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', 'firebase-applet-config.json'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as { projectId?: string };
        if (parsed.projectId) return parsed.projectId;
      }
    } catch {
      // Continue to fallback
    }
  }
  return 'unified-button-xfbwx';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();

// Initialize Firebase Admin for ID token verification only (requires no IAM)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: FIREBASE_PROJECT_ID,
    });
const adminAuth = getAuth(adminApp);

interface AuthenticatedRequest extends Request {
  verifiedUser?: DecodedIdToken;
}

// Per-IP sliding window rate limiter for /api routes
const rateBucket = new Map<string, { count: number; resetAt: number }>();
function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxReq = 60;
  const current = rateBucket.get(ip);
  if (!current || current.resetAt < now) {
    rateBucket.set(ip, { count: 1, resetAt: now + windowMs });
    return next();
  }
  if (current.count >= maxReq) {
    return res.status(429).json({
      error: 'Rate limit exceeded. Please wait before issuing additional API requests.',
    });
  }
  current.count += 1;
  return next();
}

// Verify Firebase ID token when Authorization header is provided; reject tampered tokens
async function verifyOptionalBearerToken(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return next();
  }
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Invalid Authorization header format.' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Missing bearer token.' });
  }
  try {
    req.verifiedUser = await adminAuth.verifyIdToken(token);
    return next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized: invalid or expired Firebase ID token.' });
  }
}

const AgentExecuteSchema = z.object({
  agentRole: z.enum(['ceo', 'sales', 'finance', 'project', 'customer_success']),
  directive: z.string().min(3).max(2000),
  workspacePolicy: z.object({
    companyName: z.string().min(1).max(120),
    currency: z.enum(['USD', 'EUR', 'GBP', 'INR']),
    autoApproveInvoiceLimit: z.number().min(0).max(1_000_000),
    autoApproveRefundLimit: z.number().min(0).max(100_000),
    autoApproveDiscountPct: z.number().min(0).max(50),
    promptInjectionGuard: z.boolean(),
  }),
  businessContext: z.object({
    leadsCount: z.number().int().min(0),
    openDealsValue: z.number().min(0),
    overdueInvoicesCount: z.number().int().min(0),
    activeProjectsCount: z.number().int().min(0),
    pendingApprovalsCount: z.number().int().min(0),
    knowledgeSnippets: z.array(z.string().max(400)).max(6).optional(),
    recentRecordsSummary: z.string().max(2500).optional(),
  }),
});

const PaymentIntentSchema = z.object({
  provider: z.enum(['stripe', 'razorpay']),
  invoiceId: z.string().min(1).max(128),
  referenceCode: z.string().min(1).max(48),
  amount: z.number().positive().max(10_000_000),
  currency: z.enum(['USD', 'EUR', 'GBP', 'INR']),
  clientName: z.string().min(1).max(120),
  idempotencyKey: z.string().min(4).max(128),
});

const AGENT_RESPONSIBILITIES: Record<
  z.infer<typeof AgentExecuteSchema>['agentRole'],
  { title: string; allowedTools: string[]; scope: string }
> = {
  ceo: {
    title: 'CEO Orchestrator Agent',
    allowedTools: ['prioritize_operations', 'coordinate_agents', 'generate_executive_report', 'escalate_approval'],
    scope: 'Executive prioritization, cross-agent coordination, KPI anomaly diagnosis, and capital allocation oversight.',
  },
  sales: {
    title: 'Sales & Revenue Agent',
    allowedTools: ['qualify_lead', 'advance_deal', 'generate_proposal', 'schedule_followup'],
    scope: 'Lead scoring and qualification, pipeline progression, template-bound proposals, and automated follow-up sequences.',
  },
  finance: {
    title: 'Finance & Treasury Agent',
    allowedTools: ['create_invoice', 'send_payment_reminder', 'reconcile_payment', 'request_refund_approval'],
    scope: 'Invoicing, accounts receivable tracking, dunning reminders, cash-flow forecasting, and financial safety checks.',
  },
  project: {
    title: 'Project Delivery Agent',
    allowedTools: ['create_project_tasks', 'update_milestone', 'notify_client_progress', 'request_deliverable_approval'],
    scope: 'Project kickoff after accepted proposals, deadline scheduling, risk triage, and deliverable client sign-offs.',
  },
  customer_success: {
    title: 'Customer Success & Retention Agent',
    allowedTools: ['draft_client_communication', 'flag_churn_risk', 'create_renewal_opportunity', 'schedule_qbr'],
    scope: 'Support response drafting, renewal opportunity detection, expansion outreach, and NPS/health monitoring.',
  },
};

// Track idempotent payment session requests in memory for duplicate suppression
const idempotentPaymentStore = new Map<string, Record<string, unknown>>();

function resolveAppOrigin(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  const proto = (req.headers['x-forwarded-proto'] as string) || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  // Raw body capture for webhook signature verification before JSON parsing
  app.use('/api/webhooks', express.raw({ type: 'application/json', limit: '256kb' }));
  app.use(express.json({ limit: '512kb' }));
  app.use('/api', apiRateLimiter, verifyOptionalBearerToken);

  // Health & honest integration capability status
  app.get('/api/system/capabilities', (_req, res) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
      razorpayWebhookConfigured: Boolean(process.env.RAZORPAY_WEBHOOK_SECRET),
      firebaseProjectId: FIREBASE_PROJECT_ID,
      model: process.env.GEMINI_MODEL || 'gemini-4-hydrogen',
    });
  });

  // Autonomous AI Agent Orchestration Route (server-side Gemini + policy gate)
  app.post('/api/agents/execute', async (req: AuthenticatedRequest, res: Response) => {
    const startedAt = Date.now();
    const parsed = AgentExecuteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid agent execution payload.',
        details: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
    }

    const { agentRole, directive, workspacePolicy, businessContext } = parsed.data;

    // Server-side prompt-injection & unauthorized instruction guard
    if (workspacePolicy.promptInjectionGuard) {
      const scan = detectPromptInjection(directive);
      if (scan.detected) {
        return res.status(403).json({
          error: 'Directive blocked by prompt-injection and policy safety guard.',
          blocked: true,
          policyReason: `Matched restricted instruction signature: ${scan.matchedPattern}`,
        });
      }
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in your hosting Environment Variables (e.g., Vercel Project Settings → Environment Variables).',
      });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const profile = AGENT_RESPONSIBILITIES[agentRole];
    const systemInstruction = [
      `You are the ${profile.title} inside AutonomaOS for ${workspacePolicy.companyName}.`,
      `Scope: ${profile.scope}`,
      `Allowed controlled backend tools ONLY: ${profile.allowedTools.join(', ')}.`,
      `Financial safety thresholds: auto-approve invoices/proposals <= ${workspacePolicy.currency} ${workspacePolicy.autoApproveInvoiceLimit}, refunds <= ${workspacePolicy.currency} ${workspacePolicy.autoApproveRefundLimit}, discounts <= ${workspacePolicy.autoApproveDiscountPct}%.`,
      `Never bypass authorization, never claim to directly run arbitrary database queries, and produce 1 to 3 concrete, immediately actionable operational recommendations grounded strictly in the provided workspace context.`,
    ].join('\n');

    const prompt = [
      `Executive / Workflow Directive: ${directive}`,
      `Live Workspace Telemetry:`,
      `- Active Leads: ${businessContext.leadsCount}`,
      `- Open Pipeline Value: ${workspacePolicy.currency} ${businessContext.openDealsValue}`,
      `- Overdue Invoices: ${businessContext.overdueInvoicesCount}`,
      `- Active Projects: ${businessContext.activeProjectsCount}`,
      `- Pending Human Approvals: ${businessContext.pendingApprovalsCount}`,
      businessContext.knowledgeSnippets?.length
        ? `Authorized Knowledge Base SOPs:\n${businessContext.knowledgeSnippets.map((s) => `- ${s}`).join('\n')}`
        : '',
      businessContext.recentRecordsSummary
        ? `Current Operational Context:\n${businessContext.recentRecordsSummary}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const modelPlan: Array<{ model: string; useLowThinking: boolean }> = [
      ...(process.env.GEMINI_MODEL
        ? [{ model: process.env.GEMINI_MODEL.trim(), useLowThinking: false }]
        : []),
      { model: 'gemini-4-hydrogen', useLowThinking: true },
      { model: 'gemini-3.1-flash-lite', useLowThinking: false },
      { model: 'gemini-2.5-flash', useLowThinking: false },
    ];

    let lastError: unknown = null;
    for (const candidate of modelPlan) {
      try {
        const response = await ai.models.generateContent({
          model: candidate.model,
          contents: prompt,
          config: {
            systemInstruction,
            ...(candidate.useLowThinking
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: {
                  type: Type.STRING,
                  description: 'Concise executive analysis and operational plan (2-3 sentences).',
                },
                confidence: {
                  type: Type.NUMBER,
                  description: 'Confidence score from 0 to 100.',
                },
                recommendedActions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      actionType: {
                        type: Type.STRING,
                        description: `One of: ${profile.allowedTools.join(', ')}`,
                      },
                      targetModule: {
                        type: Type.STRING,
                        description:
                          'Target module id such as leads, pipeline, proposals, agreements, invoices, projects, deliverables, communications, followups, retention, overview.',
                      },
                      title: {
                        type: Type.STRING,
                        description: 'Short clear action title.',
                      },
                      rationale: {
                        type: Type.STRING,
                        description: 'Business rationale grounded in workspace data.',
                      },
                      amount: {
                        type: Type.NUMBER,
                        description: 'Monetary impact in workspace currency (0 if non-financial).',
                      },
                      discountPct: {
                        type: Type.NUMBER,
                        description: 'Discount percentage if applicable (0 otherwise).',
                      },
                      isLegalCommitment: {
                        type: Type.BOOLEAN,
                        description: 'True if action creates or alters a binding agreement.',
                      },
                      clientName: {
                        type: Type.STRING,
                        description: 'Affected client or company name if applicable.',
                      },
                    },
                    required: [
                      'actionType',
                      'targetModule',
                      'title',
                      'rationale',
                      'amount',
                      'discountPct',
                    ],
                  },
                },
              },
              required: ['summary', 'confidence', 'recommendedActions'],
            },
          },
        });

        const rawText = (response.text ?? '{}').trim();
        const parsedPlan = JSON.parse(rawText) as {
          summary: string;
          confidence: number;
          recommendedActions: Array<{
            actionType: string;
            targetModule: string;
            title: string;
            rationale: string;
            amount: number;
            discountPct: number;
            isLegalCommitment?: boolean;
            clientName?: string;
          }>;
        };

        // Server-side deterministic policy enforcement on every AI recommendation
        const governedActions = (parsedPlan.recommendedActions ?? []).slice(0, 3).map((act) => {
          const toolAuthorized = profile.allowedTools.includes(act.actionType);
          const gate = evaluatePolicyGate(
            {
              actionType: act.actionType,
              amount: act.amount ?? 0,
              discountPct: act.discountPct ?? 0,
              isLegalCommitment: Boolean(act.isLegalCommitment),
              isSecuritySensitive: !toolAuthorized,
            },
            workspacePolicy
          );

          return {
            actionType: toolAuthorized ? act.actionType : 'escalate_approval',
            targetModule: act.targetModule || 'overview',
            title: act.title.slice(0, 140),
            rationale: act.rationale.slice(0, 600),
            amount: Math.max(0, Number(act.amount) || 0),
            discountPct: Math.max(0, Math.min(100, Number(act.discountPct) || 0)),
            riskLevel: gate.riskLevel,
            requiresHumanApproval: gate.requiresHumanApproval || !toolAuthorized,
            policyReason: toolAuthorized
              ? gate.reason
              : `Requested tool "${act.actionType}" is outside ${profile.title} permission boundary; escalated for human review.`,
            payload: {
              clientName: act.clientName ?? workspacePolicy.companyName,
              toolAuthorized,
            },
          };
        });

        const promptTokens = response.usageMetadata?.promptTokenCount ?? 420;
        const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 260;

        return res.json({
          summary: parsedPlan.summary || 'Agent analysis completed.',
          confidence: Math.min(100, Math.max(1, Math.round(parsedPlan.confidence || 90))),
          recommendedActions: governedActions,
          usage: {
            model: candidate.model,
            promptTokens,
            outputTokens,
            estimatedCostUsd: computeAgentCostEstimate(promptTokens, outputTokens),
            latencyMs: Date.now() - startedAt,
          },
        });
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 300));
      }
    }

    const message =
      lastError instanceof Error ? lastError.message : 'Upstream Gemini agent call failed.';
    return res.status(502).json({
      error: `Agent execution failed after retry: ${message}`,
    });
  });

  // Payment Gateway Checkout Session Creation (Stripe & Razorpay — honest credential verification + idempotency)
  app.post('/api/payments/create-session', async (req: Request, res: Response) => {
    const parsed = PaymentIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid payment session request.',
        details: parsed.error.issues.map((i) => i.message),
      });
    }

    const { provider, invoiceId, referenceCode, amount, currency, clientName, idempotencyKey } =
      parsed.data;

    if (idempotentPaymentStore.has(idempotencyKey)) {
      return res.json({
        ...idempotentPaymentStore.get(idempotencyKey),
        idempotentReplay: true,
      });
    }

    const origin = resolveAppOrigin(req);

    if (provider === 'stripe') {
      const secret = process.env.STRIPE_SECRET_KEY;
      if (!secret) {
        return res.status(501).json({
          configured: false,
          provider: 'stripe',
          error:
            'Stripe is not yet connected. Add STRIPE_SECRET_KEY in your server environment variables to generate live Stripe Checkout links.',
        });
      }

      try {
        const params = new URLSearchParams({
          mode: 'payment',
          success_url: `${origin}/?payment=success&inv=${encodeURIComponent(referenceCode)}`,
          cancel_url: `${origin}/?payment=cancelled&inv=${encodeURIComponent(referenceCode)}`,
          'line_items[0][quantity]': '1',
          'line_items[0][price_data][currency]': currency.toLowerCase(),
          'line_items[0][price_data][unit_amount]': String(Math.round(amount * 100)),
          'line_items[0][price_data][product_data][name]': `Invoice ${referenceCode} — ${clientName}`,
          'metadata[invoiceId]': invoiceId,
        });

        const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secret}`,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Idempotency-Key': idempotencyKey,
          },
          body: params.toString(),
        });
        const data = (await stripeRes.json()) as Record<string, unknown>;
        if (!stripeRes.ok) {
          return res.status(502).json({
            error: 'Stripe API rejected session creation.',
            providerMessage: (data.error as { message?: string } | undefined)?.message,
          });
        }
        const payload = {
          configured: true,
          provider: 'stripe',
          sessionId: data.id,
          checkoutUrl: data.url,
          idempotencyKey,
        };
        idempotentPaymentStore.set(idempotencyKey, payload);
        return res.json(payload);
      } catch (err) {
        return res.status(502).json({
          error: err instanceof Error ? err.message : 'Stripe network request failed.',
        });
      }
    }

    // Razorpay payment link creation
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return res.status(501).json({
        configured: false,
        provider: 'razorpay',
        error:
          'Razorpay is not yet connected. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your server environment variables to generate live Razorpay payment links.',
      });
    }

    try {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amount * 100),
          currency,
          reference_id: idempotencyKey.slice(0, 40),
          description: `Invoice ${referenceCode} — ${clientName}`,
        }),
      });
      const data = (await rzpRes.json()) as Record<string, unknown>;
      if (!rzpRes.ok) {
        return res.status(502).json({
          error: 'Razorpay API rejected payment link creation.',
        });
      }
      const payload = {
        configured: true,
        provider: 'razorpay',
        sessionId: data.id,
        checkoutUrl: data.short_url,
        idempotencyKey,
      };
      idempotentPaymentStore.set(idempotencyKey, payload);
      return res.json(payload);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Razorpay network request failed.',
      });
    }
  });

  // Payment Webhook Signature Verification (HMAC-SHA256 with timingSafeEqual)
  app.post('/api/webhooks/razorpay', (req: Request, res: Response) => {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(501).json({ error: 'RAZORPAY_WEBHOOK_SECRET not configured.' });
    }
    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string' || !Buffer.isBuffer(req.body)) {
      return res.status(400).json({ error: 'Missing webhook signature or payload.' });
    }
    const expected = crypto.createHmac('sha256', secret).update(req.body).digest('hex');
    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(401).json({ error: 'Invalid Razorpay webhook signature.' });
    }
    return res.json({ verified: true });
  });

  app.post('/api/webhooks/stripe', (req: Request, res: Response) => {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!secret) {
      return res.status(501).json({ error: 'STRIPE_WEBHOOK_SECRET not configured.' });
    }
    const sigHeader = req.headers['stripe-signature'];
    if (typeof sigHeader !== 'string' || !Buffer.isBuffer(req.body)) {
      return res.status(400).json({ error: 'Missing stripe-signature header or payload.' });
    }
    const parts = Object.fromEntries(
      sigHeader.split(',').map((kv) => {
        const [k, v] = kv.split('=');
        return [k?.trim(), v?.trim()];
      })
    );
    if (!parts.t || !parts.v1) {
      return res.status(400).json({ error: 'Malformed stripe-signature header.' });
    }
    const signedPayload = `${parts.t}.${req.body.toString('utf8')}`;
    const expected = crypto.createHmac('sha256', secret).update(signedPayload).digest('hex');
    const sigBuf = Buffer.from(parts.v1, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(401).json({ error: 'Invalid Stripe webhook signature.' });
    }
    return res.json({ verified: true });
  });

  return app;
}
