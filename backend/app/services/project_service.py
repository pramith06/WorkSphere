import uuid

from app.core.exceptions import BusinessRuleError, ConflictError, ResourceNotFoundError
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.repositories.organization_repository import OrganizationRepository
from app.repositories.project_repository import ProjectRepository
from app.schemas.common import PaginatedResponse
from app.schemas.membership import MemberUserSummary
from app.schemas.project import (
    ProjectCreate,
    ProjectMemberAddRequest,
    ProjectMemberResponse,
    ProjectResponse,
    ProjectStatus,
    ProjectUpdate,
)
from app.services.rbac import (
    require_active_membership,
    require_org_roles,
    require_project_access,
)


class ProjectService:
    """Business logic for projects, members, and derived progress calculation."""

    def __init__(
        self,
        project_repo: ProjectRepository,
        org_repo: OrganizationRepository,
    ) -> None:
        self.project_repo = project_repo
        self.org_repo = org_repo

    @staticmethod
    def _build_response(
        project: Project,
        task_counts: tuple[int, int],
        owner_user: User | None,
        member_users: list[User],
    ) -> ProjectResponse:
        total_tasks, completed_tasks = task_counts
        if total_tasks > 0:
            progress = round((completed_tasks / total_tasks) * 100)
        elif project.status == "completed":
            progress = 100
        else:
            progress = 0

        return ProjectResponse(
            id=project.id,
            organization_id=project.organization_id,
            team_id=project.team_id,
            name=project.name,
            key=project.key,
            description=project.description,
            status=project.status,  # type: ignore[arg-type]
            start_date=project.start_date,
            end_date=project.end_date,
            created_by=project.created_by,
            owner=(
                MemberUserSummary.model_validate(owner_user)
                if owner_user is not None
                else None
            ),
            created_at=project.created_at,
            updated_at=project.updated_at,
            task_count=total_tasks,
            completed_task_count=completed_tasks,
            progress=progress,
            member_count=len(member_users),
            members=[MemberUserSummary.model_validate(u) for u in member_users],
        )

    def _serialize_many(self, projects: list[Project]) -> list[ProjectResponse]:
        counts_map, owners_map, members_map = (
            self.project_repo.get_projects_metadata_maps(projects)
        )
        return [
            self._build_response(
                project,
                counts_map.get(project.id, (0, 0)),
                owners_map.get(project.created_by) if project.created_by else None,
                members_map.get(project.id, []),
            )
            for project in projects
        ]

    def _validate_team_belongs_to_org(
        self, team_id: uuid.UUID, organization_id: uuid.UUID
    ) -> None:
        team = self.project_repo.get_team_by_id(team_id)
        if team is None:
            raise ResourceNotFoundError("Team", team_id)
        if team.organization_id != organization_id:
            raise BusinessRuleError(
                "Team does not belong to the specified organization."
            )

    def create_project(
        self, payload: ProjectCreate, current_user: User
    ) -> ProjectResponse:
        require_org_roles(
            self.org_repo,
            payload.organization_id,
            current_user.id,
            ("owner", "admin"),
        )

        if payload.team_id is not None:
            self._validate_team_belongs_to_org(
                payload.team_id, payload.organization_id
            )

        if (
            self.project_repo.get_by_org_and_key(
                payload.organization_id, payload.key
            )
            is not None
        ):
            raise ConflictError(
                f"Project key '{payload.key}' already exists in this organization."
            )

        project = Project(
            organization_id=payload.organization_id,
            team_id=payload.team_id,
            name=payload.name,
            key=payload.key,
            description=payload.description,
            status=payload.status,
            start_date=payload.start_date,
            end_date=payload.end_date,
            created_by=current_user.id,
        )
        manager = ProjectMember(user_id=current_user.id, role="manager")
        created = self.project_repo.create_with_manager(project, manager)
        return self._serialize_many([created])[0]

    def list_projects(
        self,
        current_user: User,
        *,
        page: int = 1,
        page_size: int = 20,
        organization_id: uuid.UUID | None = None,
        status: ProjectStatus | None = None,
        search: str | None = None,
    ) -> PaginatedResponse[ProjectResponse]:
        if organization_id is not None:
            require_active_membership(
                self.org_repo, organization_id, current_user.id
            )
            org_ids = [organization_id]
        else:
            org_ids = self.org_repo.get_active_organization_ids_for_user(
                current_user.id
            )

        accessible_project_ids = (
            self.project_repo.get_accessible_project_ids_for_user(
                current_user.id, org_ids
            )
        )
        offset = (page - 1) * page_size
        items, total = self.project_repo.list_projects(
            accessible_project_ids=accessible_project_ids,
            limit=page_size,
            offset=offset,
            organization_id=organization_id,
            status=status,
            search=search,
        )
        return PaginatedResponse.build(
            items=self._serialize_many(items),
            total=total,
            page=page,
            page_size=page_size,
        )

    def get_project(
        self, project_id: uuid.UUID, current_user: User
    ) -> ProjectResponse:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise ResourceNotFoundError("Project", project_id)

        require_project_access(
            self.org_repo, self.project_repo, project, current_user.id
        )
        return self._serialize_many([project])[0]

    def update_project(
        self,
        project_id: uuid.UUID,
        payload: ProjectUpdate,
        current_user: User,
    ) -> ProjectResponse:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise ResourceNotFoundError("Project", project_id)

        require_project_access(
            self.org_repo,
            self.project_repo,
            project,
            current_user.id,
            require_manage=True,
        )

        updates = payload.model_dump(exclude_unset=True)

        if "team_id" in updates and updates["team_id"] is not None:
            self._validate_team_belongs_to_org(
                updates["team_id"], project.organization_id
            )

        if "key" in updates and updates["key"] is not None:
            existing = self.project_repo.get_by_org_and_key(
                project.organization_id, updates["key"]
            )
            if existing is not None and existing.id != project.id:
                raise ConflictError(
                    f"Project key '{updates['key']}' already exists in this organization."
                )

        effective_start = updates.get("start_date", project.start_date)
        effective_end = updates.get("end_date", project.end_date)
        if (
            effective_start is not None
            and effective_end is not None
            and effective_end < effective_start
        ):
            raise BusinessRuleError(
                "end_date cannot be earlier than start_date."
            )

        updated = self.project_repo.update(project, updates)
        return self._serialize_many([updated])[0]

    def delete_project(
        self, project_id: uuid.UUID, current_user: User
    ) -> None:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise ResourceNotFoundError("Project", project_id)

        require_org_roles(
            self.org_repo,
            project.organization_id,
            current_user.id,
            ("owner",),
        )
        self.project_repo.delete(project)

    def list_project_members(
        self, project_id: uuid.UUID, current_user: User
    ) -> list[ProjectMemberResponse]:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise ResourceNotFoundError("Project", project_id)

        require_project_access(
            self.org_repo, self.project_repo, project, current_user.id
        )

        rows = self.project_repo.list_project_members(project.id)
        return [
            ProjectMemberResponse(
                id=member.id,
                project_id=member.project_id,
                user_id=member.user_id,
                role=member.role,  # type: ignore[arg-type]
                created_at=member.created_at,
                user=MemberUserSummary.model_validate(user),
            )
            for member, user in rows
        ]

    def add_project_member(
        self,
        project_id: uuid.UUID,
        payload: ProjectMemberAddRequest,
        current_user: User,
    ) -> ProjectMemberResponse:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise ResourceNotFoundError("Project", project_id)

        require_project_access(
            self.org_repo,
            self.project_repo,
            project,
            current_user.id,
            require_manage=True,
        )

        target_user = self.org_repo.get_user_by_id(payload.user_id)
        if target_user is None or not target_user.is_active:
            raise ResourceNotFoundError("User", payload.user_id)

        if (
            self.org_repo.get_active_membership(
                project.organization_id, payload.user_id
            )
            is None
        ):
            raise BusinessRuleError(
                "User must be an active member of the organization before joining this project."
            )

        if (
            self.project_repo.get_project_member(project.id, payload.user_id)
            is not None
        ):
            raise ConflictError(
                "This user is already a member of the project."
            )

        created = self.project_repo.add_project_member(
            ProjectMember(
                project_id=project.id,
                user_id=payload.user_id,
                role=payload.role,
            )
        )
        return ProjectMemberResponse(
            id=created.id,
            project_id=created.project_id,
            user_id=created.user_id,
            role=created.role,  # type: ignore[arg-type]
            created_at=created.created_at,
            user=MemberUserSummary.model_validate(target_user),
        )

    def remove_project_member(
        self,
        project_id: uuid.UUID,
        target_user_id: uuid.UUID,
        current_user: User,
    ) -> None:
        project = self.project_repo.get_by_id(project_id)
        if project is None:
            raise ResourceNotFoundError("Project", project_id)

        require_project_access(
            self.org_repo,
            self.project_repo,
            project,
            current_user.id,
            require_manage=True,
        )

        member = self.project_repo.get_project_member(project.id, target_user_id)
        if member is None:
            raise ResourceNotFoundError("Project member", target_user_id)

        self.project_repo.delete_project_member(member)
