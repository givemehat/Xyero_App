import { sbFetch, type Bindings } from './sb';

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

export interface DocRecord {
  id: string;
  owner_id: string;
  kind: DocKind;
  payload: Record<string, unknown>;
  expires_at: string | null;
  created_at: string;
}

/**
 * Storage abstraction for append-heavy / analytics-shaped documents.
 * Option 3 launch implementation = Postgres `public.doc_store` (jsonb).
 * Option 1 future implementation = MongoSocket Durable Object holding one
 * persistent MongoDB driver socket; swapping implementations requires no route changes.
 */
export interface DocStore {
  append(input: {
    ownerId: string;
    kind: DocKind;
    payload: Record<string, unknown>;
    expiresAt?: string | null;
    userToken: string;
  }): Promise<DocRecord | null>;
  list(input: {
    ownerId: string;
    kind?: DocKind;
    limit?: number;
    userToken: string;
  }): Promise<DocRecord[]>;
  remove(input: { ownerId: string; id: string; userToken: string }): Promise<boolean>;
}

export class PostgresDocStore implements DocStore {
  constructor(private readonly env: Bindings) {}

  async append(input: {
    ownerId: string;
    kind: DocKind;
    payload: Record<string, unknown>;
    expiresAt?: string | null;
    userToken: string;
  }): Promise<DocRecord | null> {
    const r = await sbFetch(
      this.env,
      '/rest/v1/doc_store?on_conflict=id',
      {
        method: 'POST',
        userToken: input.userToken,
        headers: { Prefer: 'resolution=ignore-duplicates, return=representation' },
        body: JSON.stringify({
          owner_id: input.ownerId,
          kind: input.kind,
          payload: input.payload,
          expires_at: input.expiresAt ?? null,
        }),
      }
    );
    if (!r.ok) return null;
    const rows = (await r.json()) as DocRecord[];
    return Array.isArray(rows) ? rows[0] ?? null : null;
  }

  async list(input: {
    ownerId: string;
    kind?: DocKind;
    limit?: number;
    userToken: string;
  }): Promise<DocRecord[]> {
    const limit = Math.min(100, Math.max(1, input.limit ?? 30));
    const params = new URLSearchParams({
      owner_id: `eq.${encodeURIComponent(input.ownerId)}`,
      order: 'created_at.desc',
      limit: String(limit),
      select: 'id,owner_id,kind,payload,expires_at,created_at',
    });
    if (input.kind) params.set('kind', `eq.${input.kind}`);
    const r = await sbFetch(this.env, `/rest/v1/doc_store?${params.toString()}`, {
      userToken: input.userToken,
    });
    if (!r.ok) return [];
    const rows = (await r.json()) as DocRecord[];
    return Array.isArray(rows) ? rows : [];
  }

  async remove(input: { ownerId: string; id: string; userToken: string }): Promise<boolean> {
    const params = new URLSearchParams({
      id: `eq.${encodeURIComponent(input.id)}`,
      owner_id: `eq.${encodeURIComponent(input.ownerId)}`,
    });
    const r = await sbFetch(this.env, `/rest/v1/doc_store?${params.toString()}`, {
      method: 'DELETE',
      userToken: input.userToken,
      headers: { Prefer: 'return=representation' },
    });
    if (!r.ok) return false;
    const rows = (await r.json()) as unknown[];
    return Array.isArray(rows) ? rows.length > 0 : r.status === 204;
  }
}
