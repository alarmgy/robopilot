"""Real OpenAI SDK parsing over a mocked HTTP transport: no paid/network calls."""
import json

import httpx2
import pytest
from fastapi.testclient import TestClient
from openai import OpenAI

from app import commands, grid
from app.main import app


@pytest.fixture
def setup(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test-key-not-real")
    monkeypatch.setenv("OPENAI_MODEL", "gpt-4.1-mini")
    captured = []
    reply = {"text": '{"destination_id":"lab"}', "status": 200, "completed": True}

    def handle(request):
        captured.append(json.loads(request.content))
        if reply.get("timeout"):
            raise httpx2.ReadTimeout("secret provider details", request=request)
        if reply.get("connection"):
            raise httpx2.ConnectError("secret provider details", request=request)
        if reply["status"] != 200:
            return httpx2.Response(reply["status"], json={"error": {"message": "secret provider details", "type": "api_error"}})
        content = [{"type": "refusal", "refusal": "Refused"}] if reply.get("refusal") else [
            {"type": "output_text", "text": reply["text"], "annotations": []}
        ]
        return httpx2.Response(200, json={
            "id": "resp_test", "object": "response", "created_at": 0,
            "model": "gpt-4.1-mini", "status": "completed" if reply["completed"] else "incomplete",
            "output": [{"id": "msg_test", "type": "message", "role": "assistant", "status": "completed", "content": content}],
        })

    def factory(**kwargs):
        assert kwargs["timeout"] == 8.0
        assert kwargs["max_retries"] == 0
        return OpenAI(**kwargs, http_client=httpx2.Client(transport=httpx2.MockTransport(handle)))

    monkeypatch.setattr(commands, "OpenAI", factory)
    with TestClient(app) as client:
        yield client, reply, captured


def send(client, command="Take me to the laboratory", start=None):
    return client.post("/api/command", json={"start": start or {"row": 1, "col": 1}, "command": command})


@pytest.mark.parametrize("destination", ["lab", "storage", "charging_station"])
def test_command_reuses_exact_astar_route(setup, destination):
    client, reply, captured = setup
    reply["text"] = json.dumps({"destination_id": destination})
    response = send(client)
    assert response.status_code == 200
    expected = client.post("/api/plan", json={"start": {"row": 1, "col": 1}, "destination_id": destination})
    assert response.json() == expected.json()
    payload = captured[0]
    assert payload["input"] == [{"role": "user", "content": "Take me to the laboratory"}]
    assert payload["model"] == "gpt-4.1-mini"
    assert payload["store"] is False
    assert payload["text"]["format"]["strict"] is True
    schema = payload["text"]["format"]["schema"]
    assert schema["additionalProperties"] is False
    assert schema["required"] == ["destination_id"]


def test_missing_key_preserves_buttons(setup, monkeypatch):
    client, _, captured = setup
    monkeypatch.delenv("OPENAI_API_KEY")
    assert send(client).status_code == 503
    assert client.get("/api/map").status_code == 200
    assert client.post("/api/plan", json={"start": {"row": 1, "col": 1}, "destination_id": "lab"}).status_code == 200
    assert captured == []


@pytest.mark.parametrize("command", ["", "   ", "x" * 501, None, 42])
def test_invalid_command_before_api_call(setup, command):
    client, _, captured = setup
    assert send(client, command).status_code == 422
    assert captured == []


@pytest.mark.parametrize("start", [{"row": 12, "col": 0}, {"row": 1, "col": 5}, {"row": -1, "col": 0}])
def test_invalid_start_before_api_call(setup, start):
    client, _, captured = setup
    assert send(client, start=start).status_code == 422
    assert captured == []


@pytest.mark.parametrize("command", ["go somewhere", "lab then storage", "tell a joke", "go to the moon"])
def test_unsupported_interpretation(setup, command):
    client, reply, _ = setup
    reply["text"] = '{"destination_id":null}'
    response = send(client, command)
    assert response.status_code == 422
    assert "one destination" in response.json()["detail"]


@pytest.mark.parametrize("text", ['{"destination_id":"moon"}', '{"destination_id":"lab","path":[]}', 'not json'])
def test_sdk_rejects_invalid_structured_output(setup, text):
    client, reply, _ = setup
    reply["text"] = text
    assert send(client).status_code == 502


def test_refusal(setup):
    client, reply, _ = setup
    reply["refusal"] = True
    assert send(client).status_code == 422


def test_incomplete_response(setup):
    client, reply, _ = setup
    reply["completed"] = False
    assert send(client).status_code == 502


@pytest.mark.parametrize("provider_status, expected", [(401, 503), (429, 503), (500, 502)])
def test_provider_errors_are_sanitized(setup, provider_status, expected):
    client, reply, captured = setup
    reply["status"] = provider_status
    response = send(client)
    assert response.status_code == expected
    assert "secret" not in response.text
    assert len(captured) == 1


@pytest.mark.parametrize("failure, expected", [("timeout", 504), ("connection", 502)])
def test_transport_failures(setup, failure, expected):
    client, reply, _ = setup
    reply[failure] = True
    response = send(client)
    assert response.status_code == expected
    assert "secret" not in response.text


def test_already_there_and_unreachable(setup, monkeypatch):
    client, _, _ = setup
    assert send(client, start={"row": 1, "col": 10}).json()["steps"] == 0
    monkeypatch.setattr(grid, "OBSTACLES", grid.OBSTACLES | {(0, 1), (2, 1), (1, 0), (1, 2)})
    assert send(client).status_code == 404


def mission(client, **fields):
    return client.post("/api/mission", json={"start": {"row": 1, "col": 1}, **fields})


def test_three_stops_and_structured_interpretation(setup, monkeypatch):
    client, reply, captured = setup
    ids = ["lab", "storage", "charging_station"]
    reply["text"] = json.dumps({"destination_ids": ids})
    result = mission(client, command="Lab then storage then recharge")
    assert result.status_code == 200
    assert captured[0]["text"]["format"]["schema"]["required"] == ["destination_ids"]
    monkeypatch.delenv("OPENAI_API_KEY")
    assert mission(client, destination_ids=ids).json() == result.json()
    assert len(captured) == 1
    data = result.json()
    assert data["total_steps"] == 41
    assert data["estimated_ms"] == 8200
    assert [s["steps"] for s in data["segments"]] == [23, 9, 9]
    start = {"row": 1, "col": 1}
    for key, segment in zip(ids, data["segments"], strict=True):
        assert segment == client.post("/api/plan", json={"start": start, "destination_id": key}).json()
        start = segment["path"][-1]
    assert start == {"row": 10, "col": 1}


def test_repeat_stops_at_limit(setup):
    client, _, captured = setup
    data = mission(client, destination_ids=["lab"] * 10).json()
    assert [s["steps"] for s in data["segments"]] == [23] + [0] * 9
    assert data["estimated_ms"] == 4600
    assert captured == []


@pytest.mark.parametrize("fields", [
    {}, {"command": "  "}, {"command": "lab", "destination_ids": ["lab"]},
    {"destination_ids": []}, {"destination_ids": ["lab", "moon"]},
    {"destination_ids": ["lab"] * 11}, {"destination_ids": [True]},
    {"command": "lab", "start": {"row": 1, "col": 5}},
    {"command": "lab", "start": {"row": 1, "col": 12}},
    {"destination_ids": ["lab"], "path": []},
])
def test_invalid_mission_before_provider(setup, fields):
    client, _, captured = setup
    assert mission(client, **fields).status_code == 422
    assert captured == []


@pytest.mark.parametrize("ids,status", [
    (None, 422), ([], 502), (["lab", "moon"], 502), (["lab"] * 11, 502), ("lab", 502),
])
def test_invalid_mission_interpretation(setup, ids, status):
    client, reply, _ = setup
    reply["text"] = json.dumps({"destination_ids": ids})
    response = mission(client, command="Lab or storage?")
    assert response.status_code == status
    assert "segments" not in response.json()


def test_second_stop_unreachable_has_no_partial_plan(setup, monkeypatch):
    client, _, _ = setup
    monkeypatch.setattr(grid, "OBSTACLES", grid.OBSTACLES | {(9, 10), (11, 10), (10, 9), (10, 11)})
    result = mission(client, destination_ids=["lab", "storage"])
    assert result.status_code == 404
    assert result.json() == {"detail": "No route to stop 2 (storage)."}
