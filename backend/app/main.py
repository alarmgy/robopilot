"""HTTP interface for the fixed map and A* planner. No API key required."""

from fastapi import FastAPI, HTTPException

from app import grid
from app.models import MapResponse, PlanRequest, PlanResponse, Position
from app.pathfinding import find_path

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
    destination = next(
        (cell for id_, _, cell in grid.DESTINATIONS if id_ == request.destination_id),
        None,
    )
    if destination is None:
        raise HTTPException(status_code=422, detail="Unknown destination ID.")

    try:
        path = find_path(
            (request.start.row, request.start.col),
            destination,
            rows=grid.ROWS,
            cols=grid.COLS,
            obstacles=grid.OBSTACLES,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if path is None:
        raise HTTPException(status_code=404, detail="No route to this destination.")

    return PlanResponse(
        destination_id=request.destination_id,
        path=[Position(row=row, col=col) for row, col in path],
        steps=len(path) - 1,
    )
