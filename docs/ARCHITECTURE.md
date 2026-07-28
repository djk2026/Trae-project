# 系统架构

## 架构概览

```
┌─────────────────────┐
│  H5 / 微信小程序前端 │  ← uni-app + Vue 3 + TypeScript + Vite
├─────────────────────┤
│  Node.js 业务后端    │  ← Express + TypeScript + Zod
├─────────────────────┤
│  SQLite 演示数据库   │  ← better-sqlite3（funds / market_snapshots / demo_scenarios）
├─────────────────────┤
│  基金数据 Provider   │  ← 规划中
│  行情数据 Provider   │  ← 规划中
│  估算引擎           │  ← 规划中
│  AI 解释服务         │  ← 规划中
└─────────────────────┘
```

## 当前实现（阶段3）

```
┌──────────────────────────────────────────────────────┐
│  H5 前端 (apps/web)                                  │
│  - uni-app + Vue 3 + TypeScript + Vite               │
│  - 8 个页面 + 11 个组件                               │
│  - ApiClient 统一请求模块（环境变量配置）               │
│  - Pinia 状态管理（仅保存 fundCode/amount/mode）       │
│  - 规则解读服务（interpreter.ts）                      │
│  - 本地存储适配层（storage.ts）                        │
├──────────────────────────────────────────────────────┤
│  Node.js 后端 (apps/server)                          │
│  ┌────────────────────────────────────────────────┐  │
│  │ 路由层 (routes/)                                │  │
│  │  - health / system / funds / portfolio          │  │
│  ├────────────────────────────────────────────────┤  │
│  │ 业务逻辑层 (services/)                           │  │
│  │  - FundService    基金搜索/详情/估算              │  │
│  │  - EstimateEngine    策略选择 + 调度              │  │
│  │  ├─ IndexFundEstimateStrategy 被动指数基金        │  │
│  │  ├─ EtfFeederEstimateStrategy ETF联接基金         │  │
│  │  ├─ DirectionOnlyEstimateStrategy 方向参考        │  │
│  │  └─ UnsupportedEstimateStrategy 不支持基金        │  │
│  │  - ConfidenceService   可信度评估                 │  │
│  │  - MarketDataFreshnessService 行情新鲜度          │  │
│  │  - PortfolioService  组合收益计算（含覆盖率/置信度）│  │
│  │  - SystemService  数据状态/演示场景               │  │
│  ├────────────────────────────────────────────────┤  │
│  │ 数据访问层 (repositories/)                       │  │
│  │  - FundRepository                               │  │
│  │  - MarketSnapshotRepository                     │  │
│  │  - DemoScenarioRepository                       │  │
│  ├────────────────────────────────────────────────┤  │
│  │ 校验层 (schemas/)                                │  │
│  │  - Zod 校验（portfolio/estimate/search）          │  │
│  ├────────────────────────────────────────────────┤  │
│  │ 数据库层 (database/)                             │  │
│  │  - better-sqlite3 同步驱动                       │  │
│  │  - WAL 模式 + 外键约束                            │  │
│  │  - schema.ts：建表（含自动迁移）                   │  │
│  │  - seed.ts：种子数据（12基金+17行情+1场景）         │  │
│  │  - connection.ts：连接管理                        │  │
│  └────────────────────────────────────────────────┘  │
├──────────────────────────────────────────────────────┤
│  共享类型 (packages/shared)                           │
│  - ApiResponse<T> / ApiError                         │
│  - FundSearchResult / FundDetail / FundEstimate      │
│  - MarketSnapshot / DemoScenario / DataStatus        │
│  - HoldingInput / PortfolioCalculationRequest/Result │
│  - 13 个枚举（含 StrategyType/FreshnessStatus/PortfolioConfidence） │
│  - MODEL_VERSION = "demo-estimate-v1"                │
└──────────────────────────────────────────────────────┘
```

## 估算引擎（策略模式）

