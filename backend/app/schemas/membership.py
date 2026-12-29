import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, field_validator

from app.schemas.auth import OrganizationRole


class MembershipAddRequest(BaseModel):
    """Request payload for adding an existing registered user to an organization."""

    email: EmailStr
    role: OrganizationRole = "member"

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class MembershipUpdateRoleRequest(BaseModel):
    """Request payload for updating an organization member's role."""

    role: OrganizationRole


class MemberUserSummary(BaseModel):
    """Safe member user identity (never exposes password_hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: EmailStr
    full_name: str
    avatar_url: str | None


class MembershipResponse(BaseModel):
    """Serialized organization membership with user summary."""

    id: uuid.UUID
    organization_id: uuid.UUID
    user_id: uuid.UUID
    role: OrganizationRole
    status: str
    joined_at: datetime | None
    created_at: datetime
    user: MemberUserSummary
