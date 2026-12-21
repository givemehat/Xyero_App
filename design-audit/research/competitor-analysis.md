# XYRO Product & Competitor Research

## 1. Product Identity Analysis (Real Codebase Features)

XYRO is a **multi-domain builder collaboration OS** for students, engineers, researchers, designers, esports rosters, and athletes. From inspecting `src/types.ts`, `src/data/seed.ts`, and `src/lib/engine.ts`, its genuine product differentiators are:

1. **Permanent Project IDs (`#XY-XXXXXX`)** tying posts, applications, invites, badges, and threads to real collaborative artifacts — not ephemeral status updates.
2. **Explainable Merit-Only Mind Match** (`engine.ts`: Skills 40%, Domain 15%, Proof 15%, Interests 15%, Availability 10%, Mode 5%, verified `0.00%` counterfactual gender delta) with hard (`Must`) vs. soft (`Pref`) constraint toggles.
3. **Time-Boxed Dynamic Identity (`Daily Rhythm`)** replacing static job-title bios with human windows (Student 9–5, Athlete 5–7, Researcher 9–11) and schedule overlap scoring.
4. **Dual-Lane Consent-Gated Inbox** isolating inbound invites/applications and link-stripped stranger requests from active squad threads.
5. **Proof-Linked Badges & Anti-Gaming Impact Score** tying reputation to shipped builds, verified PRs, and positive reply rates (with 0.5× spam dampening).
6. **Non-Coercive Digital Wellbeing** separating active Building minutes from passive Scrolling minutes.

### Product Experience Map
- **Home (`Builder Feed`)** → *Editorial activity stream*: What are people shipping or recruiting for right now? Social + collaborative updates separated cleanly by hairline rules.
- **Explore (`Explore Index`)** → *Discovery environment*: Jump across **Anchor Hubs** (communities), **Events & Sprints** (deadlines/calendars), **Open Builds** (compact marketplace index), and **Connections / Builders** (directory with clear rhythm windows). Differentiated by entity type — never identical card grids.
- **Match (`Mind Match` & `Team Discovery`)** → *Precision collaboration workbench*: Search by natural intent or browse **Teams** as structured **Mission Manifests** (objectives, lead, filled vs. open role slots, commitment, deadline) and **People** as **Builder Dossiers** with 24-hour visual schedule overlap bands.
- **Inbox (`Collaboration Inbox`)** → *Consent-gated communication*: Requests & applications strictly separated from active Squad Chats.
- **Profile** → *Builder Monograph*: Dynamic Daily Rhythm timeline, Activity Streak, Proof Badges, Private Conversion Funnel, and portable `.md` card export.

## 2. Competitor Benchmarks (Shipped Real Products)

| Platform | Pattern Worth Adopting | Anti-Pattern to Reject |
|---|---|---|
| **Linear** | Crisp typographic density, hairline-separated rows, monospaced issue IDs (`#XY-482910`), restrained single accent | Over-cold enterprise feel for campus/esports/design builders |
| **Are.na** | Calm editorial index rhythm, zero card-soup, content-first framing | Sparse workflow affordances for team applications |
| **Read.cv / GitHub** | Monograph-style builder profile, chronological proof log, clean contribution heatmap | Passive profile wall with no reciprocal team matching loop |
| **Threads / Bluesky** | Borderless hairline-separated feed stream, native feel, anti-spam message requests | Algorithmic engagement bait |
| **Discord** | Role clarity inside squads, fast thread switching | Cluttered multi-column chrome on mobile |
| **LinkedIn** | Structured role slots & verified credential proofs | Heavy card boxes, corporate noise, cold-DM spam |

## 3. Core Audit Findings

### UI Audit (`ui-audit.md`)
- **Generic AI Signature Detected**: Indigo/purple primary buttons (`#4F46E5` / `#818CF8`), ambient floating radial gradient orbs behind everything, identical `rounded-[20px] border` boxes wrapped around every post, hub, team, profile block, and right-rail widget ("box-inside-box-inside-box").
- **Entity Sameness**: Hubs, Events, Teams, Projects, and People all shared the same rounded bordered rectangle anatomy.
- **Dead Space**: Explore's hero hub card stretched across 2 columns on desktop with ~60% empty black center; Mind Match `Teams` tab rendered a single tiny card floating in void.

### UX Audit (`ux-audit.md`)
- **Team Discovery Gap**: `Teams` inside Mind Match lacked mission objectives, open vs. filled role slot visualization, team lead identity, deadline (`dueDays`), commitment (`hrs/wk`), and direct `Apply` action.
- **Explore vs. Connections Differentiation**: `Explore` mixed Hubs, Events, Projects, and People into one long vertical page of uniform boxes instead of giving users clear browsing modes (`All Index`, `Hubs`, `Open Teams`, `People & Connections`).
- **Mobile Query Truncation**: Prefilled natural-language query in `Mind Match` clipped mid-word (`"teammat"`) inside a single-line input on `390px` mobile.
- **Profile Alignment**: `Activity Streak` legend aligned awkwardly far right, and `Daily Rhythm` boxed sub-items inside an outer box.
