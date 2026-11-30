from typing import Literal

from pydantic import BaseModel, Field


class ChatHistoryItem(BaseModel):
    role: Literal["user", "model"]
    text: str = Field(min_length=1, max_length=1000)


class ChatMessageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    history: list[ChatHistoryItem] = Field(default_factory=list, max_length=8)


class ChatMessageResponse(BaseModel):
    response: str


class UrgentContact(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    detail: str = Field(min_length=1, max_length=240)
    tel: str | None = Field(default=None, max_length=40)


class UrgentHelpResponse(BaseModel):
    message: str
    contacts: list[UrgentContact]