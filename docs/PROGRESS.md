# Progress

## Ordered missions — 2026-12-16

The checks below supersede the earlier baseline audit. Captured existing single-stop work in f8a83da. Backend planning landed in 13310c3 and browser playback in bd87638.

| Check | Observed result |
|---|---|
| Existing WSL environments before mission changes | 65 backend tests and 16 frontend tests passed. Production build passed. Vite proxied the map and 23-step Lab route. |
| Final WSL checks | 83 passed with `python -m pytest -q`, 22 passed with `npm test`, `npm run build` passed. Python 3.14.4, Node 24.21.0. |
| Fresh setup without .env in temporary directories | Installed requirements-dev.txt and ran npm ci. Same passing counts and build. One FastAPI OpenTelemetry deprecation warning and npm notice about esbuild install scripts. |
| Headless Chromium through Vite and Uvicorn | Observed Lab detour, movement, no highlighted obstacles, invalid sequence recovery, mid-run reset, all three stop counts, 41/41 moves, 8.2 s estimate, final (10, 1). Document width 375 at a 375px viewport. [Screenshot](mission.png). Temporary browser tools only. |
| Live OpenAI | Both single-stop and mission requests returned a sanitized 503 credential rejection. A key-free retry succeeded. Live language accuracy remains unverified. Automated SDK checks use mock transport. |
| Environment | Initial restricted sandbox blocked Vite binding and stalled the backend test attempt. Localhost checks succeeded with socket access. |

Next, verify free-form interpretation with working credentials and a labeled command set. Then agree on a saved single-run trace and replay checks. Hardware, learning and optimization remain future work.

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
