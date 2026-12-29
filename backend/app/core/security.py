from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import settings
from app.core.exceptions import AuthenticationError

_password_hasher = PasswordHasher()

# Pre-computed dummy Argon2 hash used to keep failed-login timing consistent
# when an email address does not exist.
_DUMMY_PASSWORD_HASH = _password_hasher.hash("worksphere-timing-equalizer-dummy")


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plain-text password against a stored Argon2 hash."""
    try:
        return bool(_password_hasher.verify(password_hash, plain_password))
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def verify_dummy_password(plain_password: str) -> None:
    """Perform dummy Argon2 verification to mitigate user-enumeration timing leaks."""
    verify_password(plain_password, _DUMMY_PASSWORD_HASH)


def hash_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest for storing refresh tokens without plaintext."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_csrf_token() -> str:
    """Generate a cryptographically random double-submit CSRF token."""
    return secrets.token_urlsafe(32)


def constant_time_compare(val_a: str, val_b: str) -> bool:
    """Compare two secrets in constant time."""
    return hmac.compare_digest(val_a.encode("utf-8"), val_b.encode("utf-8"))


def create_access_token(
    user_id: uuid.UUID,
    *,
    expires_delta: timedelta | None = None,
) -> tuple[str, int]:
    """Create a signed short-lived JWT access token and return (token, ttl_seconds)."""
    delta = expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    now = datetime.now(UTC)
    exp = now + delta
    payload = {
        "sub": str(user_id),
        "type": "access",
        "jti": str(uuid.uuid4()),
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    encoded = jwt.encode(
        payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM
    )
    return encoded, max(1, int(delta.total_seconds()))


def create_refresh_token(
    user_id: uuid.UUID,
    *,
    family_id: uuid.UUID,
    jti: uuid.UUID | None = None,
    expires_delta: timedelta | None = None,
) -> tuple[str, uuid.UUID, datetime]:
    """Create a signed JWT refresh token and return (token, jti, expires_at)."""
    token_jti = jti or uuid.uuid4()
    delta = expires_delta or timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    now = datetime.now(UTC)
    exp = now + delta
    payload = {
        "sub": str(user_id),
        "type": "refresh",
        "jti": str(token_jti),
        "family_id": str(family_id),
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    encoded = jwt.encode(
        payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM
    )
    return encoded, token_jti, exp


def decode_token(
    token: str,
    *,
    expected_type: Literal["access", "refresh"],
) -> dict[str, Any]:
    """Validate JWT signature, expiration, and expected token type."""
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "jti", "type"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise AuthenticationError(
            "Token has expired.", code="token_expired"
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError(
            "Invalid authentication token.", code="invalid_token"
        ) from exc

    if payload.get("type") != expected_type:
        raise AuthenticationError(
            f"Expected {expected_type} token.", code="invalid_token_type"
        )

    return payload
