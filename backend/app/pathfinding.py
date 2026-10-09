"""A* on a rectangular grid; this module uses only Python's standard library."""

from collections.abc import Collection
from heapq import heappop, heappush

Cell = tuple[int, int]


def manhattan(a: Cell, b: Cell) -> int:
    """Minimum number of cardinal moves if there were no obstacles."""
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def find_path(
    start: Cell,
    goal: Cell,
    *,
    rows: int,
    cols: int,
    obstacles: Collection[Cell],
) -> list[Cell] | None:
    """Return a shortest path including both endpoints, or None if unreachable.

    Movement is up/down/left/right with a cost of one per move. Invalid
    dimensions or blocked/out-of-bounds endpoints raise ValueError.
    """
    if rows <= 0 or cols <= 0:
        raise ValueError("Grid dimensions must be positive.")

    blocked = frozenset(obstacles)

    def in_bounds(cell: Cell) -> bool:
        return 0 <= cell[0] < rows and 0 <= cell[1] < cols

    for label, cell in (("Start", start), ("Goal", goal)):
        if not in_bounds(cell):
            raise ValueError(f"{label} is outside the grid.")
        if cell in blocked:
            raise ValueError(f"{label} is an obstacle.")

    # Heap entries: estimated total cost (f), cost so far (g), cell.
    # Coordinates break ties deterministically when multiple paths are shortest.
    frontier = [(manhattan(start, goal), 0, start)]
    best_cost = {start: 0}
    came_from: dict[Cell, Cell] = {}

    while frontier:
        _, cost, current = heappop(frontier)
        if cost != best_cost[current]:
            continue  # A cheaper route to this cell was discovered later.

        if current == goal:
            path = [current]
            while current in came_from:
                current = came_from[current]
                path.append(current)
            path.reverse()
            return path

        row, col = current
        for neighbor in ((row - 1, col), (row + 1, col), (row, col - 1), (row, col + 1)):
            if not in_bounds(neighbor) or neighbor in blocked:
                continue

            new_cost = cost + 1
            if new_cost < best_cost.get(neighbor, float("inf")):
                best_cost[neighbor] = new_cost
                came_from[neighbor] = current
                heappush(frontier, (new_cost + manhattan(neighbor, goal), new_cost, neighbor))

    return None
