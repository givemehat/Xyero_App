import { Hono } from 'hono';
import { z } from 'zod';
import { PostgresDocStore, type DocKind } from './doc-store';
import { requireUserId, resolveAllowedOrigin, sbFetch, type Bindings } from './sb';
import { evidenceHash, neutralizeLinks, sanitizePlainText, safeUrl } from './sanitize';
import { otpEmail, sendBrevoEmail } from './mail';

export type { Bindings } from './sb';

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
  props: Record<string, unknown>;
}
interface ScheduledController { readonly cron: string; readonly scheduledTime: number }
const defaultCache = () => (caches as unknown as { default: Cache }).default;

/** Atomic Postgres-backed sliding-window rate limit. Returns true when allowed. */
async function allowRate(
  env: Bindings,
  actor: string,
  action: string,
  max: number,
  windowSec: number
): Promise<boolean> {
  try {
    const r = await sbFetch(env, '/rest/v1/rpc/check_rate_limit', {
      method: 'POST',
      useServiceRole: true,
      body: JSON.stringify({ p_actor: actor, p_action: action, p_max: max, p_window_sec: windowSec }),
    });
    return r.ok && (await r.json()) === true;
  } catch {
    return false; // fail closed on rate-limiter failure
  }
}

const rateDenied = (c: any, windowSec: number) =>
  c.json({ error: 'Rate limit exceeded' }, 429, { 'Retry-After': String(windowSec) });

/** Workers Cache API with request collapsing for public, PII-free GET responses. */
async function cachedPublicJson(
  c: any,
  key: string,
  ttlSec: number,
  loader: () => Promise<unknown>
): Promise<Response> {
  const cache = defaultCache();
  const url = new URL(c.req.url);
  url.pathname = `/__edge_cache/${encodeURIComponent(key)}`;
  url.search = '';
  const request = new Request(url.toString(), { method: 'GET' });
  const hit = await cache.match(request);
  if (hit) return hit;
  const data = await loader();
  const response = c.json(data, 200, {
    'Cache-Control': `public, max-age=0, s-maxage=${ttlSec}, stale-while-revalidate=${ttlSec * 2}`,
  });
  c.executionCtx.waitUntil(cache.put(request, response.clone()));
  return response;
}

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
  c.header('X-Frame-Options', 'DENY');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (c.req.method === 'OPTIONS') return c.body(null, 204);
  if (c.env.MAINTENANCE_MODE === 'true' && c.req.method !== 'GET') {
    return c.json({ error: 'Maintenance mode active' }, 503);
  }

  // CSRF defense-in-depth: reject state-changing requests from unapproved origins
  // (Bearer JWT auth already prevents automatic cookie attachment cross-origin).
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('Origin');
    const referer = c.req.header('Referer');
    if (origin && !resolveAllowedOrigin(c.env, origin)) {
      return c.json({ error: 'Origin not allowed' }, 403);
    }
    if (!origin && referer) {
      try {
        if (!resolveAllowedOrigin(c.env, new URL(referer).origin)) {
          return c.json({ error: 'Referer not allowed' }, 403);
        }
      } catch {
        return c.json({ error: 'Invalid Referer' }, 403);
      }
    }
  }

  // Global coarse sliding-window limiter per client IP on writes (400/10 min).
  // Reads are cacheable and unbounded by IP; authenticated writes also have per-user limits.
  if (c.env.SUPABASE_URL && c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const ip = c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For')?.split(',')[0] ?? 'local';
    const ipHash = await evidenceHash(ip);
    if (!(await allowRate(c.env, `ip:${ipHash}`, 'api_write_global', 400, 600))) {
      return c.json({ error: 'Too many requests' }, 429, { 'Retry-After': '600' });
    }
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
    select: 'id,title,description,type,event,deadline,owner_id,owner_name,owner_role,owner_college,owner_photo,skills_needed,slots,total_slots,status,created_at,project_pid,domain_topic,mode,commitment,cover_image,cover_title,cover_subtitle,is_sgi_labelled,roles_json,links_json,images_json,youtube_url,likes_count,comments_count,reshares_count,saves_count',
    order: 'created_at.desc',
    limit: String(limit),
  });
  if (cursor) params.set('created_at', `lt.${encodeURIComponent(cursor)}`);
  if (topic && topic !== 'All') params.set('domain_topic', `eq.${encodeURIComponent(topic)}`);
  return cachedPublicJson(c, `feed:${limit}:${cursor ?? 'p0'}:${topic ?? 'All'}`, 30, async () => {
    const r = await sbFetch(c.env, `/rest/v1/public_listings?${params.toString()}`);
    if (!r.ok) throw new Error(`Failed to load feed (${r.status})`);
    const items = (await r.json()) as Array<Record<string, unknown>>;
    return { items, count: items.length };
  });
});

