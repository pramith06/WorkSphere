import re
import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from app.schemas.membership import MemberUserSummary

ProjectStatus = Literal["planned", "active", "on_hold", "completed", "archived"]
ProjectMemberRole = Literal["manager", "contributor", "viewer"]

PROJECT_KEY_PATTERN = re.compile(r"^[A-Z0-9][A-Z0-9-]{1,15}$")


class ProjectCreate(BaseModel):
    """Request payload for creating a project inside an organization."""

    organization_id: uuid.UUID
    team_id: uuid.UUID | None = None
    name: str = Field(min_length=2, max_length=200)
    key: str = Field(min_length=2, max_length=16)
    description: str | None = Field(default=None, max_length=4000)
    status: ProjectStatus = "active"
    start_date: date | None = None
    end_date: date | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Project name must contain at least 2 characters.")
        return stripped

    @field_validator("key")
    @classmethod
    def normalize_key(cls, value: str) -> str:
        normalized = value.strip().upper()
        if not PROJECT_KEY_PATTERN.match(normalized):
            raise ValueError(
                "Project key must be 2–16 uppercase alphanumeric or hyphen characters."
            )
        return normalized

    @model_validator(mode="after")
    def validate_date_range(self) -> "ProjectCreate":
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class ProjectUpdate(BaseModel):
    """Partial update payload for a project."""

    team_id: uuid.UUID | None = None
    name: str | None = Field(default=None, min_length=2, max_length=200)
    key: str | None = Field(default=None, min_length=2, max_length=16)
    description: str | None = Field(default=None, max_length=4000)
    status: ProjectStatus | None = None
    start_date: date | None = None
    end_date: date | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Project name must contain at least 2 characters.")
        return stripped

    @field_validator("key")
    @classmethod
    def normalize_key(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().upper()
        if not PROJECT_KEY_PATTERN.match(normalized):
            raise ValueError(
                "Project key must be 2–16 uppercase alphanumeric or hyphen characters."
            )
        return normalized

    @model_validator(mode="after")
    def validate_date_range(self) -> "ProjectUpdate":
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class ProjectMemberAddRequest(BaseModel):
    """Request payload for adding an organization member to a project."""

    user_id: uuid.UUID
    role: ProjectMemberRole = "contributor"


class ProjectMemberResponse(BaseModel):
    """Serialized project membership with user profile summary."""

    id: uuid.UUID
    project_id: uuid.UUID
    user_id: uuid.UUID
    role: ProjectMemberRole
    created_at: datetime
    user: MemberUserSummary


class ProjectResponse(BaseModel):
    """Serialized project representation with derived task progress & members."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    team_id: uuid.UUID | None
    name: str
    key: str
    description: str | None
    status: ProjectStatus
    start_date: date | None
    end_date: date | None
    created_by: uuid.UUID | None
    owner: MemberUserSummary | None = None
    created_at: datetime
    updated_at: datetime
    task_count: int = 0
    completed_task_count: int = 0
    progress: int = 0
    member_count: int = 0
    members: list[MemberUserSummary] = []
