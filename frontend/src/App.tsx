import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Checkbox,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Form,
  Input,
  Layout,
  Menu,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Timeline,
  Typography,
  message,
} from "antd";
import axios from "axios";
import {
  AlertOutlined,
  AreaChartOutlined,
  DashboardOutlined,
  MedicineBoxOutlined,
  TeamOutlined,
  UserOutlined,
} from "@ant-design/icons";
import {
  PieChart,
  Pie,
  BarChart,
  Bar,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

const { Header, Content, Sider } = Layout;
const { Text } = Typography;

const API_BASE = "http://localhost:3001/api";

type User = {
  id: string;
  username: string;
  name: string;
  role: string;
  roleName: string;
  department: string;
  dataScope: string;
};

type Patient = {
  id: string;
  name: string;
  age: number;
  gender: string;
  bedNo: string;
  department: string;
  team: string;
  diagnosis: string;
  vteRisk: string;
  bleedingRisk: string;
  score: number;
  assessed: boolean;
  prevented: boolean;
};

type AlertItem = {
  id: string;
  patientName: string;
  level: "red" | "yellow";
  type: string;
  message: string;
  status: string;
  createdAt: string;
};

type Quality = {
  riskAssessRate: number;
  in24hRate: number;
  preventionRate: number;
  redAlerts: number;
  yellowAlerts: number;
  trend7d: Array<{ day: string; assessed: number; prevented: number }>;
};

type FollowUp = {
  id: string;
  patientName: string;
  day: string;
  method: string;
  status: string;
  compliance: string;
  vteEvent: boolean;
};

type UserItem = {
  id: string;
  username: string;
  name: string;
  roleName: string;
  department: string;
  dataScope: string;
  enabled: boolean;
};

type Factor = {
  code: string;
  label: string;
  score: number;
  source: "auto" | "manual";
};

type AssessmentRecord = {
  id: string;
  patientId: string;
  scale: string;
  triggerEvent: string;
  selectedFactors: Array<{ code: string; label: string; score: number; source: string }>;
  score: number;
  risk: string;
  assessor: string;
  createdAt: string;
};

const api = axios.create({ baseURL: API_BASE });

function LoginView({
  onLogin,
}: {
  onLogin: (token: string, user: User) => void;
}) {
  const [loading, setLoading] = useState(false);

  const submit = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const res = await api.post("/auth/login", values);
      onLogin(res.data.token, res.data.user);
      message.success("登录成功");
    } catch {
      message.error("用户名或密码错误");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <Card className="login-card" title="VTE 预防管理系统">
        <div className="login-hero">
          <div className="login-hero-title">静脉血栓栓塞症全流程防控</div>
          <div className="login-hero-subtitle">风险评估 · 预警干预 · 质控闭环</div>
        </div>
        <Alert
          showIcon
          type="info"
          title="默认账号：admin / 123456"
          style={{ marginBottom: 16 }}
        />
        <Form
          layout="vertical"
          onFinish={submit}
          initialValues={{ username: "admin", password: "123456" }}
        >
          <Form.Item name="username" label="用户名" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true }]}>
            <Input.Password />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={loading}>
            登录
          </Button>
        </Form>
        <div style={{ marginTop: 12 }}>
          <Text type="secondary">
            快速体验：zhangwei / liming / wangjie（密码均为 123456）
          </Text>
          <div className="login-role-pills">
            <Tag color="blue">系统管理员</Tag>
            <Tag color="purple">科室主任</Tag>
            <Tag color="orange">主治医师</Tag>
            <Tag color="green">住院医师</Tag>
          </div>
        </div>
      </Card>
    </div>
  );
}

