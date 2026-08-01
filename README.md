# 基金持仓解释工具

> 让普通基民快速看懂 ETF 持仓收益，支持历史回溯与 AI 智能解读。

一款面向 ETF 投资者的移动端 H5 工具。用户添加持仓后，可以查看今日预计收益、历史累计收益走势、各基金贡献排名，以及 AI 生成的涨跌原因解读。所有持仓数据仅保存在本地浏览器，无需注册登录。

---

## 核心功能

### 今日持仓
- **今日预计收益**：基于公开行情数据实时估算组合当日盈亏
- **收益贡献排名**：按基金贡献大小排序，红涨绿跌一目了然
- **基金持仓详情**：单只基金的涨跌幅、预计收益、历史走势
- **今日市场温度**：交易日全市场 ETF 上涨/下跌/平盘分布

### 历史回顾
- **组合总览**：累计净投入、当前净值、累计收益汇总
- **每日总资产明细**：逐日展示组合总金额与日涨跌
- **各基金明细**：每只基金的每日净值与日收益明细，支持折叠展开与分页
- **最大回撤日**：自动识别持有期内最大单日亏损
- **加仓/赎回记录**：支持记录中途操作，准确反映累计收益

### 智能解读
- **三层持仓解读**：一句话总结 → 数字依据 → 专业说明
- **AI 解读**（可选）：基于 DeepSeek 等大模型（可自选模型），结合行业涨跌和财经新闻自动生成解读
- **规则解读**（默认）：未配置 AI 时自动使用规则模板自动解读
- **知识卡片**：内建金融概念库（板块效应、指数跟踪、行业轮动等），AI 或本地智能匹配
- **持仓签名缓存**：相同持仓不重复调用 AI，节省 API 费用

### 数据与隐私
- **数据本地存储**：持仓信息只保存在浏览器本地，不上传服务器
- **无需注册登录**：不收集任何个人身份信息
- **数据模式透明**：页面标注当前数据模式（公开网络/演示）和数据时间
- **数据与可信度说明**：内置详细的帮助页面，解释每项数据的来源和计算方式

---

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | uni-app (Vue 3) + TypeScript + Vite | 移动端 H5，支持微信小程序 |
| 状态管理 | Pinia | 组合式 API，TypeScript 友好 |
| 后端框架 | Express + TypeScript | RESTful API，Zod 请求校验 |
| 数据库 | SQLite (better-sqlite3) | 零配置嵌入式数据库 |
| 估算引擎 | 策略模式（多策略并行） | ETF 不支持直接估算时自动切换同类映射策略 |
| 数据服务 | Python FastAPI | 新浪财经 + 东方财富公开接口 |
| AI 解读 | OpenAI 兼容 API | 支持 DeepSeek / OpenAI / 智谱 / 通义千问 / Ollama |
| 容器化 | Docker + Docker Compose | 多服务编排，一键部署 |
| 包管理 | pnpm workspace | monorepo，前后端共享类型 |

---

## 架构图

```mermaid
graph TB
    subgraph Browser["浏览器"]
        LS["localStorage<br/>持仓数据<br/>AI 配置"]
        UI["H5 前端<br/>uni-app + Vue 3 + Pinia"]
    end

    subgraph Docker["Docker Compose"]
        subgraph AppContainer["app 容器 (Node.js)"]
            Express["Express 后端<br/>路由 / 中间件 / 业务逻辑"]
            Static["前端静态文件<br/>(生产模式托管)"]
            SQLite[("SQLite 数据库<br/>funds / etf_funds<br/>market_snapshots<br/>etf_historical_data<br/>holding_history")]
        end

        subgraph DataContainer["data-service 容器 (Python)"]
            FastAPI["FastAPI 数据服务<br/>ETF 行情抓取 & 缓存"]
        end
    end

    subgraph External["外部服务"]
        Sina["新浪财经<br/>hq.sinajs.cn"]
        EastMoney["东方财富<br/>基金列表 / 行业数据"]
        AI["DeepSeek / OpenAI<br/>大模型 API"]
    end

    UI -->|"POST /api/portfolio/calculate<br/>POST /api/analysis/portfolio"| Express
    UI -.->|"读写"| LS
    Express -->|"读写"| SQLite
    Express -->|"GET /etf/snapshots<br/>GET /etf/historical"| FastAPI
    Express -->|"POST /chat/completions"| AI
    FastAPI -->|"行情数据"| Sina
    FastAPI -->|"基金列表 / 行业"| EastMoney

    classDef container fill:#1a1a2e,color:#e0e0e0,stroke:#333
    classDef storage fill:#16213e,color:#a0c4ff,stroke:#333
    classDef external fill:#0f3460,color:#e94560,stroke:#333
    class AppContainer,DataContainer container
    class SQLite,LS storage
    class Sina,EastMoney,AI external
```

