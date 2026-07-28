# 系统流程

## ASCII 架构总览

```
┌──────────────────────────────────────────────────────────────────┐
│                        用户 (浏览器/微信)                          │
└────────────────────────────┬─────────────────────────────────────┘
                             │ HTTP (REST API)
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│                    H5 前端 (uni-app Vue 3)                        │
│  ┌────────────┐  ┌──────────────┐  ┌─────────────────────────┐  │
│  │ 页面层     │  │ ApiClient    │  │ Pinia Store             │  │
│  │ 8 个页面   │──│ 统一请求模块  │──│ (fundCode/amount/mode)   │  │
│  └────────────┘  └──────────────┘  └─────────────────────────┘  │
│        │ 仅保存元数据到 localStorage                              │
└────────┼─────────────────────────────────────────────────────────┘
         │ REST API (JSON)
         ▼
┌──────────────────────────────────────────────────────────────────┐
│                   Node API (Express + TypeScript)                 │
│  ┌───────────────────────────────────────────────────────────┐   │
│  │ 路由层 (routes/)                                            │   │
│  │ health → funds → portfolio → analysis → system             │   │
│  └───────────────────┬───────────────────────────────────────┘   │
│  ┌───────────────────▼───────────────────────────────────────┐   │
│  │ 服务层 (services/)                                          │   │
│  │ ┌──────────────┐ ┌────────────────┐ ┌──────────────────┐ │   │
│  │ │ FundService  │ │ EstimateEngine │ │ PortfolioService │ │   │
│  │ │ (搜索/详情)   │ │ (4种策略选择)   │ │ (组合收益计算)    │ │   │
│  │ └──────────────┘ └────────────────┘ └──────────────────┘ │   │
│  │ ┌──────────────────────────────────────────────────────┐   │   │
│  │ │ AnalysisService                                       │   │   │
│  │ │ ├── AI 解读 (OpenAI API → validate → safety → cache) │   │   │
│  │ │ └── 规则解读 (RuleBasedAnalysisService, 5种场景)      │   │   │
│  │ └──────────────────────────────────────────────────────┘   │   │
│  │ ┌──────────────────────────────────────────────────────┐   │   │
│  │ │ MarketSnapshotSyncService (数据模式切换/刷新/回退)     │   │   │
│  │ │ ├── DemoMarketDataProvider (SQLite 演示数据)         │   │   │
│  │ │ └── PublicNetworkMarketDataProvider (Python 数据服务) │   │   │
│  │ └──────────────────────────────────────────────────────┘   │   │
│  └───────────────────┬───────────────────────────────────────┘   │
│  ┌───────────────────▼───────────────────────────────────────┐   │
│  │ 数据访问层 (repositories/)                                  │   │
│  │ FundRepo / MarketSnapshotRepo / DemoScenarioRepo           │   │
│  └───────────────────┬───────────────────────────────────────┘   │
│  ┌───────────────────▼───────────────────────────────────────┐   │
│  │ SQLite 数据库 (better-sqlite3, WAL模式)                    │   │
│  │ funds / market_snapshots / demo_scenarios                  │   │
│  └───────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────┘
                             │ HTTP (JSON)
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│           Python AKShare 数据服务 (FastAPI, 端口 8000)            │
│  ┌──────────────────┐  ┌──────────────────────────────────────┐  │
│  │ /health          │  │ /v1/market/snapshots                  │  │
│  │                  │  │ ├── INDEX: 000300/000905/399006/...  │  │
│  │                  │  │ └── ETF:   588000/159995/516160/...  │  │
│  └──────────────────┘  └──────────────┬───────────────────────┘  │
│                                       │                           │
│                          ┌────────────▼───────────────────────┐  │
│                          │ akshare_adapter                     │  │
│                          │ fetch_index_snapshot()              │  │
│                          │ fetch_etf_snapshot()                │  │
│                          └────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
                             │
                             ▼
                   AKShare (公开网络数据源)

──────────────────────────────────────────────────────────────────
  数据流向：
  1. H5 → HTTP 请求 → Express 路由
  2. Express → Service 层处理（查询 DB / 调用估算引擎 / 计算组合）
  3. DEMO 模式：Repository → SQLite（演示数据）
  4. PUBLIC_NETWORK 模式：PublicNetworkMarketDataProvider → HTTP → Python AKShare → 返回快照 → 写入 SQLite
  5. Service → 组装结果 → JSON 响应 → H5 Display
──────────────────────────────────────────────────────────────────
```

