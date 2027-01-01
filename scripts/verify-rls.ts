/**
 * Adversarial RLS & authorization verification against a live Supabase project.
 * Creates temporary users/records, attempts cross-user attacks, asserts denials,
 * and removes all test data in `finally`.
 *
 * Run: npx tsx scripts/verify-rls.ts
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

const BASE = env.VITE_SUPABASE_URL;
const SERVICE = env.SUPABASE_SERVICE_ROLE_KEY;
const ANON = env.VITE_SUPABASE_ANON_KEY;
if (!BASE || !SERVICE || !ANON) throw new Error('Missing VITE_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / VITE_SUPABASE_ANON_KEY in .env');

interface Res { status: number; body: string; data: any }
async function call(method: string, path: string, body?: unknown, token?: string): Promise<Res> {
  const key = token ? ANON : SERVICE;
  const auth = token ? `Bearer ${token}` : `Bearer ${SERVICE}`;
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers: { apikey: key, Authorization: auth, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let data: any = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: r.status, body: text, data };
}

let passed = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (!ok) {
    console.error(`FAIL  ${name}${detail ? ' — ' + detail : ''}`);
    failures.push(name);
  } else {
    passed++;
    console.log(`PASS  ${name}`);
  }
}
const failures: string[] = [];

const suffix = randomUUID().slice(0, 8);
const listingId = `verify-lst-${suffix}`;
const userA = randomUUID();
const userB = randomUUID();
const emailA = `verify-a-${suffix}@example.com`;
const emailB = `verify-b-${suffix}@example.com`;
const pw = 'VerifyPass123!';
const docAId = randomUUID();
const clientIdA = randomUUID();
let commentAId = '';
let outreachId = '';
let tokenA = '';
let tokenB = '';

async function main() {
  // Setup: two auth users + temp listing
  for (const [id, email] of [[userA, emailA], [userB, emailB]]) {
    const r = await call('POST', '/auth/v1/admin/users', { id, email, password: pw, email_confirm: true });
    assert.ok(r.status === 200 || r.status === 201, `create user failed: ${r.body}`);
  }
  const loginA = await call('POST', '/auth/v1/token?grant_type=password', { email: emailA, password: pw });
  const loginB = await call('POST', '/auth/v1/token?grant_type=password', { email: emailB, password: pw });
  assert.equal(loginA.status, 200);
  assert.equal(loginB.status, 200);
  tokenA = loginA.data.access_token;
  tokenB = loginB.data.access_token;

  const prof = await call('GET', '/rest/v1/talent_profiles?select=id&limit=1');
  assert.ok(Array.isArray(prof.data) && prof.data.length > 0, 'no talent_profiles available for outreach FK');

  const listing = await call('POST', '/rest/v1/listings', {
    id: listingId, owner_id: userA, owner_name: 'Verify A', owner_email: 'verifyowner@gmail.com',
    owner_college: 'Test', type: 'hackathon', title: 'Verify Adversarial Listing',
    event: 'Verify Sprint', description: 'Adversarial test listing for RLS verification suite.',
    status: 'open', slots: 1, total_slots: 1,
    expires_at: new Date(Date.now() + 86400000).toISOString(),
    roles_json: [{ name: 'Dev', capacity: 1, filled: 0 }],
  });
  assert.equal(listing.status, 201, listing.body);

  const doc = await call('POST', '/rest/v1/doc_store', {
    id: docAId, owner_id: userA, kind: 'activity', payload: { secret: 'A-only' },
  }, tokenA);
  assert.equal(doc.status, 201, doc.body);

  const comment = await call('POST', '/rest/v1/comments', {
    client_id: clientIdA, listing_id: listingId, author_id: userA, body: 'Initial comment',
  }, tokenA);
  assert.equal(comment.status, 201, comment.body);
  commentAId = comment.data[0].id;

  // --- Anon boundary ---
  for (const t of ['users', 'listings', 'talent_profiles', 'outreach', 'doc_store']) {
    const r = await call('GET', `/rest/v1/${t}?select=*&limit=1`, undefined, ANON);
    check(`anon cannot SELECT public.${t}`, r.status === 401 || r.status === 403, `got ${r.status}`);
  }
  const anonDocPost = await call('POST', '/rest/v1/doc_store', { owner_id: userA, kind: 'activity', payload: {} }, ANON);
  check('anon cannot INSERT doc_store', anonDocPost.status === 401 || anonDocPost.status === 403, `got ${anonDocPost.status}`);
  const anonCommentPost = await call('POST', '/rest/v1/comments', { client_id: randomUUID(), listing_id: listingId, author_id: userA, body: 'x' }, ANON);
  check('anon cannot INSERT comments', anonCommentPost.status === 401 || anonCommentPost.status === 403, `got ${anonCommentPost.status}`);
  const anonRpc = await call('POST', '/rest/v1/rpc/toggle_post_reaction', { p_listing_id: listingId, p_reaction: 'like' }, ANON);
  check('anon cannot call toggle_post_reaction RPC', anonRpc.status === 401 || anonRpc.status === 403, `got ${anonRpc.status}`);
  const anonPurge = await call('POST', '/rest/v1/rpc/purge_expired_docs', {}, ANON);
  check('anon cannot call purge_expired_docs RPC', anonPurge.status === 401 || anonPurge.status === 403, `got ${anonPurge.status}`);
  const anonSafe = await call('GET', '/rest/v1/public_listings?select=id,description,roles_json&limit=1', undefined, ANON);
  check('anon can read safe public_listings view', anonSafe.status === 200, `got ${anonSafe.status}`);

  // --- Cross-user doc_store ---
  const bReadDoc = await call('GET', `/rest/v1/doc_store?select=id&id=eq.${docAId}`, undefined, tokenB);
  check('User B cannot read User A doc_store rows', bReadDoc.status === 200 && bReadDoc.data.length === 0, JSON.stringify(bReadDoc.data));
  const bInsertAsA = await call('POST', '/rest/v1/doc_store', { owner_id: userA, kind: 'activity', payload: { x: 1 } }, tokenB);
  check('User B cannot insert doc_store as User A', bInsertAsA.status === 401 || bInsertAsA.status === 403, `got ${bInsertAsA.status}`);

  // --- Comment moderation & immutability ---
  const bEditComment = await call('PATCH', `/rest/v1/comments?id=eq.${commentAId}`, { body: 'hacked' }, tokenB);
  check('User B cannot edit User A comment body', bEditComment.status === 200 && bEditComment.data.length === 0, JSON.stringify(bEditComment.data));
  const bModerate = await call('POST', '/rest/v1/rpc/moderate_comment', { p_comment_id: commentAId, p_hide: true }, tokenB);
  check('User B cannot call moderate_comment on A comment', bModerate.status >= 400, `got ${bModerate.status}`);
  const aPinOwn = await call('PATCH', `/rest/v1/comments?id=eq.${commentAId}`, { pinned: true }, tokenA);
  check('Author cannot self-pin via UPDATE (guard trigger)', aPinOwn.status >= 400, `got ${aPinOwn.status}`);
  const aMoveOwn = await call('PATCH', `/rest/v1/comments?id=eq.${commentAId}`, { listing_id: listingId + 'x' }, tokenA);
  check('Author cannot change comment listing_id (guard trigger)', aMoveOwn.status >= 400, `got ${aMoveOwn.status}`);
  const aEditOwn = await call('PATCH', `/rest/v1/comments?id=eq.${commentAId}`, { body: 'Edited comment' }, tokenA);
  check('Author can edit own comment body within guard', aEditOwn.status === 200 && aEditOwn.data.length === 1, `got ${aEditOwn.status}`);

  // --- Reactions / saves / follows identity ---
  const bReactAsA = await call('POST', '/rest/v1/post_reactions', { listing_id: listingId, user_id: userA, reaction: 'like' }, tokenB);
  check('User B cannot insert reaction as User A', bReactAsA.status === 401 || bReactAsA.status === 403, `got ${bReactAsA.status}`);
  const bReactOwn = await call('POST', '/rest/v1/post_reactions', { listing_id: listingId, user_id: userB, reaction: 'like' }, tokenB);
  check('User B can insert own reaction', bReactOwn.status === 201, `got ${bReactOwn.status}`);
  const aPurge = await call('POST', '/rest/v1/rpc/purge_expired_docs', {}, tokenA);
  check('Authenticated user cannot call service-role purge_expired_docs', aPurge.status === 401 || aPurge.status === 403, `got ${aPurge.status}`);

  // --- Consent-gated messages ---
  const outreach = await call('POST', '/rest/v1/outreach', {
    id: `verify-out-${suffix}`, sender_id: userB, sender_email: 'verifyb@gmail.com', sender_name: 'Verify B',
    recipient_id: userA, recipient_email: 'verifya@gmail.com', profile_id: prof.data[0].id,
    message: 'Adversarial verification outreach message.', status: 'pending',
  });
  assert.equal(outreach.status, 201, outreach.body);
  outreachId = outreach.data[0].id;
  const msgPending = await call('POST', '/rest/v1/messages', { outreach_id: outreachId, sender_id: userB, body: 'Premature DM' }, tokenB);
  check('Cannot send message before outreach accepted', msgPending.status === 401 || msgPending.status === 403, `got ${msgPending.status}`);
  const acceptOut = await call('PATCH', `/rest/v1/outreach?id=eq.${outreachId}`, { status: 'accepted' });
  assert.equal(acceptOut.status, 200);
  const msgAccepted = await call('POST', '/rest/v1/messages', {
    client_id: randomUUID(), outreach_id: outreachId, sender_id: userB, body: 'Consented message',
  }, tokenB);
  check('Can send message after outreach accepted', msgAccepted.status === 201, `got ${msgAccepted.status}: ${msgAccepted.body}`);
  const bReadApp = await call('POST', '/rest/v1/rpc/accept_application', { p_app_id: 'nonexistent', p_role_name: 'Dev' }, tokenB);
  check('accept_application RPC not callable with invalid app', bReadApp.status >= 400, `got ${bReadApp.status}`);
}

main()
  .catch((err) => { console.error('SETUP/UNEXPECTED ERROR:', err); failures.push('setup'); })
  .finally(async () => {
    // Cleanup all temporary data (best-effort; auth delete cascades public.users via our trigger)
    try {
      if (outreachId) await call('DELETE', `/rest/v1/outreach?id=eq.${outreachId}`);
      await call('DELETE', `/rest/v1/listings?id=eq.${listingId}`);
      await call('DELETE', `/auth/v1/admin/users/${userA}`);
      await call('DELETE', `/auth/v1/admin/users/${userB}`);
    } catch (e) { console.error('cleanup error:', e); }
    console.log(`\nRLS verification: ${passed} passed, ${failures.length} failed`);
    if (failures.length) process.exit(1);
  });
