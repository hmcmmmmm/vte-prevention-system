const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || "vte-demo-secret";

app.use(cors());
app.use(express.json());

const roles = {
  admin: { name: "系统管理员", dataScope: "all" },
  director: { name: "科室主任", dataScope: "department" },
  attending: { name: "主治医师", dataScope: "team" },
  resident: { name: "住院医师", dataScope: "self" },
  headNurse: { name: "护士长", dataScope: "department" },
  nurse: { name: "责任护士", dataScope: "self" },
};

const users = [
  { id: "u-admin", username: "admin", password: "123456", name: "系统管理员", role: "admin", department: "信息科", team: "全院", enabled: true },
  { id: "u-zhangwei", username: "zhangwei", password: "123456", name: "张伟", role: "director", department: "骨科", team: "骨科A组", enabled: true },
  { id: "u-liming", username: "liming", password: "123456", name: "李明", role: "attending", department: "骨科", team: "骨科A组", enabled: true },
  { id: "u-wangjie", username: "wangjie", password: "123456", name: "王杰", role: "resident", department: "骨科", team: "骨科A组", enabled: true },
  { id: "u-liuqin", username: "liuqin", password: "123456", name: "刘琴", role: "headNurse", department: "骨科", team: "骨科护理组", enabled: true },
  { id: "u-zhaomin", username: "zhaomin", password: "123456", name: "赵敏", role: "nurse", department: "骨科", team: "骨科护理组", enabled: true },
];

const patients = [
  { id: "p-001", name: "陈建国", age: 67, gender: "男", bedNo: "03-12", department: "骨科", team: "骨科A组", diagnosis: "左股骨颈骨折", vteRisk: "高危", bleedingRisk: "低危", score: 7, assessed: true, prevented: true, attendingDoctorId: "u-liming", primaryNurseId: "u-zhaomin" },
  { id: "p-002", name: "王秀英", age: 74, gender: "女", bedNo: "03-15", department: "骨科", team: "骨科A组", diagnosis: "全髋关节置换术后", vteRisk: "高危", bleedingRisk: "中危", score: 6, assessed: true, prevented: true, attendingDoctorId: "u-liming", primaryNurseId: "u-zhaomin" },
  { id: "p-003", name: "李志强", age: 55, gender: "男", bedNo: "03-08", department: "骨科", team: "骨科A组", diagnosis: "胫骨平台骨折", vteRisk: "中危", bleedingRisk: "低危", score: 4, assessed: true, prevented: false, attendingDoctorId: "u-wangjie", primaryNurseId: "u-zhaomin" },
  { id: "p-004", name: "张桂兰", age: 80, gender: "女", bedNo: "03-05", department: "骨科", team: "骨科A组", diagnosis: "髋部骨折并长期卧床", vteRisk: "极高危", bleedingRisk: "中危", score: 9, assessed: true, prevented: true, attendingDoctorId: "u-zhangwei", primaryNurseId: "u-liuqin" },
  { id: "p-005", name: "刘海峰", age: 48, gender: "男", bedNo: "06-02", department: "普外科", team: "普外B组", diagnosis: "结肠癌术后", vteRisk: "中危", bleedingRisk: "低危", score: 4, assessed: false, prevented: false, attendingDoctorId: "u-admin", primaryNurseId: "u-liuqin" },
  { id: "p-006", name: "周丽", age: 62, gender: "女", bedNo: "11-01", department: "肿瘤科", team: "肿瘤C组", diagnosis: "肺癌化疗中", vteRisk: "高危", bleedingRisk: "高危", score: 6, assessed: false, prevented: false, attendingDoctorId: "u-admin", primaryNurseId: "u-liuqin" },
];

