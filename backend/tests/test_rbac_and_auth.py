from fastapi.testclient import TestClient


def test_health_check(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["institute"] == "Eskolaria Academy"

    live = client.get("/health/live")
    assert live.status_code == 200
    assert live.json()["status"] == "ok"

    ready = client.get("/health/ready")
    assert ready.status_code == 200
    assert ready.json()["database"] == "connected"


def test_supavisor_pooler_detection() -> None:
    from app.db.session import _is_supavisor_transaction_pooler

    assert _is_supavisor_transaction_pooler(
        "postgresql+psycopg://postgres:pw@aws-0-ap.pooler.supabase.com:6543/postgres"
    )
    assert _is_supavisor_transaction_pooler(
        "postgresql://postgres:pw@db.example.co:5432/postgres?pgbouncer=true"
    )
    assert not _is_supavisor_transaction_pooler(
        "postgresql+psycopg://postgres:pw@db.example.co:5432/postgres"
    )


def test_user_metadata_cannot_escalate_role(client: TestClient) -> None:
    import jwt

    from app.core.config import get_settings

    settings = get_settings()
    secret = settings.supabase_jwt_secret or settings.jwt_secret
    # User injects role='admin' in editable user_metadata, without app_metadata
    forged_claim_token = str(
        jwt.encode(
            {
                "sub": "88888888-8888-8888-8888-888888888801",
                "email": "spoof@eskolaria.edu",
                "user_metadata": {"role": "admin", "full_name": "Spoof Attempt"},
            },
            secret,
            algorithm="HS256",
        )
    )
    headers = {"Authorization": f"Bearer {forged_claim_token}"}
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "student"
    assert client.get("/api/v1/activity-logs", headers=headers).status_code == 403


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
    from app.core.security import create_access_token

    # Unauthenticated profile activation fails
    unauth = client.post(
        "/api/v1/auth/activate-profile",
        json={"invite_code": "INVALID"},
    )
    assert unauth.status_code == 401

    new_student_token = create_access_token(
        subject="99999999-9999-9999-9999-999999999902",
        role="student",
        email="newstudent@eskolaria.edu",
        institute_id="11111111-1111-1111-1111-111111111111",
        full_name="New Student",
    )
    new_headers = {"Authorization": f"Bearer {new_student_token}"}

    # Invalid code is rejected
    bad = client.post(
        "/api/v1/auth/activate-profile",
        json={"invite_code": "INVALID"},
        headers=new_headers,
    )
    assert bad.status_code == 400

    # Valid code activates Supabase-linked profile and logs activity
    good = client.post(
        "/api/v1/auth/activate-profile",
        json={"invite_code": "7X92KL"},
        headers=new_headers,
    )
    assert good.status_code == 200
    body = good.json()
    assert body["activated"] is True
    assert body["user"]["role"] == "student"

    # Reusing the same invite code is rejected
    reuse = client.post(
        "/api/v1/auth/activate-profile",
        json={"invite_code": "7X92KL"},
        headers=new_headers,
    )
    assert reuse.status_code == 400

    logs = client.get("/api/v1/activity-logs", headers=admin_headers).json()
    assert any(item["action_type"] == "account_activated" for item in logs)
