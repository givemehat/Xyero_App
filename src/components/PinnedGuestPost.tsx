import { m } from 'motion/react';
import { ArrowRight, CheckCircle2, Eye, Link2, Lock, Pin, ShieldCheck } from 'lucide-react';
import { ActionButton } from './LiquidUI';
import { SMOOTH_EASE } from './MotionPrimitives';

interface PinnedGuestPostProps {
  onSignIn: () => void;
  onSignUp: () => void;
  compact?: boolean;
}

export function PinnedGuestPost({ onSignIn, onSignUp, compact = false }: PinnedGuestPostProps) {
  if (compact) {
    return (
      <m.section
        role="status"
        aria-label="Guest preview notice"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: SMOOTH_EASE }}
        className="relative mb-5 overflow-hidden rounded-[20px] border border-brand/30 bg-panel p-4 shadow-[0_12px_36px_-20px_rgba(79,70,229,0.55)]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-brand via-accent-cyan to-mint"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-brand/35 bg-action/15 text-brand">
              <Lock className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                Guest Preview
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-brand">
                  Read-only
                </span>
              </p>
              <p className="truncate text-xs text-muted">
                Browse &amp; copy links freely. Sign in to like, comment, join hubs, or message.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ActionButton variant="secondary" size="sm" onClick={onSignIn}>
              Sign in
            </ActionButton>
            <ActionButton variant="primary" size="sm" onClick={onSignUp}>
              Sign up
            </ActionButton>
          </div>
        </div>
      </m.section>
    );
  }

  return (
    <m.article
      role="status"
      aria-label="Pinned guest preview post"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: SMOOTH_EASE }}
      className="relative overflow-hidden rounded-[22px] border border-brand/35 bg-panel shadow-[0_20px_56px_-26px_rgba(79,70,229,0.5)]"
    >
      {/* Top gradient accent hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-brand via-accent-cyan to-mint"
      />
      {/* Subtle internal glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 size-56 rounded-full opacity-25 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(99,102,241,0.55) 0%, transparent 70%)',
        }}
      />

      <div className="relative z-10 space-y-4 p-4 sm:p-5">
        {/* Post Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#6366F1] via-[#4F46E5] to-[#0EA5E9] shadow-[0_6px_18px_-6px_rgba(79,70,229,0.7)] ring-2 ring-brand/25">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 28 28" fill="none">
                <path d="m3 4 8 1 14 19-8-1L3 4Z" fill="#fff" />
                <path d="m25 4-8 .9-4 5.3 4.3 5.7L25 4ZM3 24l8-.9 4-5.3-4.3-5.7L3 24Z" fill="#E0E7FF" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm font-bold text-ink">XYERO</span>
                <CheckCircle2 aria-label="Official" className="size-3.5 shrink-0 text-accent-cyan" />
              </div>
              <p className="truncate text-xs text-muted">
                @xyero · Guest Preview
              </p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-brand/30 bg-action/12 px-2.5 py-1 font-mono text-[10.5px] font-semibold text-brand">
            <Pin className="size-3" />
            Pinned
          </span>
        </div>

        {/* Post Body */}
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink sm:text-xl">
            Welcome to XYERO — you&apos;re in Guest Preview
          </h2>
          <p className="max-w-[60ch] text-sm leading-relaxed text-text-secondary">
            Explore real-style projects and builder profiles without an account. Create a free test account or sign in to unlock full collaboration.
          </p>
        </div>

        {/* Clean 2-column Allowed vs Locked breakdown */}
        <div className="grid grid-cols-1 gap-2.5 rounded-2xl border border-line bg-canvas/70 p-3.5 text-xs sm:grid-cols-2">
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-mint">
              Unlocked now
            </p>
            <p className="flex items-center gap-2 text-ink">
              <Eye className="size-3.5 shrink-0 text-mint" />
              Browse feed &amp; open project briefs
            </p>
            <p className="flex items-center gap-2 text-ink">
              <Link2 className="size-3.5 shrink-0 text-mint" />
              Copy shareable project links
            </p>
          </div>
          <div className="space-y-1.5 border-t border-line pt-2.5 sm:border-l sm:border-t-0 sm:pl-3.5 sm:pt-0">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
              Sign in required
            </p>
            <p className="flex items-center gap-2 text-text-secondary">
              <Lock className="size-3.5 shrink-0 text-brand" />
              Like, react, comment &amp; re-share
            </p>
            <p className="flex items-center gap-2 text-text-secondary">
              <Lock className="size-3.5 shrink-0 text-brand" />
              Join hubs, post builds &amp; message
            </p>
          </div>
        </div>

        {/* CTA Footer Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-3.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <ShieldCheck className="size-3.5 text-mint" />
            Instant test sign-in available
          </span>
          <div className="flex items-center gap-2">
            <ActionButton variant="secondary" size="sm" onClick={onSignIn} className="min-h-10 px-4">
              Sign in
            </ActionButton>
            <ActionButton variant="primary" size="sm" onClick={onSignUp} className="min-h-10 px-4">
              Sign up free
              <ArrowRight className="size-3.5" />
            </ActionButton>
          </div>
        </div>
      </div>
    </m.article>
  );
}

export default PinnedGuestPost;