const alerts = [
  { id: "a-1", patientId: "p-006", level: "red", type: "未评估", message: "入院超过24小时未完成VTE评估", status: "pending", createdAt: "2026-05-05 10:20" },
  { id: "a-2", patientId: "p-003", level: "yellow", type: "未预防", message: "中危患者未下达预防医嘱", status: "pending", createdAt: "2026-05-05 11:15" },
  { id: "a-3", patientId: "p-004", level: "red", type: "高危事件", message: "极高危患者需每日复评", status: "pending", createdAt: "2026-05-05 09:42" },
];

const followUps = [
  { id: "f-1", patientId: "p-001", day: "D+7", method: "电话", status: "completed", compliance: "良好", vteEvent: false },
  { id: "f-2", patientId: "p-002", day: "D+28", method: "门诊", status: "pending", compliance: "待评估", vteEvent: false },
  { id: "f-3", patientId: "p-004", day: "D+7", method: "电话", status: "failed", compliance: "未知", vteEvent: false },
];

const scaleFactors = {
  CAPRINI: [
    { code: "age-41-60", label: "年龄 41-60 岁", score: 1, source: "auto" },
    { code: "bmi-25", label: "BMI >= 25", score: 1, source: "auto" },
    { code: "bedrest-72h", label: "卧床制动 > 72h", score: 2, source: "manual" },
    { code: "major-ortho", label: "重大骨科手术", score: 5, source: "auto" },
  ],
  PADUA: [
    { code: "active-cancer", label: "活动性肿瘤", score: 3, source: "auto" },
    { code: "previous-vte", label: "既往 VTE 史", score: 3, source: "manual" },
    { code: "reduced-mobility", label: "活动受限 >= 3 天", score: 3, source: "manual" },
    { code: "age-70", label: "年龄 >= 70 岁", score: 1, source: "auto" },
  ],
};

const assessments = [];

const qualityMetrics = {
  riskAssessRate: 66.7,
  in24hRate: 50.0,
  preventionRate: 75.0,
  redAlerts: 2,
  yellowAlerts: 1,
  trend7d: [
    { day: "Mon", assessed: 56, prevented: 51 },
    { day: "Tue", assessed: 58, prevented: 53 },
    { day: "Wed", assessed: 61, prevented: 57 },
    { day: "Thu", assessed: 63, prevented: 60 },
    { day: "Fri", assessed: 67, prevented: 62 },
    { day: "Sat", assessed: 66, prevented: 63 },
    { day: "Sun", assessed: 67, prevented: 65 },
  ],
};

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, username: user.username },
    JWT_SECRET,
    { expiresIn: "12h" },
  );
}

function auth(req, res, next) {
  const raw = req.headers.authorization || "";
  const token = raw.startsWith("Bearer ") ? raw.slice(7) : "";
  if (!token) return res.status(401).json({ message: "未登录或 token 缺失" });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = users.find((u) => u.id === payload.sub);
    if (!user || !user.enabled) return res.status(401).json({ message: "用户无效" });
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: "token 无效", detail: error.message });
  }
}

function filterPatientsByScope(user) {
  const scope = roles[user.role].dataScope;
  if (scope === "all") return patients;
  if (scope === "department") {
    return patients.filter((p) => p.department === user.department);
  }
  if (scope === "team") {
    return patients.filter((p) => p.team === user.team);
  }
  return patients.filter(
    (p) => p.attendingDoctorId === user.id || p.primaryNurseId === user.id,
  );
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "vte-backend", time: new Date().toISOString() });
});

app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body || {};
  const user = users.find((u) => u.username === username && u.password === password);
  if (!user) return res.status(401).json({ message: "用户名或密码错误" });
  if (!user.enabled) return res.status(403).json({ message: "用户已被禁用" });

  const token = signToken(user);
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      roleName: roles[user.role].name,
      department: user.department,
      dataScope: roles[user.role].dataScope,
    },
    defaults: { username: "admin", password: "123456" },
  });
});

app.get("/api/auth/me", auth, (req, res) => {
  const user = req.user;
  res.json({
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    roleName: roles[user.role].name,
    department: user.department,
    dataScope: roles[user.role].dataScope,
  });
});

