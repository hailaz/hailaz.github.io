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

约束分四层，缺一层就会出现盲区。

```mermaid
flowchart LR
    subgraph L1["① 上下文层<br/>告诉 AI 怎么做"]
        A1["AGENTS.md<br/>目录·命令·规范·禁区"]
        A2["Skill<br/>API开发·修bug·发布"]
    end
    subgraph L2["② 质量层<br/>判断做得对不对"]
        B1["gofmt / goimports"]
        B2["golangci-lint"]
        B3["go test / -race"]
        B4["govulncheck / gosec"]
    end
    subgraph L3["③ 结构层<br/>防止架构被打穿"]
        C1["depguard<br/>依赖方向"]
        C2["gen 一致性<br/>git diff --exit-code"]
        C3["apidiff<br/>API 兼容"]
    end
    subgraph L4["④ 流程层<br/>人来兜底"]
        D1["feature 分支"]
        D2["PR + review"]
        D3["回滚预案"]
    end
    L1 --> L2 --> L3 --> L4
```

| 层 | 载体 | 是否必需 |
|---|---|---|
| 上下文层 | `AGENTS.md` | 必需 |
| 质量层 | lint / test / CI | 必需 |
| 结构层 | depguard / gen 校验 | 强烈建议 |
| 流程层 | 分支策略 / PR | 必需 |
| 增强层 | Skill / MCP | 按需 |

---

## 2. 分层职责与依赖方向

GoFrame 的分层是框架给的，AI 的主要破坏力在于**越层调用**。

```mermaid
flowchart LR
    API["api<br/>入参/出参结构体"] --> CTRL["controller<br/>收参·调service·返回"]
    CTRL --> SVC["service<br/>接口定义（生成）"]
    SVC --> LOGIC["logic<br/>业务实现"]
    LOGIC --> DAO["dao<br/>唯一数据访问入口"]
    DAO --> DB[("DB")]

    CTRL -. "❌ 禁止直连" .-> DAO
    LOGIC -. "❌ 禁止直连 g.DB()" .-> DB
    LOGIC -. "❌ 禁止反向依赖" .-> CTRL
```

| 层 | 允许 | 禁止 |
|---|---|---|
| `api` | 结构体、`g.Meta`、`v` 校验 tag | 任何逻辑 |
| `controller` | 收参、调 service、返回 | 业务分支、SQL、直接调 dao |
| `logic` | 业务编排、调 dao、互调 | 调 controller、`g.DB()` |
| `dao` | 表名、字段、SQL | 业务逻辑 |

**可执行化**：用 `depguard` 把上表的"禁止"列写成规则，比写十遍文档有效。

---

## 3. AI 迭代工作流

```mermaid
flowchart TD
    T["任务下达"] --> R["读 AGENTS.md<br/>确认命令与禁区"]
    R --> D{"用到陌生库?"}
    D -->|是| DOC["go doc -all pkg<br/>确认 API 存在"]
    D -->|否| W
    DOC --> W["改代码"]
    W --> G{"改了源文件?<br/>表结构 / logic / proto"}
    G -->|是| GEN["gf gen dao / service"]
    G -->|否| CK
    GEN --> CK["make check"]
    CK --> F{"全绿?"}
    F -->|否| LOG["读结构化日志<br/>test -json / lint json"]
    LOG --> W
    F -->|是| DF{"diff 聚焦?<br/>无无关格式化"}
    DF -->|否| W
    DF -->|是| PR["提 PR"]
    PR --> RV["人工 review"]
    RV --> MG["合并"]
    MG --> RB["保留回滚点"]
```

关键卡点三个：

1. **`go doc` 前置** — 消灭 API 幻觉
2. **`make check` 单一入口** — 消灭"猜命令"
3. **`git diff --exit-code`** — 消灭生成物漂移

---

## 4. 约束清单（按层）

### 4.1 上下文层：`AGENTS.md`

必须包含六块，且**命令必须真实可跑**：

```
1. 项目概览     框架版本 / 入口 / 分层 / 配置文件
2. 常用命令     统一收敛到 make check
3. 依赖方向     谁能调谁，写死
4. 生成代码禁区 哪些目录禁止手改
5. 编码规范     错误码 / ctx / 事务 / 日志
6. 完成定义     check 全绿 + diff 聚焦 + 文档同步
```

反面写法：「请遵循 GoFrame 最佳实践」——无效。
正面写法：「logic 层禁止 import `gdb`」——可校验。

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

```bash
gofmt -w . && goimports -w .
go vet ./...
golangci-lint run ./...
go test ./...
go test -race ./...
govulncheck ./...
```

> `golint` 已废弃，不要用。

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
	gf gen service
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

### 4.5 工具层：Skill / MCP

| 工具 | 放什么 | 不放什么 |
|---|---|---|
| Skill | 「新增 API 五步法」「修 bug 流程」「发布流程」 | 质量规则（那是 lint 的活） |
| MCP | Git/CI 日志、只读 DB、文档检索 | 生产写权限、密钥 |

默认只读，写操作要审批，所有外部动作留审计日志。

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
| 2 | 手改 `entity` / `do` / `service` | 下次 gen 覆盖或冲突 | CI 跑 gen + `git diff` |
| 3 | 忘传 `ctx`，写 `context.Background()` | 丢 traceId、断事务传播 | lint 自定义规则 + review |
| 4 | `gerror.New` 代替 `gerror.NewCode` | 前端拿不到错误码 | 约定 + 自定义 lint |
| 5 | controller 里写业务分支 | 分层直接散架 | 限制方法体行数 |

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
| 统一入口 | `make check` |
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

- [ ] 写 `AGENTS.md`，六块齐全
- [ ] `Makefile` 提供 `make check`
- [ ] `.golangci.yml` 开基础 linter
- [ ] CI 跑 build + lint + test + race
- [ ] 约定 feature 分支 + PR review

**第二周（堵主要漏洞）**

- [ ] depguard 配依赖方向规则
- [ ] CI 加 `gen-check`（gen 后 `git diff`）
- [ ] `GOFLAGS=-mod=readonly` 写进 Makefile
- [ ] `AGENTS.md` 加「先 `go doc` 再写代码」条款

**第三周（增强）**

- [ ] `govulncheck` 进 CI
- [ ] Skill 沉淀「新增 API」「修 bug」流程
- [ ] MCP 接 Git / CI 日志（只读）
- [ ] 覆盖率趋势 + benchmark 回归

---

**核心结论**：GoFrame 项目的 AI 约束，本质是把框架的分层意图翻译成**机器能判定的规则**。`AGENTS.md` 负责说清楚，`make check` 负责卡住，`gen-check` 负责防漂移，人工 review 负责兜底。四者齐备，AI 才能从"能写代码"变成"能安全迭代"。
