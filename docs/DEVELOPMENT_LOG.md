# 开发日志

## 2026-07-14 - 阶段5：公开网络数据接入与双模式切换

### 完成内容

1. **Python 数据服务 (apps/data-service)**
   - FastAPI + Uvicorn 框架，端口8000
   - AKShare adapter：`stock_zh_index_spot_em`（A股指数行情）、`fund_etf_spot_em`（ETF行情）
   - GET /health、POST /v1/market/snapshots
   - Pydantic schemas + 内存缓存（120秒TTL）
   - 支持13个A股标的

2. **Node Provider 层 (apps/server)**
   - `MarketDataProvider` 接口（getSnapshots/getProviderStatus）
   - `DemoMarketDataProvider`：读取 SQLite
   - `PublicNetworkMarketDataProvider`：调用 Python 服务，8秒超时，失败回退Demo
   - `MarketSnapshotSyncService`：刷新+限流+upsert SQLite+状态标记

3. **数据模式**
   - DataMode 新增 `DEMO_FALLBACK`
   - `DATA_MODE` 环境变量切换 DEMO/PUBLIC_NETWORK
   - 公开数据失败时自动回退并标记 `fallbackReason`

4. **数据库扩展**
   - funds 表新增 market_symbol/market_symbol_type（自动迁移）
   - 10只A股基金配置真实指数/ETF映射
   - DEMO011（恒生科技）/DEMO012（纳斯达克）无映射，保持Demo

5. **API 更新**
   - POST /api/system/public-data/refresh（手动刷新，10秒限流）
   - GET /api/system/data-status 扩展12个字段（configuredMode/effectiveMode/publicDataEnabled/dataServiceHealthy/lastRefreshTime/fallbackReason等）

6. **测试**
   - Node Provider测试：6 tests（FakePublicDataProvider）
   - Python Mock测试：3 tests（mock AKShare adapter）
   - 总计：80 Node + 13 Web = 93 tests 通过

### 测试结果

| 测试项 | 结果 |
|--------|------|
| apps/server 类型检查 | 通过 |
| apps/server 测试 (80 tests) | 通过 |
| apps/web 类型检查 | 通过 |
| apps/web 测试 (13 tests) | 通过 |
| packages/shared 构建 | 通过 |

### 下一步

阶段6：联调、测试与部署

---

## 2026-07-14 - 阶段6：全链路联调、质量加固、部署配置和作品集交付

### 完成内容

1. **修复与检查**
   - 修复 typecheck 脚本（root package.json 中 typecheck:shared → typecheck）
   - 修复 Python 测试（test_health fixture参数顺序 + test_partial_failure mock逻辑）
   - 运行全量测试：118 tests（13 web + 80 server + 25 integration + 3 python old → 13 web + 105 server + 3 python）
   - 类型检查：shared + web + server 全部通过
   - 构建：shared + web + server 全部通过

2. **数据模式展示修复**
   - 前端 store 新增 dataStatus/fetchDataStatus/dataModeLabel/dataSourceText
   - 硬编码"演示模式"替换为动态数据模式标签（DEMO/公开网络数据/演示数据回退）
   - 持仓页元数据区域新增数据模式标签
   - 底部提示动态显示数据来源说明和数据时间

3. **Demo 模式加固**
   - 后端新增 POST /api/system/demo-scenario/reset 恢复演示组合
   - 前端新增"恢复默认演示组合"按钮（空状态 + 持仓管理）
   - "快速模拟体验"调用 restoreDemoScenario() 自动加载演示组合
   - watch(holdings, deep) 增加 100ms 防抖，避免排序触发额外请求
   - 刷新操作区分成功/失败 Toast

4. **Docker 部署**
   - apps/web/Dockerfile：node:20-alpine builder → nginx:alpine，SPA路由
   - apps/server/Dockerfile：两阶段构建，better-sqlite3原生编译
   - apps/data-service/Dockerfile：python:3.11-slim + requirements
   - docker-compose.yml：web + server + data-service + 持久化Volume + 健康检查

