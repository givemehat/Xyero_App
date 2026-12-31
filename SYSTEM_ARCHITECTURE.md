# XYERO — Production System Architecture & Free-Tier Multi-Database Blueprint

> **Product:** XYERO — Liquid-Glass Collaboration OS (*"Discover. Connect. Build."*)  
> **Repository:** `/home/acro777x/Projects/root_projects/xyro` (branch `feat/xyero-liquid-glass-os`)  
> **Target Cost (Stage 0):** **$0/month** across a multi-database, edge-first architecture  
> **Synthesized From:** Codebase Audit (`#7`), Instagram/LinkedIn Systems Research (`#9`), and 2025/2026 Free-Tier Capacity Research (`#8`)

---

## 1. Executive Summary & XYERO Identity

**XYERO** is a multi-domain teammate discovery and collaboration operating system built for **students, developers, researchers, gamers, and athletes** (`#7`). Rather than optimizing for passive scrolling, follower counts, or engagement rage-bait, XYERO optimizes for **verified collaboration outcomes** — turning a prompt like *"find a Rust + WebGL teammate free evenings for a hackathon"* into an explainable match, a consent-gated request, a scoped team chat, and a shipped `#XY-XXXXXX` artifact (`#7`).

### Core Product Differentiators (USPs vs Ordinary Social Apps)

| Dimension | Ordinary Social Apps (Vanity-Driven) | XYERO (Outcome-Driven) |
|---|---|---|
| **Matching & Discovery** | Opaque black-box engagement ranking | **Deterministic, explainable `Mind Match`** (`src/lib/engine.ts`): natural-language constraint extraction into `Must` (hard gate) / `Pref` (soft) chips, transparent 6-factor weights (`Skills 40% + Domain 15% + Proof 15% + Interests 15% + Availability 10% + Mode 5%`), adjustable presets, 4-step Execution Trace, and `0.00%` counterfactual gender delta (protected attributes never enter scoring) (`#7`). |
| **Inbox & Anti-Spam** | Open cold DMs; spam & phishing links mixed with active chats | **Consent-gated dual-lane `InboxView`**: unsolicited `Requests` isolated from `Team Chats`; links neutralized (`[link removed until accepted]`) until explicit accept; DB-layer gating on `outreach.status = 'accepted'` (`#7`). |
| **Reputation & Merit** | Follower counts, boost farms, engagement bait | **Proof & anti-gaming merit (`computeImpactScore`)**: rewards shipped builds, unique-pair collaborations, and endorsements; `0.5×` dampening if `outreach >= 15 && responseRate < 10%`. Proof badges link directly to `#XY-XXXXXX` PIDs and PRs (`#7`). |
| **Wellbeing & Calm UX** | Infinite-scroll loops, aggressive push nudges | **Active vs passive telemetry**: tracks `Building & Collaborating` vs `Passive Scrolling`, configurable `2–8h` nudge + `8h` sprint overlay. Strict Liquid-Glass discipline: opaque content cards, translucent floating chrome only, alpha floors `0.78` Light / `0.85` Dark, blur `<= 12px`, `Solid` / Battery Saver / reduced-motion fallbacks (`#7`). |

### Architecture Thesis

At **$0/month**, XYERO borrows the *highest-leverage architectural lessons* from Instagram and LinkedIn while skipping enterprise infrastructure until usage forces it (`#8`, `#9`):

1. **Pull-first feed (LinkedIn FollowFeed lesson):** Store each listing/post **once** in Supabase Postgres and assemble/rank dynamically at query time — avoiding `62×` push fan-out storage bloat and letting `Mind Match` weights iterate with zero backfill (`#9`).
2. **Pragmatic polyglot persistence:**
   - **Supabase PostgreSQL** (`Auth` + `Realtime` + `pgvector` 384-dim) owns all relational truth, graph edges, ACID counters, RLS, and hybrid search (`#7`, `#8`).
   - **MongoDB Atlas M0** (512 MB) is reserved strictly as an *optional, safely connected* secondary store for flexible/high-churn documents (drafts, telemetry/activity logs, rich-card payloads, archived threads) — never via the deprecated Data API (`EOL Sept 30, 2025`) (`#8`).
   - **Upstash Redis** (500K cmds/mo) owns hot read-through caches, sliding-window anti-spam rate limits, and lightweight presence (`#8`).
   - **Cloudflare R2** (10 GB, **$0 egress**) + CDN owns all binary media (`#8`).
   - **Cloudflare Workers + Hono v5 + Static Assets** serves the SPA for free (unlimited static requests) and runs edge APIs + light async batching via **Cloudflare Queues** (`#7`, `#8`).
3. **Honest Stage-0 envelope:** **500–1,000 DAU (~2,000–4,000 MAU)** and **50–100 peak concurrent users** comfortably at $0/month; **~1,500–1,700 DAU (~6,000–6,800 MAU)** hard optimized ceiling (`#8`).

---

## 2. Complete Feature & User Journey Audit

All 5 primary views synchronize across `LiquidDock` (mobile bottom dock) and the desktop navigation rail (`#7`).

### 2.1 Primary Views

| View | Key Features & Components | Current Persistence (`#7`) |
|---|---|---|
| **`HomeFeed`** | Window-virtualized (`@tanstack/react-virtual`); `For You` / `Following` / `Projects` tabs; 8 domain chip filters; 4+1 action bar + quick reactions (`appreciate`, `insightful`, `ship`, `collab`); `Share -> Check` morph; hide/report/block. | Reads Supabase (`listings`); writes currently `localStorage` (`xyero_workspace_v1`). |
| **`MindMatchView`** | Target switch (`People` / `Teams` / `Hubs`); `MatchThinkingOrb`; constraint chip toggles (`Must`/`Pref`); weight presets; cohort filter; excluded candidates inspection; dismiss/save/send request. | Reads Supabase (`talent_profiles`); **bug:** `Teams` tab filters `SEED_POSTS` directly instead of live `posts` prop. |
| **`ExploreView`** | `Local` / `Global` scope switcher; categorized keyboard-accessible combobox (`People`, `Projects #XY-`, `Skills`); Bento anchor hubs; events; open projects; builders. | Reads seed + partial Supabase merge. |
| **`InboxView`** | `Requests` / `Team Chats` / `Archive` tabs; incoming/outgoing collab invites & project role applications (`New Applications` -> `Shortlisted` -> `Accepted` / `Declined`); full-screen mobile chat portal (`h-dvh`) with `visualViewport`-pinned composer; attachment filename; block/unblock. | Schema exists in Supabase (`outreach`, `messages`, `project_applications`); client writes still `localStorage`. |
| **`ProfileView`** | Daily Rhythm schedule blocks (add/edit with visibility); 4-up KPI strip; 14-week Activity Heatmap; Private Conversion Funnel (`% of prev`); Wellbeing spark bar; anti-gaming benchmark; Proof Badge medallions (`BadgeModal`); Markdown profile card export; Hub League table. | Profile reads partial Supabase; `rhythm_json` & badges need live write wiring. |

