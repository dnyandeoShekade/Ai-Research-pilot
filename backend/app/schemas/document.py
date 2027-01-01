import uuid

from pydantic import BaseModel, Field, field_validator


class DocumentAskRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)
    documentId: str

    @field_validator("question")
    @classmethod
    def clean_question(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Please enter a question.")
        return stripped

    @field_validator("documentId")
    @classmethod
    def validate_uuid(cls, v: str) -> str:
        try:
            uuid.UUID(v)
        except ValueError as exc:
            raise ValueError("Invalid document ID. Please upload the PDF again.") from exc
        return v