5. **CI（GitHub Actions）**
   - 触发：push/PR to main，concurrency取消重复运行
   - test-node：typecheck + test + build
   - test-web：typecheck + test
   - test-python：pytest
   - build-shared：tsc
   - 不调用真实 AKShare 和真实 AI

6. **集成测试**
   - 25 个集成测试覆盖17个场景：健康检查/基金搜索/基金估算/组合计算/计算覆盖率/低可信度降级/AI规则降级/公开数据标记/手动刷新/本地持仓恢复/无持仓状态/全不支持基金/非法参数/404/数据库初始化/恢复演示组合/数据模式标记

7. **文档完善**
   - docs/DEMO_GUIDE.md：演示指南（访问方式/体验流程/模式切换/故障处理）
   - docs/PORTFOLIO_CASE_STUDY.md：作品集案例（12章节，无虚构数据）
   - docs/SYSTEM_FLOW.md：系统流程（ASCII架构图 + 4个Mermaid图）
   - README.md：完整重写（项目简介/技术栈/架构/快速启动/Docker/数据库/Demo/公开数据/AI/测试/部署/数据源/限制/边界/风险提示/文档索引）

8. **环境变量完善**
   - .env.example 包含：前端API地址/Node端口/SQLite路径/数据模式/Python服务地址/公开数据开关/Demo回退开关/AI开关和配置
   - 启动时检查必要环境变量，缺失非必要配置使用安全默认值

### 测试结果

| 测试项 | 结果 |
|--------|------|
| packages/shared 构建 | 通过 |
| apps/web 类型检查 | 通过 |
| apps/web 测试 (13 tests) | 通过 |
| apps/web 构建 | 通过 |
| apps/server 类型检查 | 通过 |
| apps/server 测试 (105 tests) | 通过 |
| apps/server 构建 | 通过 |
| apps/data-service 测试 (3 tests) | 通过 |
| Docker 配置 | 完成（未在本次环境构建验证） |
| CI 配置 | 完成 |

### 已知限制（阶段6结束时）

- uni-app 构建仍有 `@dcloudio/uni-components` 警告（已知，不影响功能）
- Docker 镜像未实际构建验证（需 Docker 环境）
- GitHub Actions 未实际运行验证（需 push 到 GitHub）
- 公开网络数据依赖 AKShare 和东方财富接口稳定性
- 未适配微信小程序

### 下一步

- 微信小程序体验版适配
- 基金净值真实数据接入
- 用户测试与体验优化

---

## 2026-07-14 - 阶段4：AI三层持仓解读与规则模板降级

### 完成内容

1. **共享类型扩展 (packages/shared)**
   - 新增 `AnalysisContext`/`AnalysisContextContribution`/`AnalysisResult`/`AiOutputSchema`/`AnalysisRequest`
   - 重命名旧 `AnalysisResult` → `FundAnalysisResult` 避免冲突

2. **后端服务 (apps/server/src/services)**
   - `analysisContextBuilder.ts`：从 PortfolioCalculationResult 构建 AnalysisContext，只保留前5只主要贡献基金
   - `ruleBasedAnalysisService.ts`：动态规则解读，无硬编码基金名，支持盈利/亏损/持平/覆盖率不足/全部不支持5种场景
   - `aiClient.ts`：兼容 OpenAI 格式的 HTTP 调用，环境变量配置（AI_ENABLED/AI_API_KEY/AI_BASE_URL/AI_MODEL/AI_TIMEOUT_MS），15秒超时
   - `aiPromptBuilder.ts`：系统提示（严禁编造/投资建议）+ 用户提示（结构化JSON输入）
   - `aiOutputValidator.ts`：Zod 校验 AI 输出（7个必填字段，长度校验）
   - `analysisSafetyService.ts`：安全过滤（禁止买卖建议/推荐基金/保证收益/预测涨跌/新闻引用，金额一致性检查）
   - `analysisCacheService.ts`：内存缓存（5分钟TTL，SHA256哈希键，基于持仓+数据时间+模型版本）
   - `analysisService.ts`：主分析服务，计算→构建上下文→缓存→AI→校验→安全过滤→降级

