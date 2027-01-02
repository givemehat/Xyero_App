# XYERO — Google OAuth Branding ("Sign in to XYERO")

## Why the screenshot showed `kkndyiguzadfkakxjaaj.supabase.co`
`GET /auth/v1/authorize?provider=google` redirects to Google with:
- `client_id = 864238322856-vhgliqq99jnooi937d1kjg3m55i4c66l.apps.googleusercontent.com` (**Supabase's shared Google OAuth client**)
- `redirect_uri = https://kkndyiguzadfkakxjaaj.supabase.co/auth/v1/callback`

That shared Google OAuth app is registered with the name `kkndyiguzadfkakxjaaj.supabase.co`, so Google's consent/account-picker screen displays that name. It cannot be renamed from Supabase.

## Already fixed (2027-01-02)
- Supabase project name renamed `givemehat's Project` → **`XYERO`**
- `site_url` → `https://xyero-app.rajnisihsingh.workers.dev`
- `uri_allow_list` now includes `https://xyero-app.rajnisihsingh.workers.dev` (and `/auth/callback`, `xyero.space`, `localhost:3000`) — Google sign-in will no longer be rejected for an unapproved redirect.

## To show "Sign in to XYERO" with the XYERO logo (free, ~10 min)
Use **your own Google OAuth client** — Supabase supports custom Google client credentials via `external_google_client_id` + `external_google_secret`:

1. **Google Cloud Console** → create/select a project → **APIs & Services → OAuth consent screen**:
   - User Type: **External** → App name: **`XYERO`**
   - App logo: upload `public/icon.svg` / `public/pwa-512x512.png`
   - App domain: `xyero-app.rajnisihsingh.workers.dev` (and `xyero.space` when live)
   - Authorized domains: `rajnisihsingh.workers.dev`, `xyero.space`
   - Add test users (`masterffking543@gmail.com`, `rajnisihsingh@gmail.com`) while in Testing mode; publish for public use.
2. **Credentials → Create Credentials → OAuth client ID → Web application**:
   - **Authorized redirect URI:** `https://kkndyiguzadfkakxjaaj.supabase.co/auth/v1/callback`
   - Copy **Client ID** and **Client secret**.
3. Send those two values to me (or set via Supabase Dashboard → Authentication → Providers → Google → "Use custom client ID / secret"). I will apply them through the Supabase Management API (`PATCH /v1/projects/<ref>/config/auth`) and verify the authorize URL uses your XYERO `client_id`.

After step 3, Google's screen will say **"Sign in to XYERO"** with the XYERO logo, while Supabase still handles the OAuth callback and session.

## Alternative (paid Supabase Pro)
Supabase **Custom OAuth Server Domain** (Settings → Authentication → Custom Domain: `auth.xyero.space`) changes the displayed domain to your branded domain, but Google's consent text still follows the OAuth client app name — so the custom Google client above is the complete fix on any plan.
