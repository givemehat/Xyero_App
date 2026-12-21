import { m } from 'motion/react';
import { Compass, Home, Inbox, Sparkles, User } from 'lucide-react';
import type { Destination, GlassStyle } from '../types';
import { glassClassName, useSpecularPointer } from './LiquidUI';

export const DOCK_DESTINATIONS: Array<{ id: Destination; label: string; icon: typeof Home }> = [
  { id: 'Home', label: 'Home', icon: Home },
  { id: 'Explore', label: 'Explore', icon: Compass },
  { id: 'Mind Match', label: 'Match', icon: Sparkles },
  { id: 'Inbox', label: 'Inbox', icon: Inbox },
  { id: 'Profile', label: 'Profile', icon: User },
];

const NAV_SPRING = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.9 };

/**
 * Refined WCAG 2.2 AA 5-destination floating Liquid Glass Bottom Dock:
 * - Semantic <nav aria-label="Primary navigation"> with <ul>/<li> & aria-current="page"
 * - Locked 5-slot thumb-zone IA (Match centered)
 * - Exact concentric radii: 28px outer capsule, 6px padding -> 22px inner active pill
 * - 62px height, >=48x48px targets, always-visible 11px labels (non-color active redundancy)
 * - Motion layoutId sliding pill under LazyMotion strict (m.*)
 * - Hover/focus prefetch hook & keyboard-focus reveal (SC 2.4.11)
 */
export function LiquidDock({
  active,
  onSelect,
  onPrefetch,
  onFocusWithinChange,
  glassStyle,
  reducedTransparency,
  compactDock,
  minimized,
  unreadInboxCount,
  hidden,
}: {
  active: Destination;
  onSelect: (dest: Destination) => void;
  onPrefetch?: (dest: Destination) => void;
  onFocusWithinChange?: (focused: boolean) => void;
  glassStyle: GlassStyle;
  reducedTransparency: boolean;
  compactDock: boolean;
  minimized: boolean;
  unreadInboxCount: number;
  hidden?: boolean;
}) {
  const specular = useSpecularPointer();
  const isCompact = compactDock && minimized;

  if (hidden) return null;

  return (
    <div
      style={{ zIndex: 'var(--z-dock)' as unknown as number }}
      className={`pointer-events-none fixed inset-x-4 bottom-[max(12px,env(safe-area-inset-bottom))] flex justify-center transition-transform duration-200 lg:hidden ${
        minimized ? 'translate-y-1.5 scale-[0.97]' : 'translate-y-0 scale-100'
      }`}
    >
      <nav
        aria-label="Primary navigation"
        onPointerMove={specular.onPointerMove}
        onFocusCapture={() => onFocusWithinChange?.(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            onFocusWithinChange?.(false);
          }
        }}
        className={`specular-sheen pointer-events-auto w-full max-w-[420px] rounded-[28px] p-1.5 ${glassClassName(
          glassStyle,
          reducedTransparency,
          true
        )} ${isCompact ? 'min-h-[54px]' : 'min-h-[62px]'}`}
      >
        <ul className="grid grid-cols-5 items-center gap-0.5">
          {DOCK_DESTINATIONS.map(({ id, label, icon: Icon }) => {
            const isCurrent = active === id;
            const isInbox = id === 'Inbox';
            const accessibleLabel =
              isInbox && unreadInboxCount > 0
                ? `${label}, ${unreadInboxCount} unread ${unreadInboxCount === 1 ? 'request' : 'requests'}`
                : label;

            return (
              <li key={id} className="min-w-0">
                <button
                  type="button"
                  aria-current={isCurrent ? 'page' : undefined}
                  aria-label={accessibleLabel}
                  onPointerEnter={() => onPrefetch?.(id)}
                  onFocus={() => onPrefetch?.(id)}
                  onClick={() => onSelect(id)}
                  className={`relative flex w-full min-h-[48px] min-w-[48px] flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1.5 transition-colors duration-150 active:scale-[0.96] ${
                    isCurrent
                      ? 'text-[var(--xyero-glass-active-ink)] font-semibold'
                      : 'text-ink/85 hover:text-ink font-medium'
                  }`}
                >
                  {isCurrent && (
                    <m.span
                      layoutId="xyero-dock-pill"
                      transition={NAV_SPRING}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[22px]"
                      style={{
                        backgroundColor: 'var(--xyero-glass-active-fill)',
                        boxShadow: 'var(--xyero-glass-active-rim)',
                      }}
                    />
                  )}

                  <span className="relative z-10 inline-flex items-center justify-center">
                    <Icon
                      className="size-[20px]"
                      strokeWidth={isCurrent ? 2.4 : 1.75}
                      fill={isCurrent && id !== 'Inbox' && id !== 'Explore' ? 'currentColor' : 'none'}
                      fillOpacity={isCurrent ? 0.22 : 0}
                    />
                    {isInbox && unreadInboxCount > 0 && (
                      <span
                        aria-hidden="true"
                        className={`absolute -right-2 -top-1.5 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-danger px-1 font-mono text-[9.5px] font-bold leading-none text-white tabular-nums ${
                          isCurrent ? 'ring-[1.5px] ring-[var(--xyero-glass-active-fill)]' : 'ring-[1.5px] ring-panel'
                        }`}
                      >
                        {unreadInboxCount > 99 ? '99+' : unreadInboxCount}
                      </span>
                    )}
                  </span>

                  {!isCompact && (
                    <span
                      className={`relative z-10 text-fluid-dock whitespace-nowrap leading-none ${
                        isCurrent ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {label}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
