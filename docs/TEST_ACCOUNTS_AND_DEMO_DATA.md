# XYERO — Archived Test Accounts & Demo Data (REMOVED from production UI)

**Removed on:** 2027-01-02 · **Reason:** Production uses real Supabase Auth (Google OAuth + Brevo email OTP) and real backend RBAC. All client-side test logins, guest mode, and seed moderation fixtures were deleted from the app.

## What was removed from `src/`
- `src/lib/testAuth.ts` — localStorage test account store (`xyero_test_accounts_v1`, `xyero_test_session_v1`), `signInTestAccount`, `signUpTestAccount`, `signInAdminAccount`, `isAdminAccount`, `DEFAULT_TEST_ACCOUNT`, `DEFAULT_ADMIN_ACCOUNT`
- `src/components/modals/GuestPromptModal.tsx` — repeated 30-second guest sign-in prompt
- `src/components/PinnedGuestPost.tsx` — guest-only pinned sign-in banner
- `xyero_guest_mode` localStorage flag and all `isGuest` branches in `App.tsx` / `HomeFeed.tsx`
- `SEED_MODERATION_QUEUE` / `SEED_MODERATION_AUDIT` from live `PersistedState` (kept only as offline fixtures in `src/data/seed.ts`)
- Admin Portal's separate test-account login gate (`AdminAccessGate`); admin access now uses the same `/auth` login and the Postgres `admins` table

## Archived demo credentials (DO NOT use in production)
| Type | Email | Password |
|---|---|---|
| Demo member | `test@xyero.space` | `xyero123` |
| Demo admin | `admin@xyero.space` | `admin123` |

## Real production access
- **Sign in:** `/auth` → Google OAuth or Brevo 6-digit email code (sign-in and create-account tabs).
- **Admins (exactly two, seeded in `public.admins`):**
  - `masterffking543@gmail.com`
  - `rajnisihsingh@gmail.com`
- Admin Portal (`/admin/overview`) is only rendered when `/api/admin/me` confirms membership in `public.admins`. Admin routes additionally enforce RBAC server-side.
- Default consent (`DEFAULT_CONSENT`) is now **all `false`** — explicit opt-in required.
