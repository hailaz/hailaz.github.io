---
title: "GoFrame 项目 AI 迭代约束指南"
sidebar_position: 3
tags:
  - go
  - goframe
  - ai
  - agent
---

# GoFrame 项目 AI 迭代约束指南

> 适用：GoFrame v2 项目接入 AI 辅助开发
> 目标：让 AI 的产出**可预测、可校验、可回滚**

---

## 0. 一句话原则

> 不要指望 AI 记住规范，要把规范变成它**无法绕过的工具报错**。

---

## 1. 约束体系全景

约束分四层，缺一层就会出现盲区。Skill / MCP 属于上下文层的按需增强，环境变量（见 4.4）负责让各层工具的行为确定。

```mermaid
flowchart TB
    L1["① 上下文层 · 告诉 AI 怎么做<br/>AGENTS.md（目录·命令·规范·禁区）<br/>Skill（API开发·修bug·发布）"]
    L2["② 质量层 · 判断做得对不对<br/>gofmt / goimports ｜ golangci-lint<br/>go test / -race ｜ govulncheck / gosec"]
    L3["③ 结构层 · 防止架构被打穿<br/>depguard（依赖方向）｜ apidiff（API 兼容）<br/>gen 一致性（git diff --exit-code）"]
    L4["④ 流程层 · 人来兜底<br/>feature 分支 ｜ PR + review ｜ 回滚预案"]
    L1 --> L2 --> L3 --> L4
```

| 层 | 载体 | 是否必需 |
|---|---|---|
| 上下文层 | `AGENTS.md`（Skill / MCP 按需增强） | 必需 |
| 质量层 | lint / test / CI | 必需 |
| 结构层 | depguard / gen 校验 | 强烈建议 |
| 流程层 | 分支策略 / PR | 必需 |

---

## 2. 分层职责与依赖方向

GoFrame 的分层是框架给的，AI 的主要破坏力在于**越层调用**。

```mermaid
flowchart TB
    API["api<br/>入参/出参结构体"] --> CTRL["controller<br/>收参·调logic·返回"]
    CTRL --> LOGIC["logic<br/>业务实现"]
    LOGIC --> DAO["dao<br/>唯一数据访问入口"]
    DAO --> DB[("DB")]

    CTRL -. "❌ 禁止直连" .-> DAO
    LOGIC -. "❌ 禁止直连 g.DB()" .-> DB
    LOGIC -. "❌ 禁止反向依赖" .-> CTRL
```

| 层 | 允许 | 禁止 |
|---|---|---|
| `api` | 结构体、`g.Meta`、`v` 校验 tag | 任何逻辑 |
| `controller` | 收参、调 logic、返回 | 业务分支、SQL、直接调 dao |
| `logic` | 业务编排、调 dao、互调 | 调 controller、`g.DB()` |
| `dao` | 表名、字段、SQL | 业务逻辑 |

**可执行化**：用 `depguard` 把上表的"禁止"列写成规则，比写十遍文档有效。

---

## 3. AI 迭代工作流

```mermaid
flowchart TD
    T["任务下达"] --> R["复述目标 + 写明验收方式<br/>读 AGENTS.md 确认命令与禁区"]
    R --> D{"用到陌生库?"}
    D -->|是| DOC["go doc -all pkg<br/>确认 API 存在"]
    D -->|否| W
    DOC --> W["改代码"]
    W --> G{"改了表结构?"}
    G -->|是| GEN["gf gen dao"]
    G -->|否| CK
    GEN --> CK["make check（快档）"]
    CK --> F{"全绿?"}
    F -->|否| LOG["读结构化日志<br/>go test -json / lint 输出"]
    LOG --> W
    F -->|是| DF{"diff 聚焦?<br/>无无关格式化"}
    DF -->|否| W
    DF -->|是| VF["make verify（慢档）<br/>CI 同样跑一遍"]
    VF --> OK{"全绿?"}
    OK -->|否| W
    OK -->|是| PR["提 PR<br/>附命令与输出"]
    PR --> RV["人工 review"]
    RV --> MG["合并"]
    MG --> RB["保留回滚点"]
```

关键卡点四个：

1. **复述目标 + 验收方式** — 开工前先说清"改什么、用什么命令或测试证明改对了"
2. **`go doc` 前置** — 消灭 API 幻觉
3. **`make check` 快档 / `make verify` 慢档** — 消灭"猜命令"；快档短到 Agent 愿意每次改完就跑，慢档交给 PR 和 CI
4. **`git diff --exit-code`** — 消灭生成物漂移

交付要**实证**：附上实际执行的命令与关键输出，不接受"我改好了"。标签为"已修"却没有测试变绿或命令输出的，视为未完成。

---

## 4. 约束清单（按层）

### 4.1 上下文层：`AGENTS.md`

必须包含六块，且**命令必须真实可跑**：

