---
title: "第 9 章　第 6 层：反馈回路——让前五层对 Agent 可用"
sidebar_position: 9
tags:
  - ai
  - agent
  - engineering
  - book
---

## 本章主张

前五层的价值完全取决于 Agent 能否在 60 秒内拿到确定信号。回路不是自动化的一部分，它是前五层能否被使用的前提：信号进不了 Agent 的上下文，那一层对它就等于不存在。判断回路是否成立只看一件事——Agent 交付时给的是命令输出，还是「我改好了」。

## 一、原文：让上面所有东西可用的那一层

她把这一层的括注写成 `what makes all of the above usable by agents`：

> 6. The feedback loop (what makes all of the above usable by agents)
>
> • CI gates, hermetic and reproducible builds, sandboxed environments
> • Fast test loops, evals [S14]

这句括注把性质说清楚了：它不是又一层的检查，而是前五层的可访问性。两条 bullet 的分工也很明确——CI 门禁、封闭可复现构建、沙箱环境解决「信号从哪来」；快测循环、评测集（eval）解决「信号多快到」。缺一组，前五层都会退化成配置文件。

关于代码里的文本为什么值得怀疑，她另有一条更直接的说法：

> increasingly feel like most if not all of the unstructured text you have in your codebase is a liability
>
> if you're being disciplined about it you should run evals. you may be surprised to see that it can hurt model performance
>
> much better to make it obvious in code so no text is needed [S10]

`it can hurt model performance` 这句话值得单独停一下。它推翻了「多给点上下文总没坏处」的默认假设，也解释了为什么第 7 层需要评测集：规则不是免费的，它可能让结果变差，而你没有 eval 就看不出来。

**为什么它能拦住 Agent。** 因为 Agent 只对它能观察到的状态做优化。一个它看不见的红灯，与绿灯在行为上没有区别；一次它读不到的成本，与零成本没有区别。人在回路里可以靠「感觉不对」补位，Agent 没有这个补位通道——它必须拿到可解析的失败信号，否则它会用最省事的策略填补空白：宣称完成。

## 二、9.1 CI 门禁与封闭可复现构建

CI 门禁（CI gate）的唯一判据是「它能失败」。一条从不失败的门禁不是门禁，是仪式。判断方法很土：在分支上故意引入一个类型错误、一条 Lint 违规、一个失败的断言，看门禁是否在预期时间内给出非零退出码。三种都没拦住，说明门禁是摆设。

门禁的形态应该是一条入口命令，而不是一堆分散的 workflow：

```make
check: typecheck lint test-affected invariants
	@echo "check ok"

typecheck:
	pnpm -r exec tsc --noEmit
lint:
	pnpm -r exec eslint . --max-warnings 0
test-affected:
	pnpm exec vitest run --changed origin/main
invariants:
	node tools/inject-check.mjs   # 第 7 章的注入自检、第 8 章的不变量开关检查
```

封闭可复现构建（hermetic build）接着回答另一个问题：同样的输入，是不是永远得到同样的输出。要求不高但缺一不可——依赖版本锁定、工具链版本锁定、构建过程不联网、不读未声明的环境变量、产物带 digest。理由不是洁癖：Agent 的失败诊断完全依赖「同输入同输出」，一个随机的红绿会让它开始猜，而猜出来的修复通常会把代码改坏。

**为什么它能拦住 Agent。** 门禁是最难被措辞绕过的一层验收：它不接受解释，只接受退出码。而且它可以在合并之前自动重跑，这意味着 Agent 的「我做完了」必须翻译成一条别人也能跑出来的命令——翻译不出来的部分，通常就是不成立的部分。

**成本在哪。** 构建时间（靠缓存与并行摊平）、镜像与工具链的维护、以及升级成本——把工具链钉死意味着升级要一次做完，不能一点点漂。第三项最容易被低估：钉得越死，升级那天的跨度越大。

**什么信号说明这条没起作用。** 本地绿、CI 红（两套环境已经分叉，Agent 拿到的信号是错的）；CI 绿而线上红，且红的原因本可以被静态检查覆盖（门禁覆盖不全，回第 5 章）；门禁步骤被设成允许失败，或者超时后静默跳过；提交里出现跳过 CI 的标记；以及门禁只在合并请求上跑，Agent 在本地永远看不到它。

## 三、9.2 沙箱与快测循环

