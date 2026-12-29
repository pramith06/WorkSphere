from __future__ import annotations

import uuid

from fastapi.testclient import TestClient


def _register_user(
    client: TestClient, email: str, full_name: str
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
    payload = res.json()
    return {"Authorization": f"Bearer {payload['access_token']}"}, payload["user"]


def test_project_members_and_project_level_rbac(client: TestClient) -> None:
    owner_h, owner_u = _register_user(client, "p_owner@worksphere.io", "Proj Owner")
    member_h, member_u = _register_user(
        client, "p_member@worksphere.io", "Org Member"
    )
    viewer_h, viewer_u = _register_user(
        client, "p_viewer@worksphere.io", "Proj Viewer"
    )
    outsider_h, outsider_u = _register_user(
        client, "p_outsider@worksphere.io", "Outsider"
    )

    org = client.post(
        "/api/v1/organizations", headers=owner_h, json={"name": "Week 5 Org"}
    ).json()
    org_id = org["id"]

    # Add Org Member & Viewer to organization
    for email in ("p_member@worksphere.io", "p_viewer@worksphere.io"):
        assert (
            client.post(
                f"/api/v1/organizations/{org_id}/members",
                headers=owner_h,
                json={"email": email, "role": "member"},
            ).status_code
            == 201
        )

    project = client.post(
        "/api/v1/projects",
        headers=owner_h,
        json={
            "organization_id": org_id,
            "name": "Kanban Platform",
            "key": "KAN",
            "status": "planned",
        },
    ).json()
    project_id = project["id"]
    assert project["owner"]["id"] == owner_u["id"]
    assert project["member_count"] == 1

    # Unadded org member cannot access project or its tasks until added
    assert (
        client.get(f"/api/v1/projects/{project_id}", headers=member_h).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/projects/{project_id}/tasks", headers=member_h
        ).status_code
        == 403
    )

    # Cannot add an outsider who is not in the organization -> 422
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/members",
            headers=owner_h,
            json={"user_id": outsider_u["id"], "role": "contributor"},
        ).status_code
        == 422
    )

    # Add Viewer (read-only) and Member (manager)
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/members",
            headers=owner_h,
            json={"user_id": viewer_u["id"], "role": "viewer"},
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/members",
            headers=owner_h,
            json={"user_id": member_u["id"], "role": "manager"},
        ).status_code
        == 201
    )

    members = client.get(
        f"/api/v1/projects/{project_id}/members", headers=viewer_h
    )
    assert members.status_code == 200
    assert len(members.json()) == 3

    # Viewer can read tasks, CANNOT create tasks -> 403
    assert (
        client.get(
            f"/api/v1/projects/{project_id}/tasks", headers=viewer_h
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/tasks",
            headers=viewer_h,
            json={"title": "Viewer forbidden task"},
        ).status_code
        == 403
    )

    # Project Manager (org member) CAN update project & create tasks
    assert (
        client.patch(
            f"/api/v1/projects/{project_id}",
            headers=member_h,
            json={"status": "active"},
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/tasks",
            headers=member_h,
            json={"title": "Manager task"},
        ).status_code
        == 201
    )

    # Cross-org outsider cannot view project or members -> 403
    assert (
        client.get(
            f"/api/v1/projects/{project_id}/members", headers=outsider_h
        ).status_code
        == 403
    )

    # Remove viewer from project -> viewer loses access again
    assert (
        client.delete(
            f"/api/v1/projects/{project_id}/members/{viewer_u['id']}",
            headers=owner_h,
        ).status_code
        == 204
    )
    assert (
        client.get(f"/api/v1/projects/{project_id}", headers=viewer_h).status_code
        == 403
    )


