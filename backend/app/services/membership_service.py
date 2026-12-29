import uuid
from datetime import UTC, datetime

from app.core.exceptions import (
    BusinessRuleError,
    ConflictError,
    ForbiddenError,
    ResourceNotFoundError,
)
from app.models.organization import Membership
from app.models.user import User
from app.repositories.auth_repository import AuthRepository
from app.repositories.organization_repository import OrganizationRepository
from app.schemas.membership import (
    MembershipAddRequest,
    MembershipResponse,
    MembershipUpdateRoleRequest,
    MemberUserSummary,
)
from app.services.rbac import require_active_membership, require_org_roles


class MembershipService:
    """Organization membership management with RBAC and last-owner protection."""

    def __init__(
        self, org_repo: OrganizationRepository, auth_repo: AuthRepository
    ) -> None:
        self.org_repo = org_repo
        self.auth_repo = auth_repo

    @staticmethod
    def _to_response(membership: Membership, user: User) -> MembershipResponse:
        return MembershipResponse(
            id=membership.id,
            organization_id=membership.organization_id,
            user_id=membership.user_id,
            role=membership.role,  # type: ignore[arg-type]
            status=membership.status,
            joined_at=membership.joined_at,
            created_at=membership.created_at,
            user=MemberUserSummary.model_validate(user),
        )

    def list_members(
        self, organization_id: uuid.UUID, current_user: User
    ) -> list[MembershipResponse]:
        require_active_membership(self.org_repo, organization_id, current_user.id)
        rows = self.org_repo.list_memberships(organization_id)
        return [self._to_response(membership, user) for membership, user in rows]

    def add_member(
        self,
        organization_id: uuid.UUID,
        payload: MembershipAddRequest,
        current_user: User,
    ) -> MembershipResponse:
        caller_membership = require_org_roles(
            self.org_repo, organization_id, current_user.id, ("owner", "admin")
        )

        # Admins can only add standard members; only Owners can grant admin/owner.
        if caller_membership.role == "admin" and payload.role != "member":
            raise ForbiddenError(
                "Admins can only add users with the 'member' role."
            )

        target_user = self.auth_repo.get_user_by_email(payload.email)
        if target_user is None or not target_user.is_active:
            raise ResourceNotFoundError("User", payload.email)

        if (
            self.org_repo.get_membership(organization_id, target_user.id)
            is not None
        ):
            raise ConflictError(
                "This user is already a member of the organization."
            )

        membership = Membership(
            organization_id=organization_id,
            user_id=target_user.id,
            role=payload.role,
            status="active",
            invited_by=current_user.id,
            joined_at=datetime.now(UTC),
        )
        created = self.org_repo.add_membership(membership)
        return self._to_response(created, target_user)

    def update_member_role(
        self,
        organization_id: uuid.UUID,
        target_user_id: uuid.UUID,
        payload: MembershipUpdateRoleRequest,
        current_user: User,
    ) -> MembershipResponse:
        caller_membership = require_org_roles(
            self.org_repo, organization_id, current_user.id, ("owner", "admin")
        )

        target_membership = self.org_repo.get_membership(
            organization_id, target_user_id
        )
        if target_membership is None:
            raise ResourceNotFoundError("Membership", target_user_id)

        if caller_membership.role == "admin":
            if target_membership.role in ("owner", "admin"):
                raise ForbiddenError(
                    "Admins cannot modify owners or other admins."
                )
            if payload.role != "member":
                raise ForbiddenError(
                    "Admins cannot promote members to admin or owner."
                )

        if (
            target_membership.role == "owner"
            and target_membership.status == "active"
            and payload.role != "owner"
            and self.org_repo.count_active_owners(organization_id) <= 1
        ):
            raise BusinessRuleError(
                "Cannot demote the last active owner of the organization."
            )

        updated = self.org_repo.update_membership_role(
            target_membership, payload.role
        )
        target_user = self.org_repo.get_user_by_id(target_user_id)
        if target_user is None:
            raise ResourceNotFoundError("User", target_user_id)
        return self._to_response(updated, target_user)

    def remove_member(
        self,
        organization_id: uuid.UUID,
        target_user_id: uuid.UUID,
        current_user: User,
    ) -> None:
        caller_membership = require_org_roles(
            self.org_repo, organization_id, current_user.id, ("owner", "admin")
        )

        target_membership = self.org_repo.get_membership(
            organization_id, target_user_id
        )
        if target_membership is None:
            raise ResourceNotFoundError("Membership", target_user_id)

        if caller_membership.role == "admin" and target_membership.role in (
            "owner",
            "admin",
        ):
            raise ForbiddenError(
                "Admins cannot remove owners or other admins."
            )

        if (
            target_membership.role == "owner"
            and target_membership.status == "active"
            and self.org_repo.count_active_owners(organization_id) <= 1
        ):
            raise BusinessRuleError(
                "Cannot remove the last active owner of the organization."
            )

        org = self.org_repo.get_by_id(organization_id)
        new_owner_id: uuid.UUID | None = None
        if org is not None and org.owner_id == target_user_id:
            replacement = self.org_repo.find_another_active_owner(
                organization_id, target_user_id
            )
            if replacement is None:
                raise BusinessRuleError(
                    "Cannot remove the last active owner of the organization."
                )
            new_owner_id = replacement.user_id

        self.org_repo.delete_membership(
            target_membership, organization=org, new_owner_id=new_owner_id
        )
