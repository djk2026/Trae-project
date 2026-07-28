# 演示指南

本文档面向首次接触本项目的开发者、评审者或演示者，帮助你在最短时间内启动项目并完整体验核心功能。

---

## Demo 访问方式

### 环境要求

- Node.js >= 18.0.0
- pnpm >= 9.0.0

### 快速启动

```bash
# 1. 安装依赖
pnpm install

# 2. 复制环境变量（首次）
cp .env.example .env

# 3. 启动项目（需要两个终端）
# 终端1：启动后端服务（端口 3000）
pnpm dev:server

# 终端2：启动前端服务（端口 5173）
pnpm dev:web
```

启动成功后：
- 后端运行在 `http://localhost:3000`，健康检查接口：`http://localhost:3000/api/health`
- 前端运行在 `http://localhost:5173`，在浏览器中打开即可访问

### 可选：Python 数据服务

如需体验公开网络数据模式，需额外启动 Python 数据服务：

```bash
# 安装 Python 依赖
cd apps/data-service
pip install -r requirements.txt

# 返回项目根目录，启动数据服务
cd ../..
pnpm dev:data
```

数据服务运行在 `http://localhost:8000`。

---

## 推荐体验流程

以下为完整的用户体验路径，建议按顺序操作：

### 1. 首次使用 → 首页

打开浏览器访问 `http://localhost:5173`，进入首次引导页（onboarding）。页面提供两个入口：

- **"快速模拟体验"**：一键加载预设的 4 只演示基金组合，立即体验完整功能
- **"添加真实持仓"**：自行搜索并添加基金

### 2. 快速模拟体验（推荐开始方式）

点击"快速模拟体验"按钮，系统自动填充以下 4 只演示基金：

| 基金名称 | 代码 | 预设金额 |
|----------|------|----------|
| 易方达沪深300ETF联接A | 110020 | ¥50,000 |
| 南方中证500ETF联接A | 160119 | ¥30,000 |
| 天弘创业板ETF联接C | 001593 | ¥10,000 |
| 招商中证白酒指数(LOF)A | 161725 | ¥10,000 |

> 演示数据均为 SQLite 预设数据，不代表真实行情。

### 3. 查看预计收益

进入持仓首页（portfolio），核心信息一目了然：

- **组合总金额**与**预计收益金额**
- **组合可信度**标识（HIGH / MEDIUM / LOW / UNSUPPORTED）
- **一句话解读**（规则生成或 AI 生成）
- **演示模式提示**（顶部标注"当前为演示模式"）

### 4. 查看收益贡献

持仓首页下方展示每只基金对组合收益的贡献：

- 按盈亏绝对值降序排列
- 正贡献（绿色）和负贡献（红色）清晰区分
- 显示每只基金的持仓权重和贡献排名
- 标注估算可信度（HIGH / MEDIUM / LOW / UNSUPPORTED）

### 5. 查看三层解读

点击任意基金或"查看详情"按钮，进入解释详情页（explanation），递进展示三层信息：

- **第一层（10 秒阅读）**：一句话总结今日涨跌原因（summary）
- **第二层（60 秒阅读）**：数字依据，包含组合预计收益、主要基金贡献、指数/行业方向、估算覆盖率（evidence）
- **第三层（深入阅读）**：专业说明，包含收益归因分析、可信度限制说明、数据来源声明（professionalExplanation）

### 6. 修改、删除与排序

进入持仓管理页（manage）：

- **修改金额**：点击基金 → 进入金额录入页 → 选择预设金额或输入自定义金额
- **删除基金**：左滑或点击删除按钮，确认后移除
- **调整排序**：拖拽调整基金展示顺序（前端本地排序）
- **添加新基金**：点击"添加"进入搜索页，搜索并添加基金
- **清空全部**：点击"清空全部持仓"按钮，移除所有持仓

### 7. 恢复默认演示组合

如果修改后想回到初始状态，可通过持仓管理页"清空全部持仓"后，返回首次引导页重新点击"快速模拟体验"，系统将重新填充默认 4 只演示基金。

---

## 演示模式和公开数据模式切换

### 当前默认模式：DEMO

默认 `.env` 配置中 `DATA_MODE=DEMO`，全部使用本地 SQLite 中的演示数据。

### 切换到公开网络数据模式（PUBLIC_NETWORK）

1. 修改 `.env` 文件：

```env
# 数据模式
DATA_MODE=PUBLIC_NETWORK
PUBLIC_DATA_ENABLED=true
DATA_SERVICE_URL=http://localhost:8000
```

2. 启动 Python 数据服务（新终端）：

```bash
pnpm dev:data
```

3. 重启后端服务（`pnpm dev:server`）

4. 在持仓首页点击"刷新数据"按钮，后端会通过 Python 数据服务调用 AKShare 获取公开网络行情数据。

