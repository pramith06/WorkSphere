import uuid
from datetime import UTC, datetime

from app.core.exceptions import BusinessRuleError, ConflictError, ResourceNotFoundError
from app.models.organization import Membership, Organization
from app.models.user import User
from app.repositories.organization_repository import OrganizationRepository
from app.schemas.common import PaginatedResponse
from app.schemas.organization import (
    OrganizationCreate,
    OrganizationResponse,
    OrganizationUpdate,
    normalize_slug,
)
from app.services.rbac import require_active_membership, require_org_roles


class OrganizationService:
    """Business logic for organizations with authenticated ownership and RBAC."""

    def __init__(self, repository: OrganizationRepository) -> None:
        self.repository = repository

    @staticmethod
    def _to_response(
        org: Organization, role: str | None = None
    ) -> OrganizationResponse:
        base = OrganizationResponse.model_validate(org)
        return base.model_copy(update={"current_user_role": role})

    def create_organization(
        self, payload: OrganizationCreate, current_user: User
    ) -> OrganizationResponse:
        slug = payload.slug or normalize_slug(payload.name)
        if len(slug) < 2:
            raise BusinessRuleError(
                "Could not derive a valid slug from organization name."
            )

        if self.repository.get_by_slug(slug) is not None:
            raise ConflictError(
                f"An organization with slug '{slug}' already exists."
            )

        org = Organization(
            name=payload.name,
            slug=slug,
            description=payload.description,
            owner_id=current_user.id,
        )
        owner_membership = Membership(
            user_id=current_user.id,
            role="owner",
            status="active",
            joined_at=datetime.now(UTC),
        )
        created = self.repository.create_with_owner_membership(
            org, owner_membership
        )
        return self._to_response(created, "owner")

    def list_organizations(
        self,
        current_user: User,
        *,
        page: int = 1,
        page_size: int = 20,
        search: str | None = None,
    ) -> PaginatedResponse[OrganizationResponse]:
        offset = (page - 1) * page_size
        rows, total = self.repository.list_organizations_for_user(
            current_user.id, limit=page_size, offset=offset, search=search
        )
        return PaginatedResponse.build(
            items=[self._to_response(org, role) for org, role in rows],
            total=total,
            page=page,
            page_size=page_size,
        )

    def get_organization(
        self, organization_id: uuid.UUID, current_user: User
    ) -> OrganizationResponse:
        membership = require_active_membership(
            self.repository, organization_id, current_user.id
        )
        org = self.repository.get_by_id(organization_id)
        if org is None:
            raise ResourceNotFoundError("Organization", organization_id)
        return self._to_response(org, membership.role)

    def update_organization(
        self,
        organization_id: uuid.UUID,
        payload: OrganizationUpdate,
        current_user: User,
    ) -> OrganizationResponse:
        membership = require_org_roles(
            self.repository, organization_id, current_user.id, ("owner",)
        )
        org = self.repository.get_by_id(organization_id)
        if org is None:
            raise ResourceNotFoundError("Organization", organization_id)

        updates = payload.model_dump(exclude_unset=True)
        if "slug" in updates and updates["slug"] is not None:
            existing = self.repository.get_by_slug(updates["slug"])
            if existing is not None and existing.id != org.id:
                raise ConflictError(
                    f"An organization with slug '{updates['slug']}' already exists."
                )

        updated = self.repository.update(org, updates)
        return self._to_response(updated, membership.role)