### 2.2 Global Overlays & Cross-Cutting Modules

- **`CommentsSheet`:** `@base-ui/react/drawer` with `0.65` / `0.92` mobile detents and `440px` desktop slide-over; **2-level capped nesting**; snapshot sorting (`Top` / `Newest` / `In-Network`); React 19 `useOptimistic`; `@mention` combobox; lazy `frimousse` emoji picker; 15-minute inline edit window; soft delete + Undo; Pin/Report/Block; client `DOMPurify` (`#7`).
- **`CommandPalette` (`Cmd+K` / `Ctrl+K`):** Keyboard navigation across views, people, `#XY-` projects, and skills (`#7`).
- **`CreatePostModal`:** Auto-generates `#XY-XXXXXX` PID and includes IT Rules 2026 SGI checkbox (`#7`).
- **`ProjectDetailModal`:** Open roles view + consent-first pitch application (**security fix needed:** `ProjectDetailModal.tsx` L84 renders `href={l.url}` without calling existing `safeUrl()`) (`#7`).
- **`SettingsModal` / `SavedLibraryModal` / `NotificationsModal` / `WellbeingModal` / `OnboardingModal`** (**bug:** `SavedLibraryModal` reads `SEED_PEOPLE` instead of merged live `people`; `App.tsx` `commentCounts` iterates `state.posts` instead of `mergedPosts`) (`#7`).

### 2.3 Core User Journeys

```mermaid
flowchart LR
    subgraph J1["Journey A: Project Discovery to Team Join"]
        A1["Explore / Feed"] --> A2["ProjectDetailModal (#XY-PID)"]
        A2 --> A3["Submit Role Pitch"]
        A3 --> A4["Owner Reviews in Inbox Requests"]
        A4 --> A5["Accept Auto-Increments filled"]
    end

    subgraph J2["Journey B: Mind Match to Team Chat"]
        B1["Natural-Language Prompt"] --> B2["Must / Pref Chip Gates"]
        B2 --> B3["Inspect 6-Factor Score & Trace"]
        B3 --> B4["Send Collab Request"]
        B4 --> B5["Accept Unlocks Team Chats"]
    end

    subgraph J3["Journey C: Comment & Discussion"]
        C1["Post Action Bar"] --> C2["CommentsSheet Drawer"]
        C2 --> C3["Optimistic Reply / Emoji / Mention"]
        C3 --> C4["15m Edit or Soft Delete + Undo"]
    end
```

### 2.4 Current Persistence Gap Summary

Today, **only initial reads** for `people` and `posts` hit Supabase via `useWorkspaceData()` (`src/hooks/useBackendData.ts`). All mutations — likes, saves, comments, posts, applications, messages, invites, blocks, reports, profile edits, and preferences — are written to `localStorage` (`xyero_workspace_v1`) in `src/App.tsx`, and no client Auth flow (login/signup) is wired yet so Worker protected endpoints return `401` in practice (`#7`). Closing this gap is Phase 1–3 of Section 11.

---

## 3. Instagram & LinkedIn Architecture Lessons (Adopt vs Skip Matrix)

Every claim below separates **`[Verified]`** (published/shipped engineering facts) from **`[Generalization]`** (industry synthesis where exact internal thresholds are proprietary), mapped directly from `#9`.

| System / Pattern | Origin & Evidence Status (`#9`) | XYERO Decision at $0/mo | When to Revisit |
|---|---|---|---|
| **PostgreSQL + Logical Sharding & 64-bit IDs** | **Instagram `[Verified]`:** Thousands of logical PG schemas + PgBouncer; custom 64-bit IDs (41-bit ms timestamp + 13-bit shard + 10-bit seq). | **ADOPT (partial):** Single Supabase Postgres + Supavisor transaction pooler + time-sortable IDs for new tables (preserving existing `text` PKs). **SKIP** multi-shard schemas. | `> 100K–1M` users or single-DB CPU/IOPS saturation. |
| **TAO Graph Store & Caching** | **Meta `[Verified]`:** Distributed Objects + Associations store over MySQL + Memcached; RAMP-TAO adds cross-region consistency. | **ADOPT (pattern):** Indexed relational edge tables (`follows`, `hub_members`, `blocks`, `post_reactions`) + Redis edge cache for hot profiles. **SKIP** dedicated graph DB (Neo4j/TAO). | `> 100K` users with complex multi-hop graph queries. |
| **Memcached / Redis + Leases** | **Meta `[Verified]`:** USENIX NSDI *Scaling Memcache at Facebook* — 64-bit lease tokens (1 lease/10s) cut peak miss load `17,000 -> 1,300 req/s`. | **ADOPT:** Upstash Redis free tier for hot feed slices, unread counts, rate limits, and short-TTL single-flight cache-aside. **SKIP** separate Memcached fleet. | `> 10K cmd/s` or multi-region cache fleet needed. |
| **Apache Cassandra Activity Feeds** | **Instagram `[Verified]`:** Heavy write/read activity feeds migrated off PG/Redis onto Cassandra. | **SKIP:** Operational overhead unjustified while Postgres handles early rows easily. | `> 100K` users & high feed write amplification. |
| **Object Storage + CDN (S3 -> Haystack / f4)** | **Instagram/Meta `[Verified]`:** S3 originally; later Haystack & f4 erasure coding. **`[Generalization]`:** `> 90%` media served from edge CDN. | **ADOPT (managed):** Cloudflare R2 (`$0` egress) + custom domain behind Cloudflare CDN. **SKIP** custom blob stores. | Never (managed object storage scales indefinitely). |
| **Hybrid Fan-Out (Push vs Pull)** | **Instagram `[Generalization]`:** Push for normal accounts, pull for celebrities. **LinkedIn FollowFeed `[Verified]` (Mar 2016):** Migrated *away* from push (`62×` storage bloat) to pull-based ALT. | **ADOPT (pull-first hybrid):** Default to fan-out-on-read (indexed Postgres `listings` + `follows`, short Redis cache). Precompute Redis slices only for active hot hubs/power users. | `> 100K` users or sustained feed read p99 `> 250ms`. |
| **Media Upload & Processing Pipeline** | **Instagram `[Generalization]`:** Pre-signed direct object uploads + async resize/compression workers. | **ADOPT (lightweight):** Client-side WebP/AVIF compression (`~200 KB` target) + Worker-signed direct R2 upload. **SKIP** video transcoding farms. | Paid tier when video clips are enabled. |
| **Real-Time DMs (MQTT / WebSockets)** | **Meta `[Verified]`:** MQTT for Messenger & Instagram desktop/web messaging over WebSockets. | **ADOPT (managed WS):** Supabase Realtime WebSockets (`messages`, `comments`, `post_reactions`) + `useOptimistic`. **SKIP** self-hosted MQTT brokers. | `> 500` peak concurrent WebSockets (upgrade first) or `> 100K` users. |
| **Espresso Document Store** | **LinkedIn `[Verified]`:** Distributed doc DB with doc-group ACID & Lucene local indexes for Profiles/InMail. | **ADOPT (logical):** Postgres `jsonb` columns (already used for `rhythm_json`, `roles_json`, `links_json`) + optional Atlas M0 for churny docs. **SKIP** Espresso cluster. | `> 512 MB` non-relational doc churn. |
| **Voldemort -> Venice (Derived KV)** | **LinkedIn `[Verified]`:** Unified batch + Kafka streaming to serve offline ML features/recommendations. | **ADOPT (pattern):** Store derived snapshots (`impact_score`, trending hubs, `pgvector` embeddings) in Postgres/Redis refreshed by Cron Triggers. **SKIP** Venice/Kafka. | `> 100K` users needing online ML feature stores. |
| **Apache Pinot (Real-Time OLAP)** | **LinkedIn `[Verified]`:** Sub-second analytics (*Who Viewed My Profile*, feed metrics). | **ADOPT (lightweight):** Existing atomic trigger counters + materialized rollup table for 14-week Heatmap & Private Conversion Funnel. **SKIP** Pinot/ClickHouse. | `> 100K` users or heavy analytical ad-hoc queries. |
| **Galene (Search over Economic Graph)** | **LinkedIn `[Verified]`:** Lucene search separating retrieval infra from ML relevance ranking. | **ADOPT (pattern):** Separate candidate retrieval (Postgres `tsvector` + `pgvector` cosine) from deterministic ranking (`src/lib/engine.ts` + RRF). **SKIP** Elasticsearch/OpenSearch. | `> 100K` listings or PG FTS p95 `> 200ms`. |
| **Economic Graph (LIquid + Data Realm)** | **LinkedIn `[Verified]`:** Members/skills/companies/schools graph + privacy-compliant read layer. | **ADOPT (domain model):** XYERO's **Builder Graph** (`profiles <-> skills <-> listings #XY- <-> hubs <-> events <-> proof_badges`). Enforce PII stripping inside DB views. **SKIP** LIquid DB. | `> 100K` users with complex graph traversals. |
| **Trust, Verification & Anti-Spam Inbox** | **LinkedIn `[Verified]`:** Work email verification, CLEAR ID checks, Message Requests, velocity caps, lazy-loaded per-user inbox search. | **ADOPT:** Edu/work email badges + GitHub/ORCID/PR proof links + existing `0.5×` anti-gaming dampening + Redis sliding-window rate limits + lazy active-thread inbox search. **SKIP** paid gov-ID vendors (CLEAR/Persona). | Post-revenue enterprise trust tier. |
| **Cold-Start & Retention (PYMK)** | **LinkedIn `[Verified]`:** Bootstraps from explicit skills/org/school attributes; down-ranks viewed-but-ignored suggestions. | **ADOPT:** Bootstrap `Mind Match`/`Explore` from explicit skills, domain, campus scope (`Local`/`Global`), and `Daily Rhythm`; persist dismiss signals to down-rank stale candidates. | Continuously refined with usage data. |

