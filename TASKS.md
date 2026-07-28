# 任务清单

## 阶段0 ✅ 完成

- [x] 初始化 Monorepo（pnpm workspace）
- [x] 初始化 packages/shared 共享类型包
- [x] 初始化 apps/server 后端
- [x] 初始化 apps/web 前端
- [x] 实现后端健康检查接口
- [x] 实现前端基础页面和健康检查调用
- [x] 创建项目文档（PROJECT_CONTEXT、PRD、ARCHITECTURE 等）
- [x] 创建 README.md
- [x] 完成前端类型检查
- [x] 完成前端构建验证
- [x] 完成前后端启动验证
- [x] 创建 .env 文件并验证启动

---

## 阶段1：移动端H5交互Demo ✅ 完成

- [x] 补充共享类型（Fund/Holding/PortfolioSummary等15个类型）
- [x] 建立Mock数据模块（12只演示基金+默认组合）
- [x] 建立业务计算服务（calculator + interpreter）
- [x] 建立Pinia Store和存储适配层
- [x] 创建11个公共组件（DemoBadge/ConfidenceBadge/SummaryCard等）
- [x] 完成页面路由配置（8个页面）
- [x] 完成首次使用页（onboarding）
- [x] 完成基金搜索页（search）
- [x] 完成金额录入页（amount）
- [x] 完成持仓首页（portfolio）
- [x] 完成解释详情页（explanation）
- [x] 完成持仓管理页（manage）
- [x] 完成数据说明页（guide）
- [x] 完成隐私声明页（privacy）
- [x] 编写单元测试（15 tests, Vitest）
- [x] 运行类型检查（通过）
- [x] 运行单元测试（通过）
- [x] 运行构建验证（通过）
- [x] 更新项目文档（DECISIONS/DEVELOPMENT_LOG/TASKS/README）

---

## 阶段2：SQLite演示数据库、Mock API和前后端联调 ✅ 完成

- [x] 选择并接入 SQLite + better-sqlite3（记录决策到 DECISIONS.md）
- [x] 创建数据库表结构（funds / market_snapshots / demo_scenarios，无用户表）
- [x] 实现初始化、种子数据、重置数据库命令
- [x] 补充共享类型（FundSearchResult / FundDetail / FundEstimate / MarketSnapshot / DemoScenario / DataStatus / PortfolioCalculationRequest / PortfolioCalculationResult 等）
- [x] 实现 FundRepository（search / findById / findAllCodes，snake_case → camelCase 映射）
- [x] 实现 MarketSnapshotRepository（findBySymbols）
- [x] 实现 DemoScenarioRepository（getDefault）
- [x] 实现 FundService（search / getDetail / getEstimate，动态估算计算）
- [x] 实现 PortfolioService（calculate，单只/组合收益/贡献排序/权重/topGainer/topLoser）
- [x] 实现 SystemService（getDataStatus / getDemoScenario）
- [x] 实现 GET /api/system/data-status（DEMO 模式标识）
- [x] 实现 GET /api/system/demo-scenario（默认演示组合）
- [x] 实现 GET /api/funds/search?keyword=（名称/代码/指数/行业模糊搜索）
- [x] 实现 GET /api/funds/:code（基金详情，含 404）
- [x] 实现 GET /api/funds/:code/estimate（基金估算）
- [x] 实现 POST /api/portfolio/calculate（组合计算，动态计算，含校验和异常处理）
- [x] 编写 Zod 校验 schema（holdingInput / portfolioCalc / searchQuery / fundCode）
- [x] 编写统一错误处理中间件（不泄露堆栈/路径/环境变量）
- [x] 编写后端集成测试（25 tests，覆盖所有接口和异常场景）
- [x] 创建前端 ApiClient 统一请求模块（7个API方法，环境变量配置）
- [x] 改造 Pinia Store（只保存 fundCode/amount/mode，异步请求后端计算）
- [x] 改造基金搜索页（调用后端搜索API）
- [x] 改造金额录入页（调用后端基金详情API）
- [x] 改造持仓首页（调用后端组合计算API）
- [x] 改造解释详情页（调用后端基金详情API）
- [x] 改造持仓管理页（使用 fundNames 缓存和 portfolioResult）
- [x] 改造 calculator.ts（移除前端Mock依赖，保留工具函数）
- [x] 改造 interpreter.ts（接受 PortfolioCalculationResult）
- [x] 更新组件类型（FundSearchItem / FundContributionCard / ExplanationSection）
- [x] 实现加载中/请求失败/后端未启动/重试/演示模式等异常状态处理
- [x] 后端不可用时不自动生成随机数据
- [x] 运行类型检查（全部通过）
- [x] 运行后端测试（25 tests 通过）
- [x] 运行前端测试（11 tests 通过）
- [x] 运行构建验证（全部通过）
- [x] 更新项目文档（API.md / DATA_MODEL.md / ARCHITECTURE.md / DECISIONS.md / DATA_SOURCES.md / DEVELOPMENT_LOG.md / TASKS.md / README.md）
- [x] 数据库文件加入 .gitignore
- [x] README 补充 DB 初始化/重置/种子命令、前后端联调方式、API 说明、常见错误、未接入真实行情和 AI 警告