```
EstimateEngine.select(fund)
  ├── supportLevel === UNSUPPORTED → UnsupportedEstimateStrategy
  ├── supportLevel === DIRECTION_ONLY → DirectionOnlyEstimateStrategy
  ├── has targetEtfCode + targetEtfAllocation → EtfFeederEstimateStrategy
  └── 默认 → IndexFundEstimateStrategy
```

每个策略估算前先经：
1. MarketDataFreshnessService — 判断行情新鲜度（FRESH/STALE/MISSING）
2. ConfidenceService — 评估估算可信度（HIGH/MEDIUM/LOW/UNSUPPORTED）
   - 考虑：跟踪指数、行情数据、过期状态、跟踪误差、汇率、实验功能等

## 数据流

```
前端页面
  ↓ uni.request (ApiClient, VITE_API_BASE_URL)
Express 路由 (routes/)
  ↓ Zod 校验 (schemas/)
Service 业务逻辑 (services/)
  ↓ 查询/计算
Repository 数据访问 (repositories/)
  ↓ better-sqlite3
SQLite 数据库 (data/fund-explainer.db)
  ↓ 返回数据
Repository → Service → Route → 前端
```

前端本地仅保存 `fundCode`、`amount`、`mode`；基金主数据和收益计算全部由后端完成。

## 后端分层结构

```
src/
├── index.ts              # 入口，createApp() + 初始化/种子
├── database/
│   ├── connection.ts     # 数据库连接单例（getDb/closeDb）
│   ├── schema.ts         # DDL 建表（initDb）
│   └── seed.ts           # 种子数据（seedDatabase/resetDatabase）
├── repositories/
│   ├── fundRepository.ts          # 基金查询（search/findById/findAllCodes）
│   ├── marketSnapshotRepository.ts # 行情查询（findBySymbols）
│   └── demoScenarioRepository.ts  # 演示场景查询（getDefault）
├── services/
│   ├── fundService.ts      # 基金业务
│   ├── strategies.ts       # 估算策略（4种）
│   ├── estimateEngine.ts   # 策略选择与调度
│   ├── confidenceService.ts # 可信度评估
│   ├── freshnessService.ts # 行情新鲜度
│   ├── portfolioService.ts # 组合计算
│   └── systemService.ts    # 系统信息
├── routes/
│   ├── health.ts     # GET /api/health
│   ├── system.ts     # GET /api/system/*
│   ├── funds.ts      # GET /api/funds/*
│   ├── portfolio.ts  # POST /api/portfolio/calculate
│   └── api.ts        # 路由聚合
├── schemas/
│   └── portfolioSchema.ts  # Zod 校验模式
├── middleware/
│   └── errorHandler.ts     # 统一错误处理
└── __tests__/
    └── api.test.ts         # 25 个集成测试
```

## 技术原则

- **前后端分离**：前端不直接访问外部API，所有外部调用经后端代理
- **密钥安全**：AI Key、数据源Key等敏感信息仅存在于后端
- **类型安全**：前后端共享TypeScript类型，通过workspace引用
- **移动端优先**：H5前端优先适配移动端，桌面端内容居中最大宽度430px
- **独立可运行**：前端和后端可独立启动和开发
- **核心计算后端化**：收益计算、组合汇总、贡献排序等核心逻辑全部在后端完成，前端仅负责格式化和展示
- **分层架构**：路由 → Service → Repository → Database，职责清晰
- **同步SQLite驱动**：使用 better-sqlite3（同步API），简化代码，避免回调地狱，与 Express 的同步请求处理模型匹配

## 后续架构规划

### 阶段3：估算和组合计算引擎增强
- 净值估算算法优化
- 组合计算引擎增强

### 阶段4：AI 解释
- AI 解释服务（独立模块）
- AI 服务 Key 仅存于后端，前端不接触

### 阶段5：数据接入
- 基金数据 Provider（抽象层）
- 行情数据 Provider（抽象层）
- 支持 DEMO / PUBLIC_NETWORK / AUTHORIZED_REALTIME 三种模式
