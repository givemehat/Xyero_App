import {
  Component,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ErrorInfo,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { AnimatePresence, m } from 'motion/react';
import { X } from 'lucide-react';
import type { GlassStyle } from '../types';
import { NAV_SPRING, SMOOTH_EASE } from './MotionPrimitives';

/**
 * Placeholder hook reserved for optional shader/filter layers.
 * Optical liquid glass sheen is rendered via cross-browser CSS backdrop-filter
 * (blur capped <= 12px) and layered specular inset highlights.
 */
export function LiquidGlassFilters() {
  return null;
}

export function glassClassName(style: GlassStyle, reducedTransparency: boolean, refract = true): string {
  if (reducedTransparency || style === 'Solid') return 'liquid-glass liquid-glass-solid';
  if (style === 'Clear') return `liquid-glass liquid-glass-clear ${refract ? 'liquid-glass-refract' : ''}`;
  if (style === 'Frosted') return 'liquid-glass liquid-glass-frosted';
  return `liquid-glass liquid-glass-balanced ${refract ? 'liquid-glass-refract' : ''}`;
}

export function GlassSurface({
  tier = 'regular',
  reducedTransparency = false,
  refract = false,
  className = '',
  children,
}: {
  tier?: 'regular' | 'clear' | 'frosted' | 'solid';
  reducedTransparency?: boolean;
  refract?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const mapped: GlassStyle =
    tier === 'solid' ? 'Solid' : tier === 'clear' ? 'Clear' : tier === 'frosted' ? 'Frosted' : 'Balanced';
  return (
    <div className={`${glassClassName(mapped, reducedTransparency, refract)} ${className}`}>
      {children}
    </div>
  );
}

/**
 * Updates CSS custom properties (--spot-x, --spot-y) for pointer-reactive specular sheen.
 */
export function useSpecularPointer() {
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    e.currentTarget.style.setProperty('--spot-x', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--spot-y', `${y.toFixed(1)}%`);
  };
  return { onPointerMove };
}

export function XyeroLogo({ size = 26, tone = 'auto' }: { size?: number; tone?: 'auto' | 'light' }) {
  return (
    <span className="group inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        className="transition-transform duration-300 ease-out group-hover:scale-108 group-hover:rotate-6"
      >
        <defs>
          <linearGradient id="xyero-g1" x1="2" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse">
            <stop stopColor="#b5c3ff" />
            <stop offset="0.55" stopColor="#818cf8" />
            <stop offset="1" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <path d="m3 4 8 1 14 19-8-1L3 4Z" fill="url(#xyero-g1)" />
        <path d="m25 4-8 .9-4 5.3 4.3 5.7L25 4ZM3 24l8-.9 4-5.3-4.3-5.7L3 24Z" fill="#a5b4fc" fillOpacity="0.92" />
      </svg>
      <span
        className={`font-display text-[20px] font-extrabold tracking-[0.14em] ${
          tone === 'light' ? 'text-white' : 'text-ink'
        }`}
      >
        XYERO
      </span>
    </span>
  );
}

/**
 * Avatar with optional Schedule Overlap progress ring and explicit CLS-safe dimensions.
 */
export function OverlapAvatar({
  src,
  name,
  size = 44,
  overlapScore,
  showRing = false,
}: {
  src: string;
  name: string;
  size?: number;
  overlapScore?: number;
  showRing?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const ringPad = showRing ? 4 : 0;
  const total = size + ringPad * 2;
  const stroke = 2.2;
  const r = (total - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, overlapScore ?? 0));
  const offset = circ - (pct / 100) * circ;
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{ width: total, height: total }}
      title={showRing && overlapScore !== undefined ? `${pct}% schedule overlap` : name}
    >
      {showRing && (
        <svg
          aria-hidden="true"
          width={total}
          height={total}
          className="absolute inset-0 -rotate-90"
        >
          <circle
            cx={total / 2}
            cy={total / 2}
            r={r}
            fill="none"
            stroke="var(--xyero-border-strong)"
            strokeWidth={stroke}
          />
          <circle
            cx={total / 2}
            cy={total / 2}
            r={r}
            fill="none"
            stroke={pct >= 80 ? 'var(--xyero-success)' : 'var(--xyero-accent-primary)'}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-500 ease-out"
          />
        </svg>
      )}
      <span
        className="grid place-items-center overflow-hidden rounded-full bg-raised font-display text-xs font-bold text-brand"
        style={{ width: size, height: size }}
      >
        {!failed && src ? (
          <img
            src={src}
            alt={name}
            width={size}
            height={size}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="size-full object-cover"
          />
        ) : (
          initials
        )}
      </span>
    </span>
  );
}

