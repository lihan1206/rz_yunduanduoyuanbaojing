import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import {
  Avatar,
  Badge,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Drawer,
  Dropdown,
  Empty,
  Form,
  Input,
  InputNumber,
  Layout,
  Menu,
  Modal,
  Pagination,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Statistic,
  Switch,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import type { MenuProps, TableColumnsType } from "antd";
import {
  AppstoreOutlined,
  BarChartOutlined,
  ClusterOutlined,
  ControlOutlined,
  DownOutlined,
  FileTextOutlined,
  LogoutOutlined,
  NotificationOutlined,
  PlusOutlined,
  RadarChartOutlined,
  ReloadOutlined,
  SettingOutlined,
} from "@ant-design/icons";
import { apiRequest } from "./api";
import type {
  Alarm,
  AlarmPage,
  AlarmRule,
  AlarmSeverity,
  AlarmStatus,
  DailyCount,
  LogPage,
  OperationLog,
  Overview,
  Source,
  Statistics,
} from "./types";

const { Header, Sider, Content } = Layout;
const { Title, Text, Paragraph } = Typography;

const SESSION_KEY = "alarm_hub_session";
const DEFAULT_ACCOUNT = {
  username: "admin",
  password: "123456",
};

const severityMap: Record<AlarmSeverity, string> = {
  一般: "blue",
  重要: "gold",
  严重: "red",
};

const statusMap: Record<AlarmStatus, string> = {
  未处理: "default",
  处理中: "processing",
  已处理: "success",
  已忽略: "warning",
};

const statusItems: AlarmStatus[] = ["未处理", "处理中", "已处理", "已忽略"];
const sectionItems = [
  { key: "dashboard", icon: <RadarChartOutlined />, label: "总览" },
  { key: "alarms", icon: <NotificationOutlined />, label: "报警列表" },
  { key: "sources", icon: <ClusterOutlined />, label: "来源管理" },
  { key: "rules", icon: <ControlOutlined />, label: "规则管理" },
  { key: "logs", icon: <FileTextOutlined />, label: "处置记录" },
  { key: "statistics", icon: <BarChartOutlined />, label: "统计分析" },
];

type SectionKey = "dashboard" | "alarms" | "sources" | "rules" | "logs" | "statistics";

type FilterState = {
  keyword: string;
  sourceId?: number;
  status?: AlarmStatus;
  severity?: AlarmSeverity;
};

type AlarmFormValues = {
  source_id: number;
  alarm_title: string;
  severity: AlarmSeverity;
  status: AlarmStatus;
  device_name: string;
  device_code: string;
  location: string;
  description: string;
  handler_name: string;
  occurred_at: dayjs.Dayjs;
};

type LoginValues = {
  username: string;
  password: string;
};

type SourceFormValues = {
  name: string;
  source_type: string;
  endpoint: string;
  description: string;
  enabled: boolean;
};

type RuleFormValues = {
  name: string;
  source_type: string;
  severity: AlarmSeverity;
  threshold_count: number;
  window_minutes: number;
  target_status: AlarmStatus;
  enabled: boolean;
  description: string;
};

function readSession(): boolean {
  return window.localStorage.getItem(SESSION_KEY) === "1";
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "-";
  }
  return dayjs(value).format("YYYY-MM-DD HH:mm:ss");
}