60 秒这个数字不是美学指标，是迭代节律的临界点。低于它，验证会变成习惯：改一行、跑一次、看输出、再改。高于它，Agent 会开始跳过验证、批量猜测、把多次改动堆在一次验证里——一旦失败，它要面对的是一个混合了五个改动的红灯，定位成本立刻翻倍。

**为什么它能拦住 Agent。** 迟到的信号等于没有信号：Agent 的下一轮决策只基于它此刻能看到的东西。把回路压进一分钟，它才可能把「验证」当成改代码的一部分，而不是交付前的一道仪式；压不进去，它就必然会用猜测填补这段等待。

拆预算的顺序是固定的：先看依赖安装，再看构建，再看测试选择，最后看报告。四段里通常有一段占了大部分时间，把它压下来就够了，不需要全面优化。

- **依赖安装**：预构建镜像 + 本地缓存卷；冷启动一次，之后命中缓存。
- **构建**：增量编译；把不常变的包预编译进镜像。
- **测试选择**：用依赖图算受影响包，只跑它们；这条通常收益最大，也最容易被跳过。
- **报告**：失败时只打印首个失败项与复现命令，不要把整份日志灌进上下文。

沙箱（sandbox）回答的是「在我这跑不了」这个借口。一次性容器、无网络、只挂载工作树、预置工具链：同一个镜像既跑本地也跑 CI，环境分叉从根上消失。

**成本在哪。** 镜像体积与更新频率（工具链一变就要重建）、缓存的正确性（缓存键写错会给出假绿，这是最坏的一种失败）、以及受影响包计算的准确性——依赖图不全时，你会跳过本该跑的测试。

**什么信号说明这条没起作用。** Agent 连续多次改动都不跑验证（它已经学会了跑不起）；测试在 CI 跑而本地默认跳过；缓存命中率长期偏低，说明缓存键设计有问题；以及测试选择把跨包依赖漏掉了——症状是本地绿、CI 红，且红的是「没被选中的那个包」。

## 四、9.3 评测集（eval）

评测集是这一层里唯一能对「规则与技能」做证伪的工具。它要回答的问题很具体：这条指令、这个技能、这份文档，是否真的改善了结果。原帖给出的四步可以直接照抄：

> 3. Run a blinded ablation eval before keeping any remaining instructions/skills:
>    - Pick 1 to 2 representative real tasks from this repo with an objective rubric and stress tests.
>    - Pre-register a prune rule before running (for example: drop the larger text set unless its median beats the smaller set by at least 2 points).
>    - Run 3 fresh isolated replicates per condition on clean commits that differ ONLY in the text under test:
>      - A: full current instructions/skills
>      - B: domain-only instructions
>      - C: minimal root instructions only (0 skills/extra docs) [S11]

最后两行是防作弊细则，单独摘出来看：

>    - Audit transcripts for leaks (verify which files were actually opened vs just sitting in the system prompt).
>    - Grade blinded diffs + built artifacts only (strip branch names, SHAs, and notes) using a separate judge model + automated probe tests. [S11]

四步里最容易被省略的是第二步和最后一步。预注册剪枝规则（pre-registered prune rule）的意思是：看结果之前先把判据写下来，否则你会为任何结果找到解释。盲评的意思是：评分者不能知道哪份 diff 来自哪个分组——分支名、提交号、备注都要剥掉，否则「我知道这是 A 组」会渗进分数。第三组 C 的存在同样关键：没有「零技能」基线，你测不出技能带来了什么，只测出了「有技能时也不差」。而 transcript 审计回答的是另一个问题：那些被塞进系统提示词的文件，到底有没有被打开过——没被打开的文件，占的是上下文，不是能力。

而为这份 eval 做前置清洁时，保守的那一版流程值得抄——它把「不可逆」当成主要风险来防：

> Safety rules:
> - Confirm `git status` is clean and record the baseline commit first; use small, revertible commits.
> - Remove old files recoverably (e.g., `trash` / OS recycle bin, never destructive `rm`), and check all code/script/CI/doc references first so nothing breaks.
> - Never delete `CHANGELOG*` or `LICENSE`. Reconcile human entrypoints (`README*`, `CONTRIBUTING*`) against current code only—do not ablation-delete them.
> - For `AGENTS.md` (and other root instruction files), prepare an optimized draft + diff for my review first; do **not** overwrite or remove the old version until I approve. [S30]

