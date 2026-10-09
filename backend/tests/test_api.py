"""Exercise HTTP requests in process, without running a separate server."""

import pytest
from fastapi.testclient import TestClient

from app import grid
from app.main import app


@pytest.fixture
def client(monkeypatch):
    # All Milestone 1 behavior must work with no OpenAI credentials.
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with TestClient(app) as test_client:
        yield test_client


def test_map_contents(client):
    response = client.get("/api/map")
    assert response.status_code == 200
    data = response.json()
    assert data["rows"] == data["cols"] == 12
    assert data["start"] == {"row": 1, "col": 1}
    assert {d["id"] for d in data["destinations"]} == {"charging_station", "lab", "storage"}
    obstacles = {(p["row"], p["col"]) for p in data["obstacles"]}
    assert len(obstacles) == len(data["obstacles"]) > 0
    for row, col in obstacles:
        assert 0 <= row < 12 and 0 <= col < 12
    for position in [data["start"], *(d["position"] for d in data["destinations"])]:
        assert 0 <= position["row"] < 12 and 0 <= position["col"] < 12
        assert (position["row"], position["col"]) not in obstacles


@pytest.mark.parametrize("destination_id", ["charging_station", "lab", "storage"])
def test_plan_to_each_destination(client, destination_id):
    map_data = client.get("/api/map").json()
    response = client.post("/api/plan", json={"start": map_data["start"], "destination_id": destination_id})
    assert response.status_code == 200
    data = response.json()
    destination = next(d for d in map_data["destinations"] if d["id"] == destination_id)
    assert data["destination_id"] == destination_id
    assert data["path"][0] == map_data["start"]
    assert data["path"][-1] == destination["position"]
    assert data["steps"] == len(data["path"]) - 1
    for position in data["path"]:
        assert position not in map_data["obstacles"]
        assert 0 <= position["row"] < 12 and 0 <= position["col"] < 12
    for a, b in zip(data["path"], data["path"][1:]):
        assert abs(a["row"] - b["row"]) + abs(a["col"] - b["col"]) == 1
    if destination_id == "lab":
        assert data["steps"] == 23  # Must go down to the wall's opening and back up.


def test_already_at_destination(client):
    start = {"row": 1, "col": 10}
    response = client.post("/api/plan", json={"start": start, "destination_id": "lab"})
    assert response.status_code == 200
    assert response.json() == {"destination_id": "lab", "path": [start], "steps": 0}


def test_planning_uses_supplied_position_and_does_not_change_map(client):
    before = client.get("/api/map").json()
    first = client.post("/api/plan", json={"start": before["start"], "destination_id": "lab"}).json()
    second = client.post("/api/plan", json={"start": first["path"][-1], "destination_id": "storage"})
    assert second.status_code == 200
    assert second.json()["path"][0] == first["path"][-1]
    assert client.get("/api/map").json() == before


@pytest.mark.parametrize(
    "start",
    [
        {"row": -1, "col": 1},
        {"row": 12, "col": 1},
        {"row": 1, "col": 12},
        {"row": 1, "col": 5},  # Obstacle.
        {"row": 1.5, "col": 1},
        {"row": "1", "col": 1},
        {"row": True, "col": 1},
        {"row": 1},
        {"row": 1, "col": 1, "x": 0},
        None,
    ],
)
def test_invalid_start(client, start):
    response = client.post("/api/plan", json={"start": start, "destination_id": "lab"})
    assert response.status_code == 422
    assert "detail" in response.json()


@pytest.mark.parametrize("destination_id", ["unknown", "", None, 7])
def test_invalid_destination(client, destination_id):
    response = client.post("/api/plan", json={"start": {"row": 1, "col": 1}, "destination_id": destination_id})
    assert response.status_code == 422


@pytest.mark.parametrize("body", [{}, {"start": {"row": 1, "col": 1}}])
def test_missing_fields(client, body):
    assert client.post("/api/plan", json=body).status_code == 422


def test_no_route(client, monkeypatch):
    # Only this test changes the map, enclosing the otherwise valid start.
    monkeypatch.setattr(grid, "OBSTACLES", grid.OBSTACLES | {(0, 1), (2, 1), (1, 0), (1, 2)})
    response = client.post("/api/plan", json={"start": {"row": 1, "col": 1}, "destination_id": "lab"})
    assert response.status_code == 404
    assert response.json() == {"detail": "No route to this destination."}


def test_interactive_documentation(client):
    assert client.get("/docs").status_code == 200
    schema = client.get("/openapi.json").json()
    assert "/api/map" in schema["paths"]
    assert "/api/plan" in schema["paths"]
