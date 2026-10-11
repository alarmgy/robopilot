# RoboPilot

A robotics navigation simulator being built as a learning and portfolio project.
**Milestones 1 and 2 are implemented:** a fixed 12×12 map, A* shortest-path planning,
FastAPI endpoints, and an interactive React/TypeScript frontend with animated
navigation, destination buttons, route statistics, reset, and error recovery.
Natural-language commands are a future milestone.

**No OpenAI API key, external service, or database is needed to run the simulator.**
Internet access is needed only to install dependencies (and to load the CDN-hosted
assets used by FastAPI's interactive documentation).

## Launch the simulator (two terminals)

Prerequisites: Python 3.11+ and Node.js 24+ (includes npm). Node and npm are reusable
across projects; each project's React/Vite packages stay in its own `node_modules`.
If you use [nvm](https://github.com/nvm-sh/nvm), `nvm install 24` installs Node and
`nvm alias default 24` selects it for new terminals. The frontend `.nvmrc` records
the required major version. This workspace already has nvm and Node installed.
In an existing terminal, run `source ~/.nvm/nvm.sh` if `npm` is not found.

**Terminal 1 — backend** (using the existing environment):

```bash
cd /home/alan/repos/robopilot/backend
source .venv/bin/activate
python -m uvicorn app.main:app --reload
```

**Terminal 2 — frontend:**

```bash
cd /home/alan/repos/robopilot/frontend
npm ci
npm run dev
```

Adjust the repository path for a different checkout. `npm ci` installs the exact
versions from `package-lock.json`; repeat it after dependency changes, not on every
launch. Open **http://127.0.0.1:5173**. Keep both terminals running; Ctrl+C stops each
server. If port 8000 is already serving RoboPilot, use that existing backend.

Choose a destination to plan and animate a route. The numbered map markers match
the labeled destination buttons. Each move takes 200 ms. Subsequent routes start
at the robot's current position. Reset cancels pending navigation and restores the
original position. Destination buttons are disabled while planning/moving; reset
remains available. Errors appear in the control panel. If the backend was stopped,
restart it and retry the connection or select a destination again.

Vite proxies `/api` requests to `http://127.0.0.1:8000`. This keeps browser requests
on one origin and requires no backend API or CORS changes. The development server
uses port 5173 strictly, so a busy port produces a clear error instead of silently
switching. `npm run preview` serves the built app on port 4173 with the same proxy;
it also requires the backend. Public deployment is outside this milestone.

## Backend setup on a fresh checkout

Use Python 3.11 or newer. From the repository root on Linux/macOS:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
```

On Windows, create the environment with `py -m venv .venv` and activate it with
`.venv\Scripts\Activate.ps1` in PowerShell. The remaining `python` commands are
the same.

If Linux reports that `ensurepip` is unavailable, install the virtual-environment
package for your Python version (for example, `python3-venv` on Debian/Ubuntu),
then rerun the environment creation command.

Start the server from `backend/`, with the virtual environment activated:

```bash
python -m uvicorn app.main:app --reload
```

Open <http://127.0.0.1:8000/docs> to explore the API. Expand an endpoint, click
**Try it out**, and execute a request. `--reload` restarts the development server
when you edit Python files. Stop it with Ctrl+C.

## Test

Frontend checks, from `frontend/`:

```bash
npm test
npm run build
```

`npm test` uses Node's built-in test runner without adding a testing framework.
It checks the navigation state transitions (movement, arrival, reset, and errors)
and HTTP requests/error messages using mocked `fetch`. These lightweight tests
do not render React. `npm run build` checks TypeScript and creates `dist/` with Vite.

Milestone 2 verification: **14 frontend tests passed**, the TypeScript/Vite build
passed, and all **38 backend tests passed**. Separate temporary Chromium checks
verified live navigation to all destinations, zero-step arrival, reset during
movement and pending requests, API error recovery, map retry, and a 375px-wide
layout without horizontal overflow. The browser tool is not a project dependency.

Manual browser checks: navigate to all destinations; select the current destination
for a zero-step route; reset during movement; stop the backend and request a route;
restart it and retry; check the layout at a narrow window width.

From `backend/`, with the virtual environment activated:

```bash
python -m pytest -q
```

Tests run without a live server, API key, or network calls. They cover shortest
paths, detours, unreachable goals, invalid inputs, map consistency, and HTTP
responses. One test compares A* against breadth-first search on 50 reproducible
random maps. Use `python -m pytest -v` to see individual test names.

Verified on Python 3.14.4: **38 tests passed**. The installed Starlette test client
emits one deprecation warning about HTTPX; it does not affect test results.
Direct dependency versions are pinned to those used for this test run.

## API

Coordinates use `{ "row": 0, "col": 0 }` at the top-left. Rows increase downward,
columns increase rightward. Valid coordinates are integers from 0 through 11.
Movement is up/down/left/right, with each move costing one step.

### `GET /api/map`

Returns `rows`, `cols`, `start`, `obstacles`, and `destinations`. Each destination
has an `id`, human-readable `name`, and `position`.

```bash
curl http://127.0.0.1:8000/api/map
```

The robot starts at `(1, 1)`. The destinations are:

| ID | Name | Position (row, col) |
| --- | --- | --- |
| `charging_station` | Charging Station | `(10, 1)` |
| `lab` | Lab | `(1, 10)` |
| `storage` | Storage | `(10, 10)` |

The vertical wall at column 5 has an opening at row 8. A shorter shelf at row 6
occupies columns 1–3. All destinations are reachable; the Lab requires a detour.

### `POST /api/plan`

Send the robot's current position and a destination ID:

```bash
curl -X POST http://127.0.0.1:8000/api/plan \
  -H 'Content-Type: application/json' \
  -d '{"start":{"row":1,"col":9},"destination_id":"lab"}'
```

Response:

```json
{
  "destination_id": "lab",
  "path": [{"row": 1, "col": 9}, {"row": 1, "col": 10}],
  "steps": 1
}
```

Paths include both endpoints, so `steps` equals the path length minus one. If
already at the destination, the path contains one cell and `steps` is zero.

The API is **stateless**: it computes a route but does not move or remember a
robot. A future frontend will remember the current position and animate the
returned coordinates. Requests cannot change the fixed map.

Errors use an HTTP status and a JSON `detail` field:

- `422`: malformed input, unknown destination, or a blocked/out-of-bounds start.
  Field validation includes structured details; map errors use a readable string.
- `404`: valid destination but no route exists. This is tested using an enclosed
  start; the normal demo map has reachable destinations.

## How the backend fits together

```text
HTTP request → FastAPI/Pydantic → fixed map + A* → JSON route
```

- `backend/app/main.py`: connects URLs to Python functions and translates
  planning results/errors into HTTP responses. FastAPI generates `/docs`.
- `backend/app/models.py`: Pydantic models describe the JSON shapes and reject
  invalid data, such as fractional coordinates or missing fields.
- `backend/app/grid.py`: the single source of truth for the fixed map and named
  destinations. It builds fresh response objects from immutable map constants.
- `backend/app/pathfinding.py`: pure Python A*, independent of HTTP and FastAPI.
  It can be reused or tested without starting the web application.
- `backend/app/__init__.py`: marks `app` as a Python package.
- `backend/tests/test_pathfinding.py`: algorithm correctness and edge cases.
- `backend/tests/test_api.py`: requests through FastAPI's in-process TestClient,
  including validation, all destinations, statelessness, and no-key operation.
- `backend/requirements.txt`: runtime dependencies: FastAPI, Pydantic, Uvicorn.
- `backend/requirements-dev.txt`: adds pytest and HTTPX for testing.
- `backend/pytest.ini`: tells pytest where tests and application imports live.
- `.gitignore`: keeps environments, generated caches, and future secrets out of Git.

**Uvicorn** listens for HTTP requests and runs the FastAPI app. **Pydantic** checks
and serializes data. **pytest** discovers test functions and runs their assertions.
**HTTPX** powers the test client's HTTP-style calls without a real network server.
This follows the [FastAPI testing guide](https://fastapi.tiangolo.com/tutorial/testing/).

## A* explained

A* repeatedly explores the most promising cell. It ranks candidates by:

```text
f = g + h
g = steps taken from the starting cell
h = |row - goal_row| + |col - goal_col|
```

`h` is Manhattan distance: how many moves would remain on an empty grid. Because
we only allow four-direction movement, this never overestimates the real distance.
That property lets A* find a shortest path even when obstacles force a detour.

1. Add the starting cell to a priority queue (`heapq`).
2. Remove the cell with the smallest estimated total cost.
3. Inspect its four neighbors, skipping walls and out-of-bounds cells.
4. When a cheaper route to a neighbor is found, record its cost and predecessor.
5. Once the goal is removed from the queue, follow predecessors backward and
   reverse them to produce the route. If the queue empties, no route exists.

Equal-length paths can exist. Tests primarily check optimal length and valid
movement, rather than insisting on one particular route.

## Next milestones (not implemented)

3. Backend-only OpenAI command interpretation; destination buttons still work
   without an API key.
4. Portfolio polish, lightweight frontend checks, and demo recording.

## Understanding the frontend

- `frontend/src/main.tsx` mounts React into the `root` element in `index.html`.
- `frontend/src/App.tsx` is the main component: it loads the map, shows destination
  controls and status, requests routes, and advances animation with a timer.
- `frontend/src/Grid.tsx` draws the map using CSS Grid, marks obstacles and numbered
  destinations, highlights the route, and positions the robot. `RobotIcon` is an
  inline SVG, so there is no icon dependency or remote image request.
- `frontend/src/types.ts` describes the map, positions, destinations, and route
  responses. These TypeScript interfaces mirror the backend's Pydantic models.
  They catch mistakes during development; they do not validate incoming JSON at runtime.
- `frontend/src/api.ts` contains `getMap()` and `planRoute()`. Browser `fetch()`
  sends HTTP requests; `JSON.stringify()` turns a JavaScript object into the POST
  body. `response.json()` converts FastAPI's JSON back into an object. We explicitly
  check `response.ok` because HTTP errors do not automatically make `fetch` throw.
- `frontend/src/navigation.ts` defines the state and `navigationReducer()`. An
  action such as `planned`, `tick`, or `reset` produces the next state. React renders
  again when that state changes; no direct DOM updates are needed.
- `frontend/src/styles.css` supplies the responsive layout and robot transitions.
- `frontend/vite.config.ts` configures the local API proxy. Vite handles TypeScript
  and JSX transformation; no extra React plugin is required for this small app.
- `frontend/tests/` contains the lightweight API and navigation tests.

`useEffect` manages work outside rendering: map loading and animation timers.
Its cleanup cancels old timers/requests. `useRef` keeps the active AbortController
without triggering renders. Reset aborts its request, and callbacks check the signal
before accepting a result, so an older response cannot restart a cancelled route.
Requests time out after 10 seconds with recovery instructions.

The request flow is: **React → fetch → Vite proxy → FastAPI → A* → JSON → React**.
FastAPI computes the path; React plays it back. No LLM or API key is involved.
