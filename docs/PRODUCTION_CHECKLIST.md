# XYERO — Production Readiness Checklist

**Date:** 2027-01-02 · **Branch:** `integrate/ui-upgrade` · **Verified in local + live Supabase**

## Status: backend & security hardened; remaining items below are product/ops polish, not blockers for a controlled pilot

### ✅ Done & verified (96 automated assertions, 0 failures)

| Area | Evidence |
|---|---|
| **Server-authoritative identity** | `#XY-` PIDs issued by Postgres RPC `create_project_with_outbox` (never client-random); Brevo OTP → real Supabase Auth session |
| **RLS & data isolation** | 23/23 adversarial RLS checks; safe PII-free views; raw email tables revoked from anon/authenticated |
| **Auth & authorization** | Local JWKS ES256/RS256 JWT verify (cached, fail-closed); real admin RBAC via `admins` table (`/api/admin/me`), client-only test-admin disabled when Supabase is configured |
| **CSRF / clickjacking** | Allowlisted Origin + Referer verification on all writes; `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`; Bearer JWT (no cookie auth) |
| **Rate limiting** | Global per-IP write limiter (400/10 min) + per-user route limits (reactions 60/10m, comments 10/10m, outreach 10/day, posts 3/day, admin actions 60/10m, profile 20/10m, search 60/10m) with `429 + Retry-After` |
| **IDOR / abuse** | Report `target_user_id` derived server-side from entity owner/author; admins cannot ban admins or themselves; every resource route ownership-checked |
| **XSS** | Zero `dangerouslySetInnerHTML`; React auto-escaping; server HTML stripping + pre-consent link neutralization; `safeUrl`/`safeHref` allowlist on links |
| **Error hygiene** | No internal SQL/vendor error details returned to clients; structured server logs with `X-Request-Id` |
| **Media / content binding** | Project images (validated https or ≤270KB data:image) + YouTube URL persisted server-side and rehydrated |
| **Freshness & ops** | Workers Cache API for public GETs; cron `*/5 * * * *` keep-alive + outbox drain + TTL purge + daily counter reconciliation (drift `0`); RLS comment hydration; notifications/admin queue hydration |
| **Compliance** | IT Rules 2026 SLA queue (3h/2h/36h/7d), DPDP consents + 48h erasure + export, SGI declarations enforced in DB, Brevo emails from verified `mail@xyero.space` |
| **PWA / client** | Hash router, 12 new screens, service worker precache 93 entries, 23 unit tests pass, production build clean, browser render verified |

### ⚠️ What is left before public launch (prioritized)

| # | Item | Why / impact | Priority |
|---|---|---|---|
| 1 | **Point `xyero.space` to our Worker `xyero-app`** — DNS currently serves older `xyro-app` (`1.3.0`) from another Cloudflare account; `wrangler.toml` now declares `xyero.space` + `www` custom domain routes | Add the `xyero.space` zone to account `Rajnisihsingh@gmail.com` (or CNAME to `xyero-app.rajnisihsingh.workers.dev` and remove old route in the owning account), then `npm run deploy`. Live Worker: `https://xyero-app.rajnisihsingh.workers.dev` (`status: ok`) | P0 |
| 2 | **Authorize current egress IP in Brevo or disable Brevo IP restriction** — dynamic IP `223.191.100.132` was blocked; Cloudflare Workers egress is also dynamic | Brevo API OTP returns 502 until allowlisted; failed sends release credit | P0 |
| 3 | **Rotate shared keys** (`sbp_` Supabase PAT, `xkeysib-` Brevo API, `xsmtpsib-` SMTP) and update `.env`, `.dev.vars`, `wrangler secret put` | Keys were pasted in chat | P0 |
| 4 | **R2 bucket for media at scale** — data URLs capped at 270KB/image work for pilot, but R2 presigned uploads needed past ~hundreds of posts | DB growth +upload size | P1 |
| 5 | **Bind remaining admin/analytics screens to live data** — `AdminPortalScreen` charts, `HubDetailScreen` channel, full `SearchResultsScreen` results still partly local/seed; endpoints `/api/admin/queue`, `/api/search`, `/api/hubs` exist | Accuracy of admin dashboard | P1 |
| 6 | **Notifications fan-out cron** — `notifications` table + read routes exist, but event-to-notification fan-out job not yet deployed | Real notification generation | P1 |
| 7 | **Realtime subscriptions** — Supabase Realtime 200-connection budget reserved, but client uses REST hydration/polling for now | Live chat/count freshness | P1 |
| 8 | **Landing/marketing page** for `xyero.space` | Public acquisition | P2 |
| 9 | **Encrypted backups** to private R2 + restore dry-run | Supabase Free has no automated backups | P1 |
| 10 | **Store assets / privacy labels** (Apple 1.2 & 5.1.2, Play Data Safety) | App submission | P2 |

### Recommended launch gate
Complete #1–#3 → controlled pilot with real users → resolve #4–#7 & #9 → public launch + store submission.

### Verification commands
```bash
npm run lint                       # tsc --noEmit
npm run build                      # production + PWA build
npx tsx --test src/lib/*.test.ts   # 23 unit tests
npm run verify:rls                 # 23 adversarial RLS checks
npx tsx scripts/verify-local.ts    # 17 local E2E checks
npx tsx scripts/verify-phase23.ts  # 19 Phase 2/3 checks
npx tsx scripts/verify-production.ts # 14 security/production checks
```

### 2027-01-02 release additions
- Unified `/auth` (Google OAuth + Brevo 6-digit OTP, Sign in / Create account) is the **only** login for members and the two admins (`masterffking543@gmail.com`, `rajnisihsingh@gmail.com` in `public.admins`).
- All test logins, guest mode, demo moderation fixtures and `testAuth.ts` removed from the UI and archived in `docs/TEST_ACCOUNTS_AND_DEMO_DATA.md`; default consent is opt-in (`false`).
- Branded XYERO OTP HTML (inline SVG logo, zero external images, plain-text fallback), constant-time code verification, single-use 10-minute codes, Brevo 240/month credit ledger with automatic release on failure, no welcome email on signup.
- PWA install popup fixed (`installing` / "App launching soon…", graceful dismiss, no unhandled errors).
- R2 migration guide: `docs/R2_SETUP_GUIDE.md`.
