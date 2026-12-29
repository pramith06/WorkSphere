from math import ceil
from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    """Consistent paginated list response envelope."""

    items: list[T]
    total: int = Field(ge=0)
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1)
    total_pages: int = Field(default=1, ge=1)
    limit: int = Field(ge=1)
    offset: int = Field(ge=0)

    @classmethod
    def build(
        cls,
        *,
        items: list[T],
        total: int,
        page: int,
        page_size: int,
    ) -> "PaginatedResponse[T]":
        total_pages = max(1, ceil(total / page_size)) if page_size > 0 else 1
        offset = (page - 1) * page_size
        return cls(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
            limit=page_size,
            offset=offset,
        )
