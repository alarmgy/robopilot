"""Algorithm tests use tiny maps and an independent BFS shortest-path oracle."""

from collections import deque
from random import Random

import pytest

from app.pathfinding import find_path


def assert_valid_path(path, start, goal, rows, cols, obstacles):
    assert path is not None
    assert path[0] == start
    assert path[-1] == goal
    assert len(path) == len(set(path))
    for row, col in path:
        assert 0 <= row < rows and 0 <= col < cols
        assert (row, col) not in obstacles
    for a, b in zip(path, path[1:]):
        assert abs(a[0] - b[0]) + abs(a[1] - b[1]) == 1


def test_open_grid_shortest_path():
    path = find_path((0, 0), (3, 4), rows=4, cols=5, obstacles=set())
    assert_valid_path(path, (0, 0), (3, 4), 4, 5, set())
    assert len(path) - 1 == 7


def test_wall_forces_detour():
    obstacles = {(0, 1), (1, 1)}
    path = find_path((0, 0), (0, 2), rows=3, cols=3, obstacles=obstacles)
    assert_valid_path(path, (0, 0), (0, 2), 3, 3, obstacles)
    assert len(path) - 1 == 6


def test_unreachable_goal_and_no_diagonal_movement():
    assert find_path((0, 0), (1, 1), rows=2, cols=2, obstacles={(0, 1), (1, 0)}) is None


def test_start_equals_goal():
    assert find_path((0, 0), (0, 0), rows=1, cols=1, obstacles=set()) == [(0, 0)]


@pytest.mark.parametrize(
    "start, goal, obstacles, message",
    [
        ((-1, 0), (2, 2), set(), "Start is outside"),
        ((3, 0), (2, 2), set(), "Start is outside"),
        ((0, 0), (0, 3), set(), "Goal is outside"),
        ((0, 0), (2, 2), {(0, 0)}, "Start is an obstacle"),
        ((0, 0), (2, 2), {(2, 2)}, "Goal is an obstacle"),
        ((0, 0), (0, 0), {(0, 0)}, "Start is an obstacle"),
    ],
)
def test_invalid_endpoints(start, goal, obstacles, message):
    with pytest.raises(ValueError, match=message):
        find_path(start, goal, rows=3, cols=3, obstacles=obstacles)


@pytest.mark.parametrize("rows, cols", [(0, 3), (3, 0), (-1, 3)])
def test_invalid_dimensions(rows, cols):
    with pytest.raises(ValueError, match="dimensions must be positive"):
        find_path((0, 0), (0, 0), rows=rows, cols=cols, obstacles=set())


def bfs_distance(start, goal, rows, cols, blocked):
    """BFS is a simple independent reference for unit-cost shortest distances."""
    queue = deque([(start, 0)])
    seen = {start}
    while queue:
        (row, col), distance = queue.popleft()
        if (row, col) == goal:
            return distance
        for cell in ((row - 1, col), (row + 1, col), (row, col - 1), (row, col + 1)):
            if (
                0 <= cell[0] < rows
                and 0 <= cell[1] < cols
                and cell not in blocked
                and cell not in seen
            ):
                seen.add(cell)
                queue.append((cell, distance + 1))
    return None


def test_astar_matches_bfs_on_seeded_maps():
    rng = Random(42)
    start, goal = (0, 0), (5, 6)
    for _ in range(50):
        obstacles = {
            (row, col)
            for row in range(6)
            for col in range(7)
            if (row, col) not in (start, goal) and rng.random() < 0.3
        }
        expected = bfs_distance(start, goal, 6, 7, obstacles)
        path = find_path(start, goal, rows=6, cols=7, obstacles=obstacles)
        if expected is None:
            assert path is None
        else:
            assert_valid_path(path, start, goal, 6, 7, obstacles)
            assert len(path) - 1 == expected
