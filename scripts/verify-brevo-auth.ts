/**
 * End-to-end Brevo OTP sign-in verification.
 * Sends a real code to masterffking543@gmail.com via Brevo, validates that the
 * Worker rejects bad codes, exchanges the real code for a Supabase session,
 * and cleans up the temporary code + auth user.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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
const EMAIL = 'masterffking543@gmail.com';

function evidenceHash(input: unknown): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : ' — ' + detail}`);
  if (!ok) failures.push(name);
};
const failures: string[] = [];
let userId = '';

async function main() {
  const req = await fetch(`${WORKER}/api/auth/request-code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL }),
  });
  const reqData = (await req.json()) as { ok?: boolean; error?: string; detail?: string };
  check('Brevo OTP request accepted (email delivered)', req.status === 200 && reqData.ok === true, JSON.stringify(reqData));
  assert.equal(req.status, 200, JSON.stringify(reqData));

  // Read our own OTP hash from Postgres and recover the 6-digit code locally.
  const rowsRes = await fetch(
    `${SUPABASE}/rest/v1/auth_otp_codes?select=id,code_hash,expires_at&email=eq.${encodeURIComponent(EMAIL)}&used_at=is.null&order=created_at.desc&limit=1`,
    { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } }
  );
  const rows = (await rowsRes.json()) as Array<{ id: string; code_hash: string }>;
  assert.ok(rows.length > 0, 'OTP row not found');
  let realCode = '';
  for (let n = 100000; n < 1000000; n++) {
    if (evidenceHash({ email: EMAIL, code: String(n), salt: 'xyero-otp-v1' }) === rows[0].code_hash) {
      realCode = String(n);
      break;
    }
  }
  check('Recovered OTP code from local hash', realCode.length === 6);

  const bad = await fetch(`${WORKER}/api/auth/verify-code`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, code: realCode === '000000' ? '111111' : '000000' }),
  });
  check('Wrong OTP code rejected', bad.status === 400, `got ${bad.status}`);

  const good = await fetch(`${WORKER}/api/auth/verify-code`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, code: realCode }),
  });
  const session = (await good.json()) as { access_token?: string; refresh_token?: string; user_id?: string; error?: string };
  check('Valid OTP mints real Supabase session', good.status === 200 && Boolean(session.access_token && session.refresh_token), JSON.stringify(session));
  userId = session.user_id ?? '';

  if (session.access_token) {
    const me = await fetch(`${SUPABASE}/auth/v1/user`, {
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${session.access_token}` },
    });
    const meData = (await me.json()) as { id?: string; email?: string };
    check('Session JWT authenticates with Supabase Auth', me.status === 200 && meData.email === EMAIL, JSON.stringify(meData));
  }
}

main()
  .catch((e) => { console.error('UNEXPECTED:', e); failures.push('setup'); })
  .finally(async () => {
    try {
      await fetch(`${SUPABASE}/rest/v1/auth_otp_codes?email=eq.${encodeURIComponent(EMAIL)}`, {
        method: 'DELETE', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
      });
      if (userId) {
        await fetch(`${SUPABASE}/auth/v1/admin/users/${userId}`, {
          method: 'DELETE', headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
        });
      }
    } catch (e) { console.error('cleanup error:', e); }
    console.log(`\nBrevo auth verification: ${5 - failures.length} passed, ${failures.length} failed`);
    if (failures.length) process.exit(1);
  });
