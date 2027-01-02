/**
 * Production-readiness security verification (local Worker 8787 + live Supabase).
 * Covers CSRF Origin check, global write rate limit, admin RBAC, report IDOR guard,
 * XSS sanitization, and media/YouTube server persistence. Cleans up all test data.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(
  readFileSync('.env', 'utf8')
    .split('\n')
    .filter((l) => l.trim() && !l.trim().startsWith('#') && l.includes('='))
    .map((l) => {
      const [k, ...v] = l.split('=');
      return [k.trim(), v.join('=').trim().replace(/^["']|["']$/g, '')];
    })
);
const SUPABASE = env.VITE_SUPABASE_URL;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
const ANON = env.VITE_SUPABASE_ANON_KEY;
const WORKER = process.env.WORKER_URL ?? 'http://127.0.0.1:8787';

let total = 0;
const failures: string[] = [];
const check = (name: string, ok: boolean, detail = '') => {
  total++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' — ' + detail}`);
  if (!ok) failures.push(name);
};
const uid = randomUUID();
const email = `prodsec-${uid.slice(0, 8)}@example.com`;
const adminUid = randomUUID();
const adminEmail = `prodadm-${uid.slice(0, 8)}@example.com`;
const pw = 'ProdSecurePass123!';
const ip = () => `198.51.100.${Math.floor(Math.random() * 200) + 1}`;
let listingId = '';
let commentId = '';
let reportId = '';

async function req(method: string, path: string, body?: unknown, opts?: {
  token?: string; origin?: string; ip?: string;
}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts?.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts?.origin) headers.Origin = opts.origin;
  if (opts?.ip) headers['CF-Connecting-IP'] = opts.ip;
  const r = await fetch(WORKER + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* plain */ }
  return { status: r.status, data, headers: r.headers };
}
const sb = (method: string, path: string, body?: unknown) => req(method, path, body, { ip: ip() }, ).catch(() => null);

