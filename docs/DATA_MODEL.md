# 数据模型

## 数据库方案

使用 SQLite (better-sqlite3) 作为演示数据库，数据库文件位于 `apps/server/data/fund-explainer.db`（已加入 `.gitignore`）。

当前阶段创建三张表，不创建用户表。

---

## funds（基金主数据）

| 列名 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | INTEGER PK | 是 | 自增主键 |
| code | TEXT UNIQUE | 是 | 基金代码（如 DEMO001） |
| name | TEXT | 是 | 基金名称 |
| fund_type | TEXT | 是 | 基金类型（INDEX/QDII/STOCK等） |
| tracking_index_code | TEXT | 否 | 跟踪指数代码 |
| tracking_index_name | TEXT | 否 | 跟踪指数名称 |
| target_etf_code | TEXT | 否 | 目标ETF代码 |
| target_etf_name | TEXT | 否 | 目标ETF名称 |
| market | TEXT | 是 | 市场（A_SHARE/HK/US） |
| industry | TEXT | 是 | 行业分类 |
| support_level | TEXT | 是 | 支持级别（SUPPORTED/DIRECTION_ONLY/EXPERIMENTAL/UNSUPPORTED） |
| estimate_confidence | TEXT | 是 | 估算可信度（HIGH/MEDIUM/LOW/UNSUPPORTED） |
| explanation_confidence | TEXT | 是 | 解释可信度（HIGH/MEDIUM/LOW） |
| experiment_flag | INTEGER | 是 | 是否实验性功能（0/1） |
| source_name | TEXT | 是 | 数据来源名称 |
| source_description | TEXT | 是 | 数据来源说明 |
| tracking_coefficient | REAL | 否 | 跟踪系数 |
| tracking_error_adjustment | REAL | 否 | 跟踪误差调整 |
| fx_adjustment | REAL | 否 | 汇率调整系数（QDII用） |
| range_min | REAL | 否 | 估算区间下限（LOW可信度用） |
| range_max | REAL | 否 | 估算区间上限（LOW可信度用） |
| one_liner | TEXT | 是 | 一句话解读 |
| evidence | TEXT | 是 | 数字依据（JSON数组） |
| professional_note | TEXT | 是 | 专业说明 |
| limitations | TEXT | 是 | 局限提示 |
| created_at | TEXT | 是 | 创建时间（ISO） |
| updated_at | TEXT | 是 | 更新时间（ISO） |

**演示数据**：当前包含 12 只演示基金，覆盖沪深300、中证500、中证1000、科创50、创业板、半导体、新能源、消费、医药、红利、恒生科技、纳斯达克100。

---

## market_snapshots（市场行情快照）

| 列名 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | INTEGER PK | 是 | 自增主键 |
| symbol | TEXT | 是 | 行情代码（如 000300） |
| symbol_name | TEXT | 是 | 行情名称（如 沪深300） |
| symbol_type | TEXT | 是 | 行情类型（INDEX） |
| change_percent | REAL | 是 | 涨跌幅（百分比，如 0.52 表示 +0.52%） |
| price | REAL | 是 | 当前价格（演示用固定值） |
| data_timestamp | TEXT | 是 | 行情数据时间 |
| source_name | TEXT | 是 | 数据来源 |
| is_mock | INTEGER | 是 | 是否 Mock 数据（1=是，0=否） |
| created_at | TEXT | 是 | 创建时间 |

**与 funds 的关系**：funds.tracking_index_code 对应 market_snapshots.symbol，基金估算时通过关联行情计算涨跌幅。

---

## demo_scenarios（演示场景）

| 列名 | 类型 | 必填 | 说明 |
|------|------|------|------|
| id | INTEGER PK | 是 | 自增主键 |
| name | TEXT | 是 | 场景名称 |
| description | TEXT | 是 | 场景描述 |
| demo_date | TEXT | 是 | 演示日期 |
| holdings_json | TEXT | 是 | 持仓JSON（`[{"fundCode":"DEMO001","amount":10000}]`） |
| enabled | INTEGER | 是 | 是否启用（0/1） |
| created_at | TEXT | 是 | 创建时间 |
| updated_at | TEXT | 是 | 更新时间 |

**当前数据**：1 条默认演示组合，包含沪深300（10000元）、半导体（5000元）、新能源（8000元）、恒生科技（5000元），同时包含正收益和负收益。

---

## 未创建的表

本阶段不创建以下表（后续阶段规划）：

- `users`（用户表）
- `holdings`（持仓表 — 持仓数据保存在前端本地存储）
- `nav_history`（净值历史）
- `calibration`（估算校准数据）

---

## TypeScript 类型映射

数据访问层（Repository）负责将 SQLite 的 snake_case 字段映射为 TypeScript 的 camelCase 类型，所有类型定义在 `packages/shared/src/index.ts`：

| 共享类型 | 对应表 | 说明 |
|----------|--------|------|
| `FundSearchResult` | funds | 基金搜索/列表项（精简字段） |
| `FundDetail` | funds | 基金详情（完整字段） |
| `FundEstimate` | funds + market_snapshots | 基金估算结果（计算产物） |
| `MarketSnapshot` | market_snapshots | 行情快照 |
| `DemoScenario` | demo_scenarios | 演示场景 |
| `DataStatus` | — | 数据状态（计算产物） |
| `PortfolioCalculationResult` | — | 组合计算结果（计算产物） |

前端本地保存的结构（存在 uni.storage 中）：

```typescript
interface HoldingItem {
  fundCode: string;
  amount: number;
  mode: HoldingMode;
}
```
