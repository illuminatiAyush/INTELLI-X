from datetime import date

from fastapi.testclient import TestClient

BATCH1_ID = "55555555-5555-5555-5555-555555555501"  # Assigned to Teacher 1
BATCH2_ID = "55555555-5555-5555-5555-555555555502"  # Assigned to Teacher 2
STUDENT1_ID = "44444444-4444-4444-4444-444444444401"
STUDENT4_ID = "44444444-4444-4444-4444-444444444404"
STUDENT5_ID = "44444444-4444-4444-4444-444444444405"


def test_batch_archival_blocks_new_lectures_and_enrollment(
    client: TestClient,
    admin_headers: dict[str, str],
) -> None:
    create_res = client.post(
        "/api/v1/batches",
        json={"name": "Weekend Physics", "subject": "Physics"},
        headers=admin_headers,
    )
    assert create_res.status_code == 201
    batch_id = create_res.json()["id"]

    # Archive the batch
    arch_res = client.patch(
        f"/api/v1/batches/{batch_id}",
        json={"is_archived": True},
        headers=admin_headers,
    )
    assert arch_res.status_code == 200
    assert arch_res.json()["is_archived"] is True

    # Hidden from default active list, visible with include_archived=true
    active_ids = [b["id"] for b in client.get("/api/v1/batches", headers=admin_headers).json()]
    assert batch_id not in active_ids
    all_ids = [
        b["id"]
        for b in client.get("/api/v1/batches?include_archived=true", headers=admin_headers).json()
    ]
    assert batch_id in all_ids

    # Scheduling a lecture on an archived batch must fail
    lec_res = client.post(
        "/api/v1/lectures",
        json={
            "batch_id": batch_id,
            "title": "Blocked Session",
            "scheduled_date": str(date.today()),
            "start_time": "10:00 AM",
            "end_time": "11:00 AM",
        },
        headers=admin_headers,
    )
    assert lec_res.status_code == 400


def test_teacher_scoping_and_lecture_attendance_traceability(
    client: TestClient,
    admin_headers: dict[str, str],
    teacher1_headers: dict[str, str],
    teacher2_headers: dict[str, str],
    student1_headers: dict[str, str],
) -> None:
    # Teacher 1 sees only Batch 1
    t1_batches = client.get("/api/v1/batches", headers=teacher1_headers).json()
    assert [b["id"] for b in t1_batches] == [BATCH1_ID]

    # Teacher 2 cannot schedule a lecture in Batch 1
    forbidden_lec = client.post(
        "/api/v1/lectures",
        json={
            "batch_id": BATCH1_ID,
            "title": "Unauthorized Lecture",
            "scheduled_date": str(date.today()),
            "start_time": "03:00 PM",
            "end_time": "04:00 PM",
        },
        headers=teacher2_headers,
    )
    assert forbidden_lec.status_code == 403

    # Teacher 1 schedules a lecture in Batch 1 & transitions to in_progress
    lec_res = client.post(
        "/api/v1/lectures",
        json={
            "batch_id": BATCH1_ID,
            "title": "Rotational Dynamics",
            "room": "Hall B",
            "scheduled_date": str(date.today()),
            "start_time": "03:00 PM",
            "end_time": "04:30 PM",
        },
        headers=teacher1_headers,
    )
    assert lec_res.status_code == 201
    lec_id = lec_res.json()["id"]

    status_res = client.patch(
        f"/api/v1/lectures/{lec_id}/status",
        json={"status": "in_progress"},
        headers=teacher1_headers,
    )
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "in_progress"

    # Mark attendance: Student1=absent, Student4=present, Student5=late
    mark_res = client.post(
        f"/api/v1/attendance/lectures/{lec_id}/mark",
        json={
            "records": [
                {"student_id": STUDENT1_ID, "status": "absent"},
                {"student_id": STUDENT4_ID, "status": "present"},
                {"student_id": STUDENT5_ID, "status": "late"},
            ]
        },
        headers=teacher1_headers,
    )
    assert mark_res.status_code == 200
    records = mark_res.json()
    assert len(records) == 3

    # Student 1 only sees their own record on lecture endpoint
    s1_recs = client.get(f"/api/v1/attendance/lectures/{lec_id}", headers=student1_headers).json()
    assert len(s1_recs) == 1
    assert s1_recs[0]["student_id"] == STUDENT1_ID
    assert s1_recs[0]["status"] == "absent"

    # Traceable edit: change Student1 from absent -> late with edit_reason
    edit_res = client.post(
        f"/api/v1/attendance/lectures/{lec_id}/mark",
        json={
            "edit_reason": "Joined 10 mins late after bus delay",
            "records": [
                {"student_id": STUDENT1_ID, "status": "late", "remarks": "Bus delay"},
                {"student_id": STUDENT4_ID, "status": "present"},
                {"student_id": STUDENT5_ID, "status": "late"},
            ],
        },
        headers=teacher1_headers,
    )
    assert edit_res.status_code == 200
    s1_edited = next(r for r in edit_res.json() if r["student_id"] == STUDENT1_ID)
    assert s1_edited["status"] == "late"
    assert s1_edited["edit_count"] == 1

    # Verify audit log recorded both attendance_marked and attendance_edited
    logs = client.get("/api/v1/activity-logs", headers=admin_headers).json()
    actions = [item["action_type"] for item in logs]
    assert "attendance_marked" in actions
    assert "attendance_edited" in actions
    assert any("Joined 10 mins late" in item["description"] for item in logs)


def test_low_attendance_watchlist(client: TestClient, admin_headers: dict[str, str]) -> None:
    res = client.get("/api/v1/attendance/watchlist?threshold=75", headers=admin_headers)
    assert res.status_code == 200
    items = res.json()
    # Seeded Aarav Mehta has 0/2 attended (0%) in Alpha JEE 2026
    assert any(
        item["student_id"] == STUDENT1_ID and item["attendance_rate"] < 75.0
        for item in items
    )
