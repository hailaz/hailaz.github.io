---
title: "第 3 章　确定性的经济学：Token、回滚与可预测性"
sidebar_position: 3
tags:
  - ai
  - agent
  - engineering
  - book
---

## 本章主张

把判断从模型侧搬到代码侧，是同时降低 Token 成本与事故率的唯一杠杆。模型侧的判断每次任务都要重新支付：重读一遍文字，重新推理一次规矩，重新被人发现一次错。代码侧的判断只支付一次，之后每次运行都在替人做同样的裁决。

## 3.1 确定性如何换算成 Token

先拆开一次 Agent 任务的成本。它由三项构成：输入上下文（每条规则、每份文档都要读一遍）、轮次（试错、澄清、重跑）、返工（人发现不对、重写一遍）。三项里只有第一项是显性的，后两项藏在人的时间里。

判断留在模型侧时，三项全都随任务重复。模型每次都要在上下文里携带「这个仓库的规矩」，每次都要重新推理一遍这些规矩是否适用，而失效出现在生成之后——由人或由测试发现，成本是一次 review 加一次重新生成。

三项里最容易被低估的是轮次。一次澄清式往返的代价不是一句话，是把整份上下文重新读一遍，再重新推理一遍；上下文越长，这一轮越贵。判断留在模型侧时，往返是常态而不是例外——模型不知道规矩，只能试，试错了要人指出，指出的过程又要重新读一遍上下文。

判断搬到代码侧之后，形状就变了：上下文里不再需要那段文字，因为编译器、Lint 规则、类型检查已经把结论固化；失效出现在生成之前或生成的同一秒，成本是一次本地命令。延迟从以天计变成以秒计，而延迟本身就是成本。

换算关系不必写成精确公式，但形状可以写清：省下的成本 ≈ 被删掉的规则字节 × 每任务读取次数 + 避免的每次返工所对应的整轮上下文与人工时间。系数高度依赖仓库，本书不给统一倍数；任何声称「删文档一律省几成 Token」的说法都该按转述对待。

社区里有两份旁证，方向一致但口径各异：一份报告输入 Token 省 41%、输出 Token 省 39%、耗时减少 39%〔转述 S29〕；另一份报告 Token 消耗节约 43%、同任务速度提升 30%〔转述 S33〕。两份都没有基线对照，也没有第三方复现，只能当作方向上的旁证，不能当作你仓库的预期值。

边界在成本的那一侧。写检查是一次性投入，但要维护：类型一改，Lint 要跟着改；规则写得太宽会拦住合法写法，写得太窄等于没写。判断线可以算：同一类错误出现的次数乘以每次排查的成本，大于写这条检查的成本时，才值得搬。低于这条线，留在文档里更便宜。

反例必须说：一次性脚本、实验性仓库、下个月就下线的服务，写 Lint 的成本永远收不回来。这类代码库的正确策略是接受高 Token 消耗，而不是先建一套类型系统。

## 3.2 回滚率作为工程指标

Agent 把「写代码」的边际成本压到接近零之后，产量类指标全部失效。行数、提交数、PR 数都在涨，而它们涨的原因只是生成便宜，不是交付变好。用产量衡量 Agent，等于用字数衡量写作。

可用的替代指标是回滚率：被回退或被重写的改动占总改动的比例。它的分子是否定，分母是产出，所以生成变便宜不会把它推高——除非产出的质量真的在下降。

计量不需要新工具，仓库里已经有信号：

```bash
# 显式回滚
git log --oneline --grep='This reverts commit' --since='90 days ago' | wc -l
# 同一文件的重复改动（两周内被改三次以上的文件）
git log --since='14 days ago' --name-only --format='' | sort | uniq -c | sort -rn | head -20
```

两个信号要分开读。显式回滚说明改动被整体否定；重复改动说明改动没有一次做对，或者需求本身在漂移。前者指向质量，后者指向理解偏差。

统计必须分层。功能性改动、清理性改动、迁移性改动的回滚率不在一个量级：清理类改动天然更容易被回滚，因为它动的是别人依赖的旧东西。把三类混在一起算平均值，得到的数字既不能比较也不能行动。

分层不需要复杂机制，靠流程就够：在 PR 模板里加一行 `change-class: feature | cleanup | migration`，三个月后按类汇总回滚率。分类的价值在于它让「这次回滚说明了什么」有答案，否则你只能得到一个平均数，而平均数既不能归因也不能行动。

边界还有两条。回滚不一定因为代码错——产品方向变了也会回滚，所以每条回滚都要人标一次原因，否则指标会退化成噪声。以及，为了让指标好看而不回滚，是把指标操纵成装饰：坏改动留在主干上，回滚率漂亮，事故照旧。

## 3.3 自举式代码库（codebase governs itself）

这套经济学有一个名字，写在 S14 里：

> here's a big (not exhaustive) list of things i extracted from my AIE talk you can ask your agents to research for you and explain. the best part is that you as a software engineer can upgrade your craft and learn about these things and implement it yourself in your codebase.
>
> most of these techniques push agent judgment into determinism, leading to more predictable results, and much more token efficiency as your codebase governs itself. and it doesn't lock you into any vendor's proprietary products, since it's code you own yourself.
>
> there is a tiny sliver of things that require agent judgment in the form of rules or skills. these need to be eval-ed so you can rigorously confirm if they actually improve outcomes or not. but you can build an eval suite for this yourself easily with any harness, just ask your agent
>
> the best "factories" are the ones you build and design yourself with your own code! [S14]

