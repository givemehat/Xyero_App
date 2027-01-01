import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  Archive,
  ArrowLeft,
  Bell,
  Check,
  Compass,
  Inbox as InboxIcon,
  MessageSquare,
  MoreVertical,
  Paperclip,
  Search,
  Send,
  ShieldBan,
  ShieldCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useVisualViewportInset } from '../hooks/useVisualViewportInset';
import { formatRelativeDate } from '../lib/engine';
import type {
  ApplicationStatus,
  CollabInvite,
  Notice,
  Person,
  ProjectApplication,
  Thread,
} from '../types';
import { ActivityFeedList } from './ActivityFeedList';
import { ActionButton, OverlapAvatar, Skeleton } from './LiquidUI';
import { EmptyStateMark, LiveStatusDot, NAV_SPRING, TACTILE_SPRING } from './MotionPrimitives';
import { KineticHeading } from './InteractivePrimitives';

export type InboxTab = 'Requests' | 'Team Chats' | 'Activity' | 'Archive';

function neutralizeLinks(text: string): string {
  return text.replace(/https?:\/\/\S+/gi, '[link removed until accepted]');
}

export function InboxSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading Inbox">
      <Skeleton className="h-10 w-56" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-44 rounded-[20px]" />
        <Skeleton className="h-44 rounded-[20px]" />
      </div>
    </div>
  );
}

