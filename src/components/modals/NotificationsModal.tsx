import { ArrowRight } from 'lucide-react';
import type { Notice, UserPreferences } from '../../types';
import { ActivityFeedList } from '../ActivityFeedList';
import { ActionButton, GlassSheet } from '../LiquidUI';

export function NotificationsModal({
  notices,
  prefs,
  onClose,
  onReadAll,
  onClearRead,
  onOpenNotice,
  onOpenInbox,
}: {
  notices: Notice[];
  prefs: UserPreferences;
  onClose: () => void;
  onReadAll: () => void;
  onClearRead?: () => void;
  onOpenNotice: (n: Notice) => void;
  onOpenInbox?: () => void;
}) {
  const unread = notices.filter((n) => n.unread).length;

  return (
    <GlassSheet
      title="Activity & Alerts"
      subtitle={
        unread > 0
          ? `${unread} unread ${unread === 1 ? 'update' : 'updates'} across your hubs, projects, and requests.`
          : 'High-signal updates across your hubs, projects, and requests.'
      }
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      sheet
      maxWidth="540px"
    >
      <div className="space-y-4">
        <ActivityFeedList
          notices={notices}
          onOpenNotice={onOpenNotice}
          onReadAll={onReadAll}
          onClearRead={onClearRead}
          compact
        />

        {onOpenInbox && (
          <div className="flex items-center justify-between gap-2 border-t border-line pt-3.5">
            <span className="text-xs text-muted">
              Looking for chats or invites?
            </span>
            <ActionButton
              size="sm"
              variant="secondary"
              onClick={() => {
                onClose();
                onOpenInbox();
              }}
            >
              Open Inbox <ArrowRight className="size-3.5" />
            </ActionButton>
          </div>
        )}
      </div>
    </GlassSheet>
  );
}

export default NotificationsModal;
