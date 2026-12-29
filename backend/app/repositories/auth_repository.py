import uuid
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.auth import RefreshToken
from app.models.organization import Membership, Organization
from app.models.user import User


class AuthRepository:
    """Data-access layer for user accounts and refresh token persistence."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def get_user_by_id(self, user_id: uuid.UUID) -> User | None:
        return self.db.get(User, user_id)

    def get_user_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email.strip().lower())
        return self.db.scalar(stmt)

    def create_user(self, user: User) -> User:
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def update_last_login(self, user: User, login_time: datetime) -> User:
        user.last_login_at = login_time
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def get_active_memberships_for_user(
        self, user_id: uuid.UUID
    ) -> list[tuple[Membership, Organization]]:
        stmt = (
            select(Membership, Organization)
            .join(Organization, Membership.organization_id == Organization.id)
            .where(Membership.user_id == user_id, Membership.status == "active")
            .order_by(Organization.name.asc())
        )
        return [(row[0], row[1]) for row in self.db.execute(stmt).all()]

    def create_refresh_token(self, record: RefreshToken) -> RefreshToken:
        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)
        return record

    def get_refresh_token_by_hash(self, token_hash: str) -> RefreshToken | None:
        stmt = select(RefreshToken).where(RefreshToken.token_hash == token_hash)
        return self.db.scalar(stmt)

    def rotate_refresh_token(
        self,
        current_record: RefreshToken,
        new_record: RefreshToken,
        revoked_at: datetime,
    ) -> RefreshToken:
        current_record.revoked_at = revoked_at
        current_record.replaced_by_jti = new_record.jti
        self.db.add(current_record)
        self.db.add(new_record)
        self.db.commit()
        self.db.refresh(new_record)
        return new_record

    def revoke_refresh_token(
        self, record: RefreshToken, revoked_at: datetime
    ) -> None:
        if record.revoked_at is None:
            record.revoked_at = revoked_at
            self.db.add(record)
            self.db.commit()

    def revoke_token_family(
        self, family_id: uuid.UUID, revoked_at: datetime
    ) -> None:
        stmt = (
            update(RefreshToken)
            .where(
                RefreshToken.family_id == family_id,
                RefreshToken.revoked_at.is_(None),
            )
            .values(revoked_at=revoked_at)
        )
        self.db.execute(stmt)
        self.db.commit()