// Public builders — safe views only, zero email columns.
app.get('/api/people', async (c) => {
  const [profRes, talentRes] = await Promise.all([
    sbFetch(c.env, '/rest/v1/public_profiles?select=*&order=created_at.desc&limit=100'),
    sbFetch(c.env, '/rest/v1/public_talent_profiles?select=*&order=created_at.desc&limit=100'),
  ]);
  if (!profRes.ok) return c.json({ error: 'Failed to load builders' }, 502);
  return cachedPublicJson(c, 'people:directory', 60, async () => {
    const profiles = (await profRes.json()) as Array<Record<string, unknown>>;
    const talents = talentRes.ok ? ((await talentRes.json()) as Array<Record<string, unknown>>) : [];
    return { profiles, talents };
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
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'reaction', 60, 600))) return rateDenied(c, 600);

  const r = await sbFetch(c.env, '/rest/v1/rpc/toggle_post_reaction', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_listing_id: parsed.data.listing_id,
      p_reaction: parsed.data.reaction,
    }),
  });
  if (!r.ok) {
    console.error('toggle reaction upstream failed', r.status);
    return c.json({ error: 'Could not toggle reaction' }, 502);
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
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'reshare', 30, 600))) return rateDenied(c, 600);
  const quote = parsed.data.quote_text ? sanitizePlainText(neutralizeLinks(parsed.data.quote_text), 400) : null;

  const r = await sbFetch(c.env, '/rest/v1/rpc/toggle_post_reshare', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_listing_id: parsed.data.listing_id,
      p_quote_text: quote,
    }),
  });
  if (!r.ok) {
    console.error('toggle reshare upstream failed', r.status);
    return c.json({ error: 'Could not toggle reshare' }, 502);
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
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'comment', 10, 600))) return rateDenied(c, 600);
  const cleanBody = sanitizePlainText(parsed.data.body, 2000);
  if (!cleanBody) return c.json({ error: 'Comment cannot be empty' }, 400);

  const res = await sbFetch(c.env, '/rest/v1/comments?on_conflict=client_id', {
    method: 'POST',
    userToken: auth.token,
    headers: { Prefer: 'return=representation,resolution=ignore-duplicates' },
    body: JSON.stringify({
      client_id: parsed.data.client_id,
      listing_id: parsed.data.listing_id,
      parent_id: parsed.data.parent_id ?? null,
      author_id: auth.userId,
      body: cleanBody,
      reply_to_handle: parsed.data.reply_to_handle ? sanitizePlainText(parsed.data.reply_to_handle, 80) : null,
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
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'save', 60, 600))) return rateDenied(c, 600);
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
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'follow', 30, 600))) return rateDenied(c, 600);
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
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'application_decision', 30, 600))) return rateDenied(c, 600);
  const r = await sbFetch(c.env, '/rest/v1/rpc/accept_application', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_app_id: parsed.data.application_id,
      p_role_name: parsed.data.role_name,
    }),
  });
  if (!r.ok) {
    console.error('accept application upstream failed', r.status);
    return c.json({ error: 'Could not accept application' }, 502);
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
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'doc_write', 60, 600))) return rateDenied(c, 600);
  const cleanPayload = JSON.parse(
    JSON.stringify(parsed.data.payload, (key, value) =>
      typeof value === 'string' && !key.startsWith('_') && value.length <= 2000
        ? sanitizePlainText(value, 2000)
        : value
    )
  ) as Record<string, unknown>;
  const doc = await docStore(c.env).append({
    ownerId: auth.userId,
    kind: parsed.data.kind,
    payload: cleanPayload,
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

// ---------------------------------------------------------------------------
// Brevo-delivered email OTP -> real Supabase Auth session
// ---------------------------------------------------------------------------
const otpRequestSchema = z.object({ email: z.email().max(254) });
app.post('/api/auth/request-code', async (c) => {
  const parsed = otpRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid email address' }, 400);
  const email = parsed.data.email.toLowerCase();
  const ipHash = await evidenceHash(c.req.header('CF-Connecting-IP') ?? 'local');
  if (!(await allowRate(c.env, `otp:${email}`, 'otp_request', 5, 3600))) return rateDenied(c, 3600);
  if (!(await allowRate(c.env, `ip:${ipHash}`, 'otp_ip', 10, 3600))) return rateDenied(c, 3600);

  // Brevo free-tier budget guard (240 credits/month reserved; 300 total)
  const credit = await sbFetch(c.env, '/rest/v1/rpc/reserve_brevo_credit', {
    method: 'POST', useServiceRole: true,
    body: JSON.stringify({ p_purpose: 'otp', p_recipient: email, p_monthly_cap: 240 }),
  });
  if (!credit.ok || (await credit.json()) !== true) {
    return c.json({ error: 'Email quota temporarily reached — please try again later' }, 429);
  }
  const bytes = crypto.getRandomValues(new Uint32Array(1));
  const code = String(100000 + Math.floor((bytes[0] / 4294967296) * 900000));
  const codeHash = await evidenceHash({ email, code, salt: 'xyero-otp-v1' });
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
  const ins = await sbFetch(c.env, '/rest/v1/auth_otp_codes', {
    method: 'POST',
    useServiceRole: true,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ email, code_hash: codeHash, expires_at: expiresAt }),
  });
  if (!ins.ok) return c.json({ error: 'Could not start sign-in' }, 502);
  const sent = await sendBrevoEmail(c.env, {
    to: email,
    subject: 'Your XYERO sign-in code',
    purpose: 'otp',
    ...otpEmail('Your XYERO sign-in code', code),
  });
  if (!sent.ok) {
    // Release reserved credit and invalidate OTP so failed sends cost nothing.
    await sbFetch(c.env, '/rest/v1/brevo_send_log?purpose=eq.otp&recipient=eq.' + encodeURIComponent(email), {
      method: 'DELETE', useServiceRole: true,
    });
    await sbFetch(c.env, `/rest/v1/auth_otp_codes?email=eq.${encodeURIComponent(email)}&used_at=is.null`, {
      method: 'PATCH', useServiceRole: true, body: JSON.stringify({ used_at: new Date().toISOString() }),
    });
    console.error('Brevo delivery failed', sent.error);
    return c.json({ error: 'Email delivery failed — please retry shortly' }, 502);
  }
  return c.json({ ok: true, expires_in_sec: 600 }, 200, { 'Cache-Control': 'private, no-store' });
});

