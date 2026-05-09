from __future__ import annotations

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg2://alarm_user:alarm_pass@localhost:5432/alarm_hub",
    )
    cors_origins: list[str] = None  # type: ignore[assignment]
    app_name: str = os.getenv("APP_NAME", "云端多源报警数据智能汇聚系统")

    def __post_init__(self) -> None:
        object.__setattr__(
            self,
            "cors_origins",
            _parse_csv(os.getenv("CORS_ORIGINS", "http://localhost:3000")),
        )


def _parse_csv(raw: str) -> list[str]:
    return [item.strip() for item in raw.split(",") if item.strip()]


settings = Settings()

