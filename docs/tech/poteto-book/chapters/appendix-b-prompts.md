---
title: "附录 B　提示词库"
sidebar_position: 31
tags:
  - ai
  - agent
  - engineering
  - book
---

四条原帖原文，逐字复制，未改一个词。用法标在每条下面：**可直接复制** 表示拿起来就能用；**需改写** 表示必须先填入你自己的对象与判据，否则等于没写。

## B.1 复述对齐 [S02]

适用：任何超过一次工具调用就该完成的任务的**第一步**。

```
restate in your own words what you think my goals are and what the problem
i'm trying to solve is
```

用法：可直接复制。判据是它复述出来的目标与你脑子里的目标是否一致——不一致就当场纠正，别让它开跑。原帖是这么引出这句的：

> this has become one of my most used prompts recently:
>
> > restate in your own words what you think my goals are and what the problem i'm trying to solve is [S02]

## B.2 四句许愿 [S05]

适用：有可测指标的性能与重构任务。**不适用于**没有度量、或语义边界不清的任务（见第 12 章第三节）。

```
your prompts should feel a little delusional

• make this 100x faster
• delete half the codebase without breaking anything
• turn every bug we've ever fixed into a property test
• find all implicit invariants, formally prove them or find counterexamples
```

用法：需改写。四条各自独立，按任务挑一条；必须同时给出验收面（benchmark 命令、测试、不变量），否则它会以「我优化了」收尾。

## B.3 实证开关 [S06]

适用：任何「它说做完了」的场合。

```
be empirical
prove empirically
```

用法：可加在任何提示词末尾，也可单独追问。它要求的是数据，不是结论；配合第 9 章的反馈回路才有意义——回路不通时，它只能逼出一段自证。

## B.4 文本清债审计 [S11]

适用：迭代了一两个月以上、规则文件越塞越胖的老仓库。这是本书里最长的一条原文，1,850 字符，四条全在。

```
Audit all unstructured agent-facing text in this repo (AGENTS.md, skills, cursor
rules, architecture/spec markdown docs) and replace as much of it as possible with
executable code, types, lints, and tests. Then prove empirically what text actually
earns its context window.

1. Inventory: list every doc, rule, and skill file, its byte size, and classify each
   claim into:
   - Restates code or types (delete)
   - Mechanically enforceable (convert into a linter, compiler check, typed API, or
     test, then delete the prose)
   - Irreducible judgment call (candidate to keep, only if concise)

2. Prune and enforce: move enforceable rules into CI/lints/tests first, delete the
   dead prose, and shrink root instructions to only what automated checks cannot catch.

3. Run a blinded ablation eval before keeping any remaining instructions/skills:
   - Pick 1 to 2 representative real tasks from this repo with an objective rubric and
     stress tests.
   - Pre-register a prune rule before running (for example: drop the larger text set
     unless its median beats the smaller set by at least 2 points).
   - Run 3 fresh isolated replicates per condition on clean commits that differ ONLY
     in the text under test:
     - A: full current instructions/skills
     - B: domain-only instructions
     - C: minimal root instructions only (0 skills/extra docs)
   - Audit transcripts for leaks (verify which files were actually opened vs just
     sitting in the system prompt).
   - Grade blinded diffs + built artifacts only (strip branch names, SHAs, and notes)
     using a separate judge model + automated probe tests.

4. Report the scorecard, which docs/skills were never opened, where extra text hurt or
   helped, and delete everything that fails the pre-registered prune rule. Turn any
   recurring failure modes into tests or lints, not new prose.
```

用法：需改写。第 1 步可以原样跑（只盘点不删除）；第 3 步的 A/B/C 三组与「预注册剪枝规则」必须换成你仓库里真实存在的任务与评分方式，照抄会得到一份没有意义的分卡。

## B.5 需要改写的三条

| 来源 | 原文形态 | 改写要求 |
|---|---|---|
| [S09] 12 个术语 | 一串名词（土狼时间、顿帧、乐观更新…） | 不能当提示词直接投；要改写成「这一屏在首帧之后 100 毫秒内给出可交互的骨架」这类可判定句子 |
| [S14] 七层清单 | 七节工程清单 | 当作自检表用（见附录 D），不要整段投给模型——它会被当成背景资料而不是任务 |
| [S21] 中文五点版 | 五条祈使句（提升 100 倍、删一半代码…） | 这是转述版，与 [S05] 不同；引用时标〔转述 S21〕，不要与原文混用 |

---

## 使用顺序（本书建议）

1. 动工前：B.1 复述对齐。
2. 有度量的任务：B.2 挑一条 + 附上验收面。
3. 交付验收：B.3 实证开关。
4. 每季度一次：B.4 清债审计，只做第 1 步也有效。
