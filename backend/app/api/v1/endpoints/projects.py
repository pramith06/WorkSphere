import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.dependencies import (
    get_current_active_user,
    get_project_service,
    get_task_service,
)
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.project import (
    ProjectCreate,
    ProjectMemberAddRequest,
    ProjectMemberResponse,
    ProjectResponse,
    ProjectStatus,
    ProjectUpdate,
)
from app.schemas.task import (
    ProjectTaskCreate,
    SortOrder,
    TaskPriority,
    TaskResponse,
    TaskSortField,
    TaskStatus,
)
from app.services.project_service import ProjectService
from app.services.task_service import TaskService

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.post(
    "",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a project (Owner or Admin)",
)
def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> ProjectResponse:
    """Create a project inside an organization where caller is Owner or Admin."""
    return service.create_project(payload, current_user)


@router.get(
    "",
    response_model=PaginatedResponse[ProjectResponse],
    summary="List accessible projects",
)
def list_projects(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    limit: int | None = Query(default=None, ge=1, le=100),
    organization_id: uuid.UUID | None = Query(default=None),
    status_filter: ProjectStatus | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None, max_length=120),
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> PaginatedResponse[ProjectResponse]:
    """List projects scoped to the authenticated user's accessible projects."""
    effective_size = limit if limit is not None else page_size
    return service.list_projects(
        current_user,
        page=page,
        page_size=effective_size,
        organization_id=organization_id,
        status=status_filter,
        search=search,
    )


@router.get(
    "/{project_id}",
    response_model=ProjectResponse,
    summary="Get an accessible project by ID",
)
def get_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> ProjectResponse:
    """Fetch a project if the caller has organization/project access."""
    return service.get_project(project_id, current_user)


@router.patch(
    "/{project_id}",
    response_model=ProjectResponse,
    summary="Update a project (Owner, Admin, or Project Manager)",
)
def update_project(
    project_id: uuid.UUID,
    payload: ProjectUpdate,
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> ProjectResponse:
    """Partially update an existing project."""
    return service.update_project(project_id, payload, current_user)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a project (Owner only)",
)
def delete_project(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> Response:
    """Delete a project and its cascading tasks (requires Owner role)."""
    service.delete_project(project_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/{project_id}/members",
    response_model=list[ProjectMemberResponse],
    summary="List project members",
)
def list_project_members(
    project_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> list[ProjectMemberResponse]:
    """List users assigned to a project."""
    return service.list_project_members(project_id, current_user)


@router.post(
    "/{project_id}/members",
    response_model=ProjectMemberResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add an organization member to a project",
)
def add_project_member(
    project_id: uuid.UUID,
    payload: ProjectMemberAddRequest,
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> ProjectMemberResponse:
    """Add an active organization member to this project."""
    return service.add_project_member(project_id, payload, current_user)


@router.delete(
    "/{project_id}/members/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a member from a project",
)
def remove_project_member(
    project_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: ProjectService = Depends(get_project_service),
) -> Response:
    """Remove a project member (requires Owner, Admin, or Project Manager)."""
    service.remove_project_member(project_id, user_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{project_id}/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a task inside a project",
)
def create_project_task(
    project_id: uuid.UUID,
    payload: ProjectTaskCreate,
    current_user: User = Depends(get_current_active_user),
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    """Create a task scoped to the specified project."""
    return service.create_task_in_project(project_id, payload, current_user)


@router.get(
    "/{project_id}/tasks",
    response_model=PaginatedResponse[TaskResponse],
    summary="List tasks in a project with filtering, sorting, and pagination",
)
def list_project_tasks(
    project_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=200),
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    priority: TaskPriority | None = Query(default=None),
    assignee_id: uuid.UUID | None = Query(default=None),
    due_date: date | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    sort_by: TaskSortField = Query(default="created_at"),
    sort_order: SortOrder = Query(default="desc"),
    current_user: User = Depends(get_current_active_user),
    service: TaskService = Depends(get_task_service),
) -> PaginatedResponse[TaskResponse]:
    """List tasks belonging to a specific accessible project."""
    return service.list_tasks(
        current_user,
        page=page,
        page_size=page_size,
        project_id=project_id,
        status=status_filter,
        priority=priority,
        assignee_id=assignee_id,
        due_date=due_date,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
    )
