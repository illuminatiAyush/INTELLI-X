from fastapi.testclient import TestClient


def test_health_check(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["institute"] == "Eskolaria Academy"


def test_unauthenticated_rejected(client: TestClient) -> None:
    assert client.get("/api/v1/batches").status_code == 401
    assert client.get("/api/v1/activity-logs").status_code == 401


def test_role_isolation_on_admin_endpoints(
    client: TestClient,
    admin_headers: dict[str, str],
    teacher1_headers: dict[str, str],
    student1_headers: dict[str, str],
) -> None:
    # Admin can access activity logs and create batches
    assert client.get("/api/v1/activity-logs", headers=admin_headers).status_code == 200

    # Teacher and Student cannot view admin activity logs or create batches
    assert client.get("/api/v1/activity-logs", headers=teacher1_headers).status_code == 403
    assert client.get("/api/v1/activity-logs", headers=student1_headers).status_code == 403

    payload = {"name": "Unauthorized Batch", "subject": "Biology"}
    assert client.post("/api/v1/batches", json=payload, headers=teacher1_headers).status_code == 403
    assert client.post("/api/v1/batches", json=payload, headers=student1_headers).status_code == 403


def test_invite_only_account_activation(client: TestClient, admin_headers: dict[str, str]) -> None:
    # Bad code fails
    bad = client.post(
        "/api/v1/auth/activate",
        json={
            "invite_code": "INVALID",
            "email": "newstudent@eskolaria.edu",
            "password": "password123",
        },
    )
    assert bad.status_code == 400

    # Valid code activates account and logs activity
    good = client.post(
        "/api/v1/auth/activate",
        json={
            "invite_code": "7X92KL",
            "email": "newstudent@eskolaria.edu",
            "password": "password123",
        },
    )
    assert good.status_code == 200
    body = good.json()
    assert body["activated"] is True
    assert body["user"]["role"] == "student"

    # Reusing the same invite code is rejected
    reuse = client.post(
        "/api/v1/auth/activate",
        json={
            "invite_code": "7X92KL",
            "email": "newstudent@eskolaria.edu",
            "password": "password123",
        },
    )
    assert reuse.status_code == 400

    logs = client.get("/api/v1/activity-logs", headers=admin_headers).json()
    assert any(item["action_type"] == "account_activated" for item in logs)
