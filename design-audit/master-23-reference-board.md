# XYERO — Master 23-Reference Design & Engineering Board

Preserves XYERO's **Obsidian Dark (`#0B0E14` / `#131823` / `#1C2333`) & Architectural Light (`#F5F7FA` / `#FFFFFF` / `#EEF2F7`) Liquid Glass** identity while synthesizing the strongest production-ready patterns from all 14 GitHub repositories and 9 UI reference websites.

---

## 1. Extracted Patterns Mapping (20 Concrete Patterns)

| # | Pattern | Reference Source | Why Effective | XYERO Target Surface | Implementation | Perf / A11y Note |
|---|---|---|---|---|---|---|
| 1 | Deterministic 4-step Execution Trace | AffectUI (#1) | Shows AI reasoning steps & human-in-the-loop hard gates transparently | `MindMatchView.tsx` → `MatchPipelineTrace` | Existing `motion` + Lucide | `aria-expanded`, `prefers-reduced-motion`, 0 extra deps |
| 2 | Thinking Status Orb + live text swap | OrbUI (#16) | Communicates active parsing without intrusive blocking spinners | `MindMatchView.tsx` → `MatchThinkingOrb` | `motion` `AnimatePresence` | `role="status"`, `aria-live="polite"`, spins paused on reduced motion |
| 3 | Shared-element sliding pill (`layoutId`) | Motion (#3), Transitions.dev (#20) | Anchors spatial continuity between active states | `LiquidDock`, sidebar, `SegmentedTabs`, feed domain chips | `motion` (`LazyMotion` `domMax`) | GPU `transform` only, `NAV_SPRING` |
| 4 | Interruptible smooth numeric counter | Ola (#7) | Re-targets KPIs mid-flight without resetting or jitter | `App` right rail, `MindMatchView`, `ProfileView`, `HomeFeed` | `ola@1.2.2` (**749 B gz**) | `tabular-nums`, instant jump under reduced motion |
| 5 | Asymmetric open/close duration tokens | Transitions.dev (#20) | Opens invite (`250ms`), closes get out of the way (`150ms`) | `index.css` `--motion-*` + `CommandPalette`, `ToastNotice`, menus | CSS vars + `motion` | Zero bounce on exits |
| 6 | Selective WebGL `MeshGradient` hero | Paper Shaders (#18) | Adds luminous spatial depth without static heavy images | `App.tsx` right-rail **Mind Match Hybrid** card | `@paper-design/shaders-react` (lazy **8.29 kB gz**) | WebGL probe, `ErrorBoundary`, `IntersectionObserver`, `visibilitychange`, Battery Saver toggle |
| 7 | Tactile spring toggle switch (`role="switch"`) | Bencho (#19) | Press stretch + smooth thumb glide makes settings feel physical | `SettingsModal.tsx` → `SpringSwitch` | `motion` `TACTILE_SPRING` | `role="switch"`, `aria-checked`, 48px hit height |
| 8 | Desktop-only spotlight luminance rim | Hover.dev (#17) | Subtle pointer feedback without distracting cursor followers | `App` hubs, `MindMatchView` cards, `ExploreView` bento, KPIs | CSS radial gradient (`SpotlightCard`) | Gated behind `@media (hover: hover)` |
| 9 | Directional CTA arrow nudge | Hover.dev (#17) | Signifies forward navigation on hover | `Launch Match →`, `Match now →` | Tailwind `group-hover:translate-x-0.5` | 0 JS, GPU `transform` |
| 10 | Global `⌘K` / `Ctrl+K` Command Palette | BoardUI (#22), Transitions.dev (#20) | Turns header search bar into instant navigation & action hub | `App.tsx` → `CommandPalette.tsx` | `motion` `AnimatePresence` | Full `↑/↓/Enter/Esc`, focus trap, ARIA `combobox`/`listbox` |
| 11 | Interactive 14-week Heatmap + tooltip | EvilCharts (#21) | Adds Mon/Wed/Fri labels & crisp spring tooltip over real streak | `ProfileView.tsx` → `InteractiveActivityHeatmap` | Pure React + `motion` (0 Recharts bloat) | Full date/count `aria-label` per cell |
| 12 | Interactive Conversion Funnel (`% of prev`) | EvilCharts (#21) | Surfaces exact stage drop-off retention on hover/focus | `ProfileView.tsx` → `InteractiveFunnelChart` | Pure React + GPU `scaleX` | Strictly computed from real `SEED_FUNNEL` |
| 13 | 4-up Tabular KPI Stat Strip | BoardUI (#22) | Immediate scan of Impact, Active Days, Consistency, Shipped | `ProfileView.tsx` → `KpiStatCard` | `Ola` + `SpotlightCard` | `2×2` mobile / `4×1` desktop, `tabular-nums` |
| 14 | Semantic Weekly League Data Table | BoardUI (#22) | Replaces flat rows with aligned rank, progress bar & impact columns | `ProfileView.tsx` → `Hub League` tab | Native HTML `<table>` + `AnimatedBar` | `scope="col"`, horizontal scroll on narrow mobile |
| 15 | Anchor Hub Asymmetric Bento Hero | Awesmos (#15) | Distinguishes primary anchor hub via span + radial indigo wash | `ExploreView.tsx` Anchor Hubs | Tailwind grid + `SpotlightCard` | Zero glass on content cards |
| 16 | Kinetic display heading entrance | OriginKit (#23) | Subtle `y: 10 → 0` + micro-blur settle (`280ms`) | `HomeFeed`, `MindMatchView`, `ExploreView`, `InboxView` | `KineticHeading` (`motion`) | Disabled under `prefers-reduced-motion` |
| 17 | Animated requirement chip add/remove | Transitions.dev (#20) | Smoothly folds removed chips without jarring jumps | `MindMatchView.tsx` extracted filter chips | `motion` `AnimatePresence` | `mode="popLayout"`, quick `150ms` exit |
| 18 | Copy-to-clipboard icon morph (`Copy → Check`) | Transitions.dev (#20) | Clear instant confirmation on sharing post links | `HomeFeed.tsx` post action bar | `AnimatePresence` icon swap | `aria-label` announces copied state |
| 19 | Toast rise/blur with asymmetric exit | Transitions.dev (#20) | Smoothly enters (`240ms`), quietly dismisses (`150ms`) | `LiquidUI.tsx` → `ToastNotice` | `AnimatePresence` `m.div` | `role="status"`, `aria-live="polite"`, `Undo` preserved |
| 20 | SVG `pathLength` empty-state emblem | Anime.js (#5) / Two.js (#11) technique | Lightweight stroke-drawn visual cue with zero runtime bloat | `HomeFeed`, `MindMatchView`, `ExploreView`, `InboxView` | Inline SVG + `motion` | 0 extra bytes of animation libs |

---

## 2. All 23 References Disposition

### 14 GitHub Repositories
1. **AffectUI** — Pattern adopted (`MatchPipelineTrace`); repo skills inspected.
2. **Remotion Agent Skills** — Verified 14 installed `remotion-*` skills locally.
3. **Motion** — Primary engine (`motion@15.0.3`, `LazyMotion` `domMax`).
4. **Lottie Web** — Rejected (~60–84 kB gz runtime unnecessary for UI status/empty marks).
5. **Anime.js** — Rejected (redundant with Motion; SVG `pathLength` technique adopted).
6. **Shifty** — Rejected (redundant tween engine).
7. **Ola** — Selected & installed (`ola@1.2.2`, **749 B gz**).
8. **TweenJS** — Rejected (unmaintained since ~2018 & redundant).
9. **Motion Canvas** — Rejected (offline TS video studio).
10. **Manim** — Rejected (Python math animation tool).
11. **Two.js** — Rejected (no custom 2D vector scene graph needed).
12. **Konva** — Rejected (no whiteboard/canvas editor in XYERO).
13. **Lume** — Rejected (3D WebGL/WebGPU custom elements hurt mobile battery).
14. **gifenc** — Rejected (no GIF export workflow in XYERO).

### 9 Design Reference Websites
15. **Awesmos** — Applied Anchor Hub Bento Hero & dark ambient radial composition.
16. **OrbUI** — Applied `MatchThinkingOrb` + live status text swap + trace hierarchy.
17. **Hover.dev** — Applied `SpotlightCard` luminance rim + CTA arrow nudge.
18. **Paper Shaders** — Installed `@paper-design/shaders-react@0.0.84` (lazy **8.29 kB gz**) for Mind Match Hybrid card.
19. **Bencho** — Applied tactile `SpringSwitch` with press stretch.
20. **Transitions.dev** — Installed `transitions-dev` + `transitions-polish` skills; applied `--motion-*` tokens, asymmetric open/close, animated chips, copy morph, toast exit.
21. **EvilCharts** — Built zero-bloat `InteractiveActivityHeatmap`, `InteractiveFunnelChart`, `WellbeingSparkBar`.
22. **BoardUI** — Applied `CommandPalette` (`⌘K`), `KpiStatCard` 4-up strip, semantic `Hub League` table.
23. **OriginKit** — Applied `KineticHeading` blur-to-sharp display reveal.
