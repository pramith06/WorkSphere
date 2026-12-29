from __future__ import annotations

import uuid
from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_token
from app.models.auth import RefreshToken
from app.models.user import User


def _register_and_auth(
    client: TestClient,
    email: str,
    full_name: str = "User",
    password: str = "Password123",
) -> tuple[dict[str, str], dict]:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": password,
            "confirm_password": password,
        },
    )
    assert res.status_code == 201
    payload = res.json()
    return {"Authorization": f"Bearer {payload['access_token']}"}, payload["user"]


def test_registration_password_hashing_and_duplicate_email(
    client: TestClient, db_session: Session
) -> None:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Aarav Mehta",
            "email": "Aarav@WorkSphere.io",
            "password": "Password123",
            "confirm_password": "Password123",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["token_type"] == "bearer"
    assert "password" not in data["user"]
    assert "password_hash" not in data["user"]
    assert data["user"]["email"] == "aarav@worksphere.io"

    # Verify Argon2id password hash in DB (never plaintext)
    db_user = db_session.scalar(
        select(User).where(User.email == "aarav@worksphere.io")
    )
    assert db_user is not None
    assert db_user.password_hash != "Password123"
    assert db_user.password_hash.startswith("$argon2id$")

    # Verify raw refresh token is NOT stored in DB (only SHA-256 hash)
    raw_cookie = res.cookies.get("worksphere_refresh_token")
    assert raw_cookie is not None
    stored_token = db_session.scalar(
        select(RefreshToken).where(RefreshToken.user_id == db_user.id)
    )
    assert stored_token is not None
    assert stored_token.token_hash == hash_token(raw_cookie)
    assert stored_token.token_hash != raw_cookie

    # Duplicate email (case-insensitive) -> 409
    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Duplicate User",
            "email": "aarav@worksphere.io",
            "password": "Password123",
            "confirm_password": "Password123",
        },
    )
    assert dup.status_code == 409

    # Mismatched passwords -> 422
    mismatch = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Mismatch",
            "email": "mismatch@worksphere.io",
            "password": "Password123",
            "confirm_password": "Password999",
        },
    )
    assert mismatch.status_code == 422


def test_login_token_validation_and_expired_token_rejection(
    client: TestClient,
) -> None:
    _, user = _register_and_auth(client, "login@worksphere.io", "Login User")

    # Wrong password -> 401
    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "login@worksphere.io", "password": "WrongPassword1"},
    )
    assert bad_pw.status_code == 401

    # Unknown email -> 401
    bad_email = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@worksphere.io", "password": "Password123"},
    )
    assert bad_email.status_code == 401

    # Valid login -> 200
    good = client.post(
        "/api/v1/auth/login",
        json={"email": "login@worksphere.io", "password": "Password123"},
    )
    assert good.status_code == 200
    token = good.json()["access_token"]

    # /auth/me with valid token -> 200
    me = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert me.status_code == 200
    assert me.json()["id"] == user["id"]

    # Invalid token -> 401
    invalid_me = client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}
    )
    assert invalid_me.status_code == 401

    # Expired access token -> 401
    expired_token, _ = create_access_token(
        uuid.UUID(user["id"]), expires_delta=timedelta(seconds=-5)
    )
    expired_me = client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_token}"}
    )
    assert expired_me.status_code == 401
    assert expired_me.json()["code"] == "token_expired"


def test_refresh_rotation_reuse_detection_csrf_and_logout(
    client: TestClient,
) -> None:
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Token User",
            "email": "tokens@worksphere.io",
            "password": "Password123",
            "confirm_password": "Password123",
        },
    )
    assert reg.status_code == 201
    first_refresh = reg.cookies.get("worksphere_refresh_token")
    first_csrf = reg.cookies.get("worksphere_csrf_token")
    assert first_refresh and first_csrf

    # Cookie refresh without X-CSRF-Token -> 403
    no_csrf = client.post("/api/v1/auth/refresh", json={})
    assert no_csrf.status_code == 403

    # Cookie refresh with valid X-CSRF-Token -> 200 and rotates token
    rotated = client.post(
        "/api/v1/auth/refresh",
        headers={"X-CSRF-Token": first_csrf},
        json={},
    )
    assert rotated.status_code == 200
    second_refresh = rotated.cookies.get("worksphere_refresh_token")
    second_csrf = rotated.cookies.get("worksphere_csrf_token")
    assert second_refresh and second_refresh != first_refresh
    assert second_csrf

    # Reuse of old revoked refresh token -> 401 and revokes entire family
    replay = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": first_refresh},
    )
    assert replay.status_code == 401

    # Even the rotated second token in the compromised family is now rejected
    post_compromise = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": second_refresh},
    )
    assert post_compromise.status_code == 401

    # Re-login and test explicit logout revocation
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "tokens@worksphere.io", "password": "Password123"},
    )
    assert login_res.status_code == 200
    active_refresh = login_res.cookies.get("worksphere_refresh_token")
    active_csrf = login_res.cookies.get("worksphere_csrf_token")
    assert active_refresh and active_csrf

    logout_res = client.post(
        "/api/v1/auth/logout",
        headers={"X-CSRF-Token": active_csrf},
        json={},
    )
    assert logout_res.status_code == 200

    after_logout = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": active_refresh},
    )
    assert after_logout.status_code == 401