---

## 4. XYERO Free-Tier Multi-Database Architecture

### 4.1 High-Level System Architecture

```mermaid
flowchart TB
    Client["Web / PWA Client (React 19 + Liquid Glass + WebP Compress)"]

    subgraph Edge["Cloudflare Edge ($0/mo)"]
        Assets["CF Static Assets (Unlimited SPA Requests)"]
        CDN["CF CDN + Cache (Custom Domain for R2)"]
        Worker["CF Worker + Hono v5 (API Gateway, Auth Check, Zod)"]
        Queues["CF Queues (10K ops/day Batched Events)"]
        Cron["CF Cron Trigger (Keep-Alive & Derived Rollups)"]
        DO["Optional Durable Object (Persistent Mongo Socket)"]
        R2["Cloudflare R2 (10 GB, $0 Egress Media)"]
    end

    subgraph Data["Multi-Database & Realtime Tier ($0/mo)"]
        Supabase["Supabase Postgres (500 MB) + Auth + pgvector (384-dim)"]
        Realtime["Supabase Realtime WS (200 conn, 2M msgs/mo)"]
        Upstash["Upstash Redis (500K cmds/mo, 250 MB)"]
        Mongo["MongoDB Atlas M0 (512 MB, 100 ops/sec Optional)"]
    end

    subgraph Ops["Email & Observability ($0/mo)"]
        Resend["Resend (3K/mo, 100/day hard cap)"]
        Sentry["Sentry Dev (5K errors/mo)"]
        CFWA["CF Web Analytics (Unlimited)"]
    end

    Client -->|"HTML/JS/CSS"| Assets
    Client -->|"Images/Avatars"| CDN
    CDN --> R2
    Client -->|"REST /api/*"| Worker
    Client -.->|"WebSocket Subscriptions"| Realtime
    Client -.->|"Direct Upload (Pre-Signed URL)"| R2

    Worker -->|"Cache-Aside / Rate-Limit"| Upstash
    Worker -->|"PostgREST / RPC + JWT"| Supabase
    Worker -->|"Batch Async Events"| Queues
    Worker -->|"Optional Flexible Docs"| DO
    DO -->|"Wire Protocol (maxPoolSize: 1)"| Mongo
    Queues -->|"Consumer Batch"| Worker
    Cron -->|"Anti-Pause Ping & Rollups"| Supabase

    Supabase --- Realtime
    Worker -->|"Auth / Digest Emails"| Resend
    Client --> Sentry
    Client --> CFWA
```

> [!WARNING]
> **MongoDB Atlas M0 Data API Deprecation & Cloudflare Workers TCP Caveat (`#8`):**  
> The MongoDB Atlas Data API & App Services reached **EOL on September 30, 2025** (`data.mongodb-api.com` is dead — remove the legacy `# MONGODB_DATA_API_URL / MONGODB_DATA_API_KEY` comments in `wrangler.toml`). While Cloudflare Workers now supports the native MongoDB Node.js driver via `nodejs_compat` / `nodejs_compat_v2` (default on compatibility date `>= 2026-08-04`), ephemeral isolates incur **~300 ms** cold TCP/TLS handshakes, Hyperdrive does **not** support the MongoDB wire protocol, and dynamic Worker IPs require `0.0.0.0/0` network access paired with strong TLS + SCRAM auth and `maxPoolSize: 1`.  
> **Safe Connection Pattern:** Route MongoDB exclusively through either **(a) a Cloudflare Durable Object** maintaining a persistent socket (preferred on Cloudflare), or **(b) a lightweight external REST/Node proxy** (e.g., RESTHeart on a free/low-cost container). **Fallback:** Keep Atlas M0 optional at Stage 0 — if omitted during MVP launch, store `drafts` and `activity_logs` in Postgres `jsonb` with a clean repository interface (`src/lib/docStore.ts`) so M0 can plug in later with zero frontend changes.

