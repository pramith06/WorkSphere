import re
import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.auth import OrganizationRole

SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def normalize_slug(value: str) -> str:
    """Convert an arbitrary string into a URL-safe lowercase slug."""
    cleaned = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return cleaned


class OrganizationCreate(BaseModel):
    """Request payload for creating an organization workspace."""

    name: str = Field(min_length=2, max_length=150)
    slug: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Organization name must contain at least 2 characters.")
        return stripped

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if not SLUG_PATTERN.match(normalized):
            raise ValueError(
                "Slug must use lowercase letters, numbers, and hyphens only."
            )
        return normalized


class OrganizationUpdate(BaseModel):
    """Partial update payload for an organization."""

    name: str | None = Field(default=None, min_length=2, max_length=150)
    slug: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Organization name must contain at least 2 characters.")
        return stripped

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if not SLUG_PATTERN.match(normalized):
            raise ValueError(
                "Slug must use lowercase letters, numbers, and hyphens only."
            )
        return normalized


class OrganizationResponse(BaseModel):
    """Serialized organization representation."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    description: str | None
    owner_id: uuid.UUID
    current_user_role: OrganizationRole | None = None
    created_at: datetime
    updated_at: datetime
