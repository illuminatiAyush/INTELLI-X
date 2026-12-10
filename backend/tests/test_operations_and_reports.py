from fastapi.testclient import TestClient

BATCH1_ID = "55555555-5555-5555-5555-555555555501"
STUDENT1_ID = "44444444-4444-4444-4444-444444444401"
STUDENT2_ID = "44444444-4444-4444-4444-444444444402"


def test_call_parent_logging_and_notifications(
    client: TestClient,
    admin_headers: dict[str, str],
    teacher1_headers: dict[str, str],
    student1_headers: dict[str, str],
) -> None:
    # Student cannot log a parent call
    forbidden = client.post(
        f"/api/v1/students/{STUDENT1_ID}/call-parent",
        json={"outcome": "connected", "notes": "Test"},
        headers=student1_headers,
    )
    assert forbidden.status_code == 403

    # Teacher logs parent call -> creates ParentCallLog, ActivityLog, and Admin Notification
    call_res = client.post(
        f"/api/v1/students/{STUDENT1_ID}/call-parent",
        json={"outcome": "connected", "notes": "Father assured regular attendance next week."},
        headers=teacher1_headers,
    )
    assert call_res.status_code == 201
    assert call_res.json()["outcome"] == "connected"

    notifs = client.get("/api/v1/notifications", headers=admin_headers).json()
    assert any(n["event_type"] == "parent_call_logged" for n in notifs)

    logs = client.get("/api/v1/activity-logs", headers=admin_headers).json()
    assert any(item["action_type"] == "parent_call_logged" for item in logs)


def test_notices_resources_analytics_and_pdf_report(
    client: TestClient,
    admin_headers: dict[str, str],
    student1_headers: dict[str, str],
) -> None:
    # Admin publishes urgent notice for Batch 1 -> notifies Student 1
    notice_res = client.post(
        "/api/v1/notices",
        json={
            "batch_id": BATCH1_ID,
            "title": "Lab Uniform Required",
            "content": "Bring safety goggles tomorrow.",
            "is_urgent": True,
        },
        headers=admin_headers,
    )
    assert notice_res.status_code == 201

    s1_notifs = client.get("/api/v1/notifications", headers=student1_headers).json()
    assert any("Lab Uniform Required" in n["title"] for n in s1_notifs)

    # Mark all read for Student 1
    read_all = client.post("/api/v1/notifications/read-all", headers=student1_headers)
    assert read_all.status_code == 200
    assert read_all.json()["updated"] >= 1

    # Upload and download resource
    upload_res = client.post(
        "/api/v1/resources",
        data={"batch_id": BATCH1_ID, "title": "Kinematics Notes", "description": "Ch 1"},
        files={"file": ("kinematics.txt", b"v = u + at", "text/plain")},
        headers=admin_headers,
    )
    assert upload_res.status_code == 201
    file_url = upload_res.json()["file_url"]

    dl_res = client.get(file_url, headers=student1_headers)
    assert dl_res.status_code == 200
    assert dl_res.content == b"v = u + at"

    # Analytics summary
    analytics_res = client.get("/api/v1/analytics/summary", headers=admin_headers)
    assert analytics_res.status_code == 200
    assert analytics_res.json()["active_batches"] >= 2

    # In-depth PDF report: Admin can download Student 1's report
    pdf_res = client.get(f"/api/v1/reports/students/{STUDENT1_ID}/pdf", headers=admin_headers)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-1.")

    # Student 1 can download their own report, but receives 403 for Student 2's report
    own_pdf = client.get(f"/api/v1/reports/students/{STUDENT1_ID}/pdf", headers=student1_headers)
    assert own_pdf.status_code == 200
    other_pdf = client.get(f"/api/v1/reports/students/{STUDENT2_ID}/pdf", headers=student1_headers)
    assert other_pdf.status_code == 403
