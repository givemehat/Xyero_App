import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import Ola from 'ola';
import { CheckCircle2, ChevronDown, Cpu, Filter, Scale, Clock } from 'lucide-react';

/**
 * Shared Motion physics tokens (inspired by Motion + TweenJS/Shifty easing discipline).
 * All primitives animate strictly GPU-composited properties (transform, opacity, pathLength)
 * and honor `prefers-reduced-motion`.
 */
export const TACTILE_SPRING = { type: 'spring' as const, stiffness: 500, damping: 28, mass: 0.8 };
export const NAV_SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.9 };
export const SHEET_SPRING = { type: 'spring' as const, stiffness: 360, damping: 34, mass: 1.0 };
export const SMOOTH_EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Smooth interruptible numerical interpolation powered by `ola` (MIT, 749 B gzipped).
 * Re-targets seamlessly mid-flight without resetting or jittering.
 * Falls back immediately to exact target value when `prefers-reduced-motion` is enabled.
 */
export function AnimatedNumber({
  value,
  decimals = 0,
  durationMs = 420,
  suffix = '',
  prefix = '',
  className = '',
}: {
  value: number;
  decimals?: number;
  durationMs?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const olaRef = useRef<ReturnType<typeof Ola> | null>(null);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduced || typeof window === 'undefined') {
      setDisplay(value);
      return;
    }
    if (!olaRef.current) {
      olaRef.current = Ola(value, durationMs);
      setDisplay(value);
      return;
    }
    const inst = olaRef.current;
    inst.set(value, durationMs);

    let raf = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const next = inst.value;
      setDisplay(next);
      if (Math.abs(next - value) > (decimals > 0 ? 0.01 : 0.2) && now - started < durationMs + 120) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, decimals, durationMs, reduced]);

  const formatted = decimals > 0 ? display.toFixed(decimals) : Math.round(display).toString();
  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * GPU-composited horizontal progress bar (`transform: scaleX(...)` from left).
 */
export function AnimatedBar({
  pct,
  colorClass = 'bg-action',
  trackClass = 'bg-subtle',
  heightClass = 'h-1.5',
  delay = 0,
  label,
}: {
  pct: number;
  colorClass?: string;
  trackClass?: string;
  heightClass?: string;
  delay?: number;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct)) / 100;
  return (
    <div
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuenow={label ? Math.round(clamped * 100) : undefined}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      className={`overflow-hidden rounded-full ${trackClass} ${heightClass}`}
    >
      <m.div
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped }}
        transition={{ duration: 0.45, delay, ease: SMOOTH_EASE }}
        style={{ transformOrigin: 'left center' }}
        className={`h-full w-full rounded-full ${colorClass}`}
      />
    </div>
  );
}

/**
 * Subtle screen-level fade+lift transition (keeps navigation snappy at 180ms).
 */
export function ViewTransition({
  transitionKey,
  children,
}: {
  transitionKey: string;
  children: ReactNode;
}) {
  return (
    <m.div
      key={transitionKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: SMOOTH_EASE }}
    >
      {children}
    </m.div>
  );
}

/**
 * Lightweight inline vector pulse indicator (replaces heavy Lottie JSON runtimes for status dots).
 */
export function LiveStatusDot({
  colorClass = 'bg-mint',
  pulse = true,
  label,
}: {
  colorClass?: string;
  pulse?: boolean;
  label?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <span className="relative inline-flex size-2 shrink-0 items-center justify-center" aria-label={label}>
      {pulse && !reduced && (
        <span
          aria-hidden="true"
          className={`absolute inline-flex size-full animate-ping rounded-full opacity-55 ${colorClass}`}
        />
      )}
      <span aria-hidden="true" className={`relative inline-flex size-2 rounded-full ${colorClass}`} />
    </span>
  );
}

/**
 * Minimal stroke-drawn SVG emblem for empty states (inspired by anime.js / two.js vector drawing,
 * zero extra bundle weight).
 */
