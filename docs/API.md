# API 接口文档

## 统一响应格式

所有接口返回标准 `ApiResponse<T>` 结构：

```typescript
interface ApiResponse<T> {
  success: boolean;   // 请求是否成功
  data: T;            // 业务数据（失败时为 null）
  message: string;    // 提示信息
  timestamp: string;  // ISO 时间戳
}
```

## 错误响应

失败响应包含 `errorCode`：

```json
{
  "success": false,
  "errorCode": "ERROR_CODE",
  "message": "错误描述",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

错误码说明：

| errorCode | 说明 |
|-----------|------|
| `INVALID_INPUT` | 请求参数校验失败 |
| `INVALID_QUERY` | 查询参数校验失败 |
| `FUND_NOT_FOUND` | 基金代码不存在 |
| `CALCULATION_ERROR` | 组合计算失败（如持仓为空、金额非法） |
| `NOT_FOUND` | API 路径不存在 |

---

## 系统接口

### GET /api/health

健康检查接口，返回服务运行状态。

**请求参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| detail | string | 否 | 设为 "true" 或 "1" 获取详细状态信息（含 uptime、内存等） |

**响应示例（基础）**：

```json
{
  "success": true,
  "data": {
    "service": "fund-explainer-server",
    "status": "ok",
    "version": "0.1.0",
    "environment": "development"
  },
  "message": "Server is healthy",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

---

### GET /api/system/data-status

返回当前数据模式和来源信息。

**请求参数**：无

**响应示例**：

```json
{
  "success": true,
  "data": {
    "dataMode": "DEMO",
    "sourceDescription": "当前全部使用演示数据，不代表实时行情。",
    "demoDate": "2026-07-14",
    "dataTimestamp": "2026-07-14T09:06:29.265Z",
    "isMock": true,
    "hasRealDataSource": false
  },
  "message": "Data status retrieved",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

**字段说明**：

| 字段 | 类型 | 说明 |
|------|------|------|
| dataMode | `"DEMO"` \| `"PUBLIC_NETWORK"` \| `"AUTHORIZED_REALTIME"` | 数据模式 |
| sourceDescription | string | 数据来源说明 |
| demoDate | string | 演示数据日期 |
| dataTimestamp | string | 数据更新时间 |
| isMock | boolean | 是否使用 Mock 数据 |
| hasRealDataSource | boolean | 是否配置了真实数据源 |

---

### GET /api/system/demo-scenario

返回默认演示场景（预置组合）。

**请求参数**：无

**响应示例**：

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "默认演示组合",
    "description": "预置演示持仓组合，含正负收益基金",
    "demoDate": "2026-07-14",
    "holdings": [
      { "fundCode": "DEMO001", "amount": 10000 },
      { "fundCode": "DEMO006", "amount": 5000 },
      { "fundCode": "DEMO007", "amount": 8000 },
      { "fundCode": "DEMO011", "amount": 5000 }
    ],
    "enabled": true
  },
  "message": "Demo scenario retrieved",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

如果无演示场景，`data` 为 `null`。

---

## 基金接口

### GET /api/funds/search?keyword=

按关键词模糊搜索基金，支持名称、代码、指数名称和行业。

**请求参数**：

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| keyword | string | 否 | 搜索关键词，为空时返回全部示例基金 |

**校验规则**：
- keyword 为可选参数
- 返回数量最多 20 条

**响应示例**：

```json
{
  "success": true,
  "data": [
    {
      "code": "DEMO001",
      "name": "沪深300指数基金",
      "type": "INDEX",
      "trackingIndexCode": "000300",
      "trackingIndexName": "沪深300",
      "industry": "宽基指数",
      "supportLevel": "SUPPORTED",
      "estimateConfidence": "HIGH",
      "explanationConfidence": "HIGH",
      "experimentFlag": false
    }
  ],
  "message": "Found 1 funds",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

搜索示例：
- `GET /api/funds/search` → 返回全部示例基金
- `GET /api/funds/search?keyword=300` → 返回沪深300相关基金
- `GET /api/funds/search?keyword=半导体` → 返回行业为半导体的基金
- `GET /api/funds/search?keyword=DEMO001` → 返回代码匹配的基金

---

### GET /api/funds/:code

获取单只基金详情。

**路径参数**：

| 参数 | 类型 | 说明 |
|------|------|------|
| code | string | 基金代码（如 DEMO001） |

**响应示例**：

```json
{
  "success": true,
  "data": {
    "code": "DEMO001",
    "name": "沪深300指数基金",
    "type": "INDEX",
    "market": "A_SHARE",
    "industry": "宽基指数",
    "trackingIndexCode": "000300",
    "trackingIndexName": "沪深300",
    "targetEtfCode": "510300",
    "targetEtfName": "华泰柏瑞沪深300ETF",
    "sourceName": "演示数据",
    "sourceDescription": "演示数据·仅供参考",
    "supportLevel": "SUPPORTED",
    "estimateConfidence": "HIGH",
    "explanationConfidence": "HIGH",
    "experimentFlag": false,
    "trackingCoefficient": 0.99,
    "trackingErrorAdjustment": null,
    "fxAdjustment": null,
    "rangeMin": null,
    "rangeMax": null,
    "oneLiner": "沪深300今日小幅上涨，重仓金融和消费板块带动明显。",
    "evidence": ["沪深300指数涨0.52%", "金融板块贡献约35%涨幅", ...],
    "professionalNote": "沪深300指数由沪深市场中规模大...",
    "limitations": "盘中估算非正式净值...",
    "createdAt": "2026-07-14T09:00:00.000Z",
    "updatedAt": "2026-07-14T09:00:00.000Z"
  },
  "message": "Fund detail retrieved",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

**错误响应（404）**：

```json
{
  "success": false,
  "errorCode": "FUND_NOT_FOUND",
  "message": "Fund XXXXXX not found",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

---

### GET /api/funds/:code/estimate

获取基金估算涨跌幅，根据数据库中的行情快照和基金跟踪参数动态计算。

**路径参数**：

| 参数 | 类型 | 说明 |
|------|------|------|
| code | string | 基金代码 |

**计算逻辑**：

```
estimatedChangePercent = 指数涨跌幅 × trackingCoefficient × fxAdjustment
```

- 高可信度（HIGH）：精确返回计算结果
- 低可信度（LOW）：额外返回 `estimateRange`（区间估算），`degradationReason` 说明降级原因
- 无行情数据时：返回 `degradationReason: "暂无行情数据"`

**响应示例**：

```json
{
  "success": true,
  "data": {
    "fundCode": "DEMO001",
    "estimatedChangePercent": 0.5148,
    "estimatedNav": null,
    "estimateRange": null,
    "estimateConfidence": "HIGH",
    "explanationConfidence": "HIGH",
    "dataTimestamp": "2026-07-14T14:30:00.000Z",
    "sourceDescription": "演示数据·仅供参考",
    "isMock": true,
    "degradationReason": null
  },
  "message": "Fund estimate retrieved",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

---

## 组合接口

### POST /api/portfolio/calculate

计算组合预计收益。

**请求体**：

```json
{
  "mode": "SIMULATION",
  "holdings": [
    { "fundCode": "DEMO001", "amount": 10000 },
    { "fundCode": "DEMO006", "amount": 5000 }
  ]
}
```

**字段说明**：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| mode | `"SIMULATION"` \| `"REAL"` | 是 | 持仓模式 |
| holdings | array | 是 | 持仓列表，1-20 项 |
| holdings[].fundCode | string | 是 | 基金代码，不能为空 |
| holdings[].amount | number | 是 | 持有金额，> 0 且 ≤ 100,000,000 |

**计算口径**：

```
单只基金预计收益 = 持有金额 × 估算涨跌幅
组合预计收益 = Σ(各基金预计收益)
组合预计涨跌比例 = 组合预计收益 ÷ 总持有金额
```

**响应示例**：

```json
{
  "success": true,
  "data": {
    "totalAmount": 15000,
    "estimatedReturnAmount": 192.03,
    "estimatedChangePercent": 0.0128,
    "contributions": [
      {
        "fundCode": "DEMO006",
        "fundName": "半导体ETF联接基金",
        "amount": 5000,
        "estimatedPnL": 139.1,
        "estimatedReturn": 0.0278,
        "contributionRate": 0.7242,
        "rank": 1,
        "holdingWeight": 0.3333,
        "estimateConfidence": "HIGH",
        "supportLevel": "SUPPORTED"
      },
      {
        "fundCode": "DEMO001",
        "fundName": "沪深300指数基金",
        "amount": 10000,
        "estimatedPnL": 51.48,
        "estimatedReturn": 0.0052,
        "contributionRate": 0.268,
        "rank": 2,
        "holdingWeight": 0.6667,
        "estimateConfidence": "HIGH",
        "supportLevel": "SUPPORTED"
      }
    ],
    "holdingWeights": [
      { "fundCode": "DEMO001", "weight": 0.6667 },
      { "fundCode": "DEMO006", "weight": 0.3333 }
    ],
    "topGainer": {
      "fundCode": "DEMO006",
      "fundName": "半导体ETF联接基金",
      "estimatedPnL": 139.1,
      ...
    },
    "topLoser": null,
    "dataTimestamp": "2026-07-14T09:06:29.265Z",
    "dataMode": "DEMO"
  },
  "message": "Portfolio calculated",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```

**字段说明**：

| 字段 | 类型 | 说明 |
|------|------|------|
| totalAmount | number | 总持有金额 |
| estimatedReturnAmount | number | 组合预计收益金额 |
| estimatedChangePercent | number | 组合预计涨跌比例 |
| contributions | array | 各基金贡献明细（按收益绝对值降序） |
| contributions[].estimatedPnL | number | 该基金预计收益金额 |
| contributions[].estimatedReturn | number | 该基金预估计涨跌幅 |
| contributions[].contributionRate | number | 收益贡献占比（绝对值） |
| contributions[].holdingWeight | number | 持仓权重 |
| contributions[].rank | number | 贡献排名 |
| holdingWeights | array | 持仓权重列表 |
| topGainer | object \| null | 最大盈利来源（无盈利时为 null） |
| topLoser | object \| null | 最大亏损来源（无亏损时为 null） |
| dataMode | string | 数据模式（当前为 "DEMO"） |

**错误响应示例**：

```json
// 持仓为空
{
  "success": false,
  "errorCode": "CALCULATION_ERROR",
  "message": "持仓列表不能为空",
  "timestamp": "2026-07-14T09:06:29.265Z"
}

// 基金不存在
{
  "success": false,
  "errorCode": "CALCULATION_ERROR",
  "message": "基金 XXXXXX 不存在",
  "timestamp": "2026-07-14T09:06:29.265Z"
}

// 金额非法
{
  "success": false,
  "errorCode": "CALCULATION_ERROR",
  "message": "基金 DEMO001 金额必须大于0",
  "timestamp": "2026-07-14T09:06:29.265Z"
}

// 参数校验失败
{
  "success": false,
  "errorCode": "INVALID_INPUT",
  "message": "持仓列表不能为空; mode 必须为 SIMULATION 或 REAL",
  "timestamp": "2026-07-14T09:06:29.265Z"
}
```
