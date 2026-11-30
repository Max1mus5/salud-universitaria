import pytest
from pydantic import ValidationError

from src.schemas.auth import StudentRegistrationRequest


def test_student_registration_accepts_utp_email_and_consent() -> None:
    request = StudentRegistrationRequest(
        full_name="  Estudiante UTP  ",
        email="estudiante@utp.edu.co",
        password="example-password",
        consent_accepted=True,
    )

    assert request.email == "estudiante@utp.edu.co"
    assert request.full_name == "Estudiante UTP"


def test_student_registration_does_not_claim_university_verification_yet() -> None:
    request = StudentRegistrationRequest(
        full_name="Estudiante",
        email="student@other.edu.co",
        password="example-password",
        consent_accepted=True,
    )

    assert request.email == "student@other.edu.co"


def test_student_registration_requires_consent() -> None:
    with pytest.raises(ValidationError):
        StudentRegistrationRequest(
            full_name="Estudiante",
            email="student@utp.edu.co",
            password="example-password",
            consent_accepted=False,
        )