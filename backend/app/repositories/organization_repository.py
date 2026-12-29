import uuid
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.organization import Membership, Organization
from app.models.user import User


class OrganizationRepository:
    """Data-access layer for organizations and organization memberships."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, organization_id: uuid.UUID) -> Organization | None:
        return self.db.get(Organization, organization_id)

    def get_by_slug(self, slug: str) -> Organization | None:
        stmt = select(Organization).where(Organization.slug == slug)
        return self.db.scalar(stmt)

    def list_organizations_for_user(
        self,
        user_id: uuid.UUID,
        *,
        limit: int = 20,
        offset: int = 0,
        search: str | None = None,
    ) -> tuple[list[tuple[Organization, str]], int]:
        filters = [
            Membership.user_id == user_id,
            Membership.status == "active",
        ]
        if search:
            pattern = f"%{search.strip()}%"
            filters.append(
                or_(
                    Organization.name.ilike(pattern),
                    Organization.slug.ilike(pattern),
                )
            )

        count_stmt = (
            select(func.count())
            .select_from(Organization)
            .join(Membership, Membership.organization_id == Organization.id)
            .where(*filters)
        )
        total = self.db.scalar(count_stmt) or 0

        items_stmt = (
            select(Organization, Membership.role)
            .join(Membership, Membership.organization_id == Organization.id)
            .where(*filters)
            .order_by(Organization.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        rows = [(row[0], str(row[1])) for row in self.db.execute(items_stmt).all()]
        return rows, total

    def create_with_owner_membership(
        self, organization: Organization, owner_membership: Membership
    ) -> Organization:
        self.db.add(organization)
        self.db.flush()
        owner_membership.organization_id = organization.id
        self.db.add(owner_membership)
        self.db.commit()
        self.db.refresh(organization)
        return organization

    def update(
        self, organization: Organization, updates: dict[str, Any]
    ) -> Organization:
        for field, value in updates.items():
            setattr(organization, field, value)
        self.db.add(organization)
        self.db.commit()
        self.db.refresh(organization)
        return organization

    def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        return self.db.get(User, user_id)

    def get_membership(
        self, organization_id: uuid.UUID, user_id: uuid.UUID
    ) -> Membership | None:
        stmt = select(Membership).where(
            Membership.organization_id == organization_id,
            Membership.user_id == user_id,
        )
        return self.db.scalar(stmt)

    def get_active_membership(
        self, organization_id: uuid.UUID, user_id: uuid.UUID
    ) -> Membership | None:
        stmt = select(Membership).where(
            Membership.organization_id == organization_id,
            Membership.user_id == user_id,
            Membership.status == "active",
        )
        return self.db.scalar(stmt)

    def get_active_organization_ids_for_user(
        self, user_id: uuid.UUID
    ) -> list[uuid.UUID]:
        stmt = select(Membership.organization_id).where(
            Membership.user_id == user_id,
            Membership.status == "active",
        )
        return list(self.db.scalars(stmt).all())

    def list_memberships(
        self, organization_id: uuid.UUID
    ) -> list[tuple[Membership, User]]:
        stmt = (
            select(Membership, User)
            .join(User, Membership.user_id == User.id)
            .where(Membership.organization_id == organization_id)
            .order_by(Membership.created_at.asc())
        )
        return [(row[0], row[1]) for row in self.db.execute(stmt).all()]

    def count_active_owners(self, organization_id: uuid.UUID) -> int:
        stmt = (
            select(func.count())
            .select_from(Membership)
            .where(
                Membership.organization_id == organization_id,
                Membership.role == "owner",
                Membership.status == "active",
            )
        )
        return int(self.db.scalar(stmt) or 0)

    def find_another_active_owner(
        self, organization_id: uuid.UUID, exclude_user_id: uuid.UUID
    ) -> Membership | None:
        stmt = select(Membership).where(
            Membership.organization_id == organization_id,
            Membership.role == "owner",
            Membership.status == "active",
            Membership.user_id != exclude_user_id,
        )
        return self.db.scalar(stmt)

    def add_membership(self, membership: Membership) -> Membership:
        self.db.add(membership)
        self.db.commit()
        self.db.refresh(membership)
        return membership

    def update_membership_role(
        self, membership: Membership, role: str
    ) -> Membership:
        membership.role = role
        self.db.add(membership)
        self.db.commit()
        self.db.refresh(membership)
        return membership

    def delete_membership(
        self,
        membership: Membership,
        *,
        organization: Organization | None = None,
        new_owner_id: uuid.UUID | None = None,
    ) -> None:
        if organization is not None and new_owner_id is not None:
            organization.owner_id = new_owner_id
            self.db.add(organization)
        self.db.delete(membership)
        self.db.commit()
