from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class DatabaseHealth(BaseModel):
    """Database connectivity status block returned by the health endpoint."""

    connected: bool
    status: Literal["connected", "disconnected"]
    detail: str


class HealthResponse(BaseModel):
    """Structured API health-check payload."""

    status: Literal["ok", "degraded"]
    service: str
    version: str
    environment: str
    database: DatabaseHealth
    timestamp: datetime
