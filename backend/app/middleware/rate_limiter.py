import time
from collections import defaultdict

from fastapi import HTTPException, Request


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter for LLM endpoints."""

    def __init__(
        self,
        window_seconds: int = 60,
        max_requests: int = 40,
        message: str = "Rate limit exceeded. Please wait a moment.",
    ) -> None:
        self.window_seconds = window_seconds
        self.max_requests = max_requests
        self.message = message
        self.requests: dict[str, list[float]] = defaultdict(list)

    def check(self, key: str) -> None:
        now = time.monotonic()
        timestamps = [t for t in self.requests[key] if now - t < self.window_seconds]

        if len(timestamps) >= self.max_requests:
            retry_after_ms = round((self.window_seconds - (now - timestamps[0])) * 1000)
            raise HTTPException(
                status_code=429,
                detail={
                    "success": False,
                    "error": self.message,
                    "retryAfterMs": retry_after_ms,
                },
            )

        timestamps.append(now)
        self.requests[key] = timestamps

        if len(self.requests) > 2000:
            stale = [
                k
                for k, ts in self.requests.items()
                if all(now - t > self.window_seconds for t in ts)
            ]
            for k in stale:
                del self.requests[k]


agent_rate_limiter = SlidingWindowRateLimiter(
    window_seconds=60,
    max_requests=40,
    message="AI query rate limit exceeded. Please wait a minute before making more research queries.",
)


async def enforce_agent_rate_limit(request: Request) -> None:
    client_ip = request.client.host if request.client else "global"
    agent_rate_limiter.check(client_ip)
