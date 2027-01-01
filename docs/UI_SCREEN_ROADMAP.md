# XYERO — UI Screen Gap Analysis & Build Roadmap

**Date:** 2027-01-01 · **Branch:** `feat/xyero-fullstack`
**Scope:** Every screen XYERO still needs to become a launchable product, why each exists, its backend dependency, priority and effort.

---

## 0. How this was calculated

Three inputs were cross-referenced:

1. **Current UI inventory** — every route/view/modal in `src/` (10 screens + 9 modals).
2. **Backend capability matrix** — 40+ live Worker routes, 22+ Postgres tables, RLS, RPCs, cron, Brevo email (verified).
3. **End-to-end user journeys** — Sign up → Onboard → Discover → Match → Apply → Chat → Build → Ship → Get Badged, plus Trust/Safety and Legal requirements for India (DPDP Rules 2025, IT Rules 2026).

**Result:** ~19 screens exist in demo form; **~24 additional screens/routes are required** for a real launch, of which **11 are P0 (block real users)**.

---

## 1. What already exists (do not rebuild)

| Area | Screen/Component | State |
|---|---|---|
| Feed | `HomeFeed` (For You/Following/Projects, chips, reactions, virtualized) | ✅ UI + live data + sync |
| Discovery | `ExploreView` (combobox, hubs, events, marketplace, builders) | ✅ UI (hubs/events still seed) |
| Matching | `MindMatchView` (query, chips, weights, People/Teams/Hubs, trace) | ⚠️ UI client-only; server RPC pending |
| Inbox | `InboxView` (Requests/Team Chats/Archive, mobile portal chat) | ⚠️ UI demo-state; backend routes ready, not wired |
| Profile | `ProfileView` (rhythm, KPIs, heatmap, funnel, badges, league) | ⚠️ UI seed data; rollup routes pending |
| Comments | `CommentsSheet` (threading, mentions, emoji, optimistic) | ✅ Wired to server |
| Navigation | `LiquidDock`, desktop rail, `CommandPalette` | ✅ |
| Overlays | CreatePost, ProjectDetail, Settings, Saved, Notifications, Onboarding, Badge, Wellbeing, SignIn | ⚠️ Mixed: some wired, most local-only |
| Design system | `LiquidUI`, motion primitives, themes, a11y tokens | ✅ |

---

## 2. P0 — Launch-blocking screens (build first)

### 2.1 Authentication & Onboarding

**S1. Full-page Sign In (`/auth`)**
- **Why:** The modal works for quick entry, but OAuth redirects, email OTP, rate-limit errors and legal consent need a dedicated, linkable, mobile-safe screen. App Store/Play review also expects a stable auth surface.
- **Contents:** Google button, email OTP entry, 6-digit code step with resend cooldown, error/429 states, DPDP consent checkboxes (18+, privacy policy, itemized data consent — **default off**).
- **Backend:** ✅ `/api/auth/request-code`, `/api/auth/verify-code`, Google OAuth enabled.
- **Effort:** M · **Priority:** P0

**S2. Onboarding / Builder Setup wizard (`/onboarding`)**
- **Why:** Mind Match, schedule overlap, hubs and the feed all depend on profile fields that the current 2-step modal stores only in `localStorage`. Without server persistence, matching is fake for real users.
- **Steps:** ① 18+ + DPDP itemized consent → ② identity (name, username, role, campus, education) → ③ domain + skills + interests → ④ Daily Rhythm blocks + availability window → ⑤ avatar upload (R2) → ⑥ suggested builders/hubs to follow.
- **Backend:** `users`/`talent_profiles` columns exist; needs `PATCH /api/profile` + R2 presign.
- **Effort:** L · **Priority:** P0

**S3. Profile Edit screen (`/settings/profile`)**
- **Why:** Today profile editing is limited to rhythm add-block; users cannot change name/bio/skills/links/avatar. Required for retention and for verified proof.
- **Contents:** avatar/banner crop+upload, name/username (unique check), headline, bio, skills/interests tag editors, GitHub/portfolio, campus, visibility, rhythm editor (edit/delete existing blocks).
- **Backend:** `PATCH /api/profile` (missing), R2 presign (missing).
- **Effort:** M · **Priority:** P0

### 2.2 Content & Projects

**S4. Project Detail page (`/p/:pid` — e.g. `/p/XY-482910`)**
- **Why:** `ProjectDetailModal` is not linkable, not shareable, and cannot host owner management. `#XY-XXXXXX` is the product's core identity artifact — it needs a canonical route for sharing, SEO, deep links and moderation.
- **Contents:** cover, title, PID + copy, status, roles with fill bars, objectives, links (safeUrl), tags, author card, apply CTA, comments, owner-only **Manage** mode (edit, close, delete, view applicants).
- **Backend:** ✅ project create; needs `GET/PATCH/DELETE /api/projects/:id` + owner RPC.
- **Effort:** M · **Priority:** P0

