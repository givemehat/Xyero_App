# Remaining Known Items (Non-Blocking Polish)

1. **Seed Avatar Mapping** (`src/data/seed.ts`): `Devansh Kulkarni` and `Aarav Sharma` share `avatar-4_07afb690.webp`, and `Mei Lin Chen` uses `avatar-1_8431a8d3.webp` (male portrait). Left untouched to avoid misattributing portraits without user-supplied photos; swap in distinct portrait assets when available.
2. **Profile Lower Sections** (`src/components/ProfileView.tsx`): `Private Analytics` and `Hub League` retain clean `surface-card` containers — could optionally flatten to hairline rules in a future pass for 100% editorial parity.
3. **Vite 8 `__dirname` Warning**: Pre-existing AI Studio boilerplate in `vite.config.ts:34` emits a non-blocking hint to switch to `import.meta.dirname` in a future Vite major version.
4. **Live Backend & Real-Time Sync**: App persists cleanly to `localStorage` with deterministic seed fixtures; wiring live WebSocket/Postgres (`pgvector` `halfvec`) endpoints and real auth is the next engineering milestone outside the frontend redesign scope.
5. **Pre-Launch Compliance & Trademark**: Confirm App Store Guideline 1.2 / 5.1.2(i) AI consent copy, India IT Rules 2026 / DPDP Rules 2025 operational SLAs, and Class 9/42 trademark clearance (`xyro.io` check) before public store distribution.