---

## 后续阶段

## 阶段3：基金估算与组合计算引擎 ✅ 完成

- [x] 选择策略模式作为估算引擎架构（记录到 DECISIONS.md）
- [x] 补充共享类型（StrategyType/FreshnessStatus/PortfolioConfidence/MODEL_VERSION/EstimateDirection扩展）
- [x] 数据库字段补充（targetEtfAllocation/cashAllocation/customAdjustment/freshnessThreshold；market_snapshots增加market）
- [x] 实现策略接口（EstimateStrategy）及四类策略：
  - [x] IndexFundEstimateStrategy — 被动指数基金公式
  - [x] EtfFeederEstimateStrategy — ETF联接基金公式
  - [x] DirectionOnlyEstimateStrategy — 方向参考基金
  - [x] UnsupportedEstimateStrategy — 不支持基金
- [x] 实现 MarketDataFreshnessService（FRESH/STALE/MISSING判断）
- [x] 实现 ConfidenceService（HIGH/MEDIUM/LOW/UNSUPPORTED，8项规则）
- [x] 实现 EstimateEngine（策略选择+调度）
- [x] 完善 PortfolioService：
  - [x] calculableAmount / uncalculableAmount 分类计算
  - [x] calculationCoverage 计算覆盖率
  - [x] topPositiveContributor / topNegativeContributor
  - [x] portfolioConfidence 组合可信度（金额加权）
  - [x] estimatedChangePercent 以可计算金额为分母
  - [x] 方向参考基金标记 isApproximate
- [x] UNSUPPORTED 基金不导致组合接口失败
- [x] 前端最小适配：
  - [x] 展示计算覆盖率
  - [x] UNSUPPORTED/LOW基金方向展示
  - [x] 方向枚举扩展（STRONG_UP/SLIGHT_UP/FLAT/SLIGHT_DOWN/STRONG_DOWN）
  - [x] estimatedChangePercent null 处理
- [x] 编写后端单元测试（29 tests）：
  - [x] 指数基金估算公式
  - [x] ETF联接基金估算公式
  - [x] 汇率和跟踪误差调整
  - [x] estimatedNav计算
  - [x] HIGH/MEDIUM/LOW/UNSUPPORTED判断
  - [x] 行情缺失降级
  - [x] 行情过期降级
  - [x] 方向区间生成
  - [x] 不支持基金不导致组合失败
  - [x] 策略选择测试
  - [x] 组合可信度计算
  - [x] ETF配置比例标准化
- [x] 保留阶段2原有25个接口测试（全部通过）
- [x] 运行类型检查（全部通过）
- [x] 运行后端测试（54 tests 通过）
- [x] 运行前端测试（13 tests 通过）
- [x] 运行构建验证
- [x] 更新文档（ARCHITECTURE/DECISIONS/DEVELOPMENT_LOG/TASKS/README）

