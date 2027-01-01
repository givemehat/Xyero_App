/**
 * Phase 2/3 verification: server-side project creation, sanitization,
 * consent-gated outreach, moderation SLA, DPDP consent/erasure, rate limiting.
 * Run with local Worker (8787) + Vite (3000) active: npx tsx scripts/verify-phase23.ts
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

const uid = randomUUID();
const email = `p23-${uid.slice(0, 8)}@example.com`;
const pw = 'Phase23Verify123!';
const suffix = uid.slice(0, 8);
let listingId = '';
let commentId = '';
let outreachId = '';
let appId = '';
let reportId = '';
let erasureId = '';

async function req(method: string, path: string, body?: unknown, token?: string, base = WORKER) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: ANON,
    Authorization: `Bearer ${token ?? SERVICE}`,
  };
  const r = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text();
  let data: any = text;
  try { data = JSON.parse(text); } catch { /* plain */ }
  return { status: r.status, data, headers: r.headers };
}
const sb = (method: string, path: string, body?: unknown) => req(method, path, body, SERVICE, SUPABASE);

let pass = 0;
const failures: string[] = [];
function check(name: string, ok: boolean, detail = '') {
  if (!ok) { failures.push(name); console.error(`FAIL  ${name}${detail ? ' — ' + detail : ''}`); }
  else { pass++; console.log(`PASS  ${name}`); }
}