这段的工程含义是：eval 的对照组必须建立在干净、可回退的提交上，否则你无法判断差异来自文本还是来自别的改动。

**成本在哪。** 标定是最大的一块：每个任务要有客观评分标准与自动探针，这活儿一次只能标一两个任务。其次是噪声：同一条指令重复跑，结果会有方差，所以原帖要求每个条件跑多次独立重复。第三是维护：仓库演进之后，旧任务会失效，eval 需要定期换题。

**什么信号说明这条没起作用。** eval 分数与线上返工率不一致（说明测的是错的东西）；eval 从不失败（任务太容易，或者判据太松）；规则改动不跑 eval（把它当装饰）；以及评分者能看到分组信息（盲评失效，分数不可信）。

## 五、9.4 为什么 Agent 看不见的红灯等于没有

信号要可用，需要三件东西同时成立，缺一件就等于没有。

1. **可解析。** 失败输出的前三行要能回答：哪一项失败、在哪个文件哪一行、用什么命令复现。把整份日志倒进上下文是最常见的错误——它把「有信号」变成「有噪声」，Agent 会在噪声里挑错重点。
2. **同上下文。** 信号要出现在 Agent 下一轮能看到的位置：同一条命令的 stdout，或者回灌进会话的结构化摘要。让人把 CI 网页截图发给它，属于人工转述，不可重复也不可审计。
3. **可重复。** 同一个命令在同一个提交上必须给出同一个结论。这一条把 9.1 的封闭构建和 9.2 的沙箱接回回路：不可复现的环境产生不可复现的信号，而不可复现的信号无法被优化。

一份可用的失败输出有三行就够：

```
FAIL src/ledger/sum.spec.ts:42  expected 100, received 99
  repro: pnpm vitest run src/ledger/sum.spec.ts -t "ledger.sum"
  next: node tools/inject-check.mjs --invariant ledger.sum
```

第三行是给 Agent 的下一步动作，不是装饰：它把「哪里错了」和「怎么验证修好了」放在同一个视野里。

**成本在哪。** 需要一层包装脚本（几十行），需要把 CI 的结论回灌到 harness（这一项依赖工具支持），以及需要克制——失败摘要要短，短到能一屏看完，否则又变成噪声。

**什么信号说明这条没起作用。** Agent 的交付语是「我改好了」「应该没问题」；它引用的测试输出不是它自己跑的（时间戳或提交号对不上）；它反复问「CI 过了吗」——这说明信号在它之外；以及它开始批量提交，靠 CI 当筛选器，因为本地跑一次太贵。

## 最小第一步

测一次「从改代码到拿到红灯」的耗时。超过 60 秒，就先修这一项，别急着加第七层。

1. **造一个必然失败的改动。** 改一行类型错误，或者把一个断言改成不可能成立。
2. **计时。** 在干净缓存上跑一次，再在热缓存上跑一次；记三个样本，取中位数。命令就是你的入口命令，例如 `time make check`。
3. **拆段。** 分别测依赖安装、构建、测试选择、报告四段，找出最大的那一段。
4. **只改那一段。** 依赖慢就上缓存与预构建镜像；构建慢就上增量编译；测试慢就算受影响包；报告慢就只打印首错。
5. **同口径复测。** 用同一台机器、同样的缓存状态再测一次，把改前改后的数字写进仓库的验证文档，并注明测量命令。

判据不是「变快了」，而是「红了以后 Agent 有没有在下一轮自己用上它」。所以第五步之后再补一次观察：让 Agent 做一个小改动，看它交付时是否附上了自己跑的命令输出。

## 失败判据

出现下面任一现象，说明回路没有接上：

- **Agent 仍靠「我改好了」口头声明交付。** 这是首要判据。它意味着信号没进入它的上下文，或者它拿不到信号只能猜。
- **红灯需要人转述。** 贴日志、发截图、口述「你那个测试挂了」——都算信号不可达；人工转述的回路会在你离开的当天断掉。
- **门禁绿而线上红，且红的原因本可被更早一层覆盖。** 这不是回路的问题，是覆盖的问题：回到对应的层补检查，别在这里加门禁步骤。
- **eval 跑完没有任何结论。** 分数齐平、没有预注册判据、或者评分者知道分组——这三种情况下的 eval 不构成证据。
- **快测循环靠跳过测试才能达标。** 说明测试选择与分片没做，回路是假的；先把受影响包算对，再谈秒数。
