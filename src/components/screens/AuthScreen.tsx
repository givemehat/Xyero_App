import { useState, type FormEvent } from 'react';
import { m } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import type { ConsentRecord } from '../../types';
import { ActionButton, GlassSurface, XyeroLogo } from '../LiquidUI';
import { ShaderBackdrop } from '../ShaderBackdrop';
import { SMOOTH_EASE } from '../MotionPrimitives';

export type AuthMode = 'signin' | 'signup';

interface AuthScreenProps {
  initialMode?: AuthMode;
  signedInEmail?: string | null;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  consent: ConsentRecord;
  onUpdateConsent: (next: ConsentRecord) => void;
  onSignOut: () => void | Promise<void>;
  onNavigate: (path: string) => void;
  onOpenLegal?: (doc: 'privacy' | 'terms' | 'guidelines' | 'grievance' | 'ai-policy') => void;
  isConfigured: boolean;
  isAdmin?: boolean;
  signInWithGoogle: () => Promise<void>;
  requestBrevoCode: (email: string) => Promise<void>;
  verifyBrevoCode: (email: string, code: string) => Promise<void>;
}

export default function AuthScreen({
  initialMode = 'signin',
  signedInEmail,
  theme = 'dark',
  onToggleTheme,
  consent,
  onUpdateConsent,
  onSignOut,
  onNavigate,
  onOpenLegal,
  isConfigured,
  isAdmin = false,
  signInWithGoogle,
  requestBrevoCode,
  verifyBrevoCode,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const run = async (fn: () => Promise<void>, success?: string) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
      if (success) setInfo(success);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const sendCode = (e: FormEvent) => {
    e.preventDefault();
    const value = email.trim().toLowerCase();
    if (!value) return;
    void run(
      async () => {
        await requestBrevoCode(value);
        setStep('code');
        setCooldown(60);
        const timer = window.setInterval(() => {
          setCooldown((s) => {
            if (s <= 1) { window.clearInterval(timer); return 0; }
            return s - 1;
          });
        }, 1000);
      },
      'Enter the 6-digit code we sent to your email. It expires in 10 minutes.'
    );
  };

  const verify = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit code from your email.');
      return;
    }
    void run(async () => {
      await verifyBrevoCode(email.trim().toLowerCase(), code.trim());
      onNavigate('/');
    });
  };

  const canSubmit = consent.age18Plus && consent.privacyPolicy;

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-canvas px-4 py-10 text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-45">
        <ShaderBackdrop colors={['#0B0E14', '#1E1B4B', '#4F46E5', '#0EA5E9']} speed={0.12} opacity={0.35} disabled={theme === 'light'} />
      </div>

      <div className="absolute right-5 top-5 flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          className="grid size-10 place-items-center rounded-xl border border-line bg-panel text-muted hover:text-ink"
        >
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>

      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: SMOOTH_EASE }}
        className="relative z-10 w-full max-w-[460px]"
      >
        <div className="mb-7 flex flex-col items-center text-center">
          <XyeroLogo size={32} />
          <p className="mt-3 font-display text-fluid-h2 font-bold tracking-tight text-ink">
            Discover. Connect. Build.
          </p>
          <p className="mt-1.5 max-w-sm text-sm text-muted">
            Consent-first teammate discovery for builders, researchers, gamers, and athletes.
          </p>
        </div>

        <GlassSurface className="rounded-[24px] p-6 sm:p-7">
          {signedInEmail ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-mint/15 text-mint">
                <CheckCircle2 className="size-7" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold text-ink">You&apos;re signed in</h1>
                <p className="mt-1 text-sm text-muted">{signedInEmail}</p>
              </div>
              <div className="space-y-2.5">
                <ActionButton variant="primary" className="w-full" onClick={() => onNavigate('/')}>
                  Open workspace <ArrowRight className="size-4" />
                </ActionButton>
                {isAdmin && (
                  <ActionButton variant="secondary" className="w-full" onClick={() => onNavigate('/admin/overview')}>
                    <ShieldCheck className="size-4 text-brand" /> Admin Portal
                  </ActionButton>
                )}
                <ActionButton variant="ghost" className="w-full" onClick={() => void onSignOut()}>
                  Sign out
                </ActionButton>
              </div>
            </div>
          ) : !isConfigured ? (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning/35 bg-warning/10 p-4 text-sm text-warning">
              <AlertCircle className="mt-0.5 size-5 shrink-0" />
              <p>Supabase is not configured. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to enable sign-in.</p>
            </div>
          ) : (
            <>
              <div role="tablist" aria-label="Authentication mode" className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas/60 p-1">
                {(['signin', 'signup'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => { setMode(m); setError(null); setStep('email'); }}
                    className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
                      mode === m ? 'bg-panel text-ink shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {m === 'signin' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>

              <h1 className="font-display text-xl font-bold text-ink">
                {mode === 'signup' ? 'Create your builder account' : 'Welcome back'}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {mode === 'signup'
                  ? 'One email code verifies and creates your XYERO account — no password to remember.'
                  : 'Use Google or a one-time email code. Same login for members and admins.'}
              </p>

              <div className="mt-5">
                <ActionButton
                  variant="secondary"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void run(signInWithGoogle)}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84Z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"/>
                  </svg>
                  Continue with Google
                </ActionButton>
              </div>

              <div className="my-5 flex items-center gap-3 text-[11px] text-muted">
                <span className="h-px flex-1 bg-line" />
                <span>or with email code</span>
                <span className="h-px flex-1 bg-line" />
              </div>

              {step === 'email' ? (
                <form onSubmit={sendCode} className="space-y-3">
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    Email address
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@campus.edu"
                      className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-action"
                    />
                  </label>
                  <ActionButton type="submit" variant="primary" className="w-full" disabled={busy || !canSubmit}>
                    <Mail className="size-4" /> Send 6-digit code
                  </ActionButton>
                </form>
              ) : (
                <form onSubmit={verify} className="space-y-3">
                  <p className="text-xs text-muted">
                    Code sent to <strong className="text-ink">{email}</strong> from <span className="font-mono">mail@xyero.space</span>
                  </p>
                  <label className="grid gap-1.5 text-xs font-semibold text-ink">
                    6-digit code
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 font-mono text-lg tracking-[0.35em] text-ink placeholder:tracking-normal placeholder:text-muted focus:border-action"
                    />
                  </label>
                  <div className="flex items-center gap-2">
                    <ActionButton type="button" variant="ghost" size="sm" onClick={() => { setStep('email'); setError(null); }}>
                      Change email
                    </ActionButton>
                    <button
                      type="button"
                      disabled={busy || cooldown > 0}
                      onClick={() => void sendCode({ preventDefault: () => {} } as FormEvent)}
                      className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand disabled:opacity-50"
                    >
                      <Clock className="size-3.5" /> {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                    </button>
                    <ActionButton type="submit" variant="primary" size="sm" className="flex-1" disabled={busy || code.length !== 6}>
                      Verify <ArrowRight className="size-4" />
                    </ActionButton>
                  </div>
                </form>
              )}

              <div className="mt-5 space-y-2.5 border-t border-line pt-4">
                <label className="flex items-start gap-2.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={consent.age18Plus}
                    onChange={(e) => onUpdateConsent({ ...consent, age18Plus: e.target.checked, updatedAt: Date.now() })}
                    className="mt-0.5 size-4 accent-action"
                  />
                  <span>I confirm I am <strong className="text-ink">18 or older</strong>.</span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={consent.privacyPolicy}
                    onChange={(e) => onUpdateConsent({ ...consent, privacyPolicy: e.target.checked, itemizedMatching: e.target.checked, updatedAt: Date.now() })}
                    className="mt-0.5 size-4 accent-action"
                  />
                  <span>
                    I give itemized consent for matching, consent-gated messaging, and privacy-preserving analytics under the{' '}
                    <button type="button" onClick={() => onOpenLegal?.('privacy')} className="font-semibold text-brand hover:underline">Privacy Policy</button>.
                  </span>
                </label>
                {!canSubmit && <p className="text-[11px] text-muted">Confirm both consents to continue.</p>}
              </div>

              {info && <p className="mt-4 rounded-xl border border-mint/30 bg-mint/10 px-3 py-2 text-xs text-mint">{info}</p>}
              {error && <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}

              <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                <Lock className="mt-0.5 size-4 shrink-0 text-mint" />
                One-time codes are single-use, expire in 10 minutes, and are hashed server-side. No spam, no cold DMs.
              </p>
            </>
          )}
        </GlassSurface>

        <div className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-muted">
          {(['privacy', 'terms', 'guidelines', 'grievance', 'ai-policy'] as const).map((doc) => (
            <button key={doc} type="button" onClick={() => onOpenLegal?.(doc)} className="capitalize hover:text-brand hover:underline">
              {doc === 'ai-policy' ? 'AI / SGI Policy' : doc}
            </button>
          ))}
        </div>
      </m.div>
    </div>
  );
}
