import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m, useMotionValueEvent, useScroll, useSpring } from 'motion/react';
import {
  ArrowRight,
  ArrowUp,
  Bell,
  Bookmark,
  Compass,
  Home,
  Inbox,
  Lock,
  Moon,
  Plus,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  TrendingUp,
  User,
} from 'lucide-react';
import {
  ASSETS,
  DEFAULT_CONSENT,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PREFS,
  SEED_APPLICATIONS,
  SEED_COMMENTS,
  SEED_EVENTS,
  SEED_HUBS,
  SEED_INVITES,
  SEED_MODERATION_AUDIT,
  SEED_MODERATION_QUEUE,
  SEED_NOTICES,
  SEED_PEOPLE,
  SEED_POSTS,
  SEED_THREADS,
  VIEWER_PERSON,
  VIEWER_PROFILE,
  buildSeedCommentsNormalized,
} from './data/seed';
import {
  adminPath,
  destinationToPath,
  hubPath,
  normalizePidSlug,
  parseRoute,
  profilePath,
  projectPath,
  routeToDestination,
  type RouteMatch,
} from './lib/router';
import { countPostComments, migrateLegacyComments } from './lib/comments';
import { computeWellbeingState } from './lib/engine';
import type {
  AdminBroadcast,
  AdminConfig,
  ApplicationStatus,
  CampusEvent,
  CampusHub,
  CollabInvite,
  CommentNode,
  CommentReportReason,
  ConsentRecord,
  DailyRhythmBlock,
  Destination,
  IssuedBadgeRecord,
  ModerationAction,
  ModerationAuditEntry,
  ModerationItem,
  NormalizedCommentsState,
  Notice,
  NotificationPrefs,
  Person,
  Post,
  ProfileState,
  ProjectApplication,
  ProofBadge,
  ReportPriority,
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
import {
  isAdminAccount,
  loadTestSession,
  saveTestSession,
  type TestAccount,
} from './lib/testAuth';
import { PinnedGuestPost } from './components/PinnedGuestPost';
import { PWAInstallButton } from './components/PWAInstall';
import { NotFoundScreen, OfflineBanner } from './components/screens/SystemScreens';
import type { ReportTarget } from './components/modals/ReportModal';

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
const ReportModal = lazy(() => import('./components/modals/ReportModal'));
const GuestPromptModal = lazy(() => import('./components/modals/GuestPromptModal'));

// Lazy-loaded P0 full-page route screens
const AuthScreen = lazy(() => import('./components/screens/AuthScreen'));
const OnboardingScreen = lazy(() => import('./components/screens/OnboardingScreen'));
const ProfileEditScreen = lazy(() => import('./components/screens/ProfileEditScreen'));
const ProjectDetailScreen = lazy(() => import('./components/screens/ProjectDetailScreen'));
const HubDetailScreen = lazy(() => import('./components/screens/HubDetailScreen'));
const SearchResultsScreen = lazy(() => import('./components/screens/SearchResultsScreen'));
const AdminPortalScreen = lazy(() => import('./components/screens/AdminPortalScreen'));
const NotificationsScreen = lazy(() => import('./components/screens/NotificationsScreen'));
const SavedLibraryScreen = lazy(() => import('./components/screens/SavedLibraryScreen'));
const LegalScreen = lazy(() => import('./components/screens/LegalScreen'));

const STORAGE_KEY = 'xyero_workspace_v1';
const GUEST_STORAGE_KEY = 'xyero_guest_mode';

const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  guestModeEnabled: true,
  signupsEnabled: true,
  requireSgiDisclosure: true,
  autoHideReportedPosts: true,
  maintenanceEnabled: false,
  maintenanceMessage: 'Scheduled platform maintenance is underway. Some write actions may pause briefly.',
};

interface PersistedState {
  prefs: UserPreferences;
  posts: Post[];
  hubs: CampusHub[];
  events: CampusEvent[];
  likedIds: string[];
  savedPostIds: string[];
  savedPersonIds: string[];
  followedIds: string[];
  hiddenPostIds: string[];
  featuredPostIds: string[];
  blockedPersonIds: string[];
  suspendedUserIds: string[];
  bannedUserIds: string[];
  verifiedUserIds: string[];
  issuedBadges: IssuedBadgeRecord[];
  broadcasts: AdminBroadcast[];
  adminConfig: AdminConfig;
  joinedHubIds: string[];
  sentInviteIds: string[];
  threads: Thread[];
  invites: CollabInvite[];
  applications: ProjectApplication[];
  notices: Notice[];
  profile: ProfileState;
  avatarUrl?: string;
  consent: ConsentRecord;
  notificationPrefs: NotificationPrefs;
  moderationQueue: ModerationItem[];
  moderationAudit: ModerationAuditEntry[];
  recentSearches: string[];
  commentsNormalized: NormalizedCommentsState;
  comments?: Record<string, Array<{ author: Person; text: string; time: string }>>;
}

