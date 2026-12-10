---
title: "第 10 章　第 7 层：判断——规则、技能与 eval 的边界"
sidebar_position: 10
tags:
  - ai
  - agent
  - engineering
  - book
---

## 本章主张

前六层的分工只有一个方向：把原本交给模型临场判断的东西搬进代码，让错误写不出来，或者写出来立刻变红。搬不动的极小一片留在第 7 层，形态是规则、技能与代码评审。这一层唯一的验收方式是评测集（eval）：一条规则拿不出「它起作用」的客观判据，它就不是知识，只是信念。

## 10.1 只有工具判不了的才写规则

先看原文怎么划这条线。2026-12-07（UTC）那帖里，她在列出七层清单之前先写了一段边界说明：

> here's a big (not exhaustive) list of things i extracted from my AIE talk you can ask your agents to research for you and explain. the best part is that you as a software engineer can upgrade your craft and learn about these things and implement it yourself in your codebase.
>
> most of these techniques push agent judgment into determinism, leading to more predictable results, and much more token efficiency as your codebase governs itself. and it doesn't lock you into any vendor's proprietary products, since it's code you own yourself.
>
> there is a tiny sliver of things that require agent judgment in the form of rules or skills. these need to be eval-ed so you can rigorously confirm if they actually improve outcomes or not. but you can build an eval suite for this yourself easily with any harness, just ask your agent [S14]

这段里有三个词值得抠出来：`most of these techniques`（大多数技巧）、`push agent judgment into determinism`（把 Agent 判断推入确定性）、`a tiny sliver`（极小的一片）。它们合起来说的是一件工程事实：前六层不是第 7 层的补充，前六层是主体；第 7 层是残差，而且是被压缩到最小之后仍然剩下的残差。

所以每次想写一条规则，先问一句：上面六层里有没有一层能判定它。能判定的写进规则，等于把确定性换回概率——你付出的是每次调用都重新读一遍上下文，换回来的是一次「模型可能这次同意」的概率。

判定的分档可以直接按工具的判定方式排：

| 一句诉求 | 机器靠什么判定 | 应落在 | 判据长什么样 |
|---|---|---|---|
| 订单不能同时是已支付与已取消 | 编译器 | 第 1 层 | 非法组合编译失败 |
| ui 目录不许直接 import db 目录 | 静态分析 | 第 2 层 | Lint 违规，CI 变红 |
| 空输入必须返回空集合而不是 null | 测试 | 第 3 层 | 性质测试通过 |
| 错误信息必须给出下一步动作 | 没有工具能判定 | 第 7 层 | 人工评审 + 评测集 |

这张表的用法是自上而下扫：只要某一行能落到表里更靠上的那一层，就不要把它写成第 7 层的规则。反过来，第 4 行这种句子无论写得多细，也只能由人来判——把它做成 Lint 是自欺，因为「下一步动作是否有用」不是语法性质。

这里有一条与第 11 章相关的隐藏依赖：第 2 层的规则能写得多稳，取决于第 1 层把状态收敛成了什么。状态还是字符串或布尔组合时，Lint 只能匹配字面量，规则数量会随写法变体一起膨胀；状态变成可命名的类型之后，一条规则能覆盖一整类写法。跳过第 1 层直接写第 7 层规则的人，通常会在半年后发现自己的规则文件比代码还长。

文本本身的成本也要算进来。四天前（2026-12-03，UTC）她写过一句更硬的话：

> increasingly feel like most if not all of the unstructured text you have in your codebase is a liability
>
> if you're being disciplined about it you should run evals. you may be surprised to see that it can hurt model performance
>
> much better to make it obvious in code so no text is needed [S10]

中间那句最容易被跳过，因为它的结论可能是否定的：文本可能让模型表现变差。规则是文本的一种，同一条结论适用于它。这句话把一个默认假设翻了过来——规则的存在不是零成本，它占上下文、参与每一次推理、并且在被误读时产生错误引导。

由此得到规则的三个必填字段：触发条件、可观察的期望、判据。缺第三条的，不是规则，是偏好。偏好应该留在评审口径、代码风格工具、或者个人习惯里，不该以规则的名义常驻上下文。多数仓库的 AGENTS.md 膨胀，原因就是偏好被写成了规则的格式。

## 10.2 技能（Skill）的收敛形态

技能是把一段多步流程连同它的验收标准打包成的可调用单元。它与规则的区别在于承载量：规则约束单点行为，技能承载流程，并且自己在流程末尾给出验收面。相同点是两者都在第 7 层，都要被评测。

技能的失效方式比规则更隐蔽。规则失效是「挡不住错」，你能看见；技能失效是「没人调用」，或者「调用了但没有更好」，你通常看不见，因为它安静地躺在目录里。

中文社区有一份 pstack 的使用体验，讲得比设计文档更接近使用者的直觉：

> 我认为它是完全傻瓜式的，就是为了给Agent 一个明确目标和可判定的验收标准，让它自己验证工作。
>
> 入口就一个 /poteto-mode，其他就不用管了，内部怎么跑的流程我也没认真看过，不用记那么多 playbook。
>
> 我觉得现在最重要就是设定要做任务的 done 条件 写的越详细，效果也好 [S23]

