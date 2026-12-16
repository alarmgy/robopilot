# Progress

## Baseline audit — 2026-12-16

Audited the working tree on `main` at base commit `fb0539e` (Implement frontend). It already contained local natural-language navigation changes in the frontend, backend and README, including untracked `backend/app/commands.py` and `backend/tests/test_commands.py`. This audit incorporates those changes as evidence and preserves them.

| Capability | Status | Evidence |
|---|---|---|
| React, TypeScript, Vite and FastAPI | Implemented and inspected | Frontend manifest, Vite configuration, backend requirements and application entry point. TypeScript passed. |
| Fixed 12×12 map with obstacles and named destinations | Implemented and inspected | Backend map data, API models and frontend grid. Live browser rendering was not rechecked. |
| A* routing | Implemented, core behavior verified | Direct planner checks passed for a wall detour (23 moves) and an unreachable goal. FastAPI error responses were inspected in source. |
| Animated navigation, reset and error recovery | Implemented, state behavior verified | Frontend reducer tests passed. Visual playback was not rechecked. |
| Natural-language navigation | Implemented in the working tree, partially verified | Frontend request and destination handling tests passed. Backend code reuses the deterministic planner. Mock SDK tests exist for invalid output, refusals and provider errors, but backend and live provider checks remain pending in this audit. |
| A* imitation, hardware execution and competition optimization | Planned | See ROADMAP. |

### Check results

- Frontend: `node --test --test-isolation=none tests/*.test.mjs` passed all 16 tests with Node 24.24.0 from an unchanged temporary copy on the Windows filesystem, because the Node test runner did not resolve UNC test paths.
- TypeScript: invoked the installed `typescript/bin/tsc --noEmit -p frontend/tsconfig.json` against the checkout with Windows Node. Exit 0.
- Planner: imported an unchanged temporary copy of `backend/app/pathfinding.py` with the bundled Windows Python and asserted the two smoke cases above.
- Pending: full Vite build, backend pytest suite and live browser demo in WSL. The task could read the checkout through its UNC path, but launching WSL returned `Wsl/E_ACCESSDENIED`. The Windows Python lacked pytest and the existing frontend dependencies target WSL. No live OpenAI request was made.

## Next milestone

Complete the baseline checks in WSL using the README commands. Demonstrate a route to Lab around the wall and document recovery from an invalid command. Then agree on a minimal single-run replay contract. Inventory a bench robot and controller in parallel so physical timing and endpoint measurements can inform simulation work.