**S5. Create / Edit Project screen (full flow)**
- **Why:** The modal lacks media upload, role-slot editor, SGI declaration detail and preview. UGC with media is the core feed unit.
- **Contents:** type/category, title, description, tags, role slots editor (name/capacity), mode/commitment/deadline, cover + demo clip upload (R2, client-compressed), SGI AI-media declaration, live preview, publish.
- **Backend:** ✅ `POST /api/projects`; needs R2 presign + `PATCH`.
- **Effort:** L · **Priority:** P0

**S6. Full Search Results page (`/search?q=`)**
- **Why:** The Explore combobox shows ≤9 suggestions; users need a complete results surface with tabs and filters — and the command palette/search is a primary navigation path.
- **Contents:** tabs **People / Projects / Hubs / Events / Comments**, domain + mode + campus filters, sort (Top/Newest), cursor pagination, recent searches, empty state.
- **Backend:** `/api/search` (missing — can compose existing tables + `pg_trgm`).
- **Effort:** M · **Priority:** P0

### 2.3 Trust, Safety & Legal

**S7. Report flow (modal + confirmation + status)**
- **Why:** IT Rules 2026 require in-product reporting for posts/comments/messages/profiles with reason categories and acknowledgement. Backend `/api/reports` + SLA queue already exist; UI only hides locally.
- **Contents:** target preview, reason radio (5 categories), details textarea, block-user toggle, success screen with report ID + expected SLA.
- **Backend:** ✅ `/api/reports`.
- **Effort:** S · **Priority:** P0

**S8. Moderation / Admin Dashboard (`/admin/moderation`)**
- **Why:** Reports currently go into `moderation_queue` with SLA deadlines but **no human can action them**. Without this, the 2h/3h/36h/7d legal SLAs cannot be met — this is the biggest compliance gap.
- **Contents:** queue table with **SLA countdown chips** (red when breached), filters by priority/status, content preview (post/comment/message), reporter + history, actions: hide/remove/warn/suspend/ban, restore, add note, audit log, SGI declaration review, simple stats (open/breached/actioned).
- **Backend:** queue table + RLS (service role); needs admin role + action RPCs + audit table.
- **Effort:** L · **Priority:** P0

**S9. Legal & Compliance pages (`/legal/privacy`, `/legal/terms`, `/legal/guidelines`, `/legal/grievance`, `/legal/ai-policy`)**
- **Why:** DPDP Rules 2025 and IT Rules 2026 require published Privacy Policy, Terms, Community Guidelines, a named Grievance Officer with contact + acknowledgement timelines, and SGI/AI labeling policy. App stores and real users require them; the app currently only has in-modal copy.
- **Contents:** static MDX pages, version + effective date, Grievance email (`grievance@xyero.space` via Cloudflare Email Routing), data-retention table, consent/withdrawal instructions.
- **Backend:** none (content) + Email Routing.
- **Effort:** M · **Priority:** P0

**S10. Notifications Center page (`/notifications`)**
- **Why:** The bell opens a modal fed by seed notices; the `notifications` table + fan-out design exist but there is no route, no real-time list, no preferences. Users need a full, filterable history.
- **Contents:** All / Connections / Applications / Projects / Wellbeing tabs, unread state, mark-read, "N new" pill, notification preferences, deep-link routing to project/chat/profile.
- **Backend:** needs `GET/PATCH /api/notifications` + fan-out cron (table exists).
- **Effort:** M · **Priority:** P0

**S11. Global states: 404 route, Error page, Offline, Empty states**
- **Why:** There is no router (view state only), so shared links to unknown `#XY-` IDs or logged-out deep links dead-end. Production apps need these states and a real URL router.
- **Contents:** `NotFoundScreen`, `ErrorBoundaryScreen` (retry + report), `OfflineScreen` (queued actions note), per-list empty states (already partially present), route guards.
- **Backend:** none.
- **Effort:** M · **Priority:** P0

---

## 3. P1 — Core product completeness (build after launch gate)

### 3.1 People, Teams & Matching

**S12. Public Builder Profile route (`/u/:username`)**
- **Why:** `ProfileView` is opened via transient state, not a URL — can't share a builder, can't deep-link from notifications/search, and refresh loses the view.
- **Contents:** same ProfileView in read-only mode + sticky action bar (Follow/Message/Block/Report), mutual hubs, projects, badges, rhythm overlap.
- **Backend:** ✅ data via `/api/people`; needs username lookup route.
- **Effort:** S · **Priority:** P1

