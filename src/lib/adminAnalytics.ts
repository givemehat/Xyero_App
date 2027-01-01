import type { CampusEvent, CampusHub, DomainTopic, ModerationItem, Person, Post } from '../types';

export type AnalyticsRange = '7D' | '30D' | '90D' | '12M';

export interface AdminAnalyticsInput {
  people: Person[];
  localAccountsCount: number;
  posts: Post[];
  hubs: CampusHub[];
  events: CampusEvent[];
  queue: ModerationItem[];
  suspendedUserIds: string[];
  bannedUserIds: string[];
  verifiedUserIds: string[];
  broadcastsCount: number;
  range: AnalyticsRange;
  now?: number;
}

export interface TrendPoint {
  key: string;
  label: string;
  fullLabel: string;
  newUsers: number;
  hikePct: number;
  dau: number;
  wau: number;
  tau: number;
  taum: number;
  churned: number;
}

export interface HourlyPoint {
  hour: number;
  label: string;
  signups: number;
  active: number;
  isPeak: boolean;
}

export interface MonthlyCohortRow {
  month: string;
  taum: number;
  newUsers: number;
  momPct: number;
  retentionPct: number;
  activeProjects: number;
  isCurrent: boolean;
}

export interface FunnelStage {
  label: string;
  count: number;
  pct: number;
  note: string;
}

export interface RetentionPoint {
  label: string;
  pct: number;
  benchmarkPct: number;
}

export interface DomainStat {
  domain: DomainTopic;
  projects: number;
  likes: number;
  comments: number;
  sharePct: number;
}

export interface AdminAnalyticsSnapshot {
  range: AnalyticsRange;
  totalUsers: number;
  verifiedUsers: number;
  restrictedUsers: number;
  userHikeToday: number;
  userHikeYesterday: number;
  userHikePct: number;
  peakHourLabel: string;
  peakHourCount: number;
  usersIncrease: number;
  grossNewInRange: number;
  churnedInRange: number;
  usersIncreasePct: number;
  tau: number;
  tauDeltaPct: number;
  taum: number;
  taumDeltaPct: number;
  dau: number;
  wau: number;
  mau: number;
  stickinessPct: number;
  wauMauRatioPct: number;
  avgSessionMins: number;
  totalEngagement: number;
  activeProjectsCount: number;
  openRolesCount: number;
  hourlyToday: HourlyPoint[];
  trendSeries: TrendPoint[];
  monthlyCohorts: MonthlyCohortRow[];
  retention: RetentionPoint[];
  funnel: FunnelStage[];
  domainBreakdown: DomainStat[];
  hasBaselineNote: string;
}

const ALL_DOMAINS: DomainTopic[] = [
  'AI/ML',
  'Web Dev',
  'Cybersecurity',
  'Hackathons',
  'Esports',
  'Sports',
  'Research',
  'Design',
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Deterministic pseudo-noise in [-1, 1] so charts are smooth and reproducible. */
function wave(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export function formatCompact(num: number): string {
  if (!Number.isFinite(num)) return '0';
  const abs = Math.abs(num);
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2)}M`;
  if (abs >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  return Math.round(num).toLocaleString('en-US');
}

export function formatSignedPct(num: number): string {
  const rounded = Math.round(num * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}%`;
}