3. **路由 (apps/server/src/routes)**
   - `analysis.ts`：POST /api/analysis/portfolio，异步处理
   - `api.ts`：注册 analysis 路由

4. **前端适配 (apps/web)**
   - ApiClient：新增 `analyzePortfolio()`
   - Store：新增 `analysisResult`/`isAnalysisLoading`/`fetchAnalysis()`
   - 持仓页："一句话解读"升级为"持仓解读"，三层折叠展示（summary/evidence/professionalExplanation+limitations+sources），AI/规则标签区分，加载中状态

5. **测试 (20 tests)**
   - 规则解读：9 tests（盈利/亏损/持平/覆盖率/evidence/limitations等）
   - 安全过滤：6 tests（买卖建议/推荐基金/涨跌预测/收益保证/新闻引用/正常通过）
   - Zod校验：3 tests（正常/缺字段/过短）
   - 缓存：2 tests（命中和不同键）

6. **环境变量 (.env.example)**
   - 新增 AI_ENABLED/AI_API_KEY/AI_BASE_URL/AI_MODEL/AI_TIMEOUT_MS

### 测试结果

| 测试项 | 结果 |
|--------|------|
| packages/shared 构建 | 通过 |
| apps/server 类型检查 | 通过 |
| apps/server 测试 (74 tests) | 通过 |
| apps/web 类型检查 | 通过 |
| apps/web 测试 (13 tests) | 通过 |

### 下一步

阶段5：公开网络数据接入

---

## 2026-07-14 - 阶段3：基金估算与组合计算引擎

### 完成内容

1. **共享类型扩展 (packages/shared)**
   - 新增 `StrategyType`、`FreshnessStatus`、`PortfolioConfidence` 枚举
   - 扩展 `EstimateDirection`（STRONG_UP/SLIGHT_UP/FLAT/SLIGHT_DOWN/STRONG_DOWN）
   - 新增 `MODEL_VERSION = "demo-estimate-v1"` 常量
   - 扩展 `FundDetail`（targetEtfAllocation/cashAllocation/customAdjustment）
   - 扩展 `FundEstimate`（strategyType/direction/confidenceReasons/freshnessStatus/modelVersion）
   - 扩展 `MarketSnapshot`（market字段）
   - 扩展 `PortfolioCalculationResult`（calculableAmount/uncalculableAmount/calculationCoverage/topPositiveContributor/topNegativeContributor/portfolioConfidence/modelVersion）
   - 扩展 `PortfolioFundContribution`（direction/rangeMin/rangeMax/isApproximate/degradationReason）

2. **估算引擎 (apps/server/src/services)**
   - `strategies.ts`：策略接口 EstimateStrategy + 4类实现
     - IndexFundEstimateStrategy：estimatedChange = indexChange × trackingCoef - trackingErr - fxAdj - customAdj
     - EtfFeederEstimateStrategy：estimatedChange = etfChange × targetAlloc + cashChange × cashAlloc - trackingErr - fxAdj（配置比例不为1时标准化）
     - DirectionOnlyEstimateStrategy：输出方向+区间，标记 LOW 可信度
     - UnsupportedEstimateStrategy：返回不支持信息，不抛异常
   - `estimateEngine.ts`：策略选择调度器，根据 supportLevel 和 targetEtfAllocation 选择策略
   - `confidenceService.ts`：8项规则评估可信度（指数/行情/过期/跟踪系数/跟踪误差/汇率/实验/方向参考）
   - `freshnessService.ts`：行情新鲜度判断（FRESH/STALE/MISSING），默认24小时过期阈值

3. **组合计算增强 (apps/server/src/services/portfolioService.ts)**
   - 分类计算：calculableAmount（可精确计算）与 uncalculableAmount（UNSUPPORTED）
   - calculationCoverage = calculableAmount ÷ totalAmount
   - estimatedChangePercent 以 calculableAmount 为分母
   - portfolioConfidence：HIGH（80%+）/MEDIUM（70%+）/LOW/UNSUPPORTED
   - DIRECTION_ONLY 基金标记 isApproximate=true
   - UNSUPPORTED 基金不导致接口失败