**S13. Mind Match results route + Candidate Detail drawer (`/match`)**
- **Why:** Matching is the #1 USP but runs entirely in the browser; at 100K users it must use the server `pgvector`+FTS RRF RPC, and candidates need a detail surface for the factor breakdown.
- **Contents:** query bar, filter chips, weight presets, result cards → detail drawer with 6-factor bars, overlap schedule band, matched skills, proof links, exclusion log, "Why matched" trace.
- **Backend:** `POST /api/match` (RPC missing; engine logic exists in `src/lib/engine.ts` to port).
- **Effort:** L · **Priority:** P1

**S14. Team / Project Workspace (`/p/:pid/workspace`)**
- **Why:** After an application is accepted there is no place to actually collaborate — the product promise "Discover. Connect. Build." ends at chat.
- **Contents:** role slots + members, **Applicant Pipeline board** (New → Shortlisted → Accepted/Declined with drag or buttons), project chat, milestones/tasks, links, files, activity log.
- **Backend:** applications RPCs ✅; needs tasks/milestones tables + routes.
- **Effort:** XL · **Priority:** P1

**S15. Hub Detail page (`/h/:hubId`)**
- **Why:** Hubs are a primary Explore entity but only render as cards; joining does nothing server-side and there is no hub home for members.
- **Contents:** hero + join/leave, about, members grid, active projects, events, announcements, hub chat (later).
- **Backend:** `hubs`/`hub_members` tables ✅; routes missing.
- **Effort:** M · **Priority:** P1

**S16. Event Detail + Teams-forming board (`/e/:eventId`)**
- **Why:** Events (hackathons) are a key acquisition loop; today they are list rows with a "View squad" button.
- **Contents:** details, prize, schedule, RSVP, teams-forming list, create/join squad, linked project.
- **Backend:** `events` table ✅; RSVP table/route missing.
- **Effort:** M · **Priority:** P1

### 3.2 Inbox & Messaging

**S17. Chat Thread screen (full route `/messages/:outreachId`)**
- **Why:** Chat is a pane inside Inbox; mobile uses a portal. A dedicated route enables notifications deep-linking, refresh persistence and future team channels.
- **Contents:** message list with cursor history, attachments (R2), typing/presence, read state, project context card, report/block in header.
- **Backend:** ✅ messages routes; attachments + read receipts missing.
- **Effort:** M · **Priority:** P1

**S18. Requests / Outreach detail screen**
- **Why:** Consent-first requests are the differentiator; they need a focused review surface with the sender's profile, pitch, project, and link-unmask-after-accept behavior.
- **Contents:** request card, neutralized links, Accept/Decline/Block/Report, suggested reply, project context.
- **Backend:** ✅ outreach + respond RPC.
- **Effort:** S · **Priority:** P1

**S19. Application Management (owner pipeline)**
- **Why:** Owners currently manage applicants from the Inbox list; a kanban pipeline is needed for real recruiting.
- **Contents:** columns by status, applicant mini-profile + pitch + overlap, actions wired to `decide_application`/`accept_application`.
- **Backend:** ✅ all decision RPCs.
- **Effort:** M · **Priority:** P1

**S20. Blocked / Muted / Archive management (in Settings)**
- **Why:** Blocking is now server-enforced but users cannot review/unblock; muted items have no UI.
- **Backend:** `user_blocks` ✅; `muted_items` table ✅; list/delete routes missing.
- **Effort:** S · **Priority:** P1

### 3.3 Profile, Reputation & Saved

**S21. Saved Library full page (`/saved`)**
- **Why:** Saved is a modal with no collections; bookmarks are a high-retention feature and deserve folders + search + filters.
- **Contents:** tabs Posts/Builders, collections, search, unsave, share collection.
- **Backend:** `saved_items` ✅; collections table optional.
- **Effort:** M · **Priority:** P1

**S22. Badge / Proof submission flow (`/badges/submit`)**
- **Why:** Proof badges are currently hardcoded; the USP "proof-linked reputation" only becomes real when users submit PRs/URLs and they are verified.
- **Contents:** badge catalog, submit proof URL/PR, verification status, rarity, share card.
- **Backend:** `proof_badges` table ✅; submissions + verification job missing.
- **Effort:** M · **Priority:** P1

**S23. Private Analytics / Impact dashboard (`/analytics`)**
- **Why:** Funnel, heatmap, impact score and league are seed data; the anti-gaming story needs real rollups to be credible.
- **Contents:** real funnel, 14-week heatmap, impact score breakdown, league table, export.
- **Backend:** `doc_store` events + rollup cron (partially designed); aggregation routes missing.
- **Effort:** L · **Priority:** P1

---

## 4. P2 — Growth & polish (post-launch)