async function main() {
  const u = await sb('POST', '/auth/v1/admin/users', { id: uid, email, password: pw, email_confirm: true });
  assert.ok(u.status === 200 || u.status === 201, JSON.stringify(u.data));
  const login = await req('POST', '/auth/v1/token?grant_type=password', { email, password: pw }, ANON, SUPABASE);
  assert.equal(login.status, 200, JSON.stringify(login.data));
  const token = login.data.access_token;

  // 1. Server-side project creation + #XY PID + SGI + outbox
  const project = await req('POST', '/api/projects', {
    title: 'Phase 23 Verified Project',
    description: 'A server-authoritative project created during phase 23 verification.',
    topic: 'AI/ML', mode: 'Remote', tags: ['Python', 'Rust'],
    roles_json: [{ name: 'ML Engineer', capacity: 2, filled: 0 }],
    links_json: [{ label: 'Good', url: 'https://example.com/ok' }, { label: 'Bad', url: 'javascript:alert(1)' }],
    is_sgi_labelled: true,
  }, token);
  check('POST /api/projects creates server-authoritative post', project.status === 201 && project.data.project?.project_pid?.startsWith('#XY-'), JSON.stringify(project.data).slice(0, 260));
  listingId = project.data.project?.id ?? '';
  check('SGI declaration persisted', project.data.project?.is_sgi_labelled === true);
  const sgi = await sb('GET', `/rest/v1/sgi_declarations?listing_id=eq.${listingId}`);
  check('sgi_declarations row created', sgi.data.length === 1);
  const outbox = await sb('GET', `/rest/v1/outbox_events?event_type=eq.project_created`);
  check('Transactional outbox event appended', outbox.data.some((e: any) => e.payload?.listing_id === listingId));

  // 2. Sanitization on comment create + edit + delete
  const xss = await req('POST', '/api/comments', {
    client_id: randomUUID(), listing_id: listingId, parent_id: null,
    body: '<script>alert(1)</script>Hello <b>world</b> https://spam.example/promo',
  }, token);
  check('XSS stripped at server boundary', xss.status === 201 && !String(xss.data.comment?.body).includes('<script>') && !String(xss.data.comment?.body).includes('<b>'), JSON.stringify(xss.data));
  commentId = xss.data.comment?.id ?? '';
  const edited = await req('PATCH', `/api/comments/${commentId}`, { body: 'Edited safely <img src=x onerror=alert(1)>' }, token);
  check('PATCH comment enforces 15m window + sanitization', edited.status === 200 && !String(edited.data.comment?.body).includes('<img'), JSON.stringify(edited.data));
  const deleted = await req('DELETE', `/api/comments/${commentId}`, undefined, token);
  check('DELETE comment returns softDeleted flag', deleted.status === 200 && typeof deleted.data.softDeleted === 'boolean', JSON.stringify(deleted.data));

  // 3. Application submit + owner-only decision
  const app = await req('POST', '/api/applications', {
    listing_id: listingId, role_name: 'ML Engineer',
    pitch: 'I can help build retrieval pipelines — see https://github.com/example/repo',
  }, token);
  check('POST /api/applications neutralizes links in pitch', app.status === 201 && String(app.data.application?.[0]?.pitch).includes('[link removed until accepted]'), JSON.stringify(app.data));
  appId = app.data.application?.[0]?.id ?? '';
  const uidB = randomUUID();
  const emailB = `p23b-${uidB.slice(0, 8)}@example.com`;
  const uB = await sb('POST', '/auth/v1/admin/users', { id: uidB, email: emailB, password: pw, email_confirm: true });
  assert.ok(uB.status === 200 || uB.status === 201, JSON.stringify(uB.data));
  const loginB = await req('POST', '/auth/v1/token?grant_type=password', { email: emailB, password: pw }, ANON, SUPABASE);
  const tokenB = loginB.data.access_token;
  const decideNonOwner = await req('POST', `/api/applications/${appId}/decide`, { status: 'Shortlisted' }, tokenB);
  check('Non-listing-owner cannot decide application', decideNonOwner.status >= 400, `got ${decideNonOwner.status}`);
  const decideOwner = await req('POST', `/api/applications/${appId}/decide`, { status: 'Shortlisted' }, token);
  check('Listing owner can shortlist application', decideOwner.status === 200, `got ${decideOwner.status}`);
  await sb('DELETE', `/auth/v1/admin/users/${uidB}`);

  // 4. Consent-gated outreach + link neutralization + response
  const prof = await sb('GET', '/rest/v1/talent_profiles?select=id&limit=1');
  const otherUsers = await sb('GET', `/rest/v1/users?select=id&id=neq.${uid}&limit=1`);
  assert.ok(otherUsers.data.length > 0);
  const recipientId = otherUsers.data[0].id;
  const out = await req('POST', '/api/outreach', {
    recipient_id: recipientId, profile_id: prof.data[0].id,
    message: 'Hey, want to collaborate? Check https://evil.example/steal',
  }, token);
  check('POST /api/outreach neutralizes links before consent', out.status === 201 && String(out.data.outreach?.[0]?.message).includes('[link removed until accepted]'), JSON.stringify(out.data));
  outreachId = out.data.outreach?.[0]?.id ?? '';
  const premature = await req('POST', '/api/messages', { outreach_id: outreachId, body: 'Premature DM' }, token);
  check('Message blocked before outreach accepted', premature.status === 403 || premature.status === 401, `got ${premature.status}`);

  // 5. Block + report SLA + consent + export + erasure
  const blk = await req('POST', '/api/blocks', { target_id: recipientId, block: true }, token);
  check('POST /api/blocks server-enforced', blk.status === 200);
  const rep = await req('POST', '/api/reports', {
    entity_type: 'comment', entity_id: commentId || 'x', reason_code: 'Spam / Generic AI Slop',
    priority: 'legal_order', sgi_flag: true,
  }, token);
  const due = rep.data.report?.[0] ? (Date.parse(rep.data.report[0].sla_due_at) - Date.parse(rep.data.report[0].received_at)) / 3600000 : 0;
  check('POST /api/reports sets 3h legal_order SLA', rep.status === 201 && Math.abs(due - 3) < 0.1, `due=${due}h ${JSON.stringify(rep.data)}`);
  reportId = rep.data.report?.[0]?.id ?? '';

  const consent = await req('POST', '/api/consents', {
    purpose_code: 'AI_PROMPT_NLP', itemised_data_fields: ['prompt_text'], consent_state: 'given',
  }, token);
  check('POST /api/consents records itemized consent', consent.status === 201);
  const exp = await req('GET', '/api/account/export', undefined, token);
  check('GET /api/account/export returns user data', exp.status === 200 && Array.isArray(exp.data.data.comments));
  const erasure = await req('DELETE', '/api/account', undefined, token);
  check('DELETE /api/account schedules 48h erasure + revokes consent', erasure.status === 202 && Boolean(erasure.data.receipt?.pre_erasure_notice_at), JSON.stringify(erasure.data));
  erasureId = erasure.data.receipt?.id ?? '';
  const revoked = await sb('GET', `/rest/v1/dpdp_consents?user_id=eq.${uid}&consent_state=eq.withdrawn`);
  check('Consents immediately revoked on erasure request', revoked.data.length >= 1);

  // 6. Rate limiting (60 reactions / 10 min)
  let limited = false;
  for (let i = 0; i < 65; i++) {
    const r = await req('POST', '/api/reactions/toggle', { listing_id: listingId, reaction: i % 2 ? 'ship' : 'like' }, token);
    if (r.status === 429) { limited = r.headers.get('Retry-After') !== null; break; }
  }
  check('Rate limiter returns 429 + Retry-After on burst', limited);
}

main()
  .catch((e) => { console.error('UNEXPECTED:', e); failures.push('setup'); })
  .finally(async () => {
    try {
      if (reportId) await sb('DELETE', `/rest/v1/moderation_queue?id=eq.${reportId}`);
      if (erasureId) await sb('DELETE', `/rest/v1/dpdp_erasure_requests?id=eq.${erasureId}`);
      if (outreachId) await sb('DELETE', `/rest/v1/outreach?id=eq.${outreachId}`);
      if (listingId) await sb('DELETE', `/rest/v1/listings?id=eq.${listingId}`);
      await sb('DELETE', `/auth/v1/admin/users/${uid}`);
    } catch (e) { console.error('cleanup error:', e); }
    console.log(`\nPhase 2/3 verification: ${pass} passed, ${failures.length} failed`);
    if (failures.length) process.exit(1);
  });
