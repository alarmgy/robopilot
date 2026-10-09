"""One fixed map shared by map retrieval and route planning."""

from app.models import Destination, MapResponse, Position

ROWS = 12
COLS = 12
START = (1, 1)

# A vertical wall with an opening at row 8 forces a detour to the Lab.
# The shorter horizontal shelf leaves room to navigate around either end.
OBSTACLES = frozenset(
    {(row, 5) for row in range(10) if row != 8}
    | {(6, col) for col in range(1, 4)}
)

# Tuples keep the source map immutable. API models are built on demand.
DESTINATIONS = (
    ("charging_station", "Charging Station", (10, 1)),
    ("lab", "Lab", (1, 10)),
    ("storage", "Storage", (10, 10)),
)


def get_map() -> MapResponse:
    """Return a fresh representation so callers cannot change the map."""
    return MapResponse(
        rows=ROWS,
        cols=COLS,
        start=Position(row=START[0], col=START[1]),
        obstacles=[Position(row=row, col=col) for row, col in sorted(OBSTACLES)],
        destinations=[
            Destination(id=id_, name=name, position=Position(row=cell[0], col=cell[1]))
            for id_, name, cell in DESTINATIONS
        ],
    )
