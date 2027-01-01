import {
  Suspense,
  lazy,
  startTransition,
  useEffect,
  useId,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  CornerDownRight,
  Flag,
  Heart,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  Pencil,
  Pin,
  Plus,
  Send,
  ShieldBan,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import { useVisualViewportInset } from '../hooks/useVisualViewportInset';
import {
  flattenCommentRows,
  resolveRootParentId,
  sanitizeCommentText,
} from '../lib/comments';
import { formatRelativeDate } from '../lib/engine';
import type {
  CommentNode,
  CommentReportReason,
  CommentSort,
  NormalizedCommentsState,
  Person,
  Post,
  UserPreferences,
} from '../types';
import { ActionButton, OverlapAvatar, glassClassName } from './LiquidUI';

const EmojiPickerLazy = lazy(() => import('./modals/EmojiPickerLazy'));

const QUICK_EMOJIS = ['👍', '🔥', '💡', '🚀', '❤️', '🙌'] as const;
const EDIT_WINDOW_MS = 15 * 60_000;
const REPORT_REASONS: CommentReportReason[] = [
  'Spam / Generic AI Slop',
  'Harassment',
  'Impersonation',
  'Misinformation',
  'Other',
];

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = () => setDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return desktop;
}

export function CommentsSheet({
  open,
  post,
  viewer,
  people,
  commentsState,
  followedIds,
  blockedIds,
  prefs,
  onClose,
  onCommitComment,
  onEditComment,
  onDeleteComment,
  onToggleLikeComment,
  onTogglePinComment,
  onToggleReactionComment,
  onReportComment,
  onBlockUser,
}: {
  open: boolean;
  post: Post | null;
  viewer: Person;
  people: Person[];
  commentsState: NormalizedCommentsState;
  followedIds: string[];
  blockedIds: string[];
  prefs: UserPreferences;
  onClose: () => void;
  onCommitComment: (comment: CommentNode) => Promise<void>;
  onEditComment: (id: string, nextText: string) => void;
  onDeleteComment: (id: string, hasReplies: boolean) => void;
  onToggleLikeComment: (id: string) => void;
  onTogglePinComment: (postId: string, id: string) => void;
  onToggleReactionComment: (id: string, emoji: string) => void;
  onReportComment: (comment: CommentNode, reason: CommentReportReason) => void;
  onBlockUser: (person: Person) => void;
}) {
  const isDesktop = useIsDesktop();
  useVisualViewportInset(open);

  const [snapPoint, setSnapPoint] = useState<Drawer.Root.SnapPoint | null>(0.65);
  const [sort, setSort] = useState<CommentSort>('Top');
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [expandedReplyLimits, setExpandedReplyLimits] = useState<Record<string, number>>({});
  const [snapshotIds, setSnapshotIds] = useState<Set<string> | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  // Composer state
  const [draft, setDraft] = useState('');
  const [replyTarget, setReplyTarget] = useState<CommentNode | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [liveMsg, setLiveMsg] = useState('');

  // Inline edit / menus / report state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [reactionPickerForId, setReactionPickerForId] = useState<string | null>(null);
  const [showQuickStrip, setShowQuickStrip] = useState(false);
  const [reportingComment, setReportingComment] = useState<CommentNode | null>(null);
  const [reportReason, setReportReason] = useState<CommentReportReason>('Spam / Generic AI Slop');

  // Mention combobox state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionIdx, setMentionIdx] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mentionListId = useId();
  const titleId = useId();

  // React 19 useOptimistic overlay — deterministic clientId minted outside updater!
  const [optimisticItems, addOptimisticItem] = useOptimistic<CommentNode[], CommentNode>(
    [],
    (current, next) => [...current, { ...next, pending: true }]
  );

  // Snapshot IDs when opening sheet or changing sort (anti-teleportation UX)
  useEffect(() => {
    if (!open || !post) return;
    setSnapPoint(0.65);
    setReplyTarget(null);
    setEditingId(null);
    setOpenMenuId(null);
    setReportingComment(null);
    setShowEmojiPicker(false);
    setSendError(null);
    setSnapshotIds(new Set(commentsState.idsByPost[post.id] ?? []));
  }, [open, post?.id, sort]);

  // Merge committed + optimistic items for this post
  const mergedState: NormalizedCommentsState = useMemo(() => {
    if (!post || optimisticItems.length === 0) return commentsState;
    const byId = { ...commentsState.byId };
    const existingIds = new Set(commentsState.idsByPost[post.id] ?? []);
    const nextIds = [...(commentsState.idsByPost[post.id] ?? [])];
    for (const item of optimisticItems) {
      if (item.postId !== post.id || existingIds.has(item.id)) continue;
      byId[item.id] = item;
      nextIds.push(item.id);
    }
    return {
      byId,
      idsByPost: {
        ...commentsState.idsByPost,
        [post.id]: nextIds,
      },
    };
  }, [commentsState, optimisticItems, post]);

  const { rows, totalVisible, pendingNewCount } = useMemo(() => {
    if (!post) return { rows: [], totalVisible: 0, pendingNewCount: 0 };
    return flattenCommentRows(mergedState, post.id, {
      sort,
      followedIds,
      blockedIds,
      collapsedIds,
      expandedReplyLimits,
      snapshotIds,
    });
  }, [mergedState, post, sort, followedIds, blockedIds, collapsedIds, expandedReplyLimits, snapshotIds]);

  // TanStack Virtual (React 19 safe: useFlushSync: false + realistic estimate)
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (idx) => (rows[idx]?.depth === 1 ? 156 : 196),
    overscan: 6,
    initialRect: { width: 400, height: 560 },
    useFlushSync: false,
  });

  // Re-measure when Drawer Portal mounts/opens so scrollHeight stays accurate
  useEffect(() => {
    if (!open || rows.length === 0) return;
    const raf = requestAnimationFrame(() => virtualizer.measure());
    const timer = window.setTimeout(() => virtualizer.measure(), 300);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [open, rows.length, post?.id, snapPoint, isDesktop, virtualizer]);

  // Mention candidates ranked from thread participants + teammates
  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    const map = new Map<string, Person>();
    if (post) map.set(post.author.id, post.author);
    for (const r of rows) map.set(r.comment.author.id, r.comment.author);
    for (const p of people) {
      if (!blockedIds.includes(p.id)) map.set(p.id, p);
    }
    map.delete(viewer.id);
    return Array.from(map.values())
      .filter(
        (p) =>
          !q ||
          p.username.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q)
      )
      .slice(0, 5);
  }, [mentionQuery, post, rows, people, blockedIds, viewer.id]);

  const announce = (msg: string) => {
    setLiveMsg('');
    requestAnimationFrame(() => setLiveMsg(msg));
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (sendError) setSendError(null);
    const cursor = textareaRef.current?.selectionStart ?? val.length;
    const before = val.slice(0, cursor);
    const match = before.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setMentionIdx(0);
    } else {
      setMentionQuery(null);
    }
  };

  const insertMention = (person: Person) => {
    const el = textareaRef.current;
    const cursor = el?.selectionStart ?? draft.length;
    const before = draft.slice(0, cursor).replace(/@([a-zA-Z0-9_]*)$/, `@${person.username} `);
    const after = draft.slice(cursor);
    setDraft(before + after);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = before.length;
      el?.setSelectionRange(pos, pos);
    });
  };

  const handleStartReply = (comment: CommentNode) => {
    setReplyTarget(comment);
    setOpenMenuId(null);
    if (!isDesktop) setSnapPoint(0.92);
    announce(`Replying to @${comment.author.username}`);
    const rowIndex = rows.findIndex((r) => r.comment.id === comment.id);
    if (rowIndex >= 0) {
      virtualizer.scrollToIndex(rowIndex, { align: 'center' });
    }
    requestAnimationFrame(() => textareaRef.current?.focus());
  };

  const handleJumpToParent = (targetId?: string) => {
    if (!targetId) return;
    const idx = rows.findIndex((r) => r.comment.id === targetId);
    if (idx < 0) return;
    virtualizer.scrollToIndex(idx, { align: 'center' });
    setHighlightId(targetId);
    window.setTimeout(() => setHighlightId((cur) => (cur === targetId ? null : cur)), 1500);
  };

  const handleToggleCollapse = (rootId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(rootId)) next.delete(rootId);
      else next.add(rootId);
      return next;
    });
  };

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!post) return;
    const clean = sanitizeCommentText(draft);
    if (!clean) return;

    const clientId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const isDeepReply = Boolean(replyTarget && replyTarget.parentId);
    const parentId = replyTarget
      ? resolveRootParentId(mergedState.byId, replyTarget.id)
      : null;

    const newComment: CommentNode = {
      id: clientId,
      postId: post.id,
      parentId,
      author: viewer,
      text: clean,
      createdAt: Date.now(),
      likes: 0,
      replyToHandle: isDeepReply ? replyTarget?.author.username : undefined,
      replyToId: isDeepReply ? replyTarget?.id : undefined,
    };

    const previousDraft = draft;
    const prevReply = replyTarget;
    setDraft('');
    setReplyTarget(null);
    setMentionQuery(null);
    setShowEmojiPicker(false);
    setSendError(null);

    // Ensure snapshot includes this user's own posted comment immediately
    setSnapshotIds((prev) => {
      const next = new Set(prev ?? []);
      next.add(clientId);
      return next;
    });

    startTransition(async () => {
      addOptimisticItem(newComment);
      announce(parentId ? 'Reply posted' : 'Comment posted');
      try {
        await onCommitComment(newComment);
      } catch {
        setDraft(previousDraft);
        setReplyTarget(prevReply);
        setSendError("Couldn't send your comment. Check connection and retry.");
        announce("Couldn't send comment. Draft restored.");
      }
    });
  };

  const handleComposerKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery !== null && mentionCandidates.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIdx((i) => (i + 1) % mentionCandidates.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIdx((i) => (i - 1 + mentionCandidates.length) % mentionCandidates.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        insertMention(mentionCandidates[mentionIdx]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleRefreshSnapshot = () => {
    if (!post) return;
    setSnapshotIds(new Set(commentsState.idsByPost[post.id] ?? []));
    announce('Loaded latest comments');
  };

  if (!post) return null;

  const isPostAuthor = post.author.id === viewer.id;
  const isExpanded = snapPoint === 0.92;
  const sheetHeight = isDesktop ? '100dvh' : isExpanded ? 'calc(100dvh - 3rem)' : '65dvh';
  const pinnedCount = (commentsState.idsByPost[post.id] ?? []).filter(
    (id) => commentsState.byId[id]?.pinned
  ).length;

  const drawerSnapProps = isDesktop
    ? {}
    : {
        snapPoints: [0.65, 0.92] as Drawer.Root.SnapPoint[],
        snapPoint,
        onSnapPointChange: setSnapPoint,
      };

  return (
    <Drawer.Root
      key={isDesktop ? 'comments-drawer-desktop' : 'comments-drawer-mobile'}
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      modal
      swipeDirection={isDesktop ? 'right' : 'down'}
      {...drawerSnapProps}
    >
      <Drawer.Portal>
        <Drawer.Backdrop className="xyero-drawer-backdrop" />
        <Drawer.Viewport>
          <Drawer.VirtualKeyboardProvider>
            <Drawer.Popup
              aria-labelledby={titleId}
              style={{ height: sheetHeight }}
              className={`xyero-comments-popup overflow-hidden text-ink ${glassClassName(
                prefs.glassStyle === 'Clear' ? 'Balanced' : prefs.glassStyle,
                prefs.reducedTransparency,
                false
              )}`}
            >
              {/* Pre-mounted polite live region for screen readers */}
              <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
                {liveMsg}
              </div>

              {/* Sheet Drag Handle + Header (Single-pointer alternatives SC 2.5.7) */}
              <div className="shrink-0 border-b border-line px-4 pt-2.5 pb-3">
                {!isDesktop && (
                  <div className="mb-2 flex items-center justify-center">
                    <span
                      aria-hidden="true"
                      className="h-1 w-10 rounded-full bg-line-strong"
                    />
                  </div>
                )}

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Drawer.Title
                      id={titleId}
                      className="font-display text-lg font-bold tracking-tight text-ink tabular-nums"
                    >
                      Comments · {totalVisible}
                    </Drawer.Title>
                    <Drawer.Description className="mt-0.5 truncate text-xs text-muted">
                      {post.projectPid} · {post.title}
                    </Drawer.Description>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {!isDesktop && (
                      <button
                        type="button"
                        aria-label={isExpanded ? 'Collapse comments sheet' : 'Expand comments sheet'}
                        onClick={() => setSnapPoint(isExpanded ? 0.65 : 0.92)}
                        className="grid size-11 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
                      >
                        {isExpanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                      </button>
                    )}
                    <Drawer.Close
                      aria-label="Close comments"
                      className="grid size-11 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
                    >
                      <X className="size-5" />
                    </Drawer.Close>
                  </div>
                </div>

                {/* Snapshot Sort Controls */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div role="group" aria-label="Sort comments" className="inline-flex items-center gap-1 rounded-xl border border-line bg-subtle p-1">
                    {(['Top', 'Newest', 'In-Network'] as CommentSort[]).map((option) => {
                      const active = sort === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setSort(option)}
                          className={`min-h-8 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-panel text-brand shadow-sm ring-1 ring-line'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {option}
                        </button>
                      );
                    })}
                  </div>

                  {pendingNewCount > 0 && (
                    <button
                      type="button"
                      onClick={handleRefreshSnapshot}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full bg-action px-3 text-xs font-semibold text-on-action hover:brightness-110"
                    >
                      {pendingNewCount} new {pendingNewCount === 1 ? 'comment' : 'comments'}
                    </button>
                  )}
                </div>
              </div>

              {/* Virtualized Scrollable Thread List */}
              <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto overscroll-contain px-2 py-2"
              >
                {rows.length === 0 ? (
                  <div className="flex h-full min-h-[180px] flex-col items-center justify-center p-6 text-center">
                    <p className="font-display text-sm font-bold text-ink">Start the thread</p>
                    <p className="mt-1 max-w-[260px] text-xs text-muted">
                      Ask about architecture, role scope, or evening schedule overlap.
                    </p>
                  </div>
                ) : (() => {
                  const vItems = virtualizer.getVirtualItems();
                  const padTop = vItems.length > 0 ? vItems[0].start : 0;
                  const padBottom =
                    vItems.length > 0
                      ? Math.max(0, virtualizer.getTotalSize() - vItems[vItems.length - 1].end)
                      : 0;

                  return (
                  <div
                    style={{
                      paddingTop: `${padTop}px`,
                      paddingBottom: `${padBottom}px`,
                      width: '100%',
                    }}
                    className="divide-y divide-line/60"
                  >
                    {vItems.map((vRow) => {
                      const row = rows[vRow.index];
                      const c = row.comment;
                      const isMine = c.author.id === viewer.id;
                      const canEdit = isMine && !c.deleted && Date.now() - c.createdAt <= EDIT_WINDOW_MS;
                      const isReplyingHere = replyTarget?.id === c.id;
                      const isHighlighted = highlightId === c.id;
                      const isMenuOpen = openMenuId === c.id;
                      const isEditing = editingId === c.id;

                      return (
                        <div
                          key={c.id}
                          data-index={vRow.index}
                          ref={virtualizer.measureElement}
                        >
                          <article
                            className={`relative rounded-xl transition-colors ${
                              row.depth === 1 ? 'ml-10 py-2.5 pl-3.5 pr-2' : 'px-2.5 py-3'
                            } ${
                              isReplyingHere
                                ? 'bg-action/10 ring-1 ring-action/35'
                                : c.pinned
                                ? 'bg-mint/[0.045]'
                                : 'hover:bg-subtle/40'
                            } ${c.pending ? 'opacity-72' : ''} ${
                              isHighlighted ? 'comment-highlight-flash' : ''
                            }`}
                          >
                            {/* Clean hairline vertical thread rail on Depth-1 replies */}
                            {row.depth === 1 && (
                              <span
                                aria-hidden="true"
                                className="absolute -left-4 top-0 bottom-0 w-px bg-line-strong/80"
                              />
                            )}

                            {c.deleted ? (
                              <p className="py-1 text-xs italic text-muted">
                                [Comment deleted by author]
                              </p>
                            ) : (
                              <>
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-2">
                                    <OverlapAvatar
                                      src={c.author.photo}
                                      name={c.author.name}
                                      size={row.depth === 1 ? 26 : 32}
                                    />
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="truncate text-xs font-bold text-ink">
                                          {c.author.name}
                                        </span>
                                        {c.author.verified && (
                                          <CheckCircle2
                                            aria-label="Verified builder"
                                            className="size-3.5 shrink-0 text-accent-cyan"
                                          />
                                        )}
                                        {c.author.id === post.author.id && (
                                          <span className="rounded bg-action/14 px-1.5 py-0.5 text-[10px] font-bold text-brand">
                                            Author
                                          </span>
                                        )}
                                        {c.pinned && (
                                          <span className="inline-flex items-center gap-0.5 rounded bg-mint/14 px-1.5 py-0.5 text-[10px] font-bold text-mint">
                                            <Pin className="size-2.5" /> Pinned
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-muted">
                                        @{c.author.username} ·{' '}
                                        {c.pending ? 'Posting…' : formatRelativeDate(c.createdAt)}
                                        {c.editedAt && ' · Edited'}
                                      </p>
                                    </div>
                                  </div>

                                  {!c.pending && (
                                    <div className="relative shrink-0">
                                      <button
                                        type="button"
                                        aria-label={`Comment actions for ${c.author.name}`}
                                        aria-expanded={isMenuOpen}
                                        onClick={() => setOpenMenuId(isMenuOpen ? null : c.id)}
                                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
                                      >
                                        <MoreHorizontal className="size-4" />
                                      </button>
                                      {isMenuOpen && (
                                        <div
                                          role="menu"
                                          className="absolute right-0 top-9 z-30 w-44 rounded-xl border border-line-strong bg-subtle p-1 shadow-xl"
                                        >
                                          {row.depth === 0 && isPostAuthor && (c.pinned || pinnedCount < 2) && (
                                            <button
                                              type="button"
                                              role="menuitem"
                                              onClick={() => {
                                                onTogglePinComment(post.id, c.id);
                                                setOpenMenuId(null);
                                                announce(c.pinned ? 'Comment unpinned' : 'Comment pinned');
                                              }}
                                              className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink hover:bg-raised"
                                            >
                                              <Pin className="size-3.5 text-mint" />
                                              {c.pinned ? 'Unpin comment' : 'Pin comment'}
                                            </button>
                                          )}
                                          {canEdit && (
                                            <button
                                              type="button"
                                              role="menuitem"
                                              onClick={() => {
                                                setEditingId(c.id);
                                                setEditDraft(c.text);
                                                setOpenMenuId(null);
                                              }}
                                              className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-ink hover:bg-raised"
                                            >
                                              <Pencil className="size-3.5 text-muted" /> Edit (15m)
                                            </button>
                                          )}
                                          {isMine && (
                                            <button
                                              type="button"
                                              role="menuitem"
                                              onClick={() => {
                                                onDeleteComment(c.id, row.replyCount > 0);
                                                setOpenMenuId(null);
                                                announce('Comment deleted');
                                              }}
                                              className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-danger hover:bg-danger/12"
                                            >
                                              <Trash2 className="size-3.5" /> Delete
                                            </button>
                                          )}
                                          {!isMine && (
                                            <>
                                              <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                  setReportingComment(c);
                                                  setOpenMenuId(null);
                                                }}
                                                className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-warning hover:bg-raised"
                                              >
                                                <Flag className="size-3.5" /> Report
                                              </button>
                                              <button
                                                type="button"
                                                role="menuitem"
                                                onClick={() => {
                                                  onBlockUser(c.author);
                                                  setOpenMenuId(null);
                                                  announce(`Blocked ${c.author.name}`);
                                                }}
                                                className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-xs font-medium text-danger hover:bg-danger/12"
                                              >
                                                <ShieldBan className="size-3.5" /> Block user
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* Inline edit or sanitized body */}
                                {isEditing ? (
                                  <div className="mt-2 space-y-2">
                                    <textarea
                                      rows={2}
                                      autoFocus
                                      value={editDraft}
                                      onChange={(e) => setEditDraft(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Escape') {
                                          setEditingId(null);
                                        } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                                          const clean = sanitizeCommentText(editDraft);
                                          if (clean) onEditComment(c.id, clean);
                                          setEditingId(null);
                                          announce('Comment edited');
                                        }
                                      }}
                                      className="w-full rounded-xl border border-line-strong bg-canvas px-3 py-2 text-sm text-ink focus:border-action"
                                    />
                                    <div className="flex justify-end gap-1.5">
                                      <ActionButton size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                                        Cancel
                                      </ActionButton>
                                      <ActionButton
                                        size="sm"
                                        variant="primary"
                                        onClick={() => {
                                          const clean = sanitizeCommentText(editDraft);
                                          if (clean) onEditComment(c.id, clean);
                                          setEditingId(null);
                                          announce('Comment edited');
                                        }}
                                      >
                                        Save edit
                                      </ActionButton>
                                    </div>
                                  </div>
                                ) : (
                                  <p className="mt-2 text-sm leading-relaxed text-text-secondary break-words">
                                    {c.replyToHandle && (
                                      <button
                                        type="button"
                                        onClick={() => handleJumpToParent(c.replyToId)}
                                        className="mr-1.5 font-semibold text-brand hover:underline"
                                      >
                                        @{c.replyToHandle}
                                      </button>
                                    )}
                                    {c.text}
                                  </p>
                                )}

                                {/* Reactions strip (if any) */}
                                {c.reactions && Object.keys(c.reactions).length > 0 && (
                                  <div className="mt-2 flex flex-wrap gap-1.5">
                                    {Object.entries(c.reactions).map(([emoji, count]) => {
                                      if (count <= 0) return null;
                                      const reacted = c.myReactions?.includes(emoji);
                                      return (
                                        <button
                                          key={emoji}
                                          type="button"
                                          aria-pressed={reacted}
                                          onClick={() => onToggleReactionComment(c.id, emoji)}
                                          className={`inline-flex min-h-7 items-center gap-1 rounded-full border px-2 text-xs tabular-nums transition-colors ${
                                            reacted
                                              ? 'border-action/50 bg-action/14 text-brand'
                                              : 'border-line bg-subtle text-ink hover:bg-raised'
                                          }`}
                                        >
                                          <span>{emoji}</span>
                                          <span className="font-mono text-[11px]">{count}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                {/* Action row with inline reaction picker & non-overlapping thread toggle */}
                                {!c.pending && (
                                  <div className="relative mt-2 flex flex-wrap items-center gap-1 text-xs">
                                    <button
                                      type="button"
                                      aria-pressed={Boolean(c.likedByMe)}
                                      onClick={() => onToggleLikeComment(c.id)}
                                      className={`inline-flex min-h-8 items-center gap-1 rounded-lg px-2 font-semibold tabular-nums transition-colors hover:bg-subtle ${
                                        c.likedByMe ? 'text-danger' : 'text-muted hover:text-ink'
                                      }`}
                                    >
                                      <Heart className={`size-3.5 ${c.likedByMe ? 'fill-current' : ''}`} />
                                      {c.likes}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleStartReply(c)}
                                      className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 font-semibold text-muted transition-colors hover:bg-subtle hover:text-ink"
                                    >
                                      <CornerDownRight className="size-3.5" /> Reply
                                    </button>
                                    <div className="relative">
                                      <button
                                        type="button"
                                        aria-label={`Add reaction to ${c.author.name}'s comment`}
                                        aria-expanded={reactionPickerForId === c.id}
                                        onClick={() =>
                                          setReactionPickerForId((cur) => (cur === c.id ? null : c.id))
                                        }
                                        className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
                                      >
                                        <SmilePlus className="size-3.5" />
                                      </button>
                                      {reactionPickerForId === c.id && (
                                        <div
                                          role="toolbar"
                                          aria-label="Quick emoji reactions"
                                          className="absolute bottom-full left-0 z-30 mb-1 flex items-center gap-0.5 rounded-xl border border-line-strong bg-subtle p-1 shadow-xl"
                                        >
                                          {QUICK_EMOJIS.map((emoji) => (
                                            <button
                                              key={emoji}
                                              type="button"
                                              aria-label={`React with ${emoji}`}
                                              onClick={() => {
                                                onToggleReactionComment(c.id, emoji);
                                                setReactionPickerForId(null);
                                              }}
                                              className="grid size-8 place-items-center rounded-lg text-sm transition-transform hover:scale-110 hover:bg-raised"
                                            >
                                              {emoji}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                    {row.depth === 0 && row.replyCount > 0 && (
                                      <button
                                        type="button"
                                        aria-label={
                                          row.isCollapsed
                                            ? `Expand ${row.replyCount} replies from ${c.author.name}`
                                            : `Collapse replies from ${c.author.name}`
                                        }
                                        aria-expanded={!row.isCollapsed}
                                        onClick={() => handleToggleCollapse(c.id)}
                                        className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
                                      >
                                        {row.isCollapsed ? (
                                          <>
                                            <Plus className="size-3" /> {row.replyCount}{' '}
                                            {row.replyCount === 1 ? 'reply' : 'replies'}
                                          </>
                                        ) : (
                                          <>
                                            <Minus className="size-3" /> Hide thread
                                          </>
                                        )}
                                      </button>
                                    )}
                                  </div>
                                )}
                              </>
                            )}
                          </article>

                          {/* Per-parent lazy pagination button */}
                          {row.depth === 0 && !row.isCollapsed && row.hiddenReplyCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReplyLimits((prev) => ({
                                  ...prev,
                                  [c.id]: (prev[c.id] ?? 3) + 10,
                                }))
                              }
                              className="ml-10 mt-1.5 inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-brand hover:bg-subtle"
                            >
                              View {row.hiddenReplyCount} more {row.hiddenReplyCount === 1 ? 'reply' : 'replies'}
                            </button>
                          )}
                          {row.depth === 0 && row.isCollapsed && row.replyCount > 0 && (
                            <button
                              type="button"
                              onClick={() => handleToggleCollapse(c.id)}
                              className="ml-10 mt-1.5 inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-muted hover:bg-subtle hover:text-ink"
                            >
                              {row.replyCount} {row.replyCount === 1 ? 'reply' : 'replies'} hidden · Expand
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  );
                })()}
              </div>

              {/* Inline Report Flow */}
              {reportingComment && (
                <div className="shrink-0 border-t border-warning/30 bg-subtle px-4 py-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-ink">
                      Report comment by @{reportingComment.author.username}
                    </p>
                    <button
                      type="button"
                      aria-label="Cancel report"
                      onClick={() => setReportingComment(null)}
                      className="grid size-8 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <select
                    aria-label="Report reason"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value as CommentReportReason)}
                    className="min-h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
                  >
                    {REPORT_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                  <div className="flex justify-end gap-2">
                    <ActionButton size="sm" variant="ghost" onClick={() => setReportingComment(null)}>
                      Cancel
                    </ActionButton>
                    <ActionButton
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        onReportComment(reportingComment, reportReason);
                        announce(`Reported comment (${reportReason}) and hid it locally`);
                        setReportingComment(null);
                      }}
                    >
                      Report &amp; hide
                    </ActionButton>
                  </div>
                </div>
              )}

              {/* Sticky Composer pinned via --kb-inset for iOS Safari / Android keyboards */}
              <div
                style={{ transform: 'translateY(calc(-1 * var(--kb-inset, 0px)))' }}
                className="relative shrink-0 border-t border-line bg-panel px-4 pt-2.5 pb-[max(12px,env(safe-area-inset-bottom))] transition-transform duration-100"
              >
                {/* Upward WAI-ARIA @mention Combobox */}
                {mentionQuery !== null && mentionCandidates.length > 0 && (
                  <ul
                    id={mentionListId}
                    role="listbox"
                    aria-label="Mention teammate"
                    className="absolute inset-x-4 bottom-full mb-2 max-h-56 overflow-y-auto rounded-2xl border border-line-strong bg-subtle p-1.5 shadow-2xl"
                  >
                    {mentionCandidates.map((person, idx) => (
                      <li
                        key={person.id}
                        id={`${mentionListId}-${idx}`}
                        role="option"
                        aria-selected={idx === mentionIdx}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          insertMention(person);
                        }}
                        className={`flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs ${
                          idx === mentionIdx ? 'bg-action/18 text-ink' : 'text-text-secondary hover:bg-raised'
                        }`}
                      >
                        <OverlapAvatar src={person.photo} name={person.name} size={24} />
                        <span className="font-bold text-ink">{person.name}</span>
                        <span className="text-muted">@{person.username}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Lazy-loaded Frimousse Full Emoji Picker */}
                {showEmojiPicker && (
                  <div className="mb-2.5 flex justify-end">
                    <Suspense
                      fallback={
                        <div className="flex h-[200px] w-full max-w-[320px] items-center justify-center rounded-2xl border border-line bg-subtle text-xs text-muted">
                          Loading emoji picker…
                        </div>
                      }
                    >
                      <EmojiPickerLazy
                        onSelect={(emoji) => {
                          setDraft((d) => `${d}${emoji}`);
                          setShowEmojiPicker(false);
                          textareaRef.current?.focus();
                        }}
                      />
                    </Suspense>
                  </div>
                )}

                {/* Reply Context Banner */}
                {replyTarget && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-action/35 bg-action/10 px-3 py-1.5 text-xs">
                    <p className="min-w-0 truncate text-ink">
                      Replying to <strong>@{replyTarget.author.username}</strong> ·{' '}
                      <span className="text-muted">{replyTarget.text}</span>
                    </p>
                    <button
                      type="button"
                      aria-label="Cancel reply"
                      onClick={() => setReplyTarget(null)}
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                )}

                {/* Inline Optimistic Error Recovery */}
                {sendError && (
                  <div role="alert" className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-danger/35 bg-danger/12 px-3 py-1.5 text-xs text-danger">
                    <span>{sendError}</span>
                    <button
                      type="button"
                      onClick={() => handleSubmit()}
                      className="font-bold underline hover:opacity-80"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* Collapsible Quick Emoji Strip (saves mobile keyboard space by default) */}
                {showQuickStrip && (
                  <div className="mb-2 flex items-center justify-between gap-1 rounded-xl border border-line bg-canvas/80 px-1.5 py-1">
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          aria-label={`Insert ${emoji}`}
                          onClick={() => {
                            setDraft((d) => `${d}${emoji}`);
                            textareaRef.current?.focus();
                          }}
                          className="grid size-8 shrink-0 place-items-center rounded-lg text-base transition-colors hover:bg-subtle active:scale-95"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((v) => !v)}
                      className="rounded-lg px-2 py-1 text-[11px] font-semibold text-brand hover:bg-subtle"
                    >
                      {showEmojiPicker ? 'Hide all' : 'More…'}
                    </button>
                  </div>
                )}

                {/* Textarea Combobox + Emoji Toggle + Send */}
                <form onSubmit={handleSubmit} className="flex items-end gap-2">
                  <button
                    type="button"
                    aria-label="Toggle emoji reactions"
                    aria-expanded={showQuickStrip}
                    onClick={() => {
                      setShowQuickStrip((v) => {
                        if (v) setShowEmojiPicker(false);
                        return !v;
                      });
                    }}
                    className={`grid size-11 shrink-0 place-items-center rounded-xl border transition-colors ${
                      showQuickStrip
                        ? 'border-action/50 bg-action/14 text-brand'
                        : 'border-line bg-canvas text-muted hover:border-line-strong hover:text-ink'
                    }`}
                  >
                    <SmilePlus className="size-4" />
                  </button>
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    role="combobox"
                    aria-label={replyTarget ? `Reply to ${replyTarget.author.name}` : 'Add a comment'}
                    aria-expanded={mentionQuery !== null && mentionCandidates.length > 0}
                    aria-controls={mentionListId}
                    aria-activedescendant={
                      mentionQuery !== null && mentionCandidates[mentionIdx]
                        ? `${mentionListId}-${mentionIdx}`
                        : undefined
                    }
                    value={draft}
                    onChange={(e) => handleDraftChange(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    onFocus={() => {
                      if (!isDesktop) setSnapPoint(0.92);
                    }}
                    placeholder={
                      replyTarget
                        ? `Reply to @${replyTarget.author.username}…`
                        : 'Write a comment… @ to mention'
                    }
                    className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-action"
                  />
                  <ActionButton
                    type="submit"
                    variant="primary"
                    disabled={!draft.trim()}
                    aria-label="Send comment"
                    className="min-h-11 min-w-11 px-3"
                  >
                    <Send className="size-4" />
                  </ActionButton>
                </form>

                <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-muted">
                  <span className="hidden items-center gap-1.5 sm:flex">
                    <ArrowUp className="inline size-3" />
                    <ArrowDown className="inline size-3" /> @mentions · Ctrl/⌘+Enter sends
                  </span>
                  {draft.length > 0 && (
                    <span className="ml-auto font-mono tabular-nums">{draft.length}/2000</span>
                  )}
                </div>
              </div>
            </Drawer.Popup>
          </Drawer.VirtualKeyboardProvider>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export default CommentsSheet;
