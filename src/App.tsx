import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { m } from 'motion/react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  Compass,
  Home,
  Inbox,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  TrendingUp,
  User,
} from 'lucide-react';
import {
  ASSETS,
  DEFAULT_PREFS,
  SEED_APPLICATIONS,
  SEED_COMMENTS,
  SEED_HUBS,
  SEED_INVITES,
  SEED_NOTICES,
  SEED_PEOPLE,
  SEED_POSTS,
  SEED_THREADS,
  VIEWER_PERSON,
  VIEWER_PROFILE,
  buildSeedCommentsNormalized,
} from './data/seed';
import { countPostComments, migrateLegacyComments } from './lib/comments';
import { computeWellbeingState } from './lib/engine';
import type {
  ApplicationStatus,
  CollabInvite,
  CommentNode,
  CommentReportReason,
  DailyRhythmBlock,
  Destination,
  NormalizedCommentsState,
  Notice,
  Person,
  Post,
  ProfileState,
  ProjectApplication,
  ProofBadge,
  Thread,
  UserPreferences,
} from './types';
import {
  ActionButton,
  LiquidGlassFilters,
  OverlapAvatar,
  Skeleton,
  ToastNotice,
  ViewErrorBoundary,
  XyeroLogo,
  glassClassName,
  useSpecularPointer,
} from './components/LiquidUI';
import { LiquidDock } from './components/LiquidDock';
import { HomeFeed } from './components/HomeFeed';
import { AnimatedBar, AnimatedNumber, NAV_SPRING, ViewTransition } from './components/MotionPrimitives';
import { ShaderBackdrop } from './components/ShaderBackdrop';
import { SpotlightCard } from './components/InteractivePrimitives';
import { CommandPalette } from './components/CommandPalette';
import { useWorkspaceData } from './hooks/useBackendData';
import { useAuthSession } from './hooks/useAuthSession';
import { workerApi } from './lib/workerApi';

// Lazy-loaded route chunks (HomeFeed remains eager for fast first paint)
const MindMatchView = lazy(() => import('./components/MindMatchView'));
const ExploreView = lazy(() => import('./components/ExploreView'));
const InboxView = lazy(() => import('./components/InboxView'));
const ProfileView = lazy(() => import('./components/ProfileView'));

function prefetchRoute(dest: Destination) {
  if (dest === 'Mind Match') void import('./components/MindMatchView');
  else if (dest === 'Explore') void import('./components/ExploreView');
  else if (dest === 'Inbox') void import('./components/InboxView');
  else if (dest === 'Profile') void import('./components/ProfileView');
}

function ViewFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading view">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-44 w-full rounded-[20px]" />
      <Skeleton className="h-44 w-full rounded-[20px]" />
    </div>
  );
}

// Lazy-loaded split modal & drawer chunks (kept out of critical entry bundle)
const CommentsSheet = lazy(() => import('./components/CommentsSheet'));
const BadgeModal = lazy(() => import('./components/modals/BadgeModal'));
const WellbeingModal = lazy(() => import('./components/modals/WellbeingModal'));
const CreatePostModal = lazy(() => import('./components/modals/CreatePostModal'));
const ProjectDetailModal = lazy(() => import('./components/modals/ProjectDetailModal'));
const SettingsModal = lazy(() => import('./components/modals/SettingsModal'));
const SavedLibraryModal = lazy(() => import('./components/modals/SavedLibraryModal'));
const NotificationsModal = lazy(() => import('./components/modals/NotificationsModal'));
const OnboardingModal = lazy(() => import('./components/modals/OnboardingModal'));
const SignInModal = lazy(() => import('./components/modals/SignInModal'));

const STORAGE_KEY = 'xyero_workspace_v1';

interface PersistedState {
  prefs: UserPreferences;
  posts: Post[];
  likedIds: string[];
  savedPostIds: string[];
  savedPersonIds: string[];
  followedIds: string[];
  hiddenPostIds: string[];
  blockedPersonIds: string[];
  joinedHubIds: string[];
  sentInviteIds: string[];
  threads: Thread[];
  invites: CollabInvite[];
  applications: ProjectApplication[];
  notices: Notice[];
  profile: ProfileState;
  commentsNormalized: NormalizedCommentsState;
  comments?: Record<string, Array<{ author: Person; text: string; time: string }>>;
}

function loadState(): PersistedState {
  const fallback: PersistedState = {
    prefs: DEFAULT_PREFS,
    posts: SEED_POSTS,
    likedIds: ['post-sentinel'],
    savedPostIds: ['post-liquid-kit'],
    savedPersonIds: ['ananya'],
    followedIds: ['ananya', 'devansh', 'mei'],
    hiddenPostIds: [],
    blockedPersonIds: [],
    joinedHubIds: ['hub-web', 'hub-ai'],
    sentInviteIds: [],
    threads: SEED_THREADS,
    invites: SEED_INVITES,
    applications: SEED_APPLICATIONS,
    notices: SEED_NOTICES,
    profile: VIEWER_PROFILE,
    commentsNormalized: buildSeedCommentsNormalized(),
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const migratedComments =
      parsed.commentsNormalized?.byId && parsed.commentsNormalized?.idsByPost
        ? parsed.commentsNormalized
        : parsed.comments
        ? migrateLegacyComments(parsed.comments)
        : fallback.commentsNormalized;
    return {
      ...fallback,
      ...parsed,
      prefs: { ...DEFAULT_PREFS, ...(parsed.prefs ?? {}) },
      profile: { ...VIEWER_PROFILE, ...(parsed.profile ?? {}) },
      commentsNormalized: migratedComments,
    };
  } catch {
    return fallback;
  }
}

// Locked 5-slot order identical across mobile LiquidDock and desktop Liquid Rail
const SIDEBAR_ITEMS: Array<{ id: Destination; label: string; icon: typeof Home }> = [
  { id: 'Home', label: 'Home', icon: Home },
  { id: 'Explore', label: 'Explore', icon: Compass },
  { id: 'Mind Match', label: 'Match', icon: Sparkles },
  { id: 'Inbox', label: 'Inbox', icon: Inbox },
  { id: 'Profile', label: 'Profile', icon: User },
];