这段是使用者的主观体验，不是 pstack 的设计说明〔转述 S23〕。但它指出的收敛方向可以照抄：入口一个，验收前置，流程细节允许被隐藏。一个需要用户记住五个子命令、并且要先读一遍 playbook 才知道该用哪个的技能集合，本质上是一份需要人肉索引的文档。

关于技能内部该长什么样，另一份转述给出了一个可以当模板的细节：

> 3. /interrogate：让多个 Agent 挑战同一项改动
> 这个 skill 会同时派出多个对抗性子 Agent，每个 Agent 都用自己的方式去攻击你这次的改动。
> 但每个发现都必须过一道硬门槛：能用一条命令和它的真实输出来证明问题真实存在。跑完后再重新执行每条命令核实，只留下真正能破坏意图的问题；同一个根因的合并，没跑通的一律丢掉 [S27]

「能用一条命令和它的真实输出来证明问题真实存在」这句话，是整段里最硬的一条要求。它把每一步的产出从一句结论改成了一个可执行证据，并且规定了「没跑通的一律丢掉」这个默认动作。技能内部的每一步都该长成这样：产出是可执行的，丢弃是默认的，保留需要证明。

把上面的观察压成四项体检，可以直接用来判断一个技能是否收敛：

| 体检项 | 收敛的形态 | 未收敛的信号 |
|---|---|---|
| 入口数 | 一个入口，其余是内部细节 | 要用对得先记住多个子命令 |
| 验收位置 | 调用前就写明 done 条件 | 产出之后再补一段解释 |
| 步骤数随使用 | 稳定或下降 | 每踩一次坑就加一条 |
| 调用率 | 高频技能有明确的适用场景 | 半数技能一个月内零调用 |

四项里最容易忽略的是第三项。技能的步骤数只增不减，说明它承载的不是稳定流程，而是尚未收敛的探索；这时的正确形态是笔记，不是技能。技能是流程的压缩，压缩的前提是流程已经稳定。

技能还有一条常被漏掉的验收：不用它是否更差。只证明「用了更好」不够，因为模型本来就可能做对，用了更好可能只是安慰剂；只有「不用更差」才说明这个技能提供了不可替代的约束。这条验收在 10.3 的三条件设计里对应 A 与 C 的对照。

## 10.3 用消融实验证明一条规则有用

原文把方法写全了。这段是 2026-12-03（UTC）的提示词，可以直接复制给 Agent：

> 3. Run a blinded ablation eval before keeping any remaining instructions/skills:
>    - Pick 1 to 2 representative real tasks from this repo with an objective rubric and stress tests.
>    - Pre-register a prune rule before running (for example: drop the larger text set unless its median beats the smaller set by at least 2 points).
>    - Run 3 fresh isolated replicates per condition on clean commits that differ ONLY in the text under test:
>      - A: full current instructions/skills
>      - B: domain-only instructions
>      - C: minimal root instructions only (0 skills/extra docs)
>    - Audit transcripts for leaks (verify which files were actually opened vs just sitting in the system prompt).
>    - Grade blinded diffs + built artifacts only (strip branch names, SHAs, and notes) using a separate judge model + automated probe tests. [S11]

这段里有五个动作，缺任何一个，实验就不成立：任务与评分表、预注册剪枝规则、三条件三次重复、泄漏审计、盲评。其中两条最容易被省略——三次重复，以及「只差被测文本」的干净提交。省掉前者的后果是分不清效果与波动；省掉后者的后果是无法归因，因为你同时改了两个变量。

另一帖把它压成了两条：

> it’s kind of a cheat code to sprinkle in “empirical(ly)” into your prompts
>
> • be empirical
> • prove empirically [S06]

`be empirical` 在这里不是语气，是一个实验设计问题：你要拿什么数来支持「这条规则有用」。

三条件的设计值得单独看，因为它同时回答了「有没有用」和「值不值」两个问题：

| 条件 | 保留什么 | 回答的问题 |
|---|---|---|
| A | 全量指令与技能 | 现状下能做到什么程度 |
| B | 只留领域指令 | 领域知识是否在起作用 |
| C | 只留根最小指令 | 这些文本是不是本来就不必要 |

A 与 C 的差回答「这套文本整体值不值」；A 与 B 的差回答「技能与细则值不值」。只跑 A 与 C 的人，会把技能的效果和根指令的效果混在一起，最后得出的结论只能是「要么全留要么全删」。

三次独立重复的作用是给出一个中位数，而不是一个点。单次运行的结果里混着任务本身的方差：模型这一次是否恰好想到、上下文是否恰好被裁掉、外部依赖是否恰好慢。三次取中位数，是把「恰好」和「有效」分开的最低成本做法。

泄漏审计是这段里最少见、也最该抄的一条。它要求核对 transcript：某个文件究竟被打开过，还是只是躺在系统提示里没被读到。如果规则从未被打开，你测到的不是内容，而是占位成本——这时无论结论是正是负，都归因错了对象。

