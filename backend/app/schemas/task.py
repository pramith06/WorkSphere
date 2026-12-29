import uuid
from datetime import UTC, date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.membership import MemberUserSummary

TaskStatus = Literal["todo", "in_progress", "in_review", "completed"]
TaskPriority = Literal["low", "medium", "high", "urgent"]
TaskSortField = Literal["created_at", "due_date", "priority", "position"]
SortOrder = Literal["asc", "desc"]


def parse_due_date_value(value: object) -> datetime | None:
    """Accept ISO date strings ('YYYY-MM-DD') or full ISO datetimes in UTC."""
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=UTC)
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day, tzinfo=UTC)
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return None
        if len(stripped) == 10 and stripped[4] == "-" and stripped[7] == "-":
            parsed_date = date.fromisoformat(stripped)
            return datetime(
                parsed_date.year, parsed_date.month, parsed_date.day, tzinfo=UTC
            )
        parsed_dt = datetime.fromisoformat(stripped.replace("Z", "+00:00"))
        return parsed_dt if parsed_dt.tzinfo else parsed_dt.replace(tzinfo=UTC)
    raise ValueError("Invalid due_date format.")


class TaskCreateBase(BaseModel):
    """Shared task creation fields."""

    parent_task_id: uuid.UUID | None = None
    title: str = Field(min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=4000)
    status: TaskStatus = "todo"
    priority: TaskPriority = "medium"
    assignee_id: uuid.UUID | None = None
    position: int = Field(default=0, ge=0)
    due_date: datetime | None = None

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Task title must contain at least 2 characters.")
        return stripped

    @field_validator("due_date", mode="before")
    @classmethod
    def normalize_due_date(cls, value: object) -> datetime | None:
        return parse_due_date_value(value)


class TaskCreate(TaskCreateBase):
    """Request payload for creating a task via /api/v1/tasks."""

    project_id: uuid.UUID
    organization_id: uuid.UUID | None = None


class ProjectTaskCreate(TaskCreateBase):
    """Request payload for creating a task via /api/v1/projects/{project_id}/tasks."""


class TaskUpdate(BaseModel):
    """Partial update payload for a task."""

    parent_task_id: uuid.UUID | None = None
    title: str | None = Field(default=None, min_length=2, max_length=255)
    description: str | None = Field(default=None, max_length=4000)
    status: TaskStatus | None = None
    priority: TaskPriority | None = None
    assignee_id: uuid.UUID | None = None
    reporter_id: uuid.UUID | None = None
    position: int | None = Field(default=None, ge=0)
    due_date: datetime | None = None

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Task title must contain at least 2 characters.")
        return stripped

    @field_validator("due_date", mode="before")
    @classmethod
    def normalize_due_date(cls, value: object) -> datetime | None:
        return parse_due_date_value(value)


class TaskResponse(BaseModel):
    """Serialized task representation with project & user summaries."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    organization_id: uuid.UUID
    project_id: uuid.UUID
    project_name: str | None = None
    project_key: str | None = None
    parent_task_id: uuid.UUID | None
    title: str
    description: str | None
    status: TaskStatus
    priority: TaskPriority
    assignee_id: uuid.UUID | None
    assignee: MemberUserSummary | None = None
    reporter_id: uuid.UUID | None
    creator: MemberUserSummary | None = None
    position: int
    due_date: datetime | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
