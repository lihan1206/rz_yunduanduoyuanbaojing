from __future__ import annotations

from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, joinedload

from .config import settings
from .database import Base, engine, get_db
from .models import Alarm, AlarmRule, OperationLog, Source
from .schemas import (
    AlarmCreate,
    AlarmPage,
    AlarmRead,
    AlarmRuleCreate,
    AlarmRuleRead,
    AlarmRuleUpdate,
    AlarmStatusUpdate,
    DailyCount,
    LogPage,
    OperationLogRead,
    OverviewResponse,
    SeverityCount,
    SourceCount,
    SourceCreate,
    SourceRead,
    SourceUpdate,
    StatisticsResponse,
    StatusCount,
)
from .seed import seed_database


def _record_log(
    db: Session,
    *,
    action_type: str,
    entity_type: str,
    entity_name: str,
    detail: str,
    operator_name: str = "系统",
    alarm_id: int | None = None,
    source_id: int | None = None,
) -> None:
    db.add(
        OperationLog(
            action_type=action_type,
            entity_type=entity_type,
            entity_name=entity_name,
            detail=detail,
            operator_name=operator_name,
            alarm_id=alarm_id,
            source_id=source_id,
        )
    )


def _alarm_to_schema(alarm: Alarm) -> AlarmRead:
    return AlarmRead(
        id=alarm.id,
        source_id=alarm.source_id,
        source_name=alarm.source.name if alarm.source else "",
        source_type=alarm.source.source_type if alarm.source else "",
        alarm_title=alarm.alarm_title,
        severity=alarm.severity,  # type: ignore[arg-type]
        status=alarm.status,  # type: ignore[arg-type]
        device_name=alarm.device_name,
        device_code=alarm.device_code,
        location=alarm.location,
        description=alarm.description,
        handler_name=alarm.handler_name,
        occurred_at=alarm.occurred_at,
        received_at=alarm.received_at,
        handled_at=alarm.handled_at,
        acknowledged=alarm.acknowledged,
        created_at=alarm.created_at,
        updated_at=alarm.updated_at,
    )


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = next(get_db())
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(title=settings.app_name, version="1.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "message": "服务运行正常"}


@app.get("/api/sources", response_model=list[SourceRead])
def list_sources(db: Session = Depends(get_db)) -> list[Source]:
    return db.scalars(select(Source).order_by(Source.id.asc())).all()


@app.get("/api/sources/{source_id}", response_model=SourceRead)
def get_source(source_id: int, db: Session = Depends(get_db)) -> SourceRead:
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(status_code=404, detail="未找到该来源")
    return source


@app.post("/api/sources", response_model=SourceRead, status_code=201)
def create_source(payload: SourceCreate, db: Session = Depends(get_db)) -> SourceRead:
    existed = db.scalar(select(Source).where(Source.name == payload.name.strip()))
    if existed is not None:
        raise HTTPException(status_code=400, detail="来源名称已存在")
    source = Source(
        name=payload.name.strip(),
        source_type=payload.source_type.strip(),
        endpoint=payload.endpoint.strip(),
        description=payload.description.strip(),
        enabled=payload.enabled,
    )
    db.add(source)
    _record_log(
        db,
        action_type="新增",
        entity_type="来源",
        entity_name=source.name,
        detail=f"新增来源 {source.name}，类型为 {source.source_type}。",
        source_id=None,
    )
    db.commit()
    db.refresh(source)
    return source


@app.put("/api/sources/{source_id}", response_model=SourceRead)
def update_source(
    source_id: int,
    payload: SourceUpdate,
    db: Session = Depends(get_db),
) -> SourceRead:
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(status_code=404, detail="未找到该来源")
    duplicate = db.scalar(select(Source).where(Source.name == payload.name.strip(), Source.id != source_id))
    if duplicate is not None:
        raise HTTPException(status_code=400, detail="来源名称已存在")
    source.name = payload.name.strip()
    source.source_type = payload.source_type.strip()
    source.endpoint = payload.endpoint.strip()
    source.description = payload.description.strip()
    source.enabled = payload.enabled
    _record_log(
        db,
        action_type="更新",
        entity_type="来源",
        entity_name=source.name,
        detail=f"更新来源 {source.name} 的接入信息。",
        source_id=source.id,
    )
    db.commit()
    db.refresh(source)
    return source


@app.delete("/api/sources/{source_id}", status_code=204, response_class=Response)
def delete_source(source_id: int, db: Session = Depends(get_db)) -> Response:
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(status_code=404, detail="未找到该来源")
    _record_log(
        db,
        action_type="删除",
        entity_type="来源",
        entity_name=source.name,
        detail=f"删除来源 {source.name}，同时清理其关联报警。",
        source_id=source.id,
    )
    db.delete(source)
    db.commit()
    return Response(status_code=204)


@app.get("/api/alarms", response_model=AlarmPage)
def list_alarms(
    keyword: str | None = Query(default=None, description="关键字"),
    source_id: int | None = Query(default=None, ge=1),
    status: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
) -> AlarmPage:
    filters = []
    if keyword:
        like = f"%{keyword.strip()}%"
        filters.append(
            or_(
                Alarm.alarm_title.ilike(like),
                Alarm.device_name.ilike(like),
                Alarm.device_code.ilike(like),
                Alarm.location.ilike(like),
                Alarm.description.ilike(like),
            )
        )
    if source_id:
        filters.append(Alarm.source_id == source_id)
    if status:
        filters.append(Alarm.status == status)
    if severity:
        filters.append(Alarm.severity == severity)

    base_stmt = select(Alarm).options(joinedload(Alarm.source))
    if filters:
        base_stmt = base_stmt.where(and_(*filters))
    count_stmt = select(func.count()).select_from(Alarm)
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = db.scalar(count_stmt) or 0
    rows = (
        db.scalars(
            base_stmt.order_by(Alarm.occurred_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return AlarmPage(
        items=[_alarm_to_schema(item) for item in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@app.get("/api/alarms/{alarm_id}", response_model=AlarmRead)
def get_alarm(alarm_id: int, db: Session = Depends(get_db)) -> AlarmRead:
    alarm = db.scalar(
        select(Alarm).options(joinedload(Alarm.source)).where(Alarm.id == alarm_id)
    )
    if alarm is None:
        raise HTTPException(status_code=404, detail="未找到该报警记录")
    return _alarm_to_schema(alarm)


@app.post("/api/alarms", response_model=AlarmRead, status_code=201)
def create_alarm(payload: AlarmCreate, db: Session = Depends(get_db)) -> AlarmRead:
    source = db.get(Source, payload.source_id)
    if source is None:
        raise HTTPException(status_code=400, detail="选择的来源不存在")
    alarm = Alarm(
        source_id=payload.source_id,
        alarm_title=payload.alarm_title.strip(),
        severity=payload.severity,
        status=payload.status,
        device_name=payload.device_name.strip(),
        device_code=payload.device_code.strip(),
        location=payload.location.strip(),
        description=payload.description.strip(),
        handler_name=payload.handler_name.strip(),
        occurred_at=payload.occurred_at,
        received_at=datetime.now(timezone.utc),
        handled_at=datetime.now(timezone.utc) if payload.status in {"已处理", "已忽略"} else None,
        acknowledged=payload.acknowledged,
    )
    db.add(alarm)
    _record_log(
        db,
        action_type="新增",
        entity_type="报警",
        entity_name=alarm.alarm_title,
        detail=f"新建报警 {alarm.alarm_title}，来源为 {source.name}。",
        alarm_id=None,
        source_id=source.id,
    )
    db.commit()
    created = db.scalar(
        select(Alarm).options(joinedload(Alarm.source)).where(Alarm.id == alarm.id)
    )
    if created is None:
        raise HTTPException(status_code=500, detail="创建报警后读取失败")
    return _alarm_to_schema(created)


@app.patch("/api/alarms/{alarm_id}/status", response_model=AlarmRead)
def update_alarm_status(
    alarm_id: int,
    payload: AlarmStatusUpdate,
    db: Session = Depends(get_db),
) -> AlarmRead:
    alarm = db.scalar(
        select(Alarm).options(joinedload(Alarm.source)).where(Alarm.id == alarm_id)
    )
    if alarm is None:
        raise HTTPException(status_code=404, detail="未找到该报警记录")
    previous_status = alarm.status
    alarm.status = payload.status
    alarm.handler_name = payload.handler_name.strip()
    alarm.handled_at = datetime.now(timezone.utc) if payload.status in {"已处理", "已忽略"} else None
    alarm.acknowledged = payload.status != "未处理"
    _record_log(
        db,
        action_type="更新状态",
        entity_type="报警",
        entity_name=alarm.alarm_title,
        detail=f"报警状态由 {previous_status} 更新为 {payload.status}。",
        alarm_id=alarm.id,
        source_id=alarm.source_id,
    )
    db.commit()
    updated = db.scalar(
        select(Alarm).options(joinedload(Alarm.source)).where(Alarm.id == alarm.id)
    )
    if updated is None:
        raise HTTPException(status_code=500, detail="更新报警后读取失败")
    return _alarm_to_schema(updated)


@app.delete("/api/alarms/{alarm_id}", status_code=204, response_class=Response)
def delete_alarm(alarm_id: int, db: Session = Depends(get_db)) -> Response:
    alarm = db.scalar(select(Alarm).where(Alarm.id == alarm_id))
    if alarm is None:
        raise HTTPException(status_code=404, detail="未找到该报警记录")
    _record_log(
        db,
        action_type="删除",
        entity_type="报警",
        entity_name=alarm.alarm_title,
        detail=f"删除报警 {alarm.alarm_title}。",
        alarm_id=alarm.id,
        source_id=alarm.source_id,
    )
    db.delete(alarm)
    db.commit()
    return Response(status_code=204)


@app.get("/api/rules", response_model=list[AlarmRuleRead])
def list_rules(db: Session = Depends(get_db)) -> list[AlarmRule]:
    return db.scalars(select(AlarmRule).order_by(AlarmRule.id.asc())).all()


@app.post("/api/rules", response_model=AlarmRuleRead, status_code=201)
def create_rule(payload: AlarmRuleCreate, db: Session = Depends(get_db)) -> AlarmRuleRead:
    existed = db.scalar(select(AlarmRule).where(AlarmRule.name == payload.name.strip()))
    if existed is not None:
        raise HTTPException(status_code=400, detail="规则名称已存在")
    rule = AlarmRule(
        name=payload.name.strip(),
        source_type=payload.source_type.strip(),
        severity=payload.severity,
        threshold_count=payload.threshold_count,
        window_minutes=payload.window_minutes,
        target_status=payload.target_status,
        enabled=payload.enabled,
        description=payload.description.strip(),
    )
    db.add(rule)
    _record_log(
        db,
        action_type="新增",
        entity_type="规则",
        entity_name=rule.name,
        detail=f"新增告警规则 {rule.name}。",
    )
    db.commit()
    db.refresh(rule)
    return rule


@app.put("/api/rules/{rule_id}", response_model=AlarmRuleRead)
def update_rule(
    rule_id: int,
    payload: AlarmRuleUpdate,
    db: Session = Depends(get_db),
) -> AlarmRuleRead:
    rule = db.get(AlarmRule, rule_id)
    if rule is None:
        raise HTTPException(status_code=404, detail="未找到该规则")
    duplicate = db.scalar(select(AlarmRule).where(AlarmRule.name == payload.name.strip(), AlarmRule.id != rule_id))
    if duplicate is not None:
        raise HTTPException(status_code=400, detail="规则名称已存在")
    rule.name = payload.name.strip()
    rule.source_type = payload.source_type.strip()
    rule.severity = payload.severity
    rule.threshold_count = payload.threshold_count
    rule.window_minutes = payload.window_minutes
    rule.target_status = payload.target_status
    rule.enabled = payload.enabled
    rule.description = payload.description.strip()
    _record_log(
        db,
        action_type="更新",
        entity_type="规则",
        entity_name=rule.name,
        detail=f"更新规则 {rule.name} 的阈值与状态。",
    )
    db.commit()
    db.refresh(rule)
    return rule


@app.delete("/api/rules/{rule_id}", status_code=204, response_class=Response)
def delete_rule(rule_id: int, db: Session = Depends(get_db)) -> Response:
    rule = db.get(AlarmRule, rule_id)
    if rule is None:
        raise HTTPException(status_code=404, detail="未找到该规则")
    _record_log(
        db,
        action_type="删除",
        entity_type="规则",
        entity_name=rule.name,
        detail=f"删除规则 {rule.name}。",
    )
    db.delete(rule)
    db.commit()
    return Response(status_code=204)


@app.get("/api/logs", response_model=LogPage)
def list_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
) -> LogPage:
    total = db.scalar(select(func.count()).select_from(OperationLog)) or 0
    rows = (
        db.scalars(
            select(OperationLog)
            .order_by(OperationLog.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .all()
    )
    return LogPage(
        items=[
            OperationLogRead(
                id=item.id,
                action_type=item.action_type,
                entity_type=item.entity_type,
                entity_name=item.entity_name,
                detail=item.detail,
                operator_name=item.operator_name,
                alarm_id=item.alarm_id,
                source_id=item.source_id,
                created_at=item.created_at,
            )
            for item in rows
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@app.get("/api/statistics", response_model=StatisticsResponse)
def statistics(db: Session = Depends(get_db)) -> StatisticsResponse:
    today = datetime.now(timezone.utc).date()
    start_date = today - timedelta(days=6)

    daily_rows = (
        db.execute(
            select(func.date(Alarm.occurred_at), func.count())
            .where(func.date(Alarm.occurred_at) >= start_date)
            .group_by(func.date(Alarm.occurred_at))
            .order_by(func.date(Alarm.occurred_at).asc())
        ).all()
    )
    daily_counts = [
        DailyCount(date=str(row[0]), count=int(row[1]))
        for row in daily_rows
    ]

    source_rows = db.execute(
        select(Source.id, Source.name, func.count(Alarm.id))
        .join(Alarm, Alarm.source_id == Source.id)
        .group_by(Source.id, Source.name)
        .order_by(func.count(Alarm.id).desc())
    ).all()
    source_counts = [
        SourceCount(source_id=row[0], source_name=row[1], count=int(row[2]))
        for row in source_rows
    ]

    status_rows = db.execute(
        select(Alarm.status, func.count()).group_by(Alarm.status).order_by(Alarm.status.asc())
    ).all()
    status_counts = [
        StatusCount(status=row[0], count=int(row[1]))
        for row in status_rows
    ]

    return StatisticsResponse(
        daily_counts=daily_counts,
        source_counts=source_counts,
        status_counts=status_counts,
    )


@app.get("/api/overview", response_model=OverviewResponse)
def overview(db: Session = Depends(get_db)) -> OverviewResponse:
    total = db.scalar(select(func.count()).select_from(Alarm)) or 0
    unprocessed = db.scalar(select(func.count()).select_from(Alarm).where(Alarm.status == "未处理")) or 0
    processing = db.scalar(select(func.count()).select_from(Alarm).where(Alarm.status == "处理中")) or 0
    handled = db.scalar(select(func.count()).select_from(Alarm).where(Alarm.status == "已处理")) or 0
    ignored = db.scalar(select(func.count()).select_from(Alarm).where(Alarm.status == "已忽略")) or 0

    severity_rows = db.execute(
        select(Alarm.severity, func.count()).group_by(Alarm.severity).order_by(Alarm.severity.asc())
    ).all()
    severity_counts = [SeverityCount(severity=row[0], count=int(row[1])) for row in severity_rows]

    source_rows = db.execute(
        select(Source.id, Source.name, func.count(Alarm.id))
        .join(Alarm, Alarm.source_id == Source.id)
        .group_by(Source.id, Source.name)
        .order_by(func.count(Alarm.id).desc())
    ).all()
    source_counts = [
        SourceCount(source_id=row[0], source_name=row[1], count=int(row[2])) for row in source_rows
    ]

    recent = (
        db.scalars(
            select(Alarm)
            .options(joinedload(Alarm.source))
            .order_by(Alarm.received_at.desc())
            .limit(5)
        )
        .unique()
        .all()
    )

    return OverviewResponse(
        total=total,
        unprocessed=unprocessed,
        processing=processing,
        handled=handled,
        ignored=ignored,
        severity_counts=severity_counts,
        source_counts=source_counts,
        recent_alarms=[_alarm_to_schema(item) for item in recent],
    )