async function sbDirect(method: string, path: string, body?: unknown) {
  const r = await fetch(SUPABASE + path, {
    method,
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* plain */ }
  return { status: r.status, data };
}

async function main() {
  // 1. CSRF Origin / Referer checks
  const badOrigin = await req('POST', '/api/auth/request-code', { email }, { origin: 'https://evil.example' });
  check('CSRF: disallowed Origin rejected (403)', badOrigin.status === 403, `got ${badOrigin.status}`);
  const goodOrigin = await req('POST', '/api/auth/request-code', { email: `csrf-${uid.slice(0,8)}@example.com` },
    { origin: 'http://localhost:3000', ip: '198.51.100.10' });
  // Allowed origin passes Origin check (200 or rate-limited 429, never 403)
  check('CSRF: allowed Origin passes security check', goodOrigin.status !== 403, `got ${goodOrigin.status}`);
  check('Security headers present (X-Frame-Options DENY)', goodOrigin.headers.get('X-Frame-Options') === 'DENY');

  // 2. Global write rate limit per IP (400 writes/10 min; use isolated spoofed IP)
  const rateIp = '198.51.100.77';
  let rateLimited = false;
  for (let i = 0; i < 405; i++) {
    const r = await req('POST', '/api/docs/activity', { kind: 'activity', payload: {} }, { ip: rateIp });
    if (r.status === 429) { rateLimited = true; break; }
  }
  check('Global write rate limiter returns 429 after threshold', rateLimited);

  // 3. Create member + admin test users
  for (const [id, em] of [[uid, email], [adminUid, adminEmail]]) {
    const r = await sbDirect('POST', '/auth/v1/admin/users', { id, email: em, password: pw, email_confirm: true });
    assert.ok(r.status === 200 || r.status === 201, JSON.stringify(r.data));
  }
  const login = async (em: string) => {
    const r = await fetch(`${SUPABASE}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: ANON, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: em, password: pw }),
    });
    return ((await r.json()) as { access_token: string }).access_token;
  };
  const memberToken = await login(email);
  const adminToken = await login(adminEmail);

  // Make adminUid a real backend admin
  const insAdmin = await sbDirect('POST', '/rest/v1/admins', { user_id: adminUid, email: adminEmail, role: 'admin' });
  assert.ok(insAdmin.status === 201, JSON.stringify(insAdmin.data));

  const meMember = await req('GET', '/api/admin/me', undefined, { token: memberToken });
  check('Admin RBAC: member is_admin=false', meMember.status === 200 && meMember.data.is_admin === false);
  const qMember = await req('GET', '/api/admin/queue', undefined, { token: memberToken });
  check('Admin RBAC: member denied /api/admin/queue (403)', qMember.status === 403, `got ${qMember.status}`);
  const meAdmin = await req('GET', '/api/admin/me', undefined, { token: adminToken });
  check('Admin RBAC: admin is_admin=true', meAdmin.status === 200 && meAdmin.data.is_admin === true);
  const qAdmin = await req('GET', '/api/admin/queue', undefined, { token: adminToken });
  check('Admin RBAC: admin can read queue', qAdmin.status === 200, `got ${qAdmin.status}`);

  // 4. XSS sanitization on comments
  const xss = await req('POST', '/api/comments', {
    client_id: randomUUID(), listing_id: 'lst-chetan-warehouse', parent_id: null,
    body: '<img src=x onerror=alert(1)>Safe comment text',
  }, { token: memberToken });
  check('XSS: server strips HTML from comments', xss.status === 201 && !String(xss.data.comment?.body).includes('<img'), JSON.stringify(xss.data));
  commentId = xss.data.comment?.id ?? '';

  // 5. IDOR guard: report target_user_id must be derived from entity, not client
  const report = await req('POST', '/api/reports', {
    entity_type: 'comment', entity_id: commentId,
    target_user_id: adminUid, // malicious attempt to frame admin
    reason_code: 'Spam / Generic AI Slop', priority: 'standard',
  }, { token: memberToken });
  check('Report accepted', report.status === 201, JSON.stringify(report.data));
  reportId = report.data.report?.[0]?.id ?? '';
  const qRow = await sbDirect('GET', `/rest/v1/moderation_queue?select=target_user_id&id=eq.${reportId}`);
  check('IDOR: report target_user_id derived server-side (not client)',
    qRow.data?.[0]?.target_user_id === uid, `got ${JSON.stringify(qRow.data)}`);
  const banAdmin = await req('POST', '/api/admin/action', {
    item_id: reportId, action: 'ban', note: 'attempt to frame admin',
  }, { token: adminToken });
  check('Admin safety: cannot ban an admin via forged report', banAdmin.status === 400, `got ${banAdmin.status}`);

  // 6. Server post creation with server PID + images + YouTube
  const tinyPng = 'data:image/webp;base64,' + Buffer.from('RIFF0000WEBP').toString('base64');
  const proj = await req('POST', '/api/projects', {
    title: 'Production Verified Build',
    description: 'Server-authoritative project with verified media and explainable matching.',
    topic: 'AI/ML', mode: 'Remote', tags: ['Python'], roles_json: [],
    images_json: ['https://example.com/cover.webp', tinyPng],
    youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    is_sgi_labelled: false,
  }, { token: memberToken });
  check('Server post gets permanent #XY- PID', proj.status === 201 && /^#XY-\d{6}$/.test(String(proj.data.project?.project_pid)), JSON.stringify(proj.data).slice(0, 200));
  check('Server post persists images + youtube_url',
    Array.isArray(proj.data.project?.images_json) && proj.data.project.images_json.length === 2 &&
    proj.data.project?.youtube_url?.includes('youtube.com'));
  listingId = proj.data.project?.id ?? '';
}

main()
  .catch((e) => { console.error('UNEXPECTED:', e); failures.push('setup'); })
  .finally(async () => {
    try {
      if (reportId) await sbDirect('DELETE', `/rest/v1/moderation_queue?id=eq.${reportId}`);
      if (listingId) await sbDirect('DELETE', `/rest/v1/listings?id=eq.${listingId}`);
      await sbDirect('DELETE', '/rest/v1/admins?user_id=eq.' + adminUid);
      for (const id of [uid, adminUid]) await sbDirect('DELETE', `/auth/v1/admin/users/${id}`);
    } catch (e) { console.error('cleanup error:', e); }
    console.log(`\nProduction security verification: ${total - failures.length} passed, ${failures.length} failed`);
    if (failures.length) process.exit(1);
  });
