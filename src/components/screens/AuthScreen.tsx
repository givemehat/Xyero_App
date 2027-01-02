import { useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { ASSETS } from '../../data/seed';
import type { ConsentRecord } from '../../types';
import { ActionButton, XyeroLogo } from '../LiquidUI';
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
  onContinueAsGuest?: () => void;
  onOpenLegal?: (doc: 'privacy' | 'terms' | 'guidelines' | 'grievance' | 'ai-policy') => void;
  isConfigured: boolean;
  isAdmin?: boolean;
  signInWithGoogle: () => Promise<void>;
  requestBrevoCode: (email: string) => Promise<void>;
  verifyBrevoCode: (email: string, code: string) => Promise<void>;
}

const PREVIEW_AVATARS = [
  { src: ASSETS.avatars[0], alt: 'Builder 1' },
  { src: ASSETS.avatars[2], alt: 'Builder 2' },
  { src: ASSETS.avatars[5], alt: 'Builder 3' },
];

export default function AuthScreen({
  initialMode = 'signin',
  signedInEmail,
  theme = 'dark',
  onToggleTheme,
  consent,
  onUpdateConsent,
  onSignOut,
  onNavigate,
  onContinueAsGuest,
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

  const isSignUp = mode === 'signup';
  const canSubmit = consent.age18Plus && consent.privacyPolicy;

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
      onNavigate(isSignUp ? '/onboarding' : '/');
    });
  };

  return (
    <div className="relative flex min-h-dvh flex-col justify-between overflow-x-clip bg-canvas text-ink">
      {/* Ambient grid + orbs */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -left-32 top-8 size-[460px] rounded-full opacity-35 blur-3xl dark:opacity-28"
          style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.36) 0%, transparent 72%)' }} />
        <div className="absolute -bottom-32 -right-24 size-[500px] rounded-full opacity-30 blur-3xl dark:opacity-24"
          style={{ background: 'radial-gradient(circle, rgba(14,165,233,0.30) 0%, transparent 72%)' }} />
        <div className="absolute inset-0 opacity-45 dark:opacity-35"
          style={{
            backgroundImage: 'radial-gradient(var(--xyero-border-default) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            maskImage: 'radial-gradient(ellipse 75% 70% at 50% 50%, #000 0%, transparent 100%)',
            WebkitMaskImage: 'radial-gradient(ellipse 75% 70% at 50% 50%, #000 0%, transparent 100%)',
          }} />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-[1160px] items-center justify-between px-5 py-5 sm:px-8">
        <XyeroLogo />
        {onToggleTheme && (
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="grid size-10 place-items-center rounded-xl border border-line bg-panel/90 text-muted shadow-sm backdrop-blur-md transition-colors hover:border-line-strong hover:text-ink"
          >
            {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          </button>
        )}
      </header>

      {/* Split Auth Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1080px] flex-1 items-center px-4 py-4 sm:px-8 sm:py-8">
        <m.div
          initial={{ opacity: 0, y: 12, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: SMOOTH_EASE }}
          className="relative grid w-full grid-cols-1 overflow-hidden rounded-[28px] border border-line-strong/65 bg-panel shadow-[0_32px_90px_-30px_rgba(0,0,0,0.62)] ring-1 ring-white/[0.04] lg:min-h-[620px] lg:grid-cols-[1.06fr_1fr]"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2.5px] bg-gradient-to-r from-brand via-accent-cyan to-mint" />

          {/* Left Editorial Showcase */}
          <section className="relative order-2 flex flex-col justify-between gap-10 overflow-hidden bg-[#080B14] p-7 text-white sm:p-10 lg:order-1">
            <ShaderBackdrop colors={['#080B14', '#171A3E', '#4F46E5', '#0EA5E9']} speed={0.14} distortion={0.48} swirl={0.32} opacity={0.8} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0"
              style={{ backgroundImage: 'radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B14]/94 via-[#080B14]/45 to-[#080B14]/52" />

            <div className="relative z-10 space-y-5">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.04em] text-[#A5B4FC]">
                <Lock className="size-3.5" />
                {isSignUp ? 'Verified Sign Up · Guided Onboarding' : 'Consent-First Collaboration OS'}
              </p>
              <AnimatePresence mode="wait">
                <m.div key={mode} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: SMOOTH_EASE }} className="space-y-3">
                  <h1 className="font-display text-2xl font-bold leading-[1.12] tracking-tight text-white sm:text-[36px] [text-wrap:balance]">
                    {isSignUp
                      ? 'Ship real projects with verified teammates.'
                      : 'Welcome back to your builder workspace.'}
                  </h1>
                  <p className="max-w-md text-sm leading-relaxed text-[#CBD5E1]">
                    {isSignUp
                      ? 'Create your account with a one-time email code or Google, then set your Daily Rhythm and skills.'
                      : 'Sign in with Google or a one-time email code — or explore the public directory as a guest.'}
                  </p>
                </m.div>
              </AnimatePresence>
            </div>

            {/* Live-Preview Product Card */}
            <div className="relative z-10 rounded-2xl border border-white/15 bg-[#0F1322]/78 p-4 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10.5px] font-medium text-[#A5B4FC]">#XY-482910 · Mind Match preview</p>
                  <p className="mt-1 truncate font-display text-sm font-bold text-white">Sentinel AI — Network Anomaly Monitor</p>
                </div>
                <span className="shrink-0 rounded-md border border-[#4ADE80]/30 bg-[#4ADE80]/12 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#4ADE80] tabular-nums">4/4 skills</span>
              </div>
              <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-2">
                    {PREVIEW_AVATARS.map((av) => (
                      <img key={av.alt} src={av.src} alt={av.alt} referrerPolicy="no-referrer"
                        className="size-7 rounded-full object-cover ring-2 ring-[#0F1322]" />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#CBD5E1]">
                    <Clock className="size-3 text-[#38BDF8]" /> 3h evening overlap
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#94A3B8]">2 open roles</span>
              </div>
            </div>

            <dl className="relative z-10 grid grid-cols-1 gap-3 border-t border-white/12 pt-5 text-xs sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#4ADE80]" />
                <div><dt className="font-semibold text-white">Itemized consent</dt>
                  <dd className="mt-0.5 text-[#94A3B8]">Optional toggles start unchecked.</dd></div>
              </div>
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-[#818CF8]" />
                <div><dt className="font-semibold text-white">Zero vanity ranking</dt>
                  <dd className="mt-0.5 text-[#94A3B8]">Matched by real proof &amp; overlap.</dd></div>
              </div>
            </dl>
          </section>

          {/* Right Auth Form Panel */}
          <section className="order-1 flex flex-col justify-center bg-panel p-6 sm:p-10 lg:order-2">
            {signedInEmail ? (
              <div className="space-y-5">
                <div className="flex items-center gap-3 text-mint">
                  <CheckCircle2 className="size-6" />
                  <h2 className="font-display text-xl font-bold text-ink">You&apos;re signed in</h2>
                </div>
                <p className="text-sm text-muted">Active account: <span className="font-mono text-ink">{signedInEmail}</span></p>
                <div className="space-y-2.5">
                  <ActionButton variant="primary" className="w-full" onClick={() => onNavigate('/')}>
                    Open workspace <ArrowRight className="size-4" />
                  </ActionButton>
                  {isAdmin && (
                    <ActionButton variant="secondary" className="w-full" onClick={() => onNavigate('/admin/overview')}>
                      <ShieldCheck className="size-4 text-brand" /> Admin Portal
                    </ActionButton>
                  )}
                  <ActionButton variant="ghost" className="w-full" onClick={() => void onSignOut()}>Sign out</ActionButton>
                </div>
              </div>
            ) : !isConfigured ? (
              <div role="alert" className="flex items-start gap-3 rounded-xl border border-warning/35 bg-warning/10 p-4 text-sm text-warning">
                <AlertCircle className="mt-0.5 size-5 shrink-0" />
                <p>Supabase is not configured. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to enable sign-in.</p>
              </div>
            ) : (
              <div className="space-y-5">
                <div role="tablist" aria-label="Authentication mode" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas/60 p-1">
                  {(['signin', 'signup'] as const).map((m) => (
                    <button key={m} type="button" role="tab" aria-selected={mode === m}
                      onClick={() => { setMode(m); setError(null); setStep('email'); }}
                      className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
                        mode === m ? 'bg-panel text-ink shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'
                      }`}>
                      {m === 'signin' ? 'Sign in' : 'Create account'}
                    </button>
                  ))}
                </div>

                <div>
                  <h2 className="font-display text-xl font-bold text-ink">
                    {isSignUp ? 'Create your builder account' : 'Welcome back'}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {isSignUp
                      ? 'One email code verifies and creates your XYERO account — no password to remember.'
                      : 'Use Google or a one-time email code. Same login for members and admins.'}
                  </p>
                </div>

                <ActionButton variant="secondary" className="w-full" disabled={busy} onClick={() => void run(signInWithGoogle)}>
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84Z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"/>
                  </svg>
                  Continue with Google
                </ActionButton>

                <div className="flex items-center gap-3 text-[11px] text-muted">
                  <span className="h-px flex-1 bg-line" /><span>or with email code</span><span className="h-px flex-1 bg-line" />
                </div>

                {step === 'email' ? (
                  <form onSubmit={sendCode} className="space-y-3">
                    <label className="grid gap-1.5 text-xs font-semibold text-ink">
                      Email address
                      <input type="email" required autoComplete="email" value={email}
                        onChange={(e) => setEmail(e.target.value)} placeholder="you@campus.edu"
                        className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-action" />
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
                      <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required
                        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="min-h-11 w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 font-mono text-lg tracking-[0.35em] text-ink placeholder:tracking-normal placeholder:text-muted focus:border-action" />
                    </label>
                    <div className="flex items-center gap-2">
                      <ActionButton type="button" variant="ghost" size="sm" onClick={() => { setStep('email'); setError(null); }}>Change email</ActionButton>
                      <button type="button" disabled={busy || cooldown > 0}
                        onClick={() => void sendCode({ preventDefault: () => {} } as FormEvent)}
                        className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand disabled:opacity-50">
                        <Clock className="size-3.5" /> {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                      </button>
                      <ActionButton type="submit" variant="primary" size="sm" className="flex-1" disabled={busy || code.length !== 6}>
                        Verify <ArrowRight className="size-4" />
                      </ActionButton>
                    </div>
                  </form>
                )}

                <div className="space-y-2.5 border-t border-line pt-4">
                  <label className="flex items-start gap-2.5 text-xs text-muted">
                    <input type="checkbox" checked={consent.age18Plus}
                      onChange={(e) => onUpdateConsent({ ...consent, age18Plus: e.target.checked, updatedAt: Date.now() })}
                      className="mt-0.5 size-4 accent-action" />
                    <span>I confirm I am <strong className="text-ink">18 or older</strong>.</span>
                  </label>
                  <label className="flex items-start gap-2.5 text-xs text-muted">
                    <input type="checkbox" checked={consent.privacyPolicy}
                      onChange={(e) => onUpdateConsent({ ...consent, privacyPolicy: e.target.checked, itemizedMatching: e.target.checked, updatedAt: Date.now() })}
                      className="mt-0.5 size-4 accent-action" />
                    <span>
                      I give itemized consent for matching, consent-gated messaging, and privacy-preserving analytics under the{' '}
                      <button type="button" onClick={() => onOpenLegal?.('privacy')} className="font-semibold text-brand hover:underline">Privacy Policy</button>.
                    </span>
                  </label>
                  {!canSubmit && <p className="text-[11px] text-muted">Confirm both consents to continue.</p>}
                </div>

                {info && <p className="rounded-xl border border-mint/30 bg-mint/10 px-3 py-2 text-xs text-mint">{info}</p>}
                {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}

                {onContinueAsGuest && (
                  <button type="button" onClick={onContinueAsGuest}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-canvas/60 text-xs font-semibold text-muted transition-colors hover:border-line-strong hover:text-ink">
                    Explore as guest <ArrowRight className="size-3.5" />
                  </button>
                )}

                <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                  <Lock className="mt-0.5 size-4 shrink-0 text-mint" />
                  One-time codes are single-use, expire in 10 minutes, and are hashed server-side. No spam, no cold DMs.
                </p>
              </div>
            )}
          </section>
        </m.div>
      </main>

      <footer className="relative z-10 mx-auto flex flex-wrap justify-center gap-x-4 gap-y-1 px-4 pb-5 text-[11px] text-muted">
        {(['privacy', 'terms', 'guidelines', 'grievance', 'ai-policy'] as const).map((doc) => (
          <button key={doc} type="button" onClick={() => onOpenLegal?.(doc)} className="capitalize hover:text-brand hover:underline">
            {doc === 'ai-policy' ? 'AI / SGI Policy' : doc}
          </button>
        ))}
      </footer>
    </div>
  );
}