### 4.2 Critical Request Sequence: Optimistic Mutation + Rate Limit + Realtime + Queue

```mermaid
sequenceDiagram
    actor User
    participant UI as React 19 UI (useOptimistic)
    participant Worker as CF Worker (Hono v5)
    participant Redis as Upstash Redis
    participant PG as Supabase Postgres
    participant RT as Supabase Realtime WS
    participant Q as CF Queues

    User->>UI: Submit Comment / Reaction (client_id UUID)
    UI->>UI: Optimistically render item immediately
    UI->>Worker: POST /api/comments (Bearer JWT + client_id)
    Worker->>Redis: Sliding-window rate limit check (1 cmd)
    alt Rate limit exceeded
        Redis-->>Worker: 429 Deny
        Worker-->>UI: 429 Too Many Requests
        UI->>UI: Roll back optimistic item + show toast
    else Allowed
        Worker->>PG: Verify JWT (/auth/v1/user) & INSERT (ignore-duplicates on client_id)
        PG-->>Worker: Persisted row + trigger updates listings.comments_count
        Worker->>Redis: Invalidate hot feed/comment slice key (TTL cache)
        Worker->>Q: Enqueue batched notification event (when >= 10 or flush)
        Worker-->>UI: 201 Created (canonical row)
        PG-->>RT: Postgres Changes broadcast (comments table)
        RT-->>UI: Reconcile live row across other active tabs
    end
```

### 4.3 Edge Routing Rules (Free-Tier Conservation)

- **Cloudflare Static Assets (`./dist`)** serves every SPA route (`not_found_handling = "single-page-application"`). HTML/JS/CSS page loads consume **zero** of the 100,000/day Worker invocation quota (`#7`, `#8`).
- **Cloudflare R2** sits behind a custom domain (e.g., `media.<domain>`) with long-lived immutable `Cache-Control: public, max-age=31536000, immutable` headers so Cloudflare CDN absorbs repeat reads before they count against R2's 10M/mo Class B reads (`#8`).
- **Cloudflare KV** is strictly restricted to near-static config/feature flags (`maintenance_mode`, domain taxonomy, announcement banner) because of its **hard 1,000 writes/day cap** (`#8`). Never store sessions, rate limits, or feed caches in KV.

---

## 5. Data Ownership Matrix

This matrix honors every pre-existing Supabase **`text` PK** documented in `#7` and prevents split-brain writes by assigning exactly **one authoritative owner** per entity.

### 5.1 Relational & Graph Truth — Supabase PostgreSQL (500 MB Free)

| Table / View | PK / Key Constraint (`#7`) | Owner | Why Postgres Owns It |
|---|---|---|---|
| `public.users` | `id text PK` (pre-existing, 32 seed rows) | Supabase | Core identity anchor referenced by all FKs; synced to Supabase Auth UUIDs via `text` cast. |
| `public.talent_profiles` | `id text PK` | Supabase | ACID profile record, `skills`, `domain`, `campus`, `timezone`, `hours_per_week`, `verified`, `impact_score`, `shipped_count`, `rhythm_json jsonb`. |
| `public.listings` | `id text PK`, `project_pid`, idx `(created_at desc)`, `(domain_topic, status)` | Supabase | Pull-first single source of truth for posts/projects + atomic counter columns (`likes_count`, `comments_count`, `reshares_count`, `saves_count`). |
| `public.outreach` | `id text PK`, `sender_id`, `recipient_id`, `status` (`'accepted'`) | Supabase | Consent gate for dual-lane inbox; enforced by RLS before `messages` can be created/read. |
| `public.post_reactions` | `id uuid PK`, `listing_id text FK`, `user_id text FK`, `unique (listing_id, user_id, reaction)` | Supabase | Atomic counter sync trigger `fn_sync_listing_reaction_count`; Realtime-enabled. |
| `public.post_reshares` | `id uuid PK`, `listing_id text FK`, `user_id text FK`, `unique (listing_id, user_id)` | Supabase | Atomic trigger `fn_sync_listing_reshare_count`. |
| `public.saved_items` | `id uuid PK`, `user_id text FK`, `(target_type, target_id text)` | Supabase | Atomic trigger `fn_sync_listing_save_count`. |
| `public.comments` | `id text PK` (`gen_random_uuid()::text`), `client_id text unique`, `parent_id text FK` | Supabase | Idempotent optimistic writes, 2-level thread constraint, trigger `fn_sync_listing_comment_count`, Realtime-enabled. |
| `public.comment_reactions` | `id uuid PK`, `comment_id text FK`, `user_id text FK`, `unique (comment_id, user_id, emoji)` | Supabase | Relational integrity + fast per-comment aggregation. |
| `public.follows` | Composite PK `(follower_id text, following_id text)`, `check (<>)` | Supabase | Social graph edge (`TAO` pattern) for `Following` feed & `In-Network` comment sorting. |
| `public.project_applications` | `id text PK`, `listing_id text FK`, `applicant_id text FK`, `unique (listing_id, applicant_id, role_name)` | Supabase | Transactional status workflow (`New Applications` -> `Shortlisted` -> `Accepted` / `Declined`) + `filled` increment. |
| `public.messages` | `id text PK`, `outreach_id text FK`, `sender_id text FK`, `body <= 2000` | Supabase | Consent-gated DM history, RLS join to `outreach.status = 'accepted'`, Realtime-enabled. |
| `public.hubs` / `public.hub_members` | `hubs.id text PK`; composite PK `(hub_id text, user_id text)` | Supabase | Anchor hub graph & membership counts for `Explore` and `Hub League`. |
| `public.events` | `id text PK`, `related_listing_id text nullable FK` | Supabase | Structured hackathons/competitions/meetups with campus scope. |
| `public.notifications` | `id uuid PK`, `user_id text FK` | Supabase | Typed inbox/application/project/wellbeing notifications with `unread` flag. |
| `public.proof_badges` | `id uuid PK`, `user_id text FK`, `unique (user_id, code)` | Supabase | Server-minted merit badges linked to `#XY-` PIDs / PRs. |
| `public.blocks` / `public.reports` / `public.contacts` | Referenced in migration comments (`#7`) | Supabase | Hard safety/privacy enforcement inside RLS policies (never client-only!). |
| `public.profile_embeddings` *(New)* | `profile_id text PK FK -> talent_profiles(id)`, `embedding vector(384)` | Supabase (`pgvector`) | HNSW-indexed semantic vectors (384-dim to stay inside 500 MB free DB; ~40 MB for 10K users `#8`). |
| `public.public_listings` / `public.public_talent_profiles` / `public.public_profiles` | Read views (`security_invoker` / explicit non-PII columns) | Supabase | **Must drop `owner_email` and `email` from view definitions** (fixes PII leak in `#7`). |

