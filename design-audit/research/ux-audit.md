# XYRO UX Audit (Baseline)

1. **Explore Intention Split Missing**: Users opening Explore want either (a) communities (`Hubs`), (b) active squads (`Open Teams`), (c) upcoming deadlines (`Events`), or (d) collaborators (`People / Connections`). The baseline stacks all four vertically as uniform cards with no view switcher.
2. **Team Discovery Under-Communicates Mission & Roles**: `Mind Match → Teams` renders a bare title/description card without objective bullets, filled-vs-open role slots, deadline countdown (`dueDays`), lead identity, or work mode/commitment.
3. **Mind Match Mobile Input Clipping**: Single-line `<input>` truncates prefilled prompt text on `390×844` mobile; changing to a compact auto-wrapping `<textarea rows={2}>` on mobile fixes readability completely.
4. **Visualizing Schedule Overlap**: `Mind Match` displays `Overlap` as a tiny unlabeled bar alongside 4 identical bars instead of a 24-hour visual timeline band highlighting exact overlapping hours between viewer (`19–23`) and candidate.
5. **Home Feed Hierarchy**: Domain filter pills wrap awkwardly to 2 rows on desktop (`Research`, `Design` stranded on row 2); single-row horizontal underline tabs / scrollable rail reads far cleaner and wastes zero vertical space.
6. **Strengths to Preserve**: Refined 5-slot `LiquidDock` (mobile bottom nav), full-screen portaled mobile `Team Chats`, Base UI `CommentsSheet` (2-level nesting, flow-padding virtualizer, `@mention` combobox, lazy Frimousse emoji picker), consent-gated dual-lane `Inbox`, and `0.00%` counterfactual gender-neutral matching engine.