| # | Screen | Why | Effort |
|---|---|---|---|
| S24 | **Landing / Marketing page** (`xyero.space`) | Convert visitors, explain USP, App Store/Play badges, screenshots, SEO | L |
| S25 | **Hub League full page** (`/league`) | Weekly leaderboard, my rank, history, share card | S |
| S26 | **Activity / Streak detail** | Retention loop, grace-day explanation | S |
| S27 | **Team/Group chat channels** | Project workspace communication | L |
| S28 | **PWA install / splash / offline shell** | Mobile installability, app-like launch | M |
| S29 | **Email preference center** | Digest cadence, unsubscribe (Brevo webhooks) | S |
| S30 | **Onboarding coachmarks / tooltips** | Teach 4+1 bar, Match trace, consent inbox | M |
| S31 | **Status page** (`status.xyero.space`) | Trust during incidents | S |
| S32 | **App Store / Play listing assets** | Screenshots, descriptions, privacy labels | M |

---

## 5. Proposed URL / route map (introduce a real router)

The app currently switches views in `App.tsx` state. Introduce **react-router** (or a tiny history router) so every screen is linkable:

```
/                         Home feed
/explore                  Explore
/search                   Search results (S6)
/match                    Mind Match (S13)
/inbox                    Requests + Chats
/messages/:outreachId     Chat thread (S17)
/notifications            Notifications center (S10)
/saved                    Saved library (S21)
/u/:username              Public builder profile (S12)
/profile                  My profile
/settings/profile         Edit profile (S3)
/settings/privacy         Blocks/mutes/consents (S20, S22)
/settings/notifications   Email/push prefs (S29)
/p/:pid                   Project detail (S4)
/p/:pid/workspace         Team workspace (S14)
/h/:hubId                 Hub detail (S15)
/e/:eventId               Event detail (S16)
/badges                   Badge catalog
/badges/submit            Proof submission (S22)
/analytics                Private analytics (S23)
/admin/moderation         Moderation dashboard (S8)
/auth                     Sign in (S1)
/onboarding               Wizard (S2)
/legal/:doc               Legal pages (S9)
*                         404 (S11)
```

---

## 6. Backend endpoints still missing to support the screens

| Needed for | Endpoint / job | Status |
|---|---|---|
| S2/S3 | `GET/PATCH /api/profile` (incl. rhythm, links, avatar key) | ❌ |
| S2/S5 | `POST /api/media/presign` (R2 PUT + read URL) | ❌ |
| S4/S5 | `GET/PATCH/DELETE /api/projects/:id` | ❌ (create ✅) |
| S6/S13 | `GET /api/search?q=&type=` and `POST /api/match` (pg_trgm + halfvec RRF) | ❌ |
| S8 | `GET /api/admin/queue`, `POST /api/admin/moderate`, audit log | ❌ (queue table ✅) |
| S10 | `GET/PATCH /api/notifications`, fan-out cron | ❌ (table ✅) |
| S15/S16 | hubs/events list/detail/join/RSVP routes | ❌ (tables ✅) |
| S17 | message attachments, read receipts, typing/presence (Realtime) | ⚠️ partial |
| S20 | `GET/DELETE /api/blocks`, mutes CRUD | ⚠️ block toggle ✅ |
| S22 | proof submissions + verification job | ❌ |
| S23 | rollup aggregation cron + `/api/analytics` | ⚠️ doc_store ✅ |
| Email | Brevo templates: OTP ✅, welcome ✅, digest, grievance ack | ⚠️ 2/4 |

---

## 7. Recommended build sequence (4 sprints to launch)

**Sprint A — Identity & Trust (Week 1)**
S1 Auth page · S2 Onboarding persistence · S3 Profile edit · S21 media presign · S7 Report flow · S9 Legal pages · S11 404/error states.

**Sprint B — Content loop (Week 2)**
S4 Project route · S5 Create/Edit with upload · S6 Search page · S12 Public profile route · wire Inbox applications (S19).

**Sprint C — Communication & Safety ops (Week 3)**
S10 Notifications center + fan-out · S17 Chat route + attachments · S18 Requests detail · S20 Blocks/Mutes · **S8 Admin moderation dashboard**.

**Sprint D — Differentiation & Launch (Week 4)**
S13 Server Mind Match + candidate drawer · S22 Proof submission · S23 Real analytics · S24 Landing page · PWA polish · full regression + store assets (S32).

---

## 8. Effort summary

- **P0 screens:** 11 · estimated **~4–5 engineer-weeks** (with backend routes included).
- **P1 screens:** 12 · ~5–6 weeks.
- **P2 screens:** 9 · ~3–4 weeks.
- **Biggest risk:** S8 Moderation Admin + S9 Legal are non-negotiable for public launch in India and are currently missing entirely.
- **Highest leverage:** S4 Project route + S12 Profile route + S6 Search — these three make every existing feature linkable and shareable with minimal new UI.
