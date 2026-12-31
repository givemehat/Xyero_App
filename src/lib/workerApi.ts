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
};
