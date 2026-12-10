from datetime import date

from fastapi.testclient import TestClient

BATCH1_ID = "55555555-5555-5555-5555-555555555501"
STUDENT1_ID = "44444444-4444-4444-4444-444444444401"
STUDENT4_ID = "44444444-4444-4444-4444-444444444404"


def test_password_login_profile_update_and_change_password(client: TestClient) -> None:
    # Bad password returns 401
    bad = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@eskolaria.edu", "password": "wrongpassword"},
    )
    assert bad.status_code == 401

    # Valid seeded credentials succeed and include timing/request headers
    ok = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@eskolaria.edu", "password": "eskolaria123"},
    )
    assert ok.status_code == 200
    assert "X-Request-ID" in ok.headers
    assert "X-Process-Time-Ms" in ok.headers
    token = ok.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Update profile
    upd = client.patch(
        "/api/v1/auth/me",
        json={"full_name": "Dr. Arvind Kulkarni"},
        headers=headers,
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Dr. Arvind Kulkarni"

    # Change password and re-login
    chg = client.post(
        "/api/v1/auth/change-password",
        json={"current_password": "eskolaria123", "new_password": "newpassword456"},
        headers=headers,
    )
    assert chg.status_code == 200
    relogin = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@eskolaria.edu", "password": "newpassword456"},
    )
    assert relogin.status_code == 200


def test_admin_invite_generation_activate_and_login(
    client: TestClient,
    admin_headers: dict[str, str],
    teacher1_headers: dict[str, str],
) -> None:
    # Teacher cannot generate invites
    forbidden = client.post(
        "/api/v1/auth/invites",
        json={"email": "x@eskolaria.edu", "full_name": "X Student", "role": "student"},
        headers=teacher1_headers,
    )
    assert forbidden.status_code == 403

    # Admin generates invite for new student with batch & parent contact
    inv = client.post(
        "/api/v1/auth/invites",
        json={
            "email": "priya.verma@eskolaria.edu",
            "full_name": "Priya Verma",
            "role": "student",
            "batch_id": BATCH1_ID,
            "parent_name": "Suresh Verma",
            "parent_phone": "+91 99000 12345",
        },
        headers=admin_headers,
    )
    assert inv.status_code == 201
    code = inv.json()["code"]

    # List invites includes new code
    invites = client.get("/api/v1/auth/invites", headers=admin_headers).json()
    assert any(i["code"] == code for i in invites)

    # Activate and log in with password
    act = client.post(
        "/api/v1/auth/activate",
        json={
            "invite_code": code,
            "email": "priya.verma@eskolaria.edu",
            "password": "secretuser99",
        },
    )
    assert act.status_code == 200

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "priya.verma@eskolaria.edu", "password": "secretuser99"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["role"] == "student"


def test_teachers_and_institute_management(
    client: TestClient,
    admin_headers: dict[str, str],
    teacher1_headers: dict[str, str],
) -> None:
    # Create teacher
    t_res = client.post(
        "/api/v1/teachers",
        json={
            "name": "Prof. Meenakshi Iyer",
            "email": "iyer@eskolaria.edu",
            "phone": "+91 98100 55667",
            "specialization": "Calculus",
        },
        headers=admin_headers,
    )
    assert t_res.status_code == 201
    tid = t_res.json()["id"]

    # Duplicate teacher returns 409
    dup = client.post(
        "/api/v1/teachers",
        json={"name": "Dup", "email": "iyer@eskolaria.edu"},
        headers=admin_headers,
    )
    assert dup.status_code == 409

    # Teacher cannot delete teacher
    assert client.delete(f"/api/v1/teachers/{tid}", headers=teacher1_headers).status_code == 403
    # Admin deletes teacher
    assert client.delete(f"/api/v1/teachers/{tid}", headers=admin_headers).status_code == 204

    # Institute settings read & admin update
    inst = client.get("/api/v1/institute", headers=teacher1_headers)
    assert inst.status_code == 200
    assert inst.json()["name"] == "Eskolaria Academy"

    assert (
        client.patch(
            "/api/v1/institute",
            json={"name": "Blocked"},
            headers=teacher1_headers,
        ).status_code
        == 403
    )
    upd = client.patch(
        "/api/v1/institute",
        json={"phone": "+91 98200 99999"},
        headers=admin_headers,
    )
    assert upd.status_code == 200
    assert upd.json()["phone"] == "+91 98200 99999"


def test_batch_detail_unenroll_attendance_audit_and_dashboard_overview(
    client: TestClient,
    admin_headers: dict[str, str],
    teacher1_headers: dict[str, str],
    student1_headers: dict[str, str],
) -> None:
    # Batch detail
    detail = client.get(f"/api/v1/batches/{BATCH1_ID}", headers=teacher1_headers)
    assert detail.status_code == 200
    assert detail.json()["student_count"] >= 3

    # Create lecture, mark initial attendance, edit with reason, check audit history
    lec = client.post(
        "/api/v1/lectures",
        json={
            "batch_id": BATCH1_ID,
            "title": "Capacitors & Circuits",
            "scheduled_date": str(date.today()),
            "start_time": "05:00 PM",
            "end_time": "06:30 PM",
        },
        headers=teacher1_headers,
    ).json()
    lec_id = lec["id"]

    client.post(
        f"/api/v1/attendance/lectures/{lec_id}/mark",
        json={"records": [{"student_id": STUDENT1_ID, "status": "absent"}]},
        headers=teacher1_headers,
    )
    client.post(
        f"/api/v1/attendance/lectures/{lec_id}/mark",
        json={
            "edit_reason": "Arrived late due to rain",
            "records": [{"student_id": STUDENT1_ID, "status": "late"}],
        },
        headers=teacher1_headers,
    )

    history = client.get(
        f"/api/v1/attendance/lectures/{lec_id}/history",
        headers=teacher1_headers,
    )
    assert history.status_code == 200
    entries = history.json()
    assert len(entries) >= 2
    assert entries[0]["previous_status"] == "absent"
    assert entries[0]["new_status"] == "late"
    assert entries[0]["reason"] == "Arrived late due to rain"

    # Dashboard overview RBAC scoping
    admin_ov = client.get("/api/v1/dashboard/overview", headers=admin_headers).json()
    assert admin_ov["role"] == "admin"
    assert len(admin_ov["recent_activity"]) >= 1

    stu_ov = client.get("/api/v1/dashboard/overview", headers=student1_headers).json()
    assert stu_ov["role"] == "student"
    assert stu_ov["recent_activity"] == []
    assert stu_ov["pending_attendance_lectures"] == []

    # Unenroll Student 4 from Batch 1
    rem = client.delete(
        f"/api/v1/batches/{BATCH1_ID}/students/{STUDENT4_ID}",
        headers=admin_headers,
    )
    assert rem.status_code == 204
