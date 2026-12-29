from __future__ import annotations

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models import Base, Membership, Team, User


def _register_user(
    client: TestClient, email: str, full_name: str = "Test User"
) -> tuple[dict[str, str], dict]:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": "Password123",
            "confirm_password": "Password123",
        },
    )
    assert res.status_code == 201
    data = res.json()
    headers = {"Authorization": f"Bearer {data['access_token']}"}
    return headers, data["user"]


def test_orm_metadata_registers_all_thirteen_tables() -> None:
    expected = {
        "users",
        "organizations",
        "memberships",
        "teams",
        "team_members",
        "projects",
        "project_members",
        "tasks",
        "comments",
        "activity_logs",
        "notifications",
        "ai_runs",
        "refresh_tokens",
    }
    assert expected.issubset(set(Base.metadata.tables.keys()))


def test_get_db_dependency_closes_session() -> None:
    generator = get_db()
    session = next(generator)
    assert isinstance(session, Session)
    generator.close()


def test_protected_endpoints_reject_unauthenticated_requests(
    client: TestClient,
) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/organizations").status_code == 401
    assert client.get("/api/v1/projects").status_code == 401
    assert client.get("/api/v1/tasks").status_code == 401


def test_organization_crud_and_validation(client: TestClient) -> None:
    headers, user = _register_user(client, "orgowner@worksphere.io", "Org Owner")

    # Create with auto-generated slug and authenticated owner
    res = client.post(
        "/api/v1/organizations",
        headers=headers,
        json={"name": "Acme Engineering", "description": "Core tenant"},
    )
    assert res.status_code == 201
    org = res.json()
    assert org["name"] == "Acme Engineering"
    assert org["slug"] == "acme-engineering"
    assert org["owner_id"] == user["id"]
    assert org["current_user_role"] == "owner"
    org_id = org["id"]

    # Duplicate slug conflict -> 409
    dup_res = client.post(
        "/api/v1/organizations",
        headers=headers,
        json={"name": "Acme Engineering Duplicate", "slug": "acme-engineering"},
    )
    assert dup_res.status_code == 409

    # List & search
    list_res = client.get(
        "/api/v1/organizations", headers=headers, params={"search": "acme"}
    )
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    # Get by ID
    get_res = client.get(f"/api/v1/organizations/{org_id}", headers=headers)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == org_id

    # Update
    patch_res = client.patch(
        f"/api/v1/organizations/{org_id}",
        headers=headers,
        json={"name": "Acme Platform"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["name"] == "Acme Platform"

    # Missing org -> 404
    missing_res = client.get(
        f"/api/v1/organizations/{uuid.uuid4()}", headers=headers
    )
    assert missing_res.status_code == 404

    # Invalid slug -> 422
    bad_res = client.post(
        "/api/v1/organizations",
        headers=headers,
        json={"name": "Bad Org", "slug": "INVALID SLUG!"},
    )
    assert bad_res.status_code == 422


def test_project_crud_filters_and_relationship_validation(
    client: TestClient, db_session: Session
) -> None:
    headers, _ = _register_user(client, "projowner@worksphere.io", "Proj Owner")
    org_a = client.post(
        "/api/v1/organizations", headers=headers, json={"name": "Org Alpha"}
    ).json()
    org_b = client.post(
        "/api/v1/organizations", headers=headers, json={"name": "Org Beta"}
    ).json()

    team_b = Team(
        organization_id=uuid.UUID(org_b["id"]),
        name="Beta Team",
    )
    db_session.add(team_b)
    db_session.commit()
    db_session.refresh(team_b)

    # Missing organization -> 404
    missing_org_res = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "organization_id": str(uuid.uuid4()),
            "name": "Ghost Project",
            "key": "GHOST",
        },
    )
    assert missing_org_res.status_code == 404

    # Cross-organization team -> 422
    cross_team_res = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "organization_id": org_a["id"],
            "team_id": str(team_b.id),
            "name": "Cross Org Project",
            "key": "CROSS",
        },
    )
    assert cross_team_res.status_code == 422

    # Invalid date range -> 422
    bad_dates_res = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "organization_id": org_a["id"],
            "name": "Backwards Dates",
            "key": "DATE-1",
            "start_date": "2026-12-20",
            "end_date": "2026-12-10",
        },
    )
    assert bad_dates_res.status_code == 422

    # Create valid project
    create_res = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "organization_id": org_a["id"],
            "name": "API Foundation",
            "key": "wsp-api",
            "description": "Week 3/4 backend API",
            "status": "active",
            "start_date": "2026-12-01",
            "end_date": "2026-12-30",
        },
    )
    assert create_res.status_code == 201
    project = create_res.json()
    assert project["key"] == "WSP-API"
    assert project["progress"] == 0
    project_id = project["id"]

    # Duplicate key within same org -> 409
    dup_key_res = client.post(
        "/api/v1/projects",
        headers=headers,
        json={
            "organization_id": org_a["id"],
            "name": "Duplicate Key Project",
            "key": "WSP-API",
        },
    )
    assert dup_key_res.status_code == 409

    # List with filter & pagination
    list_res = client.get(
        "/api/v1/projects",
        headers=headers,
        params={"organization_id": org_a["id"], "status": "active", "limit": 10},
    )
    assert list_res.status_code == 200
    assert list_res.json()["total"] == 1

    # Partial update with invalid combined date range -> 422
    bad_patch = client.patch(
        f"/api/v1/projects/{project_id}",
        headers=headers,
        json={"end_date": "2026-11-15"},
    )
    assert bad_patch.status_code == 422

    # Valid update
    patch_res = client.patch(
        f"/api/v1/projects/{project_id}",
        headers=headers,
        json={"status": "on_hold", "name": "API Foundation v2"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "on_hold"
    assert patch_res.json()["name"] == "API Foundation v2"

    # Delete project
    del_res = client.delete(f"/api/v1/projects/{project_id}", headers=headers)
    assert del_res.status_code == 204
    assert client.get(f"/api/v1/projects/{project_id}", headers=headers).status_code == 404


def test_task_crud_progress_and_relationship_validation(
    client: TestClient, db_session: Session
) -> None:
    headers, owner_user = _register_user(
        client, "taskowner@worksphere.io", "Task Owner"
    )
    _, member_user = _register_user(
        client, "teammate@worksphere.io", "Team Mate"
    )

    org_a = client.post(
        "/api/v1/organizations", headers=headers, json={"name": "Task Org A"}
    ).json()
    org_b = client.post(
        "/api/v1/organizations", headers=headers, json={"name": "Task Org B"}
    ).json()

    # Add teammate as active member of Org A
    db_session.add(
        Membership(
            organization_id=uuid.UUID(org_a["id"]),
            user_id=uuid.UUID(member_user["id"]),
            role="member",
            status="active",
        )
    )
    db_session.commit()

    proj_a = client.post(
        "/api/v1/projects",
        headers=headers,
        json={"organization_id": org_a["id"], "name": "Proj A", "key": "PA"},
    ).json()
    proj_b = client.post(
        "/api/v1/projects",
        headers=headers,
        json={"organization_id": org_b["id"], "name": "Proj B", "key": "PB"},
    ).json()

    # Missing project -> 404
    assert (
        client.post(
            "/api/v1/tasks",
            headers=headers,
            json={"project_id": str(uuid.uuid4()), "title": "Orphan task"},
        ).status_code
        == 404
    )

    # Mismatched organization_id -> 422
    assert (
        client.post(
            "/api/v1/tasks",
            headers=headers,
            json={
                "project_id": proj_a["id"],
                "organization_id": org_b["id"],
                "title": "Wrong org task",
            },
        ).status_code
        == 422
    )

    # Create two tasks in Proj A
    t1_res = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "project_id": proj_a["id"],
            "title": "Implement repository layer",
            "priority": "high",
            "status": "todo",
            "due_date": "2026-12-25",
        },
    )
    assert t1_res.status_code == 201
    t1 = t1_res.json()
    assert t1["organization_id"] == org_a["id"]
    assert t1["reporter_id"] == owner_user["id"]

    t2 = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "project_id": proj_a["id"],
            "title": "Write API tests",
            "priority": "medium",
            "status": "in_progress",
        },
    ).json()

    # Cross-project parent_task_id -> 422
    t_b = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"project_id": proj_b["id"], "title": "Proj B task"},
    ).json()
    assert (
        client.patch(
            f"/api/v1/tasks/{t2['id']}",
            headers=headers,
            json={"parent_task_id": t_b["id"]},
        ).status_code
        == 422
    )

    # Self-parenting -> 422
    assert (
        client.patch(
            f"/api/v1/tasks/{t1['id']}",
            headers=headers,
            json={"parent_task_id": t1["id"]},
        ).status_code
        == 422
    )

    # Complete task 1 -> completed_at populated & project progress updates to 50%
    complete_res = client.patch(
        f"/api/v1/tasks/{t1['id']}",
        headers=headers,
        json={"status": "completed"},
    )
    assert complete_res.status_code == 200
    assert complete_res.json()["completed_at"] is not None

    proj_after = client.get(
        f"/api/v1/projects/{proj_a['id']}", headers=headers
    ).json()
    assert proj_after["task_count"] == 2
    assert proj_after["completed_task_count"] == 1
    assert proj_after["progress"] == 50

    # Reopen task 1 -> completed_at cleared
    reopen_res = client.patch(
        f"/api/v1/tasks/{t1['id']}",
        headers=headers,
        json={"status": "in_review"},
    )
    assert reopen_res.status_code == 200
    assert reopen_res.json()["completed_at"] is None

    # Filter & pagination
    filtered = client.get(
        "/api/v1/tasks",
        headers=headers,
        params={"project_id": proj_a["id"], "priority": "high", "limit": 10},
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1

    # Invalid assignee -> 404
    assert (
        client.patch(
            f"/api/v1/tasks/{t1['id']}",
            headers=headers,
            json={"assignee_id": str(uuid.uuid4())},
        ).status_code
        == 404
    )

    # Valid org member assignee
    good_assignee = client.patch(
        f"/api/v1/tasks/{t1['id']}",
        headers=headers,
        json={"assignee_id": member_user["id"]},
    )
    assert good_assignee.status_code == 200
    assert good_assignee.json()["assignee_id"] == member_user["id"]

    # Delete task & verify 404 afterwards
    assert (
        client.delete(f"/api/v1/tasks/{t2['id']}", headers=headers).status_code
        == 204
    )
    assert (
        client.get(f"/api/v1/tasks/{t2['id']}", headers=headers).status_code == 404
    )
