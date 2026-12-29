import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.dependencies import get_current_active_user, get_task_service
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.task import (
    SortOrder,
    TaskCreate,
    TaskPriority,
    TaskResponse,
    TaskSortField,
    TaskStatus,
    TaskUpdate,
)
from app.services.task_service import TaskService

router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.post(
    "",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a task in an accessible project",
)
def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_active_user),
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    """Create a task inside a project accessible to the authenticated user."""
    return service.create_task(payload, current_user)


@router.get(
    "",
    response_model=PaginatedResponse[TaskResponse],
    summary="List accessible tasks with filtering, sorting, and pagination",
)
def list_tasks(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=200),
    limit: int | None = Query(default=None, ge=1, le=200),
    project_id: uuid.UUID | None = Query(default=None),
    organization_id: uuid.UUID | None = Query(default=None),
    status_filter: TaskStatus | None = Query(default=None, alias="status"),
    priority: TaskPriority | None = Query(default=None),
    assignee_id: uuid.UUID | None = Query(default=None),
    assigned_to_me: bool = Query(default=False),
    due_date: date | None = Query(default=None),
    search: str | None = Query(default=None, max_length=120),
    sort_by: TaskSortField = Query(default="created_at"),
    sort_order: SortOrder = Query(default="desc"),
    current_user: User = Depends(get_current_active_user),
    service: TaskService = Depends(get_task_service),
) -> PaginatedResponse[TaskResponse]:
    """List tasks scoped to projects accessible by the authenticated user."""
    effective_size = limit if limit is not None else page_size
    return service.list_tasks(
        current_user,
        page=page,
        page_size=effective_size,
        project_id=project_id,
        organization_id=organization_id,
        status=status_filter,
        priority=priority,
        assignee_id=assignee_id,
        assigned_to_me=assigned_to_me,
        due_date=due_date,
        search=search,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Get an accessible task by ID",
)
def get_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    """Fetch a single task if the caller has access to its project."""
    return service.get_task(task_id, current_user)


@router.patch(
    "/{task_id}",
    response_model=TaskResponse,
    summary="Update a task (RBAC enforced)",
)
def update_task(
    task_id: uuid.UUID,
    payload: TaskUpdate,
    current_user: User = Depends(get_current_active_user),
    service: TaskService = Depends(get_task_service),
) -> TaskResponse:
    """Update task fields; enforces project role and member ownership."""
    return service.update_task(task_id, payload, current_user)


@router.delete(
    "/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a task (Owner, Admin, or Project Manager)",
)
def delete_task(
    task_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: TaskService = Depends(get_task_service),
) -> Response:
    """Delete a task (requires Owner, Admin, or Project Manager)."""
    service.delete_task(task_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
