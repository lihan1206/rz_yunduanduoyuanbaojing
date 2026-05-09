from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Alarm, AlarmRule, OperationLog, Source


def seed_database(db: Session) -> None:
    source_count = db.scalar(select(Source).limit(1))
    if source_count is None:
        sources = [
            Source(
                name="南区消防主机",
                source_type="消防系统",
                endpoint="mqtt://fire-gateway/zone-a",
                description="负责消防主机与烟感告警接入。",
                enabled=True,
            ),
            Source(
                name="园区视频AI",
                source_type="视频分析",
                endpoint="https://video-ai.internal/alarms",
                description="视频结构化分析产生的人车异常告警。",
                enabled=True,
            ),
            Source(
                name="动力环境监测",
                source_type="环境监测",
                endpoint="http://power-env/api/alarms",
                description="机房温湿度、漏水与供电异常。",
                enabled=True,
            ),
            Source(
                name="能耗平台",
                source_type="业务系统",
                endpoint="https://energy-platform/api/events",
                description="能耗波动与设备运行异常数据。",
                enabled=True,
            ),
        ]
        db.add_all(sources)
        db.commit()

    if db.scalar(select(Alarm).limit(1)) is not None:
        if db.scalar(select(AlarmRule).limit(1)) is not None and db.scalar(select(OperationLog).limit(1)) is not None:
            return

    sources = db.scalars(select(Source)).all()
    source_map = {item.name: item.id for item in sources}
    now = datetime.now(timezone.utc)
    sample_items = [
        {
            "source_id": source_map["南区消防主机"],
            "alarm_title": "1号楼消防主机通信中断",
            "severity": "严重",
            "status": "未处理",
            "device_name": "消防主机-A1",
            "device_code": "FH-A1-001",
            "location": "南区1号楼一层配电间",
            "description": "消防主机与上位平台连续 5 分钟通信中断，请立即巡检。",
            "handler_name": "",
            "occurred_at": now - timedelta(minutes=12),
            "acknowledged": False,
        },
        {
            "source_id": source_map["园区视频AI"],
            "alarm_title": "西门出现人员聚集异常",
            "severity": "重要",
            "status": "处理中",
            "device_name": "摄像头-C3",
            "device_code": "CAM-C3-207",
            "location": "西门入口",
            "description": "检测到 6 人以上短时聚集并停留超过阈值，已通知值班员确认。",
            "handler_name": "张海",
            "occurred_at": now - timedelta(minutes=42),
            "acknowledged": True,
        },
        {
            "source_id": source_map["动力环境监测"],
            "alarm_title": "机房温度超限",
            "severity": "严重",
            "status": "已处理",
            "device_name": "温度传感器-T8",
            "device_code": "TEMP-T8-019",
            "location": "数据中心A区",
            "description": "温度在 10 分钟内上升至 31.8℃，空调联动已恢复正常。",
            "handler_name": "李敏",
            "occurred_at": now - timedelta(hours=2),
            "handled_at": now - timedelta(hours=1, minutes=20),
            "acknowledged": True,
        },
        {
            "source_id": source_map["能耗平台"],
            "alarm_title": "夜间能耗突增",
            "severity": "一般",
            "status": "未处理",
            "device_name": "配电柜-P2",
            "device_code": "PWR-P2-110",
            "location": "北区配电房",
            "description": "与历史均值相比能耗上浮 28%，请核实设备是否存在空转。",
            "handler_name": "",
            "occurred_at": now - timedelta(hours=5),
            "acknowledged": False,
        },
        {
            "source_id": source_map["南区消防主机"],
            "alarm_title": "烟感探测器离线",
            "severity": "重要",
            "status": "已忽略",
            "device_name": "烟感-S12",
            "device_code": "SMK-S12-098",
            "location": "2号楼三层走廊",
            "description": "经现场确认设备断电，已登记维护计划。",
            "handler_name": "王磊",
            "occurred_at": now - timedelta(hours=8),
            "handled_at": now - timedelta(hours=7, minutes=30),
            "acknowledged": True,
        },
        {
            "source_id": source_map["园区视频AI"],
            "alarm_title": "夜间翻越围栏风险",
            "severity": "严重",
            "status": "处理中",
            "device_name": "摄像头-N7",
            "device_code": "CAM-N7-301",
            "location": "东侧围栏",
            "description": "疑似翻越动作已被识别，安保人员已赶赴现场。",
            "handler_name": "赵宁",
            "occurred_at": now - timedelta(hours=10),
            "acknowledged": True,
        },
        {
            "source_id": source_map["动力环境监测"],
            "alarm_title": "机房漏水检测告警",
            "severity": "重要",
            "status": "未处理",
            "device_name": "漏水绳-L2",
            "device_code": "WTR-L2-007",
            "location": "数据中心B区",
            "description": "漏水检测回路触发，请检查空调冷凝水排放情况。",
            "handler_name": "",
            "occurred_at": now - timedelta(days=1, hours=1),
            "acknowledged": False,
        },
        {
            "source_id": source_map["能耗平台"],
            "alarm_title": "空压机启停频繁",
            "severity": "一般",
            "status": "已处理",
            "device_name": "空压机-01",
            "device_code": "AIR-01-044",
            "location": "动力中心",
            "description": "近 30 分钟内启停次数超阈值，已调整控制策略。",
            "handler_name": "陈静",
            "occurred_at": now - timedelta(days=1, hours=4),
            "handled_at": now - timedelta(days=1, hours=3, minutes=10),
            "acknowledged": True,
        },
        {
            "source_id": source_map["南区消防主机"],
            "alarm_title": "声光报警器测试通过",
            "severity": "一般",
            "status": "已忽略",
            "device_name": "声光报警器-B6",
            "device_code": "ALM-B6-021",
            "location": "南区地下车库",
            "description": "例行测试记录，现场确认运行正常，无需处置。",
            "handler_name": "周洋",
            "occurred_at": now - timedelta(days=2, hours=2),
            "handled_at": now - timedelta(days=2, hours=1, minutes=40),
            "acknowledged": True,
        },
    ]
    db.add_all([Alarm(**item) for item in sample_items])

    if db.scalar(select(AlarmRule).limit(1)) is None:
        db.add_all(
            [
                AlarmRule(
                    name="消防主机连续掉线告警",
                    source_type="消防系统",
                    severity="严重",
                    threshold_count=3,
                    window_minutes=10,
                    target_status="处理中",
                    enabled=True,
                    description="同一消防主机 10 分钟内连续 3 次掉线，自动升级处理。",
                ),
                AlarmRule(
                    name="视频聚集风险规则",
                    source_type="视频分析",
                    severity="重要",
                    threshold_count=2,
                    window_minutes=15,
                    target_status="未处理",
                    enabled=True,
                    description="视频分析发现 2 次及以上聚集风险后需要人工确认。",
                ),
                AlarmRule(
                    name="环境超限自动升级",
                    source_type="环境监测",
                    severity="严重",
                    threshold_count=1,
                    window_minutes=30,
                    target_status="处理中",
                    enabled=True,
                    description="环境温度、漏水等告警直接进入处置流程。",
                ),
            ]
        )

    if db.scalar(select(OperationLog).limit(1)) is None:
        db.add_all(
            [
                OperationLog(
                    action_type="初始化",
                    entity_type="系统",
                    entity_name="云端多源报警数据智能汇聚系统",
                    detail="完成系统初始化并写入种子数据。",
                    operator_name="系统",
                ),
                OperationLog(
                    action_type="新增",
                    entity_type="来源",
                    entity_name="南区消防主机",
                    detail="接入消防系统来源。",
                    operator_name="系统",
                    source_id=source_map["南区消防主机"],
                ),
                OperationLog(
                    action_type="新增",
                    entity_type="报警",
                    entity_name="机房温度超限",
                    detail="写入测试报警数据。",
                    operator_name="系统",
                    alarm_id=1,
                    source_id=source_map["动力环境监测"],
                ),
            ]
        )

    db.commit()
