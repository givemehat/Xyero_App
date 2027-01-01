/**
 * Local end-to-end verification: Vite (3000) -> Worker (8787) -> Supabase.
 * Exercises JWKS JWT verification, CORS allowlist, DocStore and atomic RPC routes.
 * Creates temporary data and cleans up in `finally`.
 *
 * Run with `wrangler dev --port 8787` and `npm run dev` active:
 *   npx tsx scripts/verify-local.ts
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
const WORKER = process.env.WORKER_URL ?? 'http://127.0.0.1:8787';
const VITE = process.env.VITE_URL ?? 'http://127.0.0.1:3000';

const uid = randomUUID();
const email = `local-verify-${uid.slice(0, 8)}@example.com`;
const pw = 'LocalVerifyPass123!';
const listingId = `verify-local-lst-${uid.slice(0, 8)}`;
const clientId = randomUUID();
let docId = '';
let commentId = '';

function j(win: number, sub: string, iss: string, aud = 'authenticated', role = 'authenticated') {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${b64({ alg: 'RS256', kid: 'fake', typ: 'JWT' })}.${b64({ sub, iss, aud, role, exp: Math.floor(Date.now()/1000)+win, iat: Math.floor(Date.now()/1000) })}.fakesignature`;
}

async function req(base: string, method: string, path: string, body?: unknown, token?: string, origin?: string): Promise<{ status: number; data: any; headers: Headers }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: env.VITE_SUPABASE_ANON_KEY,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (origin) headers.Origin = origin;
  const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* plain text */ }
  return { status: r.status, data, headers: r.headers };
}

async function sb(method: string, path: string, body?: unknown) {
  return req(SUPABASE, method, path, body, SERVICE);
}

let pass = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = '') {
  if (!ok) { failures.push(name); console.error(`FAIL  ${name}${detail ? ' — ' + detail : ''}`); }
  else { pass++; console.log(`PASS  ${name}`); }
}