const otpVerifySchema = z.object({ email: z.email().max(254), code: z.string().regex(/^\d{6}$/) });
app.post('/api/auth/verify-code', async (c) => {
  const parsed = otpVerifySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid email or code' }, 400);
  const email = parsed.data.email.toLowerCase();
  if (!(await allowRate(c.env, `otp:${email}`, 'otp_verify', 10, 900))) return rateDenied(c, 900);

  const rows = await sbFetch(
    c.env,
    `/rest/v1/auth_otp_codes?select=id,code_hash,expires_at,attempts&email=eq.${encodeURIComponent(email)}&used_at=is.null&order=created_at.desc&limit=1`,
    { useServiceRole: true }
  );
  if (!rows.ok) return c.json({ error: 'Could not verify code' }, 502);
  const row = ((await rows.json()) as Array<{ id: string; code_hash: string; expires_at: string; attempts: number }>)[0];
  if (!row || Date.parse(row.expires_at) < Date.now()) return c.json({ error: 'Code expired — request a new one' }, 400);
  if (row.attempts >= 5) return c.json({ error: 'Too many attempts — request a new code' }, 429);

  const submittedHash = await evidenceHash({ email, code: parsed.data.code, salt: 'xyero-otp-v1' });
  // Constant-time comparison of SHA-256 hex digests (no early exit on prefix).
  const a = new TextEncoder().encode(submittedHash);
  const b = new TextEncoder().encode(row.code_hash);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a[i] ^ b[i];
  if (diff !== 0) {
    await sbFetch(c.env, `/rest/v1/auth_otp_codes?id=eq.${row.id}`, {
      method: 'PATCH', useServiceRole: true, body: JSON.stringify({ attempts: row.attempts + 1 }),
    });
    return c.json({ error: 'Incorrect code' }, 400);
  }
  await sbFetch(c.env, `/rest/v1/auth_otp_codes?id=eq.${row.id}`, {
    method: 'PATCH', useServiceRole: true, body: JSON.stringify({ used_at: new Date().toISOString() }),
  });

  // Mint a real Supabase Auth session; password is generated server-side and never returned.
  const pwBytes = crypto.getRandomValues(new Uint8Array(24));
  const password = 'Aa1!' + Array.from(pwBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const existing = await sbFetch(c.env, '/auth/v1/admin/users', { useServiceRole: true });
  const allUsers = existing.ok
    ? ((await existing.json()) as { users?: Array<{ id: string; email?: string }> }).users ?? []
    : [];
  const match = allUsers.find((u) => (u.email ?? '').toLowerCase() === email);
  const isNew = !match;
  const upsert = isNew
    ? await sbFetch(c.env, '/auth/v1/admin/users', {
        method: 'POST', useServiceRole: true,
        body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { signup_method: 'brevo_otp' } }),
      })
    : await sbFetch(c.env, `/auth/v1/admin/users/${match.id}`, {
        method: 'PUT', useServiceRole: true,
        body: JSON.stringify({ password, email_confirm: true }),
      });
  if (!upsert.ok) return c.json({ error: 'Could not create session' }, 502);

  const login = await sbFetch(c.env, '/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (!login.ok) return c.json({ error: 'Could not mint session' }, 502);
  const session = (await login.json()) as { access_token: string; refresh_token: string; user: { id: string } };
  // No welcome email on signup: conserves Brevo free-tier credits for OTP delivery.
  return c.json({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    user_id: session.user.id,
    is_new: isNew,
  }, 200, { 'Cache-Control': 'private, no-store' });
});

