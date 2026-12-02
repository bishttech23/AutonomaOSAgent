import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useBusinessOs } from '../../lib/store';
import { Button, FieldLabel, Input } from '../ui/Primitives';

interface AuthPageProps {
  initialMode: 'signin' | 'signup';
  onBackHome: () => void;
  onOpenDocs: () => void;
  onEnterLocalSession: () => void;
}

export function AuthPage({
  initialMode,
  onBackHome,
  onOpenDocs,
  onEnterLocalSession,
}: AuthPageProps) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, sendPasswordReset } = useBusinessOs();

  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const switchMode = (next: 'signin' | 'signup' | 'reset') => {
    setMode(next);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Please enter a valid work email address.');
      return;
    }

    if (mode === 'reset') {
      setSubmitting(true);
      const res = await sendPasswordReset(cleanEmail);
      setSubmitting(false);
      if (res.ok) {
        setSuccessMsg('Password reset instructions have been sent to your email.');
      } else {
        setErrorMsg(res.error || 'Could not send reset email.');
      }
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setErrorMsg('Please enter your full name.');
        return;
      }
      if (companyName.trim().length < 2) {
        setErrorMsg('Please enter your company or workspace name.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      const res = await signUpWithEmail(cleanEmail, password, fullName, companyName);
      setSubmitting(false);
      if (!res.ok) {
        setErrorMsg(res.error || 'Unable to create account.');
      }
      return;
    }

    // Sign in mode
    setSubmitting(true);
    const res = await signInWithEmail(cleanEmail, password);
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to sign in.');
    }
  };

  const handleGoogle = async () => {
    setErrorMsg('');
    setGoogleBusy(true);
    const res = await signInWithGoogle();
    setGoogleBusy(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F8FC] text-[#0B1F3A] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Executive Brand Panel */}
      <div className="lg:col-span-5 bg-[#0B1F3A] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBackHome}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-md cursor-pointer"
            >
              <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                <polygon
                  points="14,2 25,8.5 25,19.5 14,26 3,19.5 3,8.5"
                  fill="url(#auth_hex)"
                  stroke="#60A5FA"
                  strokeWidth="1.25"
                />
                <polygon points="14,6 21,10 14,14 7,10" fill="#93C5FD" fillOpacity="0.9" />
                <polygon points="14,14 21,10 21,18 14,22" fill="#2563EB" fillOpacity="0.95" />
                <defs>
                  <linearGradient id="auth_hex" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#3B82F6" />
                    <stop offset="1" stopColor="#1E3A8A" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="font-display text-lg font-bold tracking-tight text-white">
                AutonomaOS
              </span>
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-200 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </button>
          </div>

          <div className="space-y-3 pt-4">
            <h1 className="font-display text-3xl font-bold tracking-tight leading-tight">
              Your business. Operated by AI.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Sign in or create an account to provision a dedicated, isolated Firestore workspace. Every new workspace starts completely clean with zero fake or placeholder data.
            </p>
          </div>

          <ul className="space-y-3.5 pt-2 text-sm text-slate-200">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
              <span>Multi-tenant data isolation scoped strictly to your authenticated user ID.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
              <span>5 live Gemini AI agents executing organic actions within configurable policy limits.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
              <span>Human approval gates and append-only audit logging on every operation.</span>
            </li>
          </ul>
        </div>

        <div className="pt-8 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span>Firebase Authentication & Firestore</span>
          </span>
          <button
            type="button"
            onClick={onOpenDocs}
            className="inline-flex items-center gap-1.5 text-blue-300 hover:text-white cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Docs</span>
          </button>
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[440px] bg-white border border-slate-200/90 rounded-2xl p-7 sm:p-9 shadow-sm space-y-6">
          {/* Mode Switcher */}
          {mode !== 'reset' && (
            <div className="flex p-1 bg-[#F4F8FC] rounded-lg border border-slate-200/80">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-white text-[#0B1F3A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-white text-[#0B1F3A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1F3A]'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          <div>
            <h2 className="font-display text-2xl font-bold text-[#0B1F3A]">
              {mode === 'signin'
                ? 'Sign in to your workspace'
                : mode === 'signup'
                  ? 'Create your business workspace'
                  : 'Reset your password'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'signin'
                ? 'Access your live CRM, invoices, AI agents, and cloud-synced records.'
                : mode === 'signup'
                  ? 'Starts 100% clean with zero dummy data—add your real clients and operations.'
                  : 'Enter your work email and we will send you a Firebase password reset link.'}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed"
            >
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <FieldLabel htmlFor="auth-fullname">Full Name *</FieldLabel>
                  <Input
                    id="auth-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="auth-company">Company / Workspace Name *</FieldLabel>
                  <Input
                    id="auth-company"
                    type="text"
                    autoComplete="organization"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Your company name"
                  />
                </div>
              </>
            )}

            <div>
              <FieldLabel htmlFor="auth-email">Work Email *</FieldLabel>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Password *
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div>
                <FieldLabel htmlFor="auth-confirm-password">Confirm Password *</FieldLabel>
                <Input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                />
              </div>
            )}

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Please wait...</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  <span>
                    {mode === 'signin'
                      ? 'Sign In'
                      : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Password Reset Link'}
                  </span>
                </>
              )}
            </Button>
          </form>

          {mode === 'reset' ? (
            <div className="text-center">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          ) : (
            <>
              <div className="relative flex items-center py-1">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-xs text-slate-400">or continue with</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>

              <Button
                variant="secondary"
                onClick={handleGoogle}
                disabled={googleBusy}
                className="w-full"
              >
                {googleBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l3.99-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l3.99 3.1c.95-2.84 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </Button>

              <div className="pt-2 border-t border-slate-100 text-center space-y-1.5">
                <button
                  type="button"
                  onClick={onEnterLocalSession}
                  className="text-xs font-medium text-slate-500 hover:text-[#0B1F3A] hover:underline cursor-pointer"
                >
                  Evaluate in a clean local session (unsaved) →
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