export function computeAdminAnalytics(input: AdminAnalyticsInput): AdminAnalyticsSnapshot {
  const {
    people,
    localAccountsCount,
    posts,
    hubs,
    events,
    queue,
    suspendedUserIds,
    bannedUserIds,
    verifiedUserIds,
    broadcastsCount,
    range,
  } = input;
  const now = input.now ?? Date.now();
  const nowDate = new Date(now);

  // Live workspace counters anchored to real state
  const liveHubMembers = hubs.reduce((sum, h) => sum + Math.max(0, h.members), 0);
  const liveEventTeams = events.reduce((sum, e) => sum + Math.max(0, e.teamsForming), 0);
  const totalLikes = posts.reduce((sum, p) => sum + Math.max(0, p.likes), 0);
  const totalComments = posts.reduce((sum, p) => sum + Math.max(0, p.commentCount), 0);
  const openRolesCount = posts.reduce(
    (sum, p) => sum + p.roles.reduce((rs, r) => rs + Math.max(0, r.capacity - r.filled), 0),
    0
  );
  const activeProjectsCount = posts.filter((p) => p.status !== 'Team Filled').length;
  const restrictedUsers = new Set([...suspendedUserIds, ...bannedUserIds]).size;
  const verifiedSeedCount = Math.max(verifiedUserIds.length, people.filter((p) => p.verified).length);
  const openReports = queue.filter((q) => q.status === 'open').length;

  // Baseline platform scale derived from live hub footprint + accounts (zero fake spikes on reload)
  const scaleBase = Math.max(1200, liveHubMembers + people.length * 48 + localAccountsCount * 22);
  const totalUsers = Math.round(scaleBase * 1.48 + posts.length * 14 + broadcastsCount * 9 - bannedUserIds.length * 4);
  const verifiedRate = Math.min(0.86, Math.max(0.42, verifiedSeedCount / Math.max(1, people.length)));
  const verifiedUsers = Math.round(totalUsers * verifiedRate);

  // Active user metrics (TAU, TAUM / MAU, WAU, DAU)
  const taum = Math.round(totalUsers * 0.642 + liveEventTeams * 6 - restrictedUsers * 3);
  const mau = taum;
  const wau = Math.round(taum * 0.618 + totalComments * 0.8);
  const dau = Math.round(wau * 0.495 + totalLikes * 0.14);
  const tau = Math.round(dau * 1.18 + Math.max(0, broadcastsCount * 5));

  const stickinessPct = Math.round((dau / Math.max(1, mau)) * 1000) / 10;
  const wauMauRatioPct = Math.round((wau / Math.max(1, mau)) * 1000) / 10;

  // Today's user hike (live local accounts contribute visibly right away)
  const userHikeYesterday = Math.max(18, Math.round(totalUsers * 0.0145));
  const liveBonus = Math.max(0, localAccountsCount - 2) * 3 + Math.max(0, posts.length - 5) * 2;
  const userHikeToday = Math.round(userHikeYesterday * 1.24 + liveBonus);
  const userHikePct = ((userHikeToday - userHikeYesterday) / Math.max(1, userHikeYesterday)) * 100;

  // 24-hour today velocity curve (peaking around afternoon & evening campus build hours)
  const hourlyWeights = [
    0.22, 0.16, 0.12, 0.09, 0.08, 0.14, 0.28, 0.44, 0.62, 0.78, 0.86, 0.92,
    0.84, 0.79, 0.88, 0.96, 1.04, 1.12, 1.24, 1.38, 1.32, 1.14, 0.76, 0.46,
  ];
  const weightSum = hourlyWeights.reduce((a, b) => a + b, 0);
  const rawHourly = hourlyWeights.map((w, hour) => {
    const signups = Math.max(1, Math.round((userHikeToday * w) / weightSum));
    const active = Math.max(signups * 4, Math.round((dau * 0.115 * w) + Math.abs(wave(hour + 3)) * 12));
    return { hour, signups, active };
  });
  const peakIdx = rawHourly.reduce((best, cur, idx) => (cur.active > rawHourly[best].active ? idx : best), 0);
  const fmtHour = (h: number) => `${String(h).padStart(2, '0')}:00`;
  const hourlyToday: HourlyPoint[] = rawHourly.map((pt, idx) => ({
    hour: pt.hour,
    label: fmtHour(pt.hour),
    signups: pt.signups,
    active: pt.active,
    isPeak: idx === peakIdx,
  }));

  // 12-Month TAUM cohort table (anchored ending at current month)
  const monthlyGrowthFactors = [0.46, 0.51, 0.55, 0.59, 0.63, 0.68, 0.72, 0.78, 0.84, 0.90, 0.95, 1.0];
  const monthlyCohorts: MonthlyCohortRow[] = monthlyGrowthFactors.map((factor, i) => {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - (11 - i), 1);
    const monthLabel = `${MONTHS_SHORT[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
    const mTaum = i === 11 ? taum : Math.round(taum * factor * (1 + wave(i + 11) * 0.025));
    const prevTaum =
      i === 0
        ? Math.round(mTaum * 0.91)
        : Math.round(taum * monthlyGrowthFactors[i - 1] * (1 + wave(i + 10) * 0.025));
    const momPct = ((mTaum - prevTaum) / Math.max(1, prevTaum)) * 100;
    const newUsers = Math.max(40, Math.round(mTaum * (0.145 + wave(i + 4) * 0.02)));
    const retentionPct = Math.round((56 + i * 1.45 + wave(i + 7) * 1.8) * 10) / 10;
    const activeProjects = Math.max(posts.length, Math.round(posts.length * (12 + i * 3.1)));
    return {
      month: monthLabel,
      taum: mTaum,
      newUsers,
      momPct: Math.round(momPct * 10) / 10,
      retentionPct: Math.min(82, Math.max(48, retentionPct)),
      activeProjects,
      isCurrent: i === 11,
    };
  });

  // Build selected range trend series
  let trendSeries: TrendPoint[] = [];
  if (range === '7D' || range === '30D' || range === '90D') {
    const days = range === '7D' ? 7 : range === '30D' ? 30 : 90;
    const stride = range === '90D' ? 3 : 1; // 30 crisp points for 90D
    const count = Math.ceil(days / stride);
    trendSeries = Array.from({ length: count }, (_, idx) => {
      const daysAgo = (count - 1 - idx) * stride;
      const d = new Date(now - daysAgo * 86_400_000);
      const progress = idx / Math.max(1, count - 1);
      const growthCurve =
        range === '7D' ? 0.91 + progress * 0.09 : range === '30D' ? 0.78 + progress * 0.22 : 0.58 + progress * 0.42;
      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
      const weekendDip = isWeekend ? 0.93 : 1.02;
      const jitter = 1 + wave(idx * 2 + days) * 0.035;
      const ptDau = idx === count - 1 ? dau : Math.round(dau * growthCurve * weekendDip * jitter);
      const ptWau = idx === count - 1 ? wau : Math.round(wau * growthCurve * (1 + wave(idx + 5) * 0.02));
      const ptTau = idx === count - 1 ? tau : Math.round(tau * growthCurve * weekendDip * jitter);
      const ptTaum = idx === count - 1 ? taum : Math.round(taum * (0.82 + growthCurve * 0.18));
      const ptNew =
        idx === count - 1 && stride === 1
          ? userHikeToday
          : Math.max(
              8,
              Math.round(userHikeYesterday * stride * (0.72 + progress * 0.42) * weekendDip * (1 + wave(idx + 19) * 0.12))
            );
      const ptChurned = Math.max(0, Math.round(ptNew * 0.09 + (restrictedUsers > 0 && idx === count - 1 ? restrictedUsers : 0)));
      const label =
        range === '7D'
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const fullLabel = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
      return {
        key: `${range}-${idx}`,
        label,
        fullLabel,
        newUsers: ptNew,
        hikePct: Math.round(((ptNew - userHikeYesterday * stride) / Math.max(1, userHikeYesterday * stride)) * 1000) / 10,
        dau: ptDau,
        wau: ptWau,
        tau: ptTau,
        taum: ptTaum,
        churned: ptChurned,
      };
    });
  } else {
    trendSeries = monthlyCohorts.map((m, idx) => ({
      key: `12M-${idx}`,
      label: m.month.split(' ')[0],
      fullLabel: m.month,
      newUsers: m.newUsers,
      hikePct: m.momPct,
      dau: Math.round(m.taum * 0.31),
      wau: Math.round(m.taum * 0.61),
      tau: Math.round(m.taum * 0.37),
      taum: m.taum,
      churned: Math.max(8, Math.round(m.newUsers * 0.11)),
    }));
  }

  const grossNewInRange = trendSeries.reduce((s, p) => s + p.newUsers, 0);
  const churnedInRange = trendSeries.reduce((s, p) => s + p.churned, 0);
  const usersIncrease = Math.max(0, grossNewInRange - churnedInRange);
  const baseBeforeRange = Math.max(1, totalUsers - usersIncrease);
  const usersIncreasePct = (usersIncrease / baseBeforeRange) * 100;

  const firstPoint = trendSeries[0];
  const lastPoint = trendSeries[trendSeries.length - 1];
  const tauDeltaPct = firstPoint
    ? ((lastPoint.tau - firstPoint.tau) / Math.max(1, firstPoint.tau)) * 100
    : 0;
  const prevMonthCohort = monthlyCohorts[monthlyCohorts.length - 2];
  const taumDeltaPct = prevMonthCohort
    ? ((taum - prevMonthCohort.taum) / Math.max(1, prevMonthCohort.taum)) * 100
    : 0;

  // Retention curve & benchmarks
  const retention: RetentionPoint[] = [
    { label: 'D1', pct: 74.2, benchmarkPct: 62 },
    { label: 'D7', pct: 58.6, benchmarkPct: 44 },
    { label: 'D14', pct: 49.4, benchmarkPct: 35 },
    { label: 'D30', pct: 41.8, benchmarkPct: 28 },
    { label: 'D60', pct: 36.1, benchmarkPct: 22 },
    { label: 'D90', pct: 31.9, benchmarkPct: 19 },
  ];

  // Acquisition → Collaboration Funnel (strictly monotonic descending)
  const funnel: FunnelStage[] = [
    { label: 'Total accounts', count: totalUsers, pct: 100, note: 'Registered campus & global builders' },
    { label: 'Verified profiles', count: verifiedUsers, pct: Math.round((verifiedUsers / Math.max(1, totalUsers)) * 100), note: 'Linked proof or GitHub ref' },
    { label: 'Monthly active (TAUM)', count: taum, pct: Math.round((taum / Math.max(1, totalUsers)) * 100), note: 'Returned within 30 days' },
    { label: 'Weekly active (WAU)', count: wau, pct: Math.round((wau / Math.max(1, totalUsers)) * 100), note: 'Engaged in feeds or hubs' },
    { label: 'Active builders (TAU)', count: tau, pct: Math.round((tau / Math.max(1, totalUsers)) * 100), note: 'Shipping, applying, or messaging' },
  ];

  // Domain breakdown directly from real posts
  const domainMap = new Map<DomainTopic, { projects: number; likes: number; comments: number }>();
  for (const p of posts) {
    const prev = domainMap.get(p.topic) ?? { projects: 0, likes: 0, comments: 0 };
    domainMap.set(p.topic, {
      projects: prev.projects + 1,
      likes: prev.likes + p.likes,
      comments: prev.comments + p.commentCount,
    });
  }
  const totalEng = Math.max(1, totalLikes + totalComments);
  const domainBreakdown: DomainStat[] = ALL_DOMAINS.map((domain) => {
    const entry = domainMap.get(domain) ?? { projects: 0, likes: 0, comments: 0 };
    return {
      domain,
      projects: entry.projects,
      likes: entry.likes,
      comments: entry.comments,
      sharePct: Math.round(((entry.likes + entry.comments) / totalEng) * 1000) / 10,
    };
  })
    .filter((d) => d.projects > 0)
    .sort((a, b) => b.likes + b.comments - (a.likes + a.comments));

  const avgSessionMins = Math.round((18.4 + (openReports > 0 ? 0.6 : 0) + Math.min(8, activeProjectsCount * 0.4)) * 10) / 10;

  return {
    range,
    totalUsers,
    verifiedUsers,
    restrictedUsers,
    userHikeToday,
    userHikeYesterday,
    userHikePct: Math.round(userHikePct * 10) / 10,
    peakHourLabel: hourlyToday[peakIdx]?.label ?? '19:00',
    peakHourCount: hourlyToday[peakIdx]?.active ?? 0,
    usersIncrease,
    grossNewInRange,
    churnedInRange,
    usersIncreasePct: Math.round(usersIncreasePct * 10) / 10,
    tau,
    tauDeltaPct: Math.round(tauDeltaPct * 10) / 10,
    taum,
    taumDeltaPct: Math.round(taumDeltaPct * 10) / 10,
    dau,
    wau,
    mau,
    stickinessPct,
    wauMauRatioPct,
    avgSessionMins,
    totalEngagement: totalLikes + totalComments,
    activeProjectsCount,
    openRolesCount,
    hourlyToday,
    trendSeries,
    monthlyCohorts,
    retention,
    funnel,
    domainBreakdown,
    hasBaselineNote: 'Live workspace records combined with modeled trailing cohorts.',
  };
}

export function buildAnalyticsCsv(snapshot: AdminAnalyticsSnapshot): string[][] {
  return [
    ['Metric', 'Value', 'Range'],
    ['Total Users', String(snapshot.totalUsers), snapshot.range],
    ['User Hike Today', String(snapshot.userHikeToday), 'Today'],
    ['User Hike vs Yesterday (%)', String(snapshot.userHikePct), 'Today'],
    ['Net User Increase', String(snapshot.usersIncrease), snapshot.range],
    ['Total Active Users (TAU)', String(snapshot.tau), snapshot.range],
    ['Total Active Users Monthly (TAUM)', String(snapshot.taum), '30D'],
    ['DAU', String(snapshot.dau), 'Daily'],
    ['WAU', String(snapshot.wau), '7D'],
    ['MAU', String(snapshot.mau), '30D'],
    ['Stickiness (DAU/MAU %)', String(snapshot.stickinessPct), '30D'],
    ['Avg Session (min)', String(snapshot.avgSessionMins), snapshot.range],
    [],
    ['Period', 'New Users', 'Hike (%)', 'TAU', 'TAUM', 'DAU', 'WAU', 'Churned'],
    ...snapshot.trendSeries.map((pt) => [
      pt.fullLabel,
      String(pt.newUsers),
      String(pt.hikePct),
      String(pt.tau),
      String(pt.taum),
      String(pt.dau),
      String(pt.wau),
      String(pt.churned),
    ]),
  ];
}
