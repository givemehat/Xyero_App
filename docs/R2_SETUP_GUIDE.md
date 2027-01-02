# XYERO — Cloudflare R2 Setup & Why It Matters

## What R2 is useful for in XYERO
R2 is S3-compatible **object storage with zero egress fees** — ideal for user media:

| Current (pilot) | With R2 |
|---|---|
| Project images stored as base64 `data:image/*` strings inside Postgres (`images_json`, capped at 270 KB each) | Store binaries in R2, keep only short HTTPS keys/URLs in Postgres |
| DB grows with every image; backups get heavier | Postgres stays small (within free 500 MB longer) |
| Large upload = large JSON request + DB row bloat | Client uploads directly to R2 via a 60-second presigned PUT URL; Worker never handles bytes |
| No CDN image resizing | R2 + Cloudflare CDN serves immutable WebP/AVIF variants globally |

**Storage economics (verified 2026-12-30):** 10 GB/month free, 1M Class A (write) + 10M Class B (read) ops/month free, **$0 egress forever**; beyond free: $0.015/GB-month until 2027-03-15, then $0.0185/GB-month. For 100K users (~15 GB/yr media), overage is pennies per month.

## Setup steps (Cloudflare Dashboard)
1. **Create bucket:** Cloudflare Dashboard → **R2 Object Storage** → **Create bucket** → name `xyero-media` → choose region `Auto` → Enable public development URL only for testing (use a custom domain for production).
2. **Connect a custom media domain:** R2 bucket → **Settings → Custom Domains** → add `media.xyero.space` (Cloudflare handles DNS + TLS automatically). This avoids third-party URLs and keeps cookies/CORS clean.
3. **Configure CORS** (for browser presigned PUT from `https://xyero.space`):
   ```json
   [{
     "AllowedOrigins": ["https://xyero.space", "https://www.xyero.space", "http://localhost:3000"],
     "AllowedMethods": ["PUT", "GET"],
     "AllowedHeaders": ["Content-Type"],
     "ExposeHeaders": ["ETag"],
     "MaxAgeSeconds": 3600
   }]
   ```
   > CORS is browser-enforced only — presigned URLs are bearer tokens, so keep TTL ≤60s and validate MIME/size on the server.
4. **Create API token:** **My Profile → API Tokens → Create Custom Token** with `Account → R2 → Read & Write`, scope to bucket `xyero-media`. Copy Access Key ID + Secret Access Key.
5. **Bind to Worker** in `wrangler.toml`:
   ```toml
   [[r2_buckets]]
   binding = "MEDIA_BUCKET"
   bucket_name = "xyero-media"
   ```
   In production, the R2 binding provides `env.MEDIA_BUCKET.put(...)` / `.get(...)` directly inside the Worker — no S3 credentials or signed URLs needed for server-side writes. For **direct browser uploads**, add an S3-compatible presigning route using the API token (or Worker proxy route `POST /api/media/upload` with size/MIME limits).
6. **Lifecycle rule:** Bucket → **Settings → Object Lifecycle** → expire objects under `uploads/orphan/` after 24 hours (cleans abandoned uploads). Explicitly delete media on account erasure / IT Rules takedown via `DeleteObjects`.
7. **Verify:** `wrangler r2 object put xyero-media/test.txt --file=...` then fetch via `https://media.xyero.space/test.txt`.

## When to enable in code
Current `create_project_with_outbox` accepts validated `images_json` (https URLs or ≤270 KB `data:image/*`) so the pilot works with zero extra infra. To switch to R2:
- Add `POST /api/media/presign` returning a 60s PUT URL for key `u/{uid}/{contentHash}.webp` (validate MIME allowlist: webp/jpeg/png/avif; max 5 MB)
- Update `CreatePostModal` to upload compressed WebP bytes directly to R2 and pass the resulting HTTPS URL in `images_json`
- Add `DELETE /api/media` + lifecycle cleanup for erasure/takedown compliance
