import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  EyeOff,
  Flag,
  Globe,
  Heart,
  Link2,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Play,
  Share2,
  ShieldBan,
  SmilePlus,
  Users,
  X,
} from 'lucide-react';
import { ALL_DOMAINS } from '../data/seed';
import { computeOpenSlots } from '../lib/engine';
import { getYouTubeEmbedUrl, getYouTubeThumbnailUrl } from '../lib/media';
import type { DomainTopic, Person, Post } from '../types';
import { ActionButton, OverlapAvatar, SegmentedTabs, Skeleton } from './LiquidUI';
import { PinnedGuestPost } from './PinnedGuestPost';
import { AnimatedNumber, EmptyStateMark, NAV_SPRING, TACTILE_SPRING } from './MotionPrimitives';
import { KineticHeading } from './InteractivePrimitives';

type FeedTab = 'For You' | 'Following' | 'Projects';

const POST_REACTIONS = [
  { id: 'appreciate', emoji: '👏', label: 'Appreciate' },
  { id: 'insightful', emoji: '💡', label: 'Insightful' },
  { id: 'ship', emoji: '🚀', label: 'Ship It' },
  { id: 'collab', emoji: '🤝', label: 'Collab Interest' },
] as const;

export function HomeFeedSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading feed">
      {[0, 1, 2].map((idx) => (
        <div key={idx} className="surface-card rounded-[20px] p-5 space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-36" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-5 w-3/4" />
          <div className="space-y-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-5/6" />
          </div>
          {idx === 0 && <Skeleton className="h-44 w-full rounded-xl" />}
          <div className="flex items-center justify-between border-t border-line pt-3">
            <div className="flex gap-2">
              <Skeleton className="h-9 w-16" />
              <Skeleton className="h-9 w-16" />
              <Skeleton className="h-9 w-16" />
            </div>
            <Skeleton className="size-9" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function HomeFeed({
  posts,
  likedIds,
  savedIds,
  followedIds,
  appliedPostIds,
  commentCounts,
  viewerId,
  onToggleLike,
  onToggleSave,
  onOpenProject,
  onRequestJoin,
  onManageProject,
  onOpenComments,
  onSharePost,
  onOpenPerson,
  onReportPost,
  onBlockUser,
  onHidePost,
  onOpenCreate,
  defaultTab,
  isGuest = false,
  onGuestSignIn,
  onGuestSignUp,
}: {
  posts: Post[];
  likedIds: string[];
  savedIds: string[];
  followedIds: string[];
  appliedPostIds: string[];
  commentCounts: Record<string, number>;
  viewerId: string;
  onToggleLike: (id: string) => void;
  onToggleSave: (post: Post) => void;
  onOpenProject: (post: Post) => void;
  onRequestJoin: (post: Post) => void;
  onManageProject: (post: Post) => void;
  onOpenComments: (post: Post) => void;
  onSharePost: (post: Post) => void;
  onOpenPerson: (person: Person) => void;
  onReportPost: (post: Post) => void;
  onBlockUser: (person: Person) => void;
  onHidePost: (postId: string) => void;
  onOpenCreate: () => void;
  defaultTab?: FeedTab;
  isGuest?: boolean;
  onGuestSignIn?: () => void;
  onGuestSignUp?: () => void;
}) {
  const [tab, setTab] = useState<FeedTab>(defaultTab ?? 'For You');
  const [topic, setTopic] = useState<DomainTopic | 'All'>('All');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [reactionMenuId, setReactionMenuId] = useState<string | null>(null);
  const [selectedReactionByPost, setSelectedReactionByPost] = useState<Record<string, string>>({});
  const [expandedCopyIds, setExpandedCopyIds] = useState<Record<string, boolean>>({});
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [demoPreviewPost, setDemoPreviewPost] = useState<Post | null>(null);
  const [playingVideoIds, setPlayingVideoIds] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [scrollMargin, setScrollMargin] = useState(0);

  const visible = posts.filter((p) => {
    if (tab === 'Following' && !followedIds.includes(p.author.id) && p.author.id !== viewerId) return false;
    if (tab === 'Projects' && p.category !== 'Looking for Teammate' && p.category !== 'Project Showcase') return false;
    if (topic !== 'All' && p.topic !== topic) return false;
    return true;
  });

  useEffect(() => {
    setScrollMargin(listRef.current?.offsetTop ?? 0);
  }, [visible.length]);

  const virtualizer = useWindowVirtualizer({
    count: visible.length,
    estimateSize: (idx) => {
      const p = visible[idx];
      if (!p) return 320;
      const hasVisual = Boolean(p.coverImage || p.images?.length || p.youtubeId);
      return hasVisual ? 490 : 320;
    },
    overscan: 4,
    scrollMargin,
    useFlushSync: false,
  });

  const handleShareWithFallback = async (post: Post) => {
    const flashCopied = () => {
      setCopiedPostId(post.id);
      window.setTimeout(() => setCopiedPostId((cur) => (cur === post.id ? null : cur)), 1600);
    };
    // Guests can ONLY copy the link — never re-share via native share sheet
    if (!isGuest && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: post.title,
          text: `${post.title} (${post.projectPid}) — ${post.description}`,
        });
        flashCopied();
        return;
      } catch {
        // User dismissed native share or blocked — fallback cleanly
      }
    }
    onSharePost(post);
    flashCopied();
  };

  return (
    <div className="animate-arrive mx-auto max-w-[680px] space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <KineticHeading className="font-display text-fluid-h1 font-bold text-ink">
            Builder Feed
          </KineticHeading>
          <p className="mt-1 text-sm text-muted">
            High-signal teammate requests and shipped projects — zero passive noise.
          </p>
        </div>
        <SegmentedTabs
          label="Feed filter"
          items={['For You', 'Following', 'Projects'] as const}
          value={tab}
          onChange={setTab}
          compact
        />
      </div>

      <div className="relative">
        <div
          role="group"
          aria-label="Filter by domain"
          className="no-scrollbar -mx-4 flex items-center gap-0.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 lg:justify-between"
        >
          {(['All', ...ALL_DOMAINS] as const).map((item) => {
            const active = topic === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setTopic(item)}
                className={`relative min-h-9 shrink-0 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold transition-colors duration-150 active:scale-[0.96] ${
                  active
                    ? 'text-ink'
                    : 'text-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                {active && (
                  <m.span
                    layoutId="xyero-feed-topic"
                    transition={NAV_SPRING}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-lg border border-line-strong bg-subtle"
                  />
                )}
                <span className="relative z-10">{item}</span>
              </button>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-canvas to-transparent sm:hidden"
        />
      </div>

      {isGuest && onGuestSignIn && onGuestSignUp && (
        <PinnedGuestPost onSignIn={onGuestSignIn} onSignUp={onGuestSignUp} />
      )}

      <div ref={listRef}>
        {visible.length === 0 ? (
          <div className="surface-card flex flex-col items-center justify-center rounded-[20px] px-6 py-12 text-center">
            <EmptyStateMark variant="feed" />
            <p className="font-display text-lg font-bold text-ink">Nothing in this lane yet</p>
            <p className="mt-1.5 max-w-sm text-sm text-muted">
              Switch domains, follow more builders from Explore, or post your own teammate request.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <ActionButton onClick={() => { setTab('For You'); setTopic('All'); }}>
                Reset filters
              </ActionButton>
              <ActionButton variant="primary" onClick={onOpenCreate}>
                Post request
              </ActionButton>
            </div>
          </div>
        ) : (() => {
          const vItems = virtualizer.getVirtualItems();
          const sm = virtualizer.options.scrollMargin;
          const padTop = vItems.length > 0 ? Math.max(0, vItems[0].start - sm) : 0;
          const padBottom =
            vItems.length > 0
              ? Math.max(0, virtualizer.getTotalSize() - (vItems[vItems.length - 1].end - sm))
              : 0;

          return (
            <div
              style={{
                paddingTop: `${padTop}px`,
                paddingBottom: `${padBottom}px`,
                width: '100%',
              }}
              className="space-y-4"
            >
              {vItems.map((vRow) => {
                const post = visible[vRow.index];
                const isMine = post.author.id === viewerId;
                const liked = likedIds.includes(post.id);
                const saved = savedIds.includes(post.id);
                const applied = appliedPostIds.includes(post.id);
                const openSlots = computeOpenSlots(post.roles);
                const menuOpen = openMenuId === post.id;
                const reactionOpen = reactionMenuId === post.id;
                const pickedEmoji = selectedReactionByPost[post.id];
                const copyExpanded = Boolean(expandedCopyIds[post.id]);
                const isLongCopy = post.description.length > 165;
                const totalComments = post.commentCount + (commentCounts[post.id] ?? 0);

                return (
                  <div
                    key={post.id}
                    data-index={vRow.index}
                    ref={virtualizer.measureElement}
                  >
                    <article
                      id={post.id}
                      className="surface-card surface-card-interactive relative rounded-[20px] p-4 sm:p-5"
                    >
                      <div className="flex min-h-12 items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenPerson(post.author)}
                          className="flex min-h-11 min-w-0 items-center gap-3 text-left transition-opacity hover:opacity-85"
                        >
                          <OverlapAvatar
                            src={post.author.photo}
                            name={post.author.name}
                            size={40}
                            overlapScore={isMine ? undefined : post.author.overlapScore}
                            showRing={!isMine}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-display text-sm font-bold text-ink">
                                {post.author.name}
                              </span>
                              {post.author.verified && (
                                <CheckCircle2
                                  aria-label="Verified builder"
                                  className="size-3.5 shrink-0 text-accent-cyan"
                                />
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-xs text-muted">
                              @{post.author.username} · {post.timeAgo}
                            </p>
                          </div>
                        </button>

                        <div className="relative flex shrink-0 items-center gap-1.5">
                          <span
                            className={`hidden font-mono text-[11px] font-medium tabular-nums sm:inline ${
                              openSlots > 0 ? 'text-mint' : 'text-muted'
                            }`}
                          >
                            {openSlots > 0 ? `${openSlots} open` : post.status}
                          </span>
                          <button
                            type="button"
                            aria-label={`More actions for ${post.title}`}
                            aria-expanded={menuOpen}
                            onClick={() => {
                              setReactionMenuId(null);
                              setOpenMenuId(menuOpen ? null : post.id);
                            }}
                            className="grid size-11 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
                          >
                            <MoreHorizontal className="size-5" />
                          </button>

                          <AnimatePresence>
                          {menuOpen && (
                            <m.div
                              role="menu"
                              initial={{ opacity: 0, scale: 0.94, y: -6 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.96, y: -4 }}
                              transition={TACTILE_SPRING}
                              className="liquid-glass liquid-glass-frosted absolute right-0 top-12 z-30 w-48 rounded-2xl p-1.5 origin-top-right"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => { setOpenMenuId(null); onToggleSave(post); }}
                                className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-ink hover:bg-raised"
                              >
                                <Bookmark className="size-4 text-brand" /> {saved ? 'Remove bookmark' : 'Bookmark'}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => { setOpenMenuId(null); onSharePost(post); }}
                                className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-ink hover:bg-raised"
                              >
                                <Link2 className="size-4 text-muted" /> {isGuest ? 'Copy link' : 'Copy link summary'}
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => { setOpenMenuId(null); onHidePost(post.id); }}
                                className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-ink hover:bg-raised"
                              >
                                <EyeOff className="size-4 text-muted" /> Mute / not interested
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => { setOpenMenuId(null); onReportPost(post); }}
                                className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-left text-xs font-medium text-warning hover:bg-raised"
                              >
                                <Flag className="size-4" /> Report post
                              </button>
                              {!isMine && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => { setOpenMenuId(null); onBlockUser(post.author); }}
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

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-muted">
                        <span className={openSlots > 0 ? 'font-semibold text-brand' : 'font-semibold text-mint'}>
                          {post.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{post.topic}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Globe className="size-3.5" /> {post.mode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" /> {post.commitment}
                        </span>
                        {post.isSgiLabelled && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-warning">AI-Generated Media</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenProject(post)}
                        className="group mt-2 block w-full text-left"
                      >
                        <h2 className="font-display text-fluid-h3 font-bold text-ink transition-colors group-hover:text-brand">
                          {post.title}
                        </h2>
                      </button>
                      <p
                        className={`mt-2 max-w-[65ch] text-fluid-body text-text-secondary ${
                          copyExpanded ? '' : 'line-clamp-3'
                        }`}
                      >
                        {post.description}
                      </p>
                      {isLongCopy && (
                        <button
                          type="button"
                          aria-expanded={copyExpanded}
                          onClick={() =>
                            setExpandedCopyIds((prev) => ({ ...prev, [post.id]: !copyExpanded }))
                          }
                          className="mt-1 text-xs font-semibold text-brand hover:underline"
                        >
                          {copyExpanded ? 'Show less' : 'Show more'}
                        </button>
                      )}

                      {post.images && post.images.length > 0 ? (
                        <div
                          className={`mt-3.5 grid gap-1.5 overflow-hidden rounded-[12px] ${
                            post.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                          }`}
                        >
                          {post.images.slice(0, 4).map((src, imgIdx) => (
                            <button
                              key={`${post.id}-img-${imgIdx}`}
                              type="button"
                              aria-label={`View image ${imgIdx + 1} for ${post.title}`}
                              onClick={() => setLightboxImage(src)}
                              className={`group relative overflow-hidden rounded-[10px] border border-line bg-[#0B0E14] ${
                                post.images!.length === 1
                                  ? 'aspect-[16/9]'
                                  : post.images!.length === 3 && imgIdx === 0
                                  ? 'col-span-2 aspect-[16/9]'
                                  : 'aspect-[4/3]'
                              }`}
                            >
                              <img
                                src={src}
                                alt={`${post.title} screenshot ${imgIdx + 1}`}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                              />
                            </button>
                          ))}
                        </div>
                      ) : post.coverImage ? (
                        <button
                          type="button"
                          onClick={() => onOpenProject(post)}
                          className="group relative mt-3.5 block aspect-[16/9] w-full overflow-hidden rounded-[8px] border border-line bg-[#0B0E14] text-left"
                        >
                          <img
                            src={post.coverImage}
                            alt={post.coverTitle ?? post.title}
                            width={640}
                            height={360}
                            loading="eager"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 size-full object-cover object-[70%_center] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E14]/95 via-[#0B0E14]/60 to-transparent" />
                          <span className="absolute top-2.5 right-2.5 z-10 rounded-md border border-white/25 bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white">
                            ALT
                          </span>
                          <div className="relative z-10 flex h-full flex-col justify-end p-4 sm:p-5">
                            <p className="font-mono text-[11px] font-medium tracking-wider text-[#A5B4FC]">
                              {post.projectPid} · Open-source build
                            </p>
                            <p className="mt-1 font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
                              {post.coverTitle}
                            </p>
                            <p className="mt-0.5 text-sm text-[#CBD5E1]">{post.coverSubtitle}</p>
                          </div>
                        </button>
                      ) : null}

                      {post.youtubeId && (
                        <div className="relative mt-3.5 aspect-[16/9] w-full overflow-hidden rounded-[12px] border border-line bg-black">
                          {playingVideoIds[post.id] ? (
                            <iframe
                              src={getYouTubeEmbedUrl(post.youtubeId)}
                              title={`YouTube video for ${post.title}`}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              className="size-full border-0"
                            />
                          ) : (
                            <button
                              type="button"
                              aria-label={`Play YouTube video for ${post.title}`}
                              onClick={() =>
                                setPlayingVideoIds((prev) => ({ ...prev, [post.id]: true }))
                              }
                              className="group relative size-full text-left"
                            >
                              <img
                                src={getYouTubeThumbnailUrl(post.youtubeId)}
                                alt={`Video preview for ${post.title}`}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="size-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-[1.02]"
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/25 transition-colors group-hover:bg-black/15">
                                <span className="grid size-14 place-items-center rounded-full bg-danger text-white shadow-[0_8px_28px_rgba(239,68,68,0.55)] transition-transform group-hover:scale-110">
                                  <Play className="ml-0.5 size-6 fill-current" />
                                </span>
                              </div>
                              <span className="absolute bottom-2.5 left-2.5 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                                YouTube · Click to play
                              </span>
                            </button>
                          )}
                        </div>
                      )}

                      {post.hasDemoClip && (
                        <button
                          type="button"
                          onClick={() => setDemoPreviewPost(demoPreviewPost?.id === post.id ? null : post)}
                          className="mt-3 flex min-h-11 w-full items-center justify-between gap-3 rounded-[8px] border border-line bg-subtle px-3.5 py-2 text-left text-xs transition-colors hover:border-line-strong hover:bg-raised"
                        >
                          <span className="flex items-center gap-2.5 font-semibold text-ink">
                            <span className="grid size-7 place-items-center rounded-lg bg-action/15 text-brand">
                              <Play className="size-3.5 fill-current" />
                            </span>
                            Demo walkthrough clip
                          </span>
                          <span className="font-mono text-muted tabular-nums">
                            {post.demoClipDuration}
                          </span>
                        </button>
                      )}

                      {demoPreviewPost?.id === post.id && (
                        <div className="mt-2 rounded-[8px] border border-action/25 bg-canvas p-3.5 text-xs text-muted animate-arrive">
                          Interactive demo clip preview ({post.demoClipDuration}) — embedded inside project cards instead of a separate Reels tab to protect focus and keep signal high.
                        </div>
                      )}

                      {post.roles.length > 0 && (
                        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-line bg-subtle p-3">
                          <div className="flex min-w-0 flex-col gap-0.5 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-ink tabular-nums">
                              <Users className="size-3.5 shrink-0 text-brand" />
                              {openSlots > 0 ? `${openSlots} open ${openSlots === 1 ? 'role' : 'roles'}` : 'Team filled'}
                              <span className="font-mono font-normal text-muted">· {post.projectPid}</span>
                            </span>
                            <span className="truncate text-muted">
                              {post.tags.slice(0, 4).join(' · ')}
                            </span>
                          </div>
                          {isMine ? (
                            <ActionButton variant="primary" size="sm" onClick={() => onManageProject(post)}>
                              Manage applicants
                            </ActionButton>
                          ) : (
                            <ActionButton
                              variant={applied || openSlots === 0 ? 'secondary' : 'primary'}
                              size="sm"
                              disabled={applied || openSlots === 0}
                              onClick={() => onRequestJoin(post)}
                            >
                              {applied ? 'Request sent' : openSlots === 0 ? 'Filled' : 'Apply / Brief'}
                            </ActionButton>
                          )}
                        </div>
                      )}

                      <div className="relative mt-3 flex items-center justify-between border-t border-line pt-2">
                        <div className="flex items-center gap-2">
                          <div className="relative inline-flex items-center">
                            <m.button
                              type="button"
                              aria-label={liked ? 'Remove reaction' : 'React to post'}
                              aria-pressed={liked}
                              whileTap={{ scale: 0.9 }}
                              transition={TACTILE_SPRING}
                              onClick={() => onToggleLike(post.id)}
                              onKeyDown={(e) => {
                                if (e.shiftKey && e.key === 'F10') {
                                  e.preventDefault();
                                  setReactionMenuId(reactionOpen ? null : post.id);
                                }
                              }}
                              className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold tabular-nums transition-colors hover:bg-subtle ${
                                liked ? 'text-danger' : 'text-muted hover:text-ink'
                              }`}
                            >
                              {pickedEmoji ? (
                                <span aria-hidden="true" className="text-base leading-none">{pickedEmoji}</span>
                              ) : (
                                <Heart className={`size-[18px] ${liked ? 'fill-current' : ''}`} />
                              )}
                              <AnimatedNumber value={post.likes + (liked ? 1 : 0)} durationMs={260} />
                            </m.button>
                            <button
                              type="button"
                              aria-label={isGuest ? 'Sign in to react' : 'Choose reaction'}
                              aria-expanded={!isGuest && reactionOpen}
                              onClick={() => {
                                if (isGuest) {
                                  onToggleLike(post.id);
                                  return;
                                }
                                setOpenMenuId(null);
                                setReactionMenuId(reactionOpen ? null : post.id);
                              }}
                              className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
                            >
                              {isGuest ? <Lock className="size-3.5" /> : <SmilePlus className="size-4" />}
                            </button>

                            <AnimatePresence>
                            {!isGuest && reactionOpen && (
                              <m.div
                                role="menu"
                                aria-label="Quick reactions"
                                initial={{ opacity: 0, scale: 0.88, y: 8 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.9, y: 6 }}
                                transition={TACTILE_SPRING}
                                className="liquid-glass liquid-glass-frosted absolute bottom-12 left-0 z-30 flex items-center gap-1 rounded-full p-1.5 origin-bottom-left"
                              >
                                {POST_REACTIONS.map((rx) => (
                                  <button
                                    key={rx.id}
                                    type="button"
                                    role="menuitem"
                                    title={rx.label}
                                    aria-label={rx.label}
                                    onClick={() => {
                                      setSelectedReactionByPost((prev) => ({ ...prev, [post.id]: rx.emoji }));
                                      if (!liked) onToggleLike(post.id);
                                      setReactionMenuId(null);
                                    }}
                                    className="grid size-9 place-items-center rounded-full text-lg transition-transform hover:scale-115 hover:bg-raised"
                                  >
                                    {rx.emoji}
                                  </button>
                                ))}
                              </m.div>
                            )}
                            </AnimatePresence>
                          </div>

                          <button
                            type="button"
                            aria-label={
                              isGuest
                                ? `Comments locked for ${post.title} — sign in to comment`
                                : `Comments for ${post.title}, ${totalComments}`
                            }
                            onClick={() => onOpenComments(post)}
                            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-muted tabular-nums transition-colors hover:bg-subtle hover:text-ink"
                          >
                            <MessageSquare className="size-[18px]" />
                            {totalComments}
                          </button>

                          <button
                            type="button"
                            title={isGuest ? 'Copy link' : 'Share or copy link'}
                            aria-label={
                              copiedPostId === post.id
                                ? `Copied link for ${post.title}`
                                : isGuest
                                ? `Copy link for ${post.title}`
                                : `Share ${post.title}`
                            }
                            onClick={() => handleShareWithFallback(post)}
                            className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2 transition-colors hover:bg-subtle ${
                              copiedPostId === post.id ? 'text-mint' : 'text-muted hover:text-ink'
                            }`}
                          >
                            <AnimatePresence mode="wait" initial={false}>
                              {copiedPostId === post.id ? (
                                <m.span
                                  key="copied"
                                  initial={{ opacity: 0, scale: 0.7 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.7 }}
                                  transition={{ duration: 0.16 }}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold"
                                >
                                  <Check className="size-[16px]" />
                                  {isGuest && <span>Copied</span>}
                                </m.span>
                              ) : isGuest ? (
                                <m.span
                                  key="copy-link"
                                  initial={{ opacity: 0, scale: 0.7 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.7 }}
                                  transition={{ duration: 0.16 }}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium"
                                >
                                  <Link2 className="size-[16px]" />
                                  <span className="hidden sm:inline">Copy link</span>
                                </m.span>
                              ) : (
                                <m.span
                                  key="share"
                                  initial={{ opacity: 0, scale: 0.7 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.7 }}
                                  transition={{ duration: 0.16 }}
                                >
                                  <Share2 className="size-[18px]" />
                                </m.span>
                              )}
                            </AnimatePresence>
                          </button>
                        </div>

                        <m.button
                          type="button"
                          whileTap={{ scale: 0.86 }}
                          transition={TACTILE_SPRING}
                          aria-label={saved ? 'Remove bookmark' : 'Bookmark post'}
                          aria-pressed={saved}
                          onClick={() => onToggleSave(post)}
                          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl transition-colors hover:bg-subtle ${
                            saved ? 'text-brand' : 'text-muted hover:text-ink'
                          }`}
                        >
                          <Bookmark className={`size-[18px] ${saved ? 'fill-current' : ''}`} />
                        </m.button>
                      </div>

                      {totalComments > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenComments(post)}
                          className="mt-1 block text-xs font-medium text-muted transition-colors hover:text-brand hover:underline"
                        >
                          View all {totalComments} comments · Open threaded sheet
                        </button>
                      )}
                    </article>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Full-size Image Lightbox */}
      <AnimatePresence>
        {lightboxImage && (
          <m.div
            role="dialog"
            aria-modal="true"
            aria-label="Project image preview"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ zIndex: 90 }}
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 flex items-center justify-center bg-black/88 p-4 backdrop-blur-md"
          >
            <button
              type="button"
              aria-label="Close image preview"
              onClick={() => setLightboxImage(null)}
              className="absolute right-4 top-4 grid size-11 place-items-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-black"
            >
              <X className="size-5" />
            </button>
            <img
              src={lightboxImage}
              alt="Enlarged project screenshot"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[86dvh] max-w-[94vw] rounded-2xl border border-white/15 object-contain shadow-2xl"
            />
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default HomeFeed;