// ---------------------------------------------------------------------------
// Phase 2/3: authoritative write surface, moderation & compliance
// ---------------------------------------------------------------------------
const projectSchema = z.object({
  title: z.string().min(5).max(140),
  description: z.string().min(20).max(2000),
  topic: z.string().min(2).max(40),
  category: z.string().max(40).default('Looking for Teammate'),
  mode: z.enum(['Remote', 'Hybrid', 'Campus']).default('Hybrid'),
  commitment: z.string().max(40).default('6-8 hrs/wk'),
  tags: z.array(z.string().max(30)).max(5).default([]),
  roles_json: z.array(z.object({
    name: z.string().min(1).max(80),
    capacity: z.number().int().min(1).max(10),
    filled: z.number().int().min(0).max(10).default(0),
  })).max(4).default([]),
  links_json: z.array(z.object({ label: z.string().max(60), url: z.string().max(500) })).max(4).default([]),
  images_json: z.array(z.string().max(270000)).max(4).default([]),
  youtube_url: z.string().max(500).optional(),
  cover_image: z.string().max(500).optional(),
  cover_title: z.string().max(120).optional(),
  cover_subtitle: z.string().max(200).optional(),
  is_sgi_labelled: z.boolean().default(false),
});

app.post('/api/projects', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = projectSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid project payload' }, 400);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'project_create', 3, 86400))) return rateDenied(c, 86400);
  const p = parsed.data;
  const links = p.links_json
    .map((l) => ({ label: sanitizePlainText(l.label, 60), url: safeUrl(l.url) }))
    .filter((l) => l.url);
  const r = await sbFetch(c.env, '/rest/v1/rpc/create_project_with_outbox', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({
      p_title: sanitizePlainText(p.title, 140),
      p_description: sanitizePlainText(p.description, 2000),
      p_topic: sanitizePlainText(p.topic, 40),
      p_category: sanitizePlainText(p.category, 40),
      p_mode: p.mode,
      p_commitment: sanitizePlainText(p.commitment, 40),
      p_tags: p.tags.map((t) => sanitizePlainText(t, 30)),
      p_roles_json: p.roles_json.map((x) => ({ ...x, name: sanitizePlainText(x.name, 80) })),
      p_links_json: links,
      p_images_json: p.images_json.filter((s) =>
        safeUrl(s) !== '' ||
        /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(s)
      ).slice(0, 4),
      p_youtube_url: p.youtube_url ? safeUrl(p.youtube_url) || null : null,
      p_cover_image: p.cover_image ? safeUrl(p.cover_image) || null : null,
      p_cover_title: p.cover_title ? sanitizePlainText(p.cover_title, 120) : null,
      p_cover_subtitle: p.cover_subtitle ? sanitizePlainText(p.cover_subtitle, 200) : null,
      p_is_sgi: p.is_sgi_labelled,
    }),
  });
  if (!r.ok) return c.json({ error: 'Could not create project' }, 502);
  return c.json({ project: await r.json() }, 201);
});

app.get('/api/comments', async (c) => {
  const listingId = c.req.query('listing_id');
  if (!listingId || listingId.length > 120) return c.json({ error: 'listing_id required' }, 400);
  const limit = z.coerce.number().int().min(1).max(50).safeParse(c.req.query('limit') ?? 30);
  if (!limit.success) return c.json({ error: 'Invalid limit' }, 400);
  const cursor = c.req.query('cursor');
  const params = new URLSearchParams({
    select: 'id,listing_id,parent_id,body,reply_to_handle,pinned,hidden,deleted,likes_count,edited_at,created_at,author_id',
    listing_id: `eq.${encodeURIComponent(listingId)}`,
    order: 'created_at.asc,id.asc',
    limit: String(limit.data),
  });
  if (cursor) params.set('created_at', `gt.${encodeURIComponent(cursor)}`);
  const r = await sbFetch(c.env, `/rest/v1/comments?${params.toString()}`);
  if (!r.ok) return c.json({ error: 'Failed to load comments' }, 502);
  return c.json({ items: await r.json() }, 200, { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30' });
});

const commentEditSchema = z.object({ body: z.string().min(1).max(2000) });
app.patch('/api/comments/:id', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = commentEditSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid comment' }, 400);
  const body = sanitizePlainText(parsed.data.body, 2000);
  if (!body) return c.json({ error: 'Comment cannot be empty' }, 400);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'comment_edit', 20, 600))) return rateDenied(c, 600);
  const r = await sbFetch(c.env, '/rest/v1/rpc/edit_comment', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({ p_comment_id: c.req.param('id'), p_body: body }),
  });
  if (!r.ok) return c.json({ error: 'Could not edit comment' }, 400);
  return c.json({ comment: await r.json() });
});

app.delete('/api/comments/:id', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'comment_delete', 20, 600))) return rateDenied(c, 600);
  const r = await sbFetch(c.env, '/rest/v1/rpc/delete_comment', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({ p_comment_id: c.req.param('id') }),
  });
  if (!r.ok) return c.json({ error: 'Could not delete comment' }, 400);
  return c.json({ softDeleted: (await r.json()) as boolean });
});