app.get("/api/patients", auth, (req, res) => {
  res.json(filterPatientsByScope(req.user));
});

app.get("/api/patients/:id", auth, (req, res) => {
  const target = filterPatientsByScope(req.user).find((p) => p.id === req.params.id);
  if (!target) return res.status(404).json({ message: "患者不存在或无权限" });
  res.json(target);
});

app.get("/api/scales", auth, (_req, res) => {
  res.json({
    scales: [
      { key: "CAPRINI", name: "Caprini（外科）" },
      { key: "PADUA", name: "Padua（内科）" },
    ],
    factors: scaleFactors,
  });
});

app.get("/api/assessments/:patientId", auth, (req, res) => {
  const patient = filterPatientsByScope(req.user).find((p) => p.id === req.params.patientId);
  if (!patient) return res.status(404).json({ message: "患者不存在或无权限" });
  res.json(assessments.filter((a) => a.patientId === req.params.patientId));
});

app.post("/api/assessments", auth, (req, res) => {
  const { patientId, scale, selectedFactors, triggerEvent } = req.body || {};
  const patient = filterPatientsByScope(req.user).find((p) => p.id === patientId);
  if (!patient) return res.status(404).json({ message: "患者不存在或无权限" });

  const factors = scaleFactors[scale] || [];
  const factorSet = new Set(selectedFactors || []);
  const details = factors.filter((f) => factorSet.has(f.code));
  const score = details.reduce((sum, item) => sum + item.score, 0);

  let risk = "低危";
  if (score >= 7) risk = "极高危";
  else if (score >= 5) risk = "高危";
  else if (score >= 3) risk = "中危";

  patient.assessed = true;
  patient.score = score;
  patient.vteRisk = risk;

  const record = {
    id: `as-${Date.now()}`,
    patientId,
    scale,
    triggerEvent: triggerEvent || "入院评估",
    selectedFactors: details,
    score,
    risk,
    assessor: req.user.name,
    createdAt: new Date().toISOString(),
  };
  assessments.unshift(record);
  res.json(record);
});

app.get("/api/alerts", auth, (req, res) => {
  const visiblePatients = new Set(filterPatientsByScope(req.user).map((p) => p.id));
  const result = alerts
    .filter((a) => visiblePatients.has(a.patientId))
    .map((a) => ({ ...a, patientName: patients.find((p) => p.id === a.patientId)?.name || "-" }));
  res.json(result);
});

app.get("/api/quality", auth, (_req, res) => {
  res.json(qualityMetrics);
});

app.get("/api/followups", auth, (req, res) => {
  const visiblePatients = new Set(filterPatientsByScope(req.user).map((p) => p.id));
  const result = followUps
    .filter((f) => visiblePatients.has(f.patientId))
    .map((f) => ({ ...f, patientName: patients.find((p) => p.id === f.patientId)?.name || "-" }));
  res.json(result);
});

app.get("/api/users", auth, (req, res) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "仅管理员可查看用户管理" });
  }
  res.json(
    users.map((u) => ({
      id: u.id,
      username: u.username,
      name: u.name,
      role: u.role,
      roleName: roles[u.role].name,
      department: u.department,
      dataScope: roles[u.role].dataScope,
      enabled: u.enabled,
    })),
  );
});

// HIS 接口预留（当前使用 mock）
app.get("/api/integrations/his/config", auth, (_req, res) => {
  res.json({
    adapter: "HisPatientAdapter",
    status: "mock",
    nextStep: "将 mockProvider 替换为真实 HIS SDK/ODBC/REST 调用",
    requiredFields: ["patientId", "department", "position", "attendingDoctorId", "primaryNurseId"],
  });
});

app.listen(PORT, () => {
  console.log(`VTE backend listening on http://localhost:${PORT}`);
});
