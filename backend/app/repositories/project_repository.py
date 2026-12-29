import uuid
from typing import Any

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.models.organization import Membership
from app.models.project import Project, ProjectMember
from app.models.task import Task
from app.models.team import Team
from app.models.user import User


class ProjectRepository:
    """Data-access layer for projects, project members, and task progress metrics."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, project_id: uuid.UUID) -> Project | None:
        return self.db.get(Project, project_id)

    def get_by_org_and_key(
        self, organization_id: uuid.UUID, key: str
    ) -> Project | None:
        stmt = select(Project).where(
            Project.organization_id == organization_id,
            Project.key == key,
        )
        return self.db.scalar(stmt)

    def get_team_by_id(self, team_id: uuid.UUID) -> Team | None:
        return self.db.get(Team, team_id)

    def get_accessible_project_ids_for_user(
        self, user_id: uuid.UUID, org_ids: list[uuid.UUID]
    ) -> list[uuid.UUID]:
        """
        Return project IDs accessible to user across organizations:
        - All projects in orgs where user is Owner/Admin
        - Projects in orgs where user is Member AND listed in project_members
        """
        if not org_ids:
            return []

        memberships = list(
            self.db.scalars(
                select(Membership).where(
                    Membership.user_id == user_id,
                    Membership.status == "active",
                    Membership.organization_id.in_(org_ids),
                )
            ).all()
        )
        privileged_orgs = [
            m.organization_id
            for m in memberships
            if m.role in ("owner", "admin")
        ]
        member_orgs = [
            m.organization_id for m in memberships if m.role == "member"
        ]

        conditions = []
        if privileged_orgs:
            conditions.append(Project.organization_id.in_(privileged_orgs))
        if member_orgs:
            member_proj_subq = select(ProjectMember.project_id).where(
                ProjectMember.user_id == user_id
            )
            conditions.append(
                (Project.organization_id.in_(member_orgs))
                & (Project.id.in_(member_proj_subq))
            )

        if not conditions:
            return []

        stmt = select(Project.id).where(or_(*conditions))
        return list(self.db.scalars(stmt).all())

    def list_projects(
        self,
        *,
        accessible_project_ids: list[uuid.UUID],
        limit: int = 20,
        offset: int = 0,
        organization_id: uuid.UUID | None = None,
        status: str | None = None,
        search: str | None = None,
    ) -> tuple[list[Project], int]:
        if not accessible_project_ids:
            return [], 0

        filters = [Project.id.in_(accessible_project_ids)]
        if organization_id is not None:
            filters.append(Project.organization_id == organization_id)
        if status is not None:
            filters.append(Project.status == status)
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    Project.name.ilike(pattern),
                    Project.key.ilike(pattern),
                    Project.description.ilike(pattern),
                )
            )

        count_stmt = select(func.count()).select_from(Project).where(*filters)
        total = self.db.scalar(count_stmt) or 0

        items_stmt = (
            select(Project)
            .where(*filters)
            .order_by(Project.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        items = list(self.db.scalars(items_stmt).all())
        return items, total

    def get_task_counts_for_projects(
        self, project_ids: list[uuid.UUID]
    ) -> dict[uuid.UUID, tuple[int, int]]:
        """Return {project_id: (total_tasks, completed_tasks)} in one query."""
        if not project_ids:
            return {}

        stmt = (
            select(
                Task.project_id,
                func.count(Task.id).label("total"),
                func.coalesce(
                    func.sum(case((Task.status == "completed", 1), else_=0)),
                    0,
                ).label("completed"),
            )
            .where(Task.project_id.in_(project_ids))
            .group_by(Task.project_id)
        )
        rows = self.db.execute(stmt).all()
        return {
            row.project_id: (int(row.total), int(row.completed)) for row in rows
        }

    def get_projects_metadata_maps(
        self, projects: list[Project]
    ) -> tuple[
        dict[uuid.UUID, tuple[int, int]],
        dict[uuid.UUID, User],
        dict[uuid.UUID, list[User]],
    ]:
        """Batch-load task counts, owners/creators, and project members."""
        project_ids = [p.id for p in projects]
        counts_map = self.get_task_counts_for_projects(project_ids)

        creator_ids = list({p.created_by for p in projects if p.created_by})
        owners_map: dict[uuid.UUID, User] = {}
        if creator_ids:
            owners = list(
                self.db.scalars(
                    select(User).where(User.id.in_(creator_ids))
                ).all()
            )
            owners_map = {u.id: u for u in owners}

        members_map: dict[uuid.UUID, list[User]] = {pid: [] for pid in project_ids}
        if project_ids:
            rows = self.db.execute(
                select(ProjectMember.project_id, User)
                .join(User, ProjectMember.user_id == User.id)
                .where(ProjectMember.project_id.in_(project_ids))
                .order_by(ProjectMember.created_at.asc())
            ).all()
            for pid, user in rows:
                members_map.setdefault(pid, []).append(user)

        return counts_map, owners_map, members_map

    def create_with_manager(
        self, project: Project, manager_membership: ProjectMember | None
    ) -> Project:
        self.db.add(project)
        self.db.flush()
        if manager_membership is not None:
            manager_membership.project_id = project.id
            self.db.add(manager_membership)
        self.db.commit()
        self.db.refresh(project)
        return project

    def update(self, project: Project, updates: dict[str, Any]) -> Project:
        for field, value in updates.items():
            setattr(project, field, value)
        self.db.add(project)
        self.db.commit()
        self.db.refresh(project)
        return project

    def delete(self, project: Project) -> None:
        self.db.delete(project)
        self.db.commit()

    def get_project_member(
        self, project_id: uuid.UUID, user_id: uuid.UUID
    ) -> ProjectMember | None:
        stmt = select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def list_project_members(
        self, project_id: uuid.UUID
    ) -> list[tuple[ProjectMember, User]]:
        stmt = (
            select(ProjectMember, User)
            .join(User, ProjectMember.user_id == User.id)
            .where(ProjectMember.project_id == project_id)
            .order_by(ProjectMember.created_at.asc())
        )
        return [(row[0], row[1]) for row in self.db.execute(stmt).all()]

    def add_project_member(self, member: ProjectMember) -> ProjectMember:
        self.db.add(member)
        self.db.commit()
        self.db.refresh(member)
        return member

    def delete_project_member(self, member: ProjectMember) -> None:
        self.db.delete(member)
        self.db.commit()
