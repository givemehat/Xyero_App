# Final Design Decision: Fieldwork Monograph (Direction 01 + Hybrid Precision)

## Evaluation Matrix (1–5 scale)

| Factor | Dir 01: Fieldwork Monograph | Dir 02: Atelier Index | Dir 03: Commons Atlas |
|---|---:|---:|---:|
| Product Identity (feels uniquely like XYRO) | **5** | 3 | 4 |
| Originality (escapes generic AI/SaaS purple) | **5** | 3 | 4 |
| Usability & Scannability | **5** | **5** | 4 |
| Content Hierarchy (anti-box-soup) | **5** | **5** | 3 |
| Scalability across all 5 views | **5** | 4 | 3 |
| Responsiveness (390 → 1440px) | **5** | **5** | 4 |
| Maintainability (Tailwind v4 tokens) | **5** | **5** | 4 |
| **Total** | **35 / 35** | 30 / 35 | 26 / 35 |

## Selected Architecture

Adopt **Direction 01 — "Fieldwork Monograph"**, borrowing:
1. **Swiss tabular alignment & monospaced IDs (`#XY-482910`)** from **Direction 02** inside Team Discovery Mission Manifests and Explore's Hub Directory / Events Ledger.
2. **Visual 24-hour Schedule Overlap band** from **Direction 03** inside Mind Match Builder Dossiers so users immediately *see* shared evening build hours without reading ratios.

## What Changes Immediately
- **Eliminate generic AI aesthetic**: Remove decorative floating ambient orbs (`ambient-orb-a/b/c`) and purge purple/indigo SaaS buttons. Replace with **Warm Archival Paper (`#F7F4EE`) / Smoked Graphite (`#111110`)**, **Burnt Terracotta (`#B83B0A`) / Vermilion (`#FB8A4A`)**, and **Pine Teal (`#0F6A62`) / Luminous Teal (`#4FD1C5`)**.
- **Break box-inside-box-inside-box**: Switch Home posts, Explore Hubs, Events, Open Teams, Profile Rhythm/Streak, and Match dossiers to **editorial hairline dividers (`border-t` / `divide-y`)** — keeping frosted Liquid Glass strictly on floating control chrome (`LiquidDock`, sticky top bar, modal dialogs, `CommentsSheet`).
- **Differentiate every entity**:
  - **Posts** = borderless editorial stream separated by hairlines
  - **Hubs** = numbered index directory rows (`01`, `02`, `03`, `04`)
  - **Events** = chronological calendar ledger rows with squad counts
  - **Teams** = structured **Mission Manifests** (objectives, lead, deadline, **role-slot fill bars**, `Apply`)
  - **People / Connections** = compact **Builder Dossiers** with **24-hour overlap timeline band**