const applicationCreateSchema = z.object({
  listing_id: z.string().min(1).max(120),
  role_name: z.string().min(1).max(120),
  pitch: z.string().min(10).max(1000),
});
app.post('/api/applications', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = applicationCreateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid application' }, 400);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'application_create', 10, 86400))) return rateDenied(c, 86400);
  const r = await sbFetch(c.env, '/rest/v1/project_applications', {
    method: 'POST',
    userToken: auth.token,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      listing_id: parsed.data.listing_id,
      role_name: sanitizePlainText(parsed.data.role_name, 120),
      pitch: sanitizePlainText(neutralizeLinks(parsed.data.pitch), 1000),
      applicant_id: auth.userId,
    }),
  });
  if (!r.ok) return c.json({ error: 'Could not submit application' }, 400);
  return c.json({ application: await r.json() }, 201);
});

app.post('/api/applications/:id/decide', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = z.object({ status: z.enum(['Shortlisted', 'Declined']) })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid decision' }, 400);
  const r = await sbFetch(c.env, '/rest/v1/rpc/decide_application', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({ p_app_id: c.req.param('id'), p_status: parsed.data.status }),
  });
  if (!r.ok) return c.json({ error: 'Could not update application' }, 400);
  return c.json({ ok: true });
});

const outreachSchema = z.object({
  recipient_id: z.string().min(1).max(120),
  profile_id: z.string().min(1).max(120),
  listing_id: z.string().max(120).optional(),
  message: z.string().min(10).max(600),
});
app.post('/api/outreach', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = outreachSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid outreach' }, 400);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'outreach', 10, 86400))) return rateDenied(c, 86400);
  const clean = sanitizePlainText(neutralizeLinks(parsed.data.message), 600);
  if (clean.length < 10) return c.json({ error: 'Message too short after sanitization' }, 400);
  const user = await sbFetch(c.env, `/rest/v1/users?select=name,email&id=eq.${encodeURIComponent(auth.userId)}`, { useServiceRole: true });
  const rows = (await user.json()) as Array<{ name: string; email: string }>;
  const r = await sbFetch(c.env, '/rest/v1/outreach', {
    method: 'POST',
    useServiceRole: true,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      sender_id: auth.userId,
      sender_name: rows[0]?.name ?? 'XYERO Builder',
      sender_email: rows[0]?.email ?? 'noreply@xyero.local',
      recipient_id: parsed.data.recipient_id,
      recipient_email: 'consent@xyero.local',
      profile_id: parsed.data.profile_id,
      listing_id: parsed.data.listing_id ?? null,
      message: clean,
      status: 'pending',
    }),
  });
  if (!r.ok) { console.error('outreach insert failed', r.status); return c.json({ error: 'Could not send outreach' }, 400); }
  return c.json({ outreach: await r.json() }, 201);
});

app.post('/api/outreach/:id/respond', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = z.object({ accept: z.boolean() }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid response' }, 400);
  const r = await sbFetch(c.env, '/rest/v1/rpc/respond_outreach', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({ p_outreach_id: c.req.param('id'), p_accept: parsed.data.accept }),
  });
  if (!r.ok) return c.json({ error: 'Could not respond to outreach' }, 400);
  return c.json({ status: await r.json() });
});

app.get('/api/messages', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const outreachId = c.req.query('outreach_id');
  if (!outreachId || outreachId.length > 120) return c.json({ error: 'outreach_id required' }, 400);
  const params = new URLSearchParams({
    select: 'id,client_id,outreach_id,sender_id,body,attachment_name,created_at',
    outreach_id: `eq.${encodeURIComponent(outreachId)}`,
    order: 'created_at.asc',
    limit: '100',
  });
  const r = await sbFetch(c.env, `/rest/v1/messages?${params.toString()}`, { userToken: auth.token });
  if (!r.ok) return c.json({ error: 'Could not load messages' }, 403);
  return c.json({ items: await r.json() }, 200, { 'Cache-Control': 'private, no-store' });
});

app.post('/api/messages', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = z.object({
    outreach_id: z.string().min(1).max(120),
    client_id: z.string().min(8).max(80).optional(),
    body: z.string().min(1).max(2000),
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid message' }, 400);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'message', 30, 60))) return rateDenied(c, 60);
  const r = await sbFetch(c.env, '/rest/v1/messages?on_conflict=client_id', {
    method: 'POST',
    userToken: auth.token,
    headers: { Prefer: 'return=representation,resolution=ignore-duplicates' },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      client_id: parsed.data.client_id ?? null,
      outreach_id: parsed.data.outreach_id,
      sender_id: auth.userId,
      body: sanitizePlainText(parsed.data.body, 2000),
    }),
  });
  if (!r.ok) return c.json({ error: 'Could not send message' }, 403);
  return c.json({ message: await r.json() }, 201);
});

