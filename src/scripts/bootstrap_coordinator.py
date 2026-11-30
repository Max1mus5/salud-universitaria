from getpass import getpass

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from src.db.database import get_engine
from src.db.models import AuditLog, User
from src.security import hash_password


def main() -> None:
    email = str(TypeAdapter(EmailStr).validate_python(input("Coordinator email: "))).casefold()
    full_name = input("Coordinator full name: ").strip()
    if not full_name or len(full_name) > 160:
        raise SystemExit("A coordinator name between 1 and 160 characters is required.")

    password = getpass("Coordinator password (minimum 12 characters): ")
    confirmation = getpass("Confirm password: ")
    if password != confirmation:
        raise SystemExit("Passwords do not match.")
    if len(password) < 12 or len(password) > 128:
        raise SystemExit("Password must contain 12 to 128 characters.")

    with Session(get_engine()) as db, db.begin():
        if db.scalar(select(User.id).where(User.role == "coordinator")) is not None:
            raise SystemExit("A coordinator already exists; bootstrap is only available once.")
        if db.scalar(select(User.id).where(User.email == email)) is not None:
            raise SystemExit("An account with this email already exists.")

        coordinator = User(
            email=email,
            full_name=full_name,
            password_hash=hash_password(password),
            role="coordinator",
        )
        db.add(coordinator)
        db.flush()
        db.add(
            AuditLog(
                actor_id=coordinator.id,
                action="auth.bootstrap_coordinator",
                entity_type="user",
                entity_id=coordinator.id,
            )
        )

    print("Coordinator account created.")


if __name__ == "__main__":
    try:
        main()
    except ValidationError:
        raise SystemExit("A valid email address is required.") from None