---

## 数据流分步说明

### Step 1：用户交互 → 前端请求

用户在 H5 页面执行操作（搜索基金 / 添加持仓 / 查看收益 / 刷新数据），前端通过 `ApiClient` 统一请求模块发起 HTTP 请求。请求仅携带必要参数（基金代码、持有金额），不发送用户个人信息。

### Step 2：Express 路由接收

路由层（`routes/`）接收请求，经 Zod 校验（`schemas/`）后，将合法参数转交服务层。非法参数返回 400 错误。

### Step 3：服务层处理

**基金查询**：`FundService` → `FundRepository` → SQLite 模糊搜索，返回匹配基金列表。

**基金估算**：`FundService` → `EstimateEngine` 选择策略 → 从 `MarketSnapshotRepository` 获取行情快照 → 计算估算涨跌幅、方向、可信度。

**组合计算**：`PortfolioService` 遍历持仓 → 逐一获取估算 → 汇总总收益 → 计算贡献排名 → 评估组合可信度 → 返回完整结果。

**持仓解读**：`AnalysisService` 先调用 `PortfolioService` 计算组合 → 构建分析上下文 → 按优先级尝试 AI 解读 → 失败或未配置则回退规则解读。

### Step 4：数据获取（双模式）

**DEMO 模式**：`DemoMarketDataProvider` 直接从 SQLite `market_snapshots` 表读取预设行情数据。

**PUBLIC_NETWORK 模式**：`PublicNetworkMarketDataProvider` 向 Python 数据服务发起 HTTP 请求，获取实时公开行情快照，写入 SQLite 后返回。

### Step 5：前端渲染

前端接收 JSON 响应，通过 Pinia Store 更新状态，组件按数据驱动渲染：收益概览（PortfolioSummaryCard）、贡献列表（FundContributionCard）、三层解读（ExplanationSection）、可信度标识（ConfidenceBadge）。

---

## Mermaid 流程图

### 架构总览

```mermaid
flowchart TD
    subgraph 前端
        A[H5 移动端<br/>uni-app Vue 3]
    end

    subgraph 后端
        B[Express 路由层<br/>routes/]
        C[Zod 校验<br/>schemas/]
    end

    subgraph 业务逻辑
        D1[FundService<br/>搜索/详情/估算]
        D2[EstimateEngine<br/>4种估算策略]
        D3[PortfolioService<br/>组合收益计算]
        D4[AnalysisService<br/>AI/规则解读]
    end

    subgraph 数据提供
        E1[DemoMarketDataProvider<br/>SQLite演示数据]
        E2[PublicNetworkMarketDataProvider<br/>Python数据服务]
        E3[MarketSnapshotSyncService<br/>数据模式切换/刷新]
    end

    subgraph 数据层
        F[SQLite<br/>funds / market_snapshots / demo_scenarios]
    end

    subgraph 外部数据源
        G[Python FastAPI<br/>AKShare]
        H[OpenAI API<br/>可选]
    end

    A --> B --> C
    C --> D1
    C --> D2
    C --> D3
    C --> D4
    D1 --> D2
    D2 --> E1
    D2 --> E2
    D3 --> D1
    D3 --> D2
    D4 --> D3
    D4 --> H
    E3 --> E1
    E3 --> E2
    E1 --> F
    E2 --> G
    E2 --> F
    F --> E1
```

### 组合计算时序图

