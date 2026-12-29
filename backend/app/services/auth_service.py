import uuid
from datetime import UTC, datetime

from app.core.exceptions import AuthenticationError, ConflictError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_dummy_password,
    verify_password,
)
from app.models.auth import RefreshToken
from app.models.user import User
from app.repositories.auth_repository import AuthRepository
from app.schemas.auth import (
    AuthResponse,
    CurrentUserResponse,
    LoginRequest,
    OrganizationRole,
    RegisterRequest,
    UserMembershipSummary,
    UserResponse,
)


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize naive datetimes (e.g., SQLite test driver) to UTC."""
    return dt if dt.tzinfo is not None else dt.replace(tzinfo=UTC)


class AuthService:
    """Handles registration, Argon2 login, JWT issuing, and refresh token rotation."""

    def __init__(self, repository: AuthRepository) -> None:
        self.repository = repository

    def build_current_user_response(self, user: User) -> CurrentUserResponse:
        rows = self.repository.get_active_memberships_for_user(user.id)
        memberships = [
            UserMembershipSummary(
                organization_id=org.id,
                organization_name=org.name,
                organization_slug=org.slug,
                role=membership.role,  # type: ignore[arg-type]
                status=membership.status,
            )
            for membership, org in rows
        ]
        base = UserResponse.model_validate(user)
        return CurrentUserResponse(
            **base.model_dump(),
            memberships=memberships,
        )

    def _issue_session_tokens(
        self,
        user: User,
        *,
        family_id: uuid.UUID | None = None,
        user_agent: str | None = None,
        ip_address: str | None = None,
        rotate_from: RefreshToken | None = None,
    ) -> tuple[AuthResponse, str]:
        active_family = family_id or uuid.uuid4()
        access_token, expires_in = create_access_token(user.id)
        raw_refresh, jti, expires_at = create_refresh_token(
            user.id, family_id=active_family
        )

        new_record = RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            jti=jti,
            family_id=active_family,
            expires_at=expires_at,
            user_agent=user_agent[:255] if user_agent else None,
            ip_address=ip_address[:64] if ip_address else None,
        )

        if rotate_from is not None:
            self.repository.rotate_refresh_token(
                rotate_from, new_record, datetime.now(UTC)
            )
        else:
            self.repository.create_refresh_token(new_record)

        response = AuthResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=expires_in,
            user=self.build_current_user_response(user),
        )
        return response, raw_refresh

    def register(
        self,
        payload: RegisterRequest,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> tuple[AuthResponse, str]:
        if self.repository.get_user_by_email(payload.email) is not None:
            raise ConflictError(
                "An account with this email address already exists."
            )

        now = datetime.now(UTC)
        user = User(
            email=payload.email,
            password_hash=hash_password(payload.password),
            full_name=payload.full_name,
            is_active=True,
            is_verified=False,
            last_login_at=now,
        )
        created_user = self.repository.create_user(user)
        return self._issue_session_tokens(
            created_user, user_agent=user_agent, ip_address=ip_address
        )

    def login(
        self,
        payload: LoginRequest,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> tuple[AuthResponse, str]:
        user = self.repository.get_user_by_email(payload.email)
        if user is None:
            verify_dummy_password(payload.password)
            raise AuthenticationError("Invalid email or password.")

        if not verify_password(payload.password, user.password_hash):
            raise AuthenticationError("Invalid email or password.")

        if not user.is_active:
            raise AuthenticationError("This account is inactive.")

        updated_user = self.repository.update_last_login(user, datetime.now(UTC))
        return self._issue_session_tokens(
            updated_user, user_agent=user_agent, ip_address=ip_address
        )

    def refresh(
        self,
        raw_refresh_token: str,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> tuple[AuthResponse, str]:
        claims = decode_token(raw_refresh_token, expected_type="refresh")
        token_hash = hash_token(raw_refresh_token)
        stored = self.repository.get_refresh_token_by_hash(token_hash)

        if stored is None:
            raise AuthenticationError(
                "Refresh token is not recognized.", code="invalid_refresh_token"
            )

        now = datetime.now(UTC)
        if stored.revoked_at is not None:
            # Reuse detection: revoke all tokens in the rotation family.
            self.repository.revoke_token_family(stored.family_id, now)
            raise AuthenticationError(
                "Refresh token has already been used or revoked.",
                code="refresh_token_revoked",
            )

        if _ensure_utc(stored.expires_at) <= now:
            self.repository.revoke_refresh_token(stored, now)
            raise AuthenticationError(
                "Refresh token has expired.", code="refresh_token_expired"
            )

        try:
            subject_id = uuid.UUID(str(claims["sub"]))
        except ValueError as exc:
            raise AuthenticationError("Malformed token subject.") from exc

        if stored.user_id != subject_id:
            self.repository.revoke_token_family(stored.family_id, now)
            raise AuthenticationError("Refresh token subject mismatch.")

        user = self.repository.get_user_by_id(subject_id)
        if user is None or not user.is_active:
            self.repository.revoke_token_family(stored.family_id, now)
            raise AuthenticationError("User account is unavailable.")

        return self._issue_session_tokens(
            user,
            family_id=stored.family_id,
            user_agent=user_agent,
            ip_address=ip_address,
            rotate_from=stored,
        )

    def logout(self, raw_refresh_token: str | None) -> None:
        if not raw_refresh_token:
            return
        stored = self.repository.get_refresh_token_by_hash(
            hash_token(raw_refresh_token)
        )
        if stored is not None:
            self.repository.revoke_refresh_token(stored, datetime.now(UTC))