盲评的要求同样具体：只给 diff 与构建产物，剥掉分支名、SHA、注释，用独立的 judge 模型加自动探针测试。原因很朴素——执行者知道自己处在哪个条件里，它会在措辞上暴露；只要评审者能看见条件标签，「规则有用」就会变成「规则被期待有用」。

常见的四种失败，每一种都会让结论作废：

- **变量不止一个。** 改文本的同时顺手改了任务描述，分数变化无法归因。
- **评分表太粗。** 三档里两档都能拿满分，等于没有分辨力；先让评分表在 C 条件上分出高低，再上实验。
- **泄漏。** 被测文本从未被打开，测的是上下文占位。
- **自评。** 同一个 Agent 既执行又打分，分数会跟着期望走。

## 10.4 预注册剪枝规则

预注册的意思很窄：在跑之前把「什么结果算这条规则失败」和「失败之后做什么」写下来，跑完不改。

原文给了一句可以直接抄的模板：除非较大文本集的中位数比小集高出至少 2 分，否则删掉大集〔转述 S11〕。这句话的结构值得拆开——比较对象、统计量、阈值、默认动作，四件东西齐全，所以它可以在看结果之前就判定结果。

把它做成一张卡片，每次新增规则都填一遍：

| 字段 | 填什么 | 例子 |
|---|---|---|
| 被测文本 | 唯一的变量 | review-checklist.md |
| 比较对象 | 对照组 | C：仅根最小指令 |
| 统计量 | 用什么比 | 三次 rubric 总分的中位数 |
| 阈值 | 高出多少才算赢 | 2 分 |
| 默认动作 | 输了做什么 | 删（不是归档） |
| 到期 | 何时复核 | 一个固定日期 |

「默认动作」这一栏是整张卡的重心，也是它与普通实验记录的区别。系统里加一条规则不需要任何人签字，删一条规则要有人负责；默认值决定这个系统往哪个方向漂。如果默认动作写成「保留」，第 7 层只会单向增厚，两年后没人说得清哪条规则还在起作用。预注册把「删」从一次决策变成一次执行——跑之前就决定了，跑的时候不需要再争论。

到期那一栏负责代谢。每条规则带一个复核日，到点没有复评就按预注册的默认动作处理。没有这一栏，规则的生命周期是无限的，而它的收益不是。

两个反例值得记住。其一是把「删」换成「归档到 docs/archive 且不设复核」：这不叫剪枝，叫搬家，代价还更高，因为它额外占了一份 git 历史并且仍然是可被 Agent 读到的文本。其二是跑完之后放宽判据（「其实差不多，先留着吧」）：这一次实验的结论作废，因为判据已经被结果污染，你手上没有任何东西可以反驳自己。

## 最小第一步

给最常用的一条规则做一次 A/B 消融，跑之前先写下判据。整个过程两小时以内。

1. **选规则。** 取最近一个月被引用最多的一条 agent-facing 规则。找不到引用记录就说明它没人用，直接进第 6 步。
2. **写判据卡。** 用 10.4 的六个字段填一张，先提交进仓库——提交时间戳就是预注册的证据（`git commit -m 「preregister: <规则名> 消融判据」`）。
3. **造三个只差文本的提交。** `git worktree add ../exp-a main`（b、c 两个目录同法建），只改被测文本：a 留全量，b 删到只剩领域指令，c 只留根最小指令。三个目录的其余文件必须逐字节一致。
4. **每条件跑三次同一任务。** 任务固定、输入固定、评分表固定。评分表至少三项，每项三档：

| 项目 | 0 分 | 1 分 | 2 分 |
|---|---|---|---|
| 目标达成 | 未解决原问题 | 部分解决 | 解决且附证据 |
| 不变量 | 破坏了行为 | 需要人补 | 全部通过 |
| 可解释性 | 只说「改好了」 | 给了结论 | 给了命令与输出 |

5. **盲评。** 把 diff 与产物打成三份匿名包，剥掉分支名、SHA 与注释，交给另一个模型或另一位同事打分；打分者看不到条件标签。
6. **按预注册执行。** 赢了，留下并登记到期日；输了，删，用可恢复的方式（`trash`），删前先查引用（`grep -rn 「<文件名>」 .`）。

## 失败判据

出现下面任一现象，说明第 7 层这一步没做成：

- **构造不出「这条规则起作用」的客观判据。** 这是本章的核心判据：它进不了第 7 层，删。不要用「先留着观察」换时间，观察期没有判据就等于没有观察期。
- **transcript 显示被测文本从未被打开。** 这次实验测的是上下文占位，不是规则内容，结论作废。
- **三次重复的分数区间互相重叠到分不出差异。** 效应小于噪声：要么增加任务样本，要么判定这条规则无效。
- **预注册的判据在跑完之后被改动过。** 结论作废，重做一次，或直接删。
- **技能库的技能数在涨而调用率在跌。** 你的第 7 层在长文档，不在长能力；回 10.2 做四项体检。