export default function App() {
  const [state, setState] = useState<PersistedState>(loadState);
  const [active, setActive] = useState<Destination>('Home');
  const [viewingPerson, setViewingPerson] = useState<Person | null>(null);
  const [inboxInitialTab, setInboxInitialTab] = useState<'Requests' | 'Team Chats' | 'Archive'>('Requests');
  const [dockMinimized, setDockMinimized] = useState(false);
  const [dockFocusWithin, setDockFocusWithin] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [toast, setToast] = useState<{ message: string; actionLabel?: string; onAction?: () => void } | null>(null);
  const [buildingMinutes] = useState(145);
  const [scrollingMinutes] = useState(32);

  // Overlay state
  const [showCreate, setShowCreate] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showWellbeing, setShowWellbeing] = useState(false);
  const [showCommand, setShowCommand] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const [activeProject, setActiveProject] = useState<Post | null>(null);
  const [activeBadge, setActiveBadge] = useState<ProofBadge | null>(null);
  const [commentsPost, setCommentsPost] = useState<Post | null>(null);

  const auth = useAuthSession();
  const syncWarned = useRef(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const scrollAnchorY = useRef(0);
  const lastDirection = useRef<'up' | 'down' | null>(null);
  const headerSpecular = useSpecularPointer();
  const seedCommentTotals = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(SEED_COMMENTS)) out[k] = v.length;
    return out;
  }, []);

  const { prefs } = state;

  // Apply theme attribute to document root
  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
  }, [prefs.theme]);

  // Global Cmd/Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowCommand((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // On sign-out / account switch, drop all browser-local workspace state
  useEffect(() => {
    const onSignedOut = () => {
      setState(loadState());
      setActive('Home');
      setViewingPerson(null);
      setShowSaved(false);
      setShowNotifications(false);
      setCommentsPost(null);
      setActiveProject(null);
      syncWarned.current = false;
      notify('Signed out — local workspace cleared');
    };
    window.addEventListener('xyero:auth-signed-out', onSignedOut);
    return () => window.removeEventListener('xyero:auth-signed-out', onSignedOut);
  }, []);

  // Persist state cleanly to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota failures
    }
  }, [state]);

  // Directional scroll hysteresis for LiquidDock (>48px down compacts, >24px up restores)
  useEffect(() => {
    scrollAnchorY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setHeaderScrolled(y > 12);
      const docHeight = document.documentElement.scrollHeight;
      const nearTop = y <= 40;
      const nearBottom = y + window.innerHeight >= docHeight - 64;
      if (nearTop || nearBottom || dockFocusWithin) {
        setDockMinimized(false);
        scrollAnchorY.current = y;
        lastDirection.current = null;
        return;
      }

      const delta = y - scrollAnchorY.current;
      const dir = delta > 0 ? 'down' : 'up';
      if (lastDirection.current && dir !== lastDirection.current) {
        scrollAnchorY.current = y;
        lastDirection.current = dir;
        return;
      }
      lastDirection.current = dir;

      if (delta > 48) {
        setDockMinimized(true);
        scrollAnchorY.current = y;
      } else if (delta < -24) {
        setDockMinimized(false);
        scrollAnchorY.current = y;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [dockFocusWithin]);

  const notify = (
    message: string,
    options?: { actionLabel?: string; onAction?: () => void; durationMs?: number }
  ) => {
    setToast({ message, actionLabel: options?.actionLabel, onAction: options?.onAction });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(
      () => setToast(null),
      options?.durationMs ?? (options?.onAction ? 5000 : 2800)
    );
  };

  // Fire-and-forget Worker sync only when a real Supabase session exists;
  // demo mode stays fully functional offline / without auth.
  const syncWrite = (fn: () => Promise<unknown>) => {
    if (!auth.accessToken) return;
    void fn().catch((err) => {
      console.warn('[XYERO] Worker sync failed:', err);
      if (!syncWarned.current) {
        syncWarned.current = true;
        notify('Cloud sync unavailable — changes saved locally');
      }
    });
  };

  // Navigate with active-tab tap-to-top
  const navigate = (dest: Destination) => {
    if (dest === active && !viewingPerson) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setViewingPerson(null);
    setActive(dest);
    setDockMinimized(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const toggleArr = (arr: string[], id: string) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];

  const viewerPerson: Person = useMemo(
    () => ({
      ...VIEWER_PERSON,
      name: state.profile.name,
      username: state.profile.username,
      role: state.profile.role,
      bio: state.profile.bio,
      activeHours: state.profile.availabilityWindow,
      rhythm: state.profile.rhythm,
    }),
    [state.profile]
  );

  const { data: liveData } = useWorkspaceData();
  const mergedPeople = useMemo(
    () => (liveData?.source === 'supabase' && liveData.people.length > 0 ? liveData.people : SEED_PEOPLE),
    [liveData]
  );
  const mergedPosts = useMemo(() => {
    if (liveData?.source !== 'supabase' || liveData.posts.length === 0) return state.posts;
    const liveIds = new Set(liveData.posts.map((p) => p.id));
    const seedIds = new Set(SEED_POSTS.map((p) => p.id));
    const localOnly = state.posts.filter((p) => !seedIds.has(p.id) && !liveIds.has(p.id));
    return [...localOnly, ...liveData.posts];
  }, [liveData, state.posts]);

  const visiblePosts = useMemo(
    () =>
      mergedPosts.filter(
        (p) =>
          !state.hiddenPostIds.includes(p.id) &&
          !state.blockedPersonIds.includes(p.author.id)
      ),
    [mergedPosts, state.hiddenPostIds, state.blockedPersonIds]
  );

  const visiblePeople = useMemo(
    () => mergedPeople.filter((p) => !state.blockedPersonIds.includes(p.id)),
    [mergedPeople, state.blockedPersonIds]
  );

  // Hydrate authoritative server comments when a post's drawer opens (authenticated sessions).
  useEffect(() => {
    if (!auth.accessToken || !commentsPost) return;
    let active = true;
    void workerApi.listComments(commentsPost.id).then(({ items }) => {
      if (!active || items.length === 0) return;
      const directory = new Map<string, Person>(visiblePeople.map((p) => [p.id, p]));
      directory.set(viewerPerson.id, viewerPerson);
      setState((prev) => {
        const byId = { ...prev.commentsNormalized.byId };
        const ids = new Set(prev.commentsNormalized.idsByPost[commentsPost.id] ?? []);
        const added: string[] = [];
        for (const row of items) {
          if (typeof row.id !== 'string' || typeof row.body !== 'string') continue;
          const author = directory.get(String(row.author_id)) ?? {
            ...viewerPerson,
            id: String(row.author_id),
            name: 'XYERO Builder',
            username: 'builder',
          };
          const existing = byId[row.id];
          byId[row.id] = {
            id: row.id,
            postId: commentsPost.id,
            parentId: row.parent_id ? String(row.parent_id) : null,
            author: existing?.author ?? author,
            text: row.deleted ? '' : String(row.body),
            createdAt: Date.parse(String(row.created_at)) || Date.now(),
            editedAt: row.edited_at ? Date.parse(String(row.edited_at)) : undefined,
            likes: Number(row.likes_count ?? 0),
            pinned: Boolean(row.pinned),
            hidden: Boolean(row.hidden),
            deleted: Boolean(row.deleted),
            replyToHandle: row.reply_to_handle ? String(row.reply_to_handle) : undefined,
          };
          if (!ids.has(row.id)) { ids.add(row.id); added.push(row.id); }
        }
        if (!added.length) return prev;
        return {
          ...prev,
          commentsNormalized: {
            byId,
            idsByPost: { ...prev.commentsNormalized.idsByPost, [commentsPost.id]: [...ids] },
          },
        };
      });
    }).catch((err) => console.warn('[XYERO] Comment hydration failed:', err));
    return () => { active = false; };
  }, [auth.accessToken, commentsPost?.id, visiblePeople, viewerPerson]);

  const pendingInviteCount = state.invites.filter((i) => i.status === 'Pending').length;
  const unreadThreadCount = state.threads.filter((t) => t.unread && t.status !== 'blocked').length;
  const unreadInboxCount = pendingInviteCount + unreadThreadCount;
  const unreadNoticeCount = state.notices.filter((n) => n.unread).length;
  const wellbeing = computeWellbeingState(buildingMinutes, scrollingMinutes, prefs.dailyLimitHours);

  const showRightRail = active === 'Home';

  // Delta comment count beyond seed baseline for local/seed posts only;
  // live Supabase posts already carry authoritative server commentCount.
  const commentCounts = useMemo(() => {
    const out: Record<string, number> = {};
    const liveIds = new Set(liveData?.posts.map((p) => p.id) ?? []);
    for (const post of state.posts) {
      if (liveIds.has(post.id)) continue;
      const visibleNow = countPostComments(state.commentsNormalized, post.id, state.blockedPersonIds);
      const base = seedCommentTotals[post.id] ?? 0;
      out[post.id] = Math.max(0, visibleNow - base);
    }
    return out;
  }, [state.posts, state.commentsNormalized, state.blockedPersonIds, seedCommentTotals, liveData]);

  // Handlers
  const handleSendCollabRequest = (person: Person) => {
    if (state.sentInviteIds.includes(person.id)) return;
    setState((prev) => ({
      ...prev,
      sentInviteIds: [...prev.sentInviteIds, person.id],
      invites: [
        {
          id: `inv-${Date.now()}`,
          person,
          projectPid: '#XY-604812',
          projectTitle: 'PulseGrid / Spring Collaboration',
          role: 'Core Collaborator',
          message: 'Matched with high schedule overlap via Mind Match.',
          status: 'Pending',
          direction: 'outgoing',
          stamp: Date.now(),
        },
        ...prev.invites,
      ],
    }));
    notify(`Collaboration request sent to ${person.name}`);
  };

  const handleApplyToProject = (post: Post, role: string, pitch: string) => {
    const exists = state.applications.some(
      (a) => a.projectId === post.id && a.direction === 'outgoing'
    );
    if (exists) return;
    const app: ProjectApplication = {
      id: `app-${Date.now()}`,
      projectId: post.id,
      projectPid: post.projectPid,
      projectTitle: post.title,
      applicant: viewerPerson,
      role,
      message: pitch,
      status: 'New Applications',
      direction: 'outgoing',
      stamp: Date.now(),
    };
    setState((prev) => ({ ...prev, applications: [app, ...prev.applications] }));
    setActiveProject(null);
    notify(`Applied for ${role} on ${post.projectPid}`);
  };

  const handleUpdateApplication = (id: string, status: ApplicationStatus) => {
    const target = state.applications.find((a) => a.id === id);
    if (auth.accessToken && target) {
      syncWrite(() =>
        status === 'Accepted'
          ? workerApi.acceptApplication(id, target.role, auth.accessToken)
          : status === 'Shortlisted' || status === 'Declined'
          ? workerApi.decideApplication(id, status, auth.accessToken)
          : Promise.resolve({ ok: true })
      );
    }
    setState((prev) => {
      const target = prev.applications.find((a) => a.id === id);
      const nextApps = prev.applications.map((a) => (a.id === id ? { ...a, status } : a));
      const nextPosts =
        status === 'Accepted' && target
          ? prev.posts.map((p) =>
              p.id !== target.projectId
                ? p
                : {
                    ...p,
                    roles: p.roles.map((r) =>
                      r.name === target.role && r.filled < r.capacity
                        ? { ...r, filled: r.filled + 1 }
                        : r
                    ),
                  }
            )
          : prev.posts;
      return { ...prev, applications: nextApps, posts: nextPosts };
    });
    notify(`Application ${status.toLowerCase()}`);
  };

  const handleSendMessage = (personId: string, text: string, attachment?: string) => {
    setState((prev) => ({
      ...prev,
      threads: prev.threads.map((t) =>
        t.person.id === personId
          ? {
              ...t,
              unread: false,
              messages: [
                ...t.messages,
                { id: `msg-${Date.now()}`, text, attachment, mine: true, stamp: Date.now() },
              ],
            }
          : t
      ),
    }));
  };

  const handleSharePost = async (post: Post) => {
    const shareText = `${post.title} (${post.projectPid}) — ${post.description}`;
    try {
      await navigator.clipboard.writeText(shareText);
      notify(`Copied ${post.projectPid} link summary`);
    } catch {
      notify(`Ready to share ${post.projectPid}`);
    }
  };

  // Normalized Comment Handlers
  const handleCommitComment = async (comment: CommentNode) => {
    if (auth.accessToken) {
      await workerApi.postComment(
        {
          client_id: comment.id,
          listing_id: comment.postId,
          parent_id: comment.parentId,
          body: comment.text,
          reply_to_handle: comment.replyToHandle,
        },
        auth.accessToken
      );
    } else {
      // Brief micro-latency simulates a server round-trip so useOptimistic shows cleanly in demo mode
      await new Promise((resolve) => setTimeout(resolve, 260));
    }
    setState((prev) => {
      if (prev.commentsNormalized.byId[comment.id]) return prev;
      const existingIds = prev.commentsNormalized.idsByPost[comment.postId] ?? [];
      return {
        ...prev,
        commentsNormalized: {
          byId: { ...prev.commentsNormalized.byId, [comment.id]: comment },
          idsByPost: {
            ...prev.commentsNormalized.idsByPost,
            [comment.postId]: [...existingIds, comment.id],
          },
        },
      };
    });
  };

  const handleEditComment = (id: string, nextText: string) => {
    setState((prev) => {
      const target = prev.commentsNormalized.byId[id];
      if (!target) return prev;
      return {
        ...prev,
        commentsNormalized: {
          ...prev.commentsNormalized,
          byId: {
            ...prev.commentsNormalized.byId,
            [id]: { ...target, text: nextText, editedAt: Date.now() },
          },
        },
      };
    });
    notify('Comment updated');
  };

  const handleDeleteComment = (id: string, hasReplies: boolean) => {
    const snapshot = state.commentsNormalized.byId[id];
    if (!snapshot) return;

    if (hasReplies) {
      setState((prev) => ({
        ...prev,
        commentsNormalized: {
          ...prev.commentsNormalized,
          byId: {
            ...prev.commentsNormalized.byId,
            [id]: { ...snapshot, deleted: true, text: '' },
          },
        },
      }));
      notify('Comment replaced with placeholder to preserve replies');
      return;
    }

    setState((prev) => {
      const nextById = { ...prev.commentsNormalized.byId };
      delete nextById[id];
      const nextPostIds = (prev.commentsNormalized.idsByPost[snapshot.postId] ?? []).filter(
        (cid) => cid !== id
      );
      return {
        ...prev,
        commentsNormalized: {
          byId: nextById,
          idsByPost: {
            ...prev.commentsNormalized.idsByPost,
            [snapshot.postId]: nextPostIds,
          },
        },
      };
    });

    notify('Comment deleted', {
      actionLabel: 'Undo',
      durationMs: 5000,
      onAction: () => {
        setState((prev) => {
          const existing = prev.commentsNormalized.idsByPost[snapshot.postId] ?? [];
          if (existing.includes(snapshot.id)) return prev;
          return {
            ...prev,
            commentsNormalized: {
              byId: { ...prev.commentsNormalized.byId, [snapshot.id]: snapshot },
              idsByPost: {
                ...prev.commentsNormalized.idsByPost,
                [snapshot.postId]: [...existing, snapshot.id],
              },
            },
          };
        });
        notify('Comment restored');
      },
    });
  };

  const handleToggleLikeComment = (id: string) => {
    setState((prev) => {
      const target = prev.commentsNormalized.byId[id];
      if (!target) return prev;
      const nextLiked = !target.likedByMe;
      return {
        ...prev,
        commentsNormalized: {
          ...prev.commentsNormalized,
          byId: {
            ...prev.commentsNormalized.byId,
            [id]: {
              ...target,
              likedByMe: nextLiked,
              likes: Math.max(0, target.likes + (nextLiked ? 1 : -1)),
            },
          },
        },
      };
    });
  };

  const handleTogglePinComment = (_postId: string, id: string) => {
    setState((prev) => {
      const target = prev.commentsNormalized.byId[id];
      if (!target) return prev;
      return {
        ...prev,
        commentsNormalized: {
          ...prev.commentsNormalized,
          byId: {
            ...prev.commentsNormalized.byId,
            [id]: { ...target, pinned: !target.pinned },
          },
        },
      };
    });
  };

  const handleToggleReactionComment = (id: string, emoji: string) => {
    setState((prev) => {
      const target = prev.commentsNormalized.byId[id];
      if (!target) return prev;
      const myReactions = new Set(target.myReactions ?? []);
      const reactions = { ...(target.reactions ?? {}) };
      if (myReactions.has(emoji)) {
        myReactions.delete(emoji);
        reactions[emoji] = Math.max(0, (reactions[emoji] ?? 1) - 1);
      } else {
        myReactions.add(emoji);
        reactions[emoji] = (reactions[emoji] ?? 0) + 1;
      }
      return {
        ...prev,
        commentsNormalized: {
          ...prev.commentsNormalized,
          byId: {
            ...prev.commentsNormalized.byId,
            [id]: { ...target, reactions, myReactions: Array.from(myReactions) },
          },
        },
      };
    });
  };

  const handleReportComment = (comment: CommentNode, reason: CommentReportReason) => {
    setState((prev) => {
      const target = prev.commentsNormalized.byId[comment.id];
      if (!target) return prev;
      return {
        ...prev,
        commentsNormalized: {
          ...prev.commentsNormalized,
          byId: {
            ...prev.commentsNormalized.byId,
            [comment.id]: { ...target, hidden: true },
          },
        },
      };
    });
    notify(`Reported (${reason}) · hidden locally`, {
      actionLabel: `Block @${comment.author.username}`,
      durationMs: 6000,
      onAction: () => {
        setState((prev) => ({
          ...prev,
          blockedPersonIds: [...new Set([...prev.blockedPersonIds, comment.author.id])],
        }));
        notify(`Blocked ${comment.author.name}`);
      },
    });
  };

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(loadState());
    setShowSettings(false);
    setActive('Home');
    setViewingPerson(null);
    notify('Demo workspace restored');
  };

  return (
    <div className="relative min-h-dvh bg-canvas text-ink">
      <LiquidGlassFilters />

      {/* Subtle Ambient Backdrop Orbs behind floating chrome */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="ambient-orb-a absolute -left-24 top-12 size-[460px] rounded-full opacity-30 dark:opacity-22"
          style={{
            background: 'radial-gradient(circle, rgba(129, 140, 248, 0.30) 0%, transparent 70%)',
          }}
        />
        <div
          className="ambient-orb-b absolute -right-28 top-[30%] size-[500px] rounded-full opacity-26 dark:opacity-18"
          style={{
            background: 'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, transparent 70%)',
          }}
        />
        <div
          className="ambient-orb-c absolute bottom-0 left-[32%] size-[420px] rounded-full opacity-20 dark:opacity-16"
          style={{
            background: 'radial-gradient(circle, rgba(129, 140, 248, 0.22) 0%, transparent 70%)',
          }}
        />
      </div>

      {/* Non-interactive progressive blur scrim beneath LiquidDock */}
      <div
        aria-hidden="true"
        style={{ zIndex: 'var(--z-scroll-edge)' as unknown as number }}
        className="scroll-edge-bottom pointer-events-none fixed inset-x-0 bottom-0 h-[72px] lg:hidden"
      />

      {/* Sticky Liquid Glass Top Bar (Clean 3-zone contract) */}
      <header
        onPointerMove={headerSpecular.onPointerMove}
        style={{ zIndex: 'var(--z-sticky)' as unknown as number }}
        className={`specular-sheen sticky top-0 border-b pt-[env(safe-area-inset-top)] transition-shadow duration-200 ${glassClassName(
          prefs.glassStyle,
          prefs.reducedTransparency,
          false
        )} rounded-none border-x-0 border-t-0 ${
          headerScrolled
            ? 'border-line-strong/60 shadow-[0_8px_24px_-14px_rgba(0,0,0,0.45)]'
            : 'border-line shadow-none'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            aria-label="XYERO home"
            onClick={() => navigate('Home')}
            className="flex min-h-11 items-center rounded-xl transition-opacity hover:opacity-85 whitespace-nowrap shrink-0"
          >
            <XyeroLogo />
          </button>

          <button
            type="button"
            onClick={() => setShowCommand(true)}
            aria-label="Open command palette (Ctrl+K)"
            className="hidden h-10 w-full max-w-[420px] items-center gap-2.5 rounded-full border border-line bg-subtle px-4 text-left text-sm text-muted transition-all duration-150 hover:border-line-strong hover:bg-panel hover:text-ink lg:flex"
          >
            <Sparkles className="size-4 shrink-0 text-brand" />
            <span className="truncate">Find teammates, skills, or open projects…</span>
            <kbd className="ml-auto rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
              ⌘K
            </kbd>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label={`Switch to ${prefs.theme === 'dark' ? 'light' : 'dark'} mode`}
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  prefs: { ...prev.prefs, theme: prev.prefs.theme === 'dark' ? 'light' : 'dark' },
                }))
              }
              className="grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              {prefs.theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
            <button
              type="button"
              aria-label={unreadNoticeCount ? `Notifications, ${unreadNoticeCount} unread` : 'Notifications'}
              onClick={() => setShowNotifications(true)}
              className="relative grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <Bell className="size-[18px]" />
              {unreadNoticeCount > 0 && (
                <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-danger ring-2 ring-panel" />
              )}
            </button>
            {auth.configured && (
              auth.session ? (
                <button
                  type="button"
                  onClick={() => void auth.signOut().catch(() => notify('Sign out failed'))}
                  title={auth.session.user.email ?? auth.userId ?? 'Signed in'}
                  className="min-h-10 rounded-xl border border-line bg-subtle px-3 text-xs font-semibold text-ink transition-colors hover:border-line-strong"
                >
                  Sign out
                </button>
              ) : (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowSignIn(true)}
                >
                  Sign in
                </ActionButton>
              )
            )}
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => setShowCreate(true)}
              className="ml-1"
            >
              <Plus className="size-4" />
              <span className="hidden sm:inline">Create</span>
            </ActionButton>
          </div>
        </div>
      </header>

      {/* Main Responsive Multi-Column Shell (reserves bottom clearance for 62px LiquidDock) */}
      <div
        className={`relative z-10 mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:grid-cols-[232px_minmax(0,1fr)] lg:pb-14 lg:px-8 lg:pt-8 ${
          showRightRail ? 'xl:grid-cols-[232px_minmax(0,1fr)_316px]' : ''
        }`}
      >
        {/* Left Floating Liquid Rail (Desktop >=1024px — identical 5-slot order) */}
        <aside aria-label="Workspace sidebar" className="hidden lg:block">
          <div className="sticky top-24 flex flex-col gap-6">
            <nav aria-label="Primary desktop navigation">
              <ul className="space-y-1">
                {SIDEBAR_ITEMS.map(({ id, label, icon: Icon }) => {
                  const isCurrent = active === id && !viewingPerson;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-current={isCurrent ? 'page' : undefined}
                        aria-label={
                          id === 'Inbox' && unreadInboxCount > 0
                            ? `${label}, ${unreadInboxCount} unread`
                            : label
                        }
                        onPointerEnter={() => prefetchRoute(id)}
                        onFocus={() => prefetchRoute(id)}
                        onClick={() => navigate(id)}
                        className={`relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm transition-colors duration-150 ${
                          isCurrent
                            ? 'text-brand font-semibold'
                            : 'text-muted font-medium hover:bg-subtle hover:text-ink'
                        }`}
                      >
                        {isCurrent && (
                          <m.span
                            layoutId="xyero-sidebar-pill"
                            transition={NAV_SPRING}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-xl bg-action/14 ring-1 ring-action/30"
                          />
                        )}
                        <Icon className="relative z-10 size-[18px]" strokeWidth={isCurrent ? 2.3 : 1.8} />
                        <span className="relative z-10">{label}</span>
                        {id === 'Inbox' && unreadInboxCount > 0 && (
                          <span aria-hidden="true" className="relative z-10 ml-auto font-mono text-[11px] font-bold text-danger tabular-nums">
                            {unreadInboxCount}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="space-y-1 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setShowSaved(true)}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                <Bookmark className="size-[18px]" />
                <span>Saved Library</span>
                <span className="ml-auto font-mono text-xs tabular-nums">
                  {state.savedPostIds.length + state.savedPersonIds.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowSettings(true)}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                <Settings className="size-[18px]" />
                <span>Glass &amp; Privacy</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('Profile')}
              className="surface-card surface-card-interactive flex items-center gap-3 rounded-2xl p-3 text-left"
            >
              <OverlapAvatar
                src={viewerPerson.photo}
                name={viewerPerson.name}
                size={38}
                overlapScore={100}
                showRing
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-ink">{viewerPerson.name}</p>
                <p className="truncate text-xs text-muted">@{viewerPerson.username} · {viewerPerson.domain}</p>
              </div>
            </button>
          </div>
        </aside>

        {/* Primary Screen Outlet (lazy routes with ErrorBoundary + Suspense + ViewTransition) */}
        <main className="min-w-0">
          <ViewErrorBoundary label={active}>
            <Suspense fallback={<ViewFallback />}>
              <ViewTransition transitionKey={viewingPerson ? `person-${viewingPerson.id}` : active}>
              {viewingPerson ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setViewingPerson(null)}
                className="text-sm font-semibold text-brand hover:underline"
              >
                ← Back to {active}
              </button>
              <ProfileView
                profile={{
                  ...state.profile,
                  rhythm: viewingPerson.rhythm ?? state.profile.rhythm,
                }}
                isViewer={false}
                personOverride={viewingPerson}
                buildingMinutes={buildingMinutes}
                scrollingMinutes={scrollingMinutes}
                dailyLimitHours={prefs.dailyLimitHours}
                onSaveRhythm={() => {}}
                onOpenSettings={() => setShowSettings(true)}
                onOpenWellbeingModal={() => setShowWellbeing(true)}
                onOpenSaved={() => setShowSaved(true)}
                onOpenOnboarding={() => setShowOnboarding(true)}
                onSelectBadge={setActiveBadge}
                onSendRequest={handleSendCollabRequest}
                requestSent={state.sentInviteIds.includes(viewingPerson.id)}
                savedCount={state.savedPostIds.length + state.savedPersonIds.length}
              />
            </div>
          ) : active === 'Home' ? (
            <HomeFeed
              posts={visiblePosts}
              likedIds={state.likedIds}
              savedIds={state.savedPostIds}
              followedIds={state.followedIds}
              appliedPostIds={state.applications.filter((a) => a.direction === 'outgoing').map((a) => a.projectId)}
              commentCounts={commentCounts}
              viewerId={viewerPerson.id}
              onToggleLike={(id) => {
                setState((prev) => ({ ...prev, likedIds: toggleArr(prev.likedIds, id) }));
                syncWrite(() => workerApi.toggleReaction(id, 'like', auth.accessToken));
              }}
              onToggleSave={(post) => {
                setState((prev) => ({ ...prev, savedPostIds: toggleArr(prev.savedPostIds, post.id) }));
                syncWrite(() => workerApi.toggleSave('listing', post.id, auth.accessToken));
                notify(state.savedPostIds.includes(post.id) ? 'Removed from saved' : `Saved ${post.projectPid}`);
              }}
              onOpenProject={setActiveProject}
              onRequestJoin={setActiveProject}
              onManageProject={() => {
                setInboxInitialTab('Requests');
                navigate('Inbox');
              }}
              onOpenComments={setCommentsPost}
              onSharePost={handleSharePost}
              onOpenPerson={(p) => (p.id === viewerPerson.id ? navigate('Profile') : setViewingPerson(p))}
              onReportPost={(post) => {
                setState((prev) => ({ ...prev, hiddenPostIds: [...prev.hiddenPostIds, post.id] }));
                syncWrite(() =>
                  workerApi.report(
                    { entity_type: 'listing', entity_id: post.id, reason_code: 'User report', priority: 'standard' },
                    auth.accessToken
                  )
                );
                notify(`Reported ${post.projectPid} · hidden locally, queued for review`);
              }}
              onBlockUser={(person) => {
                setState((prev) => ({
                  ...prev,
                  blockedPersonIds: [...new Set([...prev.blockedPersonIds, person.id])],
                }));
                notify(`Blocked ${person.name}`);
              }}
              onHidePost={(id) => {
                setState((prev) => ({ ...prev, hiddenPostIds: [...prev.hiddenPostIds, id] }));
                notify('Hidden from your feed');
              }}
              onOpenCreate={() => setShowCreate(true)}
            />
          ) : active === 'Mind Match' ? (
            <MindMatchView
              people={visiblePeople}
              posts={visiblePosts}
              viewerWindow={state.profile.availabilityWindow}
              savedPersonIds={state.savedPersonIds}
              sentInviteIds={state.sentInviteIds}
              glassStyle={prefs.glassStyle}
              reducedTransparency={prefs.reducedTransparency}
              onToggleSavePerson={(person) => {
                setState((prev) => ({
                  ...prev,
                  savedPersonIds: toggleArr(prev.savedPersonIds, person.id),
                }));
                syncWrite(() => workerApi.toggleSave('profile', person.id, auth.accessToken));
                notify(state.savedPersonIds.includes(person.id) ? 'Removed saved builder' : `Saved ${person.name}`);
              }}
              onOpenPerson={setViewingPerson}
              onSendRequest={handleSendCollabRequest}
              onOpenProject={setActiveProject}
            />
          ) : active === 'Explore' ? (
            <ExploreView
              campusScope={prefs.campusScope}
              onCampusScopeChange={(campusScope) =>
                setState((prev) => ({ ...prev, prefs: { ...prev.prefs, campusScope } }))
              }
              posts={visiblePosts}
              people={visiblePeople}
              joinedHubIds={state.joinedHubIds}
              followedIds={state.followedIds}
              onToggleHub={(id) => {
                setState((prev) => ({ ...prev, joinedHubIds: toggleArr(prev.joinedHubIds, id) }));
                notify(state.joinedHubIds.includes(id) ? 'Left hub' : 'Joined hub');
              }}
              onToggleFollow={(id) => {
                setState((prev) => ({ ...prev, followedIds: toggleArr(prev.followedIds, id) }));
                syncWrite(() => workerApi.toggleFollow(id, auth.accessToken));
              }}
              onOpenProject={setActiveProject}
              onOpenPerson={setViewingPerson}
            />
          ) : active === 'Inbox' ? (
            <InboxView
              threads={state.threads}
              invites={state.invites}
              applications={state.applications}
              initialTab={inboxInitialTab}
              onRespondInvite={(id, accepted) => {
                setState((prev) => ({
                  ...prev,
                  invites: prev.invites.map((i) =>
                    i.id === id ? { ...i, status: accepted ? 'Accepted' : 'Declined' } : i
                  ),
                }));
                notify(accepted ? 'Invitation accepted' : 'Invitation declined');
              }}
              onUpdateApplication={handleUpdateApplication}
              onSendMessage={handleSendMessage}
              onAcceptThread={(personId) => {
                setState((prev) => ({
                  ...prev,
                  threads: prev.threads.map((t) =>
                    t.person.id === personId ? { ...t, status: 'connected', unread: false } : t
                  ),
                }));
                notify('Conversation unlocked');
              }}
              onDeclineThread={(personId) => {
                setState((prev) => ({
                  ...prev,
                  threads: prev.threads.filter((t) => t.person.id !== personId),
                }));
                notify('Request declined');
              }}
              onBlockThread={(personId) => {
                setState((prev) => ({
                  ...prev,
                  blockedPersonIds: [...new Set([...prev.blockedPersonIds, personId])],
                  threads: prev.threads.map((t) =>
                    t.person.id === personId ? { ...t, status: 'blocked', unread: false } : t
                  ),
                }));
                notify('User blocked');
              }}
              onUnblockThread={(personId) => {
                setState((prev) => ({
                  ...prev,
                  blockedPersonIds: prev.blockedPersonIds.filter((id) => id !== personId),
                  threads: prev.threads.map((t) =>
                    t.person.id === personId ? { ...t, status: 'connected' } : t
                  ),
                }));
                notify('User unblocked');
              }}
              onOpenPerson={setViewingPerson}
              onOpenProjectByPid={(pid) => {
                const match = state.posts.find((p) => p.projectPid === pid);
                if (match) setActiveProject(match);
              }}
            />
          ) : (
            <ProfileView
              profile={state.profile}
              isViewer
              buildingMinutes={buildingMinutes}
              scrollingMinutes={scrollingMinutes}
              dailyLimitHours={prefs.dailyLimitHours}
              onSaveRhythm={(rhythm: DailyRhythmBlock[]) => {
                setState((prev) => ({ ...prev, profile: { ...prev.profile, rhythm } }));
                notify('Daily Rhythm updated');
              }}
              onOpenSettings={() => setShowSettings(true)}
              onOpenWellbeingModal={() => setShowWellbeing(true)}
              onOpenSaved={() => setShowSaved(true)}
              onOpenOnboarding={() => setShowOnboarding(true)}
              onSelectBadge={setActiveBadge}
              savedCount={state.savedPostIds.length + state.savedPersonIds.length}
            />
          )}
              </ViewTransition>
            </Suspense>
          </ViewErrorBoundary>
        </main>

        {/* Contextual Right Rail (Desktop 1280px+) */}
        {showRightRail && (
          <aside aria-label="Discovery rail" className="hidden xl:block">
            <div className="sticky top-24 space-y-5">
              <div className="group relative overflow-hidden rounded-2xl border border-line-strong bg-[#0B0E14] p-5 text-white">
                <ShaderBackdrop
                  colors={['#0B0E14', '#1E1B4B', '#4F46E5', '#0EA5E9']}
                  speed={0.18}
                  distortion={0.55}
                  swirl={0.35}
                  opacity={0.72}
                  disabled={prefs.reducedTransparency || prefs.glassStyle === 'Solid'}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/90 via-[#0B0E14]/45 to-[#0B0E14]/25" />
                <div className="relative z-10 space-y-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#A5B4FC]">
                    <Sparkles className="size-3.5" /> Mind Match Hybrid
                  </span>
                  <h2 className="font-display text-xl font-bold leading-snug tracking-tight">
                    Find your next build partner.
                  </h2>
                  <p className="text-xs leading-relaxed text-[#CBD5E1]">
                    Match by skills, schedule overlap, and verified proof — never by vanity metrics.
                  </p>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('Mind Match')}
                  >
                    Launch Match <ArrowRight className="size-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </ActionButton>
                </div>
              </div>

              <SpotlightCard className="surface-card rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="size-4 text-brand" />
                  <h2 className="font-display text-sm font-bold text-ink">Active Anchor Hubs</h2>
                </div>
                <div className="divide-y divide-line">
                  {SEED_HUBS.slice(0, 3).map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => navigate('Explore')}
                      className="flex w-full items-center justify-between py-2.5 text-left transition-colors hover:text-brand"
                    >
                      <span className="text-sm font-semibold text-ink">{hub.name}</span>
                      <span className="font-mono text-xs text-muted tabular-nums">
                        {hub.activeRequests} open
                      </span>
                    </button>
                  ))}
                </div>
              </SpotlightCard>

              <div className="surface-card rounded-2xl p-4 space-y-3">
                <h2 className="font-display text-sm font-bold text-ink">Schedule Overlap Tonight</h2>
                <div className="space-y-2.5">
                  {visiblePeople.slice(0, 3).map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => setViewingPerson(person)}
                      className="flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors hover:bg-subtle"
                    >
                      <OverlapAvatar
                        src={person.photo}
                        name={person.name}
                        size={36}
                        overlapScore={person.overlapScore}
                        showRing
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-xs font-bold text-ink">{person.name}</p>
                        <p className="truncate text-[11px] text-muted">{person.availabilityWindow}</p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-mint tabular-nums">
                        <AnimatedNumber value={person.overlapScore} suffix="%" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="surface-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-ink">Wellbeing Pace</span>
                  <span className="font-mono text-xs text-mint tabular-nums">
                    <AnimatedNumber value={wellbeing.totalHours} decimals={1} suffix="h" /> / {wellbeing.limitHours}h
                  </span>
                </div>
                <AnimatedBar
                  pct={Math.min(100, (wellbeing.totalHours / wellbeing.limitHours) * 100)}
                  colorClass="bg-gradient-to-r from-mint to-action"
                  heightClass="h-2"
                  label="Daily wellbeing pace"
                />
                <div className="flex items-center justify-between text-[11px] text-muted">
                  <span>{wellbeing.buildingMinutes}m building</span>
                  <button
                    type="button"
                    onClick={() => setShowWellbeing(true)}
                    className="font-semibold text-brand hover:underline"
                  >
                    8h overlay
                  </button>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Unified 5-Slot WCAG 2.2 AA Floating Liquid Glass Bottom Dock */}
      <LiquidDock
        active={active}
        onSelect={navigate}
        onPrefetch={prefetchRoute}
        onFocusWithinChange={setDockFocusWithin}
        glassStyle={prefs.glassStyle}
        reducedTransparency={prefs.reducedTransparency}
        compactDock={prefs.compactDock}
        minimized={dockMinimized && !dockFocusWithin}
        unreadInboxCount={unreadInboxCount}
      />

      {/* Toast Notifications (with optional Undo / Block quick action) */}
      <ToastNotice
        message={toast?.message ?? ''}
        glassStyle={prefs.glassStyle}
        reducedTransparency={prefs.reducedTransparency}
        actionLabel={toast?.actionLabel}
        onAction={toast?.onAction}
      />

      {/* Global Command Palette (⌘K / Ctrl+K) */}
      <CommandPalette
        open={showCommand}
        theme={prefs.theme}
        people={visiblePeople}
        posts={visiblePosts}
        onClose={() => setShowCommand(false)}
        onNavigate={navigate}
        onOpenPerson={(p) => (p.id === viewerPerson.id ? navigate('Profile') : setViewingPerson(p))}
        onOpenProject={setActiveProject}
        onToggleTheme={() =>
          setState((prev) => ({
            ...prev,
            prefs: { ...prev.prefs, theme: prev.prefs.theme === 'dark' ? 'light' : 'dark' },
          }))
        }
        onOpenCreate={() => setShowCreate(true)}
        onOpenSettings={() => setShowSettings(true)}
        onOpenWellbeing={() => setShowWellbeing(true)}
      />

      {/* Lazy-Loaded Split Modals & Bottom Sheets */}
      <ViewErrorBoundary label="overlay">
        <Suspense fallback={null}>
          {showCreate && (
            <CreatePostModal
              author={viewerPerson}
              prefs={prefs}
              onClose={() => setShowCreate(false)}
              onPublish={(post) => {
                if (auth.accessToken) {
                  void workerApi.createProject(
                    {
                      title: post.title,
                      description: post.description,
                      topic: post.topic,
                      category: post.category,
                      mode: post.mode,
                      commitment: post.commitment,
                      tags: post.tags,
                      roles_json: post.roles.map((r) => ({ name: r.name, capacity: r.capacity, filled: 0 })),
                      links_json: post.links ?? [],
                      cover_image: post.coverImage,
                      cover_title: post.coverTitle,
                      cover_subtitle: post.coverSubtitle,
                      is_sgi_labelled: Boolean(post.isSgiLabelled),
                    },
                    auth.accessToken
                  ).then(({ project }) => {
                    const mapped: Post = {
                      ...post,
                      id: project.id,
                      projectPid: project.project_pid,
                      isSgiLabelled: Boolean(project.is_sgi_labelled),
                      createdAt: Date.parse(project.created_at) || Date.now(),
                      timeAgo: 'Just now',
                    };
                    setState((prev) => ({ ...prev, posts: [mapped, ...prev.posts.filter((p) => p.id !== post.id)] }));
                    setShowCreate(false);
                    navigate('Home');
                    notify(`Published ${mapped.projectPid} to feed`);
                  }).catch((err) => {
                    console.warn('[XYERO] Server project creation failed:', err);
                    notify('Could not publish to server — try again');
                  });
                } else {
                  setState((prev) => ({ ...prev, posts: [post, ...prev.posts] }));
                  setShowCreate(false);
                  navigate('Home');
                  notify(`Published ${post.projectPid} locally (sign in to sync)`);
                }
              }}
            />
          )}

          {activeProject && (
            <ProjectDetailModal
              post={activeProject}
              viewerId={viewerPerson.id}
              alreadyApplied={state.applications.some(
                (a) => a.projectId === activeProject.id && a.direction === 'outgoing'
              )}
              prefs={prefs}
              onClose={() => setActiveProject(null)}
              onApply={handleApplyToProject}
            />
          )}

          {activeBadge && (
            <BadgeModal
              badge={activeBadge}
              prefs={prefs}
              onClose={() => setActiveBadge(null)}
            />
          )}

          {showWellbeing && (
            <WellbeingModal
              totalHours={8}
              buildingMinutes={390}
              scrollingMinutes={90}
              prefs={prefs}
              onClose={() => {
                setShowWellbeing(false);
                notify('Paused session — take care offline!');
              }}
              onContinueSprint={() => {
                setShowWellbeing(false);
                notify('Hackathon sprint mode active');
              }}
            />
          )}

          {showSettings && (
            <SettingsModal
              prefs={prefs}
              onChange={(next) => setState((prev) => ({ ...prev, prefs: next }))}
              onClose={() => setShowSettings(false)}
              onResetDemo={handleResetDemo}
              onPreviewWellbeing={() => setShowWellbeing(true)}
              onDeleteAccount={() => {
                localStorage.removeItem(STORAGE_KEY);
                setState(loadState());
                setShowSettings(false);
                notify('Account & local data permanently cleared');
              }}
            />
          )}

          {showSaved && (
            <SavedLibraryModal
              savedPosts={state.posts.filter((p) => state.savedPostIds.includes(p.id))}
              savedPeople={mergedPeople.filter((p) => state.savedPersonIds.includes(p.id))}
              prefs={prefs}
              onClose={() => setShowSaved(false)}
              onOpenProject={setActiveProject}
              onUnsavePost={(id) =>
                setState((prev) => ({
                  ...prev,
                  savedPostIds: prev.savedPostIds.filter((x) => x !== id),
                }))
              }
              onUnsavePerson={(id) =>
                setState((prev) => ({
                  ...prev,
                  savedPersonIds: prev.savedPersonIds.filter((x) => x !== id),
                }))
              }
            />
          )}

          {showNotifications && (
            <NotificationsModal
              notices={state.notices}
              prefs={prefs}
              onClose={() => setShowNotifications(false)}
              onReadAll={() =>
                setState((prev) => ({
                  ...prev,
                  notices: prev.notices.map((n) => ({ ...n, unread: false })),
                }))
              }
              onOpenNotice={(n) => {
                setState((prev) => ({
                  ...prev,
                  notices: prev.notices.map((item) =>
                    item.id === n.id ? { ...item, unread: false } : item
                  ),
                }));
                setShowNotifications(false);
                if (n.target === 'inbox' || n.target === 'applications') {
                  setInboxInitialTab(n.target === 'applications' ? 'Requests' : 'Team Chats');
                  navigate('Inbox');
                } else if (n.target === 'project' && n.refId) {
                  const p = state.posts.find((x) => x.id === n.refId);
                  if (p) setActiveProject(p);
                }
              }}
            />
          )}

          {commentsPost && (
            <CommentsSheet
              open={Boolean(commentsPost)}
              post={commentsPost}
              viewer={viewerPerson}
              people={visiblePeople}
              commentsState={state.commentsNormalized}
              followedIds={state.followedIds}
              blockedIds={state.blockedPersonIds}
              prefs={prefs}
              onClose={() => setCommentsPost(null)}
              onCommitComment={handleCommitComment}
              onEditComment={handleEditComment}
              onDeleteComment={handleDeleteComment}
              onToggleLikeComment={handleToggleLikeComment}
              onTogglePinComment={handleTogglePinComment}
              onToggleReactionComment={handleToggleReactionComment}
              onReportComment={handleReportComment}
              onBlockUser={(person) => {
                setState((prev) => ({
                  ...prev,
                  blockedPersonIds: [...new Set([...prev.blockedPersonIds, person.id])],
                }));
                notify(`Blocked ${person.name}`);
              }}
            />
          )}

          {showSignIn && (
            <SignInModal
              prefs={prefs}
              onClose={() => setShowSignIn(false)}
              onSignInWithGoogle={auth.signInWithGoogle}
              onSendEmailCode={auth.requestBrevoCode}
              onVerifyEmailCode={auth.verifyBrevoCode}
            />
          )}

          {showOnboarding && (
            <OnboardingModal
              prefs={prefs}
              onClose={() => setShowOnboarding(false)}
              onComplete={(role, availabilityWindow) => {
                setState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, role, availabilityWindow },
                }));
                setShowOnboarding(false);
                notify('Builder profile updated');
              }}
            />
          )}
        </Suspense>
      </ViewErrorBoundary>
    </div>
  );
}
