# 基金持仓解释工具

> 让普通基民快速看懂 ETF 持仓收益，支持历史回溯与 AI 智能解读。

一款面向 ETF 投资者的移动端 H5 工具。用户添加持仓后，可以查看今日预计收益、历史累计收益走势、各基金贡献排名，以及 AI 生成的涨跌原因解读。所有持仓数据仅保存在本地浏览器，无需注册登录。

---

## 核心功能

### 今日持仓
- **今日预计收益**：基于公开行情数据实时估算组合当日盈亏
- **收益贡献排名**：按基金贡献大小排序，红涨绿跌一目了然
- **基金持仓详情**：单只基金的涨跌幅、预计收益、历史走势
- **今日市场温度**：全市场 ETF 上涨/下跌/平盘分布

### 历史回顾（核心功能）
- **组合总览**：累计净投入、当前净值、累计收益汇总
- **每日总资产明细**：逐日展示组合总金额与日涨跌，支持分页
- **各基金明细**：每只基金的每日净值与日收益明细，支持折叠展开与分页
- **最大回撤日**：自动识别持有期内最大单日亏损
- **加仓/赎回记录**：支持记录中途操作，准确反映累计收益

### 智能解读
- **三层持仓解读**：一句话总结 → 数字依据 → 专业说明
- **AI 解读**（可选）：基于 DeepSeek 等大模型，结合行业涨跌和财经新闻自动生成解读
- **规则解读**（默认）：未配置 AI 时自动使用规则模板解读

### 数据与隐私
- **数据本地存储**：持仓信息只保存在浏览器本地，不上传服务器
- **无需注册登录**：不收集任何个人身份信息
- **数据模式透明**：页面标注当前数据模式（公开网络/演示）和数据时间
- **数据与可信度说明**：内置详细的帮助页面，解释每项数据的来源和计算方式

---

## 技术栈

| 层级 | 技术 |
|---|---|
| 前端框架 | uni-app (Vue 3) + TypeScript + Vite |
| 状态管理 | Pinia |
| 后端框架 | Express + TypeScript + Zod |
| 数据库 | SQLite (better-sqlite3) |
| 估算引擎 | 策略模式（多策略并行估算） |
| 数据服务 | Python FastAPI + 新浪财经 / 东方财富公开接口 |
| AI 解读 | OpenAI 兼容 API（支持 DeepSeek 等） |
| 包管理 | pnpm workspace |

---

## 架构图

```
┌──────────────────────────────────────────────────────┐
│  H5 前端 (apps/web)                                  │
│  uni-app + Vue 3 + TypeScript + Pinia                │
│  本地存储: fundCode + amount + mode + firstBuyDate    │
├──────────────────────────────────────────────────────┤
│  Node.js 后端 (apps/server)                          │
│  Express + Zod + 策略模式估算引擎                      │
│  ├─ 路由层 (routes/)                                 │
│  ├─ 业务逻辑层 (services/)                            │
│  │   ├─ 估算引擎 (多种策略)                            │
│  │   ├─ PortfolioService 组合计算                     │
│  │   ├─ HistoryService 历史收益计算                   │
│  │   ├─ AnalysisService AI/规则解读                   │
│  │   └─ MarketSnapshotSyncService 数据同步            │
│  ├─ 数据访问层 (repositories/)                       │
│  └─ SQLite 数据库                                    │
├──────────────────────────────────────────────────────┤
│  Python 数据服务 (apps/data-service)                  │
│  FastAPI + 新浪财经 / 东方财富公开行情                  │
├──────────────────────────────────────────────────────┤
│  共享类型 (packages/shared)                           │
│  TypeScript 类型 + 枚举 + 常量                        │
└──────────────────────────────────────────────────────┘
```

---

## 环境要求

- Node.js >= 18.0.0
- pnpm >= 9.0.0
- Python >= 3.11（仅公开数据模式需要）

---

## 快速启动

### 1. 安装依赖

```bash
npm install -g pnpm
pnpm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
```

Demo 模式无需额外配置即可运行。如需使用 AI 解读或公开行情数据，编辑 `.env` 填入你的 API Key。

### 3. 启动服务

```bash
# 终端1：启动后端 (端口 3000)
pnpm dev:server

# 终端2：启动前端 (端口 5173)
pnpm dev:web
```

打开 `http://localhost:5173`，点击「快速模拟体验」即可体验完整功能。

也可以一条命令同时启动前后端：

```bash
pnpm dev
```

---

## AI 解读配置（可选）

### 方式一：前端页面配置（推荐）

打开应用后，在首页底部点击 **「AI 设置」**，即可在页面上直接配置：

- 选择 AI 提供商（DeepSeek / OpenAI / 智谱 / 通义千问 / Ollama / 自定义）
- 填入 API Key
- 开关 AI 解读

配置仅保存在浏览器本地，无需编辑文件。

### 方式二：环境变量配置

在 `.env` 中配置你的 DeepSeek API Key（或其他兼容 OpenAI 格式的模型）：

```env
AI_ENABLED=true
AI_API_KEY=你的API Key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-chat
```

> 注意：前端页面配置的优先级高于 `.env` 配置。

未配置时，系统自动使用规则模板解读，所有功能完整可用。

---

## 公开行情数据（可选）

如需使用公开网络的实时行情数据：

```bash
# 安装 Python 依赖
pip install -r apps/data-service/requirements.txt

# 启动数据服务 (端口 8000)
pnpm dev:data
```

并在 `.env` 中设置：

```env
DATA_MODE=PUBLIC_NETWORK
PUBLIC_DATA_ENABLED=true
```

数据来源为新浪财经和东方财富免费延迟行情（约 15-30 分钟延迟）。获取失败时自动回退到 Demo 模式。

---

## 测试

```bash
pnpm test           # 后端 + 前端测试
pnpm test:server    # 后端测试
pnpm test:web       # 前端测试
pnpm test:data      # Python 数据服务测试
pnpm typecheck      # TypeScript 类型检查
```

---

## 部署

### Docker Compose

```bash
docker compose up -d
```

三个服务同时启动：前端 (80) + 后端 (3000) + 数据服务 (8000)。

### 分离部署

- **前端**：`pnpm build:web`，产物在 `apps/web/dist/build/h5`
- **后端**：`pnpm build:server && node apps/server/dist/index.js`
- **数据服务**：`cd apps/data-service && uvicorn main:app --host 0.0.0.0 --port 8000`

---

## 产品边界

- 不提供投资建议、不预测未来走势、不推荐买卖
- 不支持实盘交易、申购、赎回
- 不支持用户注册登录
- 仅支持 A 股 ETF，不支持港股、美股
- 仅适配移动端 H5

---

## 数据源声明

- **历史涨跌幅**：新浪财经 K 线公开接口（收盘数据）
- **实时行情**：新浪财经 / 东方财富免费延迟行情（约 15-30 分钟）
- **基金列表**：东方财富全市场 ETF 数据（共约 1591 只）
- **行业板块**：东方财富公开数据
- 所有数据均为免费公开数据，不具备交易所授权或 Level-2 实时行情

---

## 相关文档

| 文档 | 说明 |
|---|---|
| [PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) | 项目背景 |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 系统架构 |
| [API.md](docs/API.md) | 接口文档 |
| [DATA_SOURCES.md](docs/DATA_SOURCES.md) | 数据来源详情 |
| [DECISIONS.md](docs/DECISIONS.md) | 技术决策记录 |
| [DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | 演示指南 |