function App() {
  const [token, setToken] = useState<string>(localStorage.getItem("token") || "");
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState("dashboard");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [hisInfo, setHisInfo] = useState<string>("");
  const [scales, setScales] = useState<Array<{ key: string; name: string }>>([]);
  const [factorsByScale, setFactorsByScale] = useState<Record<string, Factor[]>>({});
  const [assessmentPatientId, setAssessmentPatientId] = useState<string>("");
  const [assessmentScale, setAssessmentScale] = useState<string>("CAPRINI");
  const [assessmentTrigger, setAssessmentTrigger] = useState<string>("入院评估");
  const [selectedFactors, setSelectedFactors] = useState<string[]>([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [currentPatient, setCurrentPatient] = useState<Patient | null>(null);
  const [assessmentHistory, setAssessmentHistory] = useState<AssessmentRecord[]>([]);
  const [patientKeyword, setPatientKeyword] = useState("");
  const [patientRiskFilter, setPatientRiskFilter] = useState("all");
  const [alertKeyword, setAlertKeyword] = useState("");
  const [alertLevelFilter, setAlertLevelFilter] = useState("all");

  const loadAll = async (authToken: string) => {
    const headers = { Authorization: `Bearer ${authToken}` };
    const [me, ps, al, q, fu, his, scaleRes] = await Promise.all([
      api.get("/auth/me", { headers }),
      api.get("/patients", { headers }),
      api.get("/alerts", { headers }),
      api.get("/quality", { headers }),
      api.get("/followups", { headers }),
      api.get("/integrations/his/config", { headers }),
      api.get("/scales", { headers }),
    ]);
    setUser(me.data);
    setPatients(ps.data);
    setAlerts(al.data);
    setQuality(q.data);
    setFollowUps(fu.data);
    setHisInfo(`${his.data.adapter} (${his.data.status})`);
    setScales(scaleRes.data.scales);
    setFactorsByScale(scaleRes.data.factors);
    if (ps.data.length > 0) {
      setAssessmentPatientId((prev) => prev || ps.data[0].id);
    }
    if (me.data.role === "admin") {
      const allUsers = await api.get("/users", { headers });
      setUsers(allUsers.data);
    } else {
      setUsers([]);
    }
  };

  useEffect(() => {
    if (!token) return;
    loadAll(token).catch(() => {
      localStorage.removeItem("token");
      setToken("");
      setUser(null);
      message.error("会话失效，请重新登录");
    });
  }, [token]);

  useEffect(() => {
    setSelectedFactors([]);
  }, [assessmentScale]);

  const riskDistribution = useMemo(() => {
    const acc: Record<string, number> = {};
    patients.forEach((p) => {
      acc[p.vteRisk] = (acc[p.vteRisk] || 0) + 1;
    });
    return Object.entries(acc).map(([name, value]) => ({ name, value }));
  }, [patients]);

  const selectedFactorDetails = useMemo(() => {
    const current = factorsByScale[assessmentScale] || [];
    const selectedSet = new Set(selectedFactors);
    return current.filter((f) => selectedSet.has(f.code));
  }, [factorsByScale, assessmentScale, selectedFactors]);

  const assessmentScore = useMemo(
    () => selectedFactorDetails.reduce((sum, item) => sum + item.score, 0),
    [selectedFactorDetails],
  );

  const filteredPatients = useMemo(() => {
    return patients.filter((item) => {
      const keywordMatch =
        !patientKeyword ||
        item.name.includes(patientKeyword) ||
        item.bedNo.includes(patientKeyword) ||
        item.diagnosis.includes(patientKeyword);
      const riskMatch = patientRiskFilter === "all" || item.vteRisk === patientRiskFilter;
      return keywordMatch && riskMatch;
    });
  }, [patients, patientKeyword, patientRiskFilter]);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((item) => {
      const keywordMatch =
        !alertKeyword ||
        item.patientName.includes(alertKeyword) ||
        item.message.includes(alertKeyword) ||
        item.type.includes(alertKeyword);
      const levelMatch = alertLevelFilter === "all" || item.level === alertLevelFilter;
      return keywordMatch && levelMatch;
    });
  }, [alerts, alertKeyword, alertLevelFilter]);

  const patientRiskBarData = useMemo(() => {
    const map: Record<string, number> = {};
    filteredPatients.forEach((p) => {
      map[p.vteRisk] = (map[p.vteRisk] || 0) + 1;
    });
    return ["低危", "中危", "高危", "极高危"].map((name) => ({
      name,
      value: map[name] || 0,
    }));
  }, [filteredPatients]);

  const alertLevelPieData = useMemo(() => {
    const red = filteredAlerts.filter((a) => a.level === "red").length;
    const yellow = filteredAlerts.filter((a) => a.level === "yellow").length;
    return [
      { name: "红色紧急", value: red, color: "#ff4d4f" },
      { name: "黄色提醒", value: yellow, color: "#faad14" },
    ];
  }, [filteredAlerts]);

  const followupStatusPieData = useMemo(() => {
    const map: Record<string, number> = {};
    followUps.forEach((f) => {
      map[f.status] = (map[f.status] || 0) + 1;
    });
    return [
      { name: "已完成", key: "completed", value: map.completed || 0, color: "#52c41a" },
      { name: "待随访", key: "pending", value: map.pending || 0, color: "#1677ff" },
      { name: "未联系", key: "failed", value: map.failed || 0, color: "#faad14" },
    ];
  }, [followUps]);

  const followupMethodBarData = useMemo(() => {
    const map: Record<string, number> = {};
    followUps.forEach((f) => {
      map[f.method] = (map[f.method] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [followUps]);

  const userRoleBarData = useMemo(() => {
    const map: Record<string, number> = {};
    users.forEach((u) => {
      map[u.roleName] = (map[u.roleName] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [users]);

  const userDeptBarData = useMemo(() => {
    const map: Record<string, number> = {};
    users.forEach((u) => {
      map[u.department] = (map[u.department] || 0) + 1;
    });
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [users]);

  if (!token) {
    return (
      <LoginView
        onLogin={(newToken, me) => {
          localStorage.setItem("token", newToken);
          setToken(newToken);
          setUser(me);
        }}
      />
    );
  }

  const patientColumns = [
    { title: "姓名", dataIndex: "name", key: "name" },
    { title: "床号", dataIndex: "bedNo", key: "bedNo" },
    { title: "诊断", dataIndex: "diagnosis", key: "diagnosis" },
    {
      title: "VTE 风险",
      dataIndex: "vteRisk",
      key: "vteRisk",
      render: (value: string) => (
        <Tag color={value.includes("高") ? "red" : value === "中危" ? "orange" : "green"}>
          {value}
        </Tag>
      ),
    },
    {
      title: "评估",
      dataIndex: "assessed",
      key: "assessed",
      render: (value: boolean) => (value ? <Tag color="blue">已评估</Tag> : <Tag>未评估</Tag>),
    },
    {
      title: "预防",
      dataIndex: "prevented",
      key: "prevented",
      render: (value: boolean) => (
        <Tag color={value ? "green" : "volcano"}>{value ? "已实施" : "待实施"}</Tag>
      ),
    },
    {
      title: "操作",
      key: "action",
      render: (_: unknown, record: Patient) => (
        <Button type="link" onClick={() => openPatientDetail(record)}>
          查看详情
        </Button>
      ),
    },
  ];

  const alertColumns = [
    { title: "患者", dataIndex: "patientName", key: "patientName" },
    { title: "类型", dataIndex: "type", key: "type" },
    { title: "内容", dataIndex: "message", key: "message" },
    {
      title: "等级",
      dataIndex: "level",
      key: "level",
      render: (v: string) => <Tag color={v === "red" ? "red" : "gold"}>{v}</Tag>,
    },
    { title: "时间", dataIndex: "createdAt", key: "createdAt" },
  ];

  const followColumns = [
    { title: "患者", dataIndex: "patientName", key: "patientName" },
    { title: "随访节点", dataIndex: "day", key: "day" },
    { title: "方式", dataIndex: "method", key: "method" },
    { title: "状态", dataIndex: "status", key: "status" },
    { title: "依从性", dataIndex: "compliance", key: "compliance" },
    {
      title: "VTE 事件",
      dataIndex: "vteEvent",
      key: "vteEvent",
      render: (v: boolean) => (v ? <Tag color="red">是</Tag> : <Tag color="green">否</Tag>),
    },
  ];

  const userColumns = [
    { title: "账号", dataIndex: "username", key: "username" },
    { title: "姓名", dataIndex: "name", key: "name" },
    { title: "角色", dataIndex: "roleName", key: "roleName" },
    { title: "科室", dataIndex: "department", key: "department" },
    { title: "数据范围", dataIndex: "dataScope", key: "dataScope" },
    {
      title: "状态",
      dataIndex: "enabled",
      key: "enabled",
      render: (v: boolean) => (v ? <Tag color="green">启用</Tag> : <Tag color="default">禁用</Tag>),
    },
  ];

  const getRiskByScore = (score: number) => {
    if (score >= 7) return "极高危";
    if (score >= 5) return "高危";
    if (score >= 3) return "中危";
    return "低危";
  };

  const submitAssessment = async () => {
    if (!token || !assessmentPatientId) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      await api.post(
        "/assessments",
        {
          patientId: assessmentPatientId,
          scale: assessmentScale,
          selectedFactors,
          triggerEvent: assessmentTrigger,
        },
        { headers },
      );
      message.success("评估已提交并更新患者风险");
      await loadAll(token);
    } catch {
      message.error("评估提交失败，请稍后重试");
    }
  };

  const openPatientDetail = async (patient: Patient) => {
    if (!token) return;
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const history = await api.get(`/assessments/${patient.id}`, { headers });
      setCurrentPatient(patient);
      setAssessmentHistory(history.data);
      setDetailOpen(true);
    } catch {
      message.error("加载患者详情失败");
    }
  };

  const dashboard = (
    <Space orientation="vertical" size={16} style={{ width: "100%" }}>
      <Row gutter={16}>
        <Col span={6}>
          <Card style={{ borderTop: "3px solid #1677ff" }}>
            <Statistic title="在院患者" value={patients.length} prefix={<UserOutlined />} />
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderTop: "3px solid #722ed1" }}>
            <Statistic
              title="风险评估率"
              value={quality?.riskAssessRate || 0}
              suffix="%"
              prefix={<AreaChartOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderTop: "3px solid #52c41a" }}>
            <Statistic
              title="预防实施率"
              value={quality?.preventionRate || 0}
              suffix="%"
              prefix={<MedicineBoxOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card style={{ borderTop: "3px solid #ff4d4f" }}>
            <Statistic title="待处理预警" value={alerts.length} prefix={<AlertOutlined />} />
          </Card>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={12}>
          <Card title="VTE 风险分布（在院）" extra={<Tag color="processing">实时刷新</Tag>}>
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={riskDistribution} dataKey="value" nameKey="name" innerRadius={45} outerRadius={90} label>
                    {riskDistribution.map((_, index) => (
                      <Cell key={index} fill={["#52c41a", "#faad14", "#ff4d4f", "#722ed1"][index % 4]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={24} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </Col>
        <Col span={12}>
          <Card title="7 天趋势（评估率 vs 预防率）" extra={<Tag color="cyan">单位：%</Tag>}>
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={quality?.trend7d || []}>
                  <defs>
                    <linearGradient id="assessedGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1677ff" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#1677ff" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="preventedGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#52c41a" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#52c41a" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="day" />
                  <YAxis domain={[40, 100]} />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="assessed" name="评估率" stroke="#1677ff" fill="url(#assessedGradient)" strokeWidth={2} />
                  <Area type="monotone" dataKey="prevented" name="预防率" stroke="#52c41a" fill="url(#preventedGradient)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <Text type="secondary">解读：当“评估率”和“预防率”差距缩小时，说明评估到干预的闭环效率在提升。</Text>
          </Card>
        </Col>
      </Row>
    </Space>
  );

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider theme="light" width={230}>
        <div className="logo">VTE 预防管理</div>
        <Menu
          mode="inline"
          selectedKeys={[tab]}
          onClick={(item) => setTab(item.key)}
          items={[
            { key: "dashboard", label: "监控仪表盘", icon: <DashboardOutlined /> },
            { key: "patients", label: "患者管理", icon: <TeamOutlined /> },
            { key: "assessment", label: "风险评估", icon: <MedicineBoxOutlined /> },
            { key: "alerts", label: "预警中心", icon: <AlertOutlined /> },
            { key: "quality", label: "质控统计", icon: <AreaChartOutlined /> },
            { key: "followups", label: "随访管理", icon: <UserOutlined /> },
            { key: "users", label: "用户管理", icon: <UserOutlined /> },
          ]}
        />
      </Sider>
      <Layout>
        <Header className="header">
          <div className="header-left">
            <div className="header-title">VTE 临床防控中心</div>
            <Tag color="blue">HIS 接口：{hisInfo}</Tag>
          </div>
          <Space>
            <div className="header-user">
              <Avatar style={{ backgroundColor: "#1677ff" }} icon={<UserOutlined />} />
              <Text>
                {user?.name}（{user?.roleName} / {user?.dataScope}）
              </Text>
            </div>
            <Button
              type="primary"
              ghost
              onClick={() => {
                localStorage.removeItem("token");
                setToken("");
                setUser(null);
              }}
            >
              退出登录
            </Button>
          </Space>
        </Header>
        <Content style={{ margin: 16 }} className="page-content">
          <Card
            className="main-panel"
            title={
              tab === "dashboard"
                ? "仪表盘"
                : tab === "patients"
                  ? "患者管理"
                  : tab === "assessment"
                    ? "VTE 风险评估"
                    : tab === "alerts"
                      ? "预警中心"
                      : tab === "quality"
                        ? "质控统计"
                        : tab === "followups"
                          ? "随访管理"
                          : "用户管理"
            }
          >
            {tab === "dashboard" && dashboard}
            {tab === "patients" && (
              <Space orientation="vertical" style={{ width: "100%" }} size={12}>
                <Space wrap>
                  <Input
                    placeholder="搜索姓名/床号/诊断"
                    value={patientKeyword}
                    onChange={(e) => setPatientKeyword(e.target.value)}
                    style={{ width: 260 }}
                    allowClear
                  />
                  <Select
                    style={{ width: 180 }}
                    value={patientRiskFilter}
                    onChange={setPatientRiskFilter}
                    options={[
                      { value: "all", label: "全部风险" },
                      { value: "低危", label: "低危" },
                      { value: "中危", label: "中危" },
                      { value: "高危", label: "高危" },
                      { value: "极高危", label: "极高危" },
                    ]}
                  />
                  <Tag color="processing">筛选结果 {filteredPatients.length} 人</Tag>
                </Space>
                <Card size="small" title="患者风险分布统计">
                  <div style={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={patientRiskBarData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="value" name="人数" radius={[6, 6, 0, 0]}>
                          {patientRiskBarData.map((item) => (
                            <Cell
                              key={item.name}
                              fill={
                                item.name === "极高危"
                                  ? "#722ed1"
                                  : item.name === "高危"
                                    ? "#ff4d4f"
                                    : item.name === "中危"
                                      ? "#faad14"
                                      : "#52c41a"
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
                <Table
                  rowKey="id"
                  dataSource={filteredPatients}
                  columns={patientColumns}
                  pagination={false}
                  rowClassName={(record) =>
                    record.vteRisk.includes("极高") ? "row-critical" : !record.assessed ? "row-pending" : ""
                  }
                />
              </Space>
            )}
            {tab === "assessment" && (
              <Row gutter={16}>
                <Col span={16}>
                  <Space orientation="vertical" size={16} style={{ width: "100%" }}>
                    <Card size="small">
                      <Row gutter={12}>
                        <Col span={8}>
                          <Text type="secondary">患者</Text>
                          <Select
                            style={{ width: "100%" }}
                            value={assessmentPatientId}
                            onChange={setAssessmentPatientId}
                            options={patients.map((p) => ({ value: p.id, label: `${p.name} / ${p.bedNo}` }))}
                          />
                        </Col>
                        <Col span={8}>
                          <Text type="secondary">量表</Text>
                          <Select
                            style={{ width: "100%" }}
                            value={assessmentScale}
                            onChange={setAssessmentScale}
                            options={scales.map((s) => ({ value: s.key, label: s.name }))}
                          />
                        </Col>
                        <Col span={8}>
                          <Text type="secondary">触发事件</Text>
                          <Select
                            style={{ width: "100%" }}
                            value={assessmentTrigger}
                            onChange={setAssessmentTrigger}
                            options={[
                              { value: "入院评估", label: "入院评估" },
                              { value: "术后评估", label: "术后评估" },
                              { value: "病情变化", label: "病情变化" },
                              { value: "出院前评估", label: "出院前评估" },
                            ]}
                          />
                        </Col>
                      </Row>
                    </Card>
                    <Card size="small" title="评估因子">
                      <Checkbox.Group
                        style={{ width: "100%" }}
                        value={selectedFactors}
                        onChange={(values) => setSelectedFactors(values as string[])}
                      >
                        <Row gutter={[12, 12]}>
                          {(factorsByScale[assessmentScale] || []).map((factor) => (
                            <Col span={12} key={factor.code}>
                              <Card size="small" style={{ borderColor: factor.source === "auto" ? "#91caff" : "#d3adf7" }}>
                                <Checkbox value={factor.code}>
                                  {factor.label}（+{factor.score}）
                                </Checkbox>
                                <div>
                                  <Tag color={factor.source === "auto" ? "blue" : "purple"}>
                                    {factor.source === "auto" ? "自动识别" : "手动评估"}
                                  </Tag>
                                </div>
                              </Card>
                            </Col>
                          ))}
                        </Row>
                      </Checkbox.Group>
                    </Card>
                  </Space>
                </Col>
                <Col span={8}>
                  <Card size="small" title="实时评分结果">
                    <Statistic title="当前总分" value={assessmentScore} />
                    <Divider style={{ margin: "12px 0" }} />
                    <Tag color={assessmentScore >= 5 ? "red" : assessmentScore >= 3 ? "orange" : "green"}>
                      风险等级：{getRiskByScore(assessmentScore)}
                    </Tag>
                    <div style={{ marginTop: 12 }}>
                      {selectedFactorDetails.map((item) => (
                        <Tag key={item.code} color="processing" style={{ marginBottom: 8 }}>
                          {item.label} +{item.score}
                        </Tag>
                      ))}
                    </div>
                    <Button type="primary" block style={{ marginTop: 12 }} onClick={submitAssessment}>
                      提交评估
                    </Button>
                  </Card>
                </Col>
              </Row>
            )}
            {tab === "alerts" && (
              <Space orientation="vertical" style={{ width: "100%" }} size={12}>
                <Space wrap>
                  <Input
                    placeholder="搜索患者/预警内容"
                    value={alertKeyword}
                    onChange={(e) => setAlertKeyword(e.target.value)}
                    style={{ width: 260 }}
                    allowClear
                  />
                  <Select
                    style={{ width: 180 }}
                    value={alertLevelFilter}
                    onChange={setAlertLevelFilter}
                    options={[
                      { value: "all", label: "全部等级" },
                      { value: "red", label: "红色紧急" },
                      { value: "yellow", label: "黄色提醒" },
                    ]}
                  />
                  <Tag color="processing">当前展示 {filteredAlerts.length} 条</Tag>
                </Space>
                <Card size="small" title="预警等级统计">
                  <div style={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={alertLevelPieData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={45}
                          outerRadius={80}
                          label
                        >
                          {alertLevelPieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend verticalAlign="bottom" />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
                <Table
                  rowKey="id"
                  dataSource={filteredAlerts}
                  columns={alertColumns}
                  pagination={false}
                  rowClassName={(record) => (record.level === "red" ? "row-critical" : "row-warning")}
                />
              </Space>
            )}
            {tab === "quality" && (
              <Row gutter={16}>
                <Col span={8}><Statistic title="VTE 风险评估率" value={quality?.riskAssessRate || 0} suffix="%" /></Col>
                <Col span={8}><Statistic title="24h 及时评估率" value={quality?.in24hRate || 0} suffix="%" /></Col>
                <Col span={8}><Statistic title="预防措施实施率" value={quality?.preventionRate || 0} suffix="%" /></Col>
              </Row>
            )}
            {tab === "followups" && (
              <Space orientation="vertical" style={{ width: "100%" }} size={12}>
                <Row gutter={12}>
                  <Col span={12}>
                    <Card size="small" title="随访状态分布">
                      <div style={{ height: 220 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={followupStatusPieData} dataKey="value" nameKey="name" innerRadius={45} outerRadius={80} label>
                              {followupStatusPieData.map((entry) => (
                                <Cell key={entry.key} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip />
                            <Legend verticalAlign="bottom" />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                  </Col>
                  <Col span={12}>
                    <Card size="small" title="随访方式统计">
                      <div style={{ height: 220 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={followupMethodBarData}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="name" />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Bar dataKey="value" fill="#1677ff" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </Card>
                  </Col>
                </Row>
                <Table rowKey="id" dataSource={followUps} columns={followColumns} pagination={false} />
              </Space>
            )}
            {tab === "users" &&
              (user?.role === "admin" ? (
                <Space orientation="vertical" style={{ width: "100%" }} size={12}>
                  <Row gutter={12}>
                    <Col span={12}>
                      <Card size="small" title="角色人数分布">
                        <div style={{ height: 220 }}>
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={userRoleBarData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="name" />
                              <YAxis allowDecimals={false} />
                              <Tooltip />
                              <Bar dataKey="value" fill="#722ed1" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </Card>
                    </Col>
                    <Col span={12}>
                      <Card size="small" title="科室人数分布">
                        <div style={{ height: 220 }}>
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={userDeptBarData}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="name" />
                              <YAxis allowDecimals={false} />
                              <Tooltip />
                              <Bar dataKey="value" fill="#13c2c2" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </Card>
                    </Col>
                  </Row>
                  <Table rowKey="id" dataSource={users} columns={userColumns} pagination={false} />
                </Space>
              ) : (
                <Alert type="warning" message="仅管理员可查看用户管理模块" />
              ))}
          </Card>
          <Drawer
            title="患者详情"
            placement="right"
            size="large"
            open={detailOpen}
            onClose={() => setDetailOpen(false)}
          >
            {currentPatient && (
              <Space orientation="vertical" style={{ width: "100%" }} size={16}>
                <Descriptions size="small" column={2} bordered>
                  <Descriptions.Item label="姓名">{currentPatient.name}</Descriptions.Item>
                  <Descriptions.Item label="床号">{currentPatient.bedNo}</Descriptions.Item>
                  <Descriptions.Item label="年龄">{currentPatient.age}</Descriptions.Item>
                  <Descriptions.Item label="性别">{currentPatient.gender}</Descriptions.Item>
                  <Descriptions.Item label="科室">{currentPatient.department}</Descriptions.Item>
                  <Descriptions.Item label="医疗组">{currentPatient.team}</Descriptions.Item>
                  <Descriptions.Item label="诊断" span={2}>
                    {currentPatient.diagnosis}
                  </Descriptions.Item>
                </Descriptions>
                <Card size="small" title="当前风险概览">
                  <Space>
                    <Tag color={currentPatient.vteRisk.includes("高") ? "red" : "orange"}>
                      VTE：{currentPatient.vteRisk}
                    </Tag>
                    <Tag color="purple">出血：{currentPatient.bleedingRisk}</Tag>
                    <Tag color="blue">评分：{currentPatient.score}</Tag>
                  </Space>
                </Card>
                <Card size="small" title={`评估历史（${assessmentHistory.length}）`}>
                  {assessmentHistory.length === 0 ? (
                    <Text type="secondary">暂无评估记录</Text>
                  ) : (
                    <Timeline
                      items={assessmentHistory.map((item) => ({
                        color: item.risk.includes("高") ? "red" : "blue",
                        children: (
                          <div>
                            <div>
                              <Text strong>
                                {item.scale} / {item.triggerEvent} / {item.risk}（{item.score}分）
                              </Text>
                            </div>
                            <div>
                              <Text type="secondary">
                                评估人：{item.assessor}，时间：{new Date(item.createdAt).toLocaleString()}
                              </Text>
                            </div>
                            <div style={{ marginTop: 6 }}>
                              {item.selectedFactors.map((factor) => (
                                <Tag key={factor.code} style={{ marginBottom: 6 }}>
                                  {factor.label} +{factor.score}
                                </Tag>
                              ))}
                            </div>
                          </div>
                        ),
                      }))}
                    />
                  )}
                </Card>
              </Space>
            )}
          </Drawer>
        </Content>
      </Layout>
    </Layout>
  );
}

export default App;
