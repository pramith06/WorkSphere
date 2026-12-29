import uuid
from datetime import UTC, date, datetime

from app.core.exceptions import (
    BusinessRuleError,
    ForbiddenError,
    ResourceNotFoundError,
)
from app.models.project import Project, ProjectMember
from app.models.task import Task
from app.models.user import User
from app.repositories.organization_repository import OrganizationRepository
from app.repositories.project_repository import ProjectRepository
from app.repositories.task_repository import TaskRepository
from app.schemas.common import PaginatedResponse
from app.schemas.membership import MemberUserSummary
from app.schemas.task import (
    ProjectTaskCreate,
    SortOrder,
    TaskCreate,
    TaskPriority,
    TaskResponse,
    TaskSortField,
    TaskStatus,
    TaskUpdate,
)
from app.services.rbac import require_active_membership, require_project_access


class TaskService:
    """Business logic for tasks, filtering/sorting/pagination, and RBAC."""

    def __init__(
        self,
        task_repo: TaskRepository,
        project_repo: ProjectRepository,
        org_repo: OrganizationRepository,
    ) -> None:
        self.task_repo = task_repo
        self.project_repo = project_repo
        self.org_repo = org_repo

    def _serialize_many(self, tasks: list[Task]) -> list[TaskResponse]:
        projects_map, users_map = self.task_repo.get_tasks_related_maps(tasks)
        results: list[TaskResponse] = []
        for task in tasks:
            project = projects_map.get(task.project_id)
            assignee = users_map.get(task.assignee_id) if task.assignee_id else None
            creator = users_map.get(task.reporter_id) if task.reporter_id else None
            base = TaskResponse.model_validate(task)
            results.append(
                base.model_copy(
                    update={
                        "project_name": project.name if project else None,
                        "project_key": project.key if project else None,
                        "assignee": (
                            MemberUserSummary.model_validate(assignee)
                            if assignee
                            else None
                        ),
                        "creator": (
                            MemberUserSummary.model_validate(creator)
                            if creator
                            else None
                        ),
                    }
                )
            )
        return results

    def _validate_and_enroll_assignee(
        self, user_id: uuid.UUID | None, project: Project, label: str
    ) -> None:
        if user_id is None:
            return
        if self.org_repo.get_user_by_id(user_id) is None:
            raise ResourceNotFoundError(label, user_id)
        membership = self.org_repo.get_active_membership(
            project.organization_id, user_id
        )
        if membership is None:
            raise BusinessRuleError(
                f"{label} must be an active member of the organization."
            )
        if (
            label == "Assignee"
            and membership.role == "member"
            and self.project_repo.get_project_member(project.id, user_id) is None
        ):
            # Auto-enroll assigned org members as project contributors so they can view/work on their tasks.
            self.project_repo.add_project_member(
                ProjectMember(
                    project_id=project.id,
                    user_id=user_id,
                    role="contributor",
                )
            )

    def _validate_parent_task(
        self,
        parent_task_id: uuid.UUID,
        project_id: uuid.UUID,
        current_task_id: uuid.UUID | None = None,
    ) -> None:
        if current_task_id is not None and parent_task_id == current_task_id:
            raise BusinessRuleError("A task cannot be its own parent task.")
        parent = self.task_repo.get_by_id(parent_task_id)
        if parent is None:
            raise ResourceNotFoundError("Parent task", parent_task_id)
        if parent.project_id != project_id:
            raise BusinessRuleError(
                "Parent task must belong to the same project."
            )

    def create_task(self, payload: TaskCreate, current_user: User) -> TaskResponse:
        project = self.project_repo.get_by_id(payload.project_id)
        if project is None:
            raise ResourceNotFoundError("Project", payload.project_id)

        require_project_access(
            self.org_repo,
            self.project_repo,
            project,
            current_user.id,
            require_write=True,
        )

        if (
            payload.organization_id is not None
            and payload.organization_id != project.organization_id
        ):
            raise BusinessRuleError(
                "organization_id does not match the selected project's organization."
            )

        if payload.parent_task_id is not None:
            self._validate_parent_task(payload.parent_task_id, project.id)

        self._validate_and_enroll_assignee(
            payload.assignee_id, project, "Assignee"
        )

        completed_at = (
            datetime.now(UTC) if payload.status == "completed" else None
        )

        task = Task(
            organization_id=project.organization_id,
            project_id=project.id,
            parent_task_id=payload.parent_task_id,
            title=payload.title,
            description=payload.description,
            status=payload.status,
            priority=payload.priority,
            assignee_id=payload.assignee_id,
            reporter_id=current_user.id,
            position=payload.position,
            due_date=payload.due_date,
            completed_at=completed_at,
        )
        created = self.task_repo.create(task)
        return self._serialize_many([created])[0]

    def create_task_in_project(
        self,
        project_id: uuid.UUID,
        payload: ProjectTaskCreate,
        current_user: User,
    ) -> TaskResponse:
        full_payload = TaskCreate(
            project_id=project_id,
            parent_task_id=payload.parent_task_id,
            title=payload.title,
            description=payload.description,
            status=payload.status,
            priority=payload.priority,
            assignee_id=payload.assignee_id,
            position=payload.position,
            due_date=payload.due_date,
        )
        return self.create_task(full_payload, current_user)

    def list_tasks(
        self,
        current_user: User,
        *,
        page: int = 1,
        page_size: int = 20,
        project_id: uuid.UUID | None = None,
        organization_id: uuid.UUID | None = None,
        status: TaskStatus | None = None,
        priority: TaskPriority | None = None,
        assignee_id: uuid.UUID | None = None,
        assigned_to_me: bool = False,
        due_date: date | None = None,
        search: str | None = None,
        sort_by: TaskSortField = "created_at",
        sort_order: SortOrder = "desc",
    ) -> PaginatedResponse[TaskResponse]:
        if project_id is not None:
            project = self.project_repo.get_by_id(project_id)
            if project is None:
                raise ResourceNotFoundError("Project", project_id)
            require_project_access(
                self.org_repo, self.project_repo, project, current_user.id
            )
            if (
                organization_id is not None
                and organization_id != project.organization_id
            ):
                raise BusinessRuleError(
                    "organization_id does not match the specified project's organization."
                )
            accessible_project_ids = [project.id]
        else:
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

        effective_assignee = current_user.id if assigned_to_me else assignee_id
        offset = (page - 1) * page_size

        items, total = self.task_repo.list_tasks(
            accessible_project_ids=accessible_project_ids,
            limit=page_size,
            offset=offset,
            project_id=project_id,
            organization_id=organization_id,
            status=status,
            priority=priority,
            assignee_id=effective_assignee,
            due_date=due_date,
            search=search,
            sort_by=sort_by,
            sort_order=sort_order,
        )
        return PaginatedResponse.build(
            items=self._serialize_many(items),
            total=total,
            page=page,
            page_size=page_size,
        )

    def get_task(self, task_id: uuid.UUID, current_user: User) -> TaskResponse:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise ResourceNotFoundError("Task", task_id)

        project = self.project_repo.get_by_id(task.project_id)
        if project is None:
            raise ResourceNotFoundError("Project", task.project_id)

        require_project_access(
            self.org_repo, self.project_repo, project, current_user.id
        )
        return self._serialize_many([task])[0]

    def update_task(
        self, task_id: uuid.UUID, payload: TaskUpdate, current_user: User
    ) -> TaskResponse:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise ResourceNotFoundError("Task", task_id)

        project = self.project_repo.get_by_id(task.project_id)
        if project is None:
            raise ResourceNotFoundError("Project", task.project_id)

        org_membership, project_member = require_project_access(
            self.org_repo,
            self.project_repo,
            project,
            current_user.id,
            require_write=True,
        )

        is_project_manager = (
            project_member is not None and project_member.role == "manager"
        )
        if (
            org_membership.role == "member"
            and not is_project_manager
            and current_user.id not in (task.assignee_id, task.reporter_id)
        ):
            raise ForbiddenError(
                "Members can only update tasks assigned to or reported by them."
            )

        updates = payload.model_dump(exclude_unset=True)

        if "parent_task_id" in updates and updates["parent_task_id"] is not None:
            self._validate_parent_task(
                updates["parent_task_id"], task.project_id, current_task_id=task.id
            )

        if "assignee_id" in updates:
            self._validate_and_enroll_assignee(
                updates["assignee_id"], project, "Assignee"
            )
        if "reporter_id" in updates:
            self._validate_and_enroll_assignee(
                updates["reporter_id"], project, "Reporter"
            )

        if "status" in updates and updates["status"] is not None:
            if updates["status"] == "completed" and task.completed_at is None:
                updates["completed_at"] = datetime.now(UTC)
            elif updates["status"] != "completed":
                updates["completed_at"] = None

        updated = self.task_repo.update(task, updates)
        return self._serialize_many([updated])[0]

    def delete_task(self, task_id: uuid.UUID, current_user: User) -> None:
        task = self.task_repo.get_by_id(task_id)
        if task is None:
            raise ResourceNotFoundError("Task", task_id)

        project = self.project_repo.get_by_id(task.project_id)
        if project is None:
            raise ResourceNotFoundError("Project", task.project_id)

        require_project_access(
            self.org_repo,
            self.project_repo,
            project,
            current_user.id,
            require_manage=True,
        )
        self.task_repo.delete(task)
