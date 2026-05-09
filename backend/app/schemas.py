from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

AlarmSeverity = Literal["一般", "重要", "严重"]
AlarmStatus = Literal["未处理", "处理中", "已处理", "已忽略"]


class SourceRead(BaseModel):
    id: int
    name: str
    source_type: str
    endpoint: str
    description: str
    enabled: bool

    class Config:
        from_attributes = True


class SourceBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    source_type: str = Field(..., min_length=2, max_length=60)
    endpoint: str = Field("", max_length=255)
    description: str = Field("", max_length=2000)
    enabled: bool = True


class SourceCreate(SourceBase):
    pass


class SourceUpdate(SourceBase):
    pass


class AlarmRuleBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    source_type: str = Field("", max_length=60)
    severity: AlarmSeverity
    threshold_count: int = Field(1, ge=1, le=999)
    window_minutes: int = Field(60, ge=1, le=1440)
    target_status: AlarmStatus = "未处理"
    enabled: bool = True
    description: str = Field("", max_length=2000)


class AlarmRuleCreate(AlarmRuleBase):
    pass


class AlarmRuleUpdate(AlarmRuleBase):
    pass


class AlarmRuleRead(BaseModel):
    id: int
    name: str
    source_type: str
    severity: AlarmSeverity
    threshold_count: int
    window_minutes: int
    target_status: AlarmStatus
    enabled: bool
    description: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class OperationLogRead(BaseModel):
    id: int
    action_type: str
    entity_type: str
    entity_name: str
    detail: str
    operator_name: str
    alarm_id: int | None
    source_id: int | None
    created_at: datetime

    class Config:
        from_attributes = True


class LogPage(BaseModel):
    items: list[OperationLogRead]
    total: int
    page: int
    page_size: int


class DailyCount(BaseModel):
    date: str
    count: int


class StatusCount(BaseModel):
    status: AlarmStatus
    count: int


class StatisticsResponse(BaseModel):
    daily_counts: list[DailyCount]
    source_counts: list[SourceCount]
    status_counts: list[StatusCount]


class AlarmBase(BaseModel):
    source_id: int = Field(..., ge=1)
    alarm_title: str = Field(..., min_length=2, max_length=200)
    severity: AlarmSeverity
    status: AlarmStatus
    device_name: str = Field("", max_length=120)
    device_code: str = Field("", max_length=120)
    location: str = Field("", max_length=200)
    description: str = Field("", max_length=2000)
    handler_name: str = Field("", max_length=80)
    occurred_at: datetime


class AlarmCreate(AlarmBase):
    acknowledged: bool = False


class AlarmStatusUpdate(BaseModel):
    status: AlarmStatus
    handler_name: str = Field("", max_length=80)


class AlarmRead(BaseModel):
    id: int
    source_id: int
    source_name: str
    source_type: str
    alarm_title: str
    severity: AlarmSeverity
    status: AlarmStatus
    device_name: str
    device_code: str
    location: str
    description: str
    handler_name: str
    occurred_at: datetime
    received_at: datetime
    handled_at: datetime | None
    acknowledged: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class AlarmPage(BaseModel):
    items: list[AlarmRead]
    total: int
    page: int
    page_size: int


class SeverityCount(BaseModel):
    severity: AlarmSeverity
    count: int


class SourceCount(BaseModel):
    source_id: int
    source_name: str
    count: int


class OverviewResponse(BaseModel):
    total: int
    unprocessed: int
    processing: int
    handled: int
    ignored: int
    severity_counts: list[SeverityCount]
    source_counts: list[SourceCount]
    recent_alarms: list[AlarmRead]