export function InboxView({
  threads,
  invites,
  applications,
  notices,
  initialTab = 'Requests',
  initialThreadId,
  onRespondInvite,
  onUpdateApplication,
  onSendMessage,
  onAcceptThread,
  onDeclineThread,
  onBlockThread,
  onUnblockThread,
  onOpenPerson,
  onOpenProjectByPid,
  onOpenHub,
  onOpenNotice,
  onReadAllNotices,
  onClearReadNotices,
}: {
  threads: Thread[];
  invites: CollabInvite[];
  applications: ProjectApplication[];
  notices: Notice[];
  initialTab?: InboxTab;
  initialThreadId?: string | null;
  onRespondInvite: (id: string, accepted: boolean) => void;
  onUpdateApplication: (id: string, status: ApplicationStatus) => void;
  onSendMessage: (personId: string, text: string, attachment?: string) => void;
  onAcceptThread: (personId: string) => void;
  onDeclineThread: (personId: string) => void;
  onBlockThread: (personId: string) => void;
  onUnblockThread: (personId: string) => void;
  onOpenPerson: (person: Person) => void;
  onOpenProjectByPid: (pid: string) => void;
  onOpenHub?: (hubId: string) => void;
  onOpenNotice: (n: Notice) => void;
  onReadAllNotices: () => void;
  onClearReadNotices?: () => void;
}) {
  const [tab, setTab] = useState<InboxTab>(initialTab);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(
    initialThreadId ?? threads.find((t) => t.status === 'connected')?.person.id ?? null
  );
  const [threadQuery, setThreadQuery] = useState('');
  const [mobileChatOpen, setMobileChatOpen] = useState(Boolean(initialThreadId && initialTab === 'Team Chats'));
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialThreadId) {
      setSelectedPersonId(initialThreadId);
      setTab('Team Chats');
      if (isMobile) setMobileChatOpen(true);
    }
  }, [initialThreadId, isMobile]);

  useVisualViewportInset(tab === 'Team Chats');

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Lock background page scroll while mobile full-screen chat covers the viewport
  useEffect(() => {
    if (!mobileChatOpen || tab !== 'Team Chats' || !isMobile) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileChatOpen, tab, isMobile]);

  const pendingInvites = invites.filter((i) => i.status === 'Pending');
  const archivedInvites = invites.filter((i) => i.status !== 'Pending');
  const activeApps = applications.filter(
    (a) => a.status === 'New Applications' || a.status === 'Shortlisted'
  );
  const archivedApps = applications.filter(
    (a) => a.status === 'Accepted' || a.status === 'Declined'
  );
  const unreadChatCount = threads.filter((t) => t.status !== 'blocked' && t.unread).length;
  const unreadNoticeCount = notices.filter((n) => n.unread).length;
  const requestBadge = pendingInvites.length + activeApps.filter((a) => a.direction === 'incoming').length;

  const tq = threadQuery.trim().toLowerCase();
  const visibleThreads = threads.filter((t) => {
    const statusOk = tab === 'Archive' ? t.status === 'blocked' : t.status !== 'blocked';
    if (!statusOk) return false;
    if (!tq || tab === 'Archive') return true;
    return (
      t.person.name.toLowerCase().includes(tq) ||
      (t.projectTitle ?? '').toLowerCase().includes(tq) ||
      t.messages.some((msg) => msg.text.toLowerCase().includes(tq))
    );
  });

  const activeThread =
    threads.find((t) => t.person.id === selectedPersonId) ?? visibleThreads[0] ?? null;

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [activeThread?.messages.length, activeThread?.person.id, mobileChatOpen]);

  const handleSend = () => {
    if (!activeThread || activeThread.status !== 'connected') return;
    if (!draft.trim() && !attachment) return;
    onSendMessage(activeThread.person.id, draft.trim(), attachment || undefined);
    setDraft('');
    setAttachment('');
  };

  const activeChatContent = activeThread ? (
    <>
      {/* Single-Row Chat Header */}
      <div className="relative flex shrink-0 flex-nowrap items-center justify-between gap-2 border-b border-line bg-panel px-2.5 py-2.5 pt-[max(10px,env(safe-area-inset-top))] md:px-4 md:py-3 md:pt-3">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            aria-label="Back to threads"
            onClick={() => {
              setHeaderMenuOpen(false);
              setMobileChatOpen(false);
            }}
            className="grid size-10 shrink-0 place-items-center rounded-xl text-ink transition-colors hover:bg-subtle md:hidden"
          >
            <ArrowLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeThread.isHub && activeThread.hubId && onOpenHub) {
                onOpenHub(activeThread.hubId);
              } else {
                onOpenPerson(activeThread.person);
              }
            }}
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1 py-0.5 text-left transition-colors hover:bg-subtle/60"
          >
            {activeThread.isHub ? (
              <span className="grid size-[38px] shrink-0 place-items-center rounded-full border border-warning/40 bg-warning/15 text-warning">
                <Compass className="size-4" />
              </span>
            ) : (
              <OverlapAvatar
                src={activeThread.person.photo}
                name={activeThread.person.name}
                size={38}
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-display text-sm font-bold leading-tight text-ink">
                  {activeThread.person.name}
                </p>
                {activeThread.isHub && (
                  <span className="shrink-0 font-mono text-[10px] font-semibold uppercase text-warning">
                    Hub
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate font-mono text-[11px] leading-tight text-brand tabular-nums">
                {activeThread.isHub
                  ? 'Community channel · Tap to open hub page'
                  : activeThread.projectPid
                  ? `${activeThread.projectPid} · ${activeThread.projectTitle}`
                  : activeThread.person.role}
              </p>
            </div>
          </button>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            aria-label="Chat options"
            aria-expanded={headerMenuOpen}
            onClick={() => setHeaderMenuOpen((v) => !v)}
            className="grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <MoreVertical className="size-5" />
          </button>

          <AnimatePresence>
            {headerMenuOpen && (
              <m.div
                role="menu"
                initial={{ opacity: 0, scale: 0.94, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -4 }}
                transition={TACTILE_SPRING}
                style={{ transformOrigin: 'top right' }}
                className="absolute right-0 top-11 z-50 w-44 rounded-2xl border border-line-strong bg-subtle p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    if (activeThread.isHub && activeThread.hubId && onOpenHub) {
                      onOpenHub(activeThread.hubId);
                    } else {
                      onOpenPerson(activeThread.person);
                    }
                  }}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-ink hover:bg-raised"
                >
                  {activeThread.isHub ? (
                    <>
                      <Compass className="size-4 text-warning" /> Open Hub
                    </>
                  ) : (
                    <>
                      <UserRound className="size-4 text-muted" /> View profile
                    </>
                  )}
                </button>
                {!activeThread.isHub && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      setMobileChatOpen(false);
                      onBlockThread(activeThread.person.id);
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-danger hover:bg-danger/12"
                  >
                    <ShieldBan className="size-4" /> Block user
                  </button>
                )}
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {activeThread.status === 'incoming' ? (
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <p className="font-display text-lg font-bold text-ink">
            Message request from {activeThread.person.name}
          </p>
          <p className="mt-1.5 max-w-md text-sm text-muted">
            Links and media attachments are stripped until you manually accept. You can accept to unlock the thread, decline silently, or block.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <ActionButton
              variant="primary"
              onClick={() => onAcceptThread(activeThread.person.id)}
            >
              Accept &amp; chat
            </ActionButton>
            <ActionButton
              variant="secondary"
              onClick={() => onDeclineThread(activeThread.person.id)}
            >
              Decline
            </ActionButton>
          </div>
        </div>
      ) : (
        <>
          <div
            ref={logRef}
            role="log"
            aria-label="Conversation messages"
            aria-live="polite"
            className="no-scrollbar flex-1 space-y-3 overflow-y-auto overscroll-contain bg-canvas px-3.5 py-4 md:max-h-[420px] md:min-h-[340px] md:px-4"
          >
            {activeThread.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.mine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] px-3.5 py-2.5 text-sm leading-relaxed break-words ${
                    msg.mine
                      ? 'rounded-2xl rounded-br-md bg-action text-on-action'
                      : 'rounded-2xl rounded-bl-md border border-line bg-panel text-ink'
                  }`}
                >
                  {msg.text && <p>{msg.text}</p>}
                  {msg.attachment && (
                    <p className="mt-1 flex items-center gap-1.5 text-xs opacity-90">
                      <Paperclip className="size-3.5" /> {msg.attachment}
                    </p>
                  )}
                </div>
                <span className="mt-1 px-1 text-[10.5px] text-muted tabular-nums">
                  {formatRelativeDate(msg.stamp)}
                </span>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            style={{ transform: 'translateY(calc(-1 * var(--kb-inset, 0px)))' }}
            className="shrink-0 border-t border-line bg-panel px-3 py-2.5 pb-[max(10px,env(safe-area-inset-bottom))] transition-transform duration-100 md:p-3"
          >
            {attachment && (
              <div className="mb-2 flex items-center justify-between rounded-xl bg-subtle px-3 py-1.5 text-xs text-muted">
                <span className="truncate">{attachment}</span>
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() => setAttachment('')}
                  className="ml-2 text-ink"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  setAttachment(e.target.files?.[0]?.name ?? '');
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                aria-label="Attach file"
                onClick={() => fileRef.current?.click()}
                className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-subtle text-muted transition-colors hover:text-ink"
              >
                <Paperclip className="size-4" />
              </button>
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={activeThread.isHub ? 'Post an intro or update to the hub…' : 'Message…'}
                className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted transition-colors focus:border-action focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim() && !attachment}
                aria-label="Send message"
                className="grid size-11 shrink-0 place-items-center rounded-full bg-action text-on-action transition-all active:scale-95 disabled:opacity-45"
              >
                <Send className="size-4" />
              </button>
            </div>
          </form>
        </>
      )}
    </>
  ) : (
    <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted">
      Select a squad or hub conversation to start collaborating.
    </div>
  );

  const navTabs: Array<{ id: InboxTab; label: string; icon: typeof InboxIcon; badge?: number }> = [
    { id: 'Requests', label: 'Requests', icon: InboxIcon, badge: requestBadge },
    { id: 'Team Chats', label: 'Chats', icon: MessageSquare, badge: unreadChatCount },
    { id: 'Activity', label: 'Activity', icon: Bell, badge: unreadNoticeCount },
    { id: 'Archive', label: 'Archive', icon: Archive },
  ];

  return (
    <div className="animate-arrive space-y-5">
      {/* Unified Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <KineticHeading className="font-display text-fluid-h1 font-bold text-ink">
            Inbox &amp; Activity
          </KineticHeading>
          <p className="mt-1 text-sm text-muted">
            Invites, squad &amp; hub chats, and live notifications in one place.
          </p>
        </div>

        {/* Unified 4-Tab Bar with Per-Lane Unread Counts */}
        <div
          role="tablist"
          aria-label="Inbox sections"
          className="grid grid-cols-4 items-stretch gap-0.5 rounded-2xl border border-line bg-canvas/85 p-1 sm:inline-flex sm:items-center"
        >
          {navTabs.map(({ id, label, icon: Icon, badge }) => {
            const active = tab === id;
            const hasBadge = badge !== undefined && badge > 0;
            const badgeText = hasBadge ? (badge > 99 ? '99+' : badge) : null;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setTab(id);
                  setHeaderMenuOpen(false);
                  if (id !== 'Team Chats') setMobileChatOpen(false);
                }}
                className={`relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors sm:min-h-9 sm:flex-row sm:gap-1.5 sm:px-3 sm:py-0 sm:text-xs ${
                  active ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {active && (
                  <m.span
                    layoutId="inbox-unified-tab"
                    transition={NAV_SPRING}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl border border-line-strong/65 bg-subtle shadow-sm"
                  />
                )}
                <span className="relative z-10 inline-flex shrink-0 items-center justify-center">
                  <Icon className="size-4 sm:size-3.5" />
                  {hasBadge && (
                    <span
                      aria-hidden="true"
                      className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold leading-none tabular-nums ring-2 ring-canvas sm:hidden ${
                        active ? 'bg-brand text-white' : 'bg-danger text-white'
                      }`}
                    >
                      {badgeText}
                    </span>
                  )}
                </span>
                <span className="relative z-10 whitespace-nowrap leading-tight">{label}</span>
                {hasBadge && (
                  <span
                    className={`relative z-10 hidden font-mono text-[10px] font-bold tabular-nums sm:inline ${
                      active ? 'text-brand' : 'text-danger'
                    }`}
                  >
                    {badgeText}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Requests Tab */}
      {tab === 'Requests' && (
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 rounded-2xl border border-mint/25 bg-mint/8 px-4 py-2.5 text-xs text-text-secondary">
            <ShieldCheck className="size-4 shrink-0 text-mint" />
            <span>
              Anti-spam shield active: clickable links and attachments are stripped from unsolicited requests until you accept.
            </span>
          </div>

          <section className="space-y-3">
            <h2 className="font-display text-base font-bold text-ink">
              Pending invitations{' '}
              <span className="font-mono text-xs text-muted tabular-nums">
                ({pendingInvites.length})
              </span>
            </h2>
            {pendingInvites.length === 0 ? (
              <div className="surface-card rounded-[20px] p-6 text-center text-sm text-muted">
                <EmptyStateMark variant="inbox" />
                All caught up — no pending invitations.
              </div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {pendingInvites.map((inv) => (
                  <article
                    key={inv.id}
                    className="surface-card flex flex-col justify-between gap-4 rounded-[20px] p-4 sm:p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPerson(inv.person)}
                          className="flex min-w-0 items-center gap-3 text-left"
                        >
                          <OverlapAvatar src={inv.person.photo} name={inv.person.name} size={40} />
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-ink">
                              {inv.person.name}
                            </p>
                            <p className="truncate text-xs text-muted">{inv.role}</p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenProjectByPid(inv.projectPid)}
                          className="shrink-0 font-mono text-xs text-brand hover:underline tabular-nums"
                        >
                          {inv.projectPid}
                        </button>
                      </div>
                      <p className="mt-3 text-sm font-semibold text-ink">{inv.projectTitle}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted">
                        {neutralizeLinks(inv.message)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 border-t border-line pt-3">
                      <ActionButton
                        variant="primary"
                        size="sm"
                        onClick={() => onRespondInvite(inv.id, true)}
                        className="flex-1"
                      >
                        <Check className="size-4" /> Accept
                      </ActionButton>
                      <ActionButton
                        variant="secondary"
                        size="sm"
                        onClick={() => onRespondInvite(inv.id, false)}
                        className="flex-1"
                      >
                        <X className="size-4" /> Decline
                      </ActionButton>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="font-display text-base font-bold text-ink">
              Project applications{' '}
              <span className="font-mono text-xs text-muted tabular-nums">
                ({activeApps.length})
              </span>
            </h2>
            {activeApps.length === 0 ? (
              <div className="surface-card rounded-[20px] p-6 text-center text-sm text-muted">
                No active project applications awaiting review.
              </div>
            ) : (
              <div className="space-y-3">
                {activeApps.map((app) => (
                  <article key={app.id} className="surface-card rounded-[20px] p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => onOpenPerson(app.applicant)}
                        className="flex min-w-0 items-center gap-3 text-left"
                      >
                        <OverlapAvatar
                          src={app.applicant.photo}
                          name={app.applicant.name}
                          size={40}
                          showRing
                          overlapScore={app.applicant.overlapScore}
                        />
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-ink">
                            {app.applicant.name}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {app.direction === 'outgoing' ? 'Applied for' : 'Applying for'}{' '}
                            {app.role}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{app.projectPid}</span>
                          </p>
                        </div>
                      </button>
                      <span className="text-xs font-semibold text-brand">
                        {app.status === 'New Applications' ? 'Pending review' : app.status}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-muted">{neutralizeLinks(app.message)}</p>
                    {app.direction === 'incoming' && (
                      <div className="mt-3.5 flex flex-wrap gap-2 border-t border-line pt-3">
                        <ActionButton
                          variant="primary"
                          size="sm"
                          onClick={() => onUpdateApplication(app.id, 'Accepted')}
                        >
                          Accept into squad
                        </ActionButton>
                        {app.status !== 'Shortlisted' && (
                          <ActionButton
                            variant="secondary"
                            size="sm"
                            onClick={() => onUpdateApplication(app.id, 'Shortlisted')}
                          >
                            Shortlist
                          </ActionButton>
                        )}
                        <ActionButton
                          variant="ghost"
                          size="sm"
                          onClick={() => onUpdateApplication(app.id, 'Declined')}
                          className="text-danger"
                        >
                          Decline
                        </ActionButton>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Team & Hub Chats Tab */}
      {tab === 'Team Chats' && (
        <div className="grid gap-4 md:min-h-[540px] md:grid-cols-[305px_minmax(0,1fr)]">
          {/* Conversation List */}
          <div
            className={`surface-card flex flex-col overflow-hidden rounded-[20px] ${
              mobileChatOpen ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="space-y-2.5 border-b border-line p-3">
              <div className="flex items-center justify-between px-1 text-xs font-semibold text-muted">
                <span>Squad &amp; Hub channels</span>
                <span className="font-mono text-[11px] tabular-nums">{visibleThreads.length}</span>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={threadQuery}
                  onChange={(e) => setThreadQuery(e.target.value)}
                  placeholder="Filter chats…"
                  className="h-9 w-full rounded-xl border border-line bg-canvas/75 pl-8 pr-3 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none"
                />
              </div>
            </div>
            <div className="flex-1 divide-y divide-line overflow-y-auto">
              {visibleThreads.length === 0 ? (
                <p className="p-5 text-sm text-muted">No matching chats yet.</p>
              ) : (
                visibleThreads.map((t) => {
                  const isActive = activeThread?.person.id === t.person.id;
                  const last = t.messages[t.messages.length - 1];
                  return (
                    <button
                      key={t.person.id}
                      type="button"
                      onClick={() => {
                        setSelectedPersonId(t.person.id);
                        setHeaderMenuOpen(false);
                        setMobileChatOpen(true);
                      }}
                      className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-subtle ${
                        isActive ? 'md:bg-action/10' : ''
                      }`}
                    >
                      {t.isHub ? (
                        <span className="grid size-[42px] shrink-0 place-items-center rounded-full border border-warning/40 bg-warning/15 text-warning">
                          <Compass className="size-4" />
                        </span>
                      ) : (
                        <OverlapAvatar src={t.person.photo} name={t.person.name} size={42} />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="truncate font-display text-sm font-bold text-ink">
                              {t.person.name}
                            </span>
                            {t.isHub && (
                              <span className="shrink-0 font-mono text-[9.5px] font-semibold uppercase text-warning">
                                Hub
                              </span>
                            )}
                          </span>
                          {t.unread && (
                            <LiveStatusDot
                              colorClass="bg-brand"
                              pulse={t.status === 'incoming'}
                              label="Unread"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {t.status === 'incoming'
                            ? 'Message request · Consent required'
                            : last?.text ?? 'Start a conversation'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Chat Pane — Portaled directly to document.body on mobile to escape transform ancestors */}
          {isMobile && mobileChatOpen && typeof document !== 'undefined'
            ? createPortal(
                <div
                  role="region"
                  aria-label={activeThread ? `Chat with ${activeThread.person.name}` : 'Active chat'}
                  style={{ zIndex: 45 }}
                  className="fixed inset-0 flex h-dvh flex-col bg-canvas text-ink"
                >
                  {activeChatContent}
                </div>,
                document.body
              )
            : (
              <div className="hidden md:flex md:flex-col md:surface-card md:rounded-[20px] md:overflow-hidden">
                {activeChatContent}
              </div>
            )}
        </div>
      )}

      {/* Activity / Notifications Tab */}
      {tab === 'Activity' && (
        <section className="surface-card rounded-[22px] p-4 sm:p-5">
          <ActivityFeedList
            notices={notices}
            onOpenNotice={onOpenNotice}
            onReadAll={onReadAllNotices}
            onClearRead={onClearReadNotices}
          />
        </section>
      )}

      {/* Archive & Blocked Tab */}
      {tab === 'Archive' && (
        <div className="space-y-4">
          {visibleThreads.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-ink">Blocked users</h2>
              {visibleThreads.map((t) => (
                <div
                  key={t.person.id}
                  className="surface-card flex items-center justify-between gap-3 rounded-[20px] p-4"
                >
                  <div className="flex items-center gap-3">
                    <OverlapAvatar src={t.person.photo} name={t.person.name} size={38} />
                    <div>
                      <p className="text-sm font-bold text-ink">{t.person.name}</p>
                      <p className="text-xs text-muted">Blocked · Messages disabled</p>
                    </div>
                  </div>
                  <ActionButton size="sm" onClick={() => onUnblockThread(t.person.id)}>
                    Unblock
                  </ActionButton>
                </div>
              ))}
            </section>
          )}

          <section className="space-y-2.5">
            <h2 className="font-display text-base font-bold text-ink">Past decisions</h2>
            {archivedInvites.length === 0 && archivedApps.length === 0 ? (
              <div className="surface-card rounded-[20px] p-6 text-center text-sm text-muted">
                <EmptyStateMark variant="inbox" />
                Accepted and declined invitations will be archived here.
              </div>
            ) : (
              <div className="space-y-2.5">
                {archivedInvites.map((inv) => (
                  <div
                    key={inv.id}
                    className="surface-card flex flex-wrap items-center justify-between gap-2 rounded-[20px] p-4 text-sm"
                  >
                    <span className="font-medium text-ink">
                      {inv.person.name} · {inv.projectTitle}
                    </span>
                    <span
                      className={
                        inv.status === 'Accepted' ? 'font-semibold text-mint' : 'text-muted'
                      }
                    >
                      {inv.status}
                    </span>
                  </div>
                ))}
                {archivedApps.map((app) => (
                  <div
                    key={app.id}
                    className="surface-card flex flex-wrap items-center justify-between gap-2 rounded-[20px] p-4 text-sm"
                  >
                    <span className="font-medium text-ink">
                      {app.applicant.name} · {app.role} ({app.projectPid})
                    </span>
                    <span
                      className={
                        app.status === 'Accepted' ? 'font-semibold text-mint' : 'text-muted'
                      }
                    >
                      {app.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default InboxView;
