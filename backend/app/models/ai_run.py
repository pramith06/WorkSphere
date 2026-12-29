from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING, Any

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.organization import Organization
    from app.models.project import Project
    from app.models.task import Task
    from app.models.user import User


class AIRun(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Tracks AI assistant invocations and human review status before persistence."""

    __tablename__ = "ai_runs"
    __table_args__ = (
        CheckConstraint(
            "feature_type IN ('task_generator', 'project_assistant', "
            "'discussion_summarizer', 'priority_suggestion', 'report_generator')",
            name="feature_type",
        ),
        CheckConstraint(
            "status IN ('pending', 'completed', 'failed', 'applied', 'discarded')",
            name="status",
        ),
        CheckConstraint("tokens_used IS NULL OR tokens_used >= 0", name="tokens_used"),
        CheckConstraint("latency_ms IS NULL OR latency_ms >= 0", name="latency_ms"),
        Index("ix_ai_runs_organization_id", "organization_id"),
        Index("ix_ai_runs_project_id", "project_id"),
        Index("ix_ai_runs_requested_by", "requested_by"),
        Index("ix_ai_runs_feature_status", "feature_type", "status"),
    )

    organization_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        nullable=False,
    )
    project_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("projects.id", ondelete="SET NULL"),
        nullable=True,
    )
    task_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("tasks.id", ondelete="SET NULL"),
        nullable=True,
    )
    requested_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    feature_type: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="pending", server_default=text("'pending'")
    )
    model_name: Mapped[str] = mapped_column(String(80), nullable=False)
    input_payload: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        server_default=text("'{}'::jsonb"),
    )
    output_payload: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    tokens_used: Mapped[int | None] = mapped_column(Integer, nullable=True)
    latency_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    organization: Mapped[Organization] = relationship(back_populates="ai_runs")
    project: Mapped[Project | None] = relationship(back_populates="ai_runs")
    task: Mapped[Task | None] = relationship(back_populates="ai_runs")
    requester: Mapped[User | None] = relationship(
        back_populates="requested_ai_runs",
        foreign_keys=[requested_by],
    )
    reviewer: Mapped[User | None] = relationship(foreign_keys=[reviewed_by])