这段把三件事串在同一句里：结果更可预测、Token 更省、代码库自己治理自己。它们不是三个并列的好处，是同一个机制的三个面——当约束住在代码里，仓库自己就会产出信号，Agent 不需要人去描述规矩，人也不需要在 review 里重复裁决。

一个词值得单独拎出来：确定性（determinism）。它不是「模型更听话」，是「同一个输入得到同一个判定」。确定性提高的直接后果是可预测性，可预测性的直接后果是返工率下降，返工率下降的直接后果才是 Token 下降。链条是这样传导的，跳过中间两环直接谈省钱，会把因果讲反。

但自举不能吞掉全部。同一段里有一句限定：剩下一小撮必须靠规则或技能承载，而这一小撮要被评测集（eval）检验过才能留。留下文本的门槛因此不是「写得有道理」，是「在盲测里赢」。她给出的验法是四步：

> 2. Prune and enforce: move enforceable rules into CI/lints/tests first, delete the dead prose, and shrink root instructions to only what automated checks cannot catch.
>
> 3. Run a blinded ablation eval before keeping any remaining instructions/skills:
>    - Pick 1 to 2 representative real tasks from this repo with an objective rubric and stress tests.
>    - Pre-register a prune rule before running (for example: drop the larger text set unless its median beats the smaller set by at least 2 points).
>    - Run 3 fresh isolated replicates per condition on clean commits that differ ONLY in the text under test: [S11]

这一步之所以属于经济学而不是方法学，是因为它给文本定了价：一段文字只有在消融实验里胜过更短的版本，才有资格占用上下文。没有这个价格机制，「这句提示很有用」永远是一句无法反驳的话。

自举的复利也在这里显形。每把一条规则变成检查，下一次任务的上下文更小、失败更早、返工更少；每加一条没验过的规则，方向相反。两条曲线一条上升一条下降，三个月后差距不在百分比，在团队的判断方式。

边界同样明确：自举有上限。命名品味、取舍偏好、什么时候该停下来问人，这些东西机械化不了，硬机械化会伤到合法写法。把「API 命名要一致」写成一条禁词 Lint，结果是拦住了同义词，也拦住了下一个人想清楚命名的机会。

## 3.4 不锁定厂商

约束放在哪里，决定了它能不能带走。放在仓库里——类型、Lint、测试、CI 门禁——换模型、换 harness、换编辑器都不用重写；放在某个产品的规则目录、提示词模板、插件市场收藏里，换一次就重来一次。

这也是 S14 那句 it's code you own yourself 的分量所在。它不是在讲开源偏好，是在讲资产归属：能被你 diff、能进 code review、能跟着仓库迁移的东西才是资产；只存在于某个控制台里的配置是租来的。

社区对她的 bot 模板有一份整理：Samwise 负责定期清理、让代码更确定性、可验证、也更省 Token，此外还有几个 bot 分别做 bot 设计、监控与摘要〔转述 S32〕。这类工具的价值在入口，不在资产——它们把「该清理了」变成例程，但清理出来的约束仍然要落进你自己的仓库。

边界要防止一种反向锁定：为了「不被厂商锁定」而自建一套 harness，最后被自己的人力和维护成本锁死。不锁定不等于不用厂商工具，它等于把可迁移的部分留在仓库里，把不可迁移的部分当可替换件，并且知道哪部分是哪个。

判据可以做成一次破坏性检查：把某个 harness 的规则目录整体删除，只留仓库里的检查，跑一遍同类任务，看 CI 是否仍然拦住同样的错误。拦得住，说明约束在代码里；拦不住，说明你以为的资产其实是一份租赁合同。

还有一种更便宜的判据，不用删任何东西：把仓库里的约束整理成一页纸，交给一个从没用过当前 harness 的人（或另一个 harness），限时十分钟，看能不能复现同样的拦截。复现不了，说明真正起作用的约束还留在某个控制台的配置里。

## 最小第一步

为一个真实任务记一次 baseline，字段固定，落在仓库里而不是会话里。

```bash
# 1) 固定仓库状态
git rev-parse --short HEAD
# 2) 记录墙钟耗时与内存峰值（把 <命令> 换成你的测试或构建命令）
/usr/bin/time -f 'wall %e s  maxrss %M KB' <命令>
```

五个字段缺一不可，记进 `docs/agent-baseline.md` 或 PR 描述：

| 字段 | 取值方式 |
|---|---|
| commit | `git rev-parse --short HEAD` |
| 任务描述 | 一句话，含验收标准 |
| 输入／输出 Token | 运行记录里的用量输出，原样抄 |
| 墙钟耗时 | `/usr/bin/time` 的 wall 值 |
| 人工返工次数 | review 打回的轮数，或人工改写的 diff 行数 |

同一任务跑三次，取中位数。只跑一次的数字不是 baseline，是一次观测；没有中位数的对照会在下一次被自己的噪声推翻。

## 失败判据

- 三个月内没有可对比的 baseline。本章的收益论证就退化成口号——删掉 3.1 的量化结论，只保留「把判断搬到代码侧」这个方向，别再引用任何节省比例。
- 只记了 Token，没记人工返工次数。指标只有一条腿，无法判断成本是不是只是从模型转移到了人身上。
- baseline 只存在于会话记录里。会话会丢，仓库不会；找不到的 baseline 等于没有。
- 拿别人帖子里的比例当自己仓库的结论。那是〔转述〕，不是〔实测〕；两者混用会让后续所有判断失去依据。
