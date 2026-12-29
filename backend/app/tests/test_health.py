from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.db.session import get_db
from app.main import app


def test_health_endpoint_reports_ok_when_database_is_reachable() -> None:
    """Verify /api/v1/health returns status='ok' when SELECT 1 succeeds."""
    mock_session = MagicMock()
    mock_session.execute.return_value = 1

    app.dependency_overrides[get_db] = lambda: mock_session
    try:
        client = TestClient(app)
        response = client.get("/api/v1/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["service"] == "WorkSphere API"
    assert payload["database"]["connected"] is True
    assert payload["database"]["status"] == "connected"
    assert "timestamp" in payload


def test_health_endpoint_reports_degraded_when_database_is_unreachable() -> None:
    """Verify /api/v1/health reports degraded state if SQLAlchemy raises an error."""
    from sqlalchemy.exc import OperationalError

    mock_session = MagicMock()
    mock_session.execute.side_effect = OperationalError("SELECT 1", {}, Exception("down"))

    app.dependency_overrides[get_db] = lambda: mock_session
    try:
        client = TestClient(app)
        response = client.get("/api/v1/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "degraded"
    assert payload["database"]["connected"] is False
    assert payload["database"]["status"] == "disconnected"