> **Schema Hygiene Note (`#7`):** Existing migrations mix `uuid` PKs (newer join/notification tables) and `text` PKs (legacy tables + `comments`, `messages`, `project_applications`, `hubs`, `events`). Keep `text` on all FKs referencing legacy `text` PKs (`gen_random_uuid()::text` default). Use Postgres **UUID v7 / ULID** (encoded as `text`) for future append-only tables to preserve B-tree insert locality without breaking existing FKs.

### 5.2 Flexible Docs, Ephemeral State, Media & Config

| Store | Collections / Keys / Buckets | Data Purpose & Rationale |
|---|---|---|
| **MongoDB Atlas M0** *(512 MB, Optional Stage 0 via Durable Object / REST Proxy)* | `activity_logs`, `post_drafts`, `rich_cards`, `archived_threads`, `wellbeing_sessions`, `match_traces` | High-churn, schema-flexible JSON documents & audit traces that would bloat Postgres's 500 MB quota or trigger excessive MVCC dead-tuple churn. Capped at 100 ops/sec (`#8`). |
| **Upstash Redis** *(500K cmds/mo, 250 MB)* | `feed:{tab}:{domain}:{page}` (TTL 60–120s), `profile:hot:{id}` (TTL 300s), `unread:{uid}` (INCR/DECR), `rl:{uid}:{action}` (sliding window), `lease:{key}` (single-flight 10s lock), `presence:{uid}` (TTL 90s) | Low-latency cache-aside (with lease-like miss protection inspired by Meta NSDI `#9`), server-side anti-spam limits, and hot counters without touching Postgres. |
| **Cloudflare R2** *(10 GB, $0 egress)* | `avatars/{uid}/{hash}.webp`, `covers/{pid}/{hash}.webp`, `attachments/{thread_id}/{uuid}.{ext}` | All binary media compressed client-side (`<= 100 KB` avatar, `<= 200 KB` cover). Zero images in Supabase Storage (`#8`). |
| **Cloudflare KV** *(1 GB, **1K writes/day**)* | `cfg:maintenance_mode`, `cfg:domains_taxonomy`, `cfg:feature_flags` | Read-heavy, rarely updated global config only (`#8`). |
| **Cloudflare Queues** *(10K ops/day free)* | `xyero-events` (batched JSON arrays `<= 64 KB`) | Async fan-out of notification records, embedding refresh jobs, and batched telemetry writes to MongoDB M0 / Postgres rollups. |

---

## 6. Feed Fan-Out & Mind Match Hybrid Search Architecture

### 6.1 Pull-First Hybrid Feed Fan-Out

Following **LinkedIn FollowFeed's lesson** (avoiding `62×` push fan-out storage bloat) and **Instagram's pragmatic caching** (`#9`), XYERO uses a **pull-first hybrid model**:

1. **Write path (O(1)):** Publishing a listing inserts **one** row into `public.listings`, enqueues an async embedding refresh (batched), and invalidates only the relevant `feed:{tab}:{domain}:p0` cache key in Upstash Redis.
2. **Read path (`For You` / `Following` / `Projects`):**
   - Check Upstash Redis for a slim, gzipped page slice (`4 KB` avg JSON DTO `#8`) using a short TTL (`60–120s`) + a `10s` single-flight `lease:{key}` token (`SET NX EX 10`) on cache miss to prevent thundering herds (`#9`).
   - On cache miss, execute a single indexed Postgres query (`listings` joined with `follows` for `Following`, filtered by `domain_topic` and excluding `blocks` via `NOT EXISTS`).
   - Hydrate viewer-specific state (`liked`, `saved`, `reshared`) in **one** batched `IN (...)` query — never N+1.
3. **Future Push Promotion (>100K users only):** Add Redis sorted-set inbox timelines (`timeline:{uid}`) only for highly active users with `> 100` follows; keep high-follower/hub accounts on the pull path.

### 6.2 Mind Match Hybrid Search (Deterministic + `pgvector` RRF)

XYERO separates **candidate retrieval** from **explainable ranking** (LinkedIn *Galene* pattern `#9`):

```mermaid
flowchart LR
    Prompt["User Prompt (Natural Language)"] --> Parse["Constraint Extractor (Must / Pref Chips)"]
    Parse --> Gate["Hard Gates (domain, mode, availability, NOT blocked)"]
    Gate --> Lex["Lexical Retrieval (Postgres GIN tsvector + skills)"]
    Gate --> Vec["Semantic Retrieval (pgvector 384-dim HNSW Cosine)"]
    Lex --> RRF["Reciprocal Rank Fusion (k = 60)"]
    Vec --> RRF
    RRF --> Score["Deterministic 6-Factor Ranker (engine.ts)"]
    Score --> Trace["4-Step Execution Trace + 0.00% Gender Delta"]
```

- **Vector Budget Discipline (`#8`):** Use **384-dim embeddings** (`float32` or `halfvec`) in `pgvector` — `10,000` indexed profiles ≈ **40 MB**. **Do NOT use 1536-dim embeddings** on Supabase Free (`10K` rows ≈ `120–150 MB`, starving relational tables).
- **Reciprocal Rank Fusion (RRF):** Combine lexical rank `r_lex` and semantic rank `r_vec` into a single candidate pool before applying deterministic weights:
  $$\text{RRF}(d) = \frac{1}{60 + r_{\text{lex}}(d)} + \frac{1}{60 + r_{\text{vec}}(d)}$$
- **Deterministic 6-Factor Rerank (`src/lib/engine.ts` `#7`):**
  - `Skills 40% + Domain 15% + Proof 15% + Interests 15% + Availability 10% + Mode 5%`
  - Protected attributes (e.g., gender) are **never** passed into embeddings, RRF, or factor weights (`0.00%` counterfactual delta).
  - Dismissed/ignored suggestions are persisted and down-ranked (LinkedIn PYMK negative-feedback loop `#9`).
- **Day-1 Cold Start:** New users with zero interaction history receive immediate matches from explicit `skills`, `domain`, `campus` (`Local`/`Global`), and `Daily Rhythm` blocks (`#7`, `#9`).

### 6.3 Snapshot Sorting for Comments & Feeds

When a user opens `CommentsSheet` or starts scrolling `HomeFeed`:
- The client captures a **`snapshot_at`** ISO timestamp and cursor `(sort_key, id)`.
- Pagination requests pass `created_at <= snapshot_at` so newly arriving Realtime comments or posts never shift indices, duplicate rows, or cause layout jumps. New arrivals display as a non-intrusive *"N new replies"* pill (`#7`).

