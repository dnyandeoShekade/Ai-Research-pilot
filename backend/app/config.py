from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SQLITE_URL = f"sqlite+aiosqlite:///{(BASE_DIR / 'researchpilot.db').as_posix()}"


class Settings(BaseSettings):
    port: int = 5000
    frontend_url: str = "http://localhost:3000"
    database_url: str = DEFAULT_SQLITE_URL
    rag_min_similarity: float = 0.40
    log_level: str = "INFO"

    gemini_model: str = "gemini-3.5-flash-lite"
    hf_model: str = "Qwen/Qwen2.5-72B-Instruct:fastest"
    gemini_api_key: str | None = None
    groq_api_key: str | None = None
    hf_token: str | None = None
    cohere_api_key: str | None = None
    tavily_api_key: str | None = None

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
