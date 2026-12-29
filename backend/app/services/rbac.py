import uuid
from collections.abc import Iterable

from app.core.exceptions import ForbiddenError, ResourceNotFoundError
from app.models.organization import Membership
from app.models.project import Project, ProjectMember
from app.repositories.organization_repository import OrganizationRepository
from app.repositories.project_repository import ProjectRepository
from app.schemas.auth import OrganizationRole


def require_active_membership(
    org_repo: OrganizationRepository,
    organization_id: uuid.UUID,
    user_id: uuid.UUID,
) -> Membership:
    """Verify organization exists and caller holds an active membership."""
    if org_repo.get_by_id(organization_id) is None:
        raise ResourceNotFoundError("Organization", organization_id)

    membership = org_repo.get_active_membership(organization_id, user_id)
    if membership is None:
        raise ForbiddenError(
            "You do not have access to this organization."
        )
    return membership


def require_org_roles(
    org_repo: OrganizationRepository,
    organization_id: uuid.UUID,
    user_id: uuid.UUID,
    allowed_roles: Iterable[OrganizationRole],
) -> Membership:
    """Verify active membership and enforce organization-level RBAC role."""
    membership = require_active_membership(org_repo, organization_id, user_id)
    if membership.role not in set(allowed_roles):
        raise ForbiddenError(
            "Your organization role does not permit this action."
        )
    return membership


def require_project_access(
    org_repo: OrganizationRepository,
    project_repo: ProjectRepository,
    project: Project,
    user_id: uuid.UUID,
    *,
    require_manage: bool = False,
    require_write: bool = False,
) -> tuple[Membership, ProjectMember | None]:
    """
    Enforce multi-tenant organization membership and project-level RBAC:
    - Organization Owners and Admins have full access across org projects.
    - Organization Members must be explicit ProjectMember rows:
        * manager: can edit project, manage project members, and edit all tasks.
        * contributor: can view project and create/update permitted tasks.
        * viewer: read-only access (403 on write/manage).
    """
    org_membership = require_active_membership(
        org_repo, project.organization_id, user_id
    )
    project_member = project_repo.get_project_member(project.id, user_id)

    if org_membership.role in ("owner", "admin"):
        return org_membership, project_member

    if project_member is None:
        raise ForbiddenError(
            "You must be a member of this project to access it."
        )

    if require_manage and project_member.role != "manager":
        raise ForbiddenError(
            "Only organization Owners/Admins or Project Managers can manage this project."
        )

    if require_write and project_member.role == "viewer":
        raise ForbiddenError(
            "Project viewers have read-only access and cannot modify tasks."
        )

    return org_membership, project_member
