from typing import Any


class AppError(Exception):
    """Base application exception translated into structured JSON HTTP responses."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int = 400,
        code: str = "app_error",
        details: Any | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details
        self.headers = headers


class AuthenticationError(AppError):
    """Raised when credentials or JWT/refresh tokens are missing, invalid, or expired."""

    def __init__(
        self,
        message: str = "Authentication credentials were missing or invalid.",
        *,
        code: str = "authentication_failed",
    ) -> None:
        super().__init__(
            message,
            status_code=401,
            code=code,
            headers={"WWW-Authenticate": "Bearer"},
        )


class ForbiddenError(AppError):
    """Raised when an authenticated user lacks permission for a tenant or action."""

    def __init__(
        self,
        message: str = "You do not have permission to perform this action.",
    ) -> None:
        super().__init__(
            message,
            status_code=403,
            code="forbidden",
        )


class ResourceNotFoundError(AppError):
    """Raised when a requested resource or referenced foreign entity does not exist."""

    def __init__(self, resource: str, identifier: Any) -> None:
        super().__init__(
            f"{resource} '{identifier}' was not found.",
            status_code=404,
            code="resource_not_found",
        )


class ConflictError(AppError):
    """Raised when creating or updating a resource violates uniqueness rules."""

    def __init__(self, message: str) -> None:
        super().__init__(
            message,
            status_code=409,
            code="resource_conflict",
        )


class BusinessRuleError(AppError):
    """Raised when input violates domain invariants or cross-resource relationships."""

    def __init__(self, message: str) -> None:
        super().__init__(
            message,
            status_code=422,
            code="business_rule_violation",
        )
