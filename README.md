# VTE 预防管理系统（重建版）

基于你之前对话中的需求，已在当前目录重建为可运行项目：

- 前端：React + TypeScript + Ant Design + Recharts
- 后端：Node.js + Express + JWT
- 数据：当前为模拟数据（含 HIS 对接预留接口）

## 运行方式

```bash
npm install
npm run dev
```

启动后：

- 前端：`http://localhost:5173`
- 后端：`http://localhost:3001`

## 默认登录账号

- 管理员：`admin / 123456`
- 科室主任：`zhangwei / 123456`
- 主治医师：`liming / 123456`
- 住院医师：`wangjie / 123456`

## 已实现模块

- 登录认证与角色权限（按数据范围过滤患者）
- 患者管理
- 预警中心
- 质控统计（指标 + 趋势图）
- 随访管理
- 用户管理（管理员可见）
- HIS 接口预留：`GET /api/integrations/his/config`
