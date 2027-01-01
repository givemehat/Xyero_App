import { useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Zap,
} from 'lucide-react';
import { ASSETS } from '../../data/seed';
import type { ConsentRecord } from '../../types';
import {
  DEFAULT_TEST_ACCOUNT,
  signInTestAccount,
  signUpTestAccount,
  type TestAccount,
} from '../../lib/testAuth';
import { ActionButton, XyeroLogo } from '../LiquidUI';
import { ShaderBackdrop } from '../ShaderBackdrop';
import { NAV_SPRING, SMOOTH_EASE } from '../MotionPrimitives';

export type AuthMode = 'signin' | 'signup';

interface AuthScreenProps {
  initialMode?: AuthMode;
  signedInEmail?: string | null;
  signedInName?: string | null;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  consent: ConsentRecord;
  onUpdateConsent: (next: ConsentRecord) => void;
  onSignOut: () => void | Promise<void>;
  onAuthComplete?: (payload: {
    mode: AuthMode;
    account: TestAccount;
    consent: ConsentRecord;
  }) => void;
  onNavigate: (path: string) => void;
  onContinueAsGuest?: () => void;
  onOpenLegal?: (doc: 'privacy' | 'terms' | 'guidelines' | 'grievance' | 'ai-policy') => void;
}

const PREVIEW_AVATARS = [
  { src: ASSETS.avatars[0], alt: 'Ananya Verma' },
  { src: ASSETS.avatars[1], alt: 'Devansh Kulkarni' },
  { src: ASSETS.avatars[2], alt: 'Mei Lin Chen' },
];

