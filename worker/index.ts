import { Hono } from 'hono';
import { z } from 'zod';
import { PostgresDocStore, type DocKind } from './doc-store';
import { requireUserId, resolveAllowedOrigin, sbFetch, type Bindings } from './sb';

export type { Bindings } from './sb';

const app = new Hono<{ Bindings: Bindings }>();

const DOC_KINDS = [
  'activity',
  'impression',
  'wellbeing',
  'heatmap',
  'audit',
  'draft',
  'moderation',
  'match_trace',
  'atc_digest',
] as const;

// Security headers + request correlation on every response.
app.use('*', async (c, next) => {
  c.header('X-Request-Id', crypto.randomUUID());
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  await next();
});

// Allowlisted CORS on API routes only; wildcard origins are never trusted for writes.
app.use('/api/*', async (c, next) => {
  const origin = c.req.header('Origin');
  const allowed = resolveAllowedOrigin(c.env, origin);
  if (allowed) {
    c.header('Access-Control-Allow-Origin', allowed);
    c.header('Vary', 'Origin');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, apikey');
    c.header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    c.header('Access-Control-Max-Age', '86400');
  }
  if (c.req.method === 'OPTIONS') return c.body(null, 204);
  if (c.env.MAINTENANCE_MODE === 'true' && c.req.method !== 'GET') {
    return c.json({ error: 'Maintenance mode active' }, 503);
  }
  await next();
});

// Health check (safe: never prints keys or PII)
app.get('/api/health', async (c) => {
  const configured = Boolean(c.env.SUPABASE_URL && c.env.SUPABASE_ANON_KEY);
  let dbReachable = false;
  if (configured) {
    try {
      const r = await sbFetch(c.env, '/rest/v1/public_listings?select=id&limit=1');
      dbReachable = r.ok;
    } catch {
      dbReachable = false;
    }
  }
  return c.json({
    status: configured && dbReachable ? 'ok' : 'degraded',
    runtime: 'cloudflare-workers-hono',
    auth_configured: configured,
    db_reachable: dbReachable,
    ai_configured: Boolean(c.env.ANTHROPIC_API_KEY),
    maintenance_mode: c.env.MAINTENANCE_MODE === 'true',
    timestamp: new Date().toISOString(),
  });
});

// Public feed — served from PII-stripped safe view, keyset cursor supported.
app.get('/api/feed', async (c) => {
  const parsed = z
    .object({
      limit: z.coerce.number().int().min(1).max(50).default(30),
      cursor: z.string().max(120).optional(),
      topic: z.string().max(60).optional(),
    })
    .safeParse({
      limit: c.req.query('limit') ?? 30,
      cursor: c.req.query('cursor'),
      topic: c.req.query('topic'),
    });
  if (!parsed.success) return c.json({ error: 'Invalid feed query' }, 400);
  const { limit, cursor, topic } = parsed.data;
  const params = new URLSearchParams({
    select: 'id,title,description,type,event,deadline,owner_id,owner_name,owner_role,owner_college,owner_photo,skills_needed,slots,total_slots,status,created_at,project_pid,domain_topic,mode,commitment,cover_image,cover_title,cover_subtitle,is_sgi_labelled,likes_count,comments_count,reshares_count,saves_count',
    order: 'created_at.desc',
    limit: String(limit),
  });
  if (cursor) params.set('created_at', `lt.${encodeURIComponent(cursor)}`);
  if (topic && topic !== 'All') params.set('domain_topic', `eq.${encodeURIComponent(topic)}`);
  const r = await sbFetch(c.env, `/rest/v1/public_listings?${params.toString()}`);
  if (!r.ok) return c.json({ error: 'Failed to load feed', status: r.status }, 502);
  const items = (await r.json()) as Array<Record<string, unknown>>;
  return c.json({ items, count: items.length }, 200, {
    'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
  });
});

// Public builders — safe views only, zero email columns.
app.get('/api/people', async (c) => {
  const [profRes, talentRes] = await Promise.all([
    sbFetch(c.env, '/rest/v1/public_profiles?select=*&order=created_at.desc&limit=100'),
    sbFetch(c.env, '/rest/v1/public_talent_profiles?select=*&order=created_at.desc&limit=100'),
  ]);
  if (!profRes.ok) return c.json({ error: 'Failed to load builders' }, 502);
  const profiles = (await profRes.json()) as Array<Record<string, unknown>>;
  const talents = talentRes.ok ? ((await talentRes.json()) as Array<Record<string, unknown>>) : [];
  return c.json({ profiles, talents }, 200, {
    'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
  });
});

const reactionSchema = z.object({
  listing_id: z.string().min(1).max(120),
  reaction: z.enum(['like', 'appreciate', 'insightful', 'ship', 'collab']).default('like'),
});

// Atomic toggle via Postgres RPC (no check-then-act race).
app.post('/api/reactions/toggle', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = reactionSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid payload' }, 400);

  const r = await sbFetch(c.env, '/rest/v1/rpc/toggle_post_reaction', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_listing_id: parsed.data.listing_id,
      p_reaction: parsed.data.reaction,
    }),
  });
  if (!r.ok) {
    const text = await r.text().catch(() => '');
    return c.json({ error: 'Could not toggle reaction', detail: text.slice(0, 200) }, r.status as 400 | 500);
  }
  return c.json({ active: (await r.json()) as boolean });
});

const reshareSchema = z.object({
  listing_id: z.string().min(1).max(120),
  quote_text: z.string().max(400).optional(),
});

