from __future__ import annotations

import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import MetaData, create_engine, event
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.session import get_db
from app.main import app
from app.models import Base


@compiles(JSONB, "sqlite")
def _compile_jsonb_sqlite(_type: JSONB, _compiler: object, **_kw: object) -> str:
    return "JSON"


@compiles(PG_UUID, "sqlite")
def _compile_uuid_sqlite(_type: PG_UUID, _compiler: object, **_kw: object) -> str:
    return "CHAR(36)"


def _create_sqlite_compatible_metadata() -> MetaData:
    """Clone Base.metadata and strip PostgreSQL-only server defaults for SQLite tests."""
    test_metadata = MetaData()
    for table in Base.metadata.tables.values():
        cloned = table.to_metadata(test_metadata)
        for col in cloned.columns:
            if col.server_default is not None:
                default_sql = str(getattr(col.server_default, "arg", ""))
                if "gen_random_uuid" in default_sql or "::jsonb" in default_sql:
                    col.server_default = None
    return test_metadata


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    """
    Provide an isolated database session per test.
    Uses TEST_DATABASE_URL (PostgreSQL) when set, otherwise isolated in-memory SQLite.
    """
    test_db_url = os.getenv("TEST_DATABASE_URL")

    if test_db_url:
        engine = create_engine(test_db_url, pool_pre_ping=True, future=True)
        Base.metadata.create_all(bind=engine)
    else:
        engine = create_engine(
            "sqlite+pysqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
            future=True,
        )

        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection: object, _record: object) -> None:
            cursor = dbapi_connection.cursor()  # type: ignore[attr-defined]
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        sqlite_metadata = _create_sqlite_compatible_metadata()
        sqlite_metadata.create_all(bind=engine)

    TestingSessionLocal = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )

    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        if test_db_url:
            Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the isolated test DB session."""

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
