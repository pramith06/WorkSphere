from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import check_database_connection, get_db
from app.schemas.health import DatabaseHealth, HealthResponse

router = APIRouter(tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Check API and PostgreSQL health",
)
def health_check(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Return service metadata and live PostgreSQL connectivity status."""
    db_ok, db_detail = check_database_connection(db)
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.APP_ENV,
        database=DatabaseHealth(
            connected=db_ok,
            status="connected" if db_ok else "disconnected",
            detail=db_detail,
        ),
        timestamp=datetime.now(UTC),
    )