## 阶段4：AI三层持仓解读与规则模板降级 ✅ 完成

- [x] 定义共享类型（AnalysisContext/AnalysisResult/10+子类型）
- [x] 实现 AnalysisContextBuilder（最大5只基金，不暴露用户隐私）
- [x] 实现 RuleBasedAnalysisService（动态规则解读，无硬编码基金名）：
  - [x] summary：盈利/亏损/持平/覆盖率不足/全部不支持
  - [x] evidence：动态2-4条数字依据
  - [x] professionalExplanation：收益来源+低可信度说明+Demo声明
  - [x] limitations：至少4条必备提示
  - [x] sources：数据来源
  - [x] 双可信度文本
- [x] 实现 AI 客户端（aiClient.ts）：
  - [x] OpenAI 兼容格式调用
  - [x] 环境变量配置（AI_ENABLED/AI_API_KEY/AI_BASE_URL/AI_MODEL/AI_TIMEOUT_MS）
  - [x] 超时+错误处理
  - [x] 未配置时跳过AI
- [x] 实现 AI Prompt（系统提示+用户提示，严禁编造/投资建议）
- [x] 实现 Zod 校验（validateAiOutput）
- [x] 实现 AnalysisSafetyService（禁止买卖建议/推荐基金/保证收益/预测涨跌/新闻引用+金额一致性检查）
- [x] 实现缓存服务（AnalysisCacheService，5分钟TTL，SHA256哈希键）
- [x] 实现 POST /api/analysis/portfolio：
  - [x] 调用 PortfolioService 重新计算（不信任前端输入）
  - [x] 构建 AnalysisContext
  - [x] 缓存检查
  - [x] 尝试AI → 校验 → 安全过滤
  - [x] AI失败/未配置/违规 → 规则降级
  - [x] 返回统一 ApiResponse<AnalysisResult>
- [x] 前端适配：
  - [x] ApiClient 新增 analyzePortfolio()
  - [x] Store 新增 analysisResult/isAnalysisLoading/fetchAnalysis
  - [x] 持仓页升级为"持仓解读"（三层折叠+AI/规则标签+加载状态）
- [x] 编写分析测试（20 tests）：
  - [x] 盈利/亏损/持平/覆盖率不足/全部不支持 summary
  - [x] evidence 数字来自真实计算结果
  - [x] 安全过滤（买卖建议/推荐基金/涨跌预测/收益保证/新闻引用）
  - [x] Zod 校验（正常/缺少字段/字段过短）
  - [x] 缓存命中/不同输入不同键
  - [x] AI禁用时不调用AI（通过规则降级实现）
- [x] 所有测试通过（74 tests：20分析+29引擎+25 API + 13前端=87）
- [x] 类型检查全部通过
- [x] 更新 .env.example（AI配置变量）
- [x] 更新文档（DECISIONS/TASKS/DEVELOPMENT_LOG/README/API）

## 阶段5：公开网络数据接入与双模式切换 ✅ 完成

- [x] 创建 Python 数据服务 (apps/data-service)：
  - [x] FastAPI + Uvicorn 框架
  - [x] AKShare adapter（stock_zh_index_spot_em / fund_etf_spot_em）
  - [x] GET /health 和 POST /v1/market/snapshots
  - [x] Pydantic schemas + 内存缓存（120秒TTL）
  - [x] 8只A股指数 + 5只ETF支持列表
  - [x] 单个失败不影响批量，非法标的返回unsupported
- [x] 实现 Node 双 Provider（Provider接口 + DemoMarketDataProvider + PublicNetworkMarketDataProvider）
- [x] 数据库扩展：
  - [x] funds 表增加 market_symbol / market_symbol_type 字段（自动迁移）
  - [x] 10只A股基金配置公开数据映射（000300/000905/399006/000688/990001/399808/000932/000933/000922 + ETF代码）
  - [x] 2只跨境基金保持 null（恒生科技/纳斯达克）
- [x] 实现 MarketSnapshotSyncService：
  - [x] refreshAll()：收集基金映射 → 批量请求Python服务 → 标准化 → upsert SQLite
  - [x] 公开数据失败时标记DEMO_FALLBACK
  - [x] 10秒刷新限流
  - [x] 返回成功/失败/回退统计
