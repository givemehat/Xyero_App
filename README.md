# XYERO — Liquid Glass Collaboration OS

**Discover. Connect. Build.**

XYERO is a multi-domain teammate discovery and collaboration OS designed for students, developers, researchers, gamers, and athletes. It pairs an **Obsidian Dark / Architectural Light Liquid Glass** interface with deterministic explainable matching, virtualized threaded comments, consent-gated team messaging, proof-linked badges, and digital wellbeing controls.

---

## Core Features

- **Builder Feed (`HomeFeed`)** — Window-virtualized stream (`@tanstack/react-virtual`) with `For You` / `Following` / `Projects` tabs, domain chip filters, `4+1` action bar, quick reaction popover, `Share → Check` icon morph, and zero-CLS media bounds.
- **Mind Match Hybrid (`MindMatchView`)** — Deterministic, explainable teammate matching with a live thinking status orb (`MatchThinkingOrb`), expandable 4-step **Execution Trace** (`Intent parsed` → `Human-in-the-loop hard filters` → `Merit scoring & fairness check` → `Schedule overlap alignment`), animated `Must`/`Pref` constraint chips, weight presets, and `0.00%` counterfactual gender delta.
- **Explore Hubs (`ExploreView`)** — Asymmetric Bento Anchor Hub discovery, `Local` / `Global` scope switcher, upcoming sprints, open project marketplace, and a keyboard-accessible categorized autocomplete combobox with animated clear button.
- **Collaboration Inbox (`InboxView`)** — Dual-lane consent-gated inbox isolating unsolicited `Requests` (link-neutralized anti-spam shield) from active `Team Chats`. Mobile chats portal full-screen (`h-dvh`) with a single-row header and `visualViewport`-pinned composer.
- **Virtualized Comments Drawer (`CommentsSheet`)** — Built on `@base-ui/react/drawer` with two mobile detents (`0.65` / `0.92`) and a `440px` desktop slide-over, 2-level capped nesting with `−/+` collapse toggles, snapshot sorting (`Top`, `Newest`, `In-Network`), React 19 `useOptimistic`, `@mention` combobox, lazy Frimousse emoji picker, inline editing, soft delete with Undo, Pin/Report/Block, and `DOMPurify` sanitization.
- **Profile & Analytics (`ProfileView`)** — Daily Rhythm schedule blocks, 4-up tabular KPI strip, interactive 14-week Activity Streak heatmap with day labels & spring tooltips, interactive Private Conversion Funnel (`% of prev` retention on hover), dual-segment Wellbeing Monitor, Anti-Gaming Impact Model, verified Proof Badge medallions, Markdown profile card export, and a semantic **Hub League** data table.
- **Global Command Palette (`⌘K` / `Ctrl+K`)** — Instant keyboard-driven navigation across views, quick actions (`Create post`, `Toggle theme`, `Settings`, `8h wellbeing nudge`), builders, and `#XY-` projects.
- **Liquid Glass Dock (`LiquidDock`)** — Unified 5-slot thumb-zone `<nav>` (`Home`, `Explore`, `Match`, `Inbox`, `Profile`) with `aria-current="page"`, shared-element `layoutId` pill, directional scroll hysteresis, focus-reveal expansion, and progressive bottom scroll-edge blur scrim.

---

## Design & Engineering Highlights

