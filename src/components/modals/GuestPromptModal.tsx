import { AnimatePresence, m } from 'motion/react';
import { ArrowRight, Bookmark, Lock, MessageSquare, Plus, ShieldCheck, Users, X } from 'lucide-react';
import { ActionButton } from '../LiquidUI';
import { SMOOTH_EASE } from '../MotionPrimitives';

interface GuestPromptModalProps {
  open: boolean;
  reason?: string | null;
  onClose: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
}

const UNLOCK_ITEMS = [
  { icon: Plus, label: 'Publish projects with images & YouTube demos' },
  { icon: Users, label: 'Join community hubs & live group channels' },
  { icon: MessageSquare, label: 'Send collaboration requests, DMs & comments' },
  { icon: Bookmark, label: 'Save builders, projects & sync your Daily Rhythm' },
];

export default function GuestPromptModal({
  open,
  reason,
  onClose,
  onSignIn,
  onSignUp,
}: GuestPromptModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-prompt-title"
          className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4"
        >
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />

          <m.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: SMOOTH_EASE }}
            className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-3xl border border-line-strong/60 bg-panel shadow-[0_28px_80px_-20px_rgba(0,0,0,0.75)]"
          >
            {/* Top accent hairline */}
            <div className="h-[3px] w-full bg-gradient-to-r from-brand via-accent-cyan to-mint" />

            <button
              type="button"
              aria-label="Keep browsing as guest"
              onClick={onClose}
              className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <X className="size-4" />
            </button>

            <div className="space-y-5 p-6 sm:p-7">
              <div className="flex items-start gap-3.5 pr-8">
                <div className="grid size-11 shrink-0 place-items-center rounded-2xl border border-brand/35 bg-action/14 text-brand">
                  <Lock className="size-5" />
                </div>
                <div className="space-y-1">
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-brand">
                    Guest Preview
                  </p>
                  <h2 id="guest-prompt-title" className="font-display text-lg font-bold text-ink">
                    {reason ? `${reason} is locked` : 'Sign in to unlock all features'}
                  </h2>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-text-secondary">
                {reason
                  ? `Guest accounts can browse and copy links freely, but ${reason.toLowerCase()} requires a free account.`
                  : "You're currently browsing as a guest. Sign in or create a free test account to like, comment, re-share, join hubs, and collaborate."}
              </p>

              <ul className="space-y-2.5 rounded-2xl border border-line bg-canvas/75 p-4 text-xs text-text-secondary">
                {UNLOCK_ITEMS.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex items-center gap-2.5">
                    <Icon className="size-4 shrink-0 text-mint" />
                    <span>{label}</span>
                  </li>
                ))}
              </ul>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <ActionButton
                  variant="primary"
                  onClick={onSignUp}
                  className="min-h-11 w-full justify-center"
                >
                  Sign up free
                  <ArrowRight className="size-4" />
                </ActionButton>
                <ActionButton
                  variant="secondary"
                  onClick={onSignIn}
                  className="min-h-11 w-full justify-center"
                >
                  Sign in
                </ActionButton>
              </div>

              <div className="flex items-center justify-between border-t border-line pt-3 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-mint" /> Passwordless · DPDP 2025
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="font-medium text-muted transition-colors hover:text-ink"
                >
                  Keep browsing
                </button>
              </div>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
