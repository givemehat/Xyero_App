import { useMemo, useState } from 'react';
import { Bell, CheckCheck, SlidersHorizontal } from 'lucide-react';
import type { Notice, NotificationPrefs } from '../../types';
import { ActionButton } from '../LiquidUI';

interface NotificationsScreenProps {
  notices: Notice[];
  prefs: NotificationPrefs;
  onReadAll: () => void;
  onOpenNotice: (notice: Notice) => void;
  onUpdatePrefs: (next: NotificationPrefs) => void;
}

type CategoryFilter = 'All' | Notice['category'];
const CATEGORIES: CategoryFilter[] = ['All', 'Connections', 'Applications', 'Projects', 'Wellbeing'];

export default function NotificationsScreen({
  notices,
  prefs,
  onReadAll,
  onOpenNotice,
  onUpdatePrefs,
}: NotificationsScreenProps) {
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const filtered = useMemo(() => {
    return notices
      .filter((n) => (category === 'All' ? true : n.category === category))
      .filter((n) => (unreadOnly ? n.unread : true))
      .sort((a, b) => b.stamp - a.stamp);
  }, [notices, category, unreadOnly]);

  const unreadCount = notices.filter((n) => n.unread).length;

  return (
    <div className="mx-auto max-w-[920px] space-y-6 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
            Activity &amp; Alerts
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Notifications
          </h1>
        </div>
        <ActionButton
          variant="secondary"
          size="sm"
          disabled={unreadCount === 0}
          onClick={onReadAll}
        >
          <CheckCheck className="size-4" /> Mark all read ({unreadCount})
        </ActionButton>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_272px]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div className="flex gap-1 overflow-x-auto pb-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`min-h-8 shrink-0 rounded-lg px-3 text-xs font-medium transition-colors ${
                    category === c
                      ? 'bg-action/15 text-brand'
                      : 'text-muted hover:bg-subtle hover:text-ink'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="accent-[var(--color-action)]"
              />
              Unread only
            </label>
          </div>

          <div className="divide-y divide-line rounded-2xl border border-line bg-panel">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-10 text-center text-muted">
                <Bell className="size-6 opacity-50" />
                <p className="text-sm">You&apos;re all caught up.</p>
              </div>
            ) : (
              filtered.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onOpenNotice(n)}
                  className={`flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-subtle/60 ${
                    n.unread ? 'bg-action/5' : ''
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${
                      n.unread ? 'bg-brand' : 'bg-transparent'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-display text-sm font-bold text-ink">{n.title}</p>
                      <span className="shrink-0 font-mono text-[10px] text-muted">{n.category}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{n.text}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Preferences Sidebar */}
        <aside className="h-fit space-y-4 rounded-2xl border border-line bg-panel p-5">
          <div className="flex items-center gap-2 text-ink">
            <SlidersHorizontal className="size-4 text-brand" />
            <h2 className="font-display text-sm font-bold">Preferences</h2>
          </div>

          <div className="space-y-3 text-xs">
            {(
              [
                ['connections', 'Connections & invites'],
                ['applications', 'Project applications'],
                ['projects', 'Project updates & comments'],
                ['wellbeing', 'Wellbeing reminders'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between gap-3 text-ink">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={(e) => onUpdatePrefs({ ...prefs, [key]: e.target.checked })}
                  className="size-4 accent-[var(--color-action)]"
                />
              </label>
            ))}
          </div>

          <label className="block space-y-1.5 border-t border-line pt-4 text-xs font-medium text-muted">
            <span>Email digest cadence</span>
            <select
              value={prefs.emailDigest}
              onChange={(e) =>
                onUpdatePrefs({
                  ...prefs,
                  emailDigest: e.target.value as NotificationPrefs['emailDigest'],
                })
              }
              className="h-9 w-full rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink"
            >
              <option value="instant">Instant</option>
              <option value="daily">Daily summary</option>
              <option value="weekly">Weekly roundup</option>
              <option value="off">Off</option>
            </select>
          </label>
        </aside>
      </div>
    </div>
  );
}
