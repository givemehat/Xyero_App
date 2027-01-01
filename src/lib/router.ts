import type { AdminSection, Destination } from '../types';

export type HubRouteTab = 'overview' | 'channel' | 'projects' | 'events' | 'members';

export type RouteMatch =
  | { name: 'home' }
  | { name: 'explore' }
  | { name: 'hub'; hubId: string; tab: HubRouteTab }
  | { name: 'search'; query: string }
  | { name: 'match' }
  | { name: 'inbox' }
  | { name: 'notifications' }
  | { name: 'saved' }
  | { name: 'profile' }
  | { name: 'publicProfile'; username: string }
  | { name: 'settingsProfile' }
  | { name: 'project'; pid: string }
  | { name: 'auth' }
  | { name: 'onboarding' }
  | { name: 'admin'; section: AdminSection }
  | { name: 'legal'; doc: 'privacy' | 'terms' | 'guidelines' | 'grievance' | 'ai-policy' }
  | { name: 'notFound'; pathname: string };

const LEGAL_DOCS = new Set(['privacy', 'terms', 'guidelines', 'grievance', 'ai-policy']);
const HUB_TABS = new Set<HubRouteTab>(['overview', 'channel', 'projects', 'events', 'members']);
const ADMIN_SECTIONS = new Set<AdminSection>([
  'overview',
  'moderation',
  'users',
  'projects',
  'hubs',
  'badges',
  'broadcasts',
  'settings',
  'audit',
]);

/** Normalizes `#XY-482910`, `XY-482910`, or `xy-482910` to `XY-482910`. */
export function normalizePidSlug(raw: string): string {
  return decodeURIComponent(raw).replace(/^#/, '').trim().toUpperCase();
}

/** Formats a `#XY-482910` PID into its canonical URL path `/p/XY-482910`. */
export function projectPath(pid: string): string {
  return `/p/${encodeURIComponent(normalizePidSlug(pid))}`;
}

/** Formats a hub ID into its canonical dedicated page path `/hub/:hubId` or `/hub/:hubId/:tab`. */
export function hubPath(hubId: string, tab: HubRouteTab = 'overview'): string {
  const safeId = encodeURIComponent(hubId.trim());
  return tab === 'overview' ? `/hub/${safeId}` : `/hub/${safeId}/${tab}`;
}

/** Formats a username into its canonical URL path `/u/:username`. */
export function profilePath(username: string): string {
  return `/u/${encodeURIComponent(username.replace(/^@/, '').trim())}`;
}

/** Formats an admin portal section into its canonical URL path `/admin` or `/admin/:section`. */
export function adminPath(section: AdminSection = 'overview'): string {
  return section === 'overview' ? '/admin' : `/admin/${section}`;
}

/** Pure URL parser for XYERO's history-backed router. */
export function parseRoute(pathname: string, search = ''): RouteMatch {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);

  if (clean === '/') return { name: 'home' };
  if (clean === '/explore') return { name: 'explore' };
  if (clean === '/search') return { name: 'search', query: params.get('q') ?? '' };
  if (clean === '/match') return { name: 'match' };
  if (clean === '/inbox') return { name: 'inbox' };
  if (clean === '/notifications') return { name: 'notifications' };
  if (clean === '/saved') return { name: 'saved' };
  if (clean === '/profile') return { name: 'profile' };
  if (clean === '/settings/profile') return { name: 'settingsProfile' };
  if (clean === '/auth') return { name: 'auth' };
  if (clean === '/onboarding') return { name: 'onboarding' };
  if (clean === '/admin') return { name: 'admin', section: 'overview' };
  const adminMatch = clean.match(/^\/admin\/([^/]+)$/);
  if (adminMatch && ADMIN_SECTIONS.has(adminMatch[1] as AdminSection)) {
    return { name: 'admin', section: adminMatch[1] as AdminSection };
  }

  const hubTabMatch = clean.match(/^\/hub\/([^/]+)\/([^/]+)$/);
  if (hubTabMatch && HUB_TABS.has(hubTabMatch[2] as HubRouteTab)) {
    return {
      name: 'hub',
      hubId: decodeURIComponent(hubTabMatch[1]),
      tab: hubTabMatch[2] as HubRouteTab,
    };
  }
  const hubMatch = clean.match(/^\/hub\/([^/]+)$/);
  if (hubMatch) {
    return { name: 'hub', hubId: decodeURIComponent(hubMatch[1]), tab: 'overview' };
  }

  const projectMatch = clean.match(/^\/p\/([^/]+)$/);
  if (projectMatch) return { name: 'project', pid: normalizePidSlug(projectMatch[1]) };

  const userMatch = clean.match(/^\/u\/([^/]+)$/);
  if (userMatch) return { name: 'publicProfile', username: decodeURIComponent(userMatch[1]).replace(/^@/, '') };

  const legalMatch = clean.match(/^\/legal\/([^/]+)$/);
  if (legalMatch && LEGAL_DOCS.has(legalMatch[1])) {
    return {
      name: 'legal',
      doc: legalMatch[1] as 'privacy' | 'terms' | 'guidelines' | 'grievance' | 'ai-policy',
    };
  }
  if (clean === '/legal') return { name: 'legal', doc: 'privacy' };

  return { name: 'notFound', pathname: clean };
}

export function destinationToPath(dest: Destination): string {
  switch (dest) {
    case 'Home':
      return '/';
    case 'Explore':
      return '/explore';
    case 'Mind Match':
      return '/match';
    case 'Inbox':
      return '/inbox';
    case 'Profile':
      return '/profile';
    case 'Saved':
      return '/saved';
  }
}

export function routeToDestination(route: RouteMatch): Destination {
  switch (route.name) {
    case 'explore':
    case 'hub':
    case 'search':
      return 'Explore';
    case 'match':
      return 'Mind Match';
    case 'inbox':
    case 'notifications':
      return 'Inbox';
    case 'profile':
    case 'publicProfile':
    case 'settingsProfile':
    case 'saved':
      return 'Profile';
    default:
      return 'Home';
  }
}
