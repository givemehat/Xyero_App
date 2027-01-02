export type DocKind =
  | 'activity'
  | 'impression'
  | 'wellbeing'
  | 'heatmap'
  | 'audit'
  | 'draft'
  | 'moderation'
  | 'match_trace'
  | 'atc_digest';

const WORKER_BASE = (import.meta.env.VITE_WORKER_URL as string | undefined)?.replace(/\/$/, '') ?? '';

async function workerFetch<T>(
  path: string,
  accessToken: string | null,
  init?: RequestInit
): Promise<T> {
  const headers = new Headers(init?.headers ?? {});
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const res = await fetch(`${WORKER_BASE}/api${path}`, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Worker request failed (${res.status})`);
  return data;
}

export const workerApi = {
  health: () => workerFetch<{ status: string }>('/health', null),
  feed: (limit = 50) => workerFetch<{ items: any[]; count: number }>(`/feed?limit=${limit}`, null),
  people: () => workerFetch<{ profiles: any[]; talents: any[] }>('/people', null),
  listComments: (listingId: string, limit = 50) =>
    workerFetch<{ items: any[] }>(`/comments?listing_id=${encodeURIComponent(listingId)}&limit=${limit}`, null),
  createProject: (input: {
    title: string; description: string; topic: string; category: string; mode: string;
    commitment: string; tags: string[]; roles_json: Array<{ name: string; capacity: number; filled: number }>;
    links_json?: Array<{ label: string; url: string }>;
    images_json?: string[]; youtube_url?: string;
    cover_image?: string; cover_title?: string; cover_subtitle?: string; is_sgi_labelled: boolean;
  }, token: string | null) =>
    workerFetch<{ project: any }>('/projects', token, { method: 'POST', body: JSON.stringify(input) }),
  decideApplication: (appId: string, status: 'Shortlisted' | 'Declined', token: string | null) =>
    workerFetch<{ ok: boolean }>(`/applications/${encodeURIComponent(appId)}/decide`, token, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  report: (input: {
    entity_type: 'listing' | 'comment' | 'message' | 'profile';
    entity_id: string; reason_code: string;
    priority?: 'legal_order' | 'nudity_impersonation' | 'sgi_takedown' | 'standard';
    sgi_flag?: boolean;
  }, token: string | null) =>
    workerFetch<{ report: any }>('/reports', token, { method: 'POST', body: JSON.stringify(input) }),
  toggleReaction: (listingId: string, reaction: string, token: string | null) =>
    workerFetch<{ active: boolean }>('/reactions/toggle', token, {
      method: 'POST',
      body: JSON.stringify({ listing_id: listingId, reaction }),
    }),
  toggleReshare: (listingId: string, quoteText: string | undefined, token: string | null) =>
    workerFetch<{ active: boolean }>('/reshares/toggle', token, {
      method: 'POST',
      body: JSON.stringify({ listing_id: listingId, quote_text: quoteText }),
    }),
  postComment: (
    input: {
      client_id: string;
      listing_id: string;
      parent_id: string | null;
      body: string;
      reply_to_handle?: string;
    },
    token: string | null
  ) =>
    workerFetch<{ comment: Record<string, unknown> | null }>('/comments', token, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  toggleSave: (targetType: 'listing' | 'profile', targetId: string, token: string | null) =>
    workerFetch<{ active: boolean }>('/saves/toggle', token, {
      method: 'POST',
      body: JSON.stringify({ target_type: targetType, target_id: targetId }),
    }),
  toggleFollow: (followingId: string, token: string | null) =>
    workerFetch<{ active: boolean }>('/follows/toggle', token, {
      method: 'POST',
      body: JSON.stringify({ following_id: followingId }),
    }),
  acceptApplication: (applicationId: string, roleName: string, token: string | null) =>
    workerFetch<{ ok: boolean }>('/applications/accept', token, {
      method: 'POST',
      body: JSON.stringify({ application_id: applicationId, role_name: roleName }),
    }),
  appendDoc: (kind: DocKind, payload: Record<string, unknown>, token: string | null) =>
    workerFetch<{ doc: Record<string, unknown> | null }>(`/docs/${kind}`, token, {
      method: 'POST',
      body: JSON.stringify({ kind, payload }),
    }),
  listDocs: (kind: DocKind, token: string | null, limit = 30) =>
    workerFetch<{ items: Array<Record<string, unknown>> }>(`/docs/${kind}?limit=${limit}`, token),
  removeDoc: (kind: DocKind, id: string, token: string | null) =>
    workerFetch<{ deleted: boolean }>(`/docs/${kind}/${encodeURIComponent(id)}`, token, {
      method: 'DELETE',
    }),

  updateProfile: (profile: unknown, avatarUrl: string | undefined, token: string | null) =>
    workerFetch<{ ok: boolean }>('/profile', token, {
      method: 'PATCH',
      body: JSON.stringify({ profile, avatar_url: avatarUrl ?? null }),
    }),

  listNotifications: (token: string | null) =>
    workerFetch<{ items: any[] }>('/notifications', token),
  readNotification: (id: string, token: string | null) =>
    workerFetch<{ ok: boolean }>(`/notifications/${encodeURIComponent(id)}/read`, token, { method: 'POST' }),
  readAllNotifications: (token: string | null) =>
    workerFetch<{ updated: number }>('/notifications/read-all', token, { method: 'POST' }),

  adminMe: (token: string | null) =>
    workerFetch<{ is_admin: boolean }>('/admin/me', token),
  adminQueue: (token: string | null, status = 'open') =>
    workerFetch<{ items: any[] }>(`/admin/queue?status=${encodeURIComponent(status)}`, token),
  adminAction: (input: { item_id: string; action: string; note?: string }, token: string | null) =>
    workerFetch<{ ok: boolean }>('/admin/action', token, { method: 'POST', body: JSON.stringify(input) }),

  hubs: () => workerFetch<{ items: any[] }>('/hubs', null),
  events: () => workerFetch<{ items: any[] }>('/events', null),
  search: (q: string, type = 'all') =>
    workerFetch<{ people: any[]; projects: any[]; hubs: any[]; events: any[] }>(
      `/search?q=${encodeURIComponent(q)}&type=${encodeURIComponent(type)}`, null
    ),
};
