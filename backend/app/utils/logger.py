import json
import logging
import sys
from typing import Any

from app.config import settings


class StructuredFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        log_entry: dict[str, Any] = {
            "timestamp": self.formatTime(record, "%Y-%m-%dT%H:%M:%S"),
            "level": record.levelname,
            "message": record.getMessage(),
        }
        if hasattr(record, "meta") and isinstance(record.meta, dict):
            log_entry["meta"] = record.meta
        return json.dumps(log_entry)


def get_logger(name: str = "researchpilot") -> logging.Logger:
    log = logging.getLogger(name)
    if not log.handlers:
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(StructuredFormatter())
        log.addHandler(handler)
    level = getattr(logging, settings.log_level.upper(), logging.INFO)
    log.setLevel(level)
    log.propagate = False
    return log


logger = get_logger()