async function main() {
  // 1. Health via Worker and Vite proxy
  const h1 = await req(WORKER, 'GET', '/api/health');
  check('Worker /api/health ok', h1.status === 200 && h1.data.status === 'ok', JSON.stringify(h1.data));
  check('X-Request-Id security header present', Boolean(h1.headers.get('X-Request-Id')));
  const h2 = await req(VITE, 'GET', '/api/health');
  check('Vite /api proxy -> Worker ok', h2.status === 200 && h2.data.db_reachable === true, JSON.stringify(h2.data));

  // 2. CORS allowlist
  const corsOk = await req(WORKER, 'GET', '/api/health', undefined, undefined, 'http://localhost:3000');
  check('CORS allows localhost:3000', corsOk.headers.get('Access-Control-Allow-Origin') === 'http://localhost:3000');
  const corsBad = await req(WORKER, 'GET', '/api/health', undefined, undefined, 'https://evil.example');
  check('CORS denies evil origin', corsBad.headers.get('Access-Control-Allow-Origin') === null);

  // 3. Create temp user & list
  const u = await sb('POST', '/auth/v1/admin/users', { id: uid, email, password: pw, email_confirm: true });
  assert.ok(u.status === 200 || u.status === 201, u.data);
  const login = await req(SUPABASE, 'POST', '/auth/v1/token?grant_type=password', { email, password: pw });
  assert.equal(login.status, 200, JSON.stringify(login.data));
  const token = login.data.access_token;
  const shadow = await sb('GET', `/rest/v1/users?select=id&id=eq.${uid}`);
  check('Auth trigger created public.users shadow row', shadow.data.length === 1);

  const lst = await sb('POST', '/rest/v1/listings', {
    id: listingId, owner_id: uid, owner_name: 'Local Verify', owner_email: 'verifyowner@gmail.com',
    type: 'hackathon', title: 'Local Verification Listing', event: 'Verify Sprint',
    description: 'Local verification listing for worker end-to-end checks.', status: 'open',
    slots: 1, total_slots: 1, expires_at: new Date(Date.now() + 86400000).toISOString(),
    roles_json: [{ name: 'Dev', capacity: 1, filled: 0 }],
  });
  assert.equal(lst.status, 201, JSON.stringify(lst.data));

  // 4. JWT/JWKS verification
  const badSig = j(300, uid, `${SUPABASE}/auth/v1`);
  const rBadSig = await req(WORKER, 'POST', '/api/docs/activity', { kind: 'activity', payload: { a: 1 } }, badSig);
  check('Reject forged JWT signature', rBadSig.status === 401, `got ${rBadSig.status}`);
  const badIss = j(300, uid, 'https://evil.example/auth/v1');
  const rBadIss = await req(WORKER, 'POST', '/api/docs/activity', { kind: 'activity', payload: { a: 1 } }, badIss);
  check('Reject wrong JWT issuer', rBadIss.status === 401, `got ${rBadIss.status}`);
  const rNoAuth = await req(WORKER, 'POST', '/api/docs/activity', { kind: 'activity', payload: { a: 1 } });
  check('Reject missing JWT', rNoAuth.status === 401, `got ${rNoAuth.status}`);

  // 5. Authenticated Worker routes
  const dPost = await req(WORKER, 'POST', '/api/docs/activity', { kind: 'activity', payload: { verb: 'local_verify', ok: true } }, token, 'http://localhost:3000');
  check('POST /api/docs/activity with valid JWT', dPost.status === 201 && dPost.data.doc?.id, JSON.stringify(dPost.data));
  docId = dPost.data.doc?.id ?? '';
  const dList = await req(WORKER, 'GET', '/api/docs/activity', undefined, token);
  check('GET /api/docs/activity returns own doc', dList.status === 200 && dList.data.items.some((d: any) => d.id === docId));
  const dDel = await req(WORKER, 'DELETE', `/api/docs/activity/${docId}`, undefined, token);
  check('DELETE /api/docs/activity removes own doc', dDel.status === 200 && dDel.data.deleted === true);

  const like1 = await req(WORKER, 'POST', '/api/reactions/toggle', { listing_id: listingId, reaction: 'like' }, token);
  const like2 = await req(WORKER, 'POST', '/api/reactions/toggle', { listing_id: listingId, reaction: 'like' }, token);
  check('Atomic reaction toggle ON/OFF', like1.status === 200 && like1.data.active === true && like2.status === 200 && like2.data.active === false, `${like1.data} / ${like2.data}`);

  const save1 = await req(WORKER, 'POST', '/api/saves/toggle', { target_type: 'listing', target_id: listingId }, token);
  const save2 = await req(WORKER, 'POST', '/api/saves/toggle', { target_type: 'listing', target_id: listingId }, token);
  check('Atomic save toggle ON/OFF', save1.data.active === true && save2.data.active === false);

  const comment = await req(WORKER, 'POST', '/api/comments', {
    client_id: clientId, listing_id: listingId, parent_id: null, body: 'Local verification comment',
  }, token);
  check('POST /api/comments idempotent insert', comment.status === 201 && Boolean(comment.data.comment?.id), JSON.stringify(comment.data));
  commentId = comment.data.comment?.id ?? '';
  const commentDup = await req(WORKER, 'POST', '/api/comments', {
    client_id: clientId, listing_id: listingId, parent_id: null, body: 'Local verification comment',
  }, token);
  check('Duplicate client_id does not create second comment', commentDup.status === 201 && commentDup.data.comment?.id === commentId, `${commentDup.status} ${JSON.stringify(commentDup.data)}`);

  const feed = await req(WORKER, 'GET', '/api/feed?limit=3');
  check('GET /api/feed returns items with public cache headers', feed.status === 200 && Array.isArray(feed.data.items) && Boolean(feed.headers.get('Cache-Control')?.includes('s-maxage')));
}

main()
  .catch((e) => { console.error('UNEXPECTED:', e); failures.push('setup'); })
  .finally(async () => {
    try {
      if (commentId) await sb('DELETE', `/rest/v1/comments?id=eq.${commentId}`);
      await sb('DELETE', `/rest/v1/listings?id=eq.${listingId}`);
      await sb('DELETE', `/auth/v1/admin/users/${uid}`);
    } catch (e) { console.error('cleanup error:', e); }
    console.log(`\nLocal verification: ${pass} passed, ${failures.length} failed`);
    if (failures.length) process.exit(1);
  });