function App() {
  const [loginForm] = Form.useForm<LoginValues>();
  const [alarmForm] = Form.useForm<AlarmFormValues>();
  const [filterForm] = Form.useForm<FilterState>();
  const [sourceForm] = Form.useForm<SourceFormValues>();
  const [ruleForm] = Form.useForm<RuleFormValues>();

  const [loggedIn, setLoggedIn] = useState(() => readSession());
  const [activeSection, setActiveSection] = useState<SectionKey>("dashboard");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [alarms, setAlarms] = useState<AlarmPage | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [rules, setRules] = useState<AlarmRule[]>([]);
  const [logs, setLogs] = useState<LogPage | null>(null);
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [filters, setFilters] = useState<FilterState>({ keyword: "" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [savingAlarm, setSavingAlarm] = useState(false);
  const [savingSource, setSavingSource] = useState(false);
  const [savingRule, setSavingRule] = useState(false);
  const [createAlarmOpen, setCreateAlarmOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailAlarm, setDetailAlarm] = useState<Alarm | null>(null);
  const [sourceModalOpen, setSourceModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<Source | null>(null);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AlarmRule | null>(null);

  const loadData = async (silent = false) => {
    if (silent) {
      setTableLoading(true);
    } else {
      setLoading(true);
    }
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("page_size", String(pageSize));
      if (filters.keyword.trim()) {
        params.set("keyword", filters.keyword.trim());
      }
      if (filters.sourceId) {
        params.set("source_id", String(filters.sourceId));
      }
      if (filters.status) {
        params.set("status", filters.status);
      }
      if (filters.severity) {
        params.set("severity", filters.severity);
      }

      const [overviewData, alarmPage, sourceData, ruleData, logData, statisticsData] = await Promise.all([
        apiRequest<Overview>("/overview"),
        apiRequest<AlarmPage>(`/alarms?${params.toString()}`),
        apiRequest<Source[]>("/sources"),
        apiRequest<AlarmRule[]>("/rules"),
        apiRequest<LogPage>("/logs?page=1&page_size=8"),
        apiRequest<Statistics>("/statistics"),
      ]);

      setOverview(overviewData);
      setAlarms(alarmPage);
      setSources(sourceData);
      setRules(ruleData);
      setLogs(logData);
      setStatistics(statisticsData);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "加载失败");
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  };

  useEffect(() => {
    if (loggedIn) {
      void loadData(false);
    }
  }, [loggedIn, page, pageSize, filters]);

  const sourceOptions = useMemo(
    () => sources.map((item) => ({ label: item.name, value: item.id })),
    [sources],
  );

  const handleLogin = async () => {
    const values = await loginForm.validateFields();
    if (
      values.username.trim() === DEFAULT_ACCOUNT.username &&
      values.password === DEFAULT_ACCOUNT.password
    ) {
      window.localStorage.setItem(SESSION_KEY, "1");
      setLoggedIn(true);
      message.success("登录成功");
      return;
    }
    message.error("用户名或密码错误");
  };

  const handleLogout = () => {
    window.localStorage.removeItem(SESSION_KEY);
    setLoggedIn(false);
    setActiveSection("dashboard");
    message.success("已退出登录");
  };

  const openAlarmModal = () => {
    alarmForm.resetFields();
    if (sources[0]) {
      alarmForm.setFieldsValue({
        source_id: sources[0].id,
        severity: "重要",
        status: "未处理",
        occurred_at: dayjs(),
      });
    }
    setCreateAlarmOpen(true);
  };

  const submitAlarm = async () => {
    try {
      const values = await alarmForm.validateFields();
      setSavingAlarm(true);
      await apiRequest<Alarm>("/alarms", {
        method: "POST",
        body: JSON.stringify({
          source_id: values.source_id,
          alarm_title: values.alarm_title,
          severity: values.severity,
          status: values.status,
          device_name: values.device_name,
          device_code: values.device_code,
          location: values.location,
          description: values.description,
          handler_name: values.handler_name,
          occurred_at: values.occurred_at.toISOString(),
          acknowledged: values.status !== "未处理",
        }),
      });
      message.success("报警已新增");
      setCreateAlarmOpen(false);
      await loadData(true);
    } catch (error) {
      if (typeof error === "object" && error !== null && "errorFields" in error) {
        return;
      }
      message.error(error instanceof Error ? error.message : "创建失败");
    } finally {
      setSavingAlarm(false);
    }
  };

  const openDetail = async (alarm: Alarm) => {
    try {
      const detail = await apiRequest<Alarm>(`/alarms/${alarm.id}`);
      setDetailAlarm(detail);
      setDetailOpen(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "读取详情失败");
    }
  };

  const updateStatus = async (alarm: Alarm, status: AlarmStatus) => {
    try {
      await apiRequest<Alarm>(`/alarms/${alarm.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          handler_name: alarm.handler_name,
        }),
      });
      message.success("状态已更新");
      await loadData(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "更新失败");
    }
  };

  const deleteAlarm = (alarm: Alarm) => {
    Modal.confirm({
      title: "确认删除这条报警吗？",
      content: (
        <div>
          <Paragraph style={{ marginBottom: 8 }}>
            删除后将无法恢复，这里先展示一条删除预览，避免误操作。
          </Paragraph>
          <Card size="small" className="delete-preview">
            <Text strong>{alarm.alarm_title}</Text>
            <div className="delete-preview-meta">
              <span>{alarm.source_name}</span>
              <span>{formatDate(alarm.occurred_at)}</span>
            </div>
          </Card>
        </div>
      ),
      okText: "确认删除",
      cancelText: "取消",
      okType: "danger",
      centered: true,
      onOk: async () => {
        await apiRequest(`/alarms/${alarm.id}`, { method: "DELETE" });
        message.success("报警已删除");
        await loadData(true);
      },
    });
  };

  const editSource = (source: Source) => {
    setEditingSource(source);
    sourceForm.setFieldsValue({
      name: source.name,
      source_type: source.source_type,
      endpoint: source.endpoint,
      description: source.description,
      enabled: source.enabled,
    });
    setSourceModalOpen(true);
  };

  const addSource = () => {
    setEditingSource(null);
    sourceForm.resetFields();
    sourceForm.setFieldsValue({ enabled: true });
    setSourceModalOpen(true);
  };

  const submitSource = async () => {
    try {
      const values = await sourceForm.validateFields();
      setSavingSource(true);
      const payload = {
        name: values.name,
        source_type: values.source_type,
        endpoint: values.endpoint,
        description: values.description,
        enabled: values.enabled,
      };
      if (editingSource) {
        await apiRequest<Source>(`/sources/${editingSource.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        message.success("来源已更新");
      } else {
        await apiRequest<Source>("/sources", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        message.success("来源已新增");
      }
      setSourceModalOpen(false);
      setEditingSource(null);
      await loadData(true);
    } catch (error) {
      if (typeof error === "object" && error !== null && "errorFields" in error) {
        return;
      }
      message.error(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSavingSource(false);
    }
  };

  const deleteSource = (source: Source) => {
    Modal.confirm({
      title: "确认删除该来源吗？",
      content: (
        <Paragraph style={{ marginBottom: 0 }}>
          删除后该来源以及关联的报警记录将一起移除，请谨慎操作。
        </Paragraph>
      ),
      okText: "确认删除",
      cancelText: "取消",
      okType: "danger",
      centered: true,
      onOk: async () => {
        await apiRequest(`/sources/${source.id}`, { method: "DELETE" });
        message.success("来源已删除");
        await loadData(true);
      },
    });
  };

  const toggleSource = async (source: Source) => {
    try {
      await apiRequest<Source>(`/sources/${source.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: source.name,
          source_type: source.source_type,
          endpoint: source.endpoint,
          description: source.description,
          enabled: !source.enabled,
        }),
      });
      message.success(source.enabled ? "来源已停用" : "来源已启用");
      await loadData(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "状态切换失败");
    }
  };

  const editRule = (rule: AlarmRule) => {
    setEditingRule(rule);
    ruleForm.setFieldsValue({
      name: rule.name,
      source_type: rule.source_type,
      severity: rule.severity,
      threshold_count: rule.threshold_count,
      window_minutes: rule.window_minutes,
      target_status: rule.target_status,
      enabled: rule.enabled,
      description: rule.description,
    });
    setRuleModalOpen(true);
  };

  const addRule = () => {
    setEditingRule(null);
    ruleForm.resetFields();
    ruleForm.setFieldsValue({
      severity: "重要",
      threshold_count: 1,
      window_minutes: 60,
      target_status: "未处理",
      enabled: true,
    });
    setRuleModalOpen(true);
  };

  const submitRule = async () => {
    try {
      const values = await ruleForm.validateFields();
      setSavingRule(true);
      const payload = {
        name: values.name,
        source_type: values.source_type,
        severity: values.severity,
        threshold_count: values.threshold_count,
        window_minutes: values.window_minutes,
        target_status: values.target_status,
        enabled: values.enabled,
        description: values.description,
      };
      if (editingRule) {
        await apiRequest<AlarmRule>(`/rules/${editingRule.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        message.success("规则已更新");
      } else {
        await apiRequest<AlarmRule>("/rules", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        message.success("规则已新增");
      }
      setRuleModalOpen(false);
      setEditingRule(null);
      await loadData(true);
    } catch (error) {
      if (typeof error === "object" && error !== null && "errorFields" in error) {
        return;
      }
      message.error(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSavingRule(false);
    }
  };

  const deleteRule = (rule: AlarmRule) => {
    Modal.confirm({
      title: "确认删除该规则吗？",
      content: (
        <Paragraph style={{ marginBottom: 0 }}>
          删除后该规则将不再参与后台维护，请确认是否继续。
        </Paragraph>
      ),
      okText: "确认删除",
      cancelText: "取消",
      okType: "danger",
      centered: true,
      onOk: async () => {
        await apiRequest(`/rules/${rule.id}`, { method: "DELETE" });
        message.success("规则已删除");
        await loadData(true);
      },
    });
  };

  const toggleRule = async (rule: AlarmRule) => {
    try {
      await apiRequest<AlarmRule>(`/rules/${rule.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: rule.name,
          source_type: rule.source_type,
          severity: rule.severity,
          threshold_count: rule.threshold_count,
          window_minutes: rule.window_minutes,
          target_status: rule.target_status,
          enabled: !rule.enabled,
          description: rule.description,
        }),
      });
      message.success(rule.enabled ? "规则已停用" : "规则已启用");
      await loadData(true);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "状态切换失败");
    }
  };

  const columns: TableColumnsType<Alarm> = [
    {
      title: "报警信息",
      dataIndex: "alarm_title",
      render: (_, record) => (
        <div className="alarm-title-cell">
          <Text strong>{record.alarm_title}</Text>
          <Text type="secondary">
            {record.device_name || "-"} · {record.device_code || "-"}
          </Text>
        </div>
      ),
    },
    {
      title: "来源",
      dataIndex: "source_name",
      width: 160,
      render: (value: string, record) => (
        <div>
          <div>{value}</div>
          <Text type="secondary" className="muted">
            {record.source_type}
          </Text>
        </div>
      ),
    },
    {
      title: "级别",
      dataIndex: "severity",
      width: 100,
      render: (value: AlarmSeverity) => <Tag color={severityMap[value]}>{value}</Tag>,
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      render: (value: AlarmStatus) => <Badge status={statusMap[value] as any} text={value} />,
    },
    {
      title: "时间",
      dataIndex: "occurred_at",
      width: 180,
      render: (value: string) => formatDate(value),
    },
    {
      title: "处理人",
      dataIndex: "handler_name",
      width: 110,
      render: (value: string) => value || "-",
    },
    {
      title: "操作",
      key: "actions",
      width: 220,
      render: (_, record) => (
        <Space size={8} wrap>
          <Button type="link" onClick={() => void openDetail(record)}>
            查看
          </Button>
          <Dropdown
            menu={{
              items: statusItems.map((item) => ({ key: item, label: item })),
              onClick: ({ key }) => void updateStatus(record, key as AlarmStatus),
            }}
            trigger={["click"]}
          >
            <Button type="link">
              状态 <DownOutlined />
            </Button>
          </Dropdown>
          <Button type="link" danger onClick={() => deleteAlarm(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const sourceColumns: TableColumnsType<Source> = [
    {
      title: "来源名称",
      dataIndex: "name",
      render: (value: string, record) => (
        <Space direction="vertical" size={2}>
          <Text strong>{value}</Text>
          <Text type="secondary">{record.source_type}</Text>
        </Space>
      ),
    },
    {
      title: "接入地址",
      dataIndex: "endpoint",
      render: (value: string) => <Text className="muted">{value || "-"}</Text>,
    },
    {
      title: "状态",
      dataIndex: "enabled",
      width: 120,
      render: (value: boolean) => <Tag color={value ? "green" : "red"}>{value ? "启用" : "停用"}</Tag>,
    },
    {
      title: "说明",
      dataIndex: "description",
      render: (value: string) => <Text className="muted">{value || "-"}</Text>,
    },
    {
      title: "操作",
      key: "actions",
      width: 260,
      render: (_, record) => (
        <Space size={8} wrap>
          <Button type="link" onClick={() => editSource(record)}>
            编辑
          </Button>
          <Button type="link" onClick={() => void toggleSource(record)}>
            {record.enabled ? "停用" : "启用"}
          </Button>
          <Button type="link" danger onClick={() => deleteSource(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const ruleColumns: TableColumnsType<AlarmRule> = [
    {
      title: "规则名称",
      dataIndex: "name",
      render: (value: string, record) => (
        <Space direction="vertical" size={2}>
          <Text strong>{value}</Text>
          <Text type="secondary">{record.source_type || "全部来源"}</Text>
        </Space>
      ),
    },
    {
      title: "严重级别",
      dataIndex: "severity",
      width: 100,
      render: (value: AlarmSeverity) => <Tag color={severityMap[value]}>{value}</Tag>,
    },
    {
      title: "阈值",
      dataIndex: "threshold_count",
      width: 100,
      render: (value: number) => `${value} 次`,
    },
    {
      title: "窗口",
      dataIndex: "window_minutes",
      width: 120,
      render: (value: number) => `${value} 分钟`,
    },
    {
      title: "目标状态",
      dataIndex: "target_status",
      width: 110,
      render: (value: AlarmStatus) => <Tag color={statusMap[value]}>{value}</Tag>,
    },
    {
      title: "启用状态",
      dataIndex: "enabled",
      width: 100,
      render: (value: boolean) => <Tag color={value ? "green" : "red"}>{value ? "启用" : "停用"}</Tag>,
    },
    {
      title: "操作",
      key: "actions",
      width: 260,
      render: (_, record) => (
        <Space size={8} wrap>
          <Button type="link" onClick={() => editRule(record)}>
            编辑
          </Button>
          <Button type="link" onClick={() => void toggleRule(record)}>
            {record.enabled ? "停用" : "启用"}
          </Button>
          <Button type="link" danger onClick={() => deleteRule(record)}>
            删除
          </Button>
        </Space>
      ),
    },
  ];

  const logColumns: TableColumnsType<OperationLog> = [
    { title: "时间", dataIndex: "created_at", width: 180, render: (value: string) => formatDate(value) },
    { title: "动作", dataIndex: "action_type", width: 110, render: (value: string) => <Tag color="cyan">{value}</Tag> },
    { title: "对象类型", dataIndex: "entity_type", width: 110 },
    { title: "对象名称", dataIndex: "entity_name", width: 180 },
    { title: "详情", dataIndex: "detail" },
    { title: "操作人", dataIndex: "operator_name", width: 110 },
  ];

  const dailyMax = Math.max(...(statistics?.daily_counts.map((item) => item.count) ?? [1]), 1);
  const sourceMax = Math.max(...(statistics?.source_counts.map((item) => item.count) ?? [1]), 1);

  if (!loggedIn) {
    return (
      <div className="login-page">
        <div className="login-shell">
          <div className="login-hero">
            <Tag color="cyan" className="login-badge">
              云端统一接入
            </Tag>
            <Title level={2} className="login-title">
              云端多源报警数据智能汇聚系统
            </Title>
            <Paragraph className="login-desc">
              统一汇聚消防、视频、环境和能耗平台的报警数据，登录后即可进入多版块后台。
            </Paragraph>
            <Space direction="vertical" size={12}>
              <div className="login-point">
                <AppstoreOutlined />
                <span>左侧导航，版块切换更清晰</span>
              </div>
              <div className="login-point">
                <NotificationOutlined />
                <span>真实数据库读取，不使用 Mock</span>
              </div>
              <div className="login-point">
                <RadarChartOutlined />
                <span>报警、来源、规则、日志与统计都已补齐</span>
              </div>
            </Space>
          </div>

          <Card className="login-card" bordered={false}>
            <Title level={3} style={{ marginTop: 0 }}>
              系统登录
            </Title>
             <Form layout="vertical" form={loginForm} onFinish={() => void handleLogin()}>
              <Form.Item
                label="用户名"
                name="username"
                initialValue="admin"
                rules={[{ required: true, message: "请输入用户名" }]}
              >
                <Input placeholder="请输入用户名" autoComplete="username" />
              </Form.Item>
              <Form.Item
                label="密码"
                name="password"
                initialValue="123456"
                rules={[{ required: true, message: "请输入密码" }]}
              >
                <Input.Password placeholder="请输入密码" autoComplete="current-password" />
              </Form.Item>
              <Button type="primary" htmlType="submit" block size="large">
                登录进入系统
              </Button>
            </Form>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <Layout className="app-layout">
      <Sider width={260} className="app-sider">
        <div className="sider-brand">
          <Avatar size={48} className="brand-avatar">
            云
          </Avatar>
          <div>
            <div className="brand-title">云端多源报警数据智能汇聚系统</div>
            <div className="brand-subtitle">多源数据统一管理</div>
          </div>
        </div>

        <div className="sider-user-card">
          <Text type="secondary">当前用户</Text>
          <div className="sider-user-name">管理员</div>
          <Tag color="green">已登录</Tag>
        </div>

        <Menu
          mode="inline"
          selectedKeys={[activeSection]}
          items={sectionItems as MenuProps["items"]}
          onClick={({ key }) => setActiveSection(key as SectionKey)}
          className="sider-menu"
        />

        <div className="sider-footer">
          <Button icon={<LogoutOutlined />} block onClick={handleLogout}>
            退出登录
          </Button>
        </div>
      </Sider>

      <Layout className="main-layout">
        <Header className="page-header">
          <div>
            <Title level={3} style={{ margin: 0 }}>
              云端多源报警数据智能汇聚系统
            </Title>
            <Text type="secondary">页面按版块分区，每次只展示一个版块内容。</Text>
          </div>
          <Space>
            <Button icon={<ReloadOutlined />} onClick={() => void loadData(true)}>
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openAlarmModal}>
              新增报警
            </Button>
          </Space>
        </Header>

        <Content className="page-content">
          {activeSection === "dashboard" ? (
            <Card className="panel dashboard-panel" title="总览" bordered={false}>
              <Spin spinning={loading && !overview}>
                <div className="dashboard-one">
                  <div className="dashboard-top">
                    <div className="dashboard-copy">
                      <Tag color="cyan" className="hero-badge">
                        真实数据源联动
                      </Tag>
                      <Title level={2} className="hero-title">
                        报警总览
                      </Title>
                      <Paragraph className="hero-subtitle">
                        这里只展示总览版块内容，包含核心统计、严重级别分布、来源概览和最近的操作记录。
                      </Paragraph>
                    </div>
                    <div className="dashboard-metrics">
                      <Card bordered={false} className="hero-card">
                        <Statistic title="报警总数" value={overview?.total ?? 0} />
                      </Card>
                      <Card bordered={false} className="hero-card">
                        <Statistic title="未处理" value={overview?.unprocessed ?? 0} valueStyle={{ color: "#dc2626" }} />
                      </Card>
                      <Card bordered={false} className="hero-card">
                        <Statistic title="处理中" value={overview?.processing ?? 0} valueStyle={{ color: "#d97706" }} />
                      </Card>
                    </div>
                  </div>

                  <div className="dashboard-bottom">
                    <div className="dashboard-panel-mini">
                      <Title level={5}>严重级别分布</Title>
                      {(overview?.severity_counts.length ?? 0) === 0 ? (
                        <Empty description="暂无分布数据" />
                      ) : (
                        overview!.severity_counts.map((item) => (
                          <div className="progress-row" key={item.severity}>
                            <div className="progress-row-label">
                              <span>{item.severity}</span>
                              <Text type="secondary">{item.count} 条</Text>
                            </div>
                            <Progress
                              percent={Math.round((item.count / Math.max(overview?.severity_counts.reduce((sum, cur) => sum + cur.count, 0) || 1, 1)) * 100)}
                              strokeColor={severityMap[item.severity]}
                              showInfo={false}
                            />
                          </div>
                        ))
                      )}
                    </div>

                    <div className="dashboard-panel-mini">
                      <Title level={5}>最近报警</Title>
                      {overview?.recent_alarms.length ? (
                        <Space direction="vertical" style={{ width: "100%" }} size={10}>
                          {overview.recent_alarms.map((item) => (
                            <div key={item.id} className="recent-item">
                              <div className="recent-item-top">
                                <Text strong ellipsis>
                                  {item.alarm_title}
                                </Text>
                                <Tag color={statusMap[item.status]}>{item.status}</Tag>
                              </div>
                              <Text type="secondary" className="muted">
                                {item.source_name} · {formatDate(item.received_at)}
                              </Text>
                            </div>
                          ))}
                        </Space>
                      ) : (
                        <Empty description="暂无最新动态" />
                      )}
                    </div>
                  </div>

                  <div className="dashboard-source-row">
                    <Title level={5}>来源概览</Title>
                    <div className="source-summary-grid">
                      {overview?.source_counts.map((item) => (
                        <div key={item.source_id} className="source-summary-item">
                          <Text strong>{item.source_name}</Text>
                          <div>
                            <Text type="secondary">{item.count} 条报警</Text>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </Spin>
            </Card>
          ) : null}

          {activeSection === "alarms" ? (
            <Card className="panel panel-main" title="报警列表" bordered={false}>
              <Form
                layout="vertical"
                className="filter-form"
                form={filterForm}
                initialValues={filters}
                onFinish={(values: FilterState) => {
                  setPage(1);
                  setFilters({
                    keyword: values.keyword ?? "",
                    sourceId: values.sourceId,
                    status: values.status,
                    severity: values.severity,
                  });
                }}
              >
                <Row gutter={16}>
                  <Col xs={24} md={8}>
                    <Form.Item label="关键字" name="keyword">
                      <Input allowClear placeholder="输入标题、设备、位置或描述" />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={4}>
                    <Form.Item label="来源" name="sourceId">
                      <Select allowClear placeholder="全部来源" options={sourceOptions} />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={4}>
                    <Form.Item label="严重级别" name="severity">
                      <Select
                        allowClear
                        placeholder="全部级别"
                        options={[
                          { label: "一般", value: "一般" },
                          { label: "重要", value: "重要" },
                          { label: "严重", value: "严重" },
                        ]}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={4}>
                    <Form.Item label="状态" name="status">
                      <Select
                        allowClear
                        placeholder="全部状态"
                        options={statusItems.map((item) => ({ label: item, value: item }))}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} md={4}>
                    <Form.Item label="操作">
                      <Space wrap>
                        <Button type="primary" htmlType="submit">
                          筛选
                        </Button>
                        <Button
                          onClick={() => {
                            filterForm.resetFields();
                            setFilters({ keyword: "" });
                            setPage(1);
                          }}
                        >
                          重置
                        </Button>
                      </Space>
                    </Form.Item>
                  </Col>
                </Row>
              </Form>

              <Spin spinning={tableLoading}>
                <Table
                  columns={columns}
                  dataSource={alarms?.items ?? []}
                  rowKey="id"
                  pagination={false}
                  locale={{
                    emptyText: <Empty description="暂无报警数据，请先新增或等待种子数据加载。" />,
                  }}
                  scroll={{ x: 1100 }}
                />
              </Spin>

              <div className="table-footer">
                <Text type="secondary">
                  共 {alarms?.total ?? 0} 条记录，每页 {pageSize} 条
                </Text>
                <Pagination
                  current={page}
                  pageSize={pageSize}
                  total={alarms?.total ?? 0}
                  showSizeChanger
                  showQuickJumper
                  onChange={(nextPage, nextSize) => {
                    setPage(nextPage);
                    setPageSize(nextSize);
                  }}
                />
              </div>
            </Card>
          ) : null}

          {activeSection === "sources" ? (
            <Card
              className="panel panel-main"
              title="来源管理"
              bordered={false}
              extra={
                <Button type="primary" icon={<PlusOutlined />} onClick={addSource}>
                  新增来源
                </Button>
              }
            >
              <Table
                columns={sourceColumns}
                dataSource={sources}
                rowKey="id"
                pagination={false}
                locale={{ emptyText: <Empty description="暂无来源数据" /> }}
              />
              <div className="source-note">
                <Text type="secondary">
                  这里可以维护多源接入信息，支持新增、编辑、启停和删除，删除后会同步清理关联报警。
                </Text>
              </div>
            </Card>
          ) : null}

          {activeSection === "rules" ? (
            <Card
              className="panel panel-main"
              title="规则管理"
              bordered={false}
              extra={
                <Button type="primary" icon={<PlusOutlined />} onClick={addRule}>
                  新增规则
                </Button>
              }
            >
              <Table
                columns={ruleColumns}
                dataSource={rules}
                rowKey="id"
                pagination={false}
                locale={{ emptyText: <Empty description="暂无规则数据" /> }}
              />
              <div className="source-note">
                <Text type="secondary">
                  规则模块用于配置阈值、窗口时长和默认目标状态，方便后续扩展自动化处置能力。
                </Text>
              </div>
            </Card>
          ) : null}

          {activeSection === "logs" ? (
            <Card className="panel panel-main" title="处置记录" bordered={false}>
              <Table
                columns={logColumns}
                dataSource={logs?.items ?? []}
                rowKey="id"
                pagination={false}
                locale={{ emptyText: <Empty description="暂无处置记录" /> }}
                scroll={{ x: 1100 }}
              />
              <div className="table-footer">
                <Text type="secondary">
                  展示最近 {logs?.items.length ?? 0} 条记录，共 {logs?.total ?? 0} 条
                </Text>
              </div>
            </Card>
          ) : null}

          {activeSection === "statistics" ? (
            <Card className="panel panel-main" title="统计分析" bordered={false}>
              <Spin spinning={loading && !statistics}>
                <div className="statistics-grid">
                  <Card className="stat-card">
                    <Statistic title="报警总数" value={overview?.total ?? 0} />
                  </Card>
                  <Card className="stat-card">
                    <Statistic title="未处理" value={overview?.unprocessed ?? 0} valueStyle={{ color: "#dc2626" }} />
                  </Card>
                  <Card className="stat-card">
                    <Statistic title="已处理" value={overview?.handled ?? 0} valueStyle={{ color: "#16a34a" }} />
                  </Card>
                  <Card className="stat-card">
                    <Statistic title="规则数量" value={rules.length} />
                  </Card>
                </div>

                <div className="statistics-panels">
                  <div className="dashboard-panel-mini">
                    <Title level={5}>近 7 天报警趋势</Title>
                    {(statistics?.daily_counts.length ?? 0) === 0 ? (
                      <Empty description="暂无趋势数据" />
                    ) : (
                      <Space direction="vertical" style={{ width: "100%" }} size={10}>
                        {statistics!.daily_counts.map((item: DailyCount) => (
                          <div key={item.date} className="trend-row">
                            <div className="trend-row-head">
                              <Text>{item.date}</Text>
                              <Text type="secondary">{item.count} 条</Text>
                            </div>
                            <div className="trend-bar-wrap">
                              <div
                                className="trend-bar"
                                style={{ width: `${Math.max((item.count / dailyMax) * 100, 6)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </Space>
                    )}
                  </div>

                  <div className="dashboard-panel-mini">
                    <Title level={5}>状态分布</Title>
                    {(statistics?.status_counts.length ?? 0) === 0 ? (
                      <Empty description="暂无状态数据" />
                    ) : (
                      <Space direction="vertical" style={{ width: "100%" }} size={10}>
                        {statistics!.status_counts.map((item) => (
                          <div className="progress-row" key={item.status}>
                            <div className="progress-row-label">
                              <span>{item.status}</span>
                              <Text type="secondary">{item.count} 条</Text>
                            </div>
                            <Progress
                              percent={Math.round((item.count / Math.max(statistics?.status_counts.reduce((sum, cur) => sum + cur.count, 0) || 1, 1)) * 100)}
                              strokeColor={statusMap[item.status]}
                              showInfo={false}
                            />
                          </div>
                        ))}
                      </Space>
                    )}
                  </div>

                  <div className="dashboard-panel-mini">
                    <Title level={5}>来源热度</Title>
                    {(statistics?.source_counts.length ?? 0) === 0 ? (
                      <Empty description="暂无来源热度数据" />
                    ) : (
                      <Space direction="vertical" style={{ width: "100%" }} size={10}>
                        {statistics!.source_counts.map((item) => (
                          <div key={item.source_id} className="trend-row">
                            <div className="trend-row-head">
                              <Text>{item.source_name}</Text>
                              <Text type="secondary">{item.count} 条</Text>
                            </div>
                            <div className="trend-bar-wrap">
                              <div
                                className="trend-bar trend-bar-blue"
                                style={{ width: `${Math.max((item.count / sourceMax) * 100, 6)}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </Space>
                    )}
                  </div>
                </div>
              </Spin>
            </Card>
          ) : null}
        </Content>
      </Layout>

      <Modal
        title="新增报警"
        open={createAlarmOpen}
        onCancel={() => setCreateAlarmOpen(false)}
        onOk={() => void submitAlarm()}
        confirmLoading={savingAlarm}
        okText="提交"
        cancelText="取消"
        width={760}
        centered
        destroyOnClose
      >
        <Form layout="vertical" form={alarmForm} preserve={false}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="来源" name="source_id" rules={[{ required: true, message: "请选择报警来源" }]}>
                <Select options={sourceOptions} placeholder="请选择来源" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="发生时间" name="occurred_at" rules={[{ required: true, message: "请选择发生时间" }]}>
                <DatePicker showTime style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={16}>
              <Form.Item label="报警标题" name="alarm_title" rules={[{ required: true, message: "请输入报警标题" }]}>
                <Input placeholder="请输入报警标题" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="严重级别" name="severity" rules={[{ required: true, message: "请选择严重级别" }]}>
                <Select
                  options={[
                    { label: "一般", value: "一般" },
                    { label: "重要", value: "重要" },
                    { label: "严重", value: "严重" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="设备名称" name="device_name" rules={[{ required: true, message: "请输入设备名称" }]}>
                <Input placeholder="请输入设备名称" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="设备编号" name="device_code">
                <Input placeholder="请输入设备编号" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="位置" name="location">
                <Input placeholder="请输入报警位置" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="状态" name="status" rules={[{ required: true, message: "请选择状态" }]}>
                <Select options={statusItems.map((item) => ({ label: item, value: item }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="处理人" name="handler_name">
                <Input placeholder="请输入处理人" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="报警描述" name="description">
                <Input.TextArea rows={4} placeholder="请输入报警描述" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Drawer title="报警详情" open={detailOpen} width={720} onClose={() => setDetailOpen(false)} destroyOnClose>
        {detailAlarm ? (
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Card className="detail-head">
              <Space direction="vertical" size={4}>
                <Title level={4} style={{ margin: 0 }}>
                  {detailAlarm.alarm_title}
                </Title>
                <Space wrap>
                  <Tag color={severityMap[detailAlarm.severity]}>{detailAlarm.severity}</Tag>
                  <Tag color={statusMap[detailAlarm.status]}>{detailAlarm.status}</Tag>
                  <Tag>{detailAlarm.source_name}</Tag>
                </Space>
              </Space>
            </Card>

            <Descriptions bordered column={1} size="small">
              <Descriptions.Item label="来源类型">{detailAlarm.source_type}</Descriptions.Item>
              <Descriptions.Item label="设备名称">{detailAlarm.device_name || "-"}</Descriptions.Item>
              <Descriptions.Item label="设备编号">{detailAlarm.device_code || "-"}</Descriptions.Item>
              <Descriptions.Item label="位置">{detailAlarm.location || "-"}</Descriptions.Item>
              <Descriptions.Item label="发生时间">{formatDate(detailAlarm.occurred_at)}</Descriptions.Item>
              <Descriptions.Item label="接收时间">{formatDate(detailAlarm.received_at)}</Descriptions.Item>
              <Descriptions.Item label="处理时间">{formatDate(detailAlarm.handled_at)}</Descriptions.Item>
              <Descriptions.Item label="处理人">{detailAlarm.handler_name || "-"}</Descriptions.Item>
              <Descriptions.Item label="是否确认">{detailAlarm.acknowledged ? "是" : "否"}</Descriptions.Item>
              <Descriptions.Item label="报警描述">{detailAlarm.description || "-"}</Descriptions.Item>
            </Descriptions>
          </Space>
        ) : null}
      </Drawer>

      <Modal
        title={editingSource ? "编辑来源" : "新增来源"}
        open={sourceModalOpen}
        onCancel={() => setSourceModalOpen(false)}
        onOk={() => void submitSource()}
        confirmLoading={savingSource}
        okText="保存"
        cancelText="取消"
        width={720}
        centered
        destroyOnClose
      >
        <Form layout="vertical" form={sourceForm} preserve={false} initialValues={{ enabled: true }}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="来源名称" name="name" rules={[{ required: true, message: "请输入来源名称" }]}>
                <Input placeholder="请输入来源名称" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="来源类型" name="source_type" rules={[{ required: true, message: "请输入来源类型" }]}>
                <Input placeholder="请输入来源类型" />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item label="接入地址" name="endpoint">
                <Input placeholder="请输入接入地址" />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item label="说明" name="description">
                <Input.TextArea rows={4} placeholder="请输入来源说明" />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item label="状态" name="enabled" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="停用" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={editingRule ? "编辑规则" : "新增规则"}
        open={ruleModalOpen}
        onCancel={() => setRuleModalOpen(false)}
        onOk={() => void submitRule()}
        confirmLoading={savingRule}
        okText="保存"
        cancelText="取消"
        width={760}
        centered
        destroyOnClose
      >
        <Form layout="vertical" form={ruleForm} preserve={false} initialValues={{ enabled: true, threshold_count: 1, window_minutes: 60 }}>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <Form.Item label="规则名称" name="name" rules={[{ required: true, message: "请输入规则名称" }]}>
                <Input placeholder="请输入规则名称" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="来源类型" name="source_type">
                <Input placeholder="请输入来源类型，留空表示全部" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="严重级别" name="severity" rules={[{ required: true, message: "请选择严重级别" }]}>
                <Select
                  options={[
                    { label: "一般", value: "一般" },
                    { label: "重要", value: "重要" },
                    { label: "严重", value: "严重" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="阈值次数" name="threshold_count" rules={[{ required: true, message: "请输入阈值次数" }]}>
                <InputNumber min={1} max={999} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="窗口时长" name="window_minutes" rules={[{ required: true, message: "请输入窗口时长" }]}>
                <InputNumber min={1} max={1440} style={{ width: "100%" }} addonAfter="分钟" />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="目标状态" name="target_status" rules={[{ required: true, message: "请选择目标状态" }]}>
                <Select options={statusItems.map((item) => ({ label: item, value: item }))} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item label="启用状态" name="enabled" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="停用" />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item label="规则说明" name="description">
                <Input.TextArea rows={4} placeholder="请输入规则说明" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </Layout>
  );
}

export default App;