- **Dual Verified Themes** — Anti-halation **Obsidian Dark** (`#0B0E14` / `#131823` / `#1C2333`) and **Architectural Light** (`#F5F7FA` / `#FFFFFF` / `#EEF2F7`) backed by OKLCH semantic tokens with sRGB fallbacks and WCAG 2.2 AA contrast.
- **Glass Discipline & Accessibility** — Translucency restricted strictly to floating control chrome (alpha floors `0.78` Light / `0.85` Dark, blur `≤12px`), while feed and card surfaces stay opaque. Supports `prefers-reduced-transparency`, `prefers-contrast: more`, `forced-colors: active`, `prefers-reduced-motion`, plus an in-app Glass Intensity selector (`Clear`, `Balanced`, `Frosted`, `Solid`) and Battery Saver `SpringSwitch`.
- **Unified Motion System** — Powered by `motion` (`LazyMotion` `domMax`) with shared `--motion-*` tokens and asymmetric open/close durations (`220ms` open / `140–160ms` close), plus `ola` (`749 B` gzip) for smooth interruptible numerical counters.
- **Selective WebGL Shader** — `@paper-design/shaders-react` (`MeshGradient`) is lazy-loaded into its own `vendor-shaders` chunk solely on the desktop Mind Match card, with WebGL probing, `ErrorBoundary` CSS fallback, `IntersectionObserver` + `visibilitychange` pausing, and automatic disable under Battery Saver or reduced motion.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19, TypeScript 7, Vite 8 |
| Styling | Tailwind CSS v4, self-hosted `@fontsource-variable/*` (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`) |
| Motion & Counters | `motion` (`LazyMotion` `domMax`), `ola` |
| Primitives & Virtualization | `@base-ui/react`, `@tanstack/react-virtual`, `lucide-react` |
| Shaders & Rich Input | `@paper-design/shaders-react`, `frimousse`, `dompurify` |
| Testing | Node native test runner via `tsx` |

---

## Project Structure

```text
src/
├── App.tsx                       # App shell, routing, state persistence, CommandPalette wiring
├── index.css                     # OKLCH tokens, Liquid Glass recipes, --motion-* scale
├── main.tsx                      # React root + LazyMotion (domMax) strict provider
├── types.ts                      # Domain models & preferences types
├── data/seed.ts                  # Seed posts, builders, hubs, events, badges, comments
├── hooks/useVisualViewportInset.ts
├── lib/
│   ├── engine.ts                 # Hybrid matching, overlap, impact score, funnel, wellbeing logic
│   ├── engine.test.ts            # Engine unit tests (8 tests)
│   ├── comments.ts               # Normalized tree flattening, snapshot sorting, sanitization
│   └── comments.test.ts          # Comments unit tests (6 tests)
└── components/
    ├── HomeFeed.tsx
    ├── MindMatchView.tsx
    ├── ExploreView.tsx
    ├── InboxView.tsx
    ├── ProfileView.tsx
    ├── CommentsSheet.tsx
    ├── CommandPalette.tsx        # Global ⌘K / Ctrl+K command palette
    ├── LiquidDock.tsx            # 5-slot floating glass bottom nav / desktop rail
    ├── LiquidUI.tsx              # GlassSheet, SegmentedTabs, OverlapAvatar, ToastNotice, XyeroLogo
    ├── MotionPrimitives.tsx      # AnimatedNumber (ola), AnimatedBar, MatchPipelineTrace
    ├── InteractivePrimitives.tsx # KineticHeading, SpotlightCard, SpringSwitch, MatchThinkingOrb, KpiStatCard
    ├── AnalyticsCharts.tsx       # InteractiveActivityHeatmap, InteractiveFunnelChart, WellbeingSparkBar
    ├── ShaderBackdrop.tsx        # Lazy WebGL MeshGradient with full fallbacks
    ├── ProofBadge.tsx
    └── modals/                   # Lazy-split modal dialogs & emoji picker
```

---

## Getting Started

**Prerequisites:** Node.js 20+ and npm.

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Configure environment variables if using server-side Gemini integration
cp .env.example .env

# 3. Start the dev server (http://localhost:3000)
npm run dev
```

### Scripts & Verification

```bash
# Typecheck
npm run lint

# Run unit tests (14/14 passing)
npx tsx --test src/lib/engine.test.ts src/lib/comments.test.ts

# Build for production
npm run build

# Analyze bundle chunks (generates dist/stats.html)
ANALYZE=true npm run build

# Preview production build
npm run preview
```

---

## License

Private repository — all rights reserved unless otherwise specified by the repository owner.
