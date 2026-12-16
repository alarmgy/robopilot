"""HTTP interface for the fixed map and A* planner. No API key required."""

from fastapi import FastAPI, HTTPException

from app import grid
from app.commands import interpret_command, interpret_mission
from app.models import (CommandRequest, MapResponse, MissionRequest, MissionResponse,
                        PlanRequest, PlanResponse, Position)
from app.planning import Unreachable, plan_mission

app = FastAPI(
    title="RoboPilot",
    version="0.1.0",
    description="Fixed-grid robot navigation using A*. Milestone 1 needs no API key.",
)


@app.get("/api/map", response_model=MapResponse)
def read_map() -> MapResponse:
    """Retrieve dimensions, starting position, obstacles, and destinations."""
    return grid.get_map()


@app.post(
    "/api/plan",
    response_model=PlanResponse,
    responses={404: {"description": "Destination is unreachable"}},
)
def plan_route(request: PlanRequest) -> PlanResponse:
    """Compute a route from the supplied position without changing robot state."""
    mission = MissionRequest(start=request.start, destination_ids=[request.destination_id])
    return _plan(mission).segments[0]


def _plan(request: MissionRequest) -> MissionResponse:
    try:
        return plan_mission(request)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except Unreachable as exc:
        message = "No route to this destination." if len(request.destination_ids) == 1 else str(exc)
        raise HTTPException(404, message) from exc


def _validate_start(position: Position) -> None:
    start = (position.row, position.col)
    if not (0 <= start[0] < grid.ROWS and 0 <= start[1] < grid.COLS):
        raise HTTPException(422, "Start is outside the grid.")
    if start in grid.OBSTACLES:
        raise HTTPException(422, "Start is an obstacle.")


@app.post("/api/command", response_model=PlanResponse)
def command_route(request: CommandRequest) -> PlanResponse:
    _validate_start(request.start)
    destination_id = interpret_command(request.command)
    return plan_route(PlanRequest(start=request.start, destination_id=destination_id))


@app.post("/api/mission", response_model=MissionResponse)
def mission_route(request: MissionRequest | CommandRequest) -> MissionResponse:
    """Return all routes in user order, or fail without releasing a partial plan."""
    if isinstance(request, CommandRequest):
        _validate_start(request.start)
        request = MissionRequest(start=request.start, destination_ids=interpret_mission(request.command))
    return _plan(request)