```
1. 项目概览     框架版本 / 入口 / 分层 / 配置文件
2. 常用命令     统一收敛到 make check / make verify
3. 依赖方向     谁能调谁，写死
4. 生成代码禁区 哪些目录禁止手改
5. 编码规范     错误码 / ctx / 事务 / 日志
6. 完成定义     复述已验证 + check 全绿 + diff 聚焦 + 文档同步
```

反面写法：「请遵循 GoFrame 最佳实践」——无效。
正面写法：「logic 层禁止 import `gdb`」——可校验。

**规则克制**：能用类型、lint、测试拦住的，不要只写文字规则；新增一条规则前先问"能不能交给工具判定？"能就写进 lint 或测试，不能才进 `AGENTS.md`。存量规则不用急着清理，碰到失效或互相打架时再改。

### 4.2 质量层：lint + test

```yaml
# .golangci.yml
linters:
  enable:
    - govet
    - staticcheck
    - errcheck
    - ineffassign
    - unused
    - revive
    - gosec
    - depguard    # 用于禁越层引用
```

**快慢两档**（别把所有检查塞进一条命令，否则 Agent 会绕过它）：

```makefile
# 快档：只读、秒级，Agent 每次改完都跑
check:
	test -z "$(shell gofmt -l .)" || (gofmt -l . && exit 1)
	test -z "$(shell goimports -l .)" || (goimports -l . && exit 1)
	go vet ./...
	golangci-lint run ./...
	go test -json ./...

# 慢档：PR / CI 跑；耗时以实测为准，不追求固定秒数
verify: check gen-check
	go test -race ./...
	govulncheck ./...
```

- 快档严格**只读**：`gofmt -l` / `goimports -l` 只列文件不落盘，格式化写操作单独放 `make fmt`。
- 快档要"短到 Agent 愿意每次跑"，实际耗时贴进 `AGENTS.md`，超过一两分钟就该拆包跑（`go test ./internal/logic/...`）。
- `-race`、`govulncheck`、`gen-check` 属于慢档，不进 `make check`。
- `golint` 已废弃，不要用。

**测试最小集**（不追覆盖率 KPI，只留能拦住回归的）：

- 每修一个 bug 留一条回归测试：用触发该 bug 的输入，修完必须由红转绿
- 主链路一条冒烟测试：`gtest` + `httptest`，覆盖 路由 → controller → logic → dao（或 mock dao）
- 关键不变量断言：`ScanAndCount` 总数与列表一致、事务失败整体回滚、错误码映射稳定、`ctx` 取消能中断查询
- 覆盖率只作参考指标；性能相关改动才要求 benchmark 基线（`go test -bench` + `benchstat`），普通功能不用背 benchmark 回归

### 4.3 结构层：防越层 + 防漂移

**依赖方向**（depguard 思路）：

```yaml
# internal/logic 下禁止出现
denied:
  - pkg: github.com/gogf/gf/v2/database/gdb
  - pkg: <项目>/internal/controller
```

**生成物一致性**（CI 必跑）：

```makefile
gen-check:
	gf gen dao
	git diff --exit-code || (echo "生成物漂移，请重新 gen 并提交"; exit 1)
```

**API 兼容**（对外 SDK 才需要）：

```bash
go install golang.org/x/exp/cmd/apidiff@latest
apidiff -m old new
```

### 4.4 环境层：让行为确定

```bash
export GOFLAGS=-mod=readonly   # 禁止隐式改 go.mod/go.sum
export GOTOOLCHAIN=local       # 禁止自动换 Go 版本
export GOPROXY=<公司代理>
```

`-mod=readonly` 尤其重要：AI 想偷偷 `go get` 会直接报错，被迫走"显式改 go.mod + 说明理由"的正规流程。

### 4.5 上下文层增强：Skill / MCP

| 工具 | 放什么 | 不放什么 |
|---|---|---|
| Skill | 「新增 API 五步法」「修 bug 流程」「发布流程」 | 质量规则（那是 lint 的活） |
| MCP | Git/CI 日志、只读 DB、文档检索 | 生产写权限、密钥 |

默认只读，写操作要审批，所有外部动作留审计日志。

每个 Skill 必须写清**完成定义 + 自检命令**，例如"新增 API"的完成定义是：`make check` 全绿 + `make verify` 无 diff + 接口文档/测试已补。没有完成定义的 Skill 只会产出"看起来做完了"。

Agent 做的清理、重构类改动要**小步、可 revert、与功能提交分开**，不要混在一次提交里。

### 4.6 探索库 API：`go doc`

AI 幻觉 API 是 Go 项目最高频的错误，解药是官方命令：

```bash
go doc -all <pkg>                    # 全量 API 面
go doc -all <pkg>.<Type>             # 某类型的全部方法
go doc -src <pkg>.<Func>             # 直接看实现
go doc -all <pkg> | grep -E '^(func|type|    func)'   # 只要签名
gopls workspace_symbol <Name>        # 跨包搜符号
```

写进 `AGENTS.md` 的硬规则：

> 使用任何第三方库前，必须先 `go doc -all <pkg>` 确认符号存在，禁止凭记忆编写调用。

---

