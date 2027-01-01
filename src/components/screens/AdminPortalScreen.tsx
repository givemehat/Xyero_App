import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Award,
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileClock,
  FolderKanban,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminBroadcast,
  AdminConfig,
  AdminSection,
  CampusEvent,
  CampusHub,
  DomainTopic,
  IssuedBadgeRecord,
  ModerationAction,
  ModerationAuditEntry,
  ModerationItem,
  Notice,
  Person,
  Post,
  ReportPriority,
  ThemeMode,
} from '../../types';
import {
  DEFAULT_ADMIN_ACCOUNT,
  loadTestAccounts,
  signInAdminAccount,
  type TestAccount,
} from '../../lib/testAuth';
import {
  buildAnalyticsCsv,
  computeAdminAnalytics,
  formatCompact,
  formatSignedPct,
  type AdminAnalyticsSnapshot,
  type AnalyticsRange,
} from '../../lib/adminAnalytics';
import { adminPath, projectPath } from '../../lib/router';
import { ActionButton, OverlapAvatar, XyeroLogo } from '../LiquidUI';
import {
  ActiveGrowthChart,
  HourlyHikeChart,
  MonthlyTaumChart,
  RetentionCurveChart,
  SparklineMini,
  type GrowthChartMode,
} from '../admin/AdminCharts';
import ModerationScreen from './ModerationScreen';

const DOMAINS: DomainTopic[] = [
  'AI/ML',
  'Web Dev',
  'Cybersecurity',
  'Hackathons',
  'Esports',
  'Sports',
  'Research',
  'Design',
];

const RANGES: AnalyticsRange[] = ['7D', '30D', '90D', '12M'];

const NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  group: 'Analytics & Safety' | 'Community' | 'System';
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', group: 'Analytics & Safety', icon: LayoutDashboard },
  { id: 'moderation', label: 'Moderation', group: 'Analytics & Safety', icon: ShieldAlert },
  { id: 'users', label: 'Users & Trust', group: 'Community', icon: Users },
  { id: 'projects', label: 'Projects', group: 'Community', icon: FolderKanban },
  { id: 'hubs', label: 'Hubs & Events', group: 'Community', icon: Compass },
  { id: 'badges', label: 'Proof Badges', group: 'Community', icon: Award },
  { id: 'broadcasts', label: 'Broadcasts', group: 'System', icon: Megaphone },
  { id: 'settings', label: 'Platform Controls', group: 'System', icon: SlidersHorizontal },
  { id: 'audit', label: 'Audit Log', group: 'System', icon: FileClock },
];

