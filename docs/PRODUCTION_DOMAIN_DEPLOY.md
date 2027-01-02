# Production Domain Deployment — `xyero.space` → XYERO

Last updated: **2027-01-02**

## Current topology

| Surface | URL | Cloudflare Worker | Wrangler config |
|---|---|---|---|
| **Production** | https://xyero.space, https://www.xyero.space | **`xyro-app`** | `wrangler.xyro-app.toml` |
| Production workers.dev alias | https://xyro-app.rajnisihsingh.workers.dev | `xyro-app` | same |
| **Staging / preview** | https://xyero-app.rajnisihsingh.workers.dev | `xyero-app` | `wrangler.toml` |

Both Workers run the **same** `worker/index.ts` + `dist/` build from this repo and use the
same Supabase project (`kkndyiguzadfkakxjaaj`). The old RIVQ/Next.js marketing site
(v1.3.0) that used to live on `xyero.space` was replaced by XYERO on 2027-01-02.

The `xyero.space` / `www.xyero.space` custom-domain bindings are attached directly to the
`xyro-app` Worker script and **persist across versions**. Do **not** add a `routes` block to
either wrangler file unless the zone membership is re-verified.

> Note: the Wrangler OAuth token in use lists the Rajnisihsingh account
> (`ae6b3cf521030f1fefb84ca67c1341ac`) and cannot list zones via `/zones`, yet the custom
> domain binding on the script serves traffic correctly. The binding was proven by
> deploying a canary version and observing `https://xyero.space/api/health` change.

## Deploying

```bash
# 1. Build the SPA (outputs dist/)
npm run build

# 2a. Production (xyero.space via xyro-app)
npx wrangler deploy --config wrangler.xyro-app.toml

# 2b. Staging (xyero-app.workers.dev)
npx wrangler deploy
```

### Worker secrets (per script)

Required on **both** `xyro-app` (production) and `xyero-app` (staging):

```
SUPABASE_URL
SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
BREVO_API_KEY
```

Set/update one without committing it (values live in gitignored `.dev.vars` / `.env`):

```bash
printf '%s' "$(grep '^BREVO_API_KEY=' .dev.vars | cut -d= -f2-)" \
  | npx wrangler secret put BREVO_API_KEY --name xyro-app
```

Non-secret vars (`ALLOWED_ORIGINS`, `BREVO_SENDER`, `APP_NAME`, …) are in the wrangler files.
`ALLOWED_ORIGINS` includes `https://xyero.space`, `https://www.xyero.space`, and both
workers.dev hosts.

## Verified on 2027-01-02

- Production version: `8e552d40-b769-4505-bf52-2081dd9c42f8`
- `GET https://xyero.space/api/health` → `200`
  `{"status":"ok","runtime":"cloudflare-workers-hono","auth_configured":true,"db_reachable":true}`
- Same response on `www.xyero.space` and `xyro-app.rajnisihsingh.workers.dev`.
- Browser: split editorial auth card + **Explore as guest** render; guest mode opens the
  real `/api/feed` (items returned), guest banner visible, **0 console errors**.
- `POST https://xyero.space/api/auth/request-code` → `200 {"ok":true}` for
  `masterffking543@gmail.com`; row written to `brevo_send_log` — Brevo IP restriction no
  longer blocks the Worker. Failed sends auto-refund the reserved credit.
- Google OAuth click on `xyero.space` redirects through Supabase with
  `redirect_to=https://xyero.space` to the Google consent screen. (Branding still shows
  the shared Supabase Google client — replace with XYERO's own client per
  [`GOOGLE_OAUTH_BRANDING.md`](./GOOGLE_OAUTH_BRANDING.md).)
- Supabase Auth config updated via Management API:
  - `site_url = https://xyero.space`
  - `uri_allow_list` includes exact + `/**` wildcards for `xyero.space`, `www.xyero.space`,
    both workers.dev hosts, localhost:3000, and the legacy `synqsquad.vercel.app` entries.

## Rollback to the old RIVQ site

Cloudflare keeps Worker version history. Last old-site **code version** on `xyro-app`
(the 2026-12-31 RIVQ v1.3.0 deploy; the `72e7d246…` id from the API is the deployment,
rollback needs the version id):

- old RIVQ version: `085f322c-8e5d-49a5-b8b9-d50cbee932d4` (2026-12-31 10:24 UTC)
- current XYERO version: `8e552d40-b769-4505-bf52-2081dd9c42f8` (2027-01-02 12:05 UTC)

```bash
npx wrangler deployments list --name xyro-app
npx wrangler rollback 085f322c-8e5d-49a5-b8b9-d50cbee932d4 --name xyro-app -y
```

After a rollback, redeploy XYERO later with
`npx wrangler deploy --config wrangler.xyro-app.toml`.

Local emergency backup (gitignored, ~19 MB):

- `backups/xyro-app-rivq-1.3.0/worker/bundle.js` — full `content/v2` multipart bundle
  (worker module + all 388 `_next/static` asset parts) and `settings.json`,
  `deployments.json`
- `backups/xyro-app-rivq-1.3.0/site/` — `wget --mirror` of the live site (84 files)

## Cron jobs

Both Worker scripts currently deploy the same `*/5 * * * *` cron
(`keepalive_check`, `purge_expired_docs`, `drain_outbox`, daily `reconcile_counters`).
All four RPCs are atomic/idempotent, so the duplicate schedule is safe. To make staging
fully quiet, remove `[triggers]`/crons from `wrangler.toml` and redeploy `xyero-app`.

## Backblaze B2 media storage (connected, upload wiring pending)

- Bucket: **`xyero-media`** (`cf0358152e75d662ad28041b`, region `us-east-005`)
- S3 endpoint: `https://s3.us-east-005.backblazeb2.com`
- Public download host: `https://f005.backblazeb2.com/file/xyero-media/...` (bucket is
  **private** — reads must go through an authorized Worker route or signed URLs)
- Key `Xyero` (`005f385e562d84b0000000001`) is bucket-scoped with
  read/write/delete/list capabilities.
- Credentials are in gitignored `.env` / `.dev.vars` as
  `B2_KEY_ID`, `B2_APPLICATION_KEY`, `B2_BUCKET`, `B2_BUCKET_ID`, `B2_REGION`,
  `B2_S3_ENDPOINT`, `B2_DOWNLOAD_URL`.
- Connectivity verified 2027-01-02: authorize → upload → list → authorized download →
  delete test object all succeeded.
- Next: add authenticated `POST /api/media/upload` (or presign) + private-read proxy route
  in `worker/index.ts`, set the B2 secrets on both Workers, and switch
  `CreatePostModal` from inline data-URLs to uploaded URLs.
- Rotate the B2 application key if this chat/thread is shared; then update `.env`,
  `.dev.vars`, and both Workers' secrets.
