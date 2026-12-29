from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin

if TYPE_CHECKING:
    from app.models.ai_run import AIRun
    from app.models.auth import RefreshToken
    from app.models.collaboration import ActivityLog, Comment, Notification
    from app.models.organization import Membership, Organization
    from app.models.project import ProjectMember
    from app.models.task import Task
    from app.models.team import TeamMember


class User(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Registered WorkSphere user account."""

    __tablename__ = "users"
    __table_args__ = (Index("ix_users_is_active", "is_active"),)

    email: Mapped[str] = mapped_column(String(255), nullable=False, unique=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=text("true")
    )
    is_verified: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
    last_login_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    owned_organizations: Mapped[list[Organization]] = relationship(
        back_populates="owner",
        foreign_keys="Organization.owner_id",
    )
    memberships: Mapped[list[Membership]] = relationship(
        back_populates="user",
        foreign_keys="Membership.user_id",
        cascade="all, delete-orphan",
    )
    team_memberships: Mapped[list[TeamMember]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    project_memberships: Mapped[list[ProjectMember]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
    assigned_tasks: Mapped[list[Task]] = relationship(
        back_populates="assignee",
        foreign_keys="Task.assignee_id",
    )
    reported_tasks: Mapped[list[Task]] = relationship(
        back_populates="reporter",
        foreign_keys="Task.reporter_id",
    )
    comments: Mapped[list[Comment]] = relationship(
        back_populates="author",
        cascade="all, delete-orphan",
    )
    activity_logs: Mapped[list[ActivityLog]] = relationship(
        back_populates="actor",
        foreign_keys="ActivityLog.actor_id",
    )
    notifications: Mapped[list[Notification]] = relationship(
        back_populates="recipient",
        foreign_keys="Notification.recipient_id",
        cascade="all, delete-orphan",
    )
    requested_ai_runs: Mapped[list[AIRun]] = relationship(
        back_populates="requester",
        foreign_keys="AIRun.requested_by",
    )
    refresh_tokens: Mapped[list[RefreshToken]] = relationship(
        back_populates="user",
        cascade="all, delete-orphan",
    )
