from collections.abc import Iterator
from uuid import UUID, uuid4

from fastapi.testclient import TestClient

from src.db.database import get_db
from src.db.models import AuditLog, ConsentRecord, User, UserSession
from src.main import create_app


class MemorySession:
    def __init__(self) -> None:
        self.users_by_email: dict[str, User] = {}
        self.users_by_id: dict[UUID, User] = {}
        self.consents: list[ConsentRecord] = []
        self.sessions: dict[UUID, UserSession] = {}

    def scalar(self, statement):
        entity = statement.column_descriptions[0]["entity"]
        parameters = statement.compile().params.values()
        if entity is User:
            email = next(value for value in parameters if isinstance(value, str) and "@" in value)
            return self.users_by_email.get(email)
        if entity is ConsentRecord:
            user_id = next(value for value in parameters if isinstance(value, UUID))
            return next(
                (record for record in self.consents if record.user_id == user_id and record.revoked_at is None),
                None,
            )
        raise AssertionError(f"Unexpected query entity: {entity}")

    def add(self, instance) -> None:
        if isinstance(instance, User):
            instance.id = instance.id or uuid4()
            self.users_by_email[instance.email] = instance
            self.users_by_id[instance.id] = instance
        elif isinstance(instance, ConsentRecord):
            self.consents.append(instance)
        elif isinstance(instance, UserSession):
            self.sessions[instance.id] = instance
        elif not isinstance(instance, AuditLog):
            raise AssertionError(f"Unexpected model: {type(instance)}")

    def add_all(self, instances) -> None:
        for instance in instances:
            self.add(instance)

    def get(self, model, key):
        if model is UserSession:
            return self.sessions.get(key)
        if model is User:
            return self.users_by_id.get(key)
        raise AssertionError(f"Unexpected model lookup: {model}")

    def flush(self) -> None:
        pass

    def commit(self) -> None:
        pass

    def refresh(self, instance) -> None:
        pass

    def rollback(self) -> None:
        pass


def build_client(store: MemorySession) -> TestClient:
    app = create_app()

    def override_database() -> Iterator[MemorySession]:
        yield store

    app.dependency_overrides[get_db] = override_database
    return TestClient(app)


def test_register_login_profile_and_logout(monkeypatch) -> None:
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-with-at-least-32-bytes")
    from src.core.config import get_settings

    get_settings.cache_clear()
    store = MemorySession()
    client = build_client(store)
    registration = {
        "full_name": "Test Student",
        "email": "student@example.edu",
        "password": "strong-test-password",
        "consent_accepted": True,
    }

    registered = client.post("/api/v1/auth/register", json=registration)
    assert registered.status_code == 201
    assert store.users_by_email["student@example.edu"].password_hash != registration["password"]
    assert len(store.consents) == 1

    invalid_login = client.post(
        "/api/v1/auth/login",
        json={"email": registration["email"], "password": "incorrect-password"},
    )
    assert invalid_login.status_code == 401

    logged_in = client.post(
        "/api/v1/auth/login",
        json={"email": registration["email"], "password": registration["password"]},
    )
    assert logged_in.status_code == 200

    profile = client.get("/api/v1/auth/me")
    assert profile.status_code == 200
    assert profile.json()["email"] == registration["email"]
    assert profile.json()["role"] == "student"

    logged_out = client.post("/api/v1/auth/logout")
    assert logged_out.status_code == 204
    assert client.get("/api/v1/auth/me").status_code == 401
    get_settings.cache_clear()


def test_registration_rejects_duplicate_email(monkeypatch) -> None:
    monkeypatch.setenv("JWT_SECRET_KEY", "test-secret-key-with-at-least-32-bytes")
    from src.core.config import get_settings

    get_settings.cache_clear()
    store = MemorySession()
    client = build_client(store)
    registration = {
        "full_name": "Test Student",
        "email": "student@example.edu",
        "password": "strong-test-password",
        "consent_accepted": True,
    }

    assert client.post("/api/v1/auth/register", json=registration).status_code == 201
    duplicate = client.post("/api/v1/auth/register", json=registration)

    assert duplicate.status_code == 409
    get_settings.cache_clear()