---

## 7. Messaging, Notifications, Comments & Anti-Spam Design

### 7.1 Dual-Lane Consent Inbox (`Requests` vs `Team Chats`)

- **Strict state machine:** `outreach.status` flows `pending -> accepted | declined | blocked`.
- **Database-enforced consent gate:** RLS on `public.messages` permits `INSERT` and `SELECT` **only** when the parent `outreach` row has `status = 'accepted'` and `auth.uid()::text IN (sender_id, recipient_id)` (with no active row in `blocks`).
- **Link neutralization:** Unaccepted `Requests` strip or neutralize URLs (`[link removed until accepted]`) server-side in the Worker AND client-side before display (`#7`).
- **Lazy inbox search:** Following LinkedIn's messaging search lesson (`#9`), search uses Postgres `ILIKE` / trigram over **active user threads only** — avoiding expensive always-on global search indices for inactive accounts.
- **Realtime discipline:** Subscribe to Postgres changes on `messages` scoped to the **currently open thread only** (`outreach_id=eq.{id}`). **Disable per-keystroke typing indicators on the free tier** (or debounce to max 1 Broadcast / 5s) to preserve Supabase Realtime's 2M messages/mo quota (`#8`).

### 7.2 Two-Level Normalized Comments (`CommentsSheet`)

- **Schema:** Single self-referencing table `public.comments` (`parent_id text FK -> comments(id)`).
- **2-level cap enforced at the DB / Worker layer:** A reply to a reply attaches to the root comment's `parent_id` and records `@handle` in `reply_to_handle` — eliminating arbitrary recursive CTEs and keeping mobile indentation clean (`#7`).
- **Optimistic idempotency:** Every client submission generates a UUID `client_id`. The Worker inserts with `Prefer: resolution=ignore-duplicates` on the `unique (client_id)` constraint (`#7`). Network retries return the canonical row without creating duplicate comments or double-incrementing `comments_count`.
- **15-minute inline edit & soft delete:** Edits allowed only when `author_id = auth.uid()::text` AND `now() - created_at <= interval '15 minutes'`. Deletes set `deleted = true` (preserving reply trees and enabling instant Undo).

### 7.3 Server-Side Anti-Spam & Trust Controls

| Layer | Control | Implementation |
|---|---|---|
| **Edge Rate Limiting** | Sliding-window caps per `uid` (and IP on unauth routes) | Upstash Redis: e.g., `10` new collab requests/day (ramp `3/day` for accounts `< 72h` old), `20` comments/10m, `60` reactions/10m, `5` new listings/day. |
| **Merit Dampening** | Existing `computeImpactScore` rule (`#7`) | `0.5×` score dampening when `outreach >= 15 && responseRate < 10%`. |
| **Low-Cost Verification** | Edu/work domain & proof links (`#9`) | Domain-verified email badges + `#XY-XXXXXX` / GitHub / ORCID links minted into `proof_badges` via Worker service role. |
| **Notification Batching** | Prevent Resend `100 emails/day` cliff (`#8`) | In-app `public.notifications` first; bundle email digests (max 1 digest/user/day) and reserve Resend strictly for auth/critical alerts. |

---

## 8. Free-Tier Capacity Math & Bottleneck Analysis

All limits and formulas below are verified directly against `#8` (2025/2026 published quotas).

### 8.1 Explicit Baseline Assumptions

- **DAU / MAU ratio:** `25%` (`1,000 DAU = 4,000 MAU`)
- **Peak concurrency:** `5–10%` of DAU (`1,000 DAU = 50–100` concurrent tabs)
- **API workload:** `25` dynamic API requests / DAU / day; slim gzipped JSON DTO avg **`4 KB`/req** (vs unoptimized `40 req × 15 KB`)
- **Media:** Compressed client-side to WebP/AVIF (`~100 KB`/avatar, `~200 KB`/post image); **0 bytes** in Supabase Storage (100% on R2)
- **Redis discipline:** `15` cmds/DAU/day (rate-limiting mutations + hot-feed cache only; no hot polling)
- **Realtime discipline:** `40` events/DAU/day (no keystroke typing-indicator spam)

### 8.2 Traffic & Realtime Ceilings ($0/mo)

| Resource | Verified Free Quota (`#8`) | Math | Estimated Ceiling |
|---|---|---|---|
| **Resend Email** | `3,000/mo`, **`100/day` hard cap** | `100` signup/auth/alert emails per day | **100 new signups/day** (first launch-day spike risk) |
| **Cloudflare KV** | `100K reads/day`, **`1K writes/day`** | Static config only (never hot state) | Safe if `<= 1K` config updates/day |
| **Upstash Redis** | `500,000 cmds/mo` (`16,667/day` avg) | `16,667 / 30 cmds` (loose) · `16,667 / 15 cmds` (disciplined) | **555 DAU** (`~2,220 MAU`) loose · **1,111 DAU** (`~4,444 MAU`) disciplined |
| **Supabase Egress** | `5 GB/mo` std (`5,242,880 KB / 30 = 174,763 KB/day`) | Unopt: `174,763 / 600 KB` · Opt: `174,763 / 100 KB` | **291 DAU** (`~1,164 MAU`) unopt · **1,748 DAU** (`~6,990 MAU`) opt |
| **Supabase Realtime** | `200` peak concurrent, `2M msgs/mo` (`66,667/day`) | `66,667 / 40 events` · `200 / (0.10 or 0.05)` | **1,667 DAU** (`~6,667 MAU`) msgs · **2,000–4,000 DAU** conn |
| **CF Queues** | `10,000 ops/day` (`~3 ops/msg` = `~3,333 msgs/day`) | Unbatched `3–6` events/DAU/day | **~500–1,000 DAU** unbatched (higher with batching) |
| **CF Workers API** | `100,000 req/day` (Static Assets unlimited) | `100,000 / 25 req` | **4,000 DAU** (`~16,000 MAU`) |

### 8.3 Storage Ceilings ($0/mo)

**Supabase Postgres (`500 MB` total; reserve `100 MB` headroom -> `400 MB` usable, incl. `~2×` index/TOAST overhead):**

| Entity | Row Size (Indexed) | Row Count | Storage Used |
|---|---|---|---|
| Users / Profiles | `~2.0 KB` | `10,000` | `20 MB` |
| `pgvector` Embeddings (`384-dim`) | `~4.0 KB` | `10,000` | `40 MB` *(1536-dim would cost `120–150 MB`!)* |
| Posts / Listings (text + R2 URLs) | `~1.5 KB` | `50,000` | `75 MB` |
| Comments (2-level normalized) | `~0.8 KB` | `150,000` | `120 MB` |
| Likes / Reactions (composite PK) | `~0.25 KB` | `300,000` | `75 MB` |
| DMs / Messages (text) | `~0.7 KB` | `100,000` | `70 MB` |
| **Total Usable Allocated** | — | — | **`400 MB` (`20 + 40 + 75 + 120 + 75 + 70`)** |

