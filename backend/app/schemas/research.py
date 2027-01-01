from typing import Any

from pydantic import BaseModel, Field, field_validator


class ResearchRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=2000)

    @field_validator("question")
    @classmethod
    def clean_question(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Please enter a research question.")
        return stripped


class VerifyClaimRequest(BaseModel):
    claim: str = Field(..., min_length=1, max_length=2000)
    sources: list[dict[str, Any]] = Field(default_factory=list)

    @field_validator("claim")
    @classmethod
    def clean_claim(cls, v: str) -> str:
        stripped = v.strip()
        if not stripped:
            raise ValueError("Please provide a claim to verify.")
        return stripped
