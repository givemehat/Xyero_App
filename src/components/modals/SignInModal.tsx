import { useState, type FormEvent } from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import type { UserPreferences } from '../../types';
import { ActionButton, GlassSheet, inputCls } from '../LiquidUI';

export function SignInModal({
  prefs,
  onClose,
  onSignInWithGoogle,
  onSendEmailCode,
  onVerifyEmailCode,
}: {
  prefs: UserPreferences;
  onClose: () => void;
  onSignInWithGoogle: () => Promise<void>;
  onSendEmailCode: (email: string) => Promise<void>;
  onVerifyEmailCode: (email: string, code: string) => Promise<void>;
}) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>, success?: string) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
      if (success) setInfo(success);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  const onEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    void run(
      async () => {
        await onSendEmailCode(email.trim());
        setStep('code');
      },
      'Enter the 6-digit code we sent (or open the magic link in your email).'
    );
  };

  const onCodeSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    void run(async () => {
      await onVerifyEmailCode(email.trim(), code.trim());
      onClose();
    });
  };

  return (
    <GlassSheet
      title="Sign in to XYERO"
      subtitle="Sync your builds, matches, and squad conversations across devices."
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      maxWidth="440px"
    >
      <div className="space-y-4">
        <ActionButton
          variant="primary"
          className="w-full"
          disabled={busy}
          onClick={() => void run(onSignInWithGoogle)}
        >
          Continue with Google
        </ActionButton>

        <div className="flex items-center gap-3 text-[11px] text-muted">
          <span className="h-px flex-1 bg-line" />
          <span>or email</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        {step === 'email' ? (
          <form onSubmit={onEmailSubmit} className="space-y-3">
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className={inputCls}
              />
            </label>
            <ActionButton type="submit" variant="secondary" className="w-full" disabled={busy}>
              <Mail className="size-4" /> Send sign-in code
            </ActionButton>
          </form>
        ) : (
          <form onSubmit={onCodeSubmit} className="space-y-3">
            <p className="text-xs text-muted">Code sent to <strong className="text-ink">{email}</strong></p>
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              6-digit code
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className={inputCls}
              />
            </label>
            <div className="flex gap-2">
              <ActionButton variant="ghost" size="sm" onClick={() => setStep('email')}>
                Change email
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" className="flex-1" disabled={busy}>
                Verify &amp; sign in
              </ActionButton>
            </div>
          </form>
        )}

        {info && <p className="rounded-xl border border-mint/30 bg-mint/10 px-3 py-2 text-xs text-mint">{info}</p>}
        {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>}

        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mint" />
          You stay in read-only demo mode until you sign in. No spam, no cold DMs — consent-first by default.
        </p>
      </div>
    </GlassSheet>
  );
}

export default SignInModal;