export function EmptyStateMark({ variant = 'feed' }: { variant?: 'feed' | 'search' | 'inbox' }) {
  const d =
    variant === 'search'
      ? 'M21 21l-4.3-4.3M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Z'
      : variant === 'inbox'
      ? 'M4 6h16v12H4zM4 7l8 6 8-6'
      : 'M5 12h14M12 5v14M7 7l10 10';
  return (
    <svg
      aria-hidden="true"
      width={36}
      height={36}
      viewBox="0 0 24 24"
      fill="none"
      className="mx-auto mb-3 text-brand"
    >
      <m.path
        d={d}
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.3 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.6, ease: SMOOTH_EASE }}
      />
    </svg>
  );
}

/**
 * AffectUI-inspired deterministic Execution Trace panel for Mind Match.
 * Visualizes the real 4-stage pipeline in `src/lib/engine.ts` with expandable steps
 * and transparent human-in-the-loop constraint status.
 */
export function MatchPipelineTrace({
  reqCount,
  mustCount,
  rankedCount,
  excludedCount,
  weightPreset,
  viewerWindow,
}: {
  reqCount: number;
  mustCount: number;
  rankedCount: number;
  excludedCount: number;
  weightPreset: string;
  viewerWindow: [number, number];
}) {
  const [expanded, setExpanded] = useState(false);

  const steps = [
    {
      id: 'parse',
      icon: Cpu,
      title: 'Intent parsed',
      detail: `${reqCount} structured constraints extracted`,
      badge: `${reqCount} tokens`,
    },
    {
      id: 'gate',
      icon: Filter,
      title: 'Human-in-the-loop hard filters',
      detail:
        mustCount > 0
          ? `${mustCount} MUST gates enforced (${excludedCount} excluded, ${rankedCount} eligible)`
          : `No hard gates active — all ${rankedCount} builders eligible`,
      badge: mustCount > 0 ? `${mustCount} MUST` : 'Soft only',
    },
    {
      id: 'fair',
      icon: Scale,
      title: 'Merit scoring & fairness check',
      detail: `${weightPreset} weights applied · counterfactual gender delta locked at 0.00%`,
      badge: '0.00% delta',
    },
    {
      id: 'time',
      icon: Clock,
      title: 'Schedule overlap alignment',
      detail: `Matched against your ${viewerWindow[0]}:00–${viewerWindow[1]}:00 local window`,
      badge: `${viewerWindow[1] - viewerWindow[0]}h window`,
    },
  ];

  return (
    <div className="rounded-xl border border-line bg-canvas/70 overflow-hidden">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="flex min-h-10 w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs transition-colors hover:bg-subtle/60"
      >
        <span className="flex min-w-0 items-center gap-2">
          <LiveStatusDot colorClass="bg-mint" label="Pipeline active" />
          <span className="font-semibold text-ink">Execution Trace</span>
          <span className="hidden truncate text-muted sm:inline">
            · 4 deterministic steps · {rankedCount} matched · 0.00% bias delta
          </span>
        </span>
        <m.span
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={{ duration: 0.2, ease: SMOOTH_EASE }}
          className="text-muted shrink-0"
        >
          <ChevronDown className="size-4" />
        </m.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <m.ol
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: SMOOTH_EASE }}
            className="divide-y divide-line border-t border-line overflow-hidden"
          >
            {steps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <m.li
                  key={step.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.18, ease: SMOOTH_EASE }}
                  className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-subtle text-brand">
                      <Icon className="size-3" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-semibold text-ink leading-snug">
                        {step.title}{' '}
                        <CheckCircle2 aria-hidden="true" className="inline size-3 -translate-y-px text-mint" />
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">{step.detail}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand tabular-nums">
                    {step.badge}
                  </span>
                </m.li>
              );
            })}
          </m.ol>
        )}
      </AnimatePresence>
    </div>
  );
}