function loadState(): PersistedState {
  const fallback: PersistedState = {
    prefs: DEFAULT_PREFS,
    posts: SEED_POSTS,
    hubs: SEED_HUBS,
    events: SEED_EVENTS,
    likedIds: ['post-sentinel'],
    savedPostIds: ['post-liquid-kit'],
    savedPersonIds: ['ananya'],
    followedIds: ['ananya', 'devansh', 'mei'],
    hiddenPostIds: [],
    featuredPostIds: [],
    blockedPersonIds: [],
    suspendedUserIds: [],
    bannedUserIds: [],
    verifiedUserIds: SEED_PEOPLE.filter((p) => p.verified).map((p) => p.id),
    issuedBadges: [],
    broadcasts: [],
    adminConfig: DEFAULT_ADMIN_CONFIG,
    joinedHubIds: ['hub-web', 'hub-ai'],
    sentInviteIds: [],
    threads: SEED_THREADS,
    invites: SEED_INVITES,
    applications: SEED_APPLICATIONS,
    notices: SEED_NOTICES,
    profile: VIEWER_PROFILE,
    avatarUrl: VIEWER_PERSON.photo,
    consent: DEFAULT_CONSENT,
    notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
    moderationQueue: SEED_MODERATION_QUEUE,
    moderationAudit: SEED_MODERATION_AUDIT,
    recentSearches: ['rust', 'liquid glass', 'rag'],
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
    const loadedPrefs: UserPreferences = { ...DEFAULT_PREFS, ...(parsed.prefs ?? {}) };
    if (!localStorage.getItem('xyero_header_default_v2')) {
      loadedPrefs.headerBehavior = 'locked';
      localStorage.setItem('xyero_header_default_v2', '1');
    }
    return {
      ...fallback,
      ...parsed,
      prefs: loadedPrefs,
      hubs: Array.isArray(parsed.hubs) && parsed.hubs.length > 0 ? parsed.hubs : SEED_HUBS,
      events: Array.isArray(parsed.events) && parsed.events.length > 0 ? parsed.events : SEED_EVENTS,
      featuredPostIds: Array.isArray(parsed.featuredPostIds) ? parsed.featuredPostIds : [],
      suspendedUserIds: Array.isArray(parsed.suspendedUserIds) ? parsed.suspendedUserIds : [],
      bannedUserIds: Array.isArray(parsed.bannedUserIds) ? parsed.bannedUserIds : [],
      verifiedUserIds: Array.isArray(parsed.verifiedUserIds)
        ? parsed.verifiedUserIds
        : SEED_PEOPLE.filter((p) => p.verified).map((p) => p.id),
      issuedBadges: Array.isArray(parsed.issuedBadges) ? parsed.issuedBadges : [],
      broadcasts: Array.isArray(parsed.broadcasts) ? parsed.broadcasts : [],
      adminConfig: { ...DEFAULT_ADMIN_CONFIG, ...(parsed.adminConfig ?? {}) },
      profile: { ...VIEWER_PROFILE, ...(parsed.profile ?? {}) },
      consent: { ...DEFAULT_CONSENT, ...(parsed.consent ?? {}) },
      notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...(parsed.notificationPrefs ?? {}) },
      moderationQueue: Array.isArray(parsed.moderationQueue)
        ? parsed.moderationQueue
        : SEED_MODERATION_QUEUE,
      moderationAudit: Array.isArray(parsed.moderationAudit)
        ? parsed.moderationAudit
        : SEED_MODERATION_AUDIT,
      recentSearches: Array.isArray(parsed.recentSearches)
        ? parsed.recentSearches
        : fallback.recentSearches,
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
  const [route, setRoute] = useState<RouteMatch>(() =>
    parseRoute(window.location.pathname, window.location.search)
  );
  const active: Destination = routeToDestination(route);
  const [viewingPerson, setViewingPerson] = useState<Person | null>(null);
  const [legalFromAuth, setLegalFromAuth] = useState(false);
  const [onboardingInitialStep, setOnboardingInitialStep] = useState(1);
  const [inboxInitialTab, setInboxInitialTab] = useState<'Requests' | 'Team Chats' | 'Activity' | 'Archive'>('Requests');
  const [inboxInitialThreadId, setInboxInitialThreadId] = useState<string | null>(null);
  const [dockMinimized, setDockMinimized] = useState(false);
  const [dockFocusWithin, setDockFocusWithin] = useState(false);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [headerFocusWithin, setHeaderFocusWithin] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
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
  const [welcomeHubId, setWelcomeHubId] = useState<string | null>(null);
  const [commentsPost, setCommentsPost] = useState<Post | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [isGuest, setIsGuest] = useState<boolean>(() => {
    try {
      return localStorage.getItem(GUEST_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [authInitialMode, setAuthInitialMode] = useState<'signin' | 'signup'>('signin');
  const [guestPrompt, setGuestPrompt] = useState<{ open: boolean; reason: string | null }>({
    open: false,
    reason: null,
  });
  const [testSession, setTestSession] = useState<TestAccount | null>(() => loadTestSession());

  const auth = useAuthSession();
  const syncWarned = useRef(false);
  const toastTimer = useRef<number | undefined>(undefined);
  const headerSpecular = useSpecularPointer();
  const seedCommentTotals = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(SEED_COMMENTS)) out[k] = v.length;
    return out;
  }, []);

  const { prefs } = state;

  // Apply theme, accent, density, font scale, and motion mode attributes to document root
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = prefs.theme;
    root.dataset.accent = prefs.accentTheme ?? 'indigo';
    root.dataset.density = prefs.density ?? 'comfortable';
    root.dataset.fontScale = prefs.fontScale ?? 'md';
    root.dataset.motion = prefs.motionMode ?? 'full';
  }, [prefs.theme, prefs.accentTheme, prefs.density, prefs.fontScale, prefs.motionMode]);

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

  // History popstate listener so back/forward & deep links stay in sync
  useEffect(() => {
    const onPop = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
      setViewingPerson(null);
      setDockMinimized(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // On sign-out / account switch, drop all browser-local workspace state
  useEffect(() => {
    const onSignedOut = () => {
      setState(loadState());
      window.history.pushState({}, '', '/');
      setRoute({ name: 'home' });
      setViewingPerson(null);
      setShowSaved(false);
      setShowNotifications(false);
      setCommentsPost(null);
      setActiveProject(null);
      setReportTarget(null);
      setIsGuest(false);
      setGuestPrompt({ open: false, reason: null });
      try {
        localStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
      syncWarned.current = false;
      notify('Signed out — local workspace cleared');
    };
    window.addEventListener('xyero:auth-signed-out', onSignedOut);
    return () => window.removeEventListener('xyero:auth-signed-out', onSignedOut);
  }, []);

  // Guest mode: automatically surface the Sign in / Sign up reminder every 30 seconds
  useEffect(() => {
    if (!isGuest || route.name === 'auth' || route.name === 'onboarding' || route.name === 'legal') {
      return;
    }
    const timer = window.setInterval(() => {
      setGuestPrompt((prev) => (prev.open ? prev : { open: true, reason: null }));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [isGuest, route.name]);

  // Clear guest mode once a real auth session appears
  useEffect(() => {
    if (auth.session && isGuest) {
      setIsGuest(false);
      setGuestPrompt({ open: false, reason: null });
      try {
        localStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }, [auth.session, isGuest]);

  // Persist state cleanly to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota failures
    }
  }, [state]);

  // GPU-composited scroll progress & smart header / dock hysteresis via Motion scroll hooks
  const { scrollY, scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 32,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const prev = scrollY.getPrevious() ?? 0;
    const delta = latest - prev;
    setHeaderScrolled(latest > 16);
    setShowScrollTop(latest > 520);

    const smartHeader = (prefs.headerBehavior ?? 'locked') === 'smart';
    if (!smartHeader || latest <= 110 || headerFocusWithin) {
      setHeaderHidden(false);
    } else if (delta > 8) {
      setHeaderHidden(true);
    } else if (delta < -6) {
      setHeaderHidden(false);
    }

    if (latest <= 40 || dockFocusWithin) {
      setDockMinimized(false);
    } else if (delta > 16) {
      setDockMinimized(true);
    } else if (delta < -10) {
      setDockMinimized(false);
    }
  });

  // Always reveal header when route changes or when switched to Locked mode
  useEffect(() => {
    setHeaderHidden(false);
  }, [route.name, prefs.headerBehavior]);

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

  // Canonical history-backed navigation
  const navigatePath = (path: string) => {
    const [pathname, rawSearch] = path.split('?');
    const search = rawSearch ? `?${rawSearch}` : '';
    const nextRoute = parseRoute(pathname || '/', search);
    if (nextRoute.name !== 'legal') setLegalFromAuth(false);
    if (window.location.pathname !== pathname || window.location.search !== search) {
      window.history.pushState({}, '', path);
    }
    setRoute(nextRoute);
    setViewingPerson(null);
    setDockMinimized(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const navigate = (dest: Destination) => {
    const targetPath = destinationToPath(dest);
    if (window.location.pathname === targetPath && !viewingPerson) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    navigatePath(targetPath);
  };

  const openAuth = (mode: 'signin' | 'signup') => {
    setAuthInitialMode(mode);
    setGuestPrompt({ open: false, reason: null });
    navigatePath('/auth');
  };

  const enterGuestMode = () => {
    setIsGuest(true);
    setTestSession(null);
    saveTestSession(null);
    setGuestPrompt({ open: false, reason: null });
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, '1');
    } catch {
      // ignore storage errors
    }
    navigatePath('/');
    notify('Guest preview — browse & copy links freely');
  };

  const handleTestSignOut = () => {
    setTestSession(null);
    saveTestSession(null);
    void auth.signOut().catch(() => {});
    notify('Signed out of test account');
    navigatePath('/auth');
  };

  const requireAuth = (reason: string): boolean => {
    if (!isGuest) return true;
    setGuestPrompt({ open: true, reason });
    return false;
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
      photo: state.avatarUrl || VIEWER_PERSON.photo,
      activeHours: state.profile.availabilityWindow,
      rhythm: state.profile.rhythm,
    }),
    [state.profile, state.avatarUrl]
  );

  // Real backend admin RBAC: in production (Supabase configured), client-side test
  // sessions never grant admin access — only the `admins` table can.
  const [serverAdmin, setServerAdmin] = useState(false);
  useEffect(() => {
    if (!auth.accessToken) { setServerAdmin(false); return; }
    let active = true;
    void workerApi.adminMe(auth.accessToken)
      .then((d) => { if (active) setServerAdmin(Boolean(d.is_admin)); })
      .catch(() => { if (active) setServerAdmin(false); });
    return () => { active = false; };
  }, [auth.accessToken]);
  const isAdmin = auth.configured
    ? serverAdmin
    : isAdminAccount(testSession) && !isGuest;

  const { data: liveData } = useWorkspaceData();
  const mergedPeople = useMemo(() => {
    const base =
      liveData?.source === 'supabase' && liveData.people.length > 0 ? liveData.people : SEED_PEOPLE;
    return base.map((p) => ({ ...p, verified: state.verifiedUserIds.includes(p.id) }));
  }, [liveData, state.verifiedUserIds]);

  const mergedPosts = useMemo(() => {
    if (liveData?.source !== 'supabase' || liveData.posts.length === 0) return state.posts;
    const liveIds = new Set(liveData.posts.map((p) => p.id));
    const seedIds = new Set(SEED_POSTS.map((p) => p.id));
    const localOnly = state.posts.filter((p) => !seedIds.has(p.id) && !liveIds.has(p.id));
    return [...localOnly, ...liveData.posts];
  }, [liveData, state.posts]);

  const visiblePosts = useMemo(() => {
    const filtered = mergedPosts.filter(
      (p) =>
        !state.hiddenPostIds.includes(p.id) &&
        !state.blockedPersonIds.includes(p.author.id) &&
        !state.bannedUserIds.includes(p.author.id) &&
        !(prefs.hideSgiPosts && p.isSgiLabelled)
    );
    if (state.featuredPostIds.length === 0) return filtered;
    const featured = filtered.filter((p) => state.featuredPostIds.includes(p.id));
    const rest = filtered.filter((p) => !state.featuredPostIds.includes(p.id));
    return [...featured, ...rest];
  }, [mergedPosts, state.hiddenPostIds, state.blockedPersonIds, state.bannedUserIds, state.featuredPostIds, prefs.hideSgiPosts]);

  const visiblePeople = useMemo(
    () =>
      mergedPeople.filter(
        (p) => !state.blockedPersonIds.includes(p.id) && !state.bannedUserIds.includes(p.id)
      ),
    [mergedPeople, state.blockedPersonIds, state.bannedUserIds]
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

  // Hydrate server notifications when authenticated (seed notices remain as demo fallback).
  useEffect(() => {
    if (!auth.accessToken) return;
    let active = true;
    void workerApi.listNotifications(auth.accessToken).then(({ items }) => {
      if (!active || !Array.isArray(items) || items.length === 0) return;
      setState((prev) => {
        const existing = new Set(prev.notices.map((n) => n.id));
        const added: Notice[] = items
          .filter((row) => typeof row.id === 'string' && !existing.has(row.id))
          .map((row) => ({
            id: String(row.id),
            title: String(row.title ?? 'Update'),
            text: String(row.body ?? ''),
            category: (['Connections', 'Applications', 'Projects', 'Wellbeing', 'Hubs'].includes(row.category)
              ? row.category
              : 'Projects') as Notice['category'],
            unread: Boolean(row.unread),
            stamp: Date.parse(String(row.created_at)) || Date.now(),
            target: (['inbox', 'project', 'applications', 'profile', 'hub'].includes(row.target)
              ? row.target
              : 'inbox') as Notice['target'],
            refId: row.ref_id ? String(row.ref_id) : undefined,
          }));
        if (!added.length) return prev;
        return { ...prev, notices: [...added, ...prev.notices] };
      });
    }).catch(() => { /* silent: demo notices available */ });
    return () => { active = false; };
  }, [auth.accessToken]);

  // Hydrate server moderation queue for real admins (403 silently ignored for non-admins).
  useEffect(() => {
    if (!auth.accessToken) return;
    let active = true;
    void workerApi.adminQueue(auth.accessToken).then(({ items }) => {
      if (!active || !Array.isArray(items) || items.length === 0) return;
      setState((prev) => {
        const existing = new Set(prev.moderationQueue.map((m) => m.id));
        const added: ModerationItem[] = items
          .filter((row) => typeof row.id === 'string' && !existing.has(row.id))
          .map((row) => ({
            id: String(row.id),
            entityType: (['listing', 'comment', 'message', 'profile'].includes(row.entity_type)
              ? row.entity_type
              : 'listing') as ModerationItem['entityType'],
            entityId: String(row.entity_id ?? ''),
            targetTitle: String(row.reason_code ?? 'Reported content'),
            targetExcerpt: '',
            targetAuthor: '',
            reporterName: String(row.reported_by ?? ''),
            reasonCode: String(row.reason_code ?? 'Report'),
            priority: (['legal_order', 'nudity_impersonation', 'sgi_takedown', 'standard'].includes(row.priority)
              ? row.priority
              : 'standard') as ModerationItem['priority'],
            status: row.status === 'actioned' || row.status === 'dismissed' ? row.status : 'open',
            sgiFlag: Boolean(row.sgi_flag),
            createdAt: Date.parse(String(row.received_at)) || Date.now(),
            slaDueAt: Date.parse(String(row.sla_due_at)) || Date.now(),
            moderatorNote: row.action_taken ? String(row.action_taken) : undefined,
          }));
        if (!added.length) return prev;
        return { ...prev, moderationQueue: [...added, ...prev.moderationQueue] };
      });
    }).catch(() => { /* non-admin or offline */ });
    return () => { active = false; };
  }, [auth.accessToken]);

  const pendingInviteCount = state.invites.filter((i) => i.status === 'Pending').length;
  const unreadThreadCount = state.threads.filter((t) => t.unread && t.status !== 'blocked').length;
  const unreadNoticeCount = state.notices.filter((n) => n.unread).length;
  const unreadInboxCount = pendingInviteCount + unreadThreadCount + unreadNoticeCount;
  const openModerationCount = state.moderationQueue.filter((m) => m.status === 'open').length;
  const wellbeing = computeWellbeingState(buildingMinutes, scrollingMinutes, prefs.dailyLimitHours);

  const showRightRail = route.name === 'home';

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
  const ensureHubThread = (threads: Thread[], hub: CampusHub): Thread[] => {
    const threadPersonId = `hub-thread-${hub.id}`;
    if (threads.some((t) => t.person.id === threadPersonId)) return threads;
    const hubLeadPerson: Person = {
      ...VIEWER_PERSON,
      id: threadPersonId,
      name: hub.name,
      username: hub.id.replace(/^hub-/, '') + '_hub',
      role: `${hub.domain} Community Channel`,
      domain: hub.domain,
      bio: hub.tagline,
      photo: ASSETS.sentinel,
      verified: true,
    };
    return [
      {
        person: hubLeadPerson,
        status: 'connected',
        unread: true,
        isHub: true,
        hubId: hub.id,
        messages: [
          {
            id: `msg-welcome-${hub.id}-${Date.now()}`,
            text: `Welcome to ${hub.name}! Introduce what you're building, drop a repo or demo link, or ask for feedback from ${hub.members + 1} active builders.`,
            mine: false,
            stamp: Date.now(),
          },
        ],
      },
      ...threads,
    ];
  };

  const handleToggleHub = (hubId: string) => {
    if (!requireAuth('Joining hubs')) return;
    const hub = state.hubs.find((h) => h.id === hubId);
    const alreadyJoined = state.joinedHubIds.includes(hubId);
    if (!hub) return;

    if (alreadyJoined) {
      setState((prev) => ({
        ...prev,
        joinedHubIds: prev.joinedHubIds.filter((x) => x !== hubId),
      }));
      setWelcomeHubId((cur) => (cur === hubId ? null : cur));
      notify(`Left ${hub.name}`);
      return;
    }

    const now = Date.now();
    setState((prev) => ({
      ...prev,
      joinedHubIds: [...new Set([...prev.joinedHubIds, hubId])],
      threads: ensureHubThread(prev.threads, hub),
      notices: [
        {
          id: `notice-hub-${hubId}-${now}`,
          title: `Joined ${hub.name}`,
          text: `Your dedicated hub page is ready and synced inside Inbox → Chats. Say hi or inspect ${hub.activeRequests} open requests.`,
          category: 'Hubs',
          unread: true,
          stamp: now,
          target: 'hub',
          refId: hubId,
        },
        ...prev.notices,
      ],
    }));
    setWelcomeHubId(hubId);
    navigatePath(hubPath(hubId));
    notify(`Joined ${hub.name}`);
  };

  const handlePostHubMessage = (hub: CampusHub, text: string) => {
    if (!requireAuth('Posting in hubs')) return;
    const threadPersonId = `hub-thread-${hub.id}`;
    setState((prev) => {
      const withThread = ensureHubThread(prev.threads, hub);
      return {
        ...prev,
        threads: withThread.map((t) =>
          t.person.id === threadPersonId
            ? {
                ...t,
                unread: false,
                messages: [
                  ...t.messages,
                  { id: `msg-${Date.now()}`, text, mine: true, stamp: Date.now() },
                ],
              }
            : t
        ),
      };
    });
    notify(`Posted in ${hub.name}`);
  };

  const handleReadAllNotices = () =>
    setState((prev) => ({
      ...prev,
      notices: prev.notices.map((n) => ({ ...n, unread: false })),
    }));

  const handleClearReadNotices = () =>
    setState((prev) => ({
      ...prev,
      notices: prev.notices.filter((n) => n.unread),
    }));

  const handleOpenNotice = (n: Notice) => {
    setState((prev) => ({
      ...prev,
      notices: prev.notices.map((item) => (item.id === n.id ? { ...item, unread: false } : item)),
    }));
    setShowNotifications(false);
    if (n.target === 'hub' && n.refId) {
      const hub = state.hubs.find((h) => h.id === n.refId);
      if (hub) {
        navigatePath(hubPath(hub.id));
        return;
      }
    }
    if (n.target === 'inbox' || n.target === 'applications') {
      setInboxInitialTab(n.target === 'applications' ? 'Requests' : 'Team Chats');
      navigate('Inbox');
    } else if (n.target === 'project' && n.refId) {
      const p = state.posts.find((x) => x.id === n.refId);
      if (p) setActiveProject(p);
    } else if (n.target === 'profile') {
      navigate('Profile');
    }
  };

  const handleSendCollabRequest = (person: Person) => {
    if (!requireAuth('Sending collaboration requests')) return;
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
    if (!requireAuth('Applying to projects')) return;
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
    if (!requireAuth('Managing applications')) return;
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
    if (!requireAuth('Sending messages')) return;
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
    const shareUrl = `${window.location.origin}${projectPath(post.projectPid)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      notify(`Copied link for ${post.projectPid}`);
    } catch {
      notify(`Link ready: ${shareUrl}`);
    }
  };

  // Normalized Comment Handlers
  const handleCommitComment = async (comment: CommentNode) => {
    if (!requireAuth('Posting comments')) return;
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
    const priority = reason === 'Impersonation' ? 'nudity_impersonation' : 'standard';
    const slaHours = priority === 'nudity_impersonation' ? 2 : 168;
    const modItem: ModerationItem = {
      id: `mod-${Date.now().toString().slice(-6)}`,
      entityType: 'comment',
      entityId: comment.id,
      targetTitle: `Comment by @${comment.author.username}`,
      targetExcerpt: comment.text,
      targetAuthor: comment.author.name,
      reporterName: viewerPerson.name,
      reasonCode: reason,
      priority,
      status: 'open',
      sgiFlag: false,
      createdAt: Date.now(),
      slaDueAt: Date.now() + slaHours * 3600_000,
    };
    setState((prev) => {
      const target = prev.commentsNormalized.byId[comment.id];
      if (!target) return prev;
      return {
        ...prev,
        moderationQueue: [modItem, ...prev.moderationQueue],
        commentsNormalized: {
          ...prev.commentsNormalized,
          byId: {
            ...prev.commentsNormalized.byId,
            [comment.id]: { ...target, hidden: true },
          },
        },
      };
    });
    syncWrite(() =>
      workerApi.report(
        {
          entity_type: 'comment',
          entity_id: comment.id,
          reason_code: reason,
          priority,
        },
        auth.accessToken
      )
    );
    notify(`Reported (${reason}) · queued in Moderation`, {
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

  const handleModerationAction = (itemId: string, action: ModerationAction, note: string) => {
    const nextStatus =
      action === 'dismiss' ? 'dismissed' : action === 'restore' ? 'restored' : 'actioned';
    const audit: ModerationAuditEntry = {
      id: `aud-${Date.now().toString().slice(-6)}`,
      queueId: itemId,
      action,
      actor: `${testSession?.name ?? viewerPerson.name} (Admin)`,
      note,
      at: Date.now(),
    };
    setState((prev) => {
      const target = prev.moderationQueue.find((item) => item.id === itemId);
      let hiddenPostIds = prev.hiddenPostIds;
      let suspendedUserIds = prev.suspendedUserIds;
      let bannedUserIds = prev.bannedUserIds;

      if (target) {
        if ((action === 'hide' || action === 'remove') && target.entityType === 'listing') {
          hiddenPostIds = [...new Set([...hiddenPostIds, target.entityId])];
        }
        if (action === 'restore' && target.entityType === 'listing') {
          hiddenPostIds = hiddenPostIds.filter((id) => id !== target.entityId);
        }
        if (action === 'suspend' || action === 'ban') {
          const matchedAuthor = mergedPeople.find(
            (p) =>
              p.name.toLowerCase() === target.targetAuthor.toLowerCase() ||
              p.username.toLowerCase() === target.targetAuthor.replace(/^@/, '').toLowerCase()
          );
          if (matchedAuthor) {
            if (action === 'suspend') {
              suspendedUserIds = [...new Set([...suspendedUserIds, matchedAuthor.id])];
            } else {
              bannedUserIds = [...new Set([...bannedUserIds, matchedAuthor.id])];
            }
          }
        }
      }

      return {
        ...prev,
        hiddenPostIds,
        suspendedUserIds,
        bannedUserIds,
        moderationQueue: prev.moderationQueue.map((item) =>
          item.id === itemId ? { ...item, status: nextStatus, moderatorNote: note } : item
        ),
        moderationAudit: [audit, ...prev.moderationAudit],
      };
    });
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(itemId)) {
      syncWrite(() => workerApi.adminAction({ item_id: itemId, action, note }, auth.accessToken));
    }
    notify(`Recorded ${action} action on ${itemId}`);
  };

  const handleEscalateModeration = (itemId: string, priority: ReportPriority) => {
    const windowMs =
      priority === 'nudity_impersonation'
        ? 2 * 3600_000
        : priority === 'legal_order'
        ? 3 * 3600_000
        : priority === 'sgi_takedown'
        ? 36 * 3600_000
        : 7 * 24 * 3600_000;
    const now = Date.now();
    const audit: ModerationAuditEntry = {
      id: `aud-${now.toString().slice(-6)}`,
      queueId: itemId,
      action: 'warn',
      actor: `${testSession?.name ?? 'Admin'} (Admin)`,
      note: `Escalated SLA priority to ${priority}.`,
      at: now,
    };
    setState((prev) => ({
      ...prev,
      moderationQueue: prev.moderationQueue.map((item) =>
        item.id === itemId
          ? {
              ...item,
              priority,
              slaDueAt: now + windowMs,
              sgiFlag: priority === 'sgi_takedown' ? true : item.sgiFlag,
            }
          : item
      ),
      moderationAudit: [audit, ...prev.moderationAudit],
    }));
    notify(`Updated SLA priority on ${itemId}`);
  };

  const handleToggleSgiModeration = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      moderationQueue: prev.moderationQueue.map((item) =>
        item.id === itemId ? { ...item, sgiFlag: !item.sgiFlag } : item
      ),
    }));
    notify(`Toggled SGI / AI flag on ${itemId}`);
  };

  const handleSubmitGrievance = (submission: {
    ticketId: string;
    name: string;
    email: string;
    category: string;
    targetRef: string;
    summary: string;
    priority: ModerationItem['priority'];
  }) => {
    const slaMs =
      submission.priority === 'nudity_impersonation'
        ? 2 * 3600_000
        : submission.priority === 'legal_order'
        ? 3 * 3600_000
        : submission.priority === 'sgi_takedown'
        ? 36 * 3600_000
        : 7 * 24 * 3600_000;
    const item: ModerationItem = {
      id: submission.ticketId,
      entityType: submission.targetRef.toUpperCase().startsWith('#XY-') ? 'listing' : 'profile',
      entityId: submission.targetRef || submission.ticketId,
      targetTitle: `Grievance: ${submission.category}${submission.targetRef ? ` (${submission.targetRef})` : ''}`,
      targetExcerpt: submission.summary,
      targetAuthor: submission.targetRef || 'Reported target',
      reporterName: `${submission.name} (${submission.email})`,
      reasonCode: submission.category,
      details: 'Submitted via official online Grievance & Redressal intake form.',
      priority: submission.priority,
      status: 'open',
      sgiFlag: submission.priority === 'sgi_takedown',
      createdAt: Date.now(),
      slaDueAt: Date.now() + slaMs,
    };
    setState((prev) => ({
      ...prev,
      moderationQueue: [item, ...prev.moderationQueue],
    }));
    notify(`Grievance logged · ${submission.ticketId}`);
  };

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(loadState());
    setShowSettings(false);
    navigatePath('/');
    notify('Demo workspace restored');
  };

  // Standalone Admin Portal shell (RBAC-gated, completely separate from consumer feed/sidebar/dock)
  if (route.name === 'admin') {
    return (
      <div className="relative min-h-dvh bg-canvas text-ink">
        <ViewErrorBoundary label="admin-portal">
          <Suspense fallback={<ViewFallback />}>
            <AdminPortalScreen
              section={route.section}
              onSelectSection={(sec) => navigatePath(adminPath(sec))}
              onNavigate={navigatePath}
              isAdmin={isAdmin}
              currentSession={testSession}
              isGuest={isGuest}
              onAdminAuthenticated={(account) => {
                setIsGuest(false);
                setTestSession(account);
                saveTestSession(account);
                setGuestPrompt({ open: false, reason: null });
                try {
                  localStorage.removeItem(GUEST_STORAGE_KEY);
                } catch {
                  // ignore storage errors
                }
                notify(`Signed in to Admin Portal as ${account.name}`);
              }}
              onSignOut={handleTestSignOut}
              theme={prefs.theme}
              onToggleTheme={() =>
                setState((prev) => ({
                  ...prev,
                  prefs: { ...prev.prefs, theme: prev.prefs.theme === 'dark' ? 'light' : 'dark' },
                }))
              }
              people={mergedPeople}
              posts={mergedPosts}
              hiddenPostIds={state.hiddenPostIds}
              featuredPostIds={state.featuredPostIds}
              hubs={state.hubs}
              events={state.events}
              queue={state.moderationQueue}
              auditLog={state.moderationAudit}
              suspendedUserIds={state.suspendedUserIds}
              bannedUserIds={state.bannedUserIds}
              verifiedUserIds={state.verifiedUserIds}
              issuedBadges={state.issuedBadges}
              broadcasts={state.broadcasts}
              adminConfig={state.adminConfig}
              onModerationAction={handleModerationAction}
              onEscalateModeration={handleEscalateModeration}
              onToggleSgiModeration={handleToggleSgiModeration}
              onToggleVerifyUser={(personId) => {
                setState((prev) => ({
                  ...prev,
                  verifiedUserIds: toggleArr(prev.verifiedUserIds, personId),
                }));
                notify('Updated builder verification status');
              }}
              onToggleSuspendUser={(personId) => {
                setState((prev) => ({
                  ...prev,
                  suspendedUserIds: toggleArr(prev.suspendedUserIds, personId),
                }));
                notify('Updated account suspension status');
              }}
              onToggleBanUser={(personId) => {
                setState((prev) => ({
                  ...prev,
                  bannedUserIds: toggleArr(prev.bannedUserIds, personId),
                }));
                notify('Updated account ban status');
              }}
              onToggleFeaturePost={(postId) => {
                setState((prev) => ({
                  ...prev,
                  featuredPostIds: toggleArr(prev.featuredPostIds, postId),
                }));
                notify('Updated featured listing pin');
              }}
              onTogglePostSgi={(postId) => {
                setState((prev) => ({
                  ...prev,
                  posts: prev.posts.map((p) =>
                    p.id === postId ? { ...p, isSgiLabelled: !p.isSgiLabelled } : p
                  ),
                }));
                notify('Toggled SGI / AI disclosure label');
              }}
              onToggleHidePost={(postId) => {
                setState((prev) => ({
                  ...prev,
                  hiddenPostIds: toggleArr(prev.hiddenPostIds, postId),
                }));
                notify('Updated listing visibility');
              }}
              onClosePostRoles={(postId) => {
                setState((prev) => ({
                  ...prev,
                  posts: prev.posts.map((p) =>
                    p.id === postId
                      ? {
                          ...p,
                          status: 'Team Filled',
                          roles: p.roles.map((r) => ({ ...r, filled: r.capacity })),
                        }
                      : p
                  ),
                }));
                notify('Marked recruiting roles as filled');
              }}
              onDeletePost={(postId) => {
                setState((prev) => ({
                  ...prev,
                  posts: prev.posts.filter((p) => p.id !== postId),
                  hiddenPostIds: prev.hiddenPostIds.filter((id) => id !== postId),
                  featuredPostIds: prev.featuredPostIds.filter((id) => id !== postId),
                }));
                notify('Project permanently deleted');
              }}
              onCreateHub={(hubInput) => {
                const hub: CampusHub = { ...hubInput, id: `hub-${Date.now()}` };
                setState((prev) => ({ ...prev, hubs: [hub, ...prev.hubs] }));
                notify(`Created hub: ${hub.name}`);
              }}
              onToggleHubAnchor={(hubId) => {
                setState((prev) => ({
                  ...prev,
                  hubs: prev.hubs.map((h) => (h.id === hubId ? { ...h, anchor: !h.anchor } : h)),
                }));
                notify('Updated Anchor Hub status');
              }}
              onUpdateHubTagline={(hubId, tagline) => {
                setState((prev) => ({
                  ...prev,
                  hubs: prev.hubs.map((h) => (h.id === hubId ? { ...h, tagline } : h)),
                }));
                notify('Updated hub tagline');
              }}
              onDeleteHub={(hubId) => {
                setState((prev) => ({
                  ...prev,
                  hubs: prev.hubs.filter((h) => h.id !== hubId),
                  joinedHubIds: prev.joinedHubIds.filter((id) => id !== hubId),
                }));
                notify('Hub removed');
              }}
              onCreateEvent={(eventInput) => {
                const ev: CampusEvent = { ...eventInput, id: `ev-${Date.now()}` };
                setState((prev) => ({ ...prev, events: [ev, ...prev.events] }));
                notify(`Scheduled event: ${ev.title}`);
              }}
              onDeleteEvent={(eventId) => {
                setState((prev) => ({
                  ...prev,
                  events: prev.events.filter((e) => e.id !== eventId),
                }));
                notify('Event deleted');
              }}
              onIssueBadge={(record) => {
                const next: IssuedBadgeRecord = {
                  ...record,
                  id: `bdg-${Date.now()}`,
                  issuedBy: testSession?.name ?? 'XYERO Admin',
                  issuedAt: Date.now(),
                };
                setState((prev) => ({
                  ...prev,
                  issuedBadges: [next, ...prev.issuedBadges],
                  verifiedUserIds: [...new Set([...prev.verifiedUserIds, record.userId])],
                }));
                notify(`Issued "${record.title}" badge to ${record.userName}`);
              }}
              onRevokeBadge={(badgeId) => {
                setState((prev) => ({
                  ...prev,
                  issuedBadges: prev.issuedBadges.filter((b) => b.id !== badgeId),
                }));
                notify('Badge revoked');
              }}
              onSendBroadcast={({ title, text, category, audience }) => {
                const now = Date.now();
                const broadcast: AdminBroadcast = {
                  id: `bc-${now}`,
                  title,
                  text,
                  category,
                  audience,
                  sentBy: testSession?.name ?? 'XYERO Admin',
                  sentAt: now,
                };
                const notice: Notice = {
                  id: `notice-bc-${now}`,
                  title: `${title} (${audience})`,
                  text,
                  category,
                  unread: true,
                  stamp: now,
                  target: 'inbox',
                };
                setState((prev) => ({
                  ...prev,
                  broadcasts: [broadcast, ...prev.broadcasts],
                  notices: [notice, ...prev.notices],
                }));
                notify(`Broadcast sent to ${audience}`);
              }}
              onUpdateAdminConfig={(patch) => {
                setState((prev) => ({
                  ...prev,
                  adminConfig: { ...prev.adminConfig, ...patch },
                }));
                notify('Platform controls updated');
              }}
              onResetAdminDefaults={() => {
                setState((prev) => ({
                  ...prev,
                  hubs: SEED_HUBS,
                  events: SEED_EVENTS,
                  featuredPostIds: [],
                  suspendedUserIds: [],
                  bannedUserIds: [],
                  verifiedUserIds: SEED_PEOPLE.filter((p) => p.verified).map((p) => p.id),
                  issuedBadges: [],
                  broadcasts: [],
                  adminConfig: DEFAULT_ADMIN_CONFIG,
                  moderationQueue: SEED_MODERATION_QUEUE,
                  moderationAudit: SEED_MODERATION_AUDIT,
                }));
                notify('Admin Portal demo state reset');
              }}
              onOpenPerson={(person) => {
                navigatePath(profilePath(person.username));
              }}
              onNotify={notify}
            />
          </Suspense>
        </ViewErrorBoundary>
        <ToastNotice
          message={toast?.message ?? ''}
          glassStyle={prefs.glassStyle}
          reducedTransparency={prefs.reducedTransparency}
          actionLabel={toast?.actionLabel}
          onAction={toast?.onAction}
        />
      </div>
    );
  }

  // Full-screen immersive Onboarding flow (no sidebar / header / dock clutter)
  if (route.name === 'onboarding') {
    return (
      <div className="relative min-h-dvh bg-canvas text-ink">
        <ViewErrorBoundary label="onboarding">
          <Suspense fallback={<ViewFallback />}>
            <OnboardingScreen
              profile={state.profile}
              consent={state.consent}
              people={visiblePeople}
              followedIds={state.followedIds}
              joinedHubIds={state.joinedHubIds}
              initialStep={onboardingInitialStep}
              onNavigate={navigatePath}
              onComplete={({ profile, consent, followedIds, joinedHubIds, avatarUrl }) => {
                setOnboardingInitialStep(1);
                setState((prev) => ({
                  ...prev,
                  profile,
                  consent,
                  followedIds,
                  joinedHubIds,
                  avatarUrl: avatarUrl ?? prev.avatarUrl,
                }));
                syncWrite(() => workerApi.updateProfile(profile, avatarUrl, auth.accessToken));
                notify('Welcome to XYERO — builder profile saved');
                navigatePath('/');
              }}
            />
          </Suspense>
        </ViewErrorBoundary>
        <ToastNotice
          message={toast?.message ?? ''}
          glassStyle={prefs.glassStyle}
          reducedTransparency={prefs.reducedTransparency}
          actionLabel={toast?.actionLabel}
          onAction={toast?.onAction}
        />
      </div>
    );
  }

  // Standalone distraction-free Sign In shell (no sidebar, no workspace nav, no bottom dock)
  if (route.name === 'auth') {
    return (
      <div className="relative min-h-dvh bg-canvas text-ink">
        <ViewErrorBoundary label="auth">
          <Suspense fallback={<ViewFallback />}>
            <AuthScreen
              key={authInitialMode}
              initialMode={authInitialMode}
              signedInEmail={testSession?.email ?? auth.session?.user.email ?? null}
              signedInName={testSession?.name ?? null}
              theme={prefs.theme}
              onToggleTheme={() =>
                setState((prev) => ({
                  ...prev,
                  prefs: { ...prev.prefs, theme: prev.prefs.theme === 'dark' ? 'light' : 'dark' },
                }))
              }
              consent={state.consent}
              onUpdateConsent={(next) => setState((prev) => ({ ...prev, consent: next }))}
              onSignOut={handleTestSignOut}
              onContinueAsGuest={state.adminConfig.guestModeEnabled ? enterGuestMode : undefined}
              onAuthComplete={({ mode, account, consent: nextConsent }) => {
                setIsGuest(false);
                setTestSession(account);
                saveTestSession(account);
                setGuestPrompt({ open: false, reason: null });
                try {
                  localStorage.removeItem(GUEST_STORAGE_KEY);
                } catch {
                  // ignore storage errors
                }
                setState((prev) => ({
                  ...prev,
                  consent: nextConsent,
                  profile: {
                    ...prev.profile,
                    name: account.name,
                    username: account.username,
                  },
                }));
                if (mode === 'signup') {
                  setOnboardingInitialStep(nextConsent.age18Plus && nextConsent.privacyPolicy ? 2 : 1);
                  notify(`Welcome ${account.name.split(' ')[0]} — finish setting up your profile`);
                  navigatePath('/onboarding');
                } else {
                  setOnboardingInitialStep(1);
                  notify(`Signed in as ${account.email}`);
                  navigatePath('/');
                }
              }}
              onNavigate={navigatePath}
              onOpenLegal={(doc) => {
                setLegalFromAuth(true);
                window.history.pushState({}, '', `/legal/${doc}`);
                setRoute({ name: 'legal', doc });
                window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
              }}
            />
          </Suspense>
        </ViewErrorBoundary>
        <ToastNotice
          message={toast?.message ?? ''}
          glassStyle={prefs.glassStyle}
          reducedTransparency={prefs.reducedTransparency}
          actionLabel={toast?.actionLabel}
          onAction={toast?.onAction}
        />
      </div>
    );
  }

  // Standalone Legal Center when opened from Sign In (keeps logged-out experience completely clean)
  if (route.name === 'legal' && legalFromAuth) {
    return (
      <div className="relative min-h-dvh bg-canvas text-ink">
        <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between px-5 sm:px-8">
            <div className="select-none">
              <XyeroLogo />
            </div>
            <button
              type="button"
              aria-label={`Switch to ${prefs.theme === 'dark' ? 'light' : 'dark'} mode`}
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  prefs: { ...prev.prefs, theme: prev.prefs.theme === 'dark' ? 'light' : 'dark' },
                }))
              }
              className="grid size-10 place-items-center rounded-xl border border-line bg-panel text-muted transition-colors hover:text-ink"
            >
              {prefs.theme === 'dark' ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
            </button>
          </div>
        </header>
        <main className="px-5 pt-6 sm:px-8">
          <ViewErrorBoundary label="legal">
            <Suspense fallback={<ViewFallback />}>
              <LegalScreen
                doc={route.doc}
                backLabel="Back to Sign in"
                onBack={() => {
                  setLegalFromAuth(false);
                  navigatePath('/auth');
                }}
                onNavigate={(path) => {
                  if (path.startsWith('/legal')) {
                    setLegalFromAuth(true);
                    const [pathname] = path.split('?');
                    const nextRoute = parseRoute(pathname || '/legal/privacy', '');
                    window.history.pushState({}, '', path);
                    setRoute(nextRoute);
                    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
                  } else {
                    setLegalFromAuth(false);
                    navigatePath('/auth');
                  }
                }}
                onSubmitGrievance={handleSubmitGrievance}
              />
            </Suspense>
          </ViewErrorBoundary>
        </main>
        <ToastNotice
          message={toast?.message ?? ''}
          glassStyle={prefs.glassStyle}
          reducedTransparency={prefs.reducedTransparency}
          actionLabel={toast?.actionLabel}
          onAction={toast?.onAction}
        />
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh bg-canvas text-ink">
      <LiquidGlassFilters />

      {/* Upgraded Ambient Aurora + Precision Dot-Grid Backdrop (disabled for reduced motion / transparency) */}
      {prefs.motionMode !== 'reduced' && !prefs.reducedTransparency && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
          <div className="ambient-aurora absolute -inset-10" />
          <div className="ambient-canvas-grid absolute inset-0" />
          <div
            className="ambient-orb-a absolute -left-24 top-12 size-[480px] rounded-full opacity-28 dark:opacity-20"
            style={{
              background: 'radial-gradient(circle, rgba(129, 140, 248, 0.30) 0%, transparent 70%)',
            }}
          />
          <div
            className="ambient-orb-b absolute -right-28 top-[30%] size-[520px] rounded-full opacity-24 dark:opacity-16"
            style={{
              background: 'radial-gradient(circle, rgba(56, 189, 248, 0.24) 0%, transparent 70%)',
            }}
          />
          <div
            className="ambient-orb-c absolute bottom-0 left-[32%] size-[420px] rounded-full opacity-18 dark:opacity-14"
            style={{
              background: 'radial-gradient(circle, rgba(52, 211, 153, 0.18) 0%, transparent 70%)',
            }}
          />
        </div>
      )}

      {/* Non-interactive progressive blur scrim beneath LiquidDock */}
      <div
        aria-hidden="true"
        style={{ zIndex: 'var(--z-scroll-edge)' as unknown as number }}
        className="scroll-edge-bottom pointer-events-none fixed inset-x-0 bottom-0 h-[72px] lg:hidden"
      />

      {/* Desktop top-edge hover strip to reveal the auto-hidden header effortlessly */}
      {headerHidden && (prefs.headerBehavior ?? 'locked') === 'smart' && (
        <div
          aria-hidden="true"
          onPointerEnter={() => setHeaderHidden(false)}
          style={{ zIndex: 'var(--z-sticky)' as unknown as number }}
          className="fixed inset-x-0 top-0 hidden h-3 md:block"
        />
      )}

      {/* Fixed Smart Liquid Glass Top Bar (auto-hide/reveal on scroll + live progress hairline) */}
      <m.header
        onPointerMove={headerSpecular.onPointerMove}
        onFocusCapture={() => {
          setHeaderFocusWithin(true);
          setHeaderHidden(false);
        }}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHeaderFocusWithin(false);
          }
        }}
        initial={false}
        animate={{ y: headerHidden ? '-100%' : '0%' }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        style={{ zIndex: 'var(--z-sticky)' as unknown as number }}
        className={`smart-header-surface specular-sheen fixed inset-x-0 top-0 border-b pt-[env(safe-area-inset-top)] transition-[border-color,box-shadow,background-color] duration-200 ${glassClassName(
          prefs.glassStyle,
          prefs.reducedTransparency,
          false
        )} rounded-none border-x-0 border-t-0 ${
          headerScrolled
            ? 'border-line-strong/65 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.52)]'
            : 'border-line/70 shadow-none'
        }`}
      >
        <OfflineBanner />
        {state.adminConfig.maintenanceEnabled && (
          <div className="border-b border-warning/35 bg-warning/12 px-4 py-2 text-center text-xs font-medium text-warning">
            {state.adminConfig.maintenanceMessage || 'Scheduled maintenance is underway.'}
          </div>
        )}
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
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
              aria-label="Open full search"
              onClick={() => navigatePath('/search')}
              className="grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <Search className="size-[18px]" />
            </button>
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
            <PWAInstallButton
              variant="topbar"
              onInstalled={() => notify('XYERO installed! Open it anytime from your home screen.')}
            />
            <button
              type="button"
              aria-label={unreadNoticeCount ? `Notifications, ${unreadNoticeCount} unread` : 'Notifications'}
              onClick={() => navigatePath('/notifications')}
              className="relative grid size-10 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <Bell className="size-[18px]" />
              {unreadNoticeCount > 0 && (
                <span aria-hidden="true" className="absolute right-2 top-2 size-2 rounded-full bg-danger ring-2 ring-panel" />
              )}
            </button>
            {testSession || (auth.configured && auth.session) ? (
              <button
                type="button"
                onClick={handleTestSignOut}
                title={testSession?.email ?? auth.session?.user.email ?? auth.userId ?? 'Signed in'}
                className="min-h-10 rounded-xl border border-line bg-subtle px-3 text-xs font-semibold text-ink transition-colors hover:border-line-strong"
              >
                Sign out
              </button>
            ) : (
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <ActionButton
                  variant="secondary"
                  size="sm"
                  onClick={() => openAuth('signin')}
                >
                  Sign in
                </ActionButton>
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={() => openAuth('signup')}
                >
                  Sign up
                </ActionButton>
              </span>
            )}
            <span className="hidden lg:inline-flex">
              <ActionButton
                variant={isGuest ? 'secondary' : 'primary'}
                size="sm"
                onClick={() => {
                  if (!requireAuth('Creating posts')) return;
                  setShowCreate(true);
                }}
                className={
                  isGuest
                    ? 'ml-1'
                    : 'ml-1 shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--xyero-accent-fill-btn)_75%,transparent)]'
                }
              >
                {isGuest ? <Lock className="size-3.5 text-muted" /> : <Plus className="size-4" />}
                <span>Create</span>
              </ActionButton>
            </span>
          </div>
        </div>
        {/* GPU-composited bottom scroll progress hairline */}
        <m.div
          aria-hidden="true"
          style={{ scaleX: progressScaleX }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left bg-gradient-to-r from-brand via-accent-cyan to-mint"
        />
      </m.header>

      {/* Main Responsive Multi-Column Shell (clean fixed 64px header clearance + bottom for LiquidDock) */}
      <div
        className={`relative z-10 mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 pb-[calc(96px+env(safe-area-inset-bottom))] sm:px-6 lg:grid-cols-[232px_minmax(0,1fr)] lg:pb-14 lg:px-8 ${
          state.adminConfig.maintenanceEnabled
            ? 'pt-[calc(7.5rem+env(safe-area-inset-top))] lg:pt-[calc(8rem+env(safe-area-inset-top))]'
            : 'pt-[calc(5.25rem+env(safe-area-inset-top))] lg:pt-[calc(5.75rem+env(safe-area-inset-top))]'
        } ${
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
                aria-current={route.name === 'saved' ? 'page' : undefined}
                onClick={() => {
                  if (!requireAuth('Saved Library')) return;
                  navigatePath('/saved');
                }}
                className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors ${
                  route.name === 'saved'
                    ? 'bg-action/12 text-brand font-semibold'
                    : 'text-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                <Bookmark className="size-[18px]" />
                <span>Saved Library</span>
                {isGuest ? (
                  <Lock className="ml-auto size-3.5 text-muted/80" aria-label="Locked in guest mode" />
                ) : (
                  <span className="ml-auto font-mono text-xs tabular-nums">
                    {state.savedPostIds.length + state.savedPersonIds.length}
                  </span>
                )}
              </button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => navigatePath(adminPath('overview'))}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-brand transition-colors hover:bg-action/12"
                >
                  <Shield className="size-[18px]" />
                  <span>Admin Portal</span>
                  {openModerationCount > 0 && (
                    <span className="ml-auto font-mono text-xs text-danger tabular-nums">
                      {openModerationCount}
                    </span>
                  )}
                </button>
              )}
              <PWAInstallButton
                variant="sidebar"
                onInstalled={() => notify('XYERO installed! Open it anytime from your desktop or home screen.')}
              />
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
              onClick={() => {
                if (isGuest) {
                  setGuestPrompt({ open: true, reason: 'Builder profiles' });
                  return;
                }
                navigate('Profile');
              }}
              className="surface-card surface-card-interactive flex items-center gap-3 rounded-2xl p-3 text-left"
            >
              <OverlapAvatar
                src={viewerPerson.photo}
                name={isGuest ? 'Guest Builder' : viewerPerson.name}
                size={38}
                overlapScore={isGuest ? 0 : 100}
                showRing={!isGuest}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-bold text-ink">
                  {isGuest ? 'Guest Builder' : viewerPerson.name}
                </p>
                <p className="truncate text-xs text-muted">
                  {isGuest ? 'Limited preview · Sign in' : `@${viewerPerson.username} · ${viewerPerson.domain}`}
                </p>
              </div>
              {isGuest && <Lock className="size-3.5 shrink-0 text-brand" />}
            </button>

            <footer className="flex flex-wrap gap-x-2.5 gap-y-1 px-2 text-[11px] text-muted/80">
              <button type="button" onClick={() => navigatePath('/legal/privacy')} className="hover:text-ink">Privacy</button>
              <span>·</span>
              <button type="button" onClick={() => navigatePath('/legal/terms')} className="hover:text-ink">Terms</button>
              <span>·</span>
              <button type="button" onClick={() => navigatePath('/legal/grievance')} className="hover:text-ink">Grievance</button>
              <span>·</span>
              <button type="button" onClick={() => navigatePath('/legal/ai-policy')} className="hover:text-ink">AI Policy</button>
            </footer>
          </div>
        </aside>

        {/* Primary Screen Outlet (lazy routes with ErrorBoundary + Suspense + ViewTransition) */}
        <main className="min-w-0">
          {isGuest && route.name !== 'home' && (
            <PinnedGuestPost
              compact
              onSignIn={() => openAuth('signin')}
              onSignUp={() => openAuth('signup')}
            />
          )}
          <ViewErrorBoundary label={route.name}>
            <Suspense fallback={<ViewFallback />}>
              <ViewTransition transitionKey={viewingPerson ? `person-${viewingPerson.id}` : `${route.name}-${route.name === 'project' ? route.pid : route.name === 'hub' ? `${route.hubId}-${route.tab}` : route.name === 'legal' ? route.doc : route.name === 'publicProfile' ? route.username : ''}`}>
              {route.name === 'hub' ? (
                (() => {
                  const foundHub = state.hubs.find((h) => h.id === route.hubId);
                  if (!foundHub) {
                    return <NotFoundScreen pathname={hubPath(route.hubId)} onNavigate={navigatePath} />;
                  }
                  return (
                    <HubDetailScreen
                      hub={foundHub}
                      activeTab={route.tab}
                      joined={!isGuest && state.joinedHubIds.includes(foundHub.id)}
                      justJoined={welcomeHubId === foundHub.id}
                      isGuest={isGuest}
                      posts={visiblePosts}
                      events={state.events}
                      people={visiblePeople}
                      followedIds={isGuest ? [] : state.followedIds}
                      thread={state.threads.find((t) => t.person.id === `hub-thread-${foundHub.id}`)}
                      onTabChange={(nextTab) => navigatePath(hubPath(foundHub.id, nextTab))}
                      onDismissWelcome={() => setWelcomeHubId(null)}
                      onToggleJoin={handleToggleHub}
                      onPostMessage={handlePostHubMessage}
                      onOpenInboxThread={(h) => {
                        if (!requireAuth('Hub channels')) return;
                        setInboxInitialThreadId(`hub-thread-${h.id}`);
                        setInboxInitialTab('Team Chats');
                        navigate('Inbox');
                      }}
                      onToggleFollow={(id) => {
                        if (!requireAuth('Following builders')) return;
                        setState((prev) => ({ ...prev, followedIds: toggleArr(prev.followedIds, id) }));
                        syncWrite(() => workerApi.toggleFollow(id, auth.accessToken));
                      }}
                      onOpenCreate={() => {
                        if (!requireAuth('Creating posts')) return;
                        setShowCreate(true);
                      }}
                      onNavigate={navigatePath}
                    />
                  );
                })()
              ) : route.name === 'settingsProfile' ? (
                <ProfileEditScreen
                  profile={state.profile}
                  currentAvatar={viewerPerson.photo}
                  people={mergedPeople}
                  onNavigate={navigatePath}
                  onSave={(nextProfile, nextAvatar) => {
                    setState((prev) => ({
                      ...prev,
                      profile: nextProfile,
                      avatarUrl: nextAvatar ?? prev.avatarUrl,
                    }));
                    syncWrite(() => workerApi.updateProfile(nextProfile, nextAvatar, auth.accessToken));
                    notify('Profile saved');
                  }}
                />
              ) : route.name === 'project' ? (
                (() => {
                  const found = mergedPosts.find(
                    (p) => normalizePidSlug(p.projectPid) === route.pid || p.id.toUpperCase() === route.pid
                  );
                  if (!found) {
                    return <NotFoundScreen pathname={`/p/${route.pid}`} onNavigate={navigatePath} />;
                  }
                  return (
                    <ProjectDetailScreen
                      post={found}
                      viewerId={viewerPerson.id}
                      isSaved={!isGuest && state.savedPostIds.includes(found.id)}
                      alreadyApplied={
                        !isGuest &&
                        state.applications.some(
                          (a) => a.projectId === found.id && a.direction === 'outgoing'
                        )
                      }
                      commentCount={found.commentCount + (commentCounts[found.id] ?? 0)}
                      applications={state.applications}
                      onToggleSave={(post) => {
                        if (!requireAuth('Saving projects')) return;
                        setState((prev) => ({ ...prev, savedPostIds: toggleArr(prev.savedPostIds, post.id) }));
                        notify(state.savedPostIds.includes(post.id) ? 'Removed from saved' : `Saved ${post.projectPid}`);
                      }}
                      onApply={handleApplyToProject}
                      onUpdateApplication={handleUpdateApplication}
                      onUpdatePost={(postId, patch) => {
                        if (!requireAuth('Editing projects')) return;
                        setState((prev) => ({
                          ...prev,
                          posts: prev.posts.map((p) => (p.id === postId ? { ...p, ...patch } : p)),
                        }));
                        notify('Project updated');
                      }}
                      onDeletePost={(postId) => {
                        if (!requireAuth('Deleting projects')) return;
                        setState((prev) => ({
                          ...prev,
                          posts: prev.posts.filter((p) => p.id !== postId),
                        }));
                        notify('Project removed');
                      }}
                      onOpenComments={(post) => {
                        if (!requireAuth('Commenting on posts')) return;
                        setCommentsPost(post);
                      }}
                      onOpenReport={(post) => {
                        if (!requireAuth('Reporting posts')) return;
                        setReportTarget({
                          entityType: 'listing',
                          entityId: post.id,
                          targetTitle: post.title,
                          targetExcerpt: post.description,
                          targetAuthor: post.author.name,
                          authorId: post.author.id,
                        });
                      }}
                      onNavigate={navigatePath}
                    />
                  );
                })()
              ) : route.name === 'search' ? (
                <SearchResultsScreen
                  initialQuery={route.query}
                  people={visiblePeople}
                  posts={visiblePosts}
                  commentsState={state.commentsNormalized}
                  recentSearches={state.recentSearches}
                  onCommitSearch={(term) =>
                    setState((prev) => ({
                      ...prev,
                      recentSearches: [term, ...prev.recentSearches.filter((x) => x !== term)].slice(0, 8),
                    }))
                  }
                  onClearRecent={() => setState((prev) => ({ ...prev, recentSearches: [] }))}
                  onNavigate={navigatePath}
                />
              ) : route.name === 'notifications' ? (
                <NotificationsScreen
                  notices={state.notices}
                  prefs={state.notificationPrefs}
                  onUpdatePrefs={(next) =>
                    setState((prev) => ({ ...prev, notificationPrefs: next }))
                  }
                  onReadAll={() => {
                    setState((prev) => ({
                      ...prev,
                      notices: prev.notices.map((n) => ({ ...n, unread: false })),
                    }));
                    syncWrite(() => workerApi.readAllNotifications(auth.accessToken));
                  }}
                  onOpenNotice={(n) => {
                    setState((prev) => ({
                      ...prev,
                      notices: prev.notices.map((item) =>
                        item.id === n.id ? { ...item, unread: false } : item
                      ),
                    }));
                    if (n.id && !n.id.startsWith('seed-') && !n.id.startsWith('ntf-')) {
                      syncWrite(() => workerApi.readNotification(n.id, auth.accessToken));
                    }
                    if (n.target === 'hub' && n.refId) {
                      const hub = state.hubs.find((h) => h.id === n.refId);
                      if (hub) {
                        navigatePath(hubPath(hub.id));
                        return;
                      }
                    }
                    if (n.target === 'inbox' || n.target === 'applications') {
                      setInboxInitialTab(n.target === 'applications' ? 'Requests' : 'Team Chats');
                      navigate('Inbox');
                    } else if (n.target === 'project' && n.refId) {
                      const p = state.posts.find((x) => x.id === n.refId);
                      if (p) navigatePath(projectPath(p.projectPid));
                    } else if (n.target === 'profile') {
                      navigate('Profile');
                    }
                  }}
                />
              ) : route.name === 'saved' ? (
                <SavedLibraryScreen
                  savedPosts={state.posts.filter((p) => state.savedPostIds.includes(p.id))}
                  savedPeople={mergedPeople.filter((p) => state.savedPersonIds.includes(p.id))}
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
                  onNavigate={navigatePath}
                />
              ) : route.name === 'legal' ? (
                <LegalScreen
                  doc={route.doc}
                  onNavigate={navigatePath}
                  onSubmitGrievance={handleSubmitGrievance}
                />
              ) : route.name === 'notFound' ? (
                <NotFoundScreen pathname={route.pathname} onNavigate={navigatePath} />
              ) : route.name === 'publicProfile' ? (
                (() => {
                  const found = mergedPeople.find(
                    (p) => p.username.toLowerCase() === route.username.toLowerCase()
                  );
                  if (!found) {
                    if (route.username.toLowerCase() === viewerPerson.username.toLowerCase()) {
                      return (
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
                          onOpenSaved={() => navigatePath('/saved')}
                          onOpenOnboarding={() => navigatePath('/onboarding')}
                          onOpenEditProfile={() => navigatePath('/settings/profile')}
                          onSelectBadge={setActiveBadge}
                          savedCount={state.savedPostIds.length + state.savedPersonIds.length}
                        />
                      );
                    }
                    return <NotFoundScreen pathname={`/u/${route.username}`} onNavigate={navigatePath} />;
                  }
                  return (
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => window.history.length > 1 ? window.history.back() : navigatePath('/')}
                        className="text-sm font-semibold text-brand hover:underline"
                      >
                        ← Back
                      </button>
                      <ProfileView
                        profile={{ ...state.profile, rhythm: found.rhythm ?? state.profile.rhythm }}
                        isViewer={false}
                        personOverride={found}
                        buildingMinutes={buildingMinutes}
                        scrollingMinutes={scrollingMinutes}
                        dailyLimitHours={prefs.dailyLimitHours}
                        onSaveRhythm={() => {}}
                        onOpenSettings={() => setShowSettings(true)}
                        onOpenWellbeingModal={() => setShowWellbeing(true)}
                        onOpenSaved={() => navigatePath('/saved')}
                        onOpenOnboarding={() => navigatePath('/onboarding')}
                        onSelectBadge={setActiveBadge}
                        onSendRequest={handleSendCollabRequest}
                        requestSent={state.sentInviteIds.includes(found.id)}
                        savedCount={state.savedPostIds.length + state.savedPersonIds.length}
                      />
                    </div>
                  );
                })()
              ) : viewingPerson ? (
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
                    onOpenSaved={() => navigatePath('/saved')}
                    onOpenOnboarding={() => navigatePath('/onboarding')}
                    onSelectBadge={setActiveBadge}
                    onSendRequest={handleSendCollabRequest}
                    requestSent={state.sentInviteIds.includes(viewingPerson.id)}
                    savedCount={state.savedPostIds.length + state.savedPersonIds.length}
                  />
                </div>
              ) : route.name === 'home' ? (
                <HomeFeed
                  posts={visiblePosts}
                  likedIds={isGuest ? [] : state.likedIds}
                  savedIds={isGuest ? [] : state.savedPostIds}
                  followedIds={isGuest ? [] : state.followedIds}
                  appliedPostIds={
                    isGuest
                      ? []
                      : state.applications.filter((a) => a.direction === 'outgoing').map((a) => a.projectId)
                  }
                  commentCounts={commentCounts}
                  viewerId={viewerPerson.id}
                  defaultTab={prefs.defaultFeedTab}
                  isGuest={isGuest}
                  onGuestSignIn={() => openAuth('signin')}
                  onGuestSignUp={() => openAuth('signup')}
                  onToggleLike={(id) => {
                    if (!requireAuth('Liking & reacting to posts')) return;
                    setState((prev) => ({ ...prev, likedIds: toggleArr(prev.likedIds, id) }));
                    syncWrite(() => workerApi.toggleReaction(id, 'like', auth.accessToken));
                  }}
                  onToggleSave={(post) => {
                    if (!requireAuth('Saving posts')) return;
                    setState((prev) => ({ ...prev, savedPostIds: toggleArr(prev.savedPostIds, post.id) }));
                    syncWrite(() => workerApi.toggleSave('listing', post.id, auth.accessToken));
                    notify(state.savedPostIds.includes(post.id) ? 'Removed from saved' : `Saved ${post.projectPid}`);
                  }}
                  onOpenProject={(post) => navigatePath(projectPath(post.projectPid))}
                  onRequestJoin={(post) => {
                    if (!requireAuth('Applying to projects')) return;
                    navigatePath(projectPath(post.projectPid));
                  }}
                  onManageProject={(post) => navigatePath(projectPath(post.projectPid))}
                  onOpenComments={(post) => {
                    if (!requireAuth('Commenting on posts')) return;
                    setCommentsPost(post);
                  }}
                  onSharePost={handleSharePost}
                  onOpenPerson={(p) =>
                    p.id === viewerPerson.id ? navigate('Profile') : navigatePath(profilePath(p.username))
                  }
                  onReportPost={(post) => {
                    if (!requireAuth('Reporting posts')) return;
                    setReportTarget({
                      entityType: 'listing',
                      entityId: post.id,
                      targetTitle: post.title,
                      targetExcerpt: post.description,
                      targetAuthor: post.author.name,
                      authorId: post.author.id,
                    });
                  }}
                  onBlockUser={(person) => {
                    if (!requireAuth('Blocking users')) return;
                    setState((prev) => ({
                      ...prev,
                      blockedPersonIds: [...new Set([...prev.blockedPersonIds, person.id])],
                    }));
                    notify(`Blocked ${person.name}`);
                  }}
                  onHidePost={(id) => {
                    if (!requireAuth('Hiding posts')) return;
                    setState((prev) => ({ ...prev, hiddenPostIds: [...prev.hiddenPostIds, id] }));
                    notify('Hidden from your feed');
                  }}
                  onOpenCreate={() => {
                    if (!requireAuth('Creating posts')) return;
                    setShowCreate(true);
                  }}
                />
              ) : route.name === 'match' ? (
                <MindMatchView
                  people={visiblePeople}
                  posts={visiblePosts}
                  viewerWindow={state.profile.availabilityWindow}
                  savedPersonIds={isGuest ? [] : state.savedPersonIds}
                  sentInviteIds={isGuest ? [] : state.sentInviteIds}
                  glassStyle={prefs.glassStyle}
                  reducedTransparency={prefs.reducedTransparency}
                  onToggleSavePerson={(person) => {
                    if (!requireAuth('Saving builders')) return;
                    setState((prev) => ({
                      ...prev,
                      savedPersonIds: toggleArr(prev.savedPersonIds, person.id),
                    }));
                    syncWrite(() => workerApi.toggleSave('profile', person.id, auth.accessToken));
                    notify(state.savedPersonIds.includes(person.id) ? 'Removed saved builder' : `Saved ${person.name}`);
                  }}
                  onOpenPerson={(p) => navigatePath(profilePath(p.username))}
                  onSendRequest={handleSendCollabRequest}
                  onOpenProject={(post) => navigatePath(projectPath(post.projectPid))}
                />
              ) : route.name === 'explore' ? (
                <ExploreView
                  campusScope={prefs.campusScope}
                  onCampusScopeChange={(campusScope) =>
                    setState((prev) => ({ ...prev, prefs: { ...prev.prefs, campusScope } }))
                  }
                  posts={visiblePosts}
                  people={visiblePeople}
                  hubs={state.hubs}
                  events={state.events}
                  joinedHubIds={isGuest ? [] : state.joinedHubIds}
                  followedIds={isGuest ? [] : state.followedIds}
                  isGuest={isGuest}
                  onToggleHub={handleToggleHub}
                  onOpenHub={(hub) => {
                    navigatePath(hubPath(hub.id));
                  }}
                  onToggleFollow={(id) => {
                    if (!requireAuth('Following builders')) return;
                    setState((prev) => ({ ...prev, followedIds: toggleArr(prev.followedIds, id) }));
                    syncWrite(() => workerApi.toggleFollow(id, auth.accessToken));
                  }}
                  onOpenProject={(post) => navigatePath(projectPath(post.projectPid))}
                  onOpenPerson={(p) => navigatePath(profilePath(p.username))}
                />
              ) : route.name === 'inbox' ? (
                <InboxView
                  threads={state.threads}
                  invites={state.invites}
                  applications={state.applications}
                  notices={state.notices}
                  initialTab={inboxInitialTab}
                  initialThreadId={inboxInitialThreadId}
                  onOpenHub={(hubId) => {
                    const hub = state.hubs.find((h) => h.id === hubId);
                    if (hub) navigatePath(hubPath(hub.id));
                  }}
                  onOpenNotice={handleOpenNotice}
                  onReadAllNotices={handleReadAllNotices}
                  onClearReadNotices={handleClearReadNotices}
                  onRespondInvite={(id, accepted) => {
                    if (!requireAuth('Responding to invitations')) return;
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
                    if (!requireAuth('Accepting messages')) return;
                    setState((prev) => ({
                      ...prev,
                      threads: prev.threads.map((t) =>
                        t.person.id === personId ? { ...t, status: 'connected', unread: false } : t
                      ),
                    }));
                    notify('Conversation unlocked');
                  }}
                  onDeclineThread={(personId) => {
                    if (!requireAuth('Managing requests')) return;
                    setState((prev) => ({
                      ...prev,
                      threads: prev.threads.filter((t) => t.person.id !== personId),
                    }));
                    notify('Request declined');
                  }}
                  onBlockThread={(personId) => {
                    if (!requireAuth('Blocking users')) return;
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
                    if (!requireAuth('Managing blocked users')) return;
                    setState((prev) => ({
                      ...prev,
                      blockedPersonIds: prev.blockedPersonIds.filter((id) => id !== personId),
                      threads: prev.threads.map((t) =>
                        t.person.id === personId ? { ...t, status: 'connected' } : t
                      ),
                    }));
                    notify('User unblocked');
                  }}
                  onOpenPerson={(p) => navigatePath(profilePath(p.username))}
                  onOpenProjectByPid={(pid) => navigatePath(projectPath(pid))}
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
                  onOpenSaved={() => {
                    if (!requireAuth('Saved Library')) return;
                    navigatePath('/saved');
                  }}
                  onOpenOnboarding={() => navigatePath('/onboarding')}
                  onOpenEditProfile={() => {
                    if (!requireAuth('Editing your profile')) return;
                    navigatePath('/settings/profile');
                  }}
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
                  {state.hubs.slice(0, 3).map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => navigatePath(hubPath(hub.id))}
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

      {/* Unified 5-Slot WCAG 2.2 AA Floating Liquid Glass Bottom Dock + Mobile Create (+) Orb */}
      <LiquidDock
        active={active}
        onSelect={navigate}
        onCreate={() => {
          if (!requireAuth('Creating posts')) return;
          setShowCreate(true);
        }}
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
        onOpenCreate={() => {
          if (!requireAuth('Creating posts')) return;
          setShowCreate(true);
        }}
        onOpenSettings={() => setShowSettings(true)}
        onOpenWellbeing={() => setShowWellbeing(true)}
      />

      {/* Lazy-Loaded Split Modals & Bottom Sheets */}
      <ViewErrorBoundary label="overlay">
        <Suspense fallback={null}>
          <AnimatePresence>
            {showCreate && (
              <CreatePostModal
                key="create-post-studio"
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
                        images_json: post.images ?? [],
                        youtube_url: post.youtubeUrl,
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
          </AnimatePresence>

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
              profile={state.profile}
              consent={state.consent}
              notificationPrefs={state.notificationPrefs}
              blockedPeople={mergedPeople.filter((p) => state.blockedPersonIds.includes(p.id))}
              onChange={(next) => setState((prev) => ({ ...prev, prefs: next }))}
              onUpdateProfile={(patch) =>
                setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }))
              }
              onUpdateConsent={(next) => setState((prev) => ({ ...prev, consent: next }))}
              onUpdateNotificationPrefs={(next) =>
                setState((prev) => ({ ...prev, notificationPrefs: next }))
              }
              onUnblockPerson={(personId) => {
                setState((prev) => ({
                  ...prev,
                  blockedPersonIds: prev.blockedPersonIds.filter((id) => id !== personId),
                }));
                notify('User unblocked');
              }}
              onExportWorkspace={() => {
                try {
                  const blob = new Blob([JSON.stringify(state, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'xyero-workspace-export.json';
                  a.click();
                  URL.revokeObjectURL(url);
                  notify('Exported workspace JSON');
                } catch {
                  notify('Could not export workspace');
                }
              }}
              onClose={() => setShowSettings(false)}
              onResetDemo={handleResetDemo}
              onPreviewWellbeing={() => setShowWellbeing(true)}
              onNavigate={navigatePath}
              isAdmin={isAdmin}
              onDeleteAccount={() => {
                localStorage.removeItem(STORAGE_KEY);
                setState(loadState());
                setShowSettings(false);
                navigatePath('/');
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
              onReadAll={handleReadAllNotices}
              onClearRead={handleClearReadNotices}
              onOpenNotice={handleOpenNotice}
              onOpenInbox={() => {
                setInboxInitialTab('Activity');
                navigate('Inbox');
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
          {reportTarget && (
            <ReportModal
              target={reportTarget}
              reporterName={viewerPerson.name}
              onClose={() => setReportTarget(null)}
              onOpenQueue={() => navigatePath(adminPath('moderation'))}
              isAdmin={isAdmin}
              onSubmitReport={(item, blockAuthor) => {
                setState((prev) => ({
                  ...prev,
                  moderationQueue: [item, ...prev.moderationQueue],
                  hiddenPostIds:
                    item.entityType === 'listing' &&
                    (prev.adminConfig.autoHideReportedPosts || item.priority === 'legal_order' || item.priority === 'nudity_impersonation')
                      ? [...new Set([...prev.hiddenPostIds, item.entityId])]
                      : prev.hiddenPostIds,
                  blockedPersonIds:
                    blockAuthor && reportTarget.authorId
                      ? [...new Set([...prev.blockedPersonIds, reportTarget.authorId])]
                      : prev.blockedPersonIds,
                }));
                syncWrite(() =>
                  workerApi.report(
                    {
                      entity_type: item.entityType,
                      entity_id: item.entityId,
                      reason_code: item.reasonCode,
                      priority: item.priority,
                    },
                    auth.accessToken
                  )
                );
                notify(`Report ${item.id} queued for review`);
              }}
            />
          )}
          <GuestPromptModal
            open={guestPrompt.open}
            reason={guestPrompt.reason}
            onClose={() => setGuestPrompt({ open: false, reason: null })}
            onSignIn={() => openAuth('signin')}
            onSignUp={() => openAuth('signup')}
          />
        </Suspense>
      </ViewErrorBoundary>

      {/* Floating Scroll-to-Top quick return button */}
      <AnimatePresence>
        {showScrollTop && (
          <m.button
            type="button"
            aria-label="Scroll to top"
            initial={{ opacity: 0, y: 12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.92 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            style={{ zIndex: 'var(--z-sticky)' as unknown as number }}
            className="fixed bottom-[calc(86px+env(safe-area-inset-bottom))] right-3.5 grid size-10 place-items-center rounded-full border border-line-strong/80 bg-panel/92 text-ink shadow-[0_10px_28px_-10px_rgba(0,0,0,0.55)] backdrop-blur-xl transition-colors hover:border-brand/60 hover:text-brand lg:bottom-4 lg:right-4"
          >
            <ArrowUp className="size-4" />
          </m.button>
        )}
      </AnimatePresence>
    </div>
  );
}