function downloadCsv(filename: string, rows: string[][]) {
  const escaped = rows
    .map((cols) => cols.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([escaped], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface AdminPortalScreenProps {
  section: AdminSection;
  onSelectSection: (section: AdminSection) => void;
  onNavigate: (path: string) => void;
  isAdmin: boolean;
  currentSession: TestAccount | null;
  isGuest: boolean;
  onAdminAuthenticated: (account: TestAccount) => void;
  onSignOut: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  // Live state
  people: Person[];
  posts: Post[];
  hiddenPostIds: string[];
  featuredPostIds: string[];
  hubs: CampusHub[];
  events: CampusEvent[];
  queue: ModerationItem[];
  auditLog: ModerationAuditEntry[];
  suspendedUserIds: string[];
  bannedUserIds: string[];
  verifiedUserIds: string[];
  issuedBadges: IssuedBadgeRecord[];
  broadcasts: AdminBroadcast[];
  adminConfig: AdminConfig;
  // Live mutations
  onModerationAction: (itemId: string, action: ModerationAction, note: string) => void;
  onEscalateModeration: (itemId: string, priority: ReportPriority) => void;
  onToggleSgiModeration: (itemId: string) => void;
  onToggleVerifyUser: (personId: string) => void;
  onToggleSuspendUser: (personId: string) => void;
  onToggleBanUser: (personId: string) => void;
  onToggleFeaturePost: (postId: string) => void;
  onTogglePostSgi: (postId: string) => void;
  onToggleHidePost: (postId: string) => void;
  onClosePostRoles: (postId: string) => void;
  onDeletePost: (postId: string) => void;
  onCreateHub: (hub: Omit<CampusHub, 'id'>) => void;
  onToggleHubAnchor: (hubId: string) => void;
  onUpdateHubTagline: (hubId: string, tagline: string) => void;
  onDeleteHub: (hubId: string) => void;
  onCreateEvent: (event: Omit<CampusEvent, 'id'>) => void;
  onDeleteEvent: (eventId: string) => void;
  onIssueBadge: (record: Omit<IssuedBadgeRecord, 'id' | 'issuedAt' | 'issuedBy'>) => void;
  onRevokeBadge: (badgeId: string) => void;
  onSendBroadcast: (payload: {
    title: string;
    text: string;
    category: Notice['category'];
    audience: AdminBroadcast['audience'];
  }) => void;
  onUpdateAdminConfig: (patch: Partial<AdminConfig>) => void;
  onResetAdminDefaults: () => void;
  onOpenPerson?: (person: Person) => void;
  onNotify: (msg: string) => void;
}

export default function AdminPortalScreen(props: AdminPortalScreenProps) {
  const {
    section,
    onSelectSection,
    onNavigate,
    isAdmin,
    currentSession,
    isGuest,
    onAdminAuthenticated,
    onSignOut,
    theme,
    onToggleTheme,
  } = props;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [range, setRange] = useState<AnalyticsRange>('30D');

  const localAccountsCount = useMemo(() => loadTestAccounts().length, []);

  const analytics = useMemo(
    () =>
      computeAdminAnalytics({
        people: props.people,
        localAccountsCount,
        posts: props.posts,
        hubs: props.hubs,
        events: props.events,
        queue: props.queue,
        suspendedUserIds: props.suspendedUserIds,
        bannedUserIds: props.bannedUserIds,
        verifiedUserIds: props.verifiedUserIds,
        broadcastsCount: props.broadcasts.length,
        range,
      }),
    [
      props.people,
      localAccountsCount,
      props.posts,
      props.hubs,
      props.events,
      props.queue,
      props.suspendedUserIds,
      props.bannedUserIds,
      props.verifiedUserIds,
      props.broadcasts.length,
      range,
    ]
  );

  if (!isAdmin) {
    return (
      <AdminAccessGate
        currentSession={currentSession}
        isGuest={isGuest}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onAuthenticated={onAdminAuthenticated}
        onReturnToApp={() => onNavigate('/')}
      />
    );
  }

  const openCount = props.queue.filter((q) => q.status === 'open').length;
  const activeNav = NAV_ITEMS.find((n) => n.id === section) ?? NAV_ITEMS[0];

  const handleSelect = (id: AdminSection) => {
    setMobileNavOpen(false);
    onSelectSection(id);
    onNavigate(adminPath(id));
  };

  const handleExportAnalytics = () => {
    downloadCsv(
      `xyero-admin-analytics-${range.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`,
      buildAnalyticsCsv(analytics)
    );
    props.onNotify(`Exported ${range} analytics CSV`);
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <div className="flex min-h-screen">
        {/* Desktop Admin Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-line bg-panel/75 backdrop-blur-sm lg:flex">
          <div className="flex h-16 items-center gap-3 border-b border-line px-5">
            <button
              type="button"
              onClick={() => handleSelect('overview')}
              className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85"
              aria-label="XYERO Admin Portal home"
            >
              <XyeroLogo size={23} />
              <span className="text-xs font-semibold text-muted">Admin</span>
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Admin Portal navigation">
            {(['Analytics & Safety', 'Community', 'System'] as const).map((group) => (
              <div key={group} className="space-y-1">
                <p className="px-3 pb-1.5 text-[11px] font-medium text-muted/80">
                  {group}
                </p>
                {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = item.id === section;
                  const badge = item.id === 'moderation' && openCount > 0 ? openCount : null;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => handleSelect(item.id)}
                      className={`flex min-h-10 w-full items-center justify-between rounded-xl px-3 text-[13px] transition-colors ${
                        active
                          ? 'bg-action/14 font-semibold text-ink'
                          : 'font-medium text-muted hover:bg-subtle/70 hover:text-ink'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`size-4 shrink-0 ${active ? 'text-brand' : 'text-muted'}`} />
                        <span>{item.label}</span>
                      </span>
                      {badge !== null && (
                        <span className="font-mono text-[11px] font-semibold text-danger tabular-nums">
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="border-t border-line p-3.5 space-y-2.5">
            <div className="flex items-center gap-2.5 px-1.5">
              <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-action/14 text-brand">
                <ShieldCheck className="size-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink">
                  {currentSession?.name ?? 'XYERO Admin'}
                </p>
                <p className="truncate text-[11px] text-muted">
                  {currentSession?.email ?? DEFAULT_ADMIN_ACCOUNT.email}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas text-xs font-medium text-ink transition-colors hover:bg-subtle"
              >
                <ArrowLeft className="size-3.5 text-muted" />
                <span>App</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas text-xs font-medium text-muted transition-colors hover:border-danger/40 hover:text-danger"
              >
                <LogOut className="size-3.5" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Slide-Over Admin Drawer */}
        <AnimatePresence>
          {mobileNavOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileNavOpen(false)}
                className="absolute inset-0 bg-black/60 backdrop-blur-xs"
              />
              <m.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex h-full w-[280px] max-w-[86vw] flex-col border-r border-line bg-panel shadow-2xl"
              >
                <div className="flex h-16 items-center justify-between border-b border-line px-4">
                  <div className="flex items-center gap-2.5">
                    <XyeroLogo size={22} />
                    <span className="text-xs font-semibold text-muted">Admin</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Close admin menu"
                    onClick={() => setMobileNavOpen(false)}
                    className="grid size-10 place-items-center rounded-xl text-muted hover:bg-subtle hover:text-ink"
                  >
                    <X className="size-5" />
                  </button>
                </div>
                <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                  {(['Analytics & Safety', 'Community', 'System'] as const).map((group) => (
                    <div key={group} className="space-y-1">
                      <p className="px-3 pb-1 text-[11px] font-medium text-muted/80">{group}</p>
                      {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                        const Icon = item.icon;
                        const active = item.id === section;
                        const badge = item.id === 'moderation' && openCount > 0 ? openCount : null;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleSelect(item.id)}
                            className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-sm transition-colors ${
                              active ? 'bg-action/14 font-semibold text-ink' : 'font-medium text-muted hover:bg-subtle'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Icon className={`size-4 shrink-0 ${active ? 'text-brand' : 'text-muted'}`} />
                              <span>{item.label}</span>
                            </span>
                            {badge !== null && (
                              <span className="font-mono text-xs font-semibold text-danger tabular-nums">
                                {badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </nav>
                <div className="grid grid-cols-2 gap-2 border-t border-line p-3">
                  <button
                    type="button"
                    onClick={() => onNavigate('/')}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas text-xs font-semibold text-ink"
                  >
                    <ArrowLeft className="size-3.5" /> Open app
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas text-xs font-semibold text-danger"
                  >
                    <LogOut className="size-3.5" /> Sign out
                  </button>
                </div>
              </m.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Executive Bar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-canvas/88 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label="Open admin menu"
                onClick={() => setMobileNavOpen(true)}
                className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-panel text-ink lg:hidden"
              >
                <Menu className="size-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-display text-base font-bold tracking-tight text-ink sm:text-[18px]">
                  {activeNav.label}
                </h1>
                <p className="hidden truncate text-[11px] text-muted sm:block">
                  XYERO Admin · {activeNav.group}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {section === 'overview' && (
                <div
                  role="group"
                  aria-label="Analytics timeframe"
                  className="hidden items-center rounded-xl border border-line bg-panel p-1 sm:inline-flex"
                >
                  {RANGES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={range === r}
                      onClick={() => setRange(r)}
                      className={`min-h-7 rounded-lg px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                        range === r
                          ? 'bg-subtle text-ink shadow-xs'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}

              {props.adminConfig.maintenanceEnabled && (
                <span className="hidden items-center gap-1.5 text-xs font-medium text-warning md:inline-flex">
                  <AlertTriangle className="size-3.5" /> Maintenance on
                </span>
              )}

              {section === 'overview' && (
                <button
                  type="button"
                  onClick={handleExportAnalytics}
                  className="hidden min-h-9 items-center gap-1.5 rounded-xl border border-line bg-panel px-3 text-xs font-medium text-ink transition-colors hover:bg-subtle md:inline-flex"
                >
                  <Download className="size-3.5 text-muted" />
                  <span>Export CSV</span>
                </button>
              )}

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="grid size-9 place-items-center rounded-xl border border-line bg-panel text-muted transition-colors hover:bg-subtle hover:text-ink"
              >
                {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="hidden min-h-9 items-center gap-1.5 rounded-xl border border-line bg-panel px-3 text-xs font-semibold text-ink transition-colors hover:bg-subtle sm:inline-flex"
              >
                <span>Open app</span>
                <ArrowUpRight className="size-3.5 text-muted" />
              </button>
            </div>
          </header>

          {/* Content Outlet */}
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-7">
            <m.div
              key={section}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto w-full max-w-[1220px]"
            >
              {section === 'overview' && (
                <OverviewAnalyticsSection
                  analytics={analytics}
                  range={range}
                  onChangeRange={setRange}
                  onExportCsv={handleExportAnalytics}
                  queue={props.queue}
                  auditLog={props.auditLog}
                  onJump={handleSelect}
                />
              )}

              {section === 'moderation' && (
                <ModerationScreen
                  embedded
                  initialTab="queue"
                  queue={props.queue}
                  auditLog={props.auditLog}
                  posts={props.posts}
                  onTakeAction={props.onModerationAction}
                  onEscalatePriority={props.onEscalateModeration}
                  onToggleSgiFlag={props.onToggleSgiModeration}
                  onNavigate={onNavigate}
                />
              )}

              {section === 'audit' && (
                <ModerationScreen
                  embedded
                  initialTab="audit"
                  queue={props.queue}
                  auditLog={props.auditLog}
                  posts={props.posts}
                  onTakeAction={props.onModerationAction}
                  onEscalatePriority={props.onEscalateModeration}
                  onToggleSgiFlag={props.onToggleSgiModeration}
                  onNavigate={onNavigate}
                />
              )}

              {section === 'users' && (
                <UsersTrustSection
                  people={props.people}
                  verifiedUserIds={props.verifiedUserIds}
                  suspendedUserIds={props.suspendedUserIds}
                  bannedUserIds={props.bannedUserIds}
                  onToggleVerify={props.onToggleVerifyUser}
                  onToggleSuspend={props.onToggleSuspendUser}
                  onToggleBan={props.onToggleBanUser}
                  onOpenPerson={props.onOpenPerson}
                  onNotify={props.onNotify}
                />
              )}

              {section === 'projects' && (
                <ProjectsSection
                  posts={props.posts}
                  hiddenPostIds={props.hiddenPostIds}
                  featuredPostIds={props.featuredPostIds}
                  onToggleFeature={props.onToggleFeaturePost}
                  onToggleSgi={props.onTogglePostSgi}
                  onToggleHide={props.onToggleHidePost}
                  onCloseRoles={props.onClosePostRoles}
                  onDelete={props.onDeletePost}
                  onNavigate={onNavigate}
                />
              )}

              {section === 'hubs' && (
                <HubsEventsSection
                  hubs={props.hubs}
                  events={props.events}
                  onCreateHub={props.onCreateHub}
                  onToggleAnchor={props.onToggleHubAnchor}
                  onUpdateTagline={props.onUpdateHubTagline}
                  onDeleteHub={props.onDeleteHub}
                  onCreateEvent={props.onCreateEvent}
                  onDeleteEvent={props.onDeleteEvent}
                />
              )}

              {section === 'badges' && (
                <BadgesSection
                  people={props.people}
                  issuedBadges={props.issuedBadges}
                  onIssue={props.onIssueBadge}
                  onRevoke={props.onRevokeBadge}
                />
              )}

              {section === 'broadcasts' && (
                <BroadcastsSection
                  broadcasts={props.broadcasts}
                  onSend={props.onSendBroadcast}
                />
              )}

              {section === 'settings' && (
                <PlatformControlsSection
                  config={props.adminConfig}
                  onUpdate={props.onUpdateAdminConfig}
                  onResetDefaults={props.onResetAdminDefaults}
                />
              )}
            </m.div>
          </main>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Access Gate                                  */
/* -------------------------------------------------------------------------- */

function AdminAccessGate({
  currentSession,
  isGuest,
  theme,
  onToggleTheme,
  onAuthenticated,
  onReturnToApp,
}: {
  currentSession: TestAccount | null;
  isGuest: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (account: TestAccount) => void;
  onReturnToApp: () => void;
}) {
  const [email, setEmail] = useState(DEFAULT_ADMIN_ACCOUNT.email);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = signInAdminAccount(email, password);
    if (res.error || !res.account) {
      setError(res.error ?? 'Unable to verify administrator credentials.');
      return;
    }
    setError('');
    onAuthenticated(res.account);
  };

  const handleInstantLogin = () => {
    const res = signInAdminAccount(DEFAULT_ADMIN_ACCOUNT.email, DEFAULT_ADMIN_ACCOUNT.password);
    if (res.account) {
      setError('');
      onAuthenticated(res.account);
    } else {
      setError(res.error ?? 'Admin login failed.');
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12 text-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(129,140,248,0.12),transparent_58%)]"
      />

      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="grid size-10 place-items-center rounded-xl border border-line bg-panel text-muted hover:text-ink"
        >
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
      </div>

      <m.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-[420px] rounded-2xl border border-line bg-panel p-7 sm:p-8"
      >
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <XyeroLogo size={24} />
            <span className="text-xs font-semibold text-muted">Admin</span>
          </div>
          <Lock className="size-4 text-muted" />
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Admin portal sign in
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Restricted to verified XYERO administrators for analytics, moderation, and platform controls.
        </p>

        {(isGuest || (currentSession && currentSession.role !== 'admin')) && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-warning/35 bg-warning/10 p-3 text-xs leading-relaxed text-warning">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>
              {isGuest
                ? 'Guest preview cannot access Admin. Sign in with an administrator account.'
                : `Signed in as ${currentSession?.email} (Member). Switch to an admin account to continue.`}
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3.5">
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs font-medium text-text-secondary">
              Admin email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
              placeholder="admin@xyero.space"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-xs font-medium text-text-secondary">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
              placeholder="Enter admin password"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-xs font-medium text-danger">
              {error}
            </p>
          )}

          <ActionButton type="submit" variant="primary" size="md" className="w-full justify-center">
            Sign in
          </ActionButton>
        </form>

        <div className="mt-4 border-t border-line pt-4 space-y-2">
          <button
            type="button"
            onClick={handleInstantLogin}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-brand/35 bg-action/10 px-4 text-xs font-semibold text-brand transition-colors hover:bg-action/18"
          >
            <ShieldCheck className="size-4" />
            <span>Instant admin login ({DEFAULT_ADMIN_ACCOUNT.email})</span>
          </button>
          <p className="text-center font-mono text-[11px] text-muted">
            {DEFAULT_ADMIN_ACCOUNT.email} / {DEFAULT_ADMIN_ACCOUNT.password}
          </p>
        </div>

        <button
          type="button"
          onClick={onReturnToApp}
          className="mt-5 flex min-h-10 w-full items-center justify-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="size-3.5" />
          <span>Return to XYERO</span>
        </button>
      </m.div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                     1. Executive Overview & Analytics                      */
/* -------------------------------------------------------------------------- */

function OverviewAnalyticsSection({
  analytics,
  range,
  onChangeRange,
  onExportCsv,
  queue,
  auditLog,
  onJump,
}: {
  analytics: AdminAnalyticsSnapshot;
  range: AnalyticsRange;
  onChangeRange: (r: AnalyticsRange) => void;
  onExportCsv: () => void;
  queue: ModerationItem[];
  auditLog: ModerationAuditEntry[];
  onJump: (s: AdminSection) => void;
}) {
  const [chartMode, setChartMode] = useState<GrowthChartMode>('tau_taum');
  const now = Date.now();
  const openItems = useMemo(
    () => queue.filter((q) => q.status === 'open').sort((a, b) => a.slaDueAt - b.slaDueAt),
    [queue]
  );
  const breached = openItems.filter((q) => q.slaDueAt < now).length;
  const maxDomainEng = Math.max(
    1,
    ...analytics.domainBreakdown.map((d) => d.likes + d.comments)
  );

  return (
    <div className="space-y-6">
      {/* Executive Header Row */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
            Audience &amp; platform health
          </h2>
          <p className="text-sm text-muted">
            <span className="font-semibold text-mint tabular-nums">
              +{formatCompact(analytics.userHikeToday)} user hike today
            </span>
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">
              {formatCompact(analytics.taum)} monthly active (TAUM)
            </span>
            <span aria-hidden="true"> · </span>
            <span>
              {openItems.length} open report{openItems.length === 1 ? '' : 's'}
              {breached > 0 ? ` (${breached} breached)` : ''}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mobile Timeframe Selector */}
          <div className="inline-flex items-center rounded-xl border border-line bg-panel p-1 sm:hidden">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onChangeRange(r)}
                className={`min-h-8 rounded-lg px-2.5 font-mono text-[11px] font-semibold ${
                  range === r ? 'bg-subtle text-ink' : 'text-muted'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <ActionButton variant="secondary" size="sm" onClick={onExportCsv} className="md:hidden">
            <Download className="size-3.5" />
            <span>CSV</span>
          </ActionButton>
          <ActionButton variant="primary" size="sm" onClick={() => onJump('moderation')}>
            <ShieldAlert className="size-3.5" />
            <span>Review queue ({openItems.length})</span>
          </ActionButton>
        </div>
      </div>

      {/* Primary KPI Strip (User Hike Today, Net Increase, TAU, TAUM, Stickiness) */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-5">
        <HeroMetricCard
          label="Hike today"
          value={`+${formatCompact(analytics.userHikeToday)}`}
          delta={formatSignedPct(analytics.userHikePct)}
          positive={analytics.userHikePct >= 0}
          sub={`vs ${formatCompact(analytics.userHikeYesterday)} yesterday · Peak ${analytics.peakHourLabel}`}
          sparkValues={analytics.hourlyToday.slice(-12).map((h) => h.active)}
          sparkColor="#34D399"
        />
        <HeroMetricCard
          label={`Increase (${range})`}
          value={`+${formatCompact(analytics.usersIncrease)}`}
          delta={formatSignedPct(analytics.usersIncreasePct)}
          positive={analytics.usersIncreasePct >= 0}
          sub={`${formatCompact(analytics.grossNewInRange)} joined · ${analytics.churnedInRange} churned`}
          sparkValues={analytics.trendSeries.slice(-12).map((t) => t.newUsers)}
          sparkColor="#818CF8"
        />
        <HeroMetricCard
          label="Active (TAU)"
          value={formatCompact(analytics.tau)}
          delta={formatSignedPct(analytics.tauDeltaPct)}
          positive={analytics.tauDeltaPct >= 0}
          sub={`DAU ${formatCompact(analytics.dau)} · WAU ${formatCompact(analytics.wau)}`}
          sparkValues={analytics.trendSeries.slice(-12).map((t) => t.tau)}
          sparkColor="#38BDF8"
        />
        <HeroMetricCard
          label="Monthly (TAUM)"
          value={formatCompact(analytics.taum)}
          delta={formatSignedPct(analytics.taumDeltaPct)}
          positive={analytics.taumDeltaPct >= 0}
          sub={`of ${formatCompact(analytics.totalUsers)} total accounts`}
          sparkValues={analytics.monthlyCohorts.map((m) => m.taum)}
          sparkColor="#818CF8"
        />
        <HeroMetricCard
          label="Stickiness"
          value={`${analytics.stickinessPct}%`}
          delta={`${analytics.avgSessionMins}m avg`}
          positive
          sub={`DAU/MAU · WAU/MAU ${analytics.wauMauRatioPct}%`}
          sparkValues={analytics.monthlyCohorts.map((m) => m.retentionPct)}
          sparkColor="#34D399"
        />
      </div>

      {/* Hero Interactive Trend Chart */}
      <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-ink">
              {chartMode === 'tau_taum'
                ? 'Active users — TAU & TAUM trend'
                : chartMode === 'hike'
                ? 'Daily user hike & churn'
                : 'DAU & WAU engagement curve'}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Hover or tap any point to inspect exact totals across {range}.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Chart series mode"
            className="inline-flex w-fit items-center rounded-xl border border-line bg-canvas p-1"
          >
            {(
              [
                ['tau_taum', 'TAU & TAUM'],
                ['hike', 'Growth & hike'],
                ['dau_wau', 'DAU / WAU'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={chartMode === id}
                onClick={() => setChartMode(id)}
                className={`min-h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMode === id
                    ? 'bg-subtle font-semibold text-ink shadow-xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <ActiveGrowthChart data={analytics.trendSeries} mode={chartMode} />
      </section>

      {/* Split Row: Today's Hourly Hike + 12-Month TAUM Cohorts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-ink">Today&apos;s user hike by hour</h3>
              <p className="mt-0.5 text-xs text-muted">
                24-hour signup &amp; active session velocity. Peak at {analytics.peakHourLabel}.
              </p>
            </div>
            <span className="shrink-0 font-mono text-sm font-bold text-mint tabular-nums">
              +{formatCompact(analytics.userHikeToday)}
            </span>
          </div>
          <HourlyHikeChart data={analytics.hourlyToday} />
        </section>

        <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-ink">
                Monthly active users (TAUM — 12M)
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Trailing 12-month growth of active builders returning each month.
              </p>
            </div>
            <span className="shrink-0 font-mono text-sm font-bold text-brand tabular-nums">
              {formatCompact(analytics.taum)}
            </span>
          </div>
          <MonthlyTaumChart rows={analytics.monthlyCohorts} />
        </section>
      </div>

      {/* Split Row: Retention Curve + Builder Funnel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-bold text-ink">Cohort retention</h3>
              <p className="mt-0.5 text-xs text-muted">
                Percentage of newly joined builders returning from Day 1 to Day 90.
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-mint tabular-nums">
              D30: {analytics.retention.find((r) => r.label === 'D30')?.pct}%
            </span>
          </div>
          <RetentionCurveChart points={analytics.retention} />
        </section>

        <section className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
          <div className="mb-4">
            <h3 className="font-display text-sm font-bold text-ink">Activation funnel</h3>
            <p className="mt-0.5 text-xs text-muted">
              From registered accounts to verified, active monthly &amp; daily builders.
            </p>
          </div>
          <div className="space-y-3.5">
            {analytics.funnel.map((stage) => (
              <div key={stage.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className="font-medium text-ink">
                    {stage.label}
                    <span className="ml-2 hidden text-[11px] font-normal text-muted sm:inline">
                      {stage.note}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-ink">
                    {formatCompact(stage.count)}{' '}
                    <span className="text-muted">({stage.pct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-action transition-all duration-300"
                    style={{ width: `${Math.max(4, stage.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 12-Month TAUM & Growth Table */}
      <section className="overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h3 className="font-display text-sm font-bold text-ink">
              Monthly active users breakdown (TAUM)
            </h3>
            <p className="mt-0.5 text-xs text-muted">{analytics.hasBaselineNote}</p>
          </div>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline"
          >
            <Download className="size-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-line bg-canvas/55 text-[11px] font-medium text-muted">
              <tr>
                <th className="px-5 py-3">Month</th>
                <th className="px-4 py-3 text-right">TAUM (Active)</th>
                <th className="px-4 py-3 text-right">New users</th>
                <th className="px-4 py-3 text-right">MoM growth</th>
                <th className="px-4 py-3 text-right">Retention</th>
                <th className="px-5 py-3 text-right">Active projects</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...analytics.monthlyCohorts].reverse().slice(0, 6).map((row) => (
                <tr
                  key={row.month}
                  className={`transition-colors hover:bg-subtle/40 ${row.isCurrent ? 'bg-action/5' : ''}`}
                >
                  <td className="px-5 py-3 font-medium text-ink">
                    {row.month}
                    {row.isCurrent && (
                      <span className="ml-2 text-[11px] font-normal text-brand">Current</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-ink tabular-nums">
                    {formatCompact(row.taum)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-text-secondary tabular-nums">
                    +{formatCompact(row.newUsers)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                      row.momPct >= 0 ? 'text-mint' : 'text-danger'
                    }`}
                  >
                    {formatSignedPct(row.momPct)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink tabular-nums">
                    {row.retentionPct}%
                  </td>
                  <td className="px-5 py-3 text-right font-mono text-muted tabular-nums">
                    {formatCompact(row.activeProjects)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Operational Row: Urgent Triage + Domain Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className="overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-ink">Urgent triage queue</h3>
              <p className="text-xs text-muted">Sorted by earliest statutory SLA deadline</p>
            </div>
            <button
              type="button"
              onClick={() => onJump('moderation')}
              className="text-xs font-semibold text-brand hover:underline"
            >
              View queue
            </button>
          </div>
          {openItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
              <CheckCircle2 className="size-6 text-mint" />
              <p className="text-sm font-semibold text-ink">All reports resolved</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {openItems.slice(0, 4).map((item) => {
                const diffMs = item.slaDueAt - now;
                const mins = Math.floor(Math.abs(diffMs) / 60_000);
                const hrs = Math.floor(mins / 60);
                const label =
                  diffMs < 0
                    ? `Breached ${hrs > 0 ? `${hrs}h` : `${mins}m`}`
                    : `${hrs > 0 ? `${hrs}h` : `${mins}m`} left`;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onJump('moderation')}
                      className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-subtle/45"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{item.targetTitle}</p>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {item.reasonCode} · {item.targetAuthor} · {item.entityType}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
                          diffMs < 0 ? 'text-danger' : diffMs < 2 * 3600_000 ? 'text-warning' : 'text-mint'
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-sm font-bold text-ink">Domain engagement</h3>
              <p className="text-xs text-muted">Live likes &amp; comments share across listings</p>
            </div>
            <button
              type="button"
              onClick={() => onJump('projects')}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Projects
            </button>
          </div>
          <div className="space-y-3">
            {analytics.domainBreakdown.map((d) => {
              const total = d.likes + d.comments;
              return (
                <div key={d.domain} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-ink">
                      {d.domain}{' '}
                      <span className="font-normal text-muted">
                        · {d.projects} {d.projects === 1 ? 'build' : 'builds'}
                      </span>
                    </span>
                    <span className="font-mono text-muted tabular-nums">
                      {total} ({d.sharePct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full rounded-full bg-action"
                      style={{ width: `${Math.max(8, (total / maxDomainEng) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Recent Audit Activity */}
      <section className="overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h3 className="font-display text-sm font-bold text-ink">Recent audit trail</h3>
          <button
            type="button"
            onClick={() => onJump('audit')}
            className="text-xs font-semibold text-brand hover:underline"
          >
            Open audit log
          </button>
        </div>
        <ul className="divide-y divide-line">
          {auditLog.slice(0, 4).map((entry) => (
            <li
              key={entry.id}
              className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 text-xs">
                <span className="font-mono font-semibold uppercase text-brand">{entry.action}</span>
                <span className="mx-2 text-muted">·</span>
                <span className="font-mono text-ink">{entry.queueId}</span>
                <span className="mx-2 text-muted">·</span>
                <span className="text-text-secondary">{entry.note}</span>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-muted tabular-nums">
                {new Date(entry.at).toLocaleString()}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function HeroMetricCard({
  label,
  value,
  delta,
  positive,
  sub,
  sparkValues,
  sparkColor,
}: {
  label: string;
  value: string;
  delta: string;
  positive: boolean;
  sub: string;
  sparkValues: number[];
  sparkColor: string;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 bg-panel p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate whitespace-nowrap text-xs font-medium text-muted">{label}</span>
        <span
          className={`inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold tabular-nums ${
            positive ? 'text-mint' : 'text-danger'
          }`}
        >
          {delta.includes('%') && (
            positive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />
          )}
          {delta}
        </span>
      </div>

      <div className="flex items-end justify-between gap-2">
        <p className="font-display text-2xl font-bold tracking-tight text-ink tabular-nums">
          {value}
        </p>
        <SparklineMini values={sparkValues} color={sparkColor} />
      </div>

      <p className="truncate text-[11px] text-muted">{sub}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                             2. Users & Trust                               */
/* -------------------------------------------------------------------------- */

function UsersTrustSection({
  people,
  verifiedUserIds,
  suspendedUserIds,
  bannedUserIds,
  onToggleVerify,
  onToggleSuspend,
  onToggleBan,
  onOpenPerson,
  onNotify,
}: {
  people: Person[];
  verifiedUserIds: string[];
  suspendedUserIds: string[];
  bannedUserIds: string[];
  onToggleVerify: (id: string) => void;
  onToggleSuspend: (id: string) => void;
  onToggleBan: (id: string) => void;
  onOpenPerson?: (person: Person) => void;
  onNotify: (msg: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'verified' | 'suspended' | 'banned' | 'admins'>('all');
  const [copiedHandle, setCopiedHandle] = useState<string | null>(null);
  const localAccounts = useMemo(() => loadTestAccounts(), []);

  const filteredPeople = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((p) => {
      const isVerified = verifiedUserIds.includes(p.id);
      const isSuspended = suspendedUserIds.includes(p.id);
      const isBanned = bannedUserIds.includes(p.id);
      if (filter === 'verified' && !isVerified) return false;
      if (filter === 'suspended' && !isSuspended) return false;
      if (filter === 'banned' && !isBanned) return false;
      if (filter === 'admins') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.campus.toLowerCase().includes(q) ||
        p.domain.toLowerCase().includes(q)
      );
    });
  }, [people, verifiedUserIds, suspendedUserIds, bannedUserIds, filter, query]);

  const filteredAccounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return localAccounts.filter((a) => {
      if (filter === 'admins' && a.role !== 'admin') return false;
      if (filter === 'verified' || filter === 'suspended' || filter === 'banned') return false;
      if (!q) return true;
      return a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q);
    });
  }, [localAccounts, filter, query]);

  const copyHandle = async (handle: string) => {
    try {
      await navigator.clipboard.writeText(`@${handle}`);
      setCopiedHandle(handle);
      onNotify(`Copied @${handle}`);
      window.setTimeout(() => setCopiedHandle(null), 1500);
    } catch {
      // clipboard blocked
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Users &amp; Trust Directory
          </h2>
          <p className="mt-1 text-sm text-muted">
            {people.length} builders · {verifiedUserIds.length} verified · {suspendedUserIds.length} suspended · {bannedUserIds.length} banned
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, @handle, campus…"
            className="h-10 w-full rounded-xl border border-line bg-panel pl-9 pr-3 text-xs text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', `All (${people.length})`],
            ['verified', `Verified (${verifiedUserIds.length})`],
            ['suspended', `Suspended (${suspendedUserIds.length})`],
            ['banned', `Banned (${bannedUserIds.length})`],
            ['admins', `Test Accounts (${localAccounts.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`min-h-8 shrink-0 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
              filter === id
                ? 'border-brand/45 bg-action/12 text-brand'
                : 'border-line bg-panel text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {filter === 'admins' ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b border-line bg-canvas/60 text-[11px] font-medium text-muted">
                <tr>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-5 py-3 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-subtle/35">
                    <td className="px-5 py-3.5 font-semibold text-ink">{acc.name}</td>
                    <td className="px-4 py-3.5 font-mono text-muted">{acc.email}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`font-mono text-[11px] font-semibold uppercase ${
                          acc.role === 'admin' ? 'text-brand' : 'text-muted'
                        }`}
                      >
                        {acc.role ?? 'member'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-[11px] text-muted tabular-nums">
                      {new Date(acc.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <ul className="divide-y divide-line">
            {filteredPeople.map((person) => {
              const isVerified = verifiedUserIds.includes(person.id);
              const isSuspended = suspendedUserIds.includes(person.id);
              const isBanned = bannedUserIds.includes(person.id);
              return (
                <li
                  key={person.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <OverlapAvatar
                      src={person.photo}
                      name={person.name}
                      size={38}
                      overlapScore={person.overlapScore}
                      showRing={false}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-display text-sm font-bold text-ink">
                          {person.name}
                        </p>
                        {isVerified && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-mint">
                            <CheckCircle2 className="size-3.5" /> Verified
                          </span>
                        )}
                        {isSuspended && (
                          <span className="text-[11px] font-semibold text-warning">Suspended</span>
                        )}
                        {isBanned && (
                          <span className="text-[11px] font-semibold text-danger">Banned</span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        @{person.username} · {person.domain} · {person.campus} · {person.shippedCount} shipped
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void copyHandle(person.username)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-muted hover:text-ink"
                    >
                      {copiedHandle === person.username ? (
                        <Check className="size-3 text-mint" />
                      ) : (
                        <Copy className="size-3" />
                      )}
                      <span>Handle</span>
                    </button>
                    {onOpenPerson && (
                      <button
                        type="button"
                        onClick={() => onOpenPerson(person)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                      >
                        Profile
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleVerify(person.id)}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        isVerified
                          ? 'border-mint/40 bg-mint/10 text-mint hover:bg-mint/18'
                          : 'border-line bg-canvas text-ink hover:bg-subtle'
                      }`}
                    >
                      <UserCheck className="size-3.5" />
                      <span>{isVerified ? 'Unverify' : 'Verify'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSuspend(person.id)}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        isSuspended
                          ? 'border-warning/45 bg-warning/15 text-warning'
                          : 'border-line bg-canvas text-warning hover:bg-warning/10'
                      }`}
                    >
                      <span>{isSuspended ? 'Reinstate' : 'Suspend'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBan(person.id)}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        isBanned
                          ? 'border-danger/50 bg-danger text-white'
                          : 'border-danger/35 bg-danger/10 text-danger hover:bg-danger/18'
                      }`}
                    >
                      <Ban className="size-3.5" />
                      <span>{isBanned ? 'Unban' : 'Ban'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
            {filteredPeople.length === 0 && (
              <li className="px-4 py-12 text-center text-sm text-muted">
                No builders match the current filter.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           3. Projects & Content                            */
/* -------------------------------------------------------------------------- */

function ProjectsSection({
  posts,
  hiddenPostIds,
  featuredPostIds,
  onToggleFeature,
  onToggleSgi,
  onToggleHide,
  onCloseRoles,
  onDelete,
  onNavigate,
}: {
  posts: Post[];
  hiddenPostIds: string[];
  featuredPostIds: string[];
  onToggleFeature: (id: string) => void;
  onToggleSgi: (id: string) => void;
  onToggleHide: (id: string) => void;
  onCloseRoles: (id: string) => void;
  onDelete: (id: string) => void;
  onNavigate: (path: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'featured' | 'sgi' | 'hidden'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter === 'featured' && !featuredPostIds.includes(p.id)) return false;
      if (filter === 'sgi' && !p.isSgiLabelled) return false;
      if (filter === 'hidden' && !hiddenPostIds.includes(p.id)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.projectPid.toLowerCase().includes(q) ||
        p.author.name.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q)
      );
    });
  }, [posts, hiddenPostIds, featuredPostIds, filter, query]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
            Projects &amp; Content
          </h2>
          <p className="mt-1 text-sm text-muted">
            {posts.length} listings · {featuredPostIds.length} featured · {hiddenPostIds.length} hidden
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search #XY-PID, title, author…"
            className="h-10 w-full rounded-xl border border-line bg-panel pl-9 pr-3 text-xs text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `All (${posts.length})`],
            ['featured', `Featured (${featuredPostIds.length})`],
            ['sgi', `SGI labelled (${posts.filter((p) => p.isSgiLabelled).length})`],
            ['hidden', `Hidden (${hiddenPostIds.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`min-h-8 rounded-lg border px-3 text-xs font-medium transition-colors ${
              filter === id
                ? 'border-brand/45 bg-action/12 text-brand'
                : 'border-line bg-panel text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-panel">
        <ul className="divide-y divide-line">
          {filtered.map((post) => {
            const isHidden = hiddenPostIds.includes(post.id);
            const isFeatured = featuredPostIds.includes(post.id);
            const isConfirming = confirmDeleteId === post.id;
            return (
              <li key={post.id} className="px-5 py-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-muted">
                      {post.projectPid} · {post.topic} · {post.status}
                      {isFeatured && <span className="ml-2 font-semibold text-brand">· Featured</span>}
                      {post.isSgiLabelled && <span className="ml-2 font-semibold text-warning">· SGI / AI</span>}
                      {isHidden && <span className="ml-2 font-semibold text-danger">· Hidden</span>}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate(projectPath(post.projectPid))}
                      className="mt-0.5 text-left font-display text-sm font-bold text-ink hover:text-brand"
                    >
                      {post.title}
                    </button>
                    <p className="mt-0.5 text-xs text-muted">
                      {post.author.name} · {post.likes} likes · {post.commentCount} comments
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleFeature(post.id)}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                        isFeatured
                          ? 'border-brand/45 bg-action/14 text-brand'
                          : 'border-line bg-canvas text-ink hover:bg-subtle'
                      }`}
                    >
                      <Pin className="size-3.5" />
                      <span>{isFeatured ? 'Unpin' : 'Feature'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSgi(post.id)}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold ${
                        post.isSgiLabelled
                          ? 'border-warning/45 bg-warning/12 text-warning'
                          : 'border-line bg-canvas text-ink hover:bg-subtle'
                      }`}
                    >
                      <Sparkles className="size-3.5" />
                      <span>{post.isSgiLabelled ? 'Unlabel SGI' : 'SGI / AI'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleHide(post.id)}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                    >
                      {isHidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                      <span>{isHidden ? 'Restore' : 'Hide'}</span>
                    </button>
                    {post.status !== 'Team Filled' && (
                      <button
                        type="button"
                        onClick={() => onCloseRoles(post.id)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-muted hover:text-ink"
                      >
                        Close roles
                      </button>
                    )}
                    {isConfirming ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-8 rounded-lg border border-line bg-panel px-2.5 text-xs font-medium text-ink"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(post.id);
                            setConfirmDeleteId(null);
                          }}
                          className="min-h-8 rounded-lg bg-danger px-2.5 text-xs font-semibold text-white"
                        >
                          Confirm delete
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(post.id)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-danger/35 bg-danger/10 px-2.5 text-xs font-semibold text-danger hover:bg-danger/18"
                      >
                        <Trash2 className="size-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
          {filtered.length === 0 && (
            <li className="px-4 py-12 text-center text-sm text-muted">
              No projects match your filters.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            4. Hubs & Events                                */
/* -------------------------------------------------------------------------- */

function HubsEventsSection({
  hubs,
  events,
  onCreateHub,
  onToggleAnchor,
  onUpdateTagline,
  onDeleteHub,
  onCreateEvent,
  onDeleteEvent,
}: {
  hubs: CampusHub[];
  events: CampusEvent[];
  onCreateHub: (hub: Omit<CampusHub, 'id'>) => void;
  onToggleAnchor: (hubId: string) => void;
  onUpdateTagline: (hubId: string, tagline: string) => void;
  onDeleteHub: (hubId: string) => void;
  onCreateEvent: (event: Omit<CampusEvent, 'id'>) => void;
  onDeleteEvent: (eventId: string) => void;
}) {
  const [hubName, setHubName] = useState('');
  const [hubTagline, setHubTagline] = useState('');
  const [hubDomain, setHubDomain] = useState<DomainTopic>('AI/ML');
  const [hubScope, setHubScope] = useState<'Local' | 'Global'>('Local');
  const [hubAnchor, setHubAnchor] = useState(true);
  const [editingHubId, setEditingHubId] = useState<string | null>(null);
  const [editTagline, setEditTagline] = useState('');

  const [evTitle, setEvTitle] = useState('');
  const [evKind, setEvKind] = useState<CampusEvent['kind']>('Hackathon');
  const [evDate, setEvDate] = useState('');
  const [evDomain, setEvDomain] = useState<DomainTopic>('AI/ML');
  const [evMode, setEvMode] = useState<CampusEvent['mode']>('Hybrid');
  const [evNote, setEvNote] = useState('');

  const submitHub = (e: FormEvent) => {
    e.preventDefault();
    if (!hubName.trim() || !hubTagline.trim()) return;
    onCreateHub({
      name: hubName.trim(),
      tagline: hubTagline.trim(),
      domain: hubDomain,
      anchor: hubAnchor,
      members: 1,
      activeRequests: 0,
      eventsThisMonth: 0,
      campusScope: hubScope,
      highlight: 'Curated by XYERO Admin',
    });
    setHubName('');
    setHubTagline('');
  };

  const submitEvent = (e: FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim() || !evDate.trim()) return;
    onCreateEvent({
      title: evTitle.trim(),
      kind: evKind,
      dateLabel: evDate.trim(),
      mode: evMode,
      prizeOrNote: evNote.trim() || 'Open registration for builders',
      domain: evDomain,
      teamsForming: 1,
      campusScope: evMode === 'Remote' ? 'Global' : 'Local',
    });
    setEvTitle('');
    setEvDate('');
    setEvNote('');
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-line pb-5">
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Hubs &amp; Events
        </h2>
        <p className="mt-1 text-sm text-muted">
          {hubs.length} hubs · {events.length} upcoming events. Edits sync live to Explore and the home rail.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <form onSubmit={submitHub} className="h-fit space-y-3 rounded-2xl border border-line bg-panel p-5">
          <h3 className="font-display text-sm font-bold text-ink">Create hub</h3>
          <input
            value={hubName}
            onChange={(e) => setHubName(e.target.value)}
            placeholder="Hub name (e.g. Climate Tech Lab)"
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
            required
          />
          <input
            value={hubTagline}
            onChange={(e) => setHubTagline(e.target.value)}
            placeholder="Short tagline"
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={hubDomain}
              onChange={(e) => setHubDomain(e.target.value as DomainTopic)}
              className="h-10 rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
            >
              {DOMAINS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <select
              value={hubScope}
              onChange={(e) => setHubScope(e.target.value as 'Local' | 'Global')}
              className="h-10 rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
            >
              <option value="Local">Local campus</option>
              <option value="Global">Global</option>
            </select>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-xs text-text-secondary">
            <span>Pin as Anchor Hub</span>
            <AdminSwitch checked={hubAnchor} onChange={setHubAnchor} label="Pin as Anchor Hub" />
          </label>
          <ActionButton type="submit" variant="primary" size="sm" className="w-full justify-center">
            <Plus className="size-3.5" /> Add hub
          </ActionButton>
        </form>

        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="border-b border-line px-5 py-3 text-xs font-semibold text-muted">
            Active hubs ({hubs.length})
          </div>
          <ul className="divide-y divide-line">
            {hubs.map((hub) => (
              <li key={hub.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-bold text-ink">
                      {hub.name}
                      {hub.anchor && (
                        <span className="ml-2 text-xs font-medium text-brand">· Anchor</span>
                      )}
                    </p>
                    {editingHubId === hub.id ? (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          value={editTagline}
                          onChange={(e) => setEditTagline(e.target.value)}
                          className="h-8 flex-1 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (editTagline.trim()) onUpdateTagline(hub.id, editTagline.trim());
                            setEditingHubId(null);
                          }}
                          className="min-h-8 rounded-lg bg-action px-3 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <p className="mt-0.5 text-xs text-muted">
                        {hub.tagline} · {hub.domain} · {hub.campusScope} · {hub.members} members
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleAnchor(hub.id)}
                      className="min-h-8 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                    >
                      {hub.anchor ? 'Unanchor' : 'Anchor'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHubId(hub.id);
                        setEditTagline(hub.tagline);
                      }}
                      className="min-h-8 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-muted hover:text-ink"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${hub.name}`}
                      onClick={() => onDeleteHub(hub.id)}
                      className="grid size-8 place-items-center rounded-lg border border-danger/30 text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 border-t border-line pt-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <form onSubmit={submitEvent} className="h-fit space-y-3 rounded-2xl border border-line bg-panel p-5">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Calendar className="size-4 text-brand" /> Schedule event
          </h3>
          <input
            value={evTitle}
            onChange={(e) => setEvTitle(e.target.value)}
            placeholder="Event title"
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
            required
          />
          <input
            value={evDate}
            onChange={(e) => setEvDate(e.target.value)}
            placeholder="Date label (e.g. Feb 18 – 20)"
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={evKind}
              onChange={(e) => setEvKind(e.target.value as CampusEvent['kind'])}
              className="h-10 rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
            >
              <option value="Hackathon">Hackathon</option>
              <option value="Competition">Competition</option>
              <option value="Meetup">Meetup</option>
              <option value="Tournament">Tournament</option>
            </select>
            <select
              value={evMode}
              onChange={(e) => setEvMode(e.target.value as CampusEvent['mode'])}
              className="h-10 rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
            >
              <option value="Hybrid">Hybrid</option>
              <option value="Campus">Campus</option>
              <option value="Remote">Remote</option>
            </select>
          </div>
          <select
            value={evDomain}
            onChange={(e) => setEvDomain(e.target.value as DomainTopic)}
            className="h-10 w-full rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
          >
            {DOMAINS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <input
            value={evNote}
            onChange={(e) => setEvNote(e.target.value)}
            placeholder="Prize or highlight note"
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
          />
          <ActionButton type="submit" variant="primary" size="sm" className="w-full justify-center">
            <Plus className="size-3.5" /> Add event
          </ActionButton>
        </form>

        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="border-b border-line px-5 py-3 text-xs font-semibold text-muted">
            Upcoming events ({events.length})
          </div>
          <ul className="divide-y divide-line">
            {events.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-ink">{ev.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {ev.kind} · {ev.dateLabel} · {ev.mode} · {ev.domain} · {ev.prizeOrNote}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${ev.title}`}
                  onClick={() => onDeleteEvent(ev.id)}
                  className="grid size-8 shrink-0 place-items-center rounded-lg border border-danger/30 text-danger hover:bg-danger/10"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              5. Proof Badges                               */
/* -------------------------------------------------------------------------- */

function BadgesSection({
  people,
  issuedBadges,
  onIssue,
  onRevoke,
}: {
  people: Person[];
  issuedBadges: IssuedBadgeRecord[];
  onIssue: (record: Omit<IssuedBadgeRecord, 'id' | 'issuedAt' | 'issuedBy'>) => void;
  onRevoke: (id: string) => void;
}) {
  const [userId, setUserId] = useState(people[0]?.id ?? '');
  const [title, setTitle] = useState('Verified Shipper');
  const [proofRef, setProofRef] = useState('#XY-');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const person = people.find((p) => p.id === userId);
    if (!person || !title.trim() || !proofRef.trim()) return;
    onIssue({
      userId: person.id,
      userName: person.name,
      userHandle: person.username,
      title: title.trim(),
      proofRef: proofRef.trim(),
    });
    setProofRef('#XY-');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-5">
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Verified Proof Badges
        </h2>
        <p className="mt-1 text-sm text-muted">
          Award verified contributor badges linked to a project PID or shipped pull request.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <form onSubmit={handleSubmit} className="h-fit space-y-3 rounded-2xl border border-line bg-panel p-5">
          <h3 className="font-display text-sm font-bold text-ink">Issue badge</h3>
          <div>
            <label className="mb-1 block text-xs text-muted">Builder</label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
            >
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (@{p.username})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Badge title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted">Proof reference (#XY-PID or PR URL)</label>
            <input
              value={proofRef}
              onChange={(e) => setProofRef(e.target.value)}
              placeholder="#XY-482910"
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink focus:border-brand focus:outline-none"
              required
            />
          </div>
          <ActionButton type="submit" variant="primary" size="sm" className="w-full justify-center">
            <Award className="size-3.5" /> Issue verified badge
          </ActionButton>
        </form>

        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="border-b border-line px-5 py-3 text-xs font-semibold text-muted">
            Issued badges ({issuedBadges.length})
          </div>
          {issuedBadges.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted">
              No custom badges issued yet. Issue one on the left to record proof.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {issuedBadges.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <p className="font-display text-sm font-bold text-ink">
                      {b.title}{' '}
                      <span className="font-mono text-xs font-medium text-brand">· {b.proofRef}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {b.userName} (@{b.userHandle}) · Issued by {b.issuedBy} ·{' '}
                      {new Date(b.issuedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRevoke(b.id)}
                    className="min-h-8 rounded-lg border border-danger/35 bg-danger/10 px-2.5 text-xs font-semibold text-danger hover:bg-danger/18"
                  >
                    Revoke
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                              6. Broadcasts                                 */
/* -------------------------------------------------------------------------- */

function BroadcastsSection({
  broadcasts,
  onSend,
}: {
  broadcasts: AdminBroadcast[];
  onSend: (payload: {
    title: string;
    text: string;
    category: Notice['category'];
    audience: AdminBroadcast['audience'];
  }) => void;
}) {
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [audience, setAudience] = useState<AdminBroadcast['audience']>('All Builders');
  const [category, setCategory] = useState<Notice['category']>('Projects');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !text.trim()) return;
    onSend({ title: title.trim(), text: text.trim(), audience, category });
    setTitle('');
    setText('');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-line pb-5">
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Platform Broadcasts
        </h2>
        <p className="mt-1 text-sm text-muted">
          Publish notices directly into builder Inbox Activity and Notifications.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        <form onSubmit={handleSubmit} className="h-fit space-y-3.5 rounded-2xl border border-line bg-panel p-5">
          <h3 className="font-display text-sm font-bold text-ink">Compose announcement</h3>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Notice headline"
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
            required
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Clear, concise announcement message…"
            className="w-full rounded-xl border border-line bg-canvas p-3 text-xs leading-relaxed text-ink focus:border-brand focus:outline-none"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-muted">Audience</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value as AdminBroadcast['audience'])}
                className="h-9 w-full rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
              >
                <option value="All Builders">All Builders</option>
                <option value="Verified Builders">Verified Builders</option>
                <option value="Campus Hubs">Campus Hubs</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-muted">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Notice['category'])}
                className="h-9 w-full rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
              >
                <option value="Projects">Projects</option>
                <option value="Hubs">Hubs</option>
                <option value="Wellbeing">Wellbeing</option>
                <option value="Connections">Connections</option>
                <option value="Applications">Applications</option>
              </select>
            </div>
          </div>
          <ActionButton type="submit" variant="primary" size="sm" className="w-full justify-center">
            <Send className="size-3.5" /> Broadcast now
          </ActionButton>
        </form>

        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="border-b border-line px-5 py-3 text-xs font-semibold text-muted">
            Sent broadcasts ({broadcasts.length})
          </div>
          {broadcasts.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted">
              No broadcasts sent yet. Announcements appear here and in user Notifications.
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {broadcasts.map((b) => (
                <li key={b.id} className="space-y-1 px-5 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-sm font-bold text-ink">{b.title}</p>
                    <span className="shrink-0 font-mono text-[10.5px] text-muted tabular-nums">
                      {new Date(b.sentAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-text-secondary">{b.text}</p>
                  <p className="font-mono text-[10.5px] text-muted">
                    {b.audience} · {b.category} · by {b.sentBy}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           7. Platform Controls                             */
/* -------------------------------------------------------------------------- */

function PlatformControlsSection({
  config,
  onUpdate,
  onResetDefaults,
}: {
  config: AdminConfig;
  onUpdate: (patch: Partial<AdminConfig>) => void;
  onResetDefaults: () => void;
}) {
  const [confirmReset, setConfirmReset] = useState(false);

  const toggles: Array<{
    key: keyof Pick<
      AdminConfig,
      'guestModeEnabled' | 'signupsEnabled' | 'requireSgiDisclosure' | 'autoHideReportedPosts' | 'maintenanceEnabled'
    >;
    label: string;
    desc: string;
  }> = [
    {
      key: 'guestModeEnabled',
      label: 'Guest preview mode',
      desc: 'Allow visitors to browse the read-only feed preview without signing in.',
    },
    {
      key: 'signupsEnabled',
      label: 'New member sign-ups',
      desc: 'Enable new local test builder registrations from the Sign Up page.',
    },
    {
      key: 'requireSgiDisclosure',
      label: 'Mandatory SGI / AI disclosure',
      desc: 'Flag synthetic-media projects across feeds and moderation queues per IT Rules 2026.',
    },
    {
      key: 'autoHideReportedPosts',
      label: 'Auto-hide urgent reports',
      desc: 'Immediately hide posts from public feeds when flagged as Urgent or Legal.',
    },
    {
      key: 'maintenanceEnabled',
      label: 'Maintenance notice banner',
      desc: 'Display a persistent operations banner at the top of the consumer web app.',
    },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="border-b border-line pb-5">
        <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
          Platform Controls &amp; Feature Flags
        </h2>
        <p className="mt-1 text-sm text-muted">
          Toggles apply immediately across the XYERO web application.
        </p>
      </div>

      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
        {toggles.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-4 px-5 py-4">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink">{item.label}</p>
              <p className="mt-0.5 text-xs text-muted">{item.desc}</p>
            </div>
            <AdminSwitch
              checked={config[item.key]}
              onChange={(checked) => onUpdate({ [item.key]: checked })}
              label={item.label}
            />
          </div>
        ))}

        <div className="space-y-2 px-5 py-4">
          <label htmlFor="maint-msg" className="block text-xs font-semibold text-ink">
            Maintenance banner message
          </label>
          <input
            id="maint-msg"
            value={config.maintenanceMessage}
            onChange={(e) => onUpdate({ maintenanceMessage: e.target.value })}
            placeholder="Scheduled maintenance is underway. Some actions may be paused."
            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-5 py-4">
        <div>
          <p className="text-sm font-semibold text-ink">Reset Admin Portal data</p>
          <p className="text-xs text-muted">
            Restores seeded hubs, events, flags, moderation queue, and clears bans/broadcasts.
          </p>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-9 rounded-lg border border-line bg-canvas px-3 text-xs font-medium text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onResetDefaults();
                setConfirmReset(false);
              }}
              className="min-h-9 rounded-lg bg-danger px-3 text-xs font-semibold text-white"
            >
              Confirm reset
            </button>
          </div>
        ) : (
          <ActionButton variant="secondary" size="sm" onClick={() => setConfirmReset(true)}>
            <RotateCcw className="size-3.5" /> Reset demo ops state
          </ActionButton>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                               Admin Switch                                 */
/* -------------------------------------------------------------------------- */

function AdminSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
        checked ? 'border-action bg-action' : 'border-line-strong bg-canvas'
      }`}
    >
      <span
        className={`inline-block size-4.5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}