### 模式切换状态

系统支持三种有效数据模式：

| 模式 | 说明 | 触发条件 |
|------|------|----------|
| **DEMO** | 完全使用本地演示数据 | `DATA_MODE=DEMO` 或数据服务不可用时的回退 |
| **PUBLIC_NETWORK** | 使用公开网络数据 | `DATA_MODE=PUBLIC_NETWORK` 且 `PUBLIC_DATA_ENABLED=true` 且数据服务正常 |
| **DEMO_FALLBACK** | 公开数据失败后自动回退到演示 | 公开网络请求超时或数据服务不可用，页面显示"无法获取公开网络数据" |

可通过 `GET /api/system/data-status` 查看当前数据模式。

---

## AI 和规则解读的区别

### 规则解读（默认，无需配置）

当 `.env` 中 `AI_ENABLED=false` 或未配置 AI 密钥时，系统自动使用规则模板生成解读。规则解读特点：

- 基于结构化数据（涨跌幅、贡献排名、指数方向等）**动态生成**文本
- 覆盖 5 种场景：盈利 / 亏损 / 接近持平 / 全部不支持 / 低覆盖
- 生成标识：`generatedBy: "RULE"`
- 解释可信度文本声明"当前为规则化解读（非AI生成）"

### AI 解读（需配置密钥）

在 `.env` 中配置以下变量后，AI 解读自动启用：

```env
AI_ENABLED=true
AI_API_KEY=your-api-key
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-4o-mini
AI_TIMEOUT_MS=15000
```

AI 解读特点：

- 将结构化分析上下文发送给大模型，生成自然语言三层解读
- 生成标识：`generatedBy: "AI"`，显示模型名称
- 包含结果缓存：相同输入 + 模型不重复调用
- AI 失败（超时 / 格式错误 / 安全校验未通过）时**自动回退规则解读**，不影响用户体验

### AI 安全约束

- AI 仅接收基金代码和计算结果，不包含用户身份信息
- AI 输出经安全过滤：禁止买卖建议、推荐基金、保证收益、预测涨跌
- AI 输入中**不含用户具体持仓金额**，仅含权重比例和方向

---

## 常见故障处理

### 1. 后端未启动

**现象**：前端页面显示"网络错误"或"请求失败"

**解决**：
```bash
# 检查后端是否启动
curl http://localhost:3000/api/health

# 如未启动，执行
pnpm dev:server
```

### 2. 端口占用

**现象**：后端启动报 `EADDRINUSE` 或类似端口占用错误

**解决**：
```bash
# 方案A：修改 .env 中的 PORT
PORT=3001

# 方案B：Windows 下查看并释放端口
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

同时需要更新 `.env` 中 `VITE_API_BASE_URL` 和 `CORS_ORIGIN` 以匹配新端口。

### 3. 数据库问题

**现象**：搜索基金返回空、组合计算报错"基金不存在"

**解决**：
```bash
# 删除数据库文件（Windows）
del apps\server\data\fund-explainer.db

# 重启后端，自动重建数据库和种子数据
pnpm dev:server
```

### 4. 依赖未安装

**现象**：`Module not found` 或 `Cannot find module`

**解决**：
```bash
pnpm install
```

### 5. better-sqlite3 编译错误

**现象**：后端启动报 `better-sqlite3` 相关错误

**解决**：
- 确保 Node.js >= 18.0.0
- 重新安装依赖：`pnpm install`
- 如仍有问题，尝试 `pnpm rebuild better-sqlite3`

### 6. 前端请求超时或 CORS 错误

**现象**：前端控制台显示 CORS 错误或请求超时

**解决**：
- 确认 `.env` 中 `CORS_ORIGIN=http://localhost:5173`（与前端端口一致）
- 确认 `.env` 中 `VITE_API_BASE_URL=http://localhost:3000`（与后端端口一致）

### 7. Python 数据服务未启动

**现象**：公开网络模式下数据刷新失败，回退到 DEMO

**解决**：
```bash
# 检查 Python 依赖
cd apps/data-service
pip install -r requirements.txt

# 启动数据服务
cd ../..
pnpm dev:data

# 验证
curl http://localhost:8000/health
```

---

## 控制台要求

本项目交付时确保**浏览器开发工具控制台无任何错误**（console 中无红色报错，黄色警告不计入）。

如遇到控制台报错，请按优先级排查：

1. 后端是否成功启动（检查终端日志 `[fund-explainer-server] Running on http://localhost:3000`）
2. 数据库是否成功初始化（检查终端日志 `[fund-explainer-server] Database initialized and seeded`）
3. 前端网络请求是否正常（F12 → Network → 查看 `/api/health` 返回 200）
4. 环境变量是否正确（`.env` 文件是否存在且配置正确）