app.post('/api/reshares/toggle', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = reshareSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid reshare payload' }, 400);

  const r = await sbFetch(c.env, '/rest/v1/rpc/toggle_post_reshare', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_listing_id: parsed.data.listing_id,
      p_quote_text: parsed.data.quote_text ?? null,
    }),
  });
  if (!r.ok) {
    const text = await r.text().catch(() => '');
    return c.json({ error: 'Could not toggle reshare', detail: text.slice(0, 200) }, r.status as 400 | 500);
  }
  return c.json({ active: (await r.json()) as boolean });
});

const commentSchema = z.object({
  client_id: z.string().min(8).max(80),
  listing_id: z.string().min(1).max(120),
  parent_id: z.string().nullable().optional(),
  body: z.string().min(1).max(2000),
  reply_to_handle: z.string().max(80).optional(),
});

app.post('/api/comments', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = commentSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid comment payload' }, 400);

  const res = await sbFetch(c.env, '/rest/v1/comments?on_conflict=client_id', {
    method: 'POST',
    userToken: auth.token,
    headers: { Prefer: 'return=representation,resolution=ignore-duplicates' },
    body: JSON.stringify({
      ...parsed.data,
      parent_id: parsed.data.parent_id ?? null,
      author_id: auth.userId,
    }),
  });
  if (!res.ok) return c.json({ error: 'Could not save comment' }, 502);
  const rows = (await res.json()) as Array<Record<string, unknown>>;
  let saved = Array.isArray(rows) ? rows[0] ?? null : null;
  // Idempotent retry: resolution=ignore-duplicates returns [] on conflict,
  // so return the canonical existing row to let the client reconcile by client_id.
  if (!saved) {
    const existing = await sbFetch(
      c.env,
      `/rest/v1/comments?select=*&client_id=eq.${encodeURIComponent(parsed.data.client_id)}&limit=1`,
      { userToken: auth.token }
    );
    if (existing.ok) {
      const found = (await existing.json()) as Array<Record<string, unknown>>;
      saved = found[0] ?? null;
    }
  }
  return c.json({ comment: saved }, saved ? 201 : 502);
});

const saveSchema = z.object({
  target_type: z.enum(['listing', 'profile']),
  target_id: z.string().min(1).max(120),
});

app.post('/api/saves/toggle', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = saveSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid save payload' }, 400);
  const r = await sbFetch(c.env, '/rest/v1/rpc/toggle_saved_item', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_target_type: parsed.data.target_type,
      p_target_id: parsed.data.target_id,
    }),
  });
  if (!r.ok) return c.json({ error: 'Could not toggle save' }, 502);
  return c.json({ active: (await r.json()) as boolean });
});

const followSchema = z.object({ following_id: z.string().min(1).max(120) });

app.post('/api/follows/toggle', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = followSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid follow payload' }, 400);
  const r = await sbFetch(c.env, '/rest/v1/rpc/toggle_follow', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({ p_following_id: parsed.data.following_id }),
  });
  if (!r.ok) return c.json({ error: 'Could not toggle follow' }, 502);
  return c.json({ active: (await r.json()) as boolean });
});

const acceptSchema = z.object({
  application_id: z.string().min(1).max(120),
  role_name: z.string().min(1).max(120),
});

app.post('/api/applications/accept', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = acceptSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid application payload' }, 400);
  const r = await sbFetch(c.env, '/rest/v1/rpc/accept_application', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_app_id: parsed.data.application_id,
      p_role_name: parsed.data.role_name,
    }),
  });
  if (!r.ok) {
    const text = await r.text().catch(() => '');
    return c.json({ error: 'Could not accept application', detail: text.slice(0, 200) }, r.status as 400 | 500);
  }
  return c.json({ ok: true });
});

// Option 3 DocStore routes (Postgres jsonb; swappable with MongoSocket later).
const docStore = (env: Bindings) => new PostgresDocStore(env);

const docWriteSchema = z.object({
  kind: z.enum(DOC_KINDS),
  payload: z.record(z.string(), z.unknown()),
  expires_at: z.string().datetime().nullable().optional(),
});

app.get('/api/docs/:kind', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const kind = c.req.param('kind') as DocKind;
  if (!(DOC_KINDS as readonly string[]).includes(kind)) {
    return c.json({ error: 'Unknown document kind' }, 400);
  }
  const parsed = z.coerce.number().int().min(1).max(100).safeParse(c.req.query('limit') ?? 30);
  if (!parsed.success) return c.json({ error: 'Invalid limit' }, 400);
  const items = await docStore(c.env).list({
    ownerId: auth.userId,
    kind,
    limit: parsed.data,
    userToken: auth.token,
  });
  return c.json({ items }, 200, { 'Cache-Control': 'private, no-store' });
});

app.post('/api/docs/:kind', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const kind = c.req.param('kind') as DocKind;
  if (!(DOC_KINDS as readonly string[]).includes(kind)) {
    return c.json({ error: 'Unknown document kind' }, 400);
  }
  const parsed = docWriteSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success || parsed.data.kind !== kind) {
    return c.json({ error: 'Invalid document payload' }, 400);
  }
  const doc = await docStore(c.env).append({
    ownerId: auth.userId,
    kind: parsed.data.kind,
    payload: parsed.data.payload,
    expiresAt: parsed.data.expires_at ?? null,
    userToken: auth.token,
  });
  return c.json({ doc }, doc ? 201 : 502);
});

app.delete('/api/docs/:kind/:id', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const ok = await docStore(c.env).remove({
    ownerId: auth.userId,
    id: c.req.param('id'),
    userToken: auth.token,
  });
  return c.json({ deleted: ok }, ok ? 200 : 404);
});

// Any unmatched /api/* returns JSON 404 (never the SPA index.html).
app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

// Fallback to Cloudflare Static Assets (SPA dist/)
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