## 5. GoFrame 五条红线

| # | 红线 | 为什么危险 | 怎么拦 |
|---|---|---|---|
| 1 | logic 里直接 `g.DB()` | 表名字段散落，改表找不到 | depguard 禁 import `gdb` |
| 2 | 手改 `entity` / `do` | 下次 gen 覆盖或冲突 | CI 跑 gen + `git diff` |
| 3 | 忘传 `ctx`，写 `context.Background()` | 丢 traceId、断事务传播 | review；同类误用出现两次以上再补 lint |
| 4 | `gerror.New` 代替 `gerror.NewCode` | 前端拿不到错误码 | 约定 + review；先集中定义错误码，再按需 grep/自定义检查 |
| 5 | controller 里写业务分支 | 分层直接散架 | review + 长度/复杂度 linter（如 `funlen`，按需开） |

补充约定：

- 错误码集中定义在 `internal/consts`，禁止魔法数字
- 事务内继续用 `dao.Xxx.Ctx(ctx)`，框架自动复用 tx，**不要手动传 tx**
- 写入用 `do`，读取用 `entity`，禁止混用
- 查询显式 `Select` 字段，禁止 `SELECT *`
- 列表用 `ScanAndCount`，禁止 count + list 两次查询
- 日志必须 `g.Log().Infof(ctx, ...)`，带 ctx

---

## 6. 工具速查

| 需求 | 工具 |
|---|---|
| 统一入口 | `make check`（快档）/ `make verify`（慢档） |
| 写格式化 | `make fmt`（`gofmt -w` / `goimports -w`） |
| 格式 | `gofmt` + `goimports` |
| 静态检查 | `golangci-lint` |
| 依赖方向 | `depguard` / `go-arch-lint` |
| 生成物漂移 | `gf gen` + `git diff --exit-code` |
| 并发安全 | `go test -race` + `goleak` |
| 漏洞 | `govulncheck` |
| API 兼容 | `apidiff` |
| 探索库 API | `go doc -all` |
| 跨包搜符号 | `gopls workspace_symbol` |
| 依赖为何存在 | `go mod why -m` |
| 死代码 | `deadcode` |

---

## 7. 落地清单

**第一周（最小可用）**

- [ ] 写 `AGENTS.md`，六块齐全，含"复述 + 附命令输出"的完成定义
- [ ] `Makefile` 提供 `make check`（快档）与 `make fmt`，实测耗时写进 `AGENTS.md`
- [ ] `.golangci.yml` 开基础 linter
- [ ] 主链路一条冒烟测试；定下"修 bug 必须留回归测试"
- [ ] CI 跑 `make verify`（build + lint + test + race）
- [ ] 约定 feature 分支 + PR review

**第二周（堵主要漏洞）**

- [ ] depguard 配依赖方向规则
- [ ] CI 加 `gen-check`（gen 后 `git diff`）
- [ ] `GOFLAGS=-mod=readonly` 写进 Makefile
- [ ] `AGENTS.md` 加「先 `go doc` 再写代码」条款
- [ ] 做一遍"故意做错"验收（见下）

**第三周（增强）**

- [ ] `govulncheck` 进 CI
- [ ] Skill 沉淀「新增 API」「修 bug」流程，各带完成定义 + 自检命令
- [ ] MCP 接 Git / CI 日志（只读）
- [ ] 按需：覆盖率趋势；性能改动才补 benchmark 基线

**门禁验收：故意做错必须变红**

门禁没红过，就不知道它是否真的生效。配置完成后至少验这三条：

1. 在 `internal/logic` 里临时 import `gdb` 并调用 `g.DB()` → `make check` 必须报 depguard 错
2. 手改 `internal/entity` 或 `do` 中任一生成字段 → `gen-check` 必须非零退出
3. 回退一个已修 bug 的修复、保留回归测试 → 对应测试必须失败

验收后记得还原代码。以后每新增一条门禁，补一个同样思路的反例即可，不用给每条规则都写反向测试。

**上线前自检（6 条，可机械核对）**

- [ ] 新成员只看 `AGENTS.md` 就能跑通 `make check`
- [ ] 故意越层 / 手改生成物 / 回退 bug 修复，三类反例都能让门禁变红
- [ ] `make check` 是只读的，能重复跑出相同结果
- [ ] 每个 Skill 都写了完成定义 + 自检命令
- [ ] 最近的 PR 里能看到命令与输出，而不只是"已完成"
- [ ] `AGENTS.md` 里没有"尽量 / 建议 / 最佳实践"这类无法判定的句子

---

**核心结论**：GoFrame 项目的 AI 约束，本质是把框架的分层意图翻译成**机器能判定的规则**。`AGENTS.md` 负责说清楚，`make check`（快档）负责随时卡住，`make verify` 与 `gen-check` 负责兜住慢检查与生成物漂移，回归测试负责防旧病复发，人工 review 负责兜底。再配上"复述目标 + 交付附命令输出"这两条低成本约束，AI 才能从"能写代码"变成"能安全迭代"。
