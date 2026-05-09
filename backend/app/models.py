from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from .database import Base


class Source(Base):
    __tablename__ = "sources"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True, index=True)
    source_type = Column(String(60), nullable=False, index=True)
    endpoint = Column(String(255), nullable=False, default="")
    description = Column(Text, nullable=False, default="")
    enabled = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    alarms = relationship("Alarm", back_populates="source", cascade="all, delete-orphan")


class Alarm(Base):
    __tablename__ = "alarms"

    id = Column(Integer, primary_key=True, index=True)
    source_id = Column(Integer, ForeignKey("sources.id"), nullable=False, index=True)
    alarm_title = Column(String(200), nullable=False, index=True)
    severity = Column(String(20), nullable=False, index=True)
    status = Column(String(20), nullable=False, index=True)
    device_name = Column(String(120), nullable=False, default="")
    device_code = Column(String(120), nullable=False, default="")
    location = Column(String(200), nullable=False, default="")
    description = Column(Text, nullable=False, default="")
    handler_name = Column(String(80), nullable=False, default="")
    occurred_at = Column(DateTime(timezone=True), nullable=False, index=True)
    received_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc), index=True)
    handled_at = Column(DateTime(timezone=True), nullable=True)
    acknowledged = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    source = relationship("Source", back_populates="alarms")


class AlarmRule(Base):
    __tablename__ = "alarm_rules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False, unique=True, index=True)
    source_type = Column(String(60), nullable=False, default="")
    severity = Column(String(20), nullable=False, index=True)
    threshold_count = Column(Integer, nullable=False, default=1)
    window_minutes = Column(Integer, nullable=False, default=60)
    target_status = Column(String(20), nullable=False, default="未处理")
    enabled = Column(Boolean, nullable=False, default=True)
    description = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class OperationLog(Base):
    __tablename__ = "operation_logs"

    id = Column(Integer, primary_key=True, index=True)
    action_type = Column(String(60), nullable=False, index=True)
    entity_type = Column(String(60), nullable=False, index=True)
    entity_name = Column(String(200), nullable=False, default="")
    detail = Column(Text, nullable=False, default="")
    operator_name = Column(String(80), nullable=False, default="系统")
    alarm_id = Column(Integer, nullable=True, index=True)
    source_id = Column(Integer, nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