- [x] 实现 POST /api/system/public-data/refresh 手动刷新
- [x] 更新 GET /api/system/data-status 返回：
  - [x] configuredMode / effectiveMode
  - [x] publicDataEnabled / dataServiceHealthy
  - [x] lastRefreshTime / publicSupportedFundCount / fallbackReason
  - [x] sourceDisclaimer / isDelayed
- [x] 共享类型新增：
  - [x] DEMO_FALLBACK DataMode 枚举值
  - [x] MarketSnapshotRefreshDetail / MarketSnapshotRefreshResponse / ProviderStatus
- [x] DataStatus 扩展（12个字段）
- [x] Node端Provider测试（6 tests）：
  - [x] 公开数据成功
  - [x] 数据服务超时
  - [x] 部分标的失败
  - [x] 全部失败后回退
  - [x] 数据模式标记正确
  - [x] 百分比单位正确（小数而非百分数）
- [x] Python端Mock测试（3 tests，不依赖公网）
- [x] 启动脚本：pnpm dev:data / pnpm test:data
- [x] .env.example 补充 DATA_MODE/PUBLIC_DATA_ENABLED/DATA_SERVICE_URL 等变量
- [x] 所有测试通过（80 Node + 13 Web = 93 tests）
- [x] 类型检查全部通过
- [x] 更新文档

## 阶段6：全链路联调、质量加固、部署配置和作品集交付 ✅ 完成

- [x] 运行全量测试和构建，记录并修复问题
  - [x] 修复 typecheck 脚本（shared 包 typecheck 命令名）
  - [x] 修复 Python 测试（test_health fixture + test_partial_failure mock）
- [x] 修复全链路错误和降级边界状态
  - [x] 前端 dataMode 动态展示（替换硬编码"演示模式"）
  - [x] watch(holdings, deep) 防抖优化（避免排序触发额外请求）
  - [x] 刷新 Toast 区分成功/失败
- [x] 完善 Demo 模式
  - [x] 后端新增 POST /api/system/demo-scenario/reset
  - [x] 前端新增"恢复默认演示组合"按钮
  - [x] "快速模拟体验"自动加载演示组合
- [x] 统一启动与环境配置
  - [x] 修复 typecheck 命令
  - [x] 完善 .env.example（含数据模式/Python服务/AI/Demo回退配置）
- [x] Docker 和部署配置
  - [x] apps/web/Dockerfile（多阶段构建 + Nginx + SPA路由）
  - [x] apps/server/Dockerfile（多阶段构建 + better-sqlite3）
  - [x] apps/data-service/Dockerfile（Python FastAPI）
  - [x] docker-compose.yml（三服务 + 持久化Volume + 健康检查）
- [x] CI 配置（GitHub Actions）
  - [x] Node 测试 + TypeScript 检查 + 构建
  - [x] Python 测试
  - [x] CI 不调用真实 AKShare 和 AI
- [x] 补充集成测试
  - [x] 25 个集成测试（健康检查/搜索/估算/组合/覆盖率/降级/AI/数据模式/刷新/持仓恢复/无持仓/不支持/非法参数/404/初始化/恢复组合/模式标记）
- [x] 打磨移动端体验
  - [x] 数据模式标签（DEMO/公开网络/回退）动态显示
  - [x] 数据来源和时间展示
  - [x] 空状态增加恢复演示组合入口
- [x] 编写作品集文档
  - [x] docs/DEMO_GUIDE.md（演示指南）
  - [x] docs/PORTFOLIO_CASE_STUDY.md（作品集案例）
  - [x] docs/SYSTEM_FLOW.md（系统流程，含Mermaid图）
- [x] 重写 README.md（完整项目入口文档）
- [x] 更新 TASKS.md 和 DEVELOPMENT_LOG.md

### 微信小程序体验版适配

- [ ] 适配小程序组件
- [ ] 微信登录集成
- [ ] 小程序审核发布
