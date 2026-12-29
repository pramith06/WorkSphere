from __future__ import annotations

from fastapi import APIRouter, Cookie, Depends, Header, Request, Response, status

from app.api.dependencies import get_auth_service, get_current_active_user
from app.core.config import settings
from app.core.exceptions import AuthenticationError, ForbiddenError
from app.core.security import constant_time_compare, generate_csrf_token
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    CurrentUserResponse,
    LoginRequest,
    LogoutResponse,
    RefreshTokenRequest,
    RegisterRequest,
)
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookies(response: Response, raw_refresh_token: str) -> None:
    """Set HttpOnly refresh token cookie and readable CSRF double-submit cookie."""
    max_age = settings.REFRESH_TOKEN_EXPIRE_DAYS * 24 * 60 * 60
    csrf_token = generate_csrf_token()

    response.set_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        value=raw_refresh_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path=settings.COOKIE_PATH,
        max_age=max_age,
    )
    response.set_cookie(
        key=settings.CSRF_COOKIE_NAME,
        value=csrf_token,
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path="/",
        max_age=max_age,
    )


def _clear_auth_cookies(response: Response) -> None:
    """Clear refresh and CSRF cookies on logout."""
    response.delete_cookie(
        key=settings.REFRESH_COOKIE_NAME,
        path=settings.COOKIE_PATH,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )
    response.delete_cookie(
        key=settings.CSRF_COOKIE_NAME,
        path="/",
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
    )


def _extract_refresh_token(
    body: RefreshTokenRequest | None,
    cookie_token: str | None,
    csrf_cookie: str | None,
    csrf_header: str | None,
    *,
    required: bool,
) -> str | None:
    """
    Resolve refresh token either from an explicit JSON body (non-browser API clients)
    or from the HttpOnly cookie (browser clients with CSRF double-submit verification).
    """
    if body is not None and body.refresh_token:
        return body.refresh_token

    if cookie_token:
        if (
            not csrf_cookie
            or not csrf_header
            or not constant_time_compare(csrf_cookie, csrf_header)
        ):
            raise ForbiddenError("Invalid or missing CSRF token.")
        return cookie_token

    if required:
        raise AuthenticationError(
            "Refresh token is missing.", code="missing_refresh_token"
        )
    return None


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Create a user account with Argon2 password hashing and issue session tokens."""
    auth_response, raw_refresh = service.register(
        payload,
        user_agent=request.headers.get("user-agent"),
        ip_address=request.client.host if request.client else None,
    )
    _set_auth_cookies(response, raw_refresh)
    return auth_response


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Authenticate with email and password",
)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Verify credentials and return an access token + HttpOnly refresh cookie."""
    auth_response, raw_refresh = service.login(
        payload,
        user_agent=request.headers.get("user-agent"),
        ip_address=request.client.host if request.client else None,
    )
    _set_auth_cookies(response, raw_refresh)
    return auth_response


@router.post(
    "/refresh",
    response_model=AuthResponse,
    summary="Rotate refresh token and issue a new access token",
)
def refresh_tokens(
    request: Request,
    response: Response,
    payload: RefreshTokenRequest | None = None,
    refresh_cookie: str | None = Cookie(
        default=None, alias=settings.REFRESH_COOKIE_NAME
    ),
    csrf_cookie: str | None = Cookie(default=None, alias=settings.CSRF_COOKIE_NAME),
    x_csrf_token: str | None = Header(default=None, alias="X-CSRF-Token"),
    service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    """Validate and rotate refresh token; revoke token family on reuse."""
    raw_token = _extract_refresh_token(
        payload,
        refresh_cookie,
        csrf_cookie,
        x_csrf_token,
        required=True,
    )
    assert raw_token is not None
    auth_response, next_refresh = service.refresh(
        raw_token,
        user_agent=request.headers.get("user-agent"),
        ip_address=request.client.host if request.client else None,
    )
    _set_auth_cookies(response, next_refresh)
    return auth_response


@router.post(
    "/logout",
    response_model=LogoutResponse,
    summary="Revoke refresh token and clear auth cookies",
)
def logout(
    response: Response,
    payload: RefreshTokenRequest | None = None,
    refresh_cookie: str | None = Cookie(
        default=None, alias=settings.REFRESH_COOKIE_NAME
    ),
    csrf_cookie: str | None = Cookie(default=None, alias=settings.CSRF_COOKIE_NAME),
    x_csrf_token: str | None = Header(default=None, alias="X-CSRF-Token"),
    service: AuthService = Depends(get_auth_service),
) -> LogoutResponse:
    """Revoke the active refresh token and clear client cookies."""
    raw_token = _extract_refresh_token(
        payload,
        refresh_cookie,
        csrf_cookie,
        x_csrf_token,
        required=False,
    )
    service.logout(raw_token)
    _clear_auth_cookies(response)
    return LogoutResponse(message="Logged out successfully.")


@router.get(
    "/me",
    response_model=CurrentUserResponse,
    summary="Get the authenticated user's profile and organization memberships",
)
def read_current_user(
    current_user: User = Depends(get_current_active_user),
    service: AuthService = Depends(get_auth_service),
) -> CurrentUserResponse:
    """Return the authenticated user's profile without sensitive fields."""
    return service.build_current_user_response(current_user)