app.post('/api/blocks', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = z.object({ target_id: z.string().min(1).max(120), block: z.boolean() })
    .safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid block payload' }, 400);
  const r = await sbFetch(c.env, '/rest/v1/rpc/set_user_block', {
    method: 'POST',
    userToken: auth.token,
    body: JSON.stringify({ p_target_id: parsed.data.target_id, p_block: parsed.data.block }),
  });
  if (!r.ok) return c.json({ error: 'Could not update block' }, 400);
  return c.json({ ok: true });
});

const reportSchema = z.object({
  entity_type: z.enum(['listing', 'comment', 'message', 'profile']),
  entity_id: z.string().min(1).max(120),
  reason_code: z.string().min(3).max(100),
  priority: z.enum(['legal_order', 'nudity_impersonation', 'sgi_takedown', 'standard']).default('standard'),
  details: z.string().max(1000).optional(),
  sgi_flag: z.boolean().default(false),
});
const SLA_HOURS: Record<string, number> = {
  legal_order: 3, nudity_impersonation: 2, sgi_takedown: 36, standard: 7 * 24,
};
app.post('/api/reports', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = reportSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid report' }, 400);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'report', 10, 600))) return rateDenied(c, 600);
  const p = parsed.data;
  const slaHours = SLA_HOURS[p.priority];
  // IDOR/abuse guard: never trust a client-supplied target_user_id for suspend/ban.
  // Derive the entity's real owner/author server-side.
  const entityLookup: Record<string, string> = {
    listing: `/rest/v1/listings?select=owner_id&id=eq.${encodeURIComponent(p.entity_id)}&limit=1`,
    comment: `/rest/v1/comments?select=author_id&id=eq.${encodeURIComponent(p.entity_id)}&limit=1`,
    message: `/rest/v1/messages?select=sender_id&id=eq.${encodeURIComponent(p.entity_id)}&limit=1`,
  };
  let targetUserId: string | null = p.entity_type === 'profile' ? p.entity_id : null;
  if (entityLookup[p.entity_type]) {
    const er = await sbFetch(c.env, entityLookup[p.entity_type], { useServiceRole: true });
    if (er.ok) {
      const rows = (await er.json()) as Array<Record<string, string>>;
      targetUserId = rows[0]?.owner_id ?? rows[0]?.author_id ?? rows[0]?.sender_id ?? null;
    }
  }
  const row = {
    entity_type: p.entity_type, entity_id: p.entity_id, reported_by: auth.userId,
    target_user_id: targetUserId,
    reason_code: sanitizePlainText(p.reason_code, 100), priority: p.priority,
    sla_due_at: new Date(Date.now() + slaHours * 3600_000).toISOString(),
    evidence_hash: await evidenceHash({ p, by: auth.userId, at: Date.now() }),
    sgi_flag: p.sgi_flag,
  };
  const r = await sbFetch(c.env, '/rest/v1/moderation_queue', {
    method: 'POST',
    useServiceRole: true,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(row),
  });
  if (!r.ok) return c.json({ error: 'Could not file report' }, 502);
  return c.json({ report: await r.json() }, 201);
});

app.post('/api/consents', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const parsed = z.object({
    purpose_code: z.string().min(2).max(60),
    itemised_data_fields: z.array(z.string().max(60)).max(20).default([]),
    consent_state: z.enum(['given', 'withdrawn']),
    withdrawal_method: z.string().max(60).optional(),
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid consent' }, 400);
  const p = parsed.data;
  const r = await sbFetch(c.env, '/rest/v1/dpdp_consents', {
    method: 'POST',
    userToken: auth.token,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      user_id: auth.userId,
      purpose_code: p.purpose_code,
      itemised_data_fields: p.itemised_data_fields,
      consent_state: p.consent_state,
      given_at: p.consent_state === 'given' ? new Date().toISOString() : null,
      withdrawn_at: p.consent_state === 'withdrawn' ? new Date().toISOString() : null,
      withdrawal_method: p.withdrawal_method ?? null,
      evidence_hash: await evidenceHash({ p, by: auth.userId, at: Date.now() }),
    }),
  });
  if (!r.ok) return c.json({ error: 'Could not record consent' }, 400);
  return c.json({ consent: await r.json() }, 201);
});

app.get('/api/account/export', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const uid = encodeURIComponent(auth.userId);
  const sources = ['doc_store', 'comments', 'saved_items', 'follows', 'muted_items', 'notifications', 'project_applications', 'dpdp_consents'];
  const results = await Promise.all(
    sources.map(async (table) => {
      const col = table === 'comments' ? 'author_id' : 'user_id';
      const r = await sbFetch(c.env, `/rest/v1/${table}?select=*&${col}=eq.${uid}&limit=1000`, { userToken: auth.token });
      return [table, r.ok ? await r.json() : []] as const;
    })
  );
  return c.json({ exported_at: new Date().toISOString(), user_id: auth.userId, data: Object.fromEntries(results) },
    200, { 'Cache-Control': 'private, no-store', 'Content-Disposition': 'attachment; filename="xyero-export.json"' });
});