**Cloudflare R2 (`10 GB = 10,485,760 KB`):** `5,000` avatars (`100 KB` = `0.5 GB`) + `45,000` post images (`200 KB` = `9.0 GB`) = **`~50,000` total images** (`9.5 GB`). *Video is not viable on the free tier (`10 MB × 1,000 = 10 GB`).*

**MongoDB Atlas M0 (`512 MB` extra, `100 ops/sec`):** Offloads drafts, activity logs, rich-card JSON, and archived threads.

### 8.4 Honest $0/mo Production Envelope & Exact Bottleneck Order

- **Safe, comfortable envelope:** **500–1,000 DAU (~2,000–4,000 MAU)**, **50–100 peak concurrent users**.
- **Hard optimized ceiling:** **1,500–1,700 DAU (~6,000–6,800 MAU)**, **150–180 peak concurrent users**.

**Exact break order under growth (`#8`):**
1. **Resend `100 emails/day`** — breaks on launch day during any signup spike.
2. **Cloudflare KV `1,000 writes/day`** — breaks immediately if misused for sessions/rate limits.
3. **Upstash Redis `500K cmds/mo`** — breaks first under normal growth (`~555–1,111 DAU`).
4. **Supabase `5 GB egress/mo`** — breaks next if payloads aren't slimmed & cached (`291` unopt vs `1,748` opt DAU).
5. **Supabase Realtime `2M msgs/mo` & `200` concurrent** — breaks with chatty typing indicators or `> 150–200` simultaneous tabs.
6. **Cloudflare Queues `10K ops/day`** — breaks at `~3,333` unbatched events/day.
7. **Supabase `500 MB DB` + 7-day auto-pause** — operational risk during quiet weeks (mitigated by CF Cron keep-alive ping, which keeps dev/beta active; paid tier required for guaranteed uptime & backups).
8. **R2 `10 GB storage`** — breaks if images go uncompressed or video is enabled.

---

## 9. Security, RLS Hardening, Privacy, Edge Caching & Observability

### 9.1 Remediation of Audited Vulnerabilities (`#7`)

