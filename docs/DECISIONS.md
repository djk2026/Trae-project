# 技术决策记录

## 1. 为什么采用 Monorepo (pnpm workspace)

**决策**：使用 pnpm workspace 管理前后端和共享包。

**原因**：
- 前后端需要共享 TypeScript 类型定义，Monorepo 使类型同步零成本
- 统一的依赖管理和版本控制
- 单一仓库便于 CI/CD 和代码审查
- pnpm 的 workspace 协议 (`workspace:*`) 确保本地包引用的一致性和性能

## 2. 为什么采用 uni-app

**决策**：前端使用 uni-app 框架。

**原因**：
- **跨端能力**：一套代码可编译为 H5 和微信小程序，满足产品后续扩展需求
- **Vue 3 生态**：基于 Vue 3，团队学习成本低，组件生态丰富
- **Vite 构建**：uni-app 3.x 基于 Vite，构建速度快
- **移动端优先**：uni-app 以移动端为主要目标平台，符合产品定位

**替代方案**：纯 Vue 3 + Vite H5 项目
- 优点：更简单、更灵活
- 缺点：后续编译为小程序需要大量重构
- 选择 uni-app 的核心原因是"保留后续编译为微信小程序的可能"

## 3. 为什么前后端分离

**决策**：前端（uni-app H5）和后端（Express）独立部署。

**原因**：
- **职责分离**：前端负责UI和交互，后端负责数据和业务逻辑
- **安全隔离**：AI Key、数据源密钥等敏感信息仅存在于后端
- **独立扩展**：前后端可独立扩容、部署和更新
- **多端复用**：后端API可同时服务于H5和小程序

## 4. 为什么 AI 和数据密钥不能放在前端

**决策**：AI API Key、数据源密钥等仅存在于后端，前端通过后端API间接访问。

**原因**：
- **安全**：前端代码对所有用户可见，密钥泄露风险极高
- **成本控制**：后端可以控制API调用频率和配额，防止滥用
- **合规**：符合最小权限原则和安全最佳实践

## 5. 为什么选择 SQLite + better-sqlite3（阶段2）

**决策**：使用 SQLite 作为演示数据库，使用 better-sqlite3 作为 Node.js 驱动。

**原因**：
- **零配置**：SQLite 是嵌入式数据库，无需安装和配置独立数据库服务，开发者 clone 后即可运行
- **轻量级**：数据量小（12只基金 + 12条行情），SQLite 完全够用
- **同步 API**：better-sqlite3 提供同步 API，与 Express 的同步请求处理模型完美匹配，代码简洁
- **无需 ORM**：表结构简单（3张表），直接写 SQL 比引入 ORM 更直观，减少依赖和学习成本
- **WAL 模式**：启用 WAL 日志模式，并发读取性能好
- **便于迁移**：后续如需切换到 PostgreSQL/MySQL，Repository 层已抽象，更换成本低

**替代方案**：
- **Drizzle**：TypeScript-first ORM，schema 定义和迁移方便。未选择原因：3张表过于简单，引入 ORM 增加依赖和复杂度
- **Prisma**：功能强大但较重。未选择原因：需要生成客户端代码，与简单的演示场景不匹配
- **better-sqlite3 直接 SQL**：代码直白，零依赖问题，适合当前规模

## 6. 为什么采用 Repository 模式（阶段2）

**决策**：后端数据访问使用 Repository 模式（FundRepository / MarketSnapshotRepository / DemoScenarioRepository）。

**原因**：
- **职责分离**：Service 层不直接接触 SQL，Repository 封装所有数据库操作
- **字段映射**：Repository 负责 snake_case（数据库）↔ camelCase（TypeScript）转换
- **可测试性**：Repository 可被 mock，Service 层可独立测试
- **可替换性**：后续切换数据库只需更换 Repository 实现

## 7. 为什么核心计算放在后端（阶段2）

**决策**：将阶段1前端的收益计算、组合汇总、贡献排序等核心逻辑迁移到后端。

**原因**：
- **单一事实来源**：避免前后端维护两套计算公式
- **安全**：后续接入真实数据后，计算逻辑不应暴露在前端
- **一致性**：无论 H5 还是小程序，都使用同一后端计算服务
- **前端轻量化**：前端只需格式化展示，逻辑简单

## 8. 为什么前端只保存 fundCode + amount + mode（阶段2）

**决策**：前端本地存储不再保存完整基金主数据，只保存基金代码、金额和模式。

**原因**：
- **数据时效性**：基金数据可能更新（如净值），前端缓存容易过期
- **一致性**：每次展示前从后端获取最新数据，确保数据准确
- **存储空间**：减少 localStorage 占用
- **维护性**：基金主数据变更无需清理前端缓存

