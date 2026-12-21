# XYRO Design System — Fieldwork Monograph v2

## 1. Verified WCAG 2.2 AA Color Tokens

### Light Mode (Archival Paper)
- Canvas: `#F7F4EE` (warm stone paper)
- Surface 1: `#FFFFFF` (modals, elevated popovers, inputs)
- Surface 2: `#EFECE5` (subtle tinted bands, inactive pills)
- Surface 3: `#E5E0D6` (hover/active surface)
- Ink Primary: `#161614` (`16.51:1` on canvas)
- Ink Secondary: `#3E3B37` (`10.15:1` on canvas)
- Ink Muted: `#5C5650` (`6.59:1` on canvas)
- Border Hairline: `#D8D1C5` (editorial divider rules)
- Border Strong: `#7A736B` (`4.26:1` SC 1.4.11 UI border)
- Accent Primary (Terracotta): `#B83B0A` (`5.73:1` with white / on `#FFF`)
- Accent Secondary (Pine Teal): `#0F6A62` (`5.87:1` on canvas)
- Danger: `#B91C1C` (`6.47:1` on `#FFF`)

### Dark Mode (Smoked Graphite)
- Canvas: `#111110` (warm obsidian charcoal — zero pure `#000000`)
- Surface 1: `#181715` (elevated sheets, menus, popovers)
- Surface 2: `#22201D` (tinted bands, inactive controls)
- Surface 3: `#2C2925` (hover/active surface)
- Ink Primary: `#F2EFE9` (`16.46:1` on canvas)
- Ink Secondary: `#C7C1B8` (`10.57:1` on canvas)
- Ink Muted: `#9A9389` (`6.22:1` on canvas)
- Border Hairline: `#2E2B27`
- Border Strong: `#6B655D` (`3.11:1` SC 1.4.11 UI border)
- Accent Primary (Vermilion): `#FB8A4A` (`7.54:1` on surface-1 / `7.95:1` with `#111110` ink)
- Accent Secondary (Luminous Teal): `#4FD1C5` (`10.13:1` on canvas)
- Danger: `#F87171` (`6.48:1` on surface-1)

## 2. Structural Grammar (Anti-Card-Soup Rule)
- **Chrome only glass**: `LiquidDock`, sticky top bar, floating sheets, `CommentsSheet`, and action popovers. Alpha defaults locked at `0.80` Light / `0.88` Dark, blur `≤12px`.
- **Zero ambient orbs**: Calm clean paper/graphite ground behind content.
- **Hairline hierarchy over containers**: Use `border-t`, `border-b`, `divide-y`, spacing, and display/mono typography contrast. Only reserve solid elevated panels for floating overlays, media frames, and active drawers.

## 3. Entity Languages
1. **Home Posts**: Editorial stream with author header, inline metadata, copy, locked 16:9 media, compact open-role strip, and quiet 4+1 bar separated by horizontal hairlines.
2. **Anchor Hubs**: Numbered index ledger (`01`, `02`, `03`, `04`) with member count, next ritual/session, open count, and compact `Join / Joined` action.
3. **Events & Sprints**: Calendar ledger rows with prominent monospaced date column (`JAN 16–18`), event title/mode, squad count, and `View squad`.
4. **Teams (Mission Manifests)**: Structured project briefs showing `#XY` ID, lead, deadline, mission objectives, **visual role-slot fill bars** (`filled / capacity`), commitment, and direct `Apply` action.
5. **People / Connections (Builder Dossiers)**: Compact rows/dossiers with **24-hour visual schedule overlap band**, verified evidence, skills, and direct connect/save controls.