app.delete('/api/account', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  // DPDP Rule 8(2): 48h pre-erasure notice; revoke consents immediately.
  await sbFetch(c.env, `/rest/v1/dpdp_consents?user_id=eq.${encodeURIComponent(auth.userId)}&consent_state=eq.given`, {
    method: 'PATCH', useServiceRole: true,
    body: JSON.stringify({ consent_state: 'withdrawn', withdrawn_at: new Date().toISOString(), withdrawal_method: 'account_erasure_request' }),
  });
  const r = await sbFetch(c.env, '/rest/v1/dpdp_erasure_requests', {
    method: 'POST', userToken: auth.token,
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      user_id: auth.userId,
      request_type: 'erasure',
      pre_erasure_notice_at: new Date(Date.now() + 48 * 3600_000).toISOString(),
      status: 'open',
    }),
  });
  if (!r.ok) return c.json({ error: 'Could not schedule erasure' }, 502);
  const rows = (await r.json()) as Array<Record<string, unknown>>;
  return c.json({ receipt: rows[0] ?? null, note: 'Erasure scheduled after 48h notice; consents revoked immediately.' }, 202);
});

// ---------------------------------------------------------------------------
// UI-upgrade bindings: profile, notifications, admin, hubs/events, search
// ---------------------------------------------------------------------------
app.patch('/api/profile', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const body = (await c.req.json().catch(() => null)) as { profile?: unknown; avatar_url?: string } | null;
  if (!body?.profile || typeof body.profile !== 'object') return c.json({ error: 'profile required' }, 400);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'profile_edit', 20, 600))) return rateDenied(c, 600);
  const r = await sbFetch(c.env, '/rest/v1/rpc/update_my_profile', {
    method: 'POST', userToken: auth.token,
    body: JSON.stringify({ p_profile: body.profile, p_avatar_url: body.avatar_url ?? null }),
  });
  if (!r.ok) { console.error('profile update failed', r.status); return c.json({ error: 'Could not save profile' }, 400); }
  return c.json({ ok: true });
});

app.get('/api/notifications', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const r = await sbFetch(
    c.env,
    `/rest/v1/notifications?select=*&user_id=eq.${encodeURIComponent(auth.userId)}&order=created_at.desc&limit=100`,
    { userToken: auth.token }
  );
  if (!r.ok) return c.json({ error: 'Could not load notifications' }, 502);
  return c.json({ items: await r.json() }, 200, { 'Cache-Control': 'private, no-store' });
});

app.post('/api/notifications/:id/read', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const r = await sbFetch(c.env, '/rest/v1/rpc/mark_notification_read', {
    method: 'POST', userToken: auth.token,
    body: JSON.stringify({ p_id: c.req.param('id') }),
  });
  return c.json({ ok: r.ok }, r.ok ? 200 : 400);
});

app.post('/api/notifications/read-all', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  const r = await sbFetch(c.env, '/rest/v1/rpc/mark_all_notifications_read', {
    method: 'POST', userToken: auth.token, body: '{}',
  });
  return c.json({ updated: r.ok ? await r.json() : 0 }, r.ok ? 200 : 400);
});

async function requireAdmin(env: Bindings, token: string, userId: string): Promise<boolean> {
  const r = await sbFetch(env, `/rest/v1/admins?select=role&user_id=eq.${encodeURIComponent(userId)}&limit=1`, {
    useServiceRole: true,
  });
  if (!r.ok) return false;
  const rows = (await r.json()) as Array<{ role: string }>;
  return rows.length > 0;
}

app.get('/api/admin/me', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ is_admin: false }, 401);
  const ok = await requireAdmin(c.env, auth.token, auth.userId);
  return c.json({ is_admin: ok }, 200, { 'Cache-Control': 'private, no-store' });
});

app.get('/api/admin/queue', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  if (!(await requireAdmin(c.env, auth.token, auth.userId))) return c.json({ error: 'Admin only' }, 403);
  const status = c.req.query('status') ?? 'open';
  const r = await sbFetch(
    c.env,
    `/rest/v1/moderation_queue?select=*&status=eq.${encodeURIComponent(status)}&order=sla_due_at.asc&limit=200`,
    { useServiceRole: true }
  );
  if (!r.ok) return c.json({ error: 'Could not load queue' }, 502);
  return c.json({ items: await r.json() }, 200, { 'Cache-Control': 'private, no-store' });
});