def test_rbac_membership_permissions_cross_org_isolation_and_last_owner(
    client: TestClient,
) -> None:
    owner_headers, owner_user = _register_and_auth(
        client, "owner@worksphere.io", "Owner User"
    )
    admin_headers, admin_user = _register_and_auth(
        client, "admin@worksphere.io", "Admin User"
    )
    member_headers, member_user = _register_and_auth(
        client, "member@worksphere.io", "Member User"
    )
    outsider_headers, _ = _register_and_auth(
        client, "outsider@worksphere.io", "Outsider User"
    )

    # Owner creates Org A (auto-creates Owner membership)
    org_a = client.post(
        "/api/v1/organizations",
        headers=owner_headers,
        json={"name": "Org Alpha"},
    ).json()
    org_a_id = org_a["id"]
    assert org_a["owner_id"] == owner_user["id"]

    # Outsider creates Org B
    org_b = client.post(
        "/api/v1/organizations",
        headers=outsider_headers,
        json={"name": "Org Beta"},
    ).json()

    # Owner adds Admin and Member to Org A
    assert (
        client.post(
            f"/api/v1/organizations/{org_a_id}/members",
            headers=owner_headers,
            json={"email": "admin@worksphere.io", "role": "admin"},
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/api/v1/organizations/{org_a_id}/members",
            headers=owner_headers,
            json={"email": "member@worksphere.io", "role": "member"},
        ).status_code
        == 201
    )

    # Last Owner protection: cannot demote or remove the only Owner
    assert (
        client.patch(
            f"/api/v1/organizations/{org_a_id}/members/{owner_user['id']}",
            headers=owner_headers,
            json={"role": "admin"},
        ).status_code
        == 422
    )
    assert (
        client.delete(
            f"/api/v1/organizations/{org_a_id}/members/{owner_user['id']}",
            headers=owner_headers,
        ).status_code
        == 422
    )

    # Privilege escalation checks for Admin:
    # Admin cannot update org settings (Owner only)
    assert (
        client.patch(
            f"/api/v1/organizations/{org_a_id}",
            headers=admin_headers,
            json={"name": "Hijacked Name"},
        ).status_code
        == 403
    )
    # Admin cannot promote Member to Admin or Owner
    assert (
        client.patch(
            f"/api/v1/organizations/{org_a_id}/members/{member_user['id']}",
            headers=admin_headers,
            json={"role": "admin"},
        ).status_code
        == 403
    )
    # Admin cannot remove Owner
    assert (
        client.delete(
            f"/api/v1/organizations/{org_a_id}/members/{owner_user['id']}",
            headers=admin_headers,
        ).status_code
        == 403
    )

    # Member cannot manage members or create projects
    assert (
        client.post(
            f"/api/v1/organizations/{org_a_id}/members",
            headers=member_headers,
            json={"email": "outsider@worksphere.io", "role": "member"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/v1/projects",
            headers=member_headers,
            json={
                "organization_id": org_a_id,
                "name": "Unauthorized Project",
                "key": "NOPE",
            },
        ).status_code
        == 403
    )

    # Admin CAN create and update projects, but CANNOT delete projects (Owner only)
    proj_a = client.post(
        "/api/v1/projects",
        headers=admin_headers,
        json={
            "organization_id": org_a_id,
            "name": "Alpha Core",
            "key": "ALP",
        },
    ).json()
    assert (
        client.patch(
            f"/api/v1/projects/{proj_a['id']}",
            headers=admin_headers,
            json={"status": "active"},
        ).status_code
        == 200
    )
    assert (
        client.delete(
            f"/api/v1/projects/{proj_a['id']}", headers=admin_headers
        ).status_code
        == 403
    )

    # Owner creates a task unassigned (member cannot edit it) and one assigned to member
    owner_task = client.post(
        "/api/v1/tasks",
        headers=owner_headers,
        json={"project_id": proj_a["id"], "title": "Owner only task"},
    ).json()
    member_task = client.post(
        "/api/v1/tasks",
        headers=owner_headers,
        json={
            "project_id": proj_a["id"],
            "title": "Member assigned task",
            "assignee_id": member_user["id"],
        },
    ).json()

    assert (
        client.patch(
            f"/api/v1/tasks/{owner_task['id']}",
            headers=member_headers,
            json={"status": "in_progress"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/tasks/{member_task['id']}",
            headers=member_headers,
            json={"status": "in_progress"},
        ).status_code
        == 200
    )
    # Member cannot delete tasks (Owner/Admin only)
    assert (
        client.delete(
            f"/api/v1/tasks/{member_task['id']}", headers=member_headers
        ).status_code
        == 403
    )

    # Cross-organization isolation for Outsider (member of Org B only)
    assert (
        client.get(
            f"/api/v1/organizations/{org_a_id}", headers=outsider_headers
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/organizations/{org_a_id}/members", headers=outsider_headers
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/projects/{proj_a['id']}", headers=outsider_headers
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/tasks/{owner_task['id']}", headers=outsider_headers
        ).status_code
        == 403
    )

    # List endpoints only return caller's organizations/projects
    outsider_orgs = client.get(
        "/api/v1/organizations", headers=outsider_headers
    ).json()
    assert [o["id"] for o in outsider_orgs["items"]] == [org_b["id"]]
    outsider_projects = client.get(
        "/api/v1/projects", headers=outsider_headers
    ).json()
    assert outsider_projects["total"] == 0

    # Adding a second Owner allows removing the original Owner cleanly
    assert (
        client.patch(
            f"/api/v1/organizations/{org_a_id}/members/{admin_user['id']}",
            headers=owner_headers,
            json={"role": "owner"},
        ).status_code
        == 200
    )
    assert (
        client.delete(
            f"/api/v1/organizations/{org_a_id}/members/{owner_user['id']}",
            headers=admin_headers,
        ).status_code
        == 204
    )
