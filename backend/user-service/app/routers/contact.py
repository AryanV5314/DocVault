"""Public Contact Us endpoint.

Anyone can write in, signed in or not. The message is stored in MySQL so the
admin console can triage it, and the sender immediately receives a confirmation
email that promises a reply. Only the user service owns `contact_messages`.
"""

from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from shared.database import get_db
from shared.mailer import contact_received_email, send_email
from shared.models import ContactMessage
from shared.security import utcnow

from ..ratelimit import hit

router = APIRouter(prefix="/api/contact", tags=["contact"])

TOPIC_LABELS = {
    "general": "General question",
    "account": "Account and sign-in",
    "sharing": "Sharing and security",
    "billing": "Plans and billing",
}

_EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


class ContactMessageIn(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    email: str = Field(min_length=5, max_length=190)
    topic: str = Field(default="general", max_length=40)
    message: str = Field(min_length=10, max_length=5000)

    @field_validator("name", "message")
    @classmethod
    def _trim(cls, value: str) -> str:
        return value.strip()

    @field_validator("email")
    @classmethod
    def _valid_email(cls, value: str) -> str:
        address = value.strip().lower()
        if not _EMAIL_RE.match(address):
            raise ValueError("Enter a valid email address.")
        return address

    @field_validator("topic")
    @classmethod
    def _known_topic(cls, value: str) -> str:
        return value if value in TOPIC_LABELS else "general"


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",", 1)[0].strip()[:45]
    return request.client.host if request.client else "unknown"


@router.post("", status_code=status.HTTP_201_CREATED)
def submit_contact_message(
    payload: ContactMessageIn,
    request: Request,
    db: Session = Depends(get_db),
) -> dict[str, object]:
    """Store one Contact Us message and email the sender a confirmation."""

    if not hit(f"contact:{_client_ip(request)}", limit=5, window_seconds=600):
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many messages from this address. Please try again in a few minutes.",
        )

    row = ContactMessage(
        name=payload.name,
        email=payload.email,
        topic=payload.topic,
        message=payload.message,
        status="new",
        created_at=utcnow(),
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    label = TOPIC_LABELS.get(payload.topic, "General question")
    subject, text, html_body = contact_received_email(
        name=payload.name,
        topic=label,
        message=payload.message,
    )
    # Delivery failures are logged by the mailer and never lose the message.
    send_email(to=payload.email, subject=subject, text=text, html=html_body)

    return {
        "ok": True,
        "id": row.id,
        "message": (
            "Thanks — we received your message and emailed a confirmation. "
            "Our team will contact you back within one business day."
        ),
    }
