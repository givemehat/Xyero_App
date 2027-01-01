import { useMemo, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  BellOff,
  CheckCheck,
  Compass,
  HeartPulse,
  Rocket,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { formatRelativeDate } from '../lib/engine';
import type { Notice } from '../types';
import { SMOOTH_EASE } from './MotionPrimitives';

type FilterKey = 'All' | 'Unread' | 'Collabs' | 'Hubs' | 'Projects';

const CATEGORY_META: Record<
  Notice['category'],
  { icon: typeof Users; color: string; bg: string; label: string }
> = {
  Connections: {
    icon: UserPlus,
    color: 'text-brand',
    bg: 'bg-action/14 border-action/30',
    label: 'Connection',
  },
  Applications: {
    icon: Users,
    color: 'text-mint',
    bg: 'bg-mint/14 border-mint/30',
    label: 'Application',
  },
  Projects: {
    icon: Rocket,
    color: 'text-accent-cyan',
    bg: 'bg-accent-cyan/14 border-accent-cyan/30',
    label: 'Project',
  },
  Hubs: {
    icon: Compass,
    color: 'text-warning',
    bg: 'bg-warning/14 border-warning/30',
    label: 'Hub',
  },
  Wellbeing: {
    icon: HeartPulse,
    color: 'text-mint',
    bg: 'bg-mint/14 border-mint/30',
    label: 'Wellbeing',
  },
};

function isToday(stamp: number): boolean {
  const d = new Date(stamp);
  const now = new Date();
  return (
    d.getUTCFullYear() === now.getUTCFullYear() &&
    d.getUTCMonth() === now.getUTCMonth() &&
    d.getUTCDate() === now.getUTCDate()
  );
}

export function ActivityFeedList({
  notices,
  onOpenNotice,
  onReadAll,
  onClearRead,
  compact = false,
}: {
  notices: Notice[];
  onOpenNotice: (n: Notice) => void;
  onReadAll: () => void;
  onClearRead?: () => void;
  compact?: boolean;
}) {
  const [filter, setFilter] = useState<FilterKey>('All');
  const unreadCount = notices.filter((n) => n.unread).length;
  const readCount = notices.length - unreadCount;

  const filtered = useMemo(() => {
    const sorted = [...notices].sort((a, b) => b.stamp - a.stamp);
    return sorted.filter((n) => {
      if (filter === 'Unread') return n.unread;
      if (filter === 'Collabs') return n.category === 'Connections' || n.category === 'Applications';
      if (filter === 'Hubs') return n.category === 'Hubs';
      if (filter === 'Projects') return n.category === 'Projects';
      return true;
    });
  }, [notices, filter]);

  const todayItems = filtered.filter((n) => isToday(n.stamp));
  const earlierItems = filtered.filter((n) => !isToday(n.stamp));

  const renderGroup = (label: string, items: Notice[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="px-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
          {label}
        </p>
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-canvas/55">
          <AnimatePresence initial={false}>
            {items.map((n) => {
              const meta = CATEGORY_META[n.category];
              const Icon = meta.icon;
              return (
                <m.button
                  key={n.id}
                  layout
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                  onClick={() => onOpenNotice(n)}
                  className={`group flex w-full items-start gap-3 ${
                    compact ? 'px-3.5 py-3' : 'px-4 py-3.5'
                  } text-left transition-colors hover:bg-subtle/75 ${
                    n.unread ? 'bg-action/[0.06]' : ''
                  }`}
                >
                  <span
                    className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border ${meta.bg} ${meta.color}`}
                  >
                    <Icon className="size-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`font-display text-sm leading-snug ${
                          n.unread ? 'font-bold text-ink' : 'font-semibold text-ink/90'
                        }`}
                      >
                        {n.title}
                      </p>
                      <span className="shrink-0 font-mono text-[10.5px] text-muted tabular-nums">
                        {formatRelativeDate(n.stamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted">
                      {n.text}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2 text-[10.5px]">
                      <span className={`font-semibold ${meta.color}`}>{meta.label}</span>
                      <span aria-hidden="true" className="text-muted">·</span>
                      <span className="text-muted group-hover:text-brand transition-colors">
                        {n.target === 'hub'
                          ? 'Open hub'
                          : n.target === 'project'
                          ? 'Inspect project'
                          : n.target === 'applications'
                          ? 'Review request'
                          : n.target === 'profile'
                          ? 'View profile'
                          : 'Open chat'}
                      </span>
                    </div>
                  </div>

                  {n.unread && (
                    <span
                      aria-label="Unread"
                      className="mt-2 size-2 shrink-0 rounded-full bg-brand shadow-[0_0_8px_var(--xyero-accent-primary)]"
                    />
                  )}
                </m.button>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3.5">
      {/* Filter Bar + Bulk Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter notifications"
          className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto"
        >
          {(['All', 'Unread', 'Collabs', 'Hubs', 'Projects'] as const).map((f) => {
            const active = filter === f;
            return (
              <button
                key={f}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f)}
                className={`min-h-8 shrink-0 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'border-action/50 bg-action/15 text-brand'
                    : 'border-line bg-canvas/55 text-muted hover:text-ink'
                }`}
              >
                {f}
                {f === 'Unread' && unreadCount > 0 && (
                  <span className="ml-1 font-mono tabular-nums">({unreadCount})</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onReadAll}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-brand transition-colors hover:bg-action/12"
            >
              <CheckCheck className="size-3.5" /> Read all
            </button>
          )}
          {onClearRead && readCount > 0 && (
            <button
              type="button"
              onClick={onClearRead}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <Trash2 className="size-3" /> Clear read
            </button>
          )}
        </div>
      </div>

      {/* Grouped List or Empty State */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-canvas/35 px-4 py-10 text-center">
          <span className="grid size-11 place-items-center rounded-2xl border border-line bg-subtle text-muted">
            <BellOff className="size-5" />
          </span>
          <p className="mt-3 font-display text-sm font-bold text-ink">
            {filter === 'Unread' ? 'All caught up' : 'No activity here yet'}
          </p>
          <p className="mt-1 max-w-xs text-xs text-muted">
            {filter === 'Unread'
              ? 'No unread alerts right now — new invites, hub welcomes, and replies appear here.'
              : 'Join a hub, apply to a build, or connect with teammates to see live updates.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {renderGroup('Today', todayItems)}
          {renderGroup('Earlier', earlierItems)}
        </div>
      )}
    </div>
  );
}