4. **数据库调整**
   - schema.ts：estimate_confidence/explanation_confidence 改为可空（NULL），新增自动迁移
   - seed.ts：12只基金增加 targetEtfAllocation/cashAllocation 参数，行情增加 5 条 ETF 快照（17条总行情），market_snapshots 增加 market 字段

5. **前端适配**
   - FundContributionCard：UNSUPPORTED 显示"暂不支持"，DIRECTION_ONLY/LOW 优先显示方向文本，显示 degradationReason
   - portfolio.vue：计算覆盖率展示（<100%时），estimatedChangePercent null 处理
   - calculator.ts：方向枚举扩展为5级（STRONG_UP/SLIGHT_UP/FLAT/SLIGHT_DOWN/STRONG_DOWN）
   - calculator.test.ts：更新测试匹配新类型

6. **测试**
   - 后端引擎单元测试：29 tests（策略公式/置信度/新鲜度/策略选择/组合可信度）
   - 后端集成测试：25 tests（全部通过，阶段2兼容）
   - 前端测试：13 tests（全部通过）

### 测试结果

| 测试项 | 结果 |
|--------|------|
| packages/shared 构建 | 通过 |
| apps/server 类型检查 | 通过 |
| apps/server 测试 (54 tests) | 通过 |
| apps/web 类型检查 (vue-tsc) | 通过 |
| apps/web 测试 (13 tests) | 通过 |

### 下一步

阶段4：AI 三层解释

---

## 2026-07-14 - 阶段2：SQLite演示数据库、Mock API和前后端联调

### 完成内容

1. **数据库层 (apps/server/src/database)**
   - connection.ts：better-sqlite3 连接管理，WAL 模式，路径 `apps/server/data/fund-explainer.db`
   - schema.ts：DDL 建表，funds（21列）/ market_snapshots（10列）/ demo_scenarios（8列）三张表
   - seed.ts：种子数据（12只基金 + 12条行情 + 1个演示场景），含 seedDatabase() 和 resetDatabase() 导出
   - 数据库文件加入 .gitignore（*.db / *.db-journal / *.db-wal / apps/server/data/）

2. **数据访问层 (apps/server/src/repositories)**
   - FundRepository：search()（名称/代码/指数/行业模糊搜索，最多20条）、findById()（蛇形→驼峰映射30+字段）、findAllCodes()
   - MarketSnapshotRepository：findBySymbols()（按symbol批量查询，is_mock整数→布尔转换）
   - DemoScenarioRepository：getDefault()（返回启用的演示场景，holdings_json解析）

3. **业务逻辑层 (apps/server/src/services)**
   - FundService：search() / getDetail() / getEstimate()
     - 估算公式：estimatedChangePercent = changePercent × trackingCoefficient × fxAdjustment
     - LOW可信度：使用rangeMin/rangeMax区间中值
     - 无行情时返回"暂无行情数据"降级原因
   - PortfolioService：calculate() — 单只收益/组合汇总/贡献率排序/持仓权重/topGainer/topLoser
     - 校验：持仓不为空、1-20只、基金存在、金额>0且≤1亿
     - 计算全部动态进行，不硬编码
   - SystemService：getDataStatus()（DEMO模式标识）/ getDemoScenario()

4. **路由层 (apps/server/src/routes)**
   - api.ts：聚合路由（health / system / funds / portfolio）
   - funds.ts：GET /api/funds/search（Zod searchQuerySchema）、GET /api/funds/:code（404处理）、GET /api/funds/:code/estimate
   - system.ts：GET /api/system/data-status、GET /api/system/demo-scenario
   - portfolio.ts：POST /api/portfolio/calculate（Zod portfolioCalcSchema校验）
   - health.ts：保留阶段0原有功能