```mermaid
sequenceDiagram
    participant 前端 as H5 前端
    participant 路由 as Express 路由
    participant 组合 as PortfolioService
    participant 基金 as FundService
    participant 估算 as EstimateEngine
    participant DB as SQLite

    前端->>路由: POST /api/portfolio/calculate
    路由->>路由: Zod 校验 holdings
    alt 校验失败
        路由-->>前端: 400 INVALID_INPUT
    end
    路由->>组合: calculate(request)

    loop 每只基金
        组合->>基金: getEstimate(fundCode)
        基金->>DB: findById(code)
        DB-->>基金: FundDetail
        基金->>DB: findBySymbols([trackingIndexCode, targetEtfCode])
        DB-->>基金: MarketSnapshot[]
        基金->>估算: estimate(fund, indexSnapshot, etfSnapshot)
        估算->>估算: select(fund) → 选择策略
        估算->>估算: freshnessService.check(snapshot)
        估算->>估算: confidenceService.assess(fund, snapshot, freshness)
        估算->>估算: strategy.estimate(input)
        估算-->>基金: FundEstimate
        基金-->>组合: FundEstimate
    end

    组合->>组合: 汇总 totalAmount / estimatedReturnAmount
    组合->>组合: 排序 contributions / 计算 contributionRate
    组合->>组合: calcPortfolioConfidence(highRatio, highMediumRatio)
    组合-->>路由: PortfolioCalculationResult
    路由-->>前端: JSON 响应
```

### 数据模式切换流程

```mermaid
flowchart TD
    A[启动后端] --> B{读取 .env<br/>DATA_MODE?}
    
    B -->|DEMO| C[DemoMarketDataProvider]
    B -->|PUBLIC_NETWORK| D{PUBLIC_DATA_ENABLED<br/>== true?}
    
    D -->|否| E[回退 DEMO<br/>fallbackReason: PUBLIC_DATA_ENABLED is false]
    D -->|是| F[PublicNetworkMarketDataProvider]
    
    C --> G[从 SQLite 读取演示行情]
    E --> G
    
    F --> H[向 Python 数据服务请求]
    H --> I{请求成功?}
    
    I -->|是, snapshots 非空| J[写入 SQLite<br/>返回 PUBLIC_NETWORK 数据]
    I -->|否或超时| K{PUBLIC_DATA_FALLBACK_TO_DEMO?}
    
    K -->|true| L[回退 DEMO_FALLBACK<br/>fallbackReason: 无法获取公开网络数据]
    K -->|false| M[抛出错误]
    
    L --> G
    G --> N[返回组合计算结果]
    J --> N
```

### AI 分析及降级流程

```mermaid
flowchart TD
    A[POST /api/analysis/portfolio] --> B[PortfolioService.calculate]
    B --> C[AnalysisContextBuilder.build]
    C --> D{持仓是否全部<br/>UNSUPPORTED?}
    
    D -->|是| E[RuleBasedAnalysisService.generate<br/>返回规则解读]
    D -->|否| F{AI_ENABLED == true<br/>且有密钥?}
    
    F -->|否| E
    F -->|是| G[检查缓存<br/>AnalysisCacheService]
    
    G --> H{缓存命中?}
    H -->|是| I[返回缓存结果]
    H -->|否| J[callAi<br/>发送 systemPrompt + userPrompt]
    
    J --> K{AI API 响应?}
    K -->|超时| E
    K -->|4xx/5xx| E
    K -->|成功| L[解析 JSON 响应]
    
    L --> M{JSON 格式<br/>正确?}
    M -->|否| E
    M -->|是| N[validateAiOutput<br/>Zod 结构校验]
    
    N --> O{结构校验<br/>通过?}
    O -->|否| E
    O -->|是| P[safetyService.check<br/>安全检查]
    
    P --> Q{安全校验<br/>通过?}
    Q -->|否, 含投资建议| E
    Q -->|是| R[写入缓存<br/>返回 AI 解读结果]
    
    E --> S[返回给前端]
    I --> S
    R --> S
```
