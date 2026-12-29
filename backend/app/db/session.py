from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings

engine = create_engine(
    settings.sqlalchemy_database_uri,
    pool_pre_ping=True,
    future=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
    class_=Session,
)


def get_db() -> Generator[Session, None, None]:
    """Yield a SQLAlchemy session per request and close it afterward."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection(db: Session) -> tuple[bool, str]:
    """Execute a lightweight query to verify PostgreSQL reachability."""
    try:
        db.execute(text("SELECT 1"))
        return True, "PostgreSQL connection healthy."
    except SQLAlchemyError as exc:
        # Return concise reason without leaking connection string credentials
        return False, f"PostgreSQL connection failed: {exc.__class__.__name__}"