5. **校验层 (apps/server/src/schemas)**
   - portfolioSchema.ts：
     - holdingInputSchema：fundCode（min 1）、amount（>0 且 ≤ 100,000,000）
     - portfolioCalcSchema：mode 枚举、holdings 数组（1-20项）
     - searchQuerySchema：keyword 可选，最多100字符
     - fundCodeSchema：非空字符串

6. **共享类型扩展 (packages/shared)**
   - 新增：FundSearchResult、FundDetail、FundEstimate、MarketSnapshot、DemoScenario、DataStatus
   - 新增：HoldingInput、PortfolioCalculationRequest、PortfolioFundContribution、PortfolioCalculationResult
   - 新增：ApiError（含errorCode）
   - 保留旧类型兼容（Fund/Holding/PortfolioSummary/FundContribution等）

7. **前端改造 (apps/web)**
   - api/client.ts：ApiClient 类，7个API方法（getHealth/getDataStatus/getDemoScenario/searchFunds/getFundDetail/getFundEstimate/calculatePortfolio），15秒超时，VITE_API_BASE_URL环境变量
   - stores/portfolio.ts：核心改造
     - 本地仅保存 {fundCode, amount, mode}，不再保存完整基金数据
     - fetchPortfolioCalculation()：异步请求后端计算
     - fundNames 缓存：从API响应中缓存基金名称
     - addHolding() 接收 fundName 参数用于缓存
     - 移除老 calculator 依赖
   - services/calculator.ts：精简为仅保留 classifyDirection() 和 getDirectionText()
   - services/interpreter.ts：重构为接受 PortfolioCalculationResult，使用后端计算的 contributions/topGainer/topLoser
   - 5个页面改造：
     - portfolio.vue：onMounted 调用 fetchPortfolioCalculation()，watch holdings 自动重算，加载/错误/空状态处理
     - search.vue：调用 apiClient.searchFunds()，异步加载/错误/重试
     - amount.vue：调用 apiClient.getFundDetail()，异步加载/错误处理
     - explanation.vue：调用 apiClient.getFundDetail()，异步加载/错误处理
     - manage.vue：使用 fundNames 缓存和 portfolioResult，异步加载
   - 3个组件更新：
     - FundSearchItem：prop 类型改为 FundSearchResult
     - FundContributionCard：prop 类型改为 PortfolioFundContribution
     - ExplanationSection：prop 类型改为 FundDetail
   - 所有页面添加加载中/请求失败/后端未启动/重试/演示模式标签等状态处理
   - 后端不可用时不出自动生成随机数据

8. **后端集成测试 (apps/server/src/__tests__/api.test.ts)**
   - 25个测试用例，使用 supertest：
     - 健康检查（基础/详细模式）
     - 基金搜索（空关键词/名称/代码/行业/无匹配/特殊字符）
     - 基金详情（存在/不存在404）
     - 基金估算（HIGH可信度/LOW可信度）
     - 组合计算（单基金/多基金/权重/排序/topGainer/topLoser）
     - 异常场景（空持仓/负金额/超大金额/未知基金/缺失字段/空fundCode）
     - 路由404

9. **工程配置**
   - apps/server/package.json：添加 vitest/supertest/@types/supertest devDependencies，添加 test 命令
   - apps/server/src/index.ts：导出 createApp() 函数（支持测试环境不启动监听），isTestEnv 判断
   - .gitignore：添加数据库文件排除规则

### 技术决策

- 选择 better-sqlite3（同步驱动）而非 Drizzle/Prisma：3张表过于简单，直接SQL更清晰
- Repository 模式统一管理 snake_case ↔ camelCase 字段映射
- 前端只保存 fundCode/amount/mode，完整数据从后端获取
- 使用 supertest + vitest 进行后端集成测试（非单元测试），测试完整 API 链路
- createApp() 工厂模式实现测试隔离

### 测试结果

