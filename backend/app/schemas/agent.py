import uuid

from pydantic import BaseModel, Field, field_validator


class AgentRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=4000)
    documentId: str | None = None

    @field_validator("question")
    @classmethod
    def clean_question(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Question must be a non-empty string.")
        return stripped

    @field_validator("documentId")
    @classmethod
    def validate_document_id(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return None
        try:
            uuid.UUID(v)
        except ValueError as exc:
            raise ValueError("Invalid documentId format. Must be a valid UUID.") from exc
        return v