app.post('/api/admin/action', async (c) => {
  const auth = await requireUserId(c.env, c.req.header('Authorization'));
  if (!auth) return c.json({ error: 'Authentication required' }, 401);
  if (!(await requireAdmin(c.env, auth.token, auth.userId))) return c.json({ error: 'Admin only' }, 403);
  if (!(await allowRate(c.env, `u:${auth.userId}`, 'admin_action', 60, 600))) return rateDenied(c, 600);
  const parsed = z.object({
    item_id: z.string().uuid(),
    action: z.enum(['hide', 'remove', 'warn', 'suspend', 'ban', 'restore', 'dismiss']),
    note: z.string().max(1000).default(''),
  }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: 'Invalid action' }, 400);
  const r = await sbFetch(c.env, '/rest/v1/rpc/admin_moderate', {
    method: 'POST', useServiceRole: true,
    body: JSON.stringify({
      p_item_id: parsed.data.item_id,
      p_action: parsed.data.action,
      p_note: parsed.data.note,
    }),
  });
  if (!r.ok) { console.error('moderation action failed', r.status); return c.json({ error: 'Moderation action failed' }, 400); }
  return c.json({ ok: true });
});

app.get('/api/hubs', async (c) => {
  const r = await sbFetch(c.env, '/rest/v1/hubs?select=*&order=members_count.desc&limit=100');
  if (!r.ok) return c.json({ error: 'Could not load hubs' }, 502);
  return c.json({ items: await r.json() }, 200, { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' });
});

app.get('/api/events', async (c) => {
  const r = await sbFetch(c.env, '/rest/v1/events?select=*&order=created_at.desc&limit=100');
  if (!r.ok) return c.json({ error: 'Could not load events' }, 502);
  return c.json({ items: await r.json() }, 200, { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300' });
});

app.get('/api/search', async (c) => {
  const q = (c.req.query('q') ?? '').trim().slice(0, 100);
  const type = c.req.query('type') ?? 'all';
  const ipHash = await evidenceHash(c.req.header('CF-Connecting-IP') ?? 'local');
  if (!(await allowRate(c.env, `ip:${ipHash}`, 'search', 60, 600))) return rateDenied(c, 600);
  if (q.length < 2) return c.json({ people: [], projects: [], hubs: [], events: [] });
  const like = `*${q.replace(/[%*]/g, '')}*`;
  const tasks: Promise<[string, unknown[]]>[] = [];
  if (type === 'all' || type === 'people') {
    tasks.push(sbFetch(c.env, `/rest/v1/public_profiles?select=id,name,role,college,photo,skills&or=(name.ilike.${like},role.ilike.${like})&limit=20`)
      .then(async (r) => ['people', r.ok ? await r.json() : []] as [string, unknown[]]));
  }
  if (type === 'all' || type === 'projects') {
    tasks.push(sbFetch(c.env, `/rest/v1/public_listings?select=id,title,description,project_pid,topic,status,created_at&or=(title.ilike.${like},description.ilike.${like},project_pid.ilike.${like})&limit=20`)
      .then(async (r) => ['projects', r.ok ? await r.json() : []] as [string, unknown[]]));
  }
  if (type === 'all' || type === 'hubs') {
    tasks.push(sbFetch(c.env, `/rest/v1/hubs?select=id,name,tagline,domain,members_count&or=(name.ilike.${like},tagline.ilike.${like})&limit=10`)
      .then(async (r) => ['hubs', r.ok ? await r.json() : []] as [string, unknown[]]));
  }
  if (type === 'all' || type === 'events') {
    tasks.push(sbFetch(c.env, `/rest/v1/events?select=id,title,kind,date_label,domain&title=ilike.${like}&limit=10`)
      .then(async (r) => ['events', r.ok ? await r.json() : []] as [string, unknown[]]));
  }
  const results = Object.fromEntries(await Promise.all(tasks));
  return c.json({ people: [], projects: [], hubs: [], events: [], ...results });
});

// Any unmatched /api/* returns JSON 404 (never the SPA index.html).
app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

// Fallback to Cloudflare Static Assets (SPA dist/)
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

/** Scheduled cron jobs: keep-alive, outbox drain, TTL purge, daily counter reconciliation. */
async function runScheduled(env: Bindings): Promise<void> {
  const now = new Date();
  const minute = now.getUTCMinutes();
  const hour = now.getUTCHours();
  const post = (path: string, body: unknown) =>
    sbFetch(env, path, { method: 'POST', useServiceRole: true, body: JSON.stringify(body) }).catch(() => null);

  // Prevent Supabase 7-day / Atlas 30-day inactivity pause.
  await post('/rest/v1/rpc/keepalive_check', {});
  // Purge expired doc_store documents (DPDP data minimization).
  await post('/rest/v1/rpc/purge_expired_docs', {});
  // Drain transactional outbox in bounded batches.
  await post('/rest/v1/rpc/drain_outbox', { p_limit: 50 });
  // Once daily (02:00–02:05 UTC), repair any denormalized counter drift.
  if (hour === 2 && minute < 5) {
    await post('/rest/v1/rpc/reconcile_counters', {});
  }
}

export default {
  fetch(request: Request, env: Bindings, ctx: ExecutionContext) {
    return app.fetch(request, env, ctx);
  },
  scheduled(_controller: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(runScheduled(env));
  },
};
