from datetime import datetime

from pydantic import BaseModel, Field


class AdminStatsOut(BaseModel):
    total_users: int
    buyers_count: int
    sellers_count: int
    active_requests_count: int
    requests_today_count: int
    responses_today_count: int
    closed_requests_count: int


class AdminBroadcastPayload(BaseModel):
    target: str = Field(pattern="^(all|buyers|sellers|user)$")
    user_id: int | None = None
    text: str = Field(min_length=2, max_length=2000)
