# Roadmap

The end goal is two real robots completing an actual Botball challenge using routines generated and optimized by RoboPilot. Each phase earns its place with a demonstration. Calendar estimates should follow the baseline audit and hardware inventory.

| Order | Demonstration | Acceptance gate and dependency |
|---|---|---|
| 0 | Reproduce the current simulator in WSL | A clean setup can navigate around an obstacle and the existing checks have recorded results. Record API-dependent checks separately. |
| 1 | Replay and validate a single simulated navigation run | A saved scenario produces a repeatable trace of commands, poses and outcomes. A blocked or invalid objective returns a structured failure. Reuse the existing grid and planner. |
| 2 | Drive one physical robot under supervision | Inventory controller, drivetrain, encoders and available stop mechanism first. Execute forward, turn and stop; then run a short marked route. Record expected versus measured timing and endpoint error across at least five trials. Set distance and heading tolerances from table clearance and repeatability before the route test. Demonstrate operator stop and command timeout before expanding the route. This bench work can start alongside phase 1. |
| 3 | Complete one scoring task with one robot | Pick one legal task and a repeatable starting setup. Build or reuse a hand-coded skill with observable success, timeout and failure. Run the task in simulation and then on the table. Compare predicted and observed duration and score. Add localization or vision when measurements show a need. |
| 4 | Generate a timed, single-robot routine | Encode a small set of tasks with explicit scores, durations, prerequisites and exclusivity constraints. Validate the generated sequence and compare its score with a hand-authored baseline on the same scenarios. Check small cases against exhaustive search and rehearse the routine on the table. |
| 5 | Coordinate two robots, first in simulation | Allocate disjoint work, then safely schedule one contested zone. Test delayed arrivals and enforce a deterministic wait, abort or fallback. Verify any communications or synchronization assumptions against the target event rules before table trials. |
| 6 | Execute a real Botball challenge | Select a specific year's game, encode the relevant rules and scoring, and rehearse two generated routines from legal starting conditions. Record rule compliance, score, time and failures across repeated trials and compare against a hand-authored routine. |

## Learning track

Use the original 10×10 A* imitation experiment as an optional, isolated teaching project after the simulator baseline. The existing simulator uses a 12×12 grid. Keep the experiment separate from that map. Under the 10–15 hour personal budget, start with one training seed, map-level splits, expert-action accuracy and closed-loop success against A* and greedy baselines. Treat the result as evidence about imitation, independent of whether physical navigation needs it.

Once a scripted pick-and-place skill works and its failures are measured, try vision on a constrained object set with repeatable lighting and known calibration. Add demonstration learning where a baseline leaves a measurable gap. Start language-conditioned manipulation by grounding instructions in known object IDs, locations and executable skills. Evaluate ambiguous references, occlusion and failed grasps before considering an end-to-end learned policy.

## Technical dependencies

- **Game model.** Turn rules and scoring into testable conditions. Review edge cases with a human before optimizing.
- **Physical transfer.** Footprint, turning clearance, slip, localization error and actuator variation determine which planned movements are executable. Use physical measurements to choose the next fidelity investment.
- **Task optimization.** Start with a small deterministic search and measured durations. Adopt a solver when task dependencies and shared zones make enumeration impractical.
- **Two-robot execution.** Timing drift, shared space and uncertain skill durations require explicit assumptions and collision handling. Establish reliable single-robot execution first.
- **Vision and learning.** Calibration, object identity, demonstration coverage and recovery determine whether a learned skill improves on a scripted baseline.
