/**
 * Direct Brevo delivery smoke test to masterffking543@gmail.com.
 * Reads BREVO_API_KEY and BREVO_SENDER from .dev.vars (gitignored) or env.
 * Run: npx tsx scripts/test-brevo.ts
 */
import { readFileSync } from 'node:fs';

const devVars = Object.fromEntries(
  readFileSync('.dev.vars', 'utf8')
    .split('\n')
    .filter((l) => l.trim() && !l.trim().startsWith('#') && l.includes('='))
    .map((l) => {
      const [k, ...v] = l.split('=');
      return [k.trim(), v.join('=').trim()];
    })
);
const key = process.env.BREVO_API_KEY ?? devVars.BREVO_API_KEY;
const sender = process.env.BREVO_SENDER ?? devVars.BREVO_SENDER ?? 'masterffking543@gmail.com';
const recipients = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['masterffking543@gmail.com', 'rajinishsingh@gmail.com'];

if (!key) throw new Error('Missing BREVO_API_KEY in .dev.vars or environment');

let failed = false;
for (const to of recipients) {
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'XYERO', email: sender },
      to: [{ email: to }],
      subject: 'XYERO — Brevo SMTP verification',
      textContent: 'Your Brevo transactional email integration for XYERO is working.',
      htmlContent: '<p>Your Brevo transactional email integration for XYERO is working.</p>',
    }),
  });
  const body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  console.log(to, '->', r.status, JSON.stringify(body));
  if (!r.ok) failed = true;
}
if (failed) process.exit(1);
