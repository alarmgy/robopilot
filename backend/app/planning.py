"""Stateless planning for a fixed order of stops."""
from app import grid
from app.models import MissionRequest, MissionResponse, PlanResponse, Position
from app.pathfinding import find_path

STEP_MS = 200


class Unreachable(Exception):
    """A valid goal has no path from the preceding position."""


def plan_mission(request: MissionRequest) -> MissionResponse:
    destinations = {key: cell for key, _, cell in grid.DESTINATIONS}
    for key in request.destination_ids:
        if key not in destinations:
            raise ValueError("Unknown destination ID.")

    current = (request.start.row, request.start.col)
    segments = []
    for index, key in enumerate(request.destination_ids, start=1):
        path = find_path(current, destinations[key], rows=grid.ROWS,
                         cols=grid.COLS, obstacles=grid.OBSTACLES)
        if path is None:
            raise Unreachable(f"No route to stop {index} ({key}).")
        segments.append(PlanResponse(
            destination_id=key,
            path=[Position(row=row, col=col) for row, col in path],
            steps=len(path) - 1,
        ))
        current = path[-1]

    total = sum(segment.steps for segment in segments)
    return MissionResponse(segments=segments, total_steps=total, estimated_ms=total * STEP_MS)