### 数据流

1. 用户添加持仓 → 数据仅存浏览器 `localStorage`，不上传
2. 前端发请求到 Express 后端（`fundCode` + `amount`）
3. 后端调 Python 数据服务获取最新行情（或使用本地缓存）
4. 估算引擎根据基金类型选择策略，计算预计收益
5. 如需 AI 解读，后端携带组合上下文调 AI API
6. AI 返回 JSON → 后端校验 → 前端渲染三层解读

### 服务端口

| 服务 | 端口 | 说明 |
|------|------|------|
| Node.js 应用 | 3000 | Express 后端 + 前端静态文件 |
| Python 数据服务 | 8000 | FastAPI + 新浪/东方财富公开行情 |

---

## 项目结构

```
fund-explainer/
├── apps/
│   ├── web/                  # uni-app H5 前端
│   │   └── src/
│   │       ├── pages/        # 13 个页面（首页/持仓/搜索/历史/AI设置 等）
│   │       ├── components/   # 14 个可复用组件
│   │       ├── stores/       # Pinia 状态管理（持仓/AI配置）
│   │       ├── api/          # HTTP 请求封装
│   │       └── utils/        # 工具函数（时间格式化等）
│   ├── server/               # Express 后端
│   │   └── src/
│   │       ├── routes/       # 10 个路由模块
│   │       ├── services/     # 21 个服务（估算引擎/AI/缓存/新闻 等）
│   │       ├── repositories/ # 数据访问层
│   │       ├── database/     # SQLite 表定义 & 种子数据
│   │       ├── middleware/   # 错误处理 / 请求日志
│   │       └── utils/        # 北京时间工具
│   └── data-service/         # Python FastAPI 数据服务
│       ├── services/         # 行情快照 / 历史数据
│       ├── adapters/         # 新浪财经 / 东方财富适配器
│       └── cache/            # 内存缓存
├── packages/
│   └── shared/               # 前后端共享 TypeScript 类型
├── docs/                     # 项目文档（架构/API/数据源/决策 等）
├── Dockerfile                # Node.js 应用容器镜像
├── docker-compose.yml        # 多服务编排
└── .env.example              # 环境变量模板
```

---

## 后端 API 总览

| 路由 | 主要端点 | 说明 |
|------|---------|------|
| `/api/portfolio` | `POST /calculate` | 组合收益计算 |
| `/api/analysis` | `POST /portfolio` | AI/规则持仓解读 |
| `/api/funds` | `GET /search` | 基金搜索 |
| `/api/holdings` | `GET/POST/DELETE` | 持仓 CRUD |
| `/api/history` | `GET /portfolio` | 历史收益明细 |
| `/api/etf` | `GET /snapshots` | ETF 实时行情 |
| `/api/market` | `GET /breadth` | 市场温度（涨跌分布） |
| `/api/knowledge` | `GET /concepts` | 金融知识库 |
| `/api/news` | `GET /today` | 今日财经新闻 |
| `/api/system` | `GET /status` | 系统状态 |
| `/api/health` | `GET /` | 健康检查 |

---

## 数据库表

