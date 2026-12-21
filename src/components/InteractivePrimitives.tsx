import { useState, type ReactNode } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { AnimatedNumber, SMOOTH_EASE, TACTILE_SPRING } from './MotionPrimitives';
import type { ActivityDay } from '../types';

/**
 * OriginKit / Transitions.dev-inspired primary heading entrance.
 * Subtle vertical lift + micro-blur settle (280ms); instant when reduced-motion is preferred.
 */
export function KineticHeading({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <m.h1
      initial={reduced ? false : { opacity: 0, y: 10, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.28, ease: SMOOTH_EASE }}
      className={className}
    >
      {children}
    </m.h1>
  );
}

/**
 * Hover.dev-inspired spotlight sheen container (subtle desktop pointer-tracked luminance rim).
 * Uses zero cursor followers and stays inert on touch devices.
 */
export function SpotlightCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        e.currentTarget.style.setProperty('--mx', `${x.toFixed(0)}px`);
        e.currentTarget.style.setProperty('--my', `${y.toFixed(0)}px`);
      }}
      className={`spotlight-card group relative overflow-hidden ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * Bencho-inspired tactile spring toggle switch (`role="switch"` + `aria-checked`).
 * Smoothly stretches slightly on press and glides cleanly between states.
 */
export function SpringSwitch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  const [pressed, setPressed] = useState(false);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 text-left transition-colors hover:border-line-strong"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] text-muted">{description}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
          checked ? 'bg-action' : 'bg-raised border border-line-strong'
        }`}
      >
        <m.span
          layout
          animate={{
            x: checked ? 20 : 0,
            scaleX: pressed ? 1.18 : 1,
          }}
          transition={TACTILE_SPRING}
          className={`size-5 rounded-full shadow-sm ${
            checked ? 'bg-white' : 'bg-ink/80 dark:bg-ink'
          }`}
        />
      </span>
    </button>
  );
}

/**
 * OrbUI-inspired subtle AI reasoning & tool status orb for Mind Match.
 * Visualizes live deterministic query parsing without cluttering the form.
 */
export function MatchThinkingOrb({
  state,
  label,
}: {
  state: 'idle' | 'parsing' | 'ready';
  label: string;
}) {
  const reduced = useReducedMotion();
  const isParsing = state === 'parsing';

  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2.5 rounded-full border border-line bg-canvas/85 px-3 py-1.5 text-[11px]"
    >
      <span className="relative grid size-4 shrink-0 place-items-center">
        {!reduced && isParsing && (
          <m.span
            aria-hidden="true"
            initial={{ scale: 0.75, opacity: 0.75 }}
            animate={{ scale: 1.9, opacity: 0 }}
            transition={{ duration: 0.9, repeat: Infinity, ease: 'easeOut' }}
            className="absolute inset-0 rounded-full bg-brand/60"
          />
        )}
        <m.span
          aria-hidden="true"
          animate={
            !reduced && isParsing
              ? { rotate: 360, scale: [1, 1.14, 1] }
              : { rotate: 0, scale: 1 }
          }
          transition={
            isParsing
              ? { rotate: { duration: 1.4, repeat: Infinity, ease: 'linear' }, scale: { duration: 0.8, repeat: Infinity } }
              : { duration: 0.25 }
          }
          className="size-3.5 rounded-full"
          style={{
            background:
              state === 'parsing'
                ? 'conic-gradient(from 0deg, #818CF8, #38BDF8, #4ADE80, #818CF8)'
                : state === 'ready'
                ? 'radial-gradient(circle at 30% 30%, #A5B4FC, #4F46E5 60%, #0EA5E9)'
                : 'radial-gradient(circle at 30% 30%, #94A3B8, #475569)',
          }}
        />
      </span>
      <AnimatePresence mode="wait" initial={false}>
        <m.span
          key={label}
          initial={reduced ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: SMOOTH_EASE }}
          className={`font-medium ${isParsing ? 'text-brand' : 'text-text-secondary'}`}
        >
          {label}
        </m.span>
      </AnimatePresence>
    </div>
  );
}

/**
 * Compact KPI stat chip helper pairing BoardUI card hierarchy with Ola animated counters.
 */
export function KpiStatCard({
  label,
  value,
  decimals = 0,
  suffix = '',
  hint,
  accentClass = 'text-ink',
}: {
  label: string;
  value: number;
  decimals?: number;
  suffix?: string;
  hint: string;
  accentClass?: string;
}) {
  return (
    <SpotlightCard className="surface-card rounded-2xl p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-1.5 font-display text-2xl font-bold tracking-tight tabular-nums ${accentClass}`}>
        <AnimatedNumber value={value} decimals={decimals} suffix={suffix} />
      </p>
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </SpotlightCard>
  );
}