| 测试项 | 结果 |
|--------|------|
| packages/shared 构建 | 通过 |
| packages/shared 类型检查 | 通过 |
| apps/server 类型检查 | 通过 |
| apps/server 构建 | 通过 |
| apps/server 测试（25 tests） | 通过 |
| apps/web 类型检查（vue-tsc） | 通过 |
| apps/web 单元测试（11 tests） | 通过 |
| apps/web 构建（uni build） | 通过 |
| GET /api/health | 通过 |
| GET /api/system/data-status | 通过 |
| GET /api/funds/search | 通过 |
| GET /api/funds/DEMO001 | 通过 |
| POST /api/portfolio/calculate | 通过 |

### 遗留问题

1. `@dcloudio/uni-components` 警告（同阶段0/1，非致命）
2. ESLint 配置待补充
3. 尚未配置 GitHub Actions CI

### 下一步

阶段3：估算和组合计算引擎增强

---

## 2026-07-14 - 阶段1：移动端H5交互Demo

### 完成内容

1. **共享类型扩展 (packages/shared)**
   - 新增 HoldingMode、SupportLevel、EstimateDirection 枚举
   - 新增 FundType、Market 枚举
   - 新增 Fund、Holding、PortfolioSummary、FundContribution、AnalysisResult、PortfolioInterpretation 接口

2. **Mock 数据层 (apps/web/src/data)**
   - 12只演示基金，覆盖沪深300/中证500/中证1000/科创50/创业板/半导体/新能源/消费/医药/红利/恒生科技/纳斯达克100
   - 每只基金含完整元数据：demoChange、estimateConfidence、SupportLevel、三层解释、局限提示等
   - 默认4只模拟组合（沪深300、半导体、新能源、恒生科技，含正负收益）
   - searchFunds/findFundByCode 查询函数

3. **业务计算服务 (apps/web/src/services)**
   - calculator.ts：单只收益、组合汇总、贡献排序、最大盈/亏来源、方向分类、低可信度降级
   - interpreter.ts：基于规则的动态组合解读（非AI生成）

4. **状态管理 (apps/web/src/stores)**
   - portfolio.ts：持仓管理、模式切换、搜索历史、快捷计算属性
   - storage.ts：本地存储适配层（uni.setStorageSync），版本管理，统一键名前缀

5. **公共组件 (apps/web/src/components)**
   - DemoModeBadge：演示模式标签
   - EmptyState：空状态（含title/desc/action插槽）
   - SupportLevelBadge：支持状态标签（4种）
   - ConfidenceBadge：双可信度展示
   - PortfolioSummaryCard：组合摘要卡片（深色渐变+插槽）
   - FundContributionCard：收益贡献卡片（红绿区分+低可信度警告）
   - AmountSelector：金额选择器（预设+自定义）
   - ConfirmDialog：确认对话框
   - FundSearchItem：基金搜索结果项
   - RiskNotice：风险提示组件
   - ExplanationSection：三层解释组件（可折叠）

6. **页面 (apps/web/src/pages)**
   - onboarding（引导页）：双入口（模拟/真实）+ 辅助链接
   - portfolio（持仓首页）：三大模块（收益总览/贡献列表/规则解读）
   - search（搜索页）：名称/代码模糊搜索 + 示例基金 + 最近搜索
   - amount（金额录入）：预设金额 + 自定义金额 + 模拟/真实模式区分
   - explanation（解释详情）：三层结构 + 双可信度 + 低可信度降级
   - manage（管理页）：增删改排序 + 二次确认 + 模式标签
   - guide（可信度说明）：8个章节完整说明
   - privacy（免责声明）：11个章节完整说明

7. **单元测试 (apps/web/src/services)**
   - 15个测试用例，覆盖：单只收益计算、方向分类、排序逻辑、贡献率计算、低可信度降级、空持仓处理
   - 使用 Vitest 2.x（兼容 Vite 5.x）

### 技术决策

- 选择 Vitest 2.x 而非 3.x/4.x（后者需要 Vite 6.x，uni-app 依赖 Vite 5.x）
- 业务逻辑从页面中剥离到 services/ 目录
- 存储逻辑统一到 stores/storage.ts，不散写在各页面
- 收益金额动态计算（holdingAmount × demoChange），不硬编码