| 表名 | 说明 |
|------|------|
| `etf_funds` | 全市场 1412 只 ETF 基金信息 |
| `market_snapshots` | ETF 实时行情快照（涨跌幅/价格） |
| `etf_historical_data` | ETF 历史日线数据 |
| `holding_history` | 持仓操作记录（买入/赎回） |
| `demo_scenarios` | 演示场景数据 |
| `data_quality_logs` | 数据质量监控日志 |

---

## 环境要求

仅需 **Docker Desktop**（[免费下载](https://www.docker.com/products/docker-desktop/)），安装后无需额外配置 Node.js、Python 或任何依赖。

---

## 快速启动

### Docker 一键启动（推荐）

> **前提**：电脑已安装 [Docker Desktop](https://www.docker.com/products/docker-desktop/)（免费，个人用户无需付费）。

```bash
# 1. 克隆项目
git clone <你的仓库地址>
cd fund-explainer

# 2. 配置环境变量
cp .env.example .env
# 可选：编辑 .env 填入 AI_API_KEY 启用 AI 解读

# 3. 配置 Docker 镜像加速器（国内用户必做）
#    打开 Docker Desktop → Settings → Docker Engine，
#    在 registry-mirrors 中加入以下地址：
#    "https://hub.rat.dev"
#    "https://docker.m.daocloud.io"

# 4. 一键启动（首次构建约 5-10 分钟，后续秒启动）
docker compose up -d
```

浏览器打开 **http://localhost:3000** ，页面自动显示全市场约 1400+ 只 ETF 实时行情数据。

> 首次构建需要下载基础镜像和安装依赖，请耐心等待。看到终端输出 `Market data synced: XXXX success` 即表示数据就绪。

### Docker 缓存优化

Dockerfile 已按变更频率排列层序，后端代码在最后一层：

| 改动内容 | 重新构建时间 |
|---------|------------|
| 后端代码（services/routes 等） | ~2 秒（仅 COPY 源码） |
| 前端代码 | ~7 秒（重新 uni-app 构建） |
| 依赖变更（package.json） | ~2 分钟（重新 pnpm install） |

> 日常更新只需 `docker compose build app && docker compose up -d app`，**不要加 `--no-cache`**。

### 手动启动（开发者模式）

```bash
npm install -g pnpm
pnpm install
cp .env.example .env
pnpm dev
```

打开 `http://localhost:5173`。

---

## AI 解读配置（可选）

### 方式一：前端页面配置（推荐）

打开应用后，点击 **「AI 设置」**，即可在页面上直接配置：

- 选择 AI 提供商（DeepSeek / OpenAI / 智谱 / 通义千问 / Ollama / 自定义）
- 填入 API Key
- 开关 AI 解读

配置仅保存在浏览器 localStorage，无需编辑文件。前端配置优先级高于 `.env` 环境变量。

### 方式二：环境变量配置

在 `.env` 中配置：

```env
AI_ENABLED=true
AI_API_KEY=sk-xxxxxxxxxxxxxxxx
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-flash
```


未配置 AI 时，系统自动使用规则模板解读，所有功能完整可用。

---

## 公开行情数据（默认开启）

项目默认从 Python 数据服务获取真实行情，覆盖全市场约 1412 只 A 股 ETF。

`.env.example` 已默认配置：

```env
DATA_MODE=PUBLIC_NETWORK
PUBLIC_DATA_ENABLED=true
DATA_SERVICE_URL=http://localhost:8000
PUBLIC_DATA_TIMEOUT_MS=30000
```

数据来源为新浪财经和东方财富免费延迟行情（约 15-30 分钟延迟）。获取失败时自动回退到 Demo 模式。

---

## 核心设计

### ETF 估算引擎（策略模式）

ETF 持有底层资产但无法直接获取成分股权重，估算引擎根据基金类型选择策略：

| 策略 | 适用场景 | 置信度 |
|------|---------|--------|
| ETF 净值跟踪 | 跟踪相同指数的 ETF 间互相映射涨跌幅 | HIGH |
| 同类 ETF 映射 | 同行业/同板块 ETF 的涨跌幅作为近似 | MEDIUM |
| 基准指数映射 | 使用跟踪指数的公开涨跌幅 | LOW |
| 不支持 | 无法找到任何参照 | UNSUPPORTED |

### AI 解读缓存机制

基于持仓签名（`fundCode + amount + estimatedReturn`）做增量缓存：

- **相同持仓** → 直接返回缓存结果，不调 API
- **收益变化** → 签名自动变化 → 触发新的 AI 分析
- **页面切换** → 签名不变 → 不重复生成，不消耗 API 额度

### 数据降级策略

```
公开网络数据获取 → 成功 → 展示真实数据
                  → 失败 → 自动降级为 Demo 模式（页面标注）
```

---

## 测试

```bash
pnpm test           # 后端 + 前端测试
pnpm test:server    # 后端测试（估算引擎、API、集成测试）
pnpm test:web       # 前端测试
pnpm test:data      # Python 数据服务测试
pnpm typecheck      # TypeScript 类型检查
```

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
- **基金列表**：东方财富全市场 ETF 数据（共约 1412 只）
- **财经新闻**：东方财富快讯 + AI 相关性过滤
- 所有数据均为免费公开数据，不具备交易所授权或 Level-2 实时行情

---

## 相关文档

| 文档 | 说明 |
|------|------|
| [PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) | 项目背景与目标 |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 系统架构详解 |
| [API.md](docs/API.md) | 接口文档 |
| [DATA_SOURCES.md](docs/DATA_SOURCES.md) | 数据来源详情 |
| [DECISIONS.md](docs/DECISIONS.md) | 技术决策记录 |
| [DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | 演示指南 |

---

## 常见问题

### Q: Docker 构建时下载镜像很慢或失败？

国内网络可能无法直接访问 Docker Hub。在 Docker Desktop → Settings → Docker Engine 中配置镜像加速器：

```json
"registry-mirrors": [
  "https://hub.rat.dev",
  "https://docker.m.daocloud.io"
]
```

点击 Apply & Restart 后重试。

### Q: 容器启动后页面没有数据？

观察终端输出，等待出现 `Market data synced: XXXX success` 后再刷新页面。首次启动需要从东方财富抓取约 1400 只 ETF 的行情数据，约需 30-60 秒。

### Q: 端口被占用 (3000/8000)？

```bash
docker compose down   # 先停掉旧容器
# 检查占用端口的进程：netstat -ano | findstr :3000
```

### Q: 如何重置数据库？

```bash
docker compose down -v   # 删除容器 + 数据卷
# 或手动删除：del apps\server\data\fund-explainer.db
docker compose up -d      # 重新启动，自动重建数据库
```

### Q: 如何停止服务？

```bash
docker compose down
```

### Q: Docker Desktop 退出后如何重新启动？

打开 Docker Desktop → Containers → 找到 traeproject → 点 ▶ 启动，或终端执行：

```bash
cd fund-explainer
docker compose up -d
```
## 图片演示
<img width="2928" height="1576" alt="image" src="https://github.com/user-attachments/assets/9695d34f-ad85-426c-a62d-13671247f70e" />
<img width="2928" height="1576" alt="image" src="https://github.com/user-attachments/assets/2c20739c-67b5-4a2c-8db9-a1e2576453e8" />
<img width="2928" height="1576" alt="image" src="https://github.com/user-attachments/assets/fc31a4a2-8015-44d4-be2a-3e663d9a1876" />
<img width="2928" height="1576" alt="image" src="https://github.com/user-attachments/assets/f98fc46b-9dc9-4795-a8b9-9f9a3c958f84" />
<img width="2928" height="1576" alt="image" src="https://github.com/user-attachments/assets/ff8e14c3-f6b5-47d5-a429-996218f8453b" />
<img width="2928" height="1576" alt="image" src="https://github.com/user-attachments/assets/dcd4386b-1bd1-41b9-a907-2fef8c6352d5" />

数据来自公开网络，侵删
