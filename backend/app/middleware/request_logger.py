import time
from collections import deque

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

from app.utils.logger import logger


class MetricsTracker:
    def __init__(self) -> None:
        self.total_requests: int = 0
        self.agent_queries: int = 0
        self.document_uploads: int = 0
        self.errors: int = 0
        self.latencies: deque[int] = deque(maxlen=100)

    def get_average_latency(self) -> int:
        if not self.latencies:
            return 0
        return round(sum(self.latencies) / len(self.latencies))


metrics = MetricsTracker()


class RequestLoggerMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start = time.perf_counter()
        metrics.total_requests += 1

        path = request.url.path
        if "/api/agent" in path:
            metrics.agent_queries += 1
        elif "/api/documents/upload" in path:
            metrics.document_uploads += 1

        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start) * 1000)
        metrics.latencies.append(duration_ms)

        if response.status_code >= 400:
            metrics.errors += 1
            logger.warning(f"{request.method} {path} - {response.status_code} ({duration_ms}ms)")
        else:
            logger.info(f"{request.method} {path} - {response.status_code} ({duration_ms}ms)")

        return response
