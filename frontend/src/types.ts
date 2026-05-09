export type AlarmSeverity = "一般" | "重要" | "严重";
export type AlarmStatus = "未处理" | "处理中" | "已处理" | "已忽略";

export interface Source {
  id: number;
  name: string;
  source_type: string;
  endpoint: string;
  description: string;
  enabled: boolean;
}

export interface Alarm {
  id: number;
  source_id: number;
  source_name: string;
  source_type: string;
  alarm_title: string;
  severity: AlarmSeverity;
  status: AlarmStatus;
  device_name: string;
  device_code: string;
  location: string;
  description: string;
  handler_name: string;
  occurred_at: string;
  received_at: string;
  handled_at: string | null;
  acknowledged: boolean;
  created_at: string;
  updated_at: string;
}

export interface AlarmPage {
  items: Alarm[];
  total: number;
  page: number;
  page_size: number;
}

export interface SeverityCount {
  severity: AlarmSeverity;
  count: number;
}

export interface SourceCount {
  source_id: number;
  source_name: string;
  count: number;
}

export interface Overview {
  total: number;
  unprocessed: number;
  processing: number;
  handled: number;
  ignored: number;
  severity_counts: SeverityCount[];
  source_counts: SourceCount[];
  recent_alarms: Alarm[];
}

export interface AlarmRule {
  id: number;
  name: string;
  source_type: string;
  severity: AlarmSeverity;
  threshold_count: number;
  window_minutes: number;
  target_status: AlarmStatus;
  enabled: boolean;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface OperationLog {
  id: number;
  action_type: string;
  entity_type: string;
  entity_name: string;
  detail: string;
  operator_name: string;
  alarm_id: number | null;
  source_id: number | null;
  created_at: string;
}

export interface LogPage {
  items: OperationLog[];
  total: number;
  page: number;
  page_size: number;
}

export interface DailyCount {
  date: string;
  count: number;
}

export interface StatusCount {
  status: AlarmStatus;
  count: number;
}

export interface Statistics {
  daily_counts: DailyCount[];
  source_counts: SourceCount[];
  status_counts: StatusCount[];
}

