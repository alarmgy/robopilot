# RoboPilot

RoboPilot is a robotics mission simulator for testing whether a sequence of navigation objectives is feasible before a robot moves. Give it an ordered list of stations and watch a simulated rover take a shortest path around obstacles for each leg. The simulator reports distance, estimated playback time and progress through the mission.

The long-term goal is to generate, evaluate and execute autonomous routines for competitive Botball robots. **Today the rover is a point on a fixed 12×12 grid.** There is no hardware control, physical dynamics, task-order optimization, learning, saved replay or multi-robot coordination.

![A three-stop simulation after the Lab visit, en route to Storage](docs/mission.png)

## Run locally

Use Python 3.11+ and Node.js 24+ with npm. Tested on WSL with Python 3.14.4 and Node 24.21.0. Start both terminals in the repository root. If using nvm, run `source ~/.nvm/nvm.sh` and `nvm install 24` as needed.

**Terminal 1** runs FastAPI and Uvicorn.

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --reload
```

**Terminal 2** runs React and TypeScript through Vite.

```bash
cd frontend
npm ci
npm run dev
```

Open [the simulator](http://127.0.0.1:5173). Vite proxies `/api` to port 8000. See [FastAPI's interactive reference](http://127.0.0.1:8000/docs) for schemas. On subsequent launches reuse the virtual environment and installed dependencies. No database or API key is required for the demo.

## Reproduce a mission

1. Click **Reset simulation**. The rover starts at row 1, column 1.
2. Enter **Visit Lab then Storage then recharge** and click **Run sequence**. The route passes through the opening at row 8, column 5. Watch the stop counter advance.
3. Expect **Mission complete**, 3/3 stops, 41 moves and a final position of (10, 1). Estimated playback takes 8.2 seconds. Browser scheduling can add delay.
4. Try **Lab then Moon** or **Lab or Storage**. The entire sequence is rejected and the rover stays put. Choose a station button to plan from the current cell. Reset during playback to cancel and restore the start.

| Leg from the preceding position | Moves | Estimated seconds |
| --- | ---: | ---: |
| Lab (1, 10) | 23 | 4.6 |
| Storage (10, 10) | 9 | 1.8 |
| Charging Station (10, 1) | 9 | 1.8 |

**Run sequence** uses a small local grammar. Separate 1–10 station names with “then”. Each name may have a prefix such as “visit” or “go to”. Laboratory and recharge are aliases. Repeated stops are valid. Pressing Enter runs this mode.

**Navigate with AI** sends free-form text to the backend for OpenAI interpretation. For example, try “Take me to the laboratory, visit storage, and finish at the charging station.” Live authentication failed during the [latest verification](docs/PROGRESS.md). The SDK path was tested with mock responses.

### Optional AI setup

From `backend/`, run `cp -n .env.example .env`. Set `OPENAI_API_KEY` in the ignored local file and restart Uvicorn. Shell values take precedence. `OPENAI_MODEL` defaults to `gpt-4.1-mini` and must support Responses API Structured Outputs. Keep credentials out of frontend files and Git. AI calls require connectivity and may incur charges.

## API and architecture

```bash
curl http://127.0.0.1:8000/api/mission \
  -H 'Content-Type: application/json' \
  -d '{"start":{"row":1,"col":1},"destination_ids":["lab","storage","charging_station"]}'
```

- `GET /api/map` returns grid dimensions, start, obstacles and named destinations. Coordinates are zero-based, increasing down and right.
- `POST /api/mission` takes a start and exactly one of `destination_ids` or `command` (1–500 trimmed characters). Returns ordered `segments` with destination ID, path and steps, plus `total_steps` and `estimated_ms`.
- `POST /api/plan` takes a start and one `destination_id`. `POST /api/command` takes a start and a single-stop AI command. Both return one segment.
- Invalid inputs and unsupported requests return 422. An unreachable goal returns 404 without a partial plan. Provider errors use 502, 503 or 504 with sanitized messages. The browser times out after 10 seconds. Reset ignores late results but cannot guarantee provider cancellation.

FastAPI and Pydantic validate input. `backend/app/commands.py` asks the model for known IDs or null. Structured output limits the values the model can return but cannot guarantee correct interpretation. `planning.py` checks IDs against the map and chains routes in the requested order. The server is stateless.

`pathfinding.py` uses a heap to explore cells in order of cost so far plus Manhattan distance to the goal. This heuristic never overestimates the remaining cost for four-direction unit moves. A* skips blocked cells and reconstructs the path through predecessor links. Distances are grid moves.

`frontend/src/mission.ts` validates mission continuity, geometry, endpoints and totals before playback. Each segment includes both endpoints. Joining segments skips shared starts and records cumulative stop indices. `navigation.ts` advances the rover one cell per timer tick from `App.tsx` (200 ms). A stop at the current cell costs zero ticks.

## Test

From `backend/` with the virtual environment active, run `python -m pytest -q`. Tests include an A* comparison against breadth-first search on 50 seeded maps, FastAPI requests and mocked HTTP transport under the real OpenAI SDK. No paid requests are needed.

From `frontend/`, run `npm test` and `npm run build`. Node tests cover request formatting, parsing, mission checks and reducer transitions. The build type-checks and bundles the app. Use the demo above to check actual browser rendering.

See [architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md), [progress](docs/PROGRESS.md) and [roadmap](docs/ROADMAP.md).