### 测试结果

| 测试项 | 结果 |
|--------|------|
| packages/shared 构建 | 通过 |
| apps/web 类型检查 (vue-tsc) | 通过 |
| apps/web 单元测试 (15 tests) | 通过 |
| apps/web 构建 (uni build) | 通过 |
| apps/server 健康检查 | 通过 |

### 遗留问题

1. `@dcloudio/uni-components` 警告（同阶段0，非致命）
2. ESLint 配置待补充
3. 尚未配置 GitHub Actions CI

### 下一步

阶段2：后端数据库与Mock API

---

## 2026-07-14 - 阶段0：项目初始化

### 完成内容

1. **Monorepo 结构搭建**
   - 使用 pnpm workspace 管理 Monorepo
   - 配置根 package.json、pnpm-workspace.yaml、.gitignore、.prettierrc、.npmrc
   - `.npmrc` 配置 `shamefully-hoist=true` 以兼容 uni-app

2. **共享类型包 (packages/shared)**
   - 创建 ApiResponse<T>、HealthStatus、AppVersion 接口
   - 创建 DataMode、EstimateConfidence、ExplanationConfidence 枚举
   - 通过 workspace 协议供前后端引用

3. **后端初始化 (apps/server)**
   - Express + TypeScript + Zod
   - GET /api/health 健康检查接口
   - CORS 配置、请求日志、统一错误处理
   - 优雅关闭、Zod 参数校验示例
   - /api 路由模块化

4. **前端初始化 (apps/web)**
   - uni-app + Vue 3 + TypeScript + Vite
   - 基础首页（产品名称、定位语、阶段状态、版本号）
   - 统一 API 请求模块（使用 uni.request 以兼容小程序）
   - Pinia 状态管理
   - SCSS 样式、移动端优先、桌面居中最大430px
   - 保留微信小程序编译能力

5. **项目文档**
   - PROJECT_CONTEXT.md：项目背景、目标用户、核心场景、路线图
   - PRD.md：产品需求基准
   - ARCHITECTURE.md：系统架构设计
   - DATA_MODEL.md：概念数据模型
   - API.md：当前接口+规划接口
   - DECISIONS.md：技术决策记录
   - DATA_SOURCES.md：数据源声明
   - DEVELOPMENT_LOG.md：本文件

6. **工程配置**
   - .env.example：环境变量模板
   - Prettier 格式化配置
   - 根目录 pnpm 命令集
   - TASKS.md 任务清单

### 技术决策

- 使用 uni-app vue3 alpha 版本（3.0.0-alpha-5020120260710001）
- 使用 pnpm shamefully-hoist=true 兼容 uni-app 依赖解析
- 暂时不配置 ESLint（阶段1/2补充）
- 后端不使用 declaration 输出（避免 express 类型引用问题）

### 测试结果

| 测试项 | 结果 |
|--------|------|
| pnpm install | 通过 |
| packages/shared 类型检查 | 通过 |
| packages/shared 构建 | 通过 |
| apps/server 类型检查 | 通过 |
| apps/server 构建 | 通过 |
| GET /api/health | 通过（返回正确 JSON） |
| apps/web 类型检查 | 通过 |
| apps/web 构建 | 通过（有非致命 uni-components 警告） |
| 前端启动 (dev server) | 通过（localhost:5173, HTTP 200） |
| 后端启动 | 通过（localhost:3000） |
| 前后端通信 | 通过（健康检查接口响应正确） |

### 遗留问题

1. uni-app 启动时存在非致命 `@dcloudio/uni-components` 模块查找警告
   - 原因：uni-app 3.x alpha + pnpm workspace 的依赖解析兼容性
   - 影响：不影响 H5 开发服务器和构建
   - 预计修复：升级到 uni-app 正式版后自然解决
2. ESLint 配置待补充
3. 根目录 `pnpm format` 命令需在阶段1验证

### 下一步

进入阶段1：移动端H5交互Demo