export function ActionButton({
  variant = 'secondary',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}) {
  const styles = {
    primary: 'bg-action text-on-action border-transparent hover:brightness-110 shadow-[0_6px_18px_-6px_rgba(79,70,229,0.5)]',
    secondary: 'bg-subtle text-ink border-line hover:bg-raised hover:border-line-strong',
    ghost: 'bg-transparent text-muted border-transparent hover:bg-subtle hover:text-ink',
    danger: 'bg-danger/12 text-danger border-danger/30 hover:bg-danger/20',
  };
  const sizes = {
    sm: 'min-h-10 px-3 text-xs',
    md: 'min-h-11 px-4 text-sm',
  };
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border font-semibold transition-all duration-150 active:scale-[0.97] disabled:opacity-50 ${sizes[size]} ${styles[variant]} ${className}`}
    />
  );
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  label,
  compact = false,
}: {
  items: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  compact?: boolean;
}) {
  const id = useId();
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-line bg-subtle p-1"
    >
      {items.map((item, idx) => {
        const active = item === value;
        return (
          <button
            key={item}
            id={`${id}-${idx}`}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item)}
            onKeyDown={(e) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
              e.preventDefault();
              const next =
                e.key === 'Home'
                  ? 0
                  : e.key === 'End'
                  ? items.length - 1
                  : (idx + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
              onChange(items[next]);
              document.getElementById(`${id}-${next}`)?.focus();
            }}
            className={`relative whitespace-nowrap shrink-0 rounded-lg font-semibold transition-colors duration-150 ${
              compact ? 'min-h-9 px-3 text-xs' : 'min-h-10 px-3.5 text-sm'
            } ${
              active
                ? 'text-ink'
                : 'text-muted hover:text-ink'
            }`}
          >
            {active && (
              <m.span
                layoutId={`xyero-seg-${id}`}
                transition={NAV_SPRING}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-lg bg-panel shadow-sm ring-1 ring-line"
              />
            )}
            <span className="relative z-10">{item}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Liquid Glass Modal & Bottom Sheet backed by native <dialog> with Escape close & focus containment.
 */
export function GlassSheet({
  title,
  subtitle,
  onClose,
  children,
  glassStyle = 'Balanced',
  reducedTransparency = false,
  sheet = false,
  maxWidth = '600px',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  glassStyle?: GlassStyle;
  reducedTransparency?: boolean;
  sheet?: boolean;
  maxWidth?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{ maxWidth, zIndex: 'var(--z-modal)' as unknown as number }}
      className={`fixed inset-x-0 m-auto max-h-[calc(100dvh-28px)] w-[calc(100%-24px)] overflow-y-auto rounded-[24px] p-0 text-ink backdrop:bg-black/60 backdrop:backdrop-blur-xs ${glassClassName(
        glassStyle === 'Clear' ? 'Balanced' : glassStyle,
        reducedTransparency,
        false
      )} ${sheet ? 'bottom-3 mt-auto sm:bottom-6' : 'inset-y-0'}`}
    >
      <div className="animate-sheet p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:p-6">
        {sheet && <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-xl font-bold tracking-tight text-ink">
              {title}
            </h2>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function ToastNotice({
  message,
  glassStyle,
  reducedTransparency,
  actionLabel,
  onAction,
}: {
  message: string;
  glassStyle: GlassStyle;
  reducedTransparency: boolean;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      style={{ zIndex: 'var(--z-toast)' as unknown as number }}
      className="pointer-events-none fixed inset-x-4 bottom-[calc(94px+env(safe-area-inset-bottom))] flex justify-center sm:bottom-24"
    >
      <AnimatePresence>
        {message && (
          <m.div
            key={message}
            initial={{ opacity: 0, y: 12, scale: 0.96, filter: 'blur(3px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 6, scale: 0.97, filter: 'blur(0px)' }}
            transition={{ duration: 0.22, ease: SMOOTH_EASE }}
            className={`pointer-events-auto inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-medium text-ink ${glassClassName(
              glassStyle,
              reducedTransparency,
              false
            )}`}
          >
            <span className="inline-block size-2 rounded-full bg-mint shrink-0" aria-hidden="true" />
            <span>{message}</span>
            {actionLabel && onAction && (
              <button
                type="button"
                onClick={onAction}
                className="ml-1 rounded-full bg-action/18 px-2.5 py-0.5 text-xs font-bold text-brand hover:bg-action/28"
              >
                {actionLabel}
              </button>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-xl ${className}`} />;
}

export class ViewErrorBoundary extends Component<
  { children: ReactNode; label?: string },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // Error boundary prevents white-screen crashes on failed lazy chunks
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="surface-card flex flex-col items-center justify-center rounded-2xl p-8 text-center">
          <p className="font-display text-lg font-bold text-ink">
            Couldn&apos;t load {this.props.label ?? 'this view'}
          </p>
          <p className="mt-1.5 text-sm text-muted">
            A network hiccup or update interrupted rendering. Try reloading this panel.
          </p>
          <ActionButton
            variant="primary"
            size="sm"
            className="mt-4"
            onClick={() => window.location.reload()}
          >
            Reload page
          </ActionButton>
        </div>
      );
    }
    return this.props.children;
  }
}

/* Global :focus-visible ring preserved — zero focus:outline-none */
export const inputCls =
  'min-h-11 w-full min-w-0 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted transition-colors focus:border-action';