export default function AuthScreen({
  initialMode = 'signin',
  signedInEmail,
  signedInName,
  theme = 'dark',
  onToggleTheme,
  consent,
  onUpdateConsent,
  onSignOut,
  onAuthComplete,
  onNavigate,
  onContinueAsGuest,
  onOpenLegal,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // DPDP consent checkboxes — default OFF on Sign Up per policy
  const [age18Plus, setAge18Plus] = useState(false);
  const [privacyPolicy, setPrivacyPolicy] = useState(false);
  const [itemizedMatching, setItemizedMatching] = useState(false);

  const isSignUp = mode === 'signup';
  const requiredConsentOk = !isSignUp || (age18Plus && privacyPolicy);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
  };

  const openLegal = (doc: 'privacy' | 'terms' | 'guidelines' | 'grievance' | 'ai-policy') => {
    if (onOpenLegal) onOpenLegal(doc);
    else onNavigate(`/legal/${doc}`);
  };

  const buildNextConsent = (): ConsentRecord => ({
    ...consent,
    age18Plus: isSignUp ? age18Plus : consent.age18Plus,
    privacyPolicy: isSignUp ? privacyPolicy : consent.privacyPolicy,
    itemizedMatching: isSignUp ? itemizedMatching : consent.itemizedMatching,
    updatedAt: Date.now(),
  });

  const finalize = (targetMode: AuthMode, account: TestAccount, nextConsent: ConsentRecord) => {
    onUpdateConsent(nextConsent);
    if (onAuthComplete) {
      onAuthComplete({ mode: targetMode, account, consent: nextConsent });
      return;
    }
    onNavigate(targetMode === 'signup' ? '/onboarding' : '/');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isSignUp) {
      if (!requiredConsentOk) {
        setError('Confirm you are 18+ and accept the Privacy Policy and Terms to sign up.');
        return;
      }
      const nextConsent = buildNextConsent();
      const { account, error: err } = signUpTestAccount({
        name: fullName,
        email,
        password,
        consent: nextConsent,
      });
      if (err || !account) {
        setError(err ?? 'Could not create test account.');
        return;
      }
      finalize('signup', account, nextConsent);
      return;
    }

    const { account, error: err } = signInTestAccount(email, password);
    if (err || !account) {
      setError(err ?? 'Could not sign in.');
      return;
    }
    finalize('signin', account, buildNextConsent());
  };

  const handleQuickTestSignIn = () => {
    setError(null);
    setEmail(DEFAULT_TEST_ACCOUNT.email);
    setPassword(DEFAULT_TEST_ACCOUNT.password);
    const { account } = signInTestAccount(
      DEFAULT_TEST_ACCOUNT.email,
      DEFAULT_TEST_ACCOUNT.password
    );
    if (account) {
      finalize('signin', account, buildNextConsent());
    }
  };

  const handleQuickTestSignUp = () => {
    const suffix = String(Date.now()).slice(-4);
    const nextConsent: ConsentRecord = {
      ...consent,
      age18Plus: true,
      privacyPolicy: true,
      itemizedMatching: true,
      updatedAt: Date.now(),
    };
    const { account, error: err } = signUpTestAccount({
      name: 'Riya Kapoor',
      email: `riya.${suffix}@xyero.test`,
      password: 'xyero123',
      consent: nextConsent,
    });
    if (err || !account) {
      setError(err ?? 'Could not create quick test account.');
      return;
    }
    finalize('signup', account, nextConsent);
  };

  return (
    <div className="relative flex min-h-dvh flex-col justify-between overflow-x-clip bg-canvas text-ink">
      {/* Subtle outer canvas atmosphere framing the selected main auth stage */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute -left-32 top-8 size-[460px] rounded-full opacity-35 blur-3xl dark:opacity-28"
          style={{
            background: 'radial-gradient(circle, rgba(99, 102, 241, 0.36) 0%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 -right-24 size-[500px] rounded-full opacity-30 blur-3xl dark:opacity-24"
          style={{
            background: 'radial-gradient(circle, rgba(14, 165, 233, 0.3) 0%, transparent 72%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-45 dark:opacity-35"
          style={{
            backgroundImage: 'radial-gradient(var(--xyero-border-default) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
            maskImage: 'radial-gradient(ellipse 75% 70% at 50% 50%, #000 0%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 70% at 50% 50%, #000 0%, transparent 100%)',
          }}
        />
      </div>

      {/* Minimal standalone top bar — no sidebar, no workspace links */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1160px] items-center justify-between px-5 py-5 sm:px-8">
        <div className="select-none">
          <XyeroLogo />
        </div>
        {onToggleTheme && (
          <button
            type="button"
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            onClick={onToggleTheme}
            className="grid size-10 place-items-center rounded-xl border border-line bg-panel/90 text-muted shadow-sm backdrop-blur-md transition-colors hover:border-line-strong hover:text-ink"
          >
            {theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
          </button>
        )}
      </header>

      {/* Polished Centered Split Auth Stage (selected main element) */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1080px] flex-1 items-center px-4 py-4 sm:px-8 sm:py-8">
        <m.div
          initial={{ opacity: 0, y: 12, scale: 0.99 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: SMOOTH_EASE }}
          className="relative grid w-full grid-cols-1 overflow-hidden rounded-[28px] border border-line-strong/65 bg-panel shadow-[0_32px_90px_-30px_rgba(0,0,0,0.62)] ring-1 ring-white/[0.04] lg:min-h-[620px] lg:grid-cols-[1.06fr_1fr]"
        >
          {/* Top hairline gradient crowning the split auth container */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2.5px] bg-gradient-to-r from-brand via-accent-cyan to-mint"
          />

          {/* Atmospheric Left Editorial Showcase */}
          <section className="relative order-2 flex flex-col justify-between gap-10 overflow-hidden bg-[#080B14] p-7 text-white sm:p-10 lg:order-1">
            <ShaderBackdrop
              colors={['#080B14', '#171A3E', '#4F46E5', '#0EA5E9']}
              speed={0.14}
              distortion={0.48}
              swirl={0.32}
              opacity={0.8}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B14]/94 via-[#080B14]/45 to-[#080B14]/52"
            />

            {/* Top Editorial Statement */}
            <div className="relative z-10 space-y-5">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.04em] text-[#A5B4FC]">
                <Lock className="size-3.5" />
                {isSignUp ? 'Test Sign Up · Guided Onboarding' : 'Test Workspace · Instant Access'}
              </p>

              <AnimatePresence mode="wait">
                <m.div
                  key={mode}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: SMOOTH_EASE }}
                  className="space-y-3"
                >
                  <h1 className="font-display text-2xl font-bold leading-[1.12] tracking-tight text-white sm:text-[36px] [text-wrap:balance]">
                    {isSignUp
                      ? 'Ship real projects with verified teammates.'
                      : 'Welcome back to your builder workspace.'}
                  </h1>
                  <p className="max-w-md text-sm leading-relaxed text-[#CBD5E1]">
                    {isSignUp
                      ? 'Create a local test builder account to experience full onboarding, skills setup, hubs, and Mind Match.'
                      : 'Sign in with the pre-seeded test account or browse in limited Guest Preview mode.'}
                  </p>
                </m.div>
              </AnimatePresence>
            </div>

            {/* Crisp Live-Preview Product Card */}
            <div className="relative z-10 rounded-2xl border border-white/15 bg-[#0F1322]/78 p-4 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10.5px] font-medium text-[#A5B4FC]">
                    #XY-482910 · Mind Match preview
                  </p>
                  <p className="mt-1 truncate font-display text-sm font-bold text-white">
                    Sentinel AI — Network Anomaly Monitor
                  </p>
                </div>
                <span className="shrink-0 rounded-md border border-[#4ADE80]/30 bg-[#4ADE80]/12 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#4ADE80] tabular-nums">
                  4/4 skills
                </span>
              </div>

              <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-white/10 pt-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-2">
                    {PREVIEW_AVATARS.map((av) => (
                      <img
                        key={av.alt}
                        src={av.src}
                        alt={av.alt}
                        referrerPolicy="no-referrer"
                        className="size-7 rounded-full object-cover ring-2 ring-[#0F1322]"
                      />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#CBD5E1]">
                    <Clock className="size-3 text-[#38BDF8]" />
                    3h evening overlap
                  </span>
                </div>
                <span className="text-[11px] font-medium text-[#94A3B8]">
                  2 open roles
                </span>
              </div>
            </div>

            {/* Compact Trust Footer Inside Panel */}
            <dl className="relative z-10 grid grid-cols-1 gap-3 border-t border-white/12 pt-5 text-xs sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#4ADE80]" />
                <div>
                  <dt className="font-semibold text-white">Itemized consent</dt>
                  <dd className="mt-0.5 text-[#94A3B8]">
                    Optional toggles start unchecked.
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 size-4 shrink-0 text-[#818CF8]" />
                <div>
                  <dt className="font-semibold text-white">Zero vanity ranking</dt>
                  <dd className="mt-0.5 text-[#94A3B8]">
                    Matched by real proof &amp; overlap.
                  </dd>
                </div>
              </div>
            </dl>
          </section>

          {/* Right Auth Form Panel (Test Sign In / Test Sign Up) */}
          <section className="order-1 flex flex-col justify-center bg-panel p-6 sm:p-10 lg:order-2">
            {signedInEmail ? (
              <div className="space-y-5">
                <div className="flex items-center gap-3 text-mint">
                  <CheckCircle2 className="size-6" />
                  <h2 className="font-display text-xl font-bold text-ink">
                    Signed in{signedInName ? ` as ${signedInName}` : ''}
                  </h2>
                </div>
                <p className="text-sm text-muted">
                  Active test session: <span className="font-mono text-ink">{signedInEmail}</span>
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <ActionButton variant="primary" onClick={() => onNavigate('/')}>
                    Open workspace
                  </ActionButton>
                  <ActionButton variant="secondary" onClick={() => void onSignOut()}>
                    Sign out
                  </ActionButton>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Sign In / Sign Up Segmented Switcher */}
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="grid grid-cols-2 rounded-xl border border-line bg-canvas p-1"
                >
                  {(
                    [
                      { id: 'signin', label: 'Sign in' },
                      { id: 'signup', label: 'Sign up' },
                    ] as const
                  ).map((item) => {
                    const active = mode === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => switchMode(item.id)}
                        className={`relative min-h-10 rounded-lg text-xs font-semibold transition-colors ${
                          active ? 'text-ink' : 'text-muted hover:text-ink'
                        }`}
                      >
                        {active && (
                          <m.span
                            layoutId="auth-mode-pill"
                            transition={NAV_SPRING}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-lg border border-line bg-panel shadow-sm dark:border-line-strong/60 dark:bg-subtle"
                          />
                        )}
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <m.div
                  key={mode}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                  className="space-y-4"
                >
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                      {isSignUp ? 'Create test account' : 'Test sign in'}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {isSignUp
                        ? 'Creates a local test builder account and opens guided setup.'
                        : 'Use the demo credentials below or sign in with an account you created.'}
                    </p>
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2.5 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-danger"
                    >
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  {/* Quick 1-click Test Action Box */}
                  <div className="rounded-2xl border border-brand/25 bg-action/7 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="min-w-0 text-xs">
                        <p className="font-semibold text-ink">
                          {isSignUp ? 'Quick test sign-up' : 'Demo test credentials'}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                          {isSignUp
                            ? 'Riya Kapoor · launches Onboarding'
                            : `${DEFAULT_TEST_ACCOUNT.email} / ${DEFAULT_TEST_ACCOUNT.password}`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={isSignUp ? handleQuickTestSignUp : handleQuickTestSignIn}
                        className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-lg border border-brand/40 bg-panel px-3 text-[11.5px] font-semibold text-brand transition-colors hover:bg-action/15"
                      >
                        <Zap className="size-3.5" />
                        {isSignUp ? 'Create & test' : 'Instant login'}
                      </button>
                    </div>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-3">
                    {isSignUp && (
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-muted">Full name</span>
                        <div className="relative">
                          <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                          <input
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Riya Kapoor"
                            className="h-11 w-full rounded-xl border border-line bg-canvas pl-10 pr-3 text-sm text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
                          />
                        </div>
                      </label>
                    )}

                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-muted">Email address</span>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                        <input
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={isSignUp ? 'riya@campus.edu' : DEFAULT_TEST_ACCOUNT.email}
                          className="h-11 w-full rounded-xl border border-line bg-canvas pl-10 pr-3 text-sm text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
                        />
                      </div>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-muted">Password</span>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={isSignUp ? 'new-password' : 'current-password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={isSignUp ? 'At least 6 characters' : DEFAULT_TEST_ACCOUNT.password}
                          className="h-11 w-full rounded-xl border border-line bg-canvas pl-10 pr-10 text-sm text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
                        >
                          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </label>

                    {/* DPDP Itemized Consent — strictly on Sign Up, default OFF */}
                    {isSignUp && (
                      <fieldset className="space-y-2 rounded-xl border border-line bg-canvas/70 p-3.5">
                        <legend className="px-1 text-[11px] font-semibold text-muted">
                          Eligibility &amp; Consent (default off)
                        </legend>
                        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink">
                          <input
                            type="checkbox"
                            checked={age18Plus}
                            onChange={(e) => setAge18Plus(e.target.checked)}
                            className="mt-0.5 size-4 accent-[var(--xyero-accent-fill-btn)]"
                          />
                          <span>
                            I confirm I am <strong>18 years or older</strong>.{' '}
                            <span className="text-danger">*</span>
                          </span>
                        </label>
                        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink">
                          <input
                            type="checkbox"
                            checked={privacyPolicy}
                            onChange={(e) => setPrivacyPolicy(e.target.checked)}
                            className="mt-0.5 size-4 accent-[var(--xyero-accent-fill-btn)]"
                          />
                          <span>
                            I accept the{' '}
                            <button
                              type="button"
                              onClick={() => openLegal('privacy')}
                              className="font-semibold text-brand hover:underline"
                            >
                              Privacy Policy
                            </button>{' '}
                            and{' '}
                            <button
                              type="button"
                              onClick={() => openLegal('terms')}
                              className="font-semibold text-brand hover:underline"
                            >
                              Terms of Service
                            </button>
                            . <span className="text-danger">*</span>
                          </span>
                        </label>
                        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-muted">
                          <input
                            type="checkbox"
                            checked={itemizedMatching}
                            onChange={(e) => setItemizedMatching(e.target.checked)}
                            className="mt-0.5 size-4 accent-[var(--xyero-accent-fill-btn)]"
                          />
                          <span>
                            Optional: use my skills &amp; Daily Rhythm to power Mind Match.
                          </span>
                        </label>
                      </fieldset>
                    )}

                    <ActionButton
                      type="submit"
                      variant="primary"
                      className="min-h-11 w-full justify-center"
                    >
                      {isSignUp ? 'Create test account & start setup' : 'Sign in to test account'}
                      <ArrowRight className="size-4" />
                    </ActionButton>
                  </form>

                  <div className="space-y-2.5 border-t border-line pt-4 text-center text-xs text-muted">
                    <div>
                      {isSignUp ? (
                        <>
                          Already have a test account?{' '}
                          <button
                            type="button"
                            onClick={() => switchMode('signin')}
                            className="font-semibold text-brand hover:underline"
                          >
                            Sign in
                          </button>
                        </>
                      ) : (
                        <>
                          New to XYERO?{' '}
                          <button
                            type="button"
                            onClick={() => switchMode('signup')}
                            className="font-semibold text-brand hover:underline"
                          >
                            Create a test account
                          </button>
                        </>
                      )}
                    </div>
                    {onContinueAsGuest && (
                      <button
                        type="button"
                        onClick={onContinueAsGuest}
                        className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas/70 text-xs font-semibold text-text-secondary transition-colors hover:border-line-strong hover:bg-subtle hover:text-ink"
                      >
                        <Eye className="size-3.5 text-brand" />
                        Continue as guest (limited preview) →
                      </button>
                    )}
                  </div>
                </m.div>
              </div>
            )}
          </section>
        </m.div>
      </main>

      {/* Clean Standalone Legal Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-[1160px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-5 py-6 text-xs text-muted sm:justify-between sm:px-8">
        <span>© 2027 XYERO · Builder Network</span>
        <nav aria-label="Legal links" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <button type="button" onClick={() => openLegal('privacy')} className="hover:text-ink">
            Privacy Policy
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => openLegal('terms')} className="hover:text-ink">
            Terms of Service
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => openLegal('guidelines')} className="hover:text-ink">
            Guidelines
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => openLegal('grievance')} className="hover:text-ink">
            Grievance &amp; SLA
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => openLegal('ai-policy')} className="hover:text-ink">
            AI &amp; SGI Policy
          </button>
        </nav>
      </footer>
    </div>
  );
}
