"""The JSON shapes accepted and returned by the API."""

from pydantic import BaseModel, ConfigDict, Field


class Position(BaseModel):
    """Zero-based grid coordinates: row increases down, column right."""

    model_config = ConfigDict(extra="forbid", frozen=True)

    row: int = Field(ge=0, strict=True)
    col: int = Field(ge=0, strict=True)


class Destination(BaseModel):
    id: str
    name: str
    position: Position


class MapResponse(BaseModel):
    rows: int
    cols: int
    start: Position
    obstacles: list[Position]
    destinations: list[Destination]


class PlanRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    start: Position
    destination_id: str = Field(min_length=1)


class PlanResponse(BaseModel):
    destination_id: str
    path: list[Position]
    steps: int
