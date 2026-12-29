import uuid
from datetime import UTC, date, datetime, timedelta
from typing import Any

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.models.project import Project
from app.models.task import Task
from app.models.user import User


class TaskRepository:
    """Data-access layer for tasks, filtering, sorting, and pagination."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, task_id: uuid.UUID) -> Task | None:
        return self.db.get(Task, task_id)

    def list_tasks(
        self,
        *,
        accessible_project_ids: list[uuid.UUID],
        limit: int = 20,
        offset: int = 0,
        project_id: uuid.UUID | None = None,
        organization_id: uuid.UUID | None = None,
        status: str | None = None,
        priority: str | None = None,
        assignee_id: uuid.UUID | None = None,
        due_date: date | None = None,
        search: str | None = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
    ) -> tuple[list[Task], int]:
        if not accessible_project_ids:
            return [], 0

        filters = [Task.project_id.in_(accessible_project_ids)]
        if project_id is not None:
            filters.append(Task.project_id == project_id)
        if organization_id is not None:
            filters.append(Task.organization_id == organization_id)
        if status is not None:
            filters.append(Task.status == status)
        if priority is not None:
            filters.append(Task.priority == priority)
        if assignee_id is not None:
            filters.append(Task.assignee_id == assignee_id)
        if due_date is not None:
            day_start = datetime(
                due_date.year, due_date.month, due_date.day, tzinfo=UTC
            )
            day_end = day_start + timedelta(days=1)
            filters.append(Task.due_date >= day_start)
            filters.append(Task.due_date < day_end)
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    Task.title.ilike(pattern),
                    Task.description.ilike(pattern),
                )
            )

        count_stmt = select(func.count()).select_from(Task).where(*filters)
        total = int(self.db.scalar(count_stmt) or 0)

        priority_rank = case(
            (Task.priority == "low", 1),
            (Task.priority == "medium", 2),
            (Task.priority == "high", 3),
            (Task.priority == "urgent", 4),
            else_=0,
        )

        is_asc = sort_order == "asc"
        if sort_by == "due_date":
            primary_order = (
                Task.due_date.asc().nulls_last()
                if is_asc
                else Task.due_date.desc().nulls_last()
            )
        elif sort_by == "priority":
            primary_order = priority_rank.asc() if is_asc else priority_rank.desc()
        elif sort_by == "position":
            primary_order = Task.position.asc() if is_asc else Task.position.desc()
        else:
            primary_order = (
                Task.created_at.asc() if is_asc else Task.created_at.desc()
            )

        items_stmt = (
            select(Task)
            .where(*filters)
            .order_by(primary_order, Task.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        items = list(self.db.scalars(items_stmt).all())
        return items, total

    def get_tasks_related_maps(
        self, tasks: list[Task]
    ) -> tuple[dict[uuid.UUID, Project], dict[uuid.UUID, User]]:
        """Batch-load referenced projects and users (assignees + creators)."""
        project_ids = list({t.project_id for t in tasks})
        user_ids = list(
            {
                uid
                for t in tasks
                for uid in (t.assignee_id, t.reporter_id)
                if uid is not None
            }
        )

        projects_map: dict[uuid.UUID, Project] = {}
        if project_ids:
            projects = list(
                self.db.scalars(
                    select(Project).where(Project.id.in_(project_ids))
                ).all()
            )
            projects_map = {p.id: p for p in projects}

        users_map: dict[uuid.UUID, User] = {}
        if user_ids:
            users = list(
                self.db.scalars(
                    select(User).where(User.id.in_(user_ids))
                ).all()
            )
            users_map = {u.id: u for u in users}

        return projects_map, users_map

    def create(self, task: Task) -> Task:
        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)
        return task

    def update(self, task: Task, updates: dict[str, Any]) -> Task:
        for field, value in updates.items():
            setattr(task, field, value)
        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)
        return task

    def delete(self, task: Task) -> None:
        self.db.delete(task)
        self.db.commit()
