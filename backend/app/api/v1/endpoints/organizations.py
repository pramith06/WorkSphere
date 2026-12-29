import uuid

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.dependencies import (
    get_current_active_user,
    get_membership_service,
    get_organization_service,
)
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.membership import (
    MembershipAddRequest,
    MembershipResponse,
    MembershipUpdateRoleRequest,
)
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationResponse,
    OrganizationUpdate,
)
from app.services.membership_service import MembershipService
from app.services.organization_service import OrganizationService

router = APIRouter(prefix="/organizations", tags=["Organizations"])


@router.post(
    "",
    response_model=OrganizationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an organization and assign caller as Owner",
)
def create_organization(
    payload: OrganizationCreate,
    current_user: User = Depends(get_current_active_user),
    service: OrganizationService = Depends(get_organization_service),
) -> OrganizationResponse:
    """Create a new workspace organization owned by the authenticated user."""
    return service.create_organization(payload, current_user)


@router.get(
    "",
    response_model=PaginatedResponse[OrganizationResponse],
    summary="List organizations the current user belongs to",
)
def list_organizations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    limit: int | None = Query(default=None, ge=1, le=100),
    search: str | None = Query(default=None, max_length=100),
    current_user: User = Depends(get_current_active_user),
    service: OrganizationService = Depends(get_organization_service),
) -> PaginatedResponse[OrganizationResponse]:
    """List organizations where the authenticated user has an active membership."""
    effective_size = limit if limit is not None else page_size
    return service.list_organizations(
        current_user, page=page, page_size=effective_size, search=search
    )


@router.get(
    "/{organization_id}",
    response_model=OrganizationResponse,
    summary="Get an organization by ID",
)
def get_organization(
    organization_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: OrganizationService = Depends(get_organization_service),
) -> OrganizationResponse:
    """Fetch a single organization if the caller is an active member."""
    return service.get_organization(organization_id, current_user)


@router.patch(
    "/{organization_id}",
    response_model=OrganizationResponse,
    summary="Update organization settings (Owner only)",
)
def update_organization(
    organization_id: uuid.UUID,
    payload: OrganizationUpdate,
    current_user: User = Depends(get_current_active_user),
    service: OrganizationService = Depends(get_organization_service),
) -> OrganizationResponse:
    """Update organization metadata (requires Owner role)."""
    return service.update_organization(organization_id, payload, current_user)


@router.get(
    "/{organization_id}/members",
    response_model=list[MembershipResponse],
    summary="List members of an organization",
)
def list_organization_members(
    organization_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: MembershipService = Depends(get_membership_service),
) -> list[MembershipResponse]:
    """List organization members (requires active membership)."""
    return service.list_members(organization_id, current_user)


@router.post(
    "/{organization_id}/members",
    response_model=MembershipResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add an existing registered user to an organization",
)
def add_organization_member(
    organization_id: uuid.UUID,
    payload: MembershipAddRequest,
    current_user: User = Depends(get_current_active_user),
    service: MembershipService = Depends(get_membership_service),
) -> MembershipResponse:
    """Add an existing user by email with RBAC privilege-escalation checks."""
    return service.add_member(organization_id, payload, current_user)


@router.patch(
    "/{organization_id}/members/{user_id}",
    response_model=MembershipResponse,
    summary="Update an organization member's role",
)
def update_organization_member_role(
    organization_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: MembershipUpdateRoleRequest,
    current_user: User = Depends(get_current_active_user),
    service: MembershipService = Depends(get_membership_service),
) -> MembershipResponse:
    """Change a member's organization role with RBAC and last-owner protection."""
    return service.update_member_role(
        organization_id, user_id, payload, current_user
    )


@router.delete(
    "/{organization_id}/members/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a member from an organization",
)
def remove_organization_member(
    organization_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: MembershipService = Depends(get_membership_service),
) -> Response:
    """Remove a member from an organization with RBAC and last-owner protection."""
    service.remove_member(organization_id, user_id, current_user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