| Priority | Finding from Codebase Audit (`#7`) | Required Remediation |
|---|---|---|
| **P0 — PII Leak** | `public_listings` exposes `owner_email` and `public_talent_profiles` exposes `email` — stripping happens only in JS (`worker/index.ts` L74/L87, `src/lib/api.ts` L88–103). Any direct anon PostgREST call with `select=*` leaks emails. | Recreate both views **without** `email`/`owner_email` columns inside Postgres (and use `security_invoker = true`). Verify via `curl` with anon key. |
| **P0 — XSS / URL Injection** | `ProjectDetailModal.tsx` L84 renders `href={l.url}` directly without `safeUrl()`. | Wrap all external links with existing `safeUrl()` (`src/lib/engine.ts` L352); reject `javascript:`/`data:` schemes. Add server-side plain-text / tag stripping in Worker `commentSchema`. |
| **P1 — RLS Write Gaps** | `project_applications` lacks `UPDATE`/`DELETE` policies; `comments` `update_own_comments` lets `author_id` mutate `pinned`, `hidden`, `likes_count`, `listing_id`; `read_visible_comments` ignores `blocks`. | Add owner `UPDATE` (status transitions) & applicant `DELETE` (withdraw) on `project_applications`. Add column-guard `BEFORE UPDATE` trigger on `comments` (restrict `pinned` to listing owner, prevent direct `likes_count` edits). Enforce `NOT EXISTS (SELECT 1 FROM blocks ...)` inside `comments` and `messages` RLS. |
| **P1 — Trigger Hygiene** | `security definer` trigger functions lack `set search_path = public`. | Alter all 4 counter sync functions (`fn_sync_listing_*_count`) to include `SET search_path = public`. |
| **P1 — CORS & URL Encoding** | `worker/index.ts` L17 sets `origin: '*'` on `/api/*`; toggle routes don't URL-encode `existing[0].id` or check DELETE response status. | Restrict CORS allowlist to XYERO production/preview origins (`https://*.xyero...`, `http://localhost:5173`). Use `encodeURIComponent()` on PostgREST query IDs and verify `res.ok` on DELETE. |
| **P2 — World-Readable Joins** | `post_reactions`, `post_reshares`, `comment_reactions`, `follows`, `hub_members` use `for select using (true)`. | Acceptable for public graph metadata; restrict private profile fields & DM/application records strictly to participants (`auth.uid()::text`). |
| **P2 — Secrets & Config** | No raw secrets committed; `.env` must remain untracked; legacy `MONGODB_DATA_API_*` comments in `wrangler.toml` reference EOL API. | Store all keys (`SUPABASE_SERVICE_ROLE_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `MONGO_URI`, `RESEND_API_KEY`, `ANTHROPIC_API_KEY`) exclusively via `wrangler secret put` and Supabase secrets. Never print secret values. |

### 9.2 Edge Caching & Observability

- **Cache Policy:**
  - Static SPA assets (`./dist`): hashed filenames, `immutable`, served by CF Static Assets.
  - R2 media: `public, max-age=31536000, immutable` behind custom domain CDN.
  - Public feed API (`/api/feed`, `/api/people`): `Cache-Control: public, s-maxage=30, stale-while-revalidate=60` on unauthenticated views + Redis cache-aside.
  - Private routes (`/api/inbox`, `/api/notifications`): `Cache-Control: private, no-store`.
- **Observability Stack (`$0/mo` `#8`):**
  - **Sentry Dev Free** (`5,000 errors/mo`, `5M spans/mo`, `50 replays/mo`): sample noisy client errors at `0.1` so real production crashes never hit the cap.
  - **Cloudflare Web Analytics** (unlimited, cookieless): track pageviews & Core Web Vitals (LCP/INP/CLS) with zero cookie banner overhead.
  - **Worker Health & Keep-Alive:** `GET /api/health` (`#7`) checked by 1 Sentry uptime monitor + scheduled CF Cron ping to prevent Supabase 7-day idle auto-pause.

---

## 10. Scaling & Cost Upgrade Roadmap ($0 -> $25 -> $100/mo)

Exact pricing and triggers verified against `#8`:

| Stage | Monthly Cost | Upgrades | Exact Trigger | New Capacity Envelope |
|---|---|---|---|---|
| **Stage 0: Bootstrapped** | **$0/mo** | All Free tiers: CF Workers + Static Assets + R2 + Queues, Supabase Free (`pgvector` 384-dim), Upstash Free, optional Atlas M0, Resend Free, Sentry Dev, CF Web Analytics | MVP, closed beta, campus/cohort launch | **500–1,000 DAU** (`2–4K MAU`), `50–100` concurrent, `50K` images |
| **Stage 1: Launch Safety** | **`~$5–$10/mo`** | **CF Workers Paid (`$5/mo`)** (10M req/mo, higher CPU, 1M Queues ops/mo) + **Upstash Pay-As-You-Go** (`$0.20/100K cmds`, `~$1–3/mo`) + optional AWS SES (`$0.10/1K` emails) or wait for Resend Pro | `> 100` signups/day, `> 16.7K` Redis cmds/day, or `> 10K` Queue ops/day | **~1,500–2,000 DAU** (`6–8K MAU`), eliminates KV/Queue/Redis cliffs |
| **Stage 2: Production Ready** | **`~$30–$40/mo`** | Stage 1 + **Supabase Pro (`$25/mo`)**: `8 GB` DB, `250 GB` egress, `100K` MAU, `500` Realtime conn / `5M` msgs, daily backups, **never pauses** + R2 overage (`$0.015/GB-mo`) | `> 5 GB` Postgres egress, `> 200` concurrent Realtime, `> 500 MB` DB, or need zero auto-pause + backups | **~5,000–10,000 DAU** (`20–40K MAU`), `~500` concurrent |
| **Stage 3: Growth Multi-DB** | **`~$60–$100/mo`** | Stage 2 + **MongoDB Atlas Flex (`$8–$30/mo` hard cap)**: `5 GB`, `100` baseline / `500` burst ops/sec + Supabase compute/Realtime bump (`~$15–$25`) + **Resend Pro (`$20/mo`)** or SES + optional **Qdrant Cloud paid** if vectors outgrow Postgres | `> 512 MB` Atlas docs or `> 100` ops/sec, `> 500` concurrent Realtime, `> 100K` emails/mo | **~15,000–30,000 DAU** (`60–120K MAU`), `1,000+` concurrent |

> **Rule of Thumb:** Do **not** deploy Cassandra, Kafka, Neo4j, Pinot, ClickHouse, Elasticsearch/Galene, or self-hosted MQTT until Stage 3+ is saturated (`> 100K` users `#9`).

---

## 11. Concrete Phased Implementation Plan (Mapped to Actual XYERO Files)

| Phase | Goal | Exact Files to Modify / Create | Acceptance Criteria |
|---|---|---|---|
| **Phase 0: Security & Quick Bug Fixes** *(1–2 days)* | Close P0/P1 audit findings (`#7`) and live-data drifts before public launch. | - New SQL migration in `supabase/migrations/` (drop `email`/`owner_email` from `public_listings` & `public_talent_profiles`; `SET search_path = public` on 4 counter triggers; `comments` column-guard trigger + `blocks` RLS; `project_applications` `UPDATE`/`DELETE` policies)<br>- `src/components/ProjectDetailModal.tsx` (wrap `l.url` in `safeUrl()`)<br>- `worker/index.ts` (CORS origin allowlist, `encodeURIComponent`, check DELETE `res.ok`, remove stale `data.mongodb-api` pattern)<br>- `wrangler.toml` (update comments to reflect Data API EOL + Durable Object / optional M0 pattern)<br>- `src/components/MindMatchView.tsx`, `src/components/SavedLibraryModal.tsx`, `src/App.tsx` (fix `SEED_POSTS`, `SEED_PEOPLE`, `commentCounts` drifts) | Anon `select=*` on public views returns zero emails; `safeUrl()` blocks `javascript:` URLs; `MindMatchView` & `SavedLibraryModal` reflect live merged state. |
| **Phase 1: Auth & Write Wiring** *(3–5 days)* | Replace `localStorage`-only writes with authenticated Supabase/Worker persistence. | - `src/lib/supabase.ts` (enable Auth session helpers: Magic Link / OAuth)<br>- New `src/components/AuthModal.tsx` (login/signup + edu/work domain badge flow)<br>- `src/lib/api.ts` & `src/hooks/useBackendData.ts` (wire mutations for reactions, reshares, saves, comments, posts, applications, messages, invites, blocks, reports)<br>- `worker/index.ts` (add `POST /api/listings`, `POST /api/applications`, `PATCH /api/applications/:id`, `POST /api/outreach`, `POST /api/messages` with link neutralization) | End-to-end persistence across browser reloads; unaccepted `Requests` cannot insert into `messages`; optimistic `client_id` deduplicates retries. |
| **Phase 2: Redis, R2 & Queues** *(3–4 days)* | Add free-tier caching, rate limiting, direct media uploads, and batched async events. | - New `worker/lib/redis.ts` (Upstash REST client: cache-aside + `10s` single-flight lease + sliding-window rate limiter)<br>- New `worker/lib/r2.ts` (pre-signed direct upload endpoint `POST /api/media/presign`)<br>- Client WebP/AVIF compression helper (`src/lib/media.ts`)<br>- `worker/index.ts` (integrate rate limits, hot feed cache, `queue()` producer + batched consumer)<br>- `wrangler.toml` (add R2 bucket binding, Queue producer/consumer, Cron keep-alive schedule) | Zero images hit Supabase Storage; repeat `/api/feed` reads hit Redis; spammy collab requests return `429`; Cron keeps Supabase from 7-day auto-pause. |
| **Phase 3: Mind Match `pgvector` Hybrid Search** *(3–5 days)* | Upgrade `Mind Match` with semantic recall while preserving deterministic explainability. | - New SQL migration in `supabase/migrations/` (`CREATE EXTENSION IF NOT EXISTS vector`, `public.profile_embeddings` with `vector(384)` + HNSW index, `match_profiles_hybrid` RPC combining `tsvector` + cosine RRF)<br>- `src/lib/engine.ts` (blend RRF candidate list into 6-factor deterministic ranker; persist dismiss feedback)<br>- `worker/index.ts` (batch embedding refresh via Queue consumer) | `Mind Match` returns semantically relevant teammates even on synonym queries while maintaining `0.00%` counterfactual gender delta and full 4-step Execution Trace. |
| **Phase 4: Optional MongoDB Atlas M0 + Observability** *(2–3 days)* | Enable flexible doc offload safely and lock in Stage-0 telemetry. | - New `src/lib/docStore.ts` (clean adapter supporting Postgres `jsonb` fallback or Atlas M0 via Durable Object / REST proxy)<br>- Optional `worker/do/MongoProxyDO.ts` (persistent socket, `maxPoolSize: 1`)<br>- `src/main.tsx` & `worker/index.ts` (Sentry Dev Free with `0.1` client sampling + CF Web Analytics snippet)<br>- `package.json` (remove unused legacy `express`, `@types/express`, `@google/genai` dependencies `#7`) | Atlas M0 plugs in cleanly with zero Data API calls; errors captured in Sentry within `5K/mo`; dead dependencies pruned. |
