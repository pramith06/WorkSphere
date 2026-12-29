import uuid

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import AuthenticationError
from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.auth_repository import AuthRepository
from app.repositories.organization_repository import OrganizationRepository
from app.repositories.project_repository import ProjectRepository
from app.repositories.task_repository import TaskRepository
from app.services.auth_service import AuthService
from app.services.membership_service import MembershipService
from app.services.organization_service import OrganizationService
from app.services.project_service import ProjectService
from app.services.task_service import TaskService

bearer_scheme = HTTPBearer(auto_error=False)


def get_auth_service(db: Session = Depends(get_db)) -> AuthService:
    """Provide an AuthService wired with a request-scoped DB session."""
    return AuthService(AuthRepository(db))


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer JWT access token and load the user from the database."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise AuthenticationError("Authentication required.")

    payload = decode_token(credentials.credentials, expected_type="access")
    try:
        user_id = uuid.UUID(str(payload["sub"]))
    except (KeyError, ValueError) as exc:
        raise AuthenticationError("Invalid token subject.") from exc

    user = AuthRepository(db).get_user_by_id(user_id)
    if user is None:
        raise AuthenticationError("User account not found.")

    return user


def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Ensure the authenticated user account is active."""
    if not current_user.is_active:
        raise AuthenticationError("User account is inactive.")
    return current_user


def get_organization_service(
    db: Session = Depends(get_db),
) -> OrganizationService:
    """Provide an OrganizationService wired with a request-scoped DB session."""
    return OrganizationService(OrganizationRepository(db))


def get_membership_service(
    db: Session = Depends(get_db),
) -> MembershipService:
    """Provide a MembershipService wired with request-scoped repositories."""
    return MembershipService(OrganizationRepository(db), AuthRepository(db))


def get_project_service(db: Session = Depends(get_db)) -> ProjectService:
    """Provide a ProjectService wired with request-scoped repositories."""
    return ProjectService(ProjectRepository(db), OrganizationRepository(db))


def get_task_service(db: Session = Depends(get_db)) -> TaskService:
    """Provide a TaskService wired with request-scoped repositories."""
    return TaskService(
        TaskRepository(db),
        ProjectRepository(db),
        OrganizationRepository(db),
    )