def test_task_filtering_sorting_pagination_and_progress(
    client: TestClient,
) -> None:
    owner_h, owner_u = _register_user(
        client, "filter_owner@worksphere.io", "Filter Owner"
    )
    dev_h, dev_u = _register_user(client, "filter_dev@worksphere.io", "Dev User")
    outsider_h, outsider_u = _register_user(
        client, "filter_out@worksphere.io", "Other User"
    )

    org = client.post(
        "/api/v1/organizations", headers=owner_h, json={"name": "Filter Org"}
    ).json()
    client.post(
        f"/api/v1/organizations/{org['id']}/members",
        headers=owner_h,
        json={"email": "filter_dev@worksphere.io", "role": "member"},
    )

    project = client.post(
        "/api/v1/projects",
        headers=owner_h,
        json={"organization_id": org["id"], "name": "Sprint 5", "key": "SP5"},
    ).json()
    pid = project["id"]
    assert project["progress"] == 0

    # Invalid assignee (outside org / nonexistent) -> 422 / 404
    assert (
        client.post(
            f"/api/v1/projects/{pid}/tasks",
            headers=owner_h,
            json={"title": "Bad assignee", "assignee_id": outsider_u["id"]},
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/v1/projects/{pid}/tasks",
            headers=owner_h,
            json={"title": "Missing assignee", "assignee_id": str(uuid.uuid4())},
        ).status_code
        == 404
    )

    # Create 3 tasks with distinct priorities, due dates, and assignees
    t_low = client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=owner_h,
        json={
            "title": "Alpha Low Task",
            "priority": "low",
            "status": "completed",
            "assignee_id": dev_u["id"],
            "due_date": "2026-12-30",
        },
    ).json()
    t_urgent = client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=owner_h,
        json={
            "title": "Beta Urgent Task",
            "priority": "urgent",
            "status": "todo",
            "assignee_id": dev_u["id"],
            "due_date": "2026-12-23",
        },
    ).json()
    t_high = client.post(
        f"/api/v1/projects/{pid}/tasks",
        headers=owner_h,
        json={
            "title": "Gamma High Task",
            "priority": "high",
            "status": "in_progress",
            "assignee_id": owner_u["id"],
            "due_date": "2026-12-26",
        },
    ).json()

    assert t_low["project_name"] == "Sprint 5"
    assert t_low["assignee"]["id"] == dev_u["id"]
    assert t_low["creator"]["id"] == owner_u["id"]

    # Progress = 1/3 = 33%
    proj_mid = client.get(f"/api/v1/projects/{pid}", headers=owner_h).json()
    assert proj_mid["task_count"] == 3
    assert proj_mid["completed_task_count"] == 1
    assert proj_mid["progress"] == 33

    # Filter by assigned_to_me (dev has 2 tasks) + pagination
    dev_page1 = client.get(
        "/api/v1/tasks",
        headers=dev_h,
        params={
            "assigned_to_me": True,
            "page": 1,
            "page_size": 1,
            "sort_by": "priority",
            "sort_order": "desc",
        },
    ).json()
    assert dev_page1["total"] == 2
    assert dev_page1["total_pages"] == 2
    assert dev_page1["items"][0]["id"] == t_urgent["id"]

    dev_page2 = client.get(
        "/api/v1/tasks",
        headers=dev_h,
        params={
            "assigned_to_me": True,
            "page": 2,
            "page_size": 1,
            "sort_by": "priority",
            "sort_order": "desc",
        },
    ).json()
    assert dev_page2["items"][0]["id"] == t_low["id"]

    # Filter by due_date and search
    due_res = client.get(
        f"/api/v1/projects/{pid}/tasks",
        headers=owner_h,
        params={"due_date": "2026-12-26", "search": "Gamma"},
    ).json()
    assert due_res["total"] == 1
    assert due_res["items"][0]["id"] == t_high["id"]

    # Sort by due_date ascending
    sorted_due = client.get(
        f"/api/v1/projects/{pid}/tasks",
        headers=owner_h,
        params={"sort_by": "due_date", "sort_order": "asc"},
    ).json()
    assert [t["id"] for t in sorted_due["items"]] == [
        t_urgent["id"],
        t_high["id"],
        t_low["id"],
    ]

    # Complete all remaining tasks -> 100% progress
    client.patch(
        f"/api/v1/tasks/{t_urgent['id']}",
        headers=dev_h,
        json={"status": "completed"},
    )
    client.patch(
        f"/api/v1/tasks/{t_high['id']}",
        headers=owner_h,
        json={"status": "completed"},
    )
    proj_done = client.get(f"/api/v1/projects/{pid}", headers=owner_h).json()
    assert proj_done["progress"] == 100

    # Outsider sees 0 tasks
    assert (
        client.get("/api/v1/tasks", headers=outsider_h).json()["total"] == 0
    )

    # Archive project via PATCH
    archived = client.patch(
        f"/api/v1/projects/{pid}",
        headers=owner_h,
        json={"status": "archived"},
    )
    assert archived.status_code == 200
    assert archived.json()["status"] == "archived"