## 9. uni-app 版本兼容决策

**决策**：使用 `@dcloudio/uni-app@3.0.0-alpha-5020120260710001` (vue3 tag) 及相关配套版本。

**原因**：
- uni-app v3 是 Vue 3 的主力版本，功能最完整
- `alpha-5020120260710001` 是当前 npm 上 vue3 标签指向的最新版本
- 使用完全匹配版本号（非 `^`）避免兼容性问题
- 同时安装了 `@dcloudio/uni-mp-weixin` 保留小程序编译能力

## 10. Vite 版本选择

**决策**：web 端使用 `vite@^5.4.0`。

**原因**：
- uni-app vue3 版本依赖 Vite 5
- 5.4.x 是 Vite 5 的稳定版本线

## 11. ESLint 延后配置

**决策**：阶段0-2暂未配置 ESLint 规则，仅保留 Prettier 格式化。

**原因**：
- uni-app 项目的 ESLint 配置较为复杂，需要专门适配
- 当前代码量适中，格式化已能保证基本代码质量
- 将在后续阶段补充 ESLint 配置

## 12. pnpm shamefully-hoist 配置

**决策**：使用 `shamefully-hoist=true` 配置。

**原因**：
- uni-app 3.x alpha 在 pnpm workspace 中，`@dcloudio/uni-cli-shared` 内部使用 `resolve.sync` 查找 `@dcloudio/uni-components` 等包
- pnpm 默认的符号链接结构（`.pnpm` 虚拟存储）导致该查找失败
- `shamefully-hoist=true` 将所有依赖扁平提升，接近 npm 的目录结构
- 该设置仅影响 node_modules 目录结构，不影响项目构建产物

**已知遗留问题**：
- 启动时仍有 `Cannot find module '@dcloudio/uni-components/package.json'` 警告
- 这是因为 `@dcloudio/uni-components` 仍位于 `.pnpm` 目录中（各包版本不同导致）
- 该警告不影响 dev server 运行和 H5 构建
- 后续升级到 uni-app 正式版后，此问题预计会自然解决

## 13. Vitest 版本选择

**决策**：使用 `vitest@2.x` 配合 `vite@5.4.x`。

**原因**：
- uni-app vue3 版本依赖 Vite 5.x
- vitest 3.x 需要 Vite 6.x 的 `module-runner` 支持
- vitest 4.x 同样需要新版 Vite
- vitest 2.x 是兼容 Vite 5.x 的最新大版本

## 14. 估算引擎采用策略模式（阶段3）

**决策**：使用策略模式实现估算引擎，根据 `fundType` 和 `supportLevel` 动态选择策略。

**原因**：
- **可扩展**：新增基金类型只需添加策略类，不改动现有代码
- **可测试**：每个策略独立测试，不依赖数据库
- **职责清晰**：策略负责公式计算，ConfidenceService 负责可信度，FreshnessService 负责数据时效
- **符合开闭原则**：对扩展开放，对修改关闭

**四种策略**：IndexFundEstimateStrategy / EtfFeederEstimateStrategy / DirectionOnlyEstimateStrategy / UnsupportedEstimateStrategy

## 15. 内部百分比使用小数（阶段3）

**决策**：所有内部计算使用小数表示百分比（0.0052 = 0.52%），不混用百分数（0.52）和小数（0.0052）。

**原因**：
- 统一单位，避免 1% 被写成 1 和 0.01 混用
- 与后端行情快照 `changePercent` 字段格式一致
- 前端展示时统一乘以 100 转为百分数

## 16. 可信度评估独立为 ConfidenceService（阶段3）

**决策**：将可信度判断逻辑从策略中抽取到独立 `ConfidenceService`。

**规则**：
- 指数明确、数据完整且未过期：HIGH
- 数据完整但存在跟踪误差（>0.5%）或跨境调整：MEDIUM
- 数据缺失、过期或 DIRECTION_ONLY：LOW
- 无法估算：UNSUPPORTED

**原因**：避免可信度规则散落在多个策略中，集中管理方便后续调优。

## 17. 组合可信度按金额加权（阶段3）

**决策**：组合可信度按持仓金额加权计算等级，不生成虚假数值评分。

**规则**：
- 高可信度金额占比 ≥ 80%：HIGH
- 高 + 中可信度占比 ≥ 70%：MEDIUM
- 否则：LOW
- 全部不支持：UNSUPPORTED

## 18. 组合涨跌比例以可计算金额为分母（阶段3）

**决策**：`estimatedChangePercent = estimatedReturnAmount ÷ calculableAmount`，不使用总金额。

**原因**：使用总金额会掩盖 UNSUPPORTED 基金的影响，导致涨跌比例失真。通过 `calculationCoverage` 字段向用户透明展示计算覆盖率。
