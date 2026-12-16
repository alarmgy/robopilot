# Architecture

## Current system

React and TypeScript render the 12×12 map and maintain the simulated rover position in a navigation reducer. Vite proxies browser requests to FastAPI. The backend owns the fixed map and computes paths from the supplied start cell. It does not keep per-rover state or use a database.

- `GET /api/map` returns the fixed map and three named destinations from `backend/app/grid.py`.
- `POST /api/plan` validates the destination and start, runs four-neighbor A*, then returns a path and step count. An unreachable route returns 404.
- `POST /api/command` validates the start before calling the OpenAI SDK. Structured output resolves a single known destination or an unsupported intent. The same planner computes the route. Invalid provider output is handled as a provider-response error.
- `POST /api/mission` accepts either ordered IDs or text. The local sequence parser sends IDs. Free-form input goes through the SDK for structured IDs. The backend checks map membership and preplans every leg using the same planner as single-stop requests. Only complete missions reach playback.
- React validates segment joins, cells, endpoints and totals. Cumulative step counts mark stop boundaries, including zero-distance visits. React animates the returned path using timer ticks and rejects stale results after reset. The API and reducer tests exercise this logic without rendering the UI.

See README for setup and request examples, and PROGRESS for checks actually run.


## Proposed boundaries for milestone discussions

| Subsystem | Responsibility and exchange |
|---|---|
| Objective interpreter | Convert natural language into a draft objective that references known destinations, objects or skills. Return ambiguity for human resolution. |
| Scenario and capability model | Describe the world, robot geometry, robot capabilities, game tasks and allowed actions. Derive required fields from the next demo. |
| Planner and scheduler | Turn validated objectives into paths and ordered or timed skills. Check geometry, resource conflicts and rule constraints before producing a routine. |
| Execution runtime | Accept a validated routine and issue commands through simulator or controller adapters. Track completion, failure, timeout and abort. Keep control loops close to the robot. |
| Feedback and evaluation | Record requested actions, observed state, timing and outcomes. Compare anticipated and actual performance. |
| Learning and perception | Train and evaluate bounded skills or produce observations. Integrate them through the same capability and outcome checks as scripted skills. |

For the first replay slice, discuss a minimal contract with scenario identity, initial state, ordered requested actions, resulting states and terminal reason. Set coordinate units and frames when physical data enters the system. Confirm the repo's existing API before choosing serialization or new endpoints. Let replay and a physical adapter motivate shared interfaces. Keep planning, validation and motor control under deterministic code. Use the language model for proposing structured intent.
