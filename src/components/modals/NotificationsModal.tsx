import type { Notice, UserPreferences } from '../../types';
import { ActionButton, GlassSheet } from '../LiquidUI';

export function NotificationsModal({
  notices,
  prefs,
  onClose,
  onReadAll,
  onOpenNotice,
}: {
  notices: Notice[];
  prefs: UserPreferences;
  onClose: () => void;
  onReadAll: () => void;
  onOpenNotice: (n: Notice) => void;
}) {
  return (
    <GlassSheet
      title="Notifications"
      subtitle="High-signal updates across your squads and requests."
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      sheet
      maxWidth="500px"
    >
      <div className="space-y-3">
        <div className="flex justify-end">
          <ActionButton variant="ghost" size="sm" onClick={onReadAll}>
            Mark all read
          </ActionButton>
        </div>
        {notices.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => onOpenNotice(n)}
            className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors hover:bg-raised ${
              n.unread ? 'border-action/35 bg-action/10' : 'border-line bg-canvas/50'
            }`}
          >
            <span className={`mt-1 size-2 shrink-0 rounded-full ${n.unread ? 'bg-brand' : 'bg-line-strong'}`} />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-ink">{n.title}</p>
              <p className="mt-0.5 text-xs text-muted">{n.text}</p>
            </div>
          </button>
        ))}
      </div>
    </GlassSheet>
  );
}

export default NotificationsModal;
