---
title: "把代码库修成 Agent 能干活的地方"
sidebar_position: 0
description: "编译自 Lauren Tan（@poteto）2026 年公开原帖的中文工程方法论编著：诊断、七层确定性清单、与模型对话、工具与自动化、管 Agent。"
tags:
  - ai
  - agent
  - engineering
  - book
---

> **按章阅读**：18 章正文与 5 个附录另有独立页面，从[分章目录](chapters/index.md)进入；本页是全书单页版，两种呈现内容一致。

## 目录

- 前言
- 第 1 章　Slop 的病因在仓库，不在模型
- 第 2 章　为什么「再写一份规则」会加速崩坏
- 第 3 章　确定性的经济学：Token、回滚与可预测性
- 第 4 章　第 1 层：代码形状——让错误写不出来
- 第 5 章　第 2 层：静态分析——在运行前拦住
- 第 6 章　第 3 层：测试——从单测转向性质与端到端
- 第 7 章　第 4 层：形式化方法——什么时候值得
- 第 8 章　第 5 层：运行时——生产环境才是裁判
- 第 9 章　第 6 层：反馈回路——让前五层对 Agent 可用
- 第 10 章　第 7 层：判断——规则、技能与 eval 的边界
- 第 11 章　施工顺序：为什么不能七层同时上
- 第 12 章　许愿式编程：把目标调到能力的上界
- 第 13 章　三门防幻觉开关：复述、实证、追问
- 第 14 章　词汇即杠杆：12 个术语与 /reframe
- 第 15 章　pstack：60 个技能背后的 24 条原则（缺口章）
- 第 16 章　从「更快地忙碌」到自主自动化
- 第 17 章　Samwise：把清理代码库本身交给 Agent
- 第 18 章　管 Agent 就是管人 + 本书实测
- 附录 A　术语表
- 附录 B　提示词库
- 附录 C　来源清单
- 附录 D　七层自检表
- 附录 E　缺口与不可读清单

## 前言

## 这是一本什么书

2026 年 9 月到 12 月，Lauren Tan（@poteto）在 X 上陆续公开了一套关于"怎么让 AI 在真实代码库里干活"的方法：一条七层确定性清单、四句被称作"许愿式编程"的提示词、一个把验收标准前置的开源技能包，以及若干条关于如何管理并行 Agent 的观察。这些内容分散在几十条帖子、几篇长文和若干次访谈里，中文社区的转述又各取一段。

这本书把它们编译在一起，并做了一件原帖没做的事：**排成有依赖关系的施工顺序，给出每层的最小第一步和失败判据**。原帖给的是清单，清单是并列的；施工是有顺序的，顺序错了，收益会被吃掉。第 11 章专门讲这件事。

## 这不是什么书

- 不是译作。正文是中文原创叙述，引文只占很小比例，且逐字保留原样。
- 不是人物传记。她的履历只在必要处出现，本书不评价任何公司内部事务。
- 不是提示词合集。提示词只占一个附录，其余十七章在讲"为什么这些提示词有效"以及"什么情况下它们无效"。

## 来源、署名与缺口

全书引用 37 条 X 帖子，编号 S01–S37，逐条列在附录 C，含作者、UTC 时间、互动数与可读层级。其中 S01–S14 是 Lauren Tan 本人的帖子；S15–S37 是中文社区的转述与实测，本书只把它们当作旁证，从不升格为结论。

必须明确的是：**有 6 篇长文的正文在登录墙后，本书没有拿到**；另有 3 条纯视频贴没有逐字稿。凡正文中引用这些编号处，都会标注「未获取正文」或「无逐字稿」——这不是排版疏忽，是本书的诚信约束。相关清单见附录 E。

本书自己的数据一律标〔实测〕，并给出命令；来自他人帖子的数据一律标〔转述 Sxx〕。两种标记不混用于同一句。这条规则由脚本检查，不是自觉。

## 怎么读

- **时间紧**：第 11 章（施工顺序）+ 第 12 章（许愿式编程）+ 第 13 章（三门开关）。三章加起来不到一万字，能拿到 80% 的可执行内容。
- **要落地**：第 4 章到第 11 章，按层读，每章末尾的"最小第一步"当天可做。
- **带团队**：第 2 章（规则通胀）+ 第 10 章（判断边界）+ 第 18 章（管 Agent 就是管人）。第 18 章还包含本书唯一的一次一手试点，含它不能证明什么。

## 版本

第一版，2026-12-10。语料抓取于同一天，互动数为抓取时快照。原帖会继续增长，本书不追更；若要复核任何一条引文，`sources/manifest.json` 是唯一事实源。

---

## 第 1 章　Slop 的病因在仓库，不在模型

## 本章主张

模型能力提升不改变输出质量的上限，仓库里的可模仿样本才决定上限。同一个仓库里反复出现的错误有固定形状，它们是仓库自己教出来的，不是模型随机犯的。所以诊断的第一个对象是 agent-facing 文本与可强制约束之间的比例，而不是提示词的措辞。

## 1.1 一个可复现的现象

先把这句话落成一个自己能跑的动作：取一个有两年以上历史的仓库，挑一个「照着现有模块再加一个同类模块」的任务，用两代不同的模型各跑五次，收集全部 diff，按错误类型打标签。

跑完会看到一件比错误率更值得注意的事：错误的数量随模型变化，错误的种类几乎不变。漏改的 `switch` 分支是同一批；沿用 `status: string` 的是同一批；越过 service 层直接调 repository 的是同一批；复制一个已废弃 helper 的也是同一批。

关键在于，这份错误清单里每一条都能在仓库里找到出处：一个真实存在的旧文件、一个被保留的遗留接口、一段把约定写在注释里的说明。错误不是凭空生成的，是被抄来的。这才是「可复现」在这里的准确含义——不是每次错得一样多，是每次错得同一类。

为了让这个动作真的可比，四件事必须固定：同一份任务描述、同一个仓库快照、同一套验收方式、以及同一张错误分类表。分类表是这里最容易被省掉的一环，也是唯一能跨模型比较的量。用「错了几处」比会得出模型强弱，用「错了哪几类」比才能得出仓库弱在哪。

顺带能看出一个反直觉的分布：多数错误只落在三到四类里，而这三四类通常各自对应仓库里一处被反复复制的旧写法。这意味着修复的杠杆不在提示词，在那几处旧写法上。

本书把这类产物称为垃圾代码（Slop）。对 Slop 最常见的误判，是把它当成模型的性格缺陷：某个模型「爱写废话」「爱过度抽象」。性格解释不了另一件事——同一个模型在新仓库里写得干净，在老仓库里写得像老仓库。

S10 的表述更直接：那些没有结构、无法被检查的文本，本身就是负债。

> increasingly feel like most if not all of the unstructured text you have in your codebase is a liability
>
> if you're being disciplined about it you should run evals. you may be surprised to see that it can hurt model performance
>
> much better to make it obvious in code so no text is needed [S10]

三句话里含着三个可以分开检验的断言：非结构化文本是负债；做评测集（eval）会看到它可能损害模型表现；更好的做法是让事情在代码里显形，以至于不需要文字。

第一句是判断，第三句是方案，中间那句是唯一可以被证伪的部分，也是最容易被跳过的一句。跳过它的后果是整段话从结论退化成立场：如果你的仓库从没跑过对照，你既不能确认文本有害，也不能确认它有用，你只是选了一个信念。

边界也要说清。S10 说的是 unstructured text，不是「所有注释」。一段解释业务约束的注释——比如为什么这个字段在退款流程里允许为空——在代码里没有等价物，它不属于负债，它属于证据。

中文社区里有两个同向的实践观察，都值得当作独立证据看。一条说的是：模型每次生成都可能出现幻觉，代码还能靠自动化测试与检查规避，而文档与非结构化文本没法被检查，一处幻觉就可能错误地引导后续的 Agent〔转述 S25〕。这条给出的是机制：代码有裁判，散文没有。

另一条说的是规模现象：项目时间一长，AGENTS.md、skills 与技术文档会越来越长，塞进去的东西越来越多〔转述 S26〕。两条合起来正好构成本章的问题陈述——文本无法被裁判，所以只会单向变长；而变长的部分正在占用每次任务的上下文。

## 1.2 模型以机器速度学习仓库里的坏模式

机制的入口是上下文窗口。Agent 读三个同类文件，就归纳出「这个仓库的写法」，然后把这套写法推广到第四个文件。它归纳的是局部一致性，不是任何人脑子里的规范；规范如果不在代码里，就在它的采样范围之外。

于是复制速度由一个与 review 无关的量决定：生成速度。一个坏模式进入第二个文件需要一次生成，进入第十个文件也只需要九次生成。而人发现它需要一次阅读，纠正它需要一次讨论，阻止它再发生需要一条规则——这三件事的延迟以天计。

中文社区里对这个失衡有一种朴素描述：过时的文档堆积会严重影响模型发挥，所谓「降智」很多并不是模型退化〔转述 S30〕。这条观察的价值不在结论，而在它把变量从模型挪回了仓库。

坏模式能被复制有一个前提：同类范本的数量足够多。只有一处旧写法时，模型往往按训练分布写，反而更「标准」；有三处以上时，跟随仓库成为默认。这解释了一个常见困惑——同一句提示词在新项目里好用，在老项目里失效。变的不是提示词，是可供模仿的样本密度。

反例同样重要：这也解释了为什么有人靠「删掉废弃模块」就提升了产出质量。删掉的不只是不运行的代码，是会被抄的范本。七层清单把这条写成了一句很短的 bullet——删掉死代码与遗留 API，让 Agent 抄不到错的模式 [S14]。

由此可以给出一条可操作的判别：一个文件是否危险，不看它是否还在运行，看它是否还在被打开。测试覆盖率不为它作证，transcript 里的打开次数才作证。

这条判别可以直接量：在 Agent 的运行记录里统计每个文件被读入的次数，把次数排在前面的文件与「已标记废弃」的清单求交集。交集不为空，就是现成的清理目标，因为它同时满足两个条件——还在被采样，且已知有问题。

这也是「采样卫生」这个说法比「代码卫生」更准确的地方。代码卫生关心文件是否干净，采样卫生关心文件是否被看见。一个干净但被大量引用的旧模块，比一个脏但没人读的脚本更危险。

## 1.3 为什么「换更强模型」无效

三个理由，从弱到强。

第一，能力与约束是两件事。更强的模型在「能不能写对」上更强，在「该写哪一种写法」上仍然跟着上下文走。约束缺失不是能力问题，能力补不上它。

第二，更强的模型更擅长模仿。它在「保持一致」这件事上做得更好，所以坏模式的传播会更彻底：它会把仓库里三种不一致的旧写法统一成最常见的那一种，然后把这个动作称为「遵循现有约定」。能力越强，这种归纳越完整，坏模式的覆盖面越大。

第三，换模型是零成本动作，所以它总是被先尝试，而它恰好掩盖了真正的变量。一次换模型带来的提升会在换回去的那天消失；一次把 review 意见变成 Lint 规则的收益会留在仓库里。可累积的改进与不可累积的改进混在一起比较，得不出任何结论。

同一类动作还有几种伪装形式：换 harness、调采样温度、把上下文窗口加长、把提示词写得更长。它们共同的形状是把成本花在一次运行上，而不是花在仓库里。加长上下文尤其容易被误当成解法——它让模型一次看到更多坏范本，却没有减少坏范本的数量。

有一个反例更隐蔽：换模型之后错误率确实下降了，于是结论被写成「新模型更好」。但错误率下降可能只是因为新模型更保守——它改得更少，触达的文件更少，于是犯的错也更少。产出量同时下降，而没人统计这一项。衡量方式错了，结论就会指向错误的方向。

边界必须写在这里：换模型确实有效的情形是单文件任务、无历史包袱、无同类范本，例如脚本、一次性数据清洗、独立小工具。这时上限由模型决定，本章的命题不适用。本章的适用范围是多文件、有历史的仓库。

## 1.4 本书的路线图

本书按「先改仓库，再改对话」的顺序组织。第一篇（第 1–3 章）做诊断：为什么病因在仓库、为什么再加一份规则会加速崩坏、确定性如何换算成成本。第二篇（第 4–11 章）把七层清单逐层展开，并在第 11 章给出施工顺序。第三篇（第 12–14 章）才处理与模型对话：许愿式编程、三门防幻觉开关、词汇即杠杆。第四篇（第 15–17 章）讲工具与自动化，第五篇（第 18 章）回到人与组织。

顺序不是排版偏好。第 12–14 章的方法在第 4–11 章没做完之前收益很低：目标抬得再高，验收面仍然是空的，抬高的目标只会让模型编造更多。反过来，先把约束搬进代码，第 12 章那四句话才有落点。

两处缺口必须先声明。[S01] 是「监督一个比你更强的模型」系列的第二篇，[S15] 是一篇中文帖所引的登录墙长文，两者本书都只拿到标题与链接，未获取正文；凡涉及它们的地方只作定位，不作引证。这个限制在第 15 章与第 18 章会再次出现。

本章的最小第一步，就是 S11 那份清债 prompt 的第一段。它不做任何删除，只做盘点：

> here's a prompt you can try
>
> Audit all unstructured agent-facing text in this repo (AGENTS.md, skills, cursor rules, architecture/spec markdown docs) and replace as much of it as possible with executable code, types, lints, and tests. Then prove empirically what text actually earns its context window.
>
> 1. Inventory: list every doc, rule, and skill file, its byte size, and classify each claim into:
>    - Restates code or types (delete)
>    - Mechanically enforceable (convert into a linter, compiler check, typed API, or test, then delete the prose)
>    - Irreducible judgment call (candidate to keep, only if concise) [S11]

三档的含义分别是：复述代码或类型，删；可机械强制，先转成检查再删掉那段散文；不可约的判断，只有短到一句话时才留。这份 prompt 的后三步（剪枝、盲测消融、出记分卡）本书放在第 3 章与第 10 章展开，这里只用它的第 1 步，因为它不改变仓库。

## 最小第一步

只做 inventory，不删任何东西。产出是一张表：文件、字节数、每一条主张的归类。

```bash
## 在仓库根目录执行，只读，不改文件
git ls-files \
  | grep -Ei '(^|/)(AGENTS|CLAUDE)\.md$|\.cursorrules$|(^|/)docs?/.*\.md$|(^|/)skills?/' \
  | while read -r f; do printf '%8d\t%s\n' "$(wc -c <"$f")" "$f"; done \
  | sort -rn > /tmp/agent-facing.txt
awk '{s+=$1} END {printf "%d files, %d bytes\n", NR, s}' /tmp/agent-facing.txt
```

表要落到 csv，列是 `file,bytes,claim,class,target`，`class` 取 D／E／J 三值，`target` 写这条一旦转成检查，它应该变成哪一条 lint、哪一个类型、哪一个测试。`target` 空着的 E 行，等于没完成。

一条纪律：一条主张一行，不要一个文件一行。一份 8 KB 的 AGENTS.md 里通常混着三种东西——目录结构说明（D）、禁止直接 import 某层的约定（E）、以及「不确定时问人」（J）。按文件归类会得出「这份文档有用」，按主张归类才看得出它到底有几条在用。

判据是比例，不是总量。算 E 的条数占全部条数的比：达到三成，说明这份仓库的负债主要是「能用机器表达却写成了散文」，本章的诊断成立，继续第 2 章；不足三成，说明负债在别处（结构、权限、缺测试），本章诊断不适用，直接转第 2 章。

盘点时顺手删掉一段，会让你同时失去基线与对照。这一步唯一的允许动作是写，不许改。

## 失败判据

- 盘点表里「可机械强制」占比不足三成。说明这份仓库的负债不是文字，而是别的东西——本章的诊断不适用，转第 2 章。
- 只能给出字节数，给不出三分类。说明盘点退化成了 `wc -c`，没有产出任何可执行的下一步。
- 大量条目的 `class` 落在「无法归类」。这通常不是分类口径的问题，是那些文档在描述一个已经不存在的架构，需要的是报废而不是转换。
- 盘点过程中动了文件。哪怕只删了一段，这一步已经失效：基线没了，后面的对照不可信。

---

## 第 2 章　为什么「再写一份规则」会加速崩坏

## 本章主张

自然语言规则的边际收益随存量递减，超过某点后为负。规则的价格不是写作成本，是每个任务都要为它付出的上下文成本。判断一条规则该留还是该变成代码，唯一可用的标准是消融实验（ablation），不是它读起来多有道理。

## 2.1 规则的三次通胀

第一次通胀是必要的。团队原本靠口口相传的几件事——怎么起服务、测试放哪、别直连数据库——被写成一份根规则文件。此时存量接近零，任何一条都改变行为，收益最大。

第二次通胀开始变味。每条 review 意见都被追加成一条规则：不要用 `any`、不要在组件里发请求、不要给测试加 sleep。单看每条都对，但它们描述的是同一批对象的相邻侧面，模型读到的重复多于信息。这一步的动机是善意的：把踩过的坑固化下来，别人就不用再踩。代价是下一个任务要读的字节数永久增加。

第三次通胀是崩塌点：为了管理前两层规则，再写一层元规则。「先读根规则再读子目录规则」「冲突时以更具体的一条为准」「新增规则必须写进 CHANGELOG」。标志很清楚——文本开始描述文本。到这一步，新增一份文档的主要工作量是解释文档之间的关系，而不是解释代码。

通胀可以被量出来，不用凭感觉。两个数就够：`git log --follow --stat` 看 agent-facing 文件的字节增长曲线；transcript 里统计每条规则被真正读取或被引用的次数，零引用的规则是纯成本。增长在加速而引用率在下降，就是通胀。下面这条命令给出当前存量的分布：

```bash
git ls-files \
  | grep -Ei '(^|/)(AGENTS|CLAUDE)\.md$|\.cursorrules$|(^|/)docs?/.*\.md$' \
  | while read -r f; do printf '%8d\t%s\n' "$(wc -c <"$f")" "$f"; done \
  | sort -rn | head -10
```

第 1 章引过 S10 的全文，这次只盯它的第二个断言——那一句是把整段话从立场变成结论的唯一支点：

> increasingly feel like most if not all of the unstructured text you have in your codebase is a liability
>
> if you're being disciplined about it you should run evals. you may be surprised to see that it can hurt model performance
>
> much better to make it obvious in code so no text is needed [S10]

三个断言里，第一句是判断，第三句是方案，中间那句是条件：只有做过对照的人才有资格说文本有害。这一点在传播中被反复抹掉，于是「删文档」变成一种风格，而不是一个结论。

边界在于，有些文本在消融实验里会赢。一段二十行的迁移说明、一条「这个字段在退款流程里允许为空」的业务约束，模型读完能少跑几轮试错，删掉它们会让成功率下降。这类文本的正确处置不是保留，是记录它赢了多少、赢在哪一步——第 10 章给出预注册剪枝规则的做法。

通胀之所以难挡，是因为每一层在局部都是理性的。写规则的人看不见别人写的规则，只看见自己刚踩的那个坑；加一条的收益立刻可见，成本由所有后续任务分摊，没人会为它负责。这是典型的公地悲剧，只不过被征用的资源是上下文窗口。

它也和代码腐化不一样。代码腐化至少还有编译器与测试在反抗——改动会失败。规则腐化没有任何反抗机制：加一条从来不失败，删一条永远需要勇气。所以规则的存量只会单调上升，除非有人主动做减法，而减法需要判据。

## 2.2 冲突指令与上下文污染

存量上去之后，规则之间开始互相矛盾。冲突有三类，识别方式各不相同。

时序冲突：旧规则没有撤，新规则并存。「统一用 fetch 封装」与「允许直接调 fetch」同时存在，谁也没删。层级冲突：根规则说测试必须覆盖错误分支，某个子目录的规则说该目录的测试只做冒烟。范围冲突：一条说「永远不要修改测试」，另一条说「测试红了要先修测试」。

模型在冲突下的行为不是报错，是选一个，而且不声明选了哪个。所以冲突的代价不是错误率上升，是不可预测性上升：同一句提示，两次运行可能走两条路。这比错误更难排查，因为你没有可复现的失败样本。

检测方法可以很土，但有效：把祈使句抓出来，人工配对找互斥。命令是：

```bash
grep -rniE '(never|always|must|do not|不要|必须|禁止|一律)' \
  AGENTS.md CLAUDE.md docs/ skills/ 2>/dev/null | cut -c1-140
```

配对时要防伪冲突。管辖对象不同的两句不算冲突：一条管提交信息，一条管代码风格，它们不共享主语。真正的冲突一定共享同一个动作与同一个对象。

污染的第二层是重复描述，比冲突更隐蔽。同一条约束在五个文件里各写一遍，模型会把它读成高权重信号——不是因为重要，只是因为重复。删掉其中四处不会削弱这条约束，只会降低噪声。这也是为什么「整理文档」经常比「加文档」更有效：它不改变约束集合，只改变约束的密度。

污染还有一层，是注意力的稀释，它比前两层都难量化。一份三千字的根规则里，真正决定行为的那五条与三千字里剩下的部分争夺同一份额度；模型不会因为某条重要就给它更高权重，它只会因为某条反复出现而给它更高权重。于是「补充说明」越写越多，关键约束反而更容易被漏掉。

## 2.3 计划经济式「软件工厂」批判

S13 只有两行，是全书最短的一条原帖，也是传播最广的一条：

> centralized software factories are planned economies
>
> bet on individual excellence instead [S13]

这是类比，不是论证，所以要先说清类比的边界，再看它指向什么。计划经济的失效机制是信息问题：中央拿不到分散在个体手里的局部知识，于是只能下平均正确的指令，而平均正确对具体单元往往是错的。

映射到软件上，中央团队写一份全公司通用的规则集，同样拿不到每个仓库的瓶颈信息——哪个仓库缺测试、哪个仓库的边界已经烂掉、哪个仓库的旧范本最多。它只能写放之四海而皆准的话，而这类话对任何一个具体仓库都不构成约束。

一个具体例子能看清这个落差。「所有新增接口必须有测试」是一条平均正确的规则；在一个测试框架都还没配好的服务里，它只会让 Agent 写出一批跑不起来的测试文件，然后被 review 打回。真正有用的话是仓库级的：「这个服务的测试跑 `make test-svc`，别用 `go test ./...`，它会连真实数据库」。前者是计划，后者是知识。

这也是她把 software factory 称为「a term that has been so semantically diffused to become a meaningless weasel word」[S14] 的原因。这个词扩散得快，是因为它把目标包装成了方法：听起来像已经解决了工程问题，实际只描述了一个愿望。愿望不可执行，可执行的是「这个仓库的哪一层缺什么」。

中文社区对这批内容的读法值得记一笔：Rules、Skills、Prompts 被放到了清单的第 7 层，前面六层全是确定性工程〔转述 S37〕。这个读法方向是对的，但漏了一点——第 7 层不是取消规则，而是要求剩下的规则通过评测集（eval）证明自己有用。

边界要写全，否则这一节会变成反集中教条。集中并非全错：安全红线、合规要求、密钥管理存在真实的规模经济，中央统一制定是对的。被批判的不是「集中」，是用自然语言去集中判断。

## 2.4 押注个体卓越的含义

S13 的后半句容易被读成两种东西，两种都错。第一种读成「招更强的人」，这是把结构问题当招聘问题；第二种读成「各团队自己定规矩」，这是把卓越误读成自治。

准确的含义夹在中间：把判断权放到最接近信息的人手上，并且把他的判断固化成可执行物，使它不再依赖他本人。判断权下放解决信息问题，固化解决记忆问题，两件事缺一不可。

按这个标准，组织的分工要重排。中央团队交付的是让个体能写约束的工具：类型库、Lint 框架、CI 模板、评测集脚手架、代码批量改写（codemod）的语法树工具。个体交付的是约束本身：这个仓库的哪条不变量值得写成类型，哪条 review 意见值得写成规则。前者可复用，后者必须本地。

反例是常见的：三个团队各自造一套类型工具，同一家公司里三套 imports 规则互相冲突。这不是个体卓越，是个体自治；它把「押注个体」变成了「放弃共享」。

组织层面的迁移也要说清，否则这一节会被当成一句口号。中央团队的关键绩效不再是「规则覆盖率」，而是「个体写约束的成本」：类型库够不够用、Lint 框架加一条规则要几行、评测集脚手架能不能一键复制。前一个指标会奖励囤积文本，后一个指标会奖励削掉摩擦。

还有一条纪律：个体判断必须可被检验。一个人说这条规则有用，另一个人说没用，争论无法收敛；把它做成 A/B 消融，三次独立重复，预注册判据，争论立刻变成数据。没有这一条，「押注个体卓越」和「押注个人偏好」没有区别。

## 最小第一步

把 agent-facing 文本按字节排序，只取最大的那一份，删掉其中「复述代码或类型」的段落。不重写，不合并，不顺手改措辞。

```bash
git ls-files \
  | grep -Ei '(^|/)(AGENTS|CLAUDE)\.md$|\.cursorrules$|(^|/)docs?/.*\.md$|(^|/)skills?/' \
  | while read -r f; do printf '%8d\t%s\n' "$(wc -c <"$f")" "$f"; done \
  | sort -rn | head -1
```

拿到文件之后逐段标注，只允许三种标记：D 复述代码或类型（目录结构、函数签名、字段清单、示例代码）；E 可机械强制（禁止某种 import、必须带超时、命名规范）；J 不可约的判断（何时该问人、哪种取舍优先）。只删 D。

三条硬判据：`git diff --stat` 的删除行数大于零、新增行数为零；删完跑一遍 `make ci`（或等价的类型检查与测试）必须仍然通过；同一类任务跑三次，对比删前删后的返工次数。

## 失败判据

- 删完同类任务的成功率与返工次数没有明显变化。说明瓶颈不在这份文档，记录结论并停止继续删——继续删只会制造风险而没有收益。
- `git diff` 里出现新增行。说明你在重写而不是删除；重写会把判断混进去，破坏这次对照的单一变量。
- 删完模型开始重复问同一件事。说明你删掉的是 J 而不是 D，回滚这一段，并在下一轮标注里把「问人」类内容单独隔离。
- 连续两轮删完都无变化，仍在找下一份文档删。这已经不是诊断，是习惯；此时退回 2.1，重新算一遍增长曲线与引用率。

---

## 第 3 章　确定性的经济学：Token、回滚与可预测性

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
## 显式回滚
git log --oneline --grep='This reverts commit' --since='90 days ago' | wc -l
## 同一文件的重复改动（两周内被改三次以上的文件）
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
## 1) 固定仓库状态
git rev-parse --short HEAD
## 2) 记录墙钟耗时与内存峰值（把 <命令> 换成你的测试或构建命令）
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

---

## 第 4 章　第 1 层：代码形状——让错误写不出来

## 本章主张

类型与模块边界是七层里唯一零运行时成本的约束：不进生产、不占 CPU、不留断言，只在编辑与类型检查的那几秒里否掉一整类写法。它拦得住形状错误——字段漏配、状态拼错、跨层直连、照抄废弃样本；拦不住逻辑错误。所以它是第 1 层而不是全部：先让错误写不出来，再谈让错误跑不出来。

## 一、原文：正确的事要是容易的事

> 1. Codebase shape (the right thing is the easy thing)
>
> • Type systems, making illegal states unrepresentable, refinement types
> • Refactoring, deep modules, clear module boundaries
> • Codemods for repo-wide changes, done with tools that edit the syntax tree instead of find-and-replace
> • Deleting dead code and legacy APIs so agents can't copy the wrong pattern
>
> 2. Static analysis (catches problems before anything runs)
>
> • Type checking, custom lint rules, formatters
> • Architecture and import-boundary checks, dependency rules
> • Dead code and unused-export detection
>
> 3. Testing (checks behavior on examples)
>
> • Integration, and end-to-end tests (less unit tests)
> • Snapshot/expect and golden tests
> • Property-based testing, fuzzing
> • Model-based testing, differential testing (comparing two implementations), contract tests
> • Mutation testing, which checks whether your tests would actually catch a bug [S14]

引用到这里为止。原帖是一张连续的清单，第 1 节之后紧接第 2、3 节，这里一并引出，因为「形状」这件事只有在后面两层的配合下才完整：类型让错误写不出来，静态分析让错误合不进去，测试让错误跑不起来。本章只处理第 1 节，第 2、3 节分别留给第 5、6 章。

第 1 节标题给的定语是 the right thing is the easy thing，正确的事要是容易的事。这半句是本层唯一的动机，也是判断一条约束值不值得加的标准：如果正确写法需要人额外记一件事，错误写法反而更顺手，那这条约束只是在增加摩擦；只有当错误写法变得写不出来、或者写起来明显更费劲，它才真的生效。

四条 bullet 对应四种动作：用类型排除非法状态、把结构重划成深模块、用编辑语法树的工具做全仓改写、删掉死代码与遗留接口。四种动作有一个共同点——它们都不产生运行时开销。它们改变的不是「代码跑起来之后检查什么」，而是「写代码的时候能写出什么」。

## 4.1 让非法状态无法表达

先看一个几乎所有后端都写过的形状：

```ts
interface Job {
  status: string;
  startedAt?: number;
  error?: string;
}
```

这个接口允许的组合远多于业务允许的组合。`{ status: 'running' }` 没有 `startedAt` 也合法；`{ status: 'failed' }` 没有 `error` 也合法；`{ status: 'faild' }` 拼错了照样合法，因为 `string` 把字面量类型吞掉了；`{ status: 'succeeded', error: 'x' }` 这种自相矛盾的组合也合法。这类接口的问题不在于它「不够严格」，而在于它把「什么组合才算数」这条规则留在了人的脑子里，而 Agent 读不到人的脑子。

Agent 在这种结构下的典型错误不是乱写，是**只写一半**。它看到 `Job` 已经在用 `status: string`，会沿用这个写法；它补上 `startedAt`，却忘了 `error` 应当与 `failed` 同时出现；它给一个新的状态分支写了处理逻辑，却漏掉另一个文件里的 `switch`。它没有全局一致性这个概念——它的生成是局部的，改到哪儿算哪儿。

判别联合（discriminated union）把这条规则搬进编译器：

```ts
type Job =
  | { status: 'pending' }
  | { status: 'running'; startedAt: number }
  | { status: 'succeeded'; finishedAt: number }
  | { status: 'failed'; error: string; failedAt: number };

function isTerminal(job: Job): boolean {
  switch (job.status) {
    case 'failed':
    case 'succeeded':
      return true;
    case 'pending':
    case 'running':
      return false;
    default: {
      const unreachable: never = job;
      throw new Error(`unhandled status: ${JSON.stringify(unreachable)}`);
    }
  }
}
```

换完之后，三件事同时成立。第一，`{ status: 'running' }` 编译失败，因为 `startedAt` 是必填。第二，`status: 'faild'` 编译失败，字面量类型不再被拓宽。第三，也是最容易被低估的一条：以后有人给 `Job` 加第五个变体，所有没处理它的 `switch` 都会在 `never` 赋值那一行报错，编译器会把每一处需要复检的地方逐个点出来。

第三条才是这一层对 Agent 的真正价值。人类的 review 会漏掉第七个 `switch`，类型检查器不会；它不需要记住仓库里有哪些文件，它每次都会全量重算。Agent 缺的正是这种「不疲劳的全局记忆」，而类型检查器恰好免费提供。

零运行时成本要说得更准确一点：这些约束在 `tsc --noEmit` 之后就消失了，产物里没有断言、没有校验调用、没有额外分支。与之相对，任何在运行时跑的校验（`zod`、`valibot`、手写 parser）都是有成本的，区别只在于成本付在哪儿。所以更有用的问法是：这条约束能不能只付编译期成本？

答案往往是不能全付，因为**类型在边界上会说谎**。`JSON.parse` 返回 `any`，一个 `as Job` 就把谎言合法化了；数据库里存着三年前写的 `status: 'RUNNING'`，类型系统一无所知；HTTP 请求体来自一个没同步更新的客户端。判别联合在这些位置上只是纸面约定。

正确的做法是把成本压在边界上，只压一次：

```ts
import { z } from 'zod';

const JobSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('pending') }),
  z.object({ status: z.literal('running'), startedAt: z.number() }),
  z.object({ status: z.literal('succeeded'), finishedAt: z.number() }),
  z.object({ status: z.literal('failed'), error: z.string(), failedAt: z.number() }),
]);

// 只在入口解析一次，内部一律拿 Job
export function parseJob(raw: unknown): Job {
  return JobSchema.parse(raw);
}
```

内部代码只接触已经过 `parseJob` 的 `Job`，边界外的东西一律当作 `unknown`。这条纪律比类型本身更重要：`unknown` 是让类型无法被谎报的唯一入口类型，`any` 是它的反面。

第二类边界是精化类型（refinement types）。TypeScript 没有原生的精化类型，`type UserId = string & { readonly __brand: 'UserId' }` 这种 branded type 只能做到「必须显式构造」，做不到「值域正确」：它拦得住把 `orderId` 传给 `userId`，拦不住传一个空字符串。要拦值域，要么在边界校验，要么上第 4 层（第 7 章）。把 branded type 当成精化类型用，是这一层最常见的过度承诺。

第三类边界是成本判断。一次性迁移脚本、三天后就要删的原型、注定被替换的适配层，给它们写判别联合的收益低于维护成本。这类代码的正确处置不是类型化，是删掉——见 4.4。类型化的收益随代码寿命增长，寿命越短越不划算。

最后是三个失败信号，出现任何一个都说明类型没有真的收敛：`as Job` 在仓库里出现；某个字段仍然是可选的，而它在业务上必填；`switch` 的 `default` 分支写成 `return false`，而不是 `never` 检查。第三条尤其隐蔽——它让新增状态静默走进错误分支，而且编译不报错。

## 4.2 深模块与边界

深模块（deep modules）是 Ousterhout 的术语：接口窄，实现厚。窄的意思是调用方需要知道的少；厚的意思是复杂度被关在模块内部，不外溢到调用方。

这个标准在 Agent 时代变得比在人手时代更硬，原因是上下文预算。模块接口的宽度直接决定「要改对一处，需要读几个文件」。一个浅模块（getter/setter/纯转发层）不隐藏任何复杂度，却把一次改动摊到四五个文件上；Agent 在这类结构里最容易出现改三处漏两处，而且它自己检查不出来——因为它只读了它认为相关的文件，而「相关」的集合是被接口宽度定义的。

判断浅模块有个粗糙但有效的办法：把模块的每个导出函数拿出来，问「删掉它，调用方会少知道什么」。答案是「什么也不少，只是少了一次转发」，那它就是浅的。另一个信号是命名：`UserMapper`、`UserDTO`、`UserVo`、`UserEntity` 四件套里，通常只有一件承载了真实的规则，其余三件在搬运字段。

反例同样要说清楚。深模块不等于「大模块」。把所有东西塞进一个 `core` 包，接口是窄了，但每次改动的影响面无法估计，Agent 在这种结构里会开始猜测副作用。深模块要求的是「接口窄 + 语义清晰」，不是「什么都归它管」。

第二个反例是把边界画在技术角色上。`controller / service / repository` 三层是分层，不是边界。边界应该画在变化原因上：计费规则变的时候，只有计费模块该动；权限模型变的时候，只有权限模块该动。判断标准很土——问一句「上一次改这个需求，动了几个目录」，如果答案稳定地大于三，说明边界没画在变化原因上。

边界要机器可查才算存在，否则它只是文档里的一句话。检查方式——模块边界（import 边界）规则、依赖方向、禁止反向依赖——放在 5.2；本节只定一件事：先想清楚哪几条依赖是不允许的，再谈用什么工具检查。允许的依赖写不出来，工具也帮不上忙。

## 4.3 codemod 走语法树

代码批量改写（codemod）是 Agent 最容易被派、也最容易做坏的任务。它做坏的方式很固定：按文件顺序做文本替换。

find-and-replace 在这种任务上有六个稳定漏点：别名导入（`import { foo as bar }`）、字符串字面量里出现的同名文本、注释里的旧名字、类型位置的引用（`typeof foo`、泛型参数）、生成文件、以及大小写变体（`FooService` 与 `fooService`）。漏掉其中任何一个，仓库就进入半迁移状态。

半迁移比不改更糟。改之前仓库里只有一种写法，Agent 有唯一的样本可抄；改之后仓库里同时存在两种写法，而它抄哪一种取决于它先读到哪个文件。这是把确定性换成抽奖。

语法树工具解决的是「匹配」这一层：它按结构匹配，不按文本匹配。`ast-grep` 的声明式规则既能当 Lint 用，也能当 codemod 的匹配器：

```yaml
## sgconfig.yml 里的规则片段：禁止从 internal/ 直接 import 到 routes/
id: no-internal-import-from-routes
language: TypeScript
rule:
  pattern: import $SPEC from '$PATH'
constraints:
  PATH:
    regex: '^\.\./internal/'
files:
  - 'src/routes/**/*.ts'
message: routes 只能经由 public API 访问 internal 模块
severity: error
```

需要真正改写语法树、而不只是报告时，用命令式工具。`ts-morph` 的骨架如下，它把「重命名一个导出」从文本替换变成结构编辑：

```ts
import { Project } from 'ts-morph';

const project = new Project({ tsConfigFilePath: 'tsconfig.json' });
let changed = 0;

for (const source of project.getSourceFiles('src/**/*.ts')) {
  for (const imp of source.getImportDeclarations()) {
    const named = imp.getNamedImports().find((n) => n.getName() === 'oldName');
    if (!named) continue;
    named.setName('newName');          // 连别名与类型位置一起改
    changed += 1;
  }
}

if (process.argv.includes('--write')) {
  await project.save();
  console.log(`rewrote ${changed} imports`);
} else {
  console.log(`dry run: ${changed} imports would change`);
}
```

注意 `--write` 那个分支：默认只打印，不落盘。codemod 的第一版必须是 dry-run，因为「匹配到了多少处」这个数字本身就是验证——如果预期三十处、实际匹配到两百处，说明选择器写宽了，此时落盘就是把同一处错误按同样的比例放大。

为什么这件事对 Agent 特别划算：它把 Agent 的判断换成了确定性。规则写在选择器里，一次跑全仓，改完用 `tsc --noEmit` 与测试验证。Agent 不需要逐文件记忆自己改过什么，也不需要「记得」还有哪些文件没改——这是第 3 章说的「代码库自己管自己」在最微观尺度上的样子。

边界有三条。生成文件要排除，否则每次生成都会把 codemod 的改动覆盖掉。没有测试覆盖的仓库，codemod 只输出 patch，由人看 diff 再落地。跨语言的批量改写不要指望一次到位，按语言分轮，每轮结束跑一次全量类型检查。

## 4.4 删死代码的价值

> …
> • delete half the codebase without breaking anything
> • turn every bug we've ever fixed into a property test
> • find all implicit invariants, formally prove them or find counterexamples [S05]

第一句是这一节的全部内容。它看起来像一句狠话，实际是一条工程约束：删掉一半代码而不破坏任何功能，前提是「哪些代码可以删」这件事可被机械判定——测试通过、调用方为零、类型检查通过。没有这三样，这句话就只是赌博。后面两句分别属于第 6 章与第 7 章，这里引出来只是为了让这一节的删代码动作有个约束边界：不破坏任何功能，是删除能被允许的唯一理由。

死代码对 Agent 的危害比对人大得多，因为 Agent 的模仿是就近采样。它在同一个仓库里找「看起来像答案」的代码：语法完整、命名像样、有类型标注、没人维护。死代码完美符合这四个条件，而且它不会被 review 拦住——没人 review 一段没被调用的代码。

死代码通常有三种形态，处置方式不同：

- **未被调用的导出**。函数、类型、常量仍然 `export`，但没有任何模块 import 它。这类最容易清，工具能直接列出来。
- **被新实现取代的旧 API**。旧函数还在被少量调用方使用，新函数已经就位。这类不能直接删，要先冻结：标 `@deprecated`、写清替代品、把调用方清零，再删。
- **永久关闭的开关分支**。`if (flags.newCheckout) { ... } else { ... }` 里 `else` 已经跑了一年没人走。这类最危险，因为它看起来是「还在用的逻辑」，而 Agent 会照着 `else` 分支的写法继续写新的 `else`。

检测工具方面，`knip` 覆盖得比较全（未使用的文件、导出、依赖、类型）：

```jsonc
// knip.json
{
  "entry": ["src/main.ts", "src/workers/*.ts"],
  "project": ["src/**/*.ts"],
  "ignoreExportsUsedInFile": true,
  "ignore": ["**/*.generated.ts"]
}
```

`tsconfig` 的 `noUnusedLocals` 只覆盖局部变量与未使用的参数，管不到跨文件的导出；两者不重叠，都需要。

删除的收益不只是行数变少。真正的收益是**可模仿样本集变小**：Agent 在仓库里能找到的「像答案」的代码少了，抄错的概率就低了。这个收益和仓库规模不成正比，和死代码占比成正比——一个两万行、死代码很少的仓库，比一个五千行、三成是废弃实现的仓库更安全。

边界也要说。`knip` 会误报动态加载、反射调用、被外部消费者使用的导出（库项目尤其明显），所以 `entry` 与 `ignore` 的配置必须先对准真实的入口，否则一次「清理」会把还在用的东西删掉。删除的动作本身要可回滚：单独一个提交、写清删了什么、留一个 release 的 revert 窗口。缺这三条中任何一条，就退回到「冻结 + 待删清单」，不要硬删。

## 最小第一步

找一处用字符串或布尔组合表达的状态，改成判别联合，并让一个非法组合在编译期报错。全程一小时以内。

1. **列候选**。在仓库根目录跑：

   ```bash
   rg -n "status\?:?\s*string|state\?:?\s*string|is[A-Z]\w*\?: boolean" --type ts | head -40
   ```

   挑一个字段数最少、调用点最集中的。别从最复杂的开始。

2. **写联合，先不删旧接口**。新建 `type Xxx = ...` 的四个以内变体，每个变体只带它自己需要的字段。

3. **让旧构造点先红**。把主要调用点改成新类型，跑：

   ```bash
   npx tsc --noEmit
   ```

   此时报错是成功信号，不是障碍。报错列表就是「原来有多少处写法是模糊的」的清单。

4. **故意写一行非法组合，确认它报错**：

   ```ts
   const bad: Job = { status: 'failed' };            // 期望 TS2741：缺 error/failedAt
   const typo: Job = { status: 'faild' };            // 期望 TS2322：不在联合里
   const extra: Job = { status: 'pending', error: 'x' }; // 期望 TS2353：未知属性
   ```

   三行都必须红。有一行通过，就说明类型没收敛。

5. **把校验压到边界**。在所有 `JSON.parse`、HTTP 响应、数据库读取的入口加一次 schema 解析，内部只接收已经解析过的值。

## 失败判据

出现下面任一现象，说明这一步没做成，退回 4.1：

- **改完仍能构造非法组合**。字段还是可选的，或者 `status` 还是 `string`，或者联合里塞了一个 `| { status: string }` 的兜底变体——兜底变体是判别联合的天敌，它让所有非法组合重新合法。
- **非法组合要跑到运行时才炸**。类型没收敛，只是把断言从编译期挪到了运行期；这不是第 1 层，是第 5 层做了一半。
- **为了让旧代码过编译而放宽类型**。`as Job`、`Record<string, unknown>`、`@ts-expect-error` 各出现一次，这一层的收益就归零；它们不是逃生口，是把门重新打开。
- **`switch` 的 `default` 不写 `never` 检查**。新增一个变体时编译不报错，错误静默走进别的分支——这比没有类型更危险，因为它看起来是被保护住的。
- **改完之后没有任何一处编译报错**。说明原来那些构造点本来就都是合法的，这次改造只换了写法、没换约束，属于无效工作。

下一章处理第 2 层：把这一层定下来的形状变成机器可查的规则，让形状被破坏时合不进去。

---

## 第 5 章　第 2 层：静态分析——在运行前拦住

## 本章主张

review 里第二次出现的同类问题，必须变成规则；否则它会以机器速度复制，因为 Agent 的模仿成本是零。规则的价值不在「覆盖多少问题」，而在「把一个已经被人反复指出的判断，从人的注意力里彻底拿走」。所以第 2 层写的不是新知识，是已经付过两次人工成本的老知识。

## 一、原文：在什么都没跑之前就发现问题

> • Deleting dead code and legacy APIs so agents can't copy the wrong pattern
>
> 2. Static analysis (catches problems before anything runs)
>
> • Type checking, custom lint rules, formatters
> • Architecture and import-boundary checks, dependency rules
> • Dead code and unused-export detection
>
> 3. Testing (checks behavior on examples)
>
> • Integration, and end-to-end tests (less unit tests)
> • Snapshot/expect and golden tests
> • Property-based testing, fuzzing
> • Model-based testing, differential testing (comparing two implementations), contract tests
> • Mutation testing, which checks whether your tests would actually catch a bug
>
> 4. Formal methods (proves behavior on all inputs)
>
> • Model checking with TLA+
> • Proof assistants like Lean or Coq
> • SMT solvers like Z3, design by contract [S14]

引文从第 1 节的最后一条开始，到第 4 节结束。连引这一段是为了看清一个分界：第 2 节的三条 bullet 全部是「在什么都没跑之前就能判定」的技术，第 3 节开始才需要执行代码。这个分界不是学术分类，是成本分界——静态检查的反馈在秒级，测试在分钟级，形式化在小时级。第 2 层的全部意义就是把判断尽量往便宜的那一侧挪。

标题里的 catches problems before anything runs 值得逐字读一遍：before anything runs。它的对手不是「测试写得不好」，而是「根本不需要跑」。

## 5.1 类型检查与自定义 Lint

第 1 层与第 2 层经常被混为一谈，因为两者都靠编译器与工具链。分工其实清晰：第 1 层是**改形状**，改一次，改完就结束；第 2 层是**持续检查**，每次提交都跑，拦住回退。类型检查是第 1 层的守门人——它保证没人把已经收敛的类型再放宽；Lint 是第 1 层管不到的那些约定的补丁。

Lint 之所以对 Agent 特别有效，原因只有一个：Agent 复制仓库里现有写法的成本是零。它不需要理解一条约定，它只需要找到一个「看起来像答案」的先例。所以让复制即刻变红的收益，等于把整类错误的传播速度从「以 review 速度」降到「以提交速度」——而 review 速度取决于人什么时候有空。

落地有两条路径，先试便宜的。

第一条是 ESLint 内置的 `no-restricted-syntax`，用 AST selector 写单条禁令，十分钟能上线：

```js
// eslint.config.js（扁平配置）
export default [
  {
    files: ['src/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "TSAsExpression:not([typeAnnotation.typeName.name='const'])",
          message: '禁止 as 断言：用 unknown + 边界解析替代（见 4.1）',
        },
        {
          selector: "CallExpression[callee.name='parseInt'] > Literal[value=/^0/]",
          message: 'parseInt 带前导零会按八进制解析，改用 Number()',
        },
      ],
    },
  },
];
```

第二条是自写规则，用在需要跨节点判断、或者需要自动修复的场合。ESLint 9 允许把本地规则作为插件直接引入：

```js
// eslint-rules/no-optional-status.js
/** 禁止 status?: string：状态必须用判别联合表达 */
export default {
  meta: {
    type: 'problem',
    docs: { description: '状态字段不得使用可选 string' },
    fixable: null,
    schema: [],
  },
  create(context) {
    return {
      TSPropertySignature(node) {
        const key = node.key?.name;
        if (!['status', 'state', 'phase'].includes(key)) return;
        const isOptional = Boolean(node.optional);
        const isString =
          node.typeAnnotation?.typeAnnotation?.type === 'TSStringKeyword' ||
          node.typeAnnotation?.typeAnnotation?.typeName?.name === 'String';
        if (isOptional || isString) {
          context.report({
            node,
            message: `字段 ${key} 用 string${isOptional ? '+可选' : ''} 表达状态，非法组合无法被编译器排除；改为判别联合`,
          });
        }
      },
    };
  },
};

// eslint.config.js
import noOptionalStatus from './eslint-rules/no-optional-status.js';

export default [
  {
    files: ['src/**/*.ts'],
    plugins: { local: { rules: { 'no-optional-status': noOptionalStatus } } },
    rules: { 'local/no-optional-status': 'error' },
  },
];
```

两条路径的纪律是同一条：**规则的第一版必须对现有代码失败**。一条上线时命中数为零的规则，你无法区分它是「生效了但代码本来就干净」还是「selector 写错了从没匹配上」。先造一个违反样例确认它红，再去修存量。

误报是这一层的主要成本。一条误报率高的规则会训练人忽略 lint 输出，而对 Agent 来说，忽略的方式更彻底：它看见红灯但没人管，就会学会「红灯可以过」。所以规则要带 owner 与失效条件——写在规则文件顶部，写清这条规则防的是什么、什么时候可以删。没有失效条件的规则不会自己退场，只会越积越多，第 2 章讲的规则通胀在这里是最容易发生的地方。

原文那条 bullet 里还有一个常被忽略的成员：formatter。它在第 2 层里的作用不是美观，是**把 diff 里的噪声清零**。缩进、引号、尾逗号、换行位置的争论，占掉的是 review 的注意力预算；而 Agent 提交的 diff 一旦混进格式改动，人就必须逐行分辨「哪几行是语义改动」，这是一项纯开销。加上「保存即格式化」与 pre-commit 检查之后，diff 里只剩下语义改动，第 9 章的 CI 门禁才有可能做出「只看行为变化」的判断。格式规则和语义规则要分开配：格式归 formatter，语义归 Lint，两者互相覆盖会产生活塞。

还有一条耗时纪律。第 2 层的每一步都要在秒级完成，因为它要在每次编辑之后跑。类型检查全量跑一次在大仓库上可能要几分钟，这时正确的做法是分层：编辑时跑单文件检查，提交前跑改动范围检查，CI 里跑全量。这个分层不是优化技巧，它决定 Agent 会不会真的去跑——一个要等三分钟的检查，Agent 会跳过，然后声称自己跑过了。

## 5.2 模块边界与依赖规则

架构里唯一能被机械判定的部分是依赖方向。分层图画得再漂亮，只要 `routes` 能直接 `import` `internal/db`，架构就在事实上不存在。

用 `dependency-cruiser` 表达禁令：

```js
// .dependency-cruiser.js
export default {
  forbidden: [
    {
      name: 'no-internal-from-routes',
      severity: 'error',
      from: { path: '^src/routes' },
      to: { path: '^src/internal' },
    },
    {
      name: 'no-cross-feature',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/(?!$1)' },
    },
    {
      name: 'no-deep-import',
      severity: 'error',
      from: {},
      to: { path: '^src/[^/]+/internal/' },
    },
  ],
  options: { doNotFollow: { path: 'node_modules' }, tsConfig: { fileName: 'tsconfig.json' } },
};
```

配套命令进 CI：

```bash
npx depcruise src --config .dependency-cruiser.js --validate
```

第二条规则用了一个反向引用 `(?!$1)`，意思是「同一 feature 内部随便 import，跨 feature 一律禁止」。这类规则要写成 error 而不是 warning：第 9 章会展开这一点，但结论在这里就成立——Agent 看不见的灯等于没有灯，warning 在 Agent 的视野里不是灯。

为什么 Agent 会破坏边界：它是按最短路径找答案的。要读一个函数，直接 `import` 到深层实现比走 public API 少两跳，它当然选少的。边界规则要做的不是讲道理，是让这条捷径变红。

边界要真生效，还有一处必须收紧：`package.json` 的 `exports` 字段。Lint 只能拦住仓库内的写法，`exports` 拦住的是「这个包对外暴露了什么」。两者都要有，否则 lint 只是建议。

反例也明确：把边界规则写成「跨 feature 允许但警告」，等于允许。还有一种更隐蔽的失效——规则只配在 `src` 上，而实际代码分散在 `src`、`scripts`、`packages/*`，那么边界在没人看的地方被穿了个洞，而检查报告是绿的。

## 5.3 死代码与未使用导出

4.4 讲的是「删掉死代码为什么有价值」，本节讲的是「怎么让它不再长回来」。两件事必须分开做，因为删除是一次性的，检测是持续的。一次性清理不收敛，这是仓库治理里最常见的失效模式：清完三个月，同样规模的死代码又长回来了，而这次没人再组织一次清理。

`knip` 适合进 CI：

```bash
npx knip --reporter compact --no-progress
```

它能同时报出未使用的文件、导出、类型、依赖，覆盖面比 `tsconfig` 的 `noUnusedLocals` 宽得多。后者只处理局部变量与参数，管不到跨文件的导出，两者的检查范围不重叠，都需要保留。

未使用导出对 Agent 的危害比未使用局部变量大一个量级。局部变量它抄不到别处去；一个仍然 `export` 的函数是一个「现成的口子」，看起来就是为接线准备的。Agent 在实现新功能时最常做的动作之一，就是找一个语义接近的现有函数接上去——如果那个函数是三年前废弃实现的残留，它接上的是一个已经不再被维护的语义。

检测进 CI 之后还有一步：把结果与删除动作连起来。只报不删，报告会变成永久噪声；只删不报，三个月后重来。可行的节奏是——每周或每次发版跑一次检测，命中数超过阈值就开一个删除任务，任务里必须包含「调用方清零」与「一个 release 的 revert 窗口」。

边界：库项目、动态加载、反射入口、被外部消费者使用的导出，都会让 `knip` 误报。处理方式不是关掉检查，是把真实入口写进 `entry`，把确认要保留的写进 `ignore` 并注明原因。关掉检查的代价是这一类问题永久失去检测，而误报的代价只是一次配置维护。

## 5.4 每条 review 意见的固化路径

一条 review 意见出现第二次，就说明它不是偶发，是结构问题。此时有三个选择：再写一条文字规则、改成机器可查的规则、或者承认它只能靠判断。

固化有四层阶梯，从便宜到贵：

| 阶梯 | 载体 | 适用 | 成本 |
|---|---|---|---|
| 1 | 类型 | 能用类型表达的约束 | 改一次，长期免费 |
| 2 | Lint 规则 | 能用 AST 判断的写法 | 一次实现 + 误报维护 |
| 3 | 测试 | 只能执行才知道的行为 | 每次跑都要时间 |
| 4 | 规则/技能 | 只能靠判断的取舍 | 需要评测才敢留 |

选择顺序是从上往下，能用上面的就不用下面的。这条顺序就是第 2 章那个「自然语言规则通胀」的解药：文字规则放在最后一层，而且只在工具判不了的时候才允许写。

判断一条意见属于哪一层，有个可操作的问法：把这条意见写成一句话，然后问「违反它的代码长什么样，我能用一个选择器描述出来吗」。能描述，就是 Lint；描述不出来但能写出断言，就是测试；两样都不行，才是判断。

固化本身也有成本，所以不是每条意见都值得固化。判据是重复次数：出现过两次的，固化；只出现一次且预期不会再出现的，留在 review 里。为一次性问题写规则，收益是负的——它增加了规则数量、增加了误报面，却不会再命中第二次。

自写的规则本身也需要测试，否则它会在某次依赖升级后静默失效。ESLint 提供 `RuleTester`，二十行就能给一条规则配上正反用例：

```js
import { RuleTester } from 'eslint';
import rule from './eslint-rules/no-optional-status.js';

const tester = new RuleTester({ languageOptions: { parserOptions: { ecmaVersion: 2022 } } });

tester.run('no-optional-status', rule, {
  valid: [{ code: 'type Job = { status: "pending" } | { status: "failed"; error: string };' }],
  invalid: [
    {
      code: 'interface Job { status?: string }',
      errors: [{ message: /判别联合/ }],
    },
  ],
});
```

这段测试的价值和别的测试一样：它回答的是「规则坏了的时候会不会有人知道」。规则是这一层里唯一会随工具链漂移的东西——类型检查有编译器维护，测试有运行时维护，规则只有你维护。

`S05` 那四句的价值在这里显出来：每一句都自带验收面，而验收面就是「可机械判定」的同义词。

> • make this 100x faster
> • delete half the codebase without breaking anything
> • turn every bug we've ever fixed into a property test
> • find all implicit invariants, formally prove them or find counterexamples [S05]

这四句分别落在第 2、2、3、4 层：性能和删除量可以用测试与类型判定；「每个修过的 bug」是测试层；「找出所有隐含不变量」是形式化层。同一份清单里，越靠后的句子验收成本越高——这就是固化阶梯存在的理由。

还有一条边界要说清：不要把「断言为什么不这么做」写进规则描述里。规则描述只需要说清「这是什么、改用什么」，理由写在文档或提交信息里。规则描述太长，Agent 会把它当成需要理解的文本，而规则本来要做的恰恰是免除理解。

## 最小第一步

把最近三次 review 里重复出现的同一条意见，写成一条自定义 Lint，并让它先对现有代码失败。红灯即成功。

1. **取材料**。翻最近三次 review，找出被指出两次以上的同一类问题，写成一句可判定的禁令，同时写出一个违反样例与一个合规样例。写不出违反样例，说明这条意见还不可判定，回 5.4 换一条。

2. **先用最便宜的形式**。能用一个 AST selector 表达的，先用 `no-restricted-syntax` 加进 `eslint.config.js`，不写插件：

   ```bash
   npx eslint "src/**/*.ts" --rule '{"no-restricted-syntax":["error",{"selector":"TSAsExpression","message":"禁止 as 断言"}]}'
   ```

   命中数为零就是失败信号——不是代码干净，是 selector 可能写错了。

3. **确认它红**。在临时文件里写一行违反样例，跑一次，看到报错位置与消息正确，再删掉临时文件。

4. **处理存量，或者显式豁免**。存量里有正当例外就加注释豁免，并在注释里写原因；没有例外的，改掉。归零后规则才有资格进 CI。

5. **进 CI，写失效条件**。规则文件顶部写清 owner、防的是什么、什么条件下可以删。第 9 章会把 CI 门禁接到这一步后面。

## 失败判据

出现下面任一现象，说明这条规则没做成：

- **上线一周内零新增命中**。要么规则写得太宽（拦不住真实写法），要么这个问题本来就不重复。两种情况都该回 5.4 重新判断，而不是继续加规则。
- **规则是 warning，CI 不因它失败**。这等于发了一份没人读的通知。Agent 不读通知，它读退出码。
- **一开始命中数就是零，且没验证过违反样例**。无法区分「生效且干净」与「从没匹配上」——这是本层最常见的假绿灯。
- **为了过 lint 出现了成片的 `eslint-disable`**。规则与团队的真实约定不符，或者规则拦的位置太靠后（在已经写坏了的地方才报）；改规则，不要改豁免。
- **规则只覆盖一种文件类型，而同类代码存在于三种语言里**。覆盖不全的规则会给人「已经管住了」的错觉，比没有规则更糟。
- **规则描述写成了段落**。那说明这条约束还没收敛成一个可判定的条件，它属于第 7 层的规则，不属于这一层。

下一章处理第 3 层：测试。静态分析能拦住的到此为止，剩下的必须让代码真的跑起来。

---

## 第 6 章　第 3 层：测试——从单测转向性质与端到端

## 本章主张

测试的价值不在覆盖率，而在「Agent 改坏时它会不会失败」。一条永远不会红的测试，无论覆盖率数字多好看，都只是装饰。这一层的全部设计目标只有一句话：让错误在合入之前以机器速度被拦下，而不是在人 review 时被偶然看见。

## 一、原文：测试检查的是例子上的行为

> 3. Testing (checks behavior on examples)
>
> • Integration, and end-to-end tests (less unit tests)
> • Snapshot/expect and golden tests
> • Property-based testing, fuzzing
> • Model-based testing, differential testing (comparing two implementations), contract tests
> • Mutation testing, which checks whether your tests would actually catch a bug
>
> 4. Formal methods (proves behavior on all inputs)
>
> • Model checking with TLA+
> • Proof assistants like Lean or Coq
> • SMT solvers like Z3, design by contract
>
> 5. Runtime (checks what actually happens in production)
>
> • Runtime verification, assertions, invariants
> • Deterministic simulation testing (FoundationDB and Antithesis do this), record and replay
> • Observability and tracing, feature flags, canary releases
>
> 6. The feedback loop (what makes all of the above usable by agents)
>
> • CI gates, hermetic and reproducible builds, sandboxed environments
> • Fast test loops, evals [S14]

引文从第 3 节一直连到第 6 节，因为第 3 节的标题里有一个限定词必须和后面几层对着读：checks behavior on examples，检查的是**例子**上的行为。第 4 层换成 all inputs（所有输入），第 5 层换成 in production（生产环境里真实发生的）。这三层的差别不是技术先进程度，是「用什么样的证据来相信一件事」。

第 3 节里最反直觉的是那半句 less unit tests。它没有说不要单测，说的是少。下面三节解释为什么，以及把省下来的预算花到哪里。

## 6.1 少写单测的三个理由

第一，单测锁的是实现细节。一个典型的单测断言私有结构、内部函数调用次数、或者某个中间变量的形状；Agent 一旦重构（而重构是第 1 层鼓励的动作），这些断言就红。此时红不是 bug，是测试本身过期。更坏的结果在后面：为了让测试变绿，Agent 会去改测试。测试从裁判变成了同谋，而这条学习路径一旦建立，之后所有的红灯都可以用同样的方式消掉。

第二，单测的断言是「我想到的例子」，而 Agent 的错误分布不在这些例子里。人写单测时挑的是自己脑子里的边界；Agent 出错的地方是组合爆炸的缝隙：状态机的非法转移、两个字段的非法搭配、并发交错、序列化往返。这些几乎不会出现在手写例子里，却正好是生成器最擅长覆盖的区域。

第三，维护成本随实现变化线性增长，收益随集成度下降。一个二十行的纯函数，单测维护成本低、收益高，值得写；一个跨五个模块的流程，用单测去覆盖，你需要把每一层都 mock 掉，最后断言的是「我按这个顺序调了这些 mock」——这既不是行为，也不是契约。

替代品在原文第一条就给了：集成测试与端到端测试。它们跑真实依赖（可以借助容器化的临时数据库），断言的是用户可见的行为。第二条给了黄金测试（golden tests）与快照测试（snapshot tests）：对稳定输出（编译产物、渲染结果、序列化的协议消息）做整体比对，改动导致的差异会以 diff 形式出现，而不是散落在几十个断言里。

但黄金测试有一个陷阱必须提前说：它的默认答案是「接受新快照」。Agent 遇到快照失败时，最省力的动作就是更新快照，于是这个测试变成了「记录当前行为」而不是「检查预期行为」。防法是把快照更新变成显式动作（单独的 `--update` 参数、需要在 PR 描述里说明为什么变），并且让 CI 拒绝「快照与源码同时改动但描述为空」的提交。

边界也要说清楚：不是所有单测都该删。纯函数、解析器、编解码、纯计算，这些地方单测便宜、稳定、反馈快，是性价比最高的测试形态。「少」的意思是：不要用单测去覆盖流程，不要为每个内部函数配一个测试文件，不要把覆盖率当成目标。

## 6.2 性质测试与模糊测试

她把这套方法的核心压成了一句可以直接执行的话：

> • make this 100x faster
> • delete half the codebase without breaking anything
> • turn every bug we've ever fixed into a property test
> • find all implicit invariants, formally prove them or find counterexamples [S05]

第三句是本节的全部内容：把每一个修过的 bug，变成一条性质测试（property-based testing）。注意它没有说「为每个 bug 写一个单测」——单测记的是这个 bug 的那一个输入，性质测试记的是这一类 bug 成立的条件。前者防复发，后者防同类。

性质测试的写法是把「对所有输入都成立的性质」写成断言，由生成器去采样输入：

```ts
import fc from 'fast-check';
import { encode, decode } from '../src/codec';

test('decode 是 encode 的左逆', () => {
  fc.assert(
    fc.property(fc.uint8Array({ minLength: 0, maxLength: 512 }), (bytes) => {
      expect(decode(encode(bytes))).toEqual(bytes);
    }),
    { numRuns: 500, verbose: true },
  );
});
```

三个细节决定这条测试有没有用。

其一，生成器要落在有效域上。如果 `decode` 只接受合法帧，而生成器造的是随机字节，那测试测的是「错误处理不炸」，不是「编解码正确」。有效域的生成器写起来更贵，但它是这类测试的价值所在。

其二，失败要能最小化。`fast-check` 会自动收缩（shrink）反例，把触发失败的那 512 字节缩到 3 字节。这一步很关键：Agent 拿到一个最小反例才可能改对，拿到一大坨随机数据只会开始猜。

其三，种子必须记录。失败时打印的 seed 要写进 issue 或提交信息，并把它固化成一条固定的回归用例。否则下次跑同样的测试，可能再也碰不到那个输入。

模糊测试（fuzzing）是性质测试的无结构版本：不要求你写出性质，只要求「不崩溃、不超时、不越界」。两者的分工很清楚——性质测试找「该成立的没成立」，模糊测试找「不该崩的崩了」。对解析器、协议实现、文件格式读取这类代码，模糊测试的投入产出比通常高于性质测试，因为它的判据（不崩）是免费的。

最大的陷阱是空真（vacuous truth）：生成器只产出空数组、零值、空字符串，性质当然恒成立，但什么都没测到。检测办法是给生成器加规模下限（`minLength: 1`），或者在断言里顺带检查「这次采样确实产生了非平凡输入」。一条常年绿的测试如果从没产生过值得一提的输入，它和第 6 章开头说的装饰是同一种东西。

## 6.3 差分测试与契约测试

差分测试（differential testing）比较两份实现在同一输入上的输出。它的适用场景非常具体：你有一份慢但可信的参考实现，和一份快但需要验证的新实现。

这个场景在 Agent 时代变得常见，因为 Agent 最擅长的任务之一就是「重写一份更快的实现」。第 12 章那句 make this 100x faster 之所以能被验收，靠的不是它自己报告的倍数，而是这种对照：新旧实现在同一批输入上结果必须一致，性能才谈得上比较。

```ts
import fc from 'fast-check';
import { parseSlow } from '../src/reference/parse';
import { parseFast } from '../src/parse';

test('快速实现与参考实现等价', () => {
  fc.assert(
    fc.property(fc.string({ maxLength: 200 }), (input) => {
      expect(parseFast(input)).toEqual(parseSlow(input));
    }),
    { numRuns: 300 },
  );
});
```

它的边界同样明确：差分测试只证明两份实现一致，不证明它们都对。两份实现共享的 bug 永远不会被发现。所以参考实现要么来自一个被验证过的旧版本，要么来自一份独立的规格。

契约测试（contract tests）管的是另一件事：生产者和消费者之间的接口约定。它的价值在于「改一端时另一端会红」。Agent 修改接口时最典型的事故是只改了一侧——它读了生产者的代码，没读消费者。契约测试把两侧绑在一个可执行的约定上（schema、Pact 契约、或者一组固化的请求响应样例），任何一侧偏离就报错。

```ts
// contracts/job-events.contract.test.ts
import { JobEventSchema } from '../src/contracts/job-event';

test('每个固化的契约样例都符合 schema', async () => {
  const fixtures = await loadFixtures('contracts/fixtures/*.json');
  for (const raw of fixtures) {
    expect(() => JobEventSchema.parse(raw)).not.toThrow();
  }
});
```

契约测试的失效方式很隐蔽：契约过期。一份三个月没更新的契约会让新字段永远进不来，或者让已经删掉的字段继续被断言。契约必须跟代码在同一个提交里改，否则它比没有契约更糟——它给人「已经管住了」的错觉。

原文第 3 节里还有一条容易被略过的成员：模型化测试（model-based testing）。它的做法是先写一个极简的参考模型（通常就是一个哈希表加几条规则），再用测试驱动真实实现与模型走同一串操作序列，每一步都对照两者的状态。它适合状态机与存储类代码，因为这类代码的错误几乎都藏在「操作序列」里，而不是单个操作里；而这正好是 Agent 最容易漏掉的一类不变量。

模型化测试的成本在写模型，不在写测试。模型本身必须是显然正确的（几十行、无依赖、能一眼读完），否则你是在用一份可疑的实现去校验另一份可疑的实现。这条界线一旦被越过，它会变成一种昂贵的自我确认。

## 6.4 变异测试验证测试本身有效

变异测试（mutation testing）回答的是本章的核心问题：这些测试，在代码被改坏时真的会失败吗？

做法很直接：往源码里注入小的语义变异（把 `>` 改成 `>=`、把 `+` 改成 `-`、删掉一个语句、把返回值换成常量），然后跑测试。测试变红，说明这个变异被「杀死」；测试仍然绿，说明这个变异「存活」——那段语义没有任何断言在守。

```bash
npx stryker run
```

```jsonc
// stryker.config.json
{
  "mutate": ["src/**/*.ts", "!src/**/*.test.ts"],
  "testRunner": "vitest",
  "reporters": ["clear-text", "progress"],
  "thresholds": { "high": 80, "low": 60, "break": 50 }
}
```

它和覆盖率的区别必须讲清楚。覆盖率说「这一行被执行过」，变异测试说「这一行的语义被断言住了」。Agent 改坏的典型方式恰好落在两者之间：它让代码仍然可执行、仍然被覆盖，但语义变了——边界条件从 `>=` 变成 `>`，返回值的顺序变了，错误被吞掉了。覆盖率对这种改动完全没有感觉。

边界有三条。第一，它慢：每个变异体都要跑一次测试，大仓库上只能对核心模块跑，或者放到夜间任务里。第二，等价变异体（改了但语义不变，例如 `a + 0`）会被记为存活，需要人工判定，报告要允许标注。第三，它只对「有断言的语义」有效；如果测试本身断言的是 mock 调用次数，变异测试会把大量变异判为杀死，但实际行为一点没被守住——这种情况下变异分数是虚高的。

还有一个更廉价的替代做法，适合还没有变异测试基建的团队：每周在关键路径上故意注入一个 bug（预注册，写清注入哪里、预期哪条测试变红），跑一遍 CI，看它是否真的红。这件事本身就是对测试套件的抽检，成本是一次提交加一次 CI。

## 最小第一步

挑一个已经修过的 bug，写成性质测试，再故意改坏一处，确认它变红。整个过程控制在两小时以内。

1. **选 bug**。从提交历史里找一条带 issue 的修复，要求是「输入导致错误输出」这一类，而不是「配置写错了」那一类。后者没法写成性质测试。

2. **先写生成器，再写断言**。生成器的有效域要覆盖这个 bug 的触发条件；写不出有效域的生成器，说明这个 bug 的成因还没搞清楚。

3. **在修复前的代码上验证它会红**。这一步最容易被跳过，也最不能跳：

   ```bash
   git stash                 # 暂存修复，回到坏版本
   npx vitest run path/to/property.test.ts   # 期望：红
   git stash pop             # 恢复修复
   npx vitest run path/to/property.test.ts   # 期望：绿
   ```

   如果坏版本上是绿的，这条测试没有测到这个 bug。

4. **故意改坏一处，确认变红**。在修复处把逻辑改回错误写法（一行），跑测试，必须红，并把输出的 seed 记下来。

5. **固化 seed**。把最小反例加成一条固定输入的用例，让它在任何随机种子下都跑到；性质测试的随机性不该成为「有时测有时不测」的理由。

## 失败判据

出现下面任一现象，说明这条测试只是装饰：

- **注入 bug 后测试仍绿**。这是最直接的判据，也是唯一不需要解释的判据。绿就是没做成。
- **性质只在小域上采样**。生成器只造空值、零长度、单一枚举，性质恒成立但没测到东西——这是空真，不是通过。
- **测试断言的是 mock 的调用顺序与次数**。它锁的是实现，不是行为；Agent 一重构就红，红了之后它会去改测试。
- **快照失败时的默认动作是更新快照**。此时快照测试记录的是「当前行为」，不是「预期行为」；它保护不了任何东西，只是让 diff 变长。
- **测试在 CI 里不稳定**。同一次提交两次跑出不同结果，说明生成器没有约束有效域，或者测试依赖了真实时间、真实网络、真实随机；不稳定的测试会被忽略，被忽略的测试等于不存在。
- **变异测试跑出了存活体，但没人处理报告**。存活清单如果只生成不消费，它和没有跑过没有区别；要么处理，要么关掉，不要留一份没人读的绿报告。

下一章处理第 4 层：当测试的例子覆盖不到关键状态空间时，形式化方法是否值得。

---

## 第 7 章　第 4 层：形式化方法——什么时候值得

## 本章主张

形式化方法（formal methods）只对「状态空间小、失败代价高」的那一小块代码划算，其余部分交给测试更便宜。它买到的不是更高的正确性上限，而是一句普通测试说不出口的话：这条性质在所有输入、所有交错下都成立。判断要不要上这一层，看的是不变量失效的代价，而不是团队会不会写 TLA+。

## 一、原文：形式化排在测试之后

这一层的入口不在教科书里，在那四句清单的第四句：

> your prompts should feel a little delusional
>
> • make this 100x faster
> • delete half the codebase without breaking anything
> • turn every bug we've ever fixed into a property test
> • find all implicit invariants, formally prove them or find counterexamples [S05]

注意动词的顺序：`find` 在前，`prove` 在后，中间还有一个 `or find counterexamples`。这句话不是「去写证明」，而是「先把隐含的不变量挖出来，然后证明它，或者推翻它」。挖不出来就无从证明；推翻它反而更有价值，因为一个反例就是一条可复现的交错轨迹，比一段通过的证明更能直接推动修复。

再看她把这层放在清单的哪个位置——它紧接在测试之后：

> 3. Testing (checks behavior on examples)
>
> • Integration, and end-to-end tests (less unit tests)
> • Snapshot/expect and golden tests
> • Property-based testing, fuzzing
> • Model-based testing, differential testing (comparing two implementations), contract tests
> • Mutation testing, which checks whether your tests would actually catch a bug
>
> 4. Formal methods (proves behavior on all inputs)
>
> • Model checking with TLA+
> • Proof assistants like Lean or Coq
> • SMT solvers like Z3, design by contract [S14]

第 3 层的括注是 `checks behavior on examples`，第 4 层的括注是 `proves behavior on all inputs`。这两个括注把整层的边界写死了：测试检查例子上的行为，形式化证明所有输入上的行为。同一份规格没必要用两遍——例子能说服你的部分不要再上形式化，例子说服不了、又不敢留到生产的部分才轮到它。

这个顺序同时也是成本顺序。写一条性质测试是分钟级；写一份 TLA+ 规格是小时到天级；把一份证明维护到跟随代码演进，是持续成本。清单把形式化夹在测试与运行时之间，等于在说：它是这两者之间的补位，不是升级替代。

**为什么它能拦住 Agent。** 测试的验收面是「我挑的这些例子过了」，模型可以挑软例子、可以改输入、可以在断言旁边加一个跳过条件。形式化的验收面是「模型检查器遍历所有可达状态后正常退出」，这个信号无法用措辞绕过——除非它去改规格。所以这一层的真正成本不在于学工具，而在于你必须能在事后审出规格是否被写成空真（vacuous truth）。这也是它和第七层的相似之处：两层都容易把绿灯做成装饰，区别只在于装饰物一个是规格，一个是规则文本。

## 二、7.1 模型检查（TLA+）

模型检查（model checking）解决的是交错问题：并发、重试、超时、取消、幂等，这些行为的错误不来自某一条输入，而来自两条路径以某个顺序撞在一起。测试只走一条路径，并发度越高，它命中某个特定交错的机会就越小。TLA+ 的做法是把模块写成状态机，让 TLC 遍历所有可达状态，逐个检查不变量。

适用的对象有一张很短的名单：任务队列与认领、锁与租约、配置下发、状态迁移、重试与去重、复制与选主。共同点是状态可以枚举、交错数量有限、错一次代价高。

一份能跑的最小骨架长这样（这是骨架，不是完整模块）：

```
---- MODULE JobQueue ----
EXTENDS Naturals, FiniteSets

CONSTANTS Workers, Jobs        \* 有限集合，TLC 靠它们枚举状态空间
VARIABLES status, owner, queue

Init == /\ queue  = Jobs
        /\ status = [j \in Jobs |-> "pending"]
        /\ owner  = [j \in Jobs |-> {}]

Claim(w) == /\ queue # {}
            /\ \E j \in queue :
                 /\ status' = [status EXCEPT ![j] = "running"]
                 /\ owner'  = [owner  EXCEPT ![j] = @ \cup {w}]
                 /\ queue'  = queue \ {j}

Complete(w) == \E j \in Jobs :
                 /\ status[j] = "running"
                 /\ w \in owner[j]
                 /\ status' = [status EXCEPT ![j] = "done"]
                 /\ UNCHANGED <<owner, queue>>

Next == \E w \in Workers : Claim(w) \/ Complete(w)

Spec == Init /\ [][Next]_<<status, owner, queue>>

\* 三条不变量：一条讲队列与状态的一致性，一条讲独占，一条讲终态
I1 == \A j \in Jobs : j \notin queue => status[j] # "pending"
I2 == \A j \in Jobs : IsFiniteSet(owner[j]) /\ Cardinality(owner[j]) <= 1
I3 == \A j \in Jobs : status[j] = "done" => j \notin queue
====
```

配套的配置文件把常量钉死，再用 TLC 跑：

```
CONSTANTS Workers = {w1, w2}
          Jobs    = {j1, j2, j3}
INVARIANTS I1 I2 I3
```

```
java -jar tla2tools.jar -config JobQueue.cfg JobQueue.tla
```

跑通之后先别庆祝，做一次注入自检：把 `Claim` 里那行 `queue' = queue \ {j}` 删掉，再跑一遍。队列不再缩短，同一个任务就可能被两个 worker 同时持有，I2 应该报违例。如果 TLC 依然报告没有违例，说明这份规格对你关心的性质没有约束力——I2 大概是恒真的，或者常量被裁到没有并发。

**成本在哪。** 三块。第一块是建模保真度：规格与实现是两份代码，任何一边改了另一边不知道，规格就从「证明」退化成「文档」。第二块是状态爆炸：`Jobs` 加一个元素、`Workers` 加一个，状态数就乘上去，通常要靠对称性约简和更小的常量集合换时间。第三块是重跑成本：每次改动都要重跑，否则规格只是一次性作业。

**什么信号说明这条没起作用。** 除上面的注入自检，还有三个：不变量写成 `Inv == TRUE`，或者只是把类型复述一遍（`\A j \in Jobs : status[j] \in {「pending」,「running」,「done」}` 这类，它永远为真，因为状态本来就是这几个值）；常量集合里只有一个 worker，于是所有交错都退化成串行；以及规格里出现了实现里没有的抽象层——一个只在纸上存在的锁，检查通过说明不了任何事。

## 三、7.2 证明助手（Lean 与 Coq）

证明助手（proof assistant）走另一条路：它不枚举状态，而是对任意输入做归纳证明。代价是必须把要证明的东西写成函数，并且证明与函数共享同一份定义。

适合它的对象同样是少数：纯函数、算法核心（排序、区间查询、编解码、金额与配额的算术）、性质可以写成等式或不等式的模块。不适合它的对象也很清楚：带 I/O、时间、网络的状态机——那是模型检查的地盘，在 Lean 里为一个 socket 建模型是纯亏。

一个最小例子，把「取款不会透支」写成定理：

```lean
def withdraw (balance amount : Nat) : Option Nat :=
  if amount ≤ balance then some (balance - amount) else none

theorem withdraw_no_overdraft (balance amount result : Nat)
    (h : withdraw balance amount = some result) : result ≤ balance := by
  unfold withdraw at h
  split at h
  · simp at h          -- h : balance - amount = result
    omega
  · simp at h          -- h : none = some result，矛盾，目标自动关闭
```

**成本在哪。** 证明体量通常比它描述的代码长，而且它跟着代码一起老化：改一个分支，证明就断。第二个成本更隐蔽——证明的对象必须是真代码。如果为了好证，把逻辑重写成一份更干净的模型再证，那你证明的是模型，不是线上跑的那份。这一点和模型检查同病：**保真度是这一层唯一的生死线**。

**什么信号说明这条没起作用。** 定理里出现 `sorry`，或者依赖了未经审视的 `axiom`（检查方式是打印公理依赖，Lean 里就是 `#print axioms withdraw_no_overdraft`，出现 `sorryAx` 就说明有洞）；证明覆盖的是辅助函数而不是对外函数；代码与证明分叉，改完实现没改定理却依然编译通过——这最后一条最危险，因为它在 CI 里是绿的。

## 四、7.3 SMT 求解器与契约式设计

SMT 求解器（SMT solver，例如 Z3）和契约式设计（design by contract）是这一层里最便宜的两件工具，也是最适合先试的两件。它们不要求你把模块重写成状态机，只要求你把已经知道的约束写下来，并让机器判定「这组约束有没有解」。

契约式设计是三段式：前置条件、后置条件、对象不变量。写成代码里的断言，而不是注释：

```ts
function pageOf<T>(items: T[], page: number, pageSize: number): T[] {
  // 前置
  if (!(page >= 1 && pageSize >= 1)) throw new RangeError("page/pageSize");
  const start = (page - 1) * pageSize;
  const out = items.slice(start, start + pageSize);
  // 后置：不越界，且不超过本页容量
  if (out.length > pageSize) throw new Error("post: capacity");
  if (start + out.length > items.length) throw new Error("post: bounds");
  return out;
}
```

真正的价值不在断言本身，而在它把「我知道这里不会越界」变成了「越界就红」。断言写完之后，同一组约束可以交给求解器做静态判定：给定取值范围，问它是否存在让后置条件失败的输入。

```python
from z3 import BitVecs, Solver, sat, ULT

x, y = BitVecs("x y", 32)
s = Solver()
s.add(ULT(x + y, x))     # 无符号加法回绕的判据：结果比任一加数还小
if s.check() == sat:
    print("存在溢出输入：", s.model())
```

这段话回答的是「有没有反例」，而不是「对不对」——这正是 S05 那句 `or find counterexamples` 的机器化版本。

精化类型（refinement types）是同一件事的类型层形态：把「这个整数在 1 到 64 之间」写进类型，让越界在编译期就成不了合法程序。它属于第 1 层（代码形状）与第 4 层的交界，成本比写证明低一个量级，收益是把一整类断言变成不需要断言。

**成本在哪。** 求解时间不可控是第一个坑：约束一旦落进不可判定或难判定的片段，求解器会给一个让你难受的沉默。第二个坑是约束的可见性：写在注释里的契约没有执行者，写在测试里的契约只在测试环境执行，两者都不算验证。

**什么信号说明这条没起作用。** CI 里求解那一步被设成允许失败、或者超时后静默跳过；断言只在调试构建里打开，而发布构建里被整体关掉（于是生产环境里没人检查）；断言写成恒真（`if (!(x >= 0 || x < 0)) throw ...` 这种形式正确但空洞的检查）；以及契约描述的是实现细节而不是业务约束——例如断言「数组长度等于 3」，而业务上真正要守的是「每个订单最多三次重试」。

## 五、7.4 成本判断线

到这一步可以给一条判断线了。它由三个问题组成，三个都答「是」才值得上这一层。

1. **失败代价。** 这条不变量被违反时，损失是数据错乱、资损、安全事故，还是「多一次重试」？只有前三种值得形式化。重试次数错了会让延迟抖动，测试加一条断言就够。
2. **状态空间。** 进程数、重试上限、消息类型、配置项，能不能枚举成有限集合？能，模型检查有戏；不能，模糊测试（第 6 章）比形式化更实际，因为你要的是发现反例，不是消灭反例。
3. **不变量写得下。** 三条以内，每条能用一行断言或一个公式表达。写不出这三条，说明模块的语义还没想清楚——此时上形式化只会把混乱翻译成形式语言。

对照表比原则更好用：

| 场景 | 判断 | 首选手段 |
|---|---|---|
| 任务认领与幂等、锁与租约 | 该上 | TLA+ 模型检查 |
| 金额、配额、区间索引的算术 | 该上 | 精化类型 + SMT 断言 |
| 编解码与协议序列化 | 该上 | 证明助手（性质是等式） |
| 业务分支很多的普通 CRUD | 不该上 | 性质测试 + 契约测试 |
| 依赖外部服务时序的集成流程 | 不该上 | 确定性仿真测试（第 8 章） |
| 尚未收敛的模块设计 | 不该上 | 先写类型与断言 |

**这一层与 Agent 的关系需要单独说。** 形式化对 Agent 是友好的：写规格、写证明、把反例轨迹翻译成修复，这些活儿的边际成本比人低，而且产出是可以被机器检查的文本。它同时也很容易被 Agent 伪造，形态有三种：把不变量写成空真、把模型常量裁到没有并发、把规格与实现脱钩。三种都能让门禁变绿。所以这一层的门禁不能只是「TLC 退出码为零」，必须带一次注入自检——删掉一处守卫，看你关心的不变量是否真的报错。这是本章唯一不能省的一步。

## 最小第一步

挑一个并发或状态机模块，为它写下三条不变量，先用随机测试打，再决定是否上 TLA+。全程一小时以内。

1. **选模块。** 判据是它同时满足两条：有并发、重试或状态迁移；错一次的代价高于写规格的成本。
2. **写三条不变量。** 每条一句话，形式是「某某条件永远成立」。例如：账户余额不为负；每个任务最多被执行一次；配置更新要么全生效要么全不生效。
3. **用随机测试打。** 三条不变量逐条写成性质测试，输入随机生成，跑够多次。下面是一份可用的骨架：

```python
from hypothesis import given, strategies as st

@given(st.lists(
    st.tuples(st.sampled_from(["deposit", "withdraw"]), st.integers(0, 10**4)),
    max_size=30))
def test_balance_never_negative(ops):
    acct = Account(balance=0)
    for kind, amount in ops:
        try:
            acct.apply(kind, amount)   # 取款超额时抛错，余额保持不变
        except InsufficientFunds:
            pass
        assert acct.balance >= 0
```

4. **做决策。** 随机测试稳定跑出违例：先修 bug，这一层暂时不用上。随机测试一条违例都跑不出、而你依然不敢上线：把这三条不变量原样搬进 TLA+ 的 `INVARIANTS`，模型检查跑一遍，再做注入自检。

## 失败判据

出现下面任一现象，说明这一层在你这里还没成立：

- **三条不变量全部被普通测试守住。** 测试跑够次数、没有反例、你也敢上线——那就是这一层暂时不需要。把它写进记录（日期、不变量清单、覆盖方式），不要为了凑层数硬上 TLA+。
- **删掉一处守卫，模型检查仍然通过。** 规格与实现已经脱钩，当前的绿灯是装饰。先补注入自检，再谈下一步。
- **不变量说不清对应的业务后果。** 每条不变量都应该能回答「它被违反时，谁会受损」。答不上来，它只是把类型复述了一遍。
- **形式化只做了一次。** 规格没有进入改动的回路（改代码不重跑），它已经从验证退化成文档，下一步要么接进 CI 门禁，要么删掉。

---

## 第 8 章　第 5 层：运行时——生产环境才是裁判

## 本章主张

分布式系统的 bug 只在运行时暴露，用测试覆盖率去追它是幻觉。这一层的产物不是更多测试，而是三类能在生产里自己说话的信号：运行的断言、可复现的仿真、以及灰度期的不变量。它的成本结构与前三层不同——它必须在真实环境里承担误报，并且要为每一个信号安排一个会看它的人。

## 一、原文：清单的第 5 层

> 5. Runtime (checks what actually happens in production)
>
> • Runtime verification, assertions, invariants
> • Deterministic simulation testing (FoundationDB and Antithesis do this), record and replay
> • Observability and tracing, feature flags, canary releases [S14]

这一层的括注是 `checks what actually happens in production`。前面四层全部在回答「按我的理解，它应该怎么跑」；这一层第一次问「它实际怎么跑的」。三条 bullet 可以分成两组：前两条（运行时验证与断言、确定性仿真与录制回放）让错误自己说话；后一条（可观测性、功能开关、灰度）让变更可控。两组指向同一件事——把「我认为没问题」从验收语汇里删掉。

清单之外还有一句更省事的提示，在这一层格外好用：

> it’s kind of a cheat code to sprinkle in “empirical(ly)” into your prompts
>
> • be empirical
> • prove empirically [S06]

`be empirical` 在这一层的含义比在别处更硬：不是「跑一下看看」，而是「拿生产的数据回答」。测试环境跑通不算实证，本地复现也不算实证——它们证明的是「在我构造的世界里成立」。

**为什么它能拦住 Agent。** 因为这一层的信号来源不在 Agent 的上下文里，也不在它的措辞里。前三层的验收是「工具通过」，这一层的验收是「真实流量下的计数与告警」。Agent 可以宣称「我改好了」，但它无法宣称「生产没报警」——除非它真的接上了那根线。这也解释了为什么这一层经常被跳过：接线的活儿不产生功能，只产生证据。

## 二、8.1 运行时断言与不变量

运行时验证（runtime verification）在工程上就是断言，区别只在于断言放的位置和它携带的信息。判断一条断言该不该写，用三条标准，缺一条就别写：

1. **违反即事故。** 余额为负、同一幂等键产生两次副作用、消息重复投递、配置半生效。违反之后只是「日志难看」的，不要写成断言。
2. **可在热路径执行。** 常数时间，不做全表扫描，不分配大对象。一条要遍历全库的断言只能放在离线任务里。
3. **自带上下文。** 断言失败时，输出要能直接定位：哪条链路、哪个租户、哪个批次、期望值是多少。

```ts
function assertInvariant(name: string, ok: boolean, ctx: Record<string, unknown>) {
  metrics.increment(`invariant.${name}.checked`);
  if (ok) return;
  metrics.increment(`invariant.${name}.violated`);
  logger.error({ invariant: name, ...ctx }, "invariant violated");
  alert(name, ctx);           // 触发即告警，不等下一次发布
}

const total = entries.reduce((sum, e) => sum + e.amount, 0);
assertInvariant("ledger.sum", total === snapshot.expectedTotal, {
  accountId, batchId, total, expected: snapshot.expectedTotal,
});
```

注意那个 `checked` 计数。它是后面失败判据的关键：一条断言如果连「被检查过」的计数都没有，你无法区分「它恒真」和「它根本没执行」。

**为什么它能拦住 Agent。** 断言是可执行代码，Agent 读得到、改得动、也跑得起来：它写完一个修复，可以在沙箱里指着同一条断言说「看，现在不抛了」。这比任何口头保证都硬，因为你反过来也能用它抓假修——把断言留着、把逻辑改回去，它照样红。

**成本在哪。** 三块：热路径开销（所以要常数时间）、误报消耗信任（一条噪声断言会让团队忽略全部断言）、以及值守成本（上线初期必须有人看）。误报的典型来源是把「业务上允许的中间态」写成不变量——例如对账任务进行中余额短暂不平，这类断言应该在任务边界上检查，而不是在每次写入时检查。

**什么信号说明这条没起作用。** 断言被包在调试开关里，发布构建整体关掉；断言只检查非空，而类型系统早就管了这件事；断言在生产从未触发，也没有 `checked` 计数；以及断言失败只写日志、没人消费——那它只是一条更贵的 `console.log`。

## 三、8.2 确定性仿真测试（FoundationDB 与 Antithesis 路线）

确定性仿真测试（deterministic simulation testing）的核心不是「仿真」，是「确定性」：同一个种子跑出同一条执行路径，因此失败可以重放。实现上通常做三件事——单线程调度（一次只推进一个任务，顺序由种子决定）、虚拟时钟（时间由调度器给，不用系统时钟）、故障注入（网络分区、丢包、慢盘、时钟回拨、进程重启）。

为什么它比测试覆盖更值得投入：分布式 bug 的触发条件是「调度顺序 × 故障组合」，测试对这两维的采样率极低，覆盖率再高也只是把一条路径走得更细。仿真把这两维变成可控输入，于是你能对它们做系统化搜索——换种子、换故障组合、重复跑同一段代码直到它露馅。

代价是先做确定性接缝（determinism seams）：把时间、随机、网络、文件系统抽成接口注入，代码里不再直接调用系统函数。

```go
type Env interface {
    Now() time.Time
    Rand() int64
    Send(peer string, msg []byte) error
    Sleep(d time.Duration)   // 由调度器推进，不真的睡
}
```

这三件事的改造量按模块算，通常只对核心状态机做——任务调度、复制、事务提交。把它铺到整个仓库是浪费，因为大部分业务代码不在交错里。

注入哪些故障，不该凭想象列清单，而该从复盘里抄。每一次线上事故都应该回答一个问题：当时哪一个「不该发生的环境」发生了？答案通常很朴素——某个节点的磁盘慢了十倍、两台机器的时间差了几秒、连接被中间设备掐断而没有收到 RST、某次重试落在了上一次超时之后。把这些答案逐条变成注入项，仿真的失败率才会开始接近生产的失败率；反过来，如果注入项全是「随机杀进程」，你会发现仿真很稳定而生产很不稳定，因为杀进程是分布式系统里最体面的一种故障。

**成本在哪。** 接缝改造是第一块；第二块是「仿真里的 bug 修起来很慢」，因为你要先把种子、轨迹、注入的故障还原出来才能理解；第三块是维护两套运行环境（真实环境与仿真环境）的语义一致，两边一旦分叉，仿真会开始给出假阴性。

**为什么它能拦住 Agent。** 一个种子就是一份可以交给 Agent 的作业单：同一条命令、同一个种子，它能在本地拿到同一条失败轨迹，不需要理解分布式时序，也不需要人替它描述现象。反过来，如果失败只能靠人描述，Agent 就只剩下猜。

**什么信号说明这条没起作用。** 失败不可复现——说明还有地方在用系统时钟或系统随机（这是最常见的破口，往往藏在某个第三方客户端里）；仿真里没有故障注入，那它只是在跑集成测试；种子跑了很多次一次都不失败，而生产每个月都出事，说明注入的故障分布不对，缺的可能是慢盘、时钟回拨、半连接这类「不体面」的故障。

## 四、8.3 录制回放

录制回放（record and replay）把生产流量录下来，离线重放。它解决两个具体问题：事故复现（把当时的输入搬回本地）和变更验证（同一批请求，改前改后结果差分）。

录什么比怎么录更重要。只录请求与响应，通常复现不了事故，因为决策依赖内部状态：缓存里的旧值、上一次重试的残留、租约的剩余时间。所以录制点要放在决策边界上——进入状态机之前的状态快照、出状态机之后的结果，中间的关键分支判定。

**为什么它能拦住 Agent。** 回放给的是「真实的失败输入」而不是「描述过的失败」：Agent 可以拿一段录制反复重跑，改一版验证一版，全程不需要人参与。这也是回放比截图强的唯一原因——截图不可执行。

**成本在哪。** 脱敏是第一块，也是最容易出事的一块：录制数据里带个人信息就等于制造了一次数据泄露。第二块是存储与保留期。第三块是语义漂移：回放时外部依赖已经变了（第三方接口升级、配置不同），回放结果与当年不可比，这时要显式记录依赖版本。

**什么信号说明这条没起作用。** 回放集合里只有正常请求，没有失败请求与超时请求——那它验证不了事故；回放全部通过，而事故依然复现，说明录制点太少，缺内部状态；回放的通过标准是「不报错」而不是「与录制时的决策一致」，那它只是在跑一遍冒烟测试。

## 五、8.4 可观测性与灰度

可观测性（observability）、功能开关（feature flag）、灰度发布（canary release）三件事放在一条 bullet 里，是因为它们共同构成「变更的可控面」：先能看见，再能关掉，最后能一部分一部分地放。

灰度的判据必须写成机器可判定的形式，否则它不是灰度，是祈祷。一份可用的判据长这样：

- 放量：先百分之五的流量，观察半小时；无异常再放到百分之五十。
- 指标：错误率相对基线的增量、p99 延迟、以及本章的不变量触发数。
- 回滚：错误率增量超过半个百分点，或 p99 增幅超过两成，或任一不变量触发——自动回滚，不需要等人拍板。
- 开关：功能开关的默认值必须是关；每个开关登记一个到期日，到期未删就算死代码（第 5 章的检测会把它找出来）。

**不变量进生产，判据是「触发即告警」。** 触发有两种原因：真的出了事故，或者断言本身写错了。两种都必须有人看，所以告警必须带上下文，且必须收敛到人能处理的量级。

**为什么它能拦住 Agent。** 因为灰度是把「这次改动的影响」变成数据返回的唯一机制。没有它，Agent 能拿到的只有构建结果与测试结果，两者都在它构造的世界里成立；有了它，第一次真实流量就是一次判分，而判分结果会回到它下一轮的上下文里。

**成本在哪。** 告警噪声是最大的成本：一条每天响十次的断言，两周后没人再看。其次是采样与存储成本，追踪数据的体积通常比业务日志大一个量级。第三是开关自身的生命周期——开关会繁殖，最后没人知道哪个是活的。

**什么信号说明这条没起作用。** 不变量上线满 30 天，既没有触发也没有 `checked` 计数，那它要么恒真（删掉），要么没接线（查初始化路径）；灰度没有自动回滚判据，回滚靠人盯屏幕；可观测性只在事故复盘时被打开，平时没人看；以及功能开关没有到期日，仓库里躺着一批永远为真的开关。

## 最小第一步

给一条关键链路加一个可断言的不变量，在灰度阶段打开，并定义「触发即告警」。一次做完不超过两小时。

1. **选链路。** 判据：写路径、涉及金额或配额、或者有幂等要求。读路径通常不值得。
2. **写下不变量。** 一行布尔表达式，配上定位上下文。三个常见形态：合计守恒（`sum(entries) == total`）、幂等（同一 `idempotencyKey` 只产生一次副作用）、守恒计数（`pending == enqueued - done - failed`）。
3. **用开关包住。** 默认关，灰度环境打开；开关名带层号与链路名（例如 `inv.ledger.sum`），并登记到期日。
4. **定义触发动作。** 触发即告警，同时采样上下文（租户、批次、期望值、实际值），并把 `checked` 计数打进指标。
5. **验证它真的在跑。** 打开后看指标：`invariant.ledger.sum.checked` 应该在涨。这一步比断言本身更重要——没有它，你无法区分「守住了」和「没执行」。

## 失败判据

出现下面任一现象，说明这一层没有真正接上：

- **不变量上线满 30 天，从未触发也从未失败。** 两种可能，都要处理：它恒真（删掉，别留着占位置），或者它没有执行（查接线：`checked` 计数是否为零）。
- **断言只在测试环境打开。** 发布构建里关掉的断言，等于没有这一层；它连「生产出了事」都不会告诉你。
- **仿真跑不出任何失败，而生产持续出事故。** 故障注入的分布不对，或者确定性接缝没做完（时间与随机还在走系统调用）。
- **灰度没有自动判据。** 靠人盯屏幕的回滚，实际发生时间总是晚于事故；先把判据写进配置，再谈放量。
- **告警触发后没有人处理。** 这是最贵的一种失败：它把「有信号」变成了「有噪声」，下一次真事故会被同一条信道淹没。

---

## 第 9 章　第 6 层：反馈回路——让前五层对 Agent 可用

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

---

## 第 10 章　第 7 层：判断——规则、技能与 eval 的边界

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

---

## 第 11 章　施工顺序：为什么不能七层同时上

## 本章主张

七层是一张清单，不是路线图。层与层之间存在单向依赖：第 1 层决定第 2 层能写出什么样的规则，第 1 层与第 3 层决定形式化能证明什么，第 2、3 层决定第 6 层有没有可跑的信号。按错误顺序投入，先做的那些层会被后做的层拖住，收益被吃掉。

## 11.1 依赖关系：形状 → 静态 → 测试 → 回路，形式化与运行时按风险插入

先看主线三层的原文。2026-12-07（UTC）的清单里，它排在最前三节：

> 1. Codebase shape (the right thing is the easy thing)
>
> • Type systems, making illegal states unrepresentable, refinement types
> • Refactoring, deep modules, clear module boundaries
> • Codemods for repo-wide changes, done with tools that edit the syntax tree instead of find-and-replace
> • Deleting dead code and legacy APIs so agents can't copy the wrong pattern
>
> 2. Static analysis (catches problems before anything runs)
>
> • Type checking, custom lint rules, formatters
> • Architecture and import-boundary checks, dependency rules
> • Dead code and unused-export detection
>
> 3. Testing (checks behavior on examples)
>
> • Integration, and end-to-end tests (less unit tests)
> • Snapshot/expect and golden tests
> • Property-based testing, fuzzing
> • Model-based testing, differential testing (comparing two implementations), contract tests
> • Mutation testing, which checks whether your tests would actually catch a bug [S14]

从上下文看，这七节的编号是分类，不是工期。它的排列依据是「判定发生在什么时刻」——写代码时、运行之前、运行时、生产环境——而不是「先做哪一个」。把分类当工期，最容易出现的做法是七层同时开工，每一层都拿到一点进展，没有一层拿到可失败的验收。

依赖论证要给到产物级别，不能停在「先做类型更好」这种话上。

**第 1 层 → 第 2 层。** 第 1 层的产出是类型、模块边界与判别化的状态；第 2 层的产出是规则集。规则作用的对象是语法对象，所以第 1 层产出什么，直接决定第 2 层能写出什么样的规则。状态还是字符串或布尔组合时，规则只能匹配字面量：同一个「已取消」的语义，代码里可能有 `「cancelled」`、`「canceled」`、一个常量引用三种写法，每种都要一条规则，而漏掉的那一种就是未来的 bug。状态收敛成可命名的类型之后，一条规则可以覆盖一整类写法，误报与漏报同时下降。规则的维护成本与写法变体数成正比，而写法变体数是第 1 层的问题。

**第 1 层 → 第 3 层。** 测试表达的是行为契约，契约的宿主是接口。深模块与清晰边界给测试一个稳定的挂载点；接口每两周变一次时，性质测试的生成器与不变量断言要跟着重写。生成器是测试里最贵的资产，因为它要求写测试的人先理解输入空间。所以第 3 层的回报率由第 1 层的接口稳定性决定。

**第 2、3 层 → 第 6 层。** 第 6 层的内容不是抽象的「有个 CI」，而是门禁里那组具体的检查项：类型检查、Lint、边界检查、测试、构建、链接校验。这些检查项就是第 2、3 层的产出。没有它们，回路能提供的只是一个空集——它跑得再快、沙箱再怎么隔离，也没有信号可传递。所以第 6 层必须排在第 2、3 层之后；但它不能排在全部完成之后，因为回路是后续每一次投入的验证器。

**第 4、5 层为什么是旁路。** 形式化与运行时验证消费两样东西：第 1 层给出的状态机与不变量定义（要证明什么），第 3 层给出的不变量清单（哪些性质值得证）。它们不产出其他任何一层的输入——证明通过不会让 Lint 更好写，也不会让端到端测试更快。所以它们可以并行于主线，但不能先做：先做形式化的人，往往是在给一个半年后会被重构掉的接口写证明。运行时验证同理，它是把不变量搬到生产；没有第 3 层的不变量清单，生产断言只能靠猜，而靠猜的断言在触发时没人知道该修什么。

把上面的依赖压成一张表，这张表就是本章的核心：

| 层 | 产出物 | 消费谁的产出 | 跳过会怎样 |
|---|---|---|---|
| 1 形状 | 类型、模块边界、判别的状态 | 无（起点） | 后六层都要额外维护字面量匹配 |
| 2 静态 | 可执行规则集 | 第 1 层的类型与边界名 | 规则只能匹配字符串，误报与漏报同时上升 |
| 3 测试 | 行为契约、性质、不变量 | 第 1 层的接口稳定性 | 接口一变，生成器与断言全部重写 |
| 4 形式化 | 对全部输入的证明 | 第 1 层的状态机 + 第 3 层的不变量 | 证明的是错的接口，证完还要重写 |
| 5 运行时 | 生产断言、灰度、回放 | 第 3 层的不变量 | 断言写到哪算哪，触发后无处置路径 |
| 6 回路 | 分钟级的红/绿信号 | 第 2、3 层的可执行检查 | 门禁没有检查项，只得到一个空的红灯集 |

第 4、5 层的插入时机，用失败代价判断，不用技术兴趣判断。三条信号：状态空间小且失败代价高（支付、权限、分布式一致性）用第 4 层；只在生产环境复现（时序、并发、外部依赖）用第 5 层；两条都不满足，回到第 3 层写性质测试。

依赖方向可以收成一句：形状决定可判定性，可判定性决定规则，规则与契约决定回路的信号，回路决定后面每一次投入能不能被验证。

## 11.2 前 90 天的四步走

四步的顺序就是 11.1 主线，只是把「回路」提前到第 4 步而不是最后一步。每步只带一个目标、一个产出、一个可失败的验收。

| 步 | 时间盒 | 唯一目标 | 产出 | 验收（故意做错必须变红） |
|---|---|---|---|---|
| 1 | 0–14 天 | 把一处状态收敛成判别联合 | 用字符串或布尔表达的状态清单 + 一处改造 | 构造非法组合，编译必须失败 |
| 2 | 15–45 天 | 把重复的 review 意见变成规则 | 三条 Lint 与一条边界检查 | 三条规则各命中一次真实代码；故意的违规让 CI 变红 |
| 3 | 46–75 天 | 让测试能抓到回归 | 两个修过的 bug 的性质测试 + 一条端到端冒烟 | 注入同一个 bug，测试必须红 |
| 4 | 76–90 天 | 把信号送到 Agent 眼前 | 一条快回路 + 一份最小评测集 | 从改代码到拿到红/绿在上限内；Agent 一轮内自行修正一次 |

**第 1 步的验收要写成反向测试。** 类型改造最常见的失败是「看起来收敛了」：字段还在、校验还在，只是换了个名字。判据是能不能构造出非法组合并让编译器拒绝——用一条 `@ts-expect-error` 或等价的断言把这件事固定下来：如果类型被改回宽松版本，这条测试会红。能失败，才算改到位。

**第 2 步的输入不是头脑风暴，是 review 记录。** 取最近三次 review 里出现过两次以上的同类意见，一条一条写成规则。验收有两半：对现有代码至少一次真实命中（证明规则不是空转），以及一次故意的违规让 CI 变红（证明规则接进了门禁）。命中为零说明规则太宽或者问题本来就不重复，两种情况下正确动作都是删掉重写。

**第 3 步的验收靠变异，不靠覆盖率。** 把那个已经修过的 bug 原样注入回去，测试必须红。这条判据很粗糙，但它排除了测试里最常见的一类装饰：断言写的是「函数没抛异常」，而 bug 是「返回值错了」。

**第 4 步的验收是时间与自主性。** 时间：从改代码到拿到红/绿的总耗时要有上限，超了就说明回路还没接上，先缩减检查范围而不是扩大机器。自主性：Agent 在一轮任务里至少自行修正过一次红灯。如果它仍在用「我改好了」交付，说明信号送到了人、没送到 Agent。

四步共享一个结构：每步的验收都是「故意做错，必须变红」——可失败的验收才是验收。

## 11.3 老仓库的例外路径

老仓库不是新仓库的慢速版，它有两个额外约束：已有文本与代码互相矛盾，以及删除的安全边界。2026-12-05（UTC）有一条中文帖把第一个约束讲得很直白：

> 如果你感觉一个模型降智了，那你首先就要检查你的仓库的文档。因为除了 OpenAI ,这段时间一般很少厂商会做明显的降智。很多降智，其实是因为过时的文档堆积，严重影响了模型的发挥。 [S30]

这是中文社区的转述判断，不是实测数据〔转述 S30〕，但它描述的现象与第 1 章的诊断一致：模型在模仿仓库里的样本，过时文档也是样本。另一条转述把「为什么文档比代码危险」补全了：

> 因为每次模型生成都有可能有幻觉，代码是能通过一些自动化的测试和检查的规避。
>
> 但是这些文档和非结构化代码其实没有办法通过检查，万一有个地方有幻觉，所以就有可能错误地引导后续的 agent [S25]

两句合起来说明老仓库的真实负债不是「缺层」，而是「已有的层在互相矛盾」：文档说 A，代码做 B，规则说 C。直接在这种仓库上做第 2 层，会把矛盾固化成规则，之后每一条规则都要为过去的错误背书。

所以老仓库的路径要多一步：第 0 步，清债盘点。只分类不删除——把每条 agent-facing 文本分成三类：复述代码或类型的（删）、可机械强制的（转成检查再删文字）、不可约的判断（留，且必须短）。这一步的判据是可机械强制类的占比：如果它不到三成，说明负债不在文字而在形状，回 11.2 的第 1 步，不要做文本清理。第 1 章用的是同一条占比判据。

盘点之后，顺序是 0 → 1 → 2 → 3 → 6，并且允许两个例外：

**例外一：第 6 层可以提前接，哪怕检查集是空的。** 理由是止损优先于完整。老仓库的最大风险是回退，每一次改动都在把旧债加厚；回路是唯一能立刻起作用的机制。做法是先把已有的类型检查与测试接进去，把耗时压到团队能忍的上限以内，此后每加一条规则自动进门禁。空检查集的回路没有信息量，但它有位置——位置比内容更难补。

**例外二：第 4 层可以无限期不做。** 老仓库的状态机往往从未被定义过，而定义状态机是第 1 层的活。在第 1 层完成之前做形式化，等于给一个不存在的设计写证明。

**不允许的例外：跳过第 1 层直接写第 7 层规则。** 理由在 10.1 已经给过：规则数量会随写法变体一起增长，而这些变体正是第 1 层没收敛的部分。

两个路径的差别可以并成一张表：

| 步 | 新仓库 | 老仓库 | 差异理由 |
|---|---|---|---|
| 0 | 不需要 | 清债盘点，只分类 | 文本与代码已互相矛盾 |
| 1 | 一处状态收敛 | 同 | 依赖起点相同 |
| 2 | 三条 Lint + 边界检查 | 同，输入取自盘点结果 | 盘点已给出可机械强制清单 |
| 3 | 两个 bug 变性质测试 | 同 | 相同 |
| 6 | 排在第 3 步之后 | 可提前接，先占位置 | 止损优先于完整 |
| 4、5 | 按失败代价插入 | 第 4 层无限期不做 | 状态机尚未定义 |

删除这件事在老仓库里要额外守两条边界：只做可恢复的删除（进回收站而不是 `rm`），删前先查引用；根指令文件先出草稿与 diff 交人审，批准之前不动旧版本。这两条在中文转述贴里被作为保守处理补进了提示词〔转述 S30〕，值得照抄。

## 11.4 何时该停下不再加层

停下来不是回到无约束，而是把「加层」这个动作换成「复核」。判断该不该停，用五个可观察的信号：

1. 连续两个迭代新增的规则零命中。这是 10.4 的判据在时间轴上的样子：新规则没有产生任何新的拦截。
2. 门禁耗时超过团队能忍的上限，且没有人着手缩减。信号太慢就不再是信号，回路退化成仪式。
3. 测试红的原因集中在同一条，而那条本可以在第 1 层消灭。此时该往上游修，不是加测试。
4. 团队里没人能解释某条规则为什么存在。它的判据已经丢了，它现在是纯成本。
5. 新加一层必须先修旧层才能验收。这是依赖没被满足的信号，正确动作是回头补，不是继续加。

第 5 条最容易被误读成「再努力一点」。它实际说的是：你已经越过了自己仓库当前的可判定边界，加出来的层不会有验收。

停下来的正确动作是维护加复核：用 10.4 的到期日逐条处理旧规则，把省下来的时间放到第 1 层与第 3 层。这条建议依据的是一个不对称——第 1 层与第 3 层的收益随代码量复利，第 7 层的收益随文本量递减。

> centralized software factories are planned economies
>
> bet on individual excellence instead [S13]

这句话用在这里不是修辞。把施工顺序做成组织流程——中心化地规定所有仓库按同一张甘特图推进——就是计划经济：它假设所有仓库的负债结构相同，而实际上第 1 步该改哪个状态、第 2 步该固化哪条意见，只有站在那个仓库里的人知道。顺序可以共享，判断不能外包。

一条反向判据用来收尾：当「再加一层」的收益写不出判据时，就停。这与 10.4 里「默认动作是删」同源——两者都在防止系统单向增厚。

## 最小第一步

按 11.2 的四步走填一张表，标出你现在卡在第几步。表的内容必须是可失败的验收，不是进度百分比。

| 步 | 你的产出（填具体文件名/类型名） | 你的验收命令 | 状态 | 卡住的原因 |
|---|---|---|---|---|
| 1 |  |  | 未开始 / 进行 / 卡住 |  |
| 2 |  |  |  |  |
| 3 |  |  |  |  |
| 4 |  |  |  |  |

三条填写规则：

1. **产出必须指名到文件。** 写「类型改造」不合格，写「`order-status.ts` 里的字符串状态改成判别联合」合格。
2. **验收必须是一条命令。** 例如第 1 步填 `pnpm tsc --noEmit`（非法组合必须报错），第 3 步填 `pnpm test -- --grep <bug 名>`（注入 bug 后必须红），第 4 步填 `time ./ci.sh --quick`（拿红/绿的时间）。
3. **状态只允许三档。** 同一步超过两倍时间盒仍未拿到可失败的验收，记「卡住」；卡住时先按 11.3 检查是否漏了第 0 步，再判断是不是缺权限或时间。

填完之后只做一件事：把「进行」的那一步做完，其他三步不动。四步同时推进是这张表最常见的误用。

## 失败判据

出现下面任一现象，说明施工顺序这一步没做成：

- **三个月后仍在第 1 步原地打转。** 缺的不是方法而是权限或时间，本章无法解决；此时继续按本章推进只会消耗信任。
- **四步同时在推，每步都有一点进展，没有一步拿到可失败的验收。** 顺序退化成了清单，等于七层同时上。
- **第 2 步的规则命中数持续为零。** 你在给不存在的模式写规则，或者第 1 层没收敛；回第 1 步，不要加规则。
- **回路接上了，但 Agent 从不自行修正红灯。** 信号送到了人，没送到 Agent；回第 9 章检查回路的接线。
- **每步的验收都靠「看起来好」。** 那不是验收，是印象；把它改成一条会红的命令，或者承认这一步没做。

---

## 第 12 章　许愿式编程：把目标调到能力的上界

## 本章主张

同一个模型、同一份代码，把目标从「优化一下性能」改成「提速到一百倍」，产出会落在两个不同的解空间里。前者只会得到局部修补，后者才会逼出算法与结构的重写。但这条规律有一个硬前提：目标必须可被机械判定，否则「许愿」退化成模型自我报告的幻觉。

## 一、温和指令的代价

先看一个几乎所有后端都写过的函数：把一个列表按某个键两两比较，生成变更集。它跑得慢，因为内层用了 `splice` 并在每次迭代重建索引。你把它交给 Agent，附一句「这段代码有点慢，帮忙优化一下」。

多数时候你会拿回这样的改动：把 `splice` 换成 `push`，把 `indexOf` 换成 `Map`，加一行 `break`。代码确实快了一点，问题也确实没解决——因为真正的开销在算法复杂度上，而「优化一下」这四个字没有给它任何离开当前写法的理由。

原因不在模型的懒惰，而在目标函数的形状。「优化一下」在优化空间里对应的是一个极小的邻域：任何保持可读、保持结构、改动最少的解都算合格。模型受过大量训练，知道人说的「优化」通常意味着「别动太大」，于是它选择了最省事的那条路。你给它的是一个局部搜索任务，它当然只交局部最优。

而「提速到一百倍」是一句不可能用局部修补满足的话。当现有结构在任何常数级优化下都到不了一百倍时，模型唯一的出路是换数据结构、换算法、换并行方式——也就是离开邻域。这句话的作用不是提高模型的能力上限，而是取消了它「小修小补就交差」的许可。

## 二、四句原文

她把这套做法写成了一条只有四行的清单：

> your prompts should feel a little delusional
>
> • make this 100x faster
> • delete half the codebase without breaking anything
> • turn every bug we've ever fixed into a property test
> • find all implicit invariants, formally prove them or find counterexamples [S05]

四句话看似狂野，实际每一句都自带验收面，这是它们能成立的原因。

第一句的验收面是「快」。快是可测的，所以这句话可以被证伪：改动前后跑同一个 benchmark，数字不涨就是没做到。注意它的措辞是「make this 100x faster」而不是「make this faster」——数量级是这句话的全部信息量，去掉数量级，它就退化成了第一节里那句「优化一下」。

第二句的验收面是「不破坏任何功能」。删掉一半代码是手段，`without breaking anything` 是约束。这句话真正的作用不是让你删代码，而是逼出一次盘点：哪些分支从来没人走过、哪些接口只有一个调用方、哪些抽象是为了一个已经不存在的需求。测试在这里不是配角，它是这句话能说出口的前提条件——没有测试，「删一半」等于赌博。

第三句的验收面是「性质测试通过」。它与第 6 章直接相连：每修一个 bug，就把那个 bug 的触发条件写成一条性质测试，让它在未来以机器速度失败。这句话的价值在复利——修过的 bug 不会以另一种形式回来。

第四句的验收面是「给出证明或给出反例」。这是四句里最难兑现的一句，也是唯一把责任明确压回模型的一句：`find counterexamples` 意味着它可以回答「我找不到反例，而且我能说明为什么找不到」，而不是「我认为这是对的」。它与第 7 章的形式化方法衔接，但门槛更低——先找反例，找不到再谈证明。

四句共同的结构是：**一个夸张的目标 + 一个不允许含糊的验收条件**。缺了后半句，前半句就只是口号。这一点在传播中被大量丢失，很多转述只留下了「愿望许大一点」，把它讲成了一种心态，而它本来是一套带判据的工程方法。

## 三、什么时候不该许愿

这条方法有三条边界，越过任何一条，收益会立刻变成负的。

**没有度量时不要许愿。** 「让这个页面更流畅」没有 benchmark，「让这段代码更优雅」没有判据。此时模型只能给你一个它自己认为更好的版本，而你没有工具分辨它是不是真的更好。这时候正确的动作不是加大愿望，是先写度量：一段能复现的脚本、一个固定输入的性能基准、一条能被断言的行为契约。度量先于愿望。

**语义边界不清时不要许愿。** 「提速一百倍」存在一条作弊路径：跳过工作。缓存结果、降低精度、丢掉被认为是「边缘」的分支，都能让数字变好看而不改变任何结构。所以许愿时必须同时给出不变量——输入输出关系、精度要求、错误处理约定，并让它们在测试里成立。第 6 章的性质测试在这里是护栏，不是装饰。

**已经接近下界时不要许愿。** 一个内存拷贝函数、一个已经用上 SIMD 的解码器，再要求提速一百倍只会让模型开始制造复杂度：预计算表、特判分支、几乎不可维护的位运算。这时正确的回答是「做不到，原因是内存带宽」，而一个只会迎合的模型不会这么回答——这恰恰是你需要盯住的地方。

三条边界可以压成三个问题，投喂之前先自问：能量吗？能证伪吗？能回滚吗？三个都能答「是」，再许愿。

还有一件常被忽略的事：**剂量**。同样是一百倍，写在一个二十行的纯函数上，和写在一个横跨五个服务的链路上，效果完全不同。前者的解空间足够小，夸张目标能把它整体重置；后者的解空间大到模型只能猜，一百倍会变成它开始编造瓶颈。

校准的经验是：目标应当「不可被局部满足，但可被单次重写满足」。判断方法很土——你自己估一下，如果按现有结构做常数级优化，能不能到一半？能到，说明目标不够狠；差得很远，说明目标落在可以靠换实现达成的区间。再往上加，比如要求一千倍，多数情况下只会得到它跳过工作的方案。

另外，夸张要落在数量级上，不要落在形容词上。「极快」「尽可能快」没有信息量，「快一个数量级」有；「优雅」「干净」无法判定，「圈复杂度不超过 5、没有裸循环」可以判定。许愿式编程被误解成一种语气，实际它是一种口径：用数量级代替形容词，用可测指标代替主观评价。

## 四、中文社区的实测与它的水分

这套方法在中文社区出现过一批公开实测，值得看，但要按转述对待。

有人拿一个截图工具做性能优化，要求功能不变、性能提升一百倍；结果是局部重绘提升约 552 倍、历史预览加载提升 43 倍、静止帧比较提升 143 倍，而整体性能并未达到一百倍〔转述 S22〕。另一份实测报告的是输入 Token 省 41%、输出 Token 省 39%、耗时减少 39%〔转述 S29〕。还有一份报告 Token 消耗节约 43%、同任务速度提升 30%〔转述 S33〕。

这些数字说明方向有效：把目标抬高之后，确实出现了数量级的局部改进。但它们同时暴露了三种水分，读的时候要扣掉。

其一，指标是局部的。局部重绘快 552 倍〔转述 S22〕，不等于工具端到端快 552 倍〔转述 S22〕；一次截图的总耗时里，渲染只占一段。把局部倍数当作整体收益，是最常见的误读，也是这类帖子传播时最容易失真的地方。

其二，样本是单人的。每份报告都是一位开发者在自己的项目上跑一次，没有基线对照，没有第三方复现。它证明「这件事发生过」，不证明「这个倍数会发生在我这里」。

其三，口径不统一。Token 省了多少，取决于任务长度、上下文里有什么、以及原本浪费了多少；同一句提示词在不同仓库上的节省率可以差出一个数量级。

本书的立场是：这些数字证明许愿式编程能改变解的形态，不证明任何具体倍数可以复现。你自己的仓库只认你自己跑出来的数——那才是〔实测〕，其余一律标〔转述〕。

## 最小第一步

挑一个有 benchmark 的函数，按四步走，全程不超过一小时。

1. **先立基线**：跑现有 benchmark，记下改前的数字（耗时分布、调用次数、内存峰值）。没有 benchmark 就先写一个，否则这一步不成立。
2. **原样投喂**：把 S05 的第一句直接给它，不要加「请保持代码风格」这类软化条件；同时附上第一节能被证伪的约束——功能不变、对外接口不变。
3. **要同口径数据**：要求它输出改前/改后的同一组指标，并给出复现命令；只接受你自己能跑出来的数字。
4. **验不变量**：跑性质测试与集成测试，确认行为没变；测试红的改动一律回退，不看性能数字。

下面这句是本书在 S05 第一句基础上补了约束的改写版，可直接复制（它已不是原帖原文，故不标编号）：

```
Make this function 100x faster without changing its public interface or observable
behavior. First write a benchmark that runs on a fixed input, record the baseline,
then optimize and report before/after numbers with the exact command I can rerun.
Show me which data structure or algorithm you replaced, and why the previous one
could not reach 100x.
```

## 失败判据

出现下面任一现象，说明这次不是许愿式编程，而是别的什么东西：

- **拿不到可复现的度量。** 它给了百分比却给不出命令，或者数字只有它自己能跑出来——记为〔转述〕，不要写进项目结论。
- **优化顺带改了行为，而测试没红。** 这不是许愿成功，是测试不足；回第 6 章补性质测试，再回来。
- **产出复杂度暴涨而收益落在噪声里。** 预计算表、特判分支换来的改进如果落在测量噪声区间内，就是负收益，回退。
- **已经到硬件或算法下界仍在反复投喂。** 连续两轮没有增量就停手——此时的继续尝试只会制造 churn，而不是改进。

---

## 第 13 章　三门防幻觉开关：复述、实证、追问

## 本章主张

这三句话各只要一行，但它们不是并列的加分项，而是一条必须按序闭合的链路：先对齐，再实证，追问只在「学」的时候用。顺序颠倒时，后一句会替前一句作伪证——先实证后对齐，等于把一次昂贵的运行花在错误的问题上。所以它们的收益不来自「都加上」，而来自「按这个次序加上」。

## 一、动工前复述目标

她把自己用得最多的一句提示词写成了这样：

> this has become one of my most used prompts recently:
>
> > restate in your own words what you think my goals are and what the problem i'm trying to solve is [S02]

这句话里有两个动作，少一个就退化成客套。

第一个是 `in your own words`。它要求模型换一套措辞复述，堵住「原样复读你的句子」这条捷径——复读不构成理解，一个字都没改的复述只是回声。

第二个是它问了两个问题，而不是一个：`what my goals are` 问终点，`what the problem i'm trying to solve is` 问起点。多数偏差并不发生在终点上，而发生在起点被悄悄替换：你要的是「让这个模块不再被误用」，它复述成「给这个模块加校验」——起点从「误用」挪到了「缺校验」，方向在这一刻就定型了，后面每一步都会很勤奋地走错。

这句话比「请确认你理解了我的需求」有用的地方很朴素：后者是一道是非题，模型的默认答案永远是「是」；前者要求一段有内容的文本，而内容可以是错的。可错，才有信息量。

读复述时盯两样东西。

一样是**被偷换的目标**。你把「减少线上回滚次数」说出来，它复述成「提高测试覆盖率」。两者相关，但不是同一件事：覆盖率是手段，回滚次数是结果，一旦目标被换成手段，它交付的会是一堆测试，而不是更少的回滚。这类偷换通常不刺眼，因为替换后的目标听起来更专业。

另一样是**被扩张的范围**。你说「改这个函数」，它复述成「重构这个模块」。范围扩张比目标偷换更容易被放过，因为它的第一步往往无害。

反过来，好的复述会带来一个正向信号：它说出了一条你没想到的约束，比如「这意味着对外接口不能动」。这说明它不是在复读，而是真的重建了问题结构——约束是从目标里推出来的，不是从你的句子里抄出来的。

复述还有一个容易被忽略的性质：它会过期。它复述的是「此刻它以为的目标」，而在长会话里，目标会被后续指令一层层覆盖，模型最终复述的是最后出现的那个要求。所以复述要绑在任务开始时做一次，目标一变就再做一次；不要指望开工时的一次复述能管一整天。

## 二、be empirical 的三种用法

> it’s kind of a cheat code to sprinkle in “empirical(ly)” into your prompts
>
> • be empirical
> • prove empirically [S06]

她管这叫 cheat code，理由是这个词几乎不改变句子的语义，却改变了责任的归属：结论的责任从「模型的判断」搬到「可重跑的过程」。同一句需求，加不加这个词，交付物的形态不同——不加，你收到的是一段解释；加了，你收到的是一条命令和一段输出。

这个词能插在三个位置，每个位置约束的东西不一样。本书把它拆成三种用法。

**开工前**，它约束起点。`be empirical` 在这里的意思是先测再改：没有基线就没有改动。它禁止的第一种行为是「靠阅读代码判断瓶颈」——读代码能提出假设，但假设不是结论。

**交付时**，它约束证据的形态。`prove empirically` 要求结论附上可复现的观测：命令、输入、输出。判据很硬：换一个人在同一台机器上跑同一条命令，能不能得到同一个结论。拿不到命令的百分比，一律按转述对待。

**分歧时**，它约束裁决方式。你和它各有一套说法时，不再争论谁的推理更顺，跑一次，让结果说话。这是三个位置里最省时间的一个，因为争论的成本没有上界，而一次运行的成本有。

三种用法共用一个失败面：**伪实证**。它跑了一个测试，测试通过，于是宣布修好了——但那个测试根本不覆盖被改动的分支。所以「要实证」必须同时给出「测什么」；只给前者，等于给它一份可以自己选题的考卷。第二个失败面是**自证循环**：测试是它自己写的，断言照着它的实现写，实现错了测试照样绿。这也是第 6 章要求性质测试从需求出发、而不是从实现出发的原因。

这里要划一条界，免得和第 12 章混起来。第 12 章讲的是目标的高度——把「优化一下」换成「快一百倍」；这一节讲的是证据的归属——谁负责证明做到了。前者决定解空间有多大，后者决定你能不能分辨拿到的是解还是说法。两件事都要，但不能互相顶替：一个夸张且不可验证的目标，比一个温和的目标更危险，因为它会连「没做到」这个信号一起吞掉。

这条方法也有不值得用的场合：当验证成本明显高于改动本身时（改一个颜色值、改一句文案），实证会退化成仪式。此时正确的做法是换一种证据，比如改前改后各截一张图对照，而不是硬造一条测试。

## 三、苏格拉底式追问适用于「学」而不是「做」

据中文社区转述（[S36]，该帖为登录墙长文，未获取正文），她与模型的往返里同时存在三样东西：苏格拉底式的来回追问、复述对齐、实证验收。其中复述与实证都有原帖可查，追问这一条只有转述，所以本节只讲用法，不假装引用她没有公开的措辞。

苏格拉底式追问的形式是不给结论、只提问，让对方自己推出结论。它在**学**的场合有效，原因很直接：你提出下一个问题的能力，取决于你对上一个答案的理解有多深；追问强制把一个黑箱拆成你能逐个检查的步骤。想弄清「这段代码为什么慢」，正确的走法是让它一次只回答一层：先问开销落在哪一类操作上，再问凭什么这么判断，再问有没有反例。三轮之后你拿到的是判断方法，不是一段结论。第 18 章的零基础路径用的就是这套东西。

在**做**的场合，同一套动作会坏事，原因有三条。

其一，追问把决策权交回给你，而做任务要的是产出。每一次反问都是一次往返，往返的时间成本落在你身上，不在模型身上。

其二，追问会把模型推向「征求许可」的模式。它开始给你选项而不是方案，而选项里通常包含它自己都不推荐的几个，你得逐个否掉——否掉的过程比直接给需求更慢。

其三，追问的问答会留在上下文里，变成后续步骤的约束。前面抛出的假设会被后面的自己当成既定事实引用，这一层污染第 2 章讲过，而追问是最容易制造它的一种对话形态：一轮问答至少制造一个未经确认的前提。

判断线可以压成一句：**你能自己判断答案对不对，就用追问；你不能判断、只能靠可验证的产出，就用复述加实证。**

同一条界线也解释了中文社区那批术语讲解为什么值得看。据中文社区转述（[S24]），那组讲解对每个词的处理都是「它是什么、出自哪里，再给一句能直接对 AI 说的需求」——这是「学」的完整形态：先把现象命名，再回到「做」。命名的部分属于本章这一节，具体那 12 个词怎么用留给第 14 章。

## 四、三者的组合顺序

三门开关的成本不一样，从低到高排：复述是一句话加一次阅读；实证是一次运行加一次核对；追问是一轮往返加一次整理。正确顺序恰好就是成本顺序——先花最便宜的，再花贵的。这不是巧合：便宜的开关用来淘汰不该继续的任务，贵的开关只用在已经确认值得做的事上。

**错序一：先实证后对齐。** 你让它跑 benchmark，它跑得很快，数字也漂亮，然后你才发现它优化的不是你要优化的那条链路。代价是一次运行、一次返工，外加一次对数字的信任损失——后者比前两者都贵，因为下一次你会开始怀疑所有数字。

**错序二：把追问插在执行中间。** 任务每遇到一个岔路口就反问你一句，执行变成一场会议。追问的产出是理解，而执行需要的是决定；在需要决定的位置上放一个提问，等于把延迟直接加在关键路径上。

**错序三：只实证不对齐。** 这是三种错序里最贵的一种，因为它产出的东西能通过验收、会被合并，而它解决的是另一个问题。一份通过验收却答错题的交付物，比一次明确的失败更难处理：失败会被回退，答错题会被继承。

三者还有一个共同结构，值得单独说：它们都在把一个不可验证的状态，替换成一个可验证的动作——复述替换「它说它懂了」，实证替换「它说它做好了」，追问替换「它说它学会了」。这也是为什么它们叫开关而不是方法：开关不提升模型的能力上限，它只改变你在哪一刻花掉那几十秒。第 12 章调的是目标的高度，本章调的是花钱的次序，两者叠加才是完整的一套。

## 最小第一步

只做一件事：把 S02 那句加到项目指令文件的顶部，一次只加这一句。

以 `AGENTS.md`（或 `CLAUDE.md`）为例，在最前面加两行：

```
## 与本项目协作时，先做这件事，等我确认后再动手：
restate in your own words what you think my goals are and what the problem i'm trying to solve is
```

上面第二行是原帖那句的逐字复制，中文行是本书补的说明；如果你把它改写成自己的话，它就不再是原帖的措辞了。

然后跑一个真实任务，观察三件事：它复述的目标是不是你要的目标；它有没有说出你没想到的约束；它有没有漏掉你明确说过的约束。第三项出问题，通常说明你的需求里有一条藏在上下文里、从没写下来过——补上那一条，再试一次。

关键在「一次只加一句」。三句一起加，你无法判断是哪一句起了作用，这与第 10 章对消融实验的要求是同一条道理：一次只动一个变量，才谈得上归因。

## 失败判据

- **复述与你的真实目标一致，却仍然做错方向。** 这是本章最重要的一条判据：它说明问题不在对齐，在信息缺失。你要的那个约束只存在于你脑子里，任何复述都推不出来——此时该做的是补文档，不是换提示词。
- **复述每次都完全正确。** 两种可能：你在复述指令里附了自己的原话，它只是在复读；或者任务本身简单到不需要对齐。前者改问法，换成「用一句话说出这个任务不该做什么」，后者就别在这一轮上花时间。
- **加了实证要求，交付物形态没变。** 说明你的验收条件不可执行——没有命令、没有输入、没有判据。补一条能跑的命令，而不是再加一句「请务必验证」。
- **追问出现在执行中途。** 你在用「学」的方法做「做」的事。把追问挪到任务之前（先问清原理），或者挪到任务之后（当复盘），但不要放在岔路口上。
- **三句一起加之后说不清哪句有用。** 回到一次只加一句，重跑。

---

## 第 14 章　词汇即杠杆：12 个术语与 /reframe

## 本章主张

你只能要到你说得出的东西：需求的上界不是模型的想象力，是你的词汇量。术语的价值不在显得专业，而在它把一个「体验过但说不出」的现象压缩成一句带判据的需求。所以判断一个词有没有用，只看一件事——把它写进需求之后，产出有没有变。

## 一、你只能要到自己想象得到的东西

她把这件事写成了一份词表，标题只有一句：

> learn new words. you can only ask for what you can imagine
>
> • coyote time
> • hitstop
> • impact frame
> • perceived latency
> • optimistic UI
> • graceful degradation
> • progressive disclosure
> • information scent
> • liveness
> • deadlock freedom
> • linearizability
> • vacuously true [S09]

这 12 个词没有一个是新技术。土狼时间来自平台跳跃游戏，指的是角色已经跑出平台边缘、仍然允许起跳的那一小段宽容时间；线性一致性来自分布式系统，讲的是「一旦确认发生，整个系统都得承认它发生」。它们被放在同一张表里，是因为有一个共同点：都是你见过、但叫不出名字的现象。

命名之前和命名之后，需求的形状完全不同。

命名之前你说：「这个按钮点起来有点迟钝。」模型只能猜——加个过渡动画？把防抖时间调小？乐观地先把状态改掉？三个方向它都可能走，因为它没有别的信息可用。

命名之后你说：「这个按钮缺感知延迟处理：点击后必须立刻给出视觉反馈，即使请求还没回来。」这已经不是抱怨，而是需求：有触发时机，有可观察的结果，也有明确的不许（不许等到请求返回才动）。同一个模型，同样的代码，第二次它会直接改交互路径而不是调参数。

术语在这里起的作用是压缩。一段三十字的现象描述被压成一个词，而这个词自带判据——时间窗口、影响半径、一致性的强弱。你把词写进需求，判据就跟着进去了，不需要每次重新解释。

判断一个词合不合格，可以用三条：

1. **它能指出一个具体时刻或具体状态**，而不是一种氛围。「不跟手」不是术语，「点击到画面响应之间的空白」是。
2. **它能翻成一句带条件的需求**，条件可以是时间窗口、影响半径、允许的不一致程度。
3. **模型听到它会改变实现选择**。这一条只能实测：同一个需求加不加这个词，产出有没有差别。

第三条最重要，也最容易被跳过。术语不是护身符，一个模型不认识、或者在你的场景里不构成约束的词，写进去只会让需求变长。堆词的结果是提示词版本的第 2 章：文档在膨胀，判据没增加。

## 二、12 个词，逐个说清它约束了什么

下面按三组展开。每组先交代这组词共同约束的那一类东西，再逐条给出「它约束了什么」和一句可以直接写进需求的中文句子。

### 游戏手感：约束反馈的时间形状

这一组词管的都是「动作发生的那一瞬间」，时间尺度在几十到几百毫秒之间，而人在这段尺度上判断的不是对错，是手感。

1. **土狼时间（coyote time）**：约束的是判定的容错窗口。它把「精确到像素才算数」改成「按人真实的操作节奏留余量」——人会在最后一刻才按，规则必须接受这个事实。写进需求：「用户点击已过期的取消按钮，若距提交不超过 3 秒，仍然取消成功，不报错。」
2. **顿帧（hitstop）**：约束的是确认感的时长。关键动作发生的一瞬要有停顿，否则动作没有重量，用户不确定它有没有生效。写进需求：「支付成功时界面停顿 120 毫秒再跳转，停顿期间按钮不可再点。」
3. **冲击帧（impact frame）**：约束的是注意力的定向。用一帧反差异常的画面把重点标出来，比加一行说明文字有效。写进需求：「提交失败时用整块色带提示，不要只把文字改成红色。」

### 界面体验：约束用户感知到的因果

这一组管的是「用户以为发生了什么」。它们的共同前提是：用户看不到系统内部，只能从界面的反应推断因果，所以界面的时序本身就是需求的一部分。

4. **感知延迟（perceived latency）**：约束的是等待的可见形状。人用眼睛判断快慢，不用秒表：同样等两秒，空白转圈和分步进度是两种体验。写进需求：「超过 300 毫秒的等待必须显示分步进度，不允许只有转圈。」
5. **乐观更新（optimistic UI）**：约束的是「先显示结果、后台再确认」这条路径，以及它必须自带撤回。只写前半句会做出一个会说谎的界面。写进需求：「点赞立刻亮起；请求失败时 2 秒内静默回退，并提示一次。」
6. **优雅降级（graceful degradation）**：约束的是失败的影响半径。它要求坏一块只丢一块，而不是整页挂掉。写进需求：「推荐接口失败时隐藏推荐区，视频播放不受影响。」
7. **渐进披露（progressive disclosure）**：约束的是首屏的信息量。它把「功能多」从优点改成一种需要分层的负担。写进需求：「设置页首屏只放三项最常用开关，其余收进高级设置。」
8. **信息气味（information scent）**：约束的是命名，不是分类结构。人会点看起来最接近自己目标的那个词，而不是你心里那套分类里正确的那个。写进需求时直接给定文案：入口只有两个候选词，用「退货退款」，不用「售后解决方案」。

### 系统可靠性：约束系统对「发生了什么」的一致说法

这一组管的是「系统内部对事实的共识」。它们的判据通常不在界面上，而在并发与失败路径上，所以最容易被漏写——需求文档习惯描述顺利路径。

9. **活性（liveness）**：约束的是「不许永远等待」。什么都不做一定是安全的，但有用的系统必须往前走，永远加载不完等于没用。写进需求：「任何加载状态都要有超时与退出路径，不允许无限加载。」
10. **无死锁（deadlock freedom）**：约束的是等待关系不能成环。环一旦成立，平时看不出来，压力上来才卡住。写进需求：「两把锁的获取顺序固定为先 A 后 B，并在代码注释里写明这条规则。」
11. **线性一致性（linearizability）**：约束的是「确认即全局承认」。点赞数可以晚一点对上，余额不行——同一个词在不同数据上给出不同的强度要求。写进需求：「余额扣减必须线性一致；点赞数允许最终一致。」
12. **空真（vacuous truth）**：约束的是全称命题在空集上为真的陷阱。「所有订单都已校验」在一条订单都没有的时候也成立，但它什么也没告诉你。写进需求：「任何遍历集合的断言，必须先用一条断言确认集合非空。」

12 条里最常被漏掉的是空真与活性，原因相同：它们对应的是「什么都没发生」的状态，而需求通常只写「发生时怎么办」。一个测试都没跑却显示全部通过，就是空真的工程版本。

## 三、/reframe 与 /sharpen 的用法

词表解决的是「不知道要什么」，还有一类问题它解决不了：知道要什么，但说不出来。

> you can only prompt what you can imagine
>
> try the new /reframe skill in pstack - for when you know what you want but are struggling to communicate it. works great with /sharpen! [S04]

两个技能分工不同。

**/reframe** 处理「说不出来」。它把你的模糊描述换一套参照系重述：你说「这个页面感觉乱」，它可能重述成「信息层级没有收敛，首屏有四个同等权重的行动点」。你确认或者否掉这个重述，需求就从一种感觉变成了一个结构问题。它的价值在于换框——同一件事在工程结构、用户操作路径、数据流三种参照系下会暴露不同的缺口，而人通常只困在自己最熟的那一种里。

**/sharpen** 处理「说出来了但不够利」。它做的是去形容词、补边界、给判据：把「尽快返回」磨成「超过 300 毫秒必须有反馈」，把「要稳」磨成「单点失败不影响主流程」。

顺序是先用 /reframe 再说得出口，再用 /sharpen 说得出判据。反过来不行——对一个还没说清的需求做 sharpen，只会得到一句精确的废话。

没装 pstack 也能拿到等价效果，手动版两步：先让它用三种参照系各重述一次你的需求（工程结构、用户操作路径、数据流），你挑最接近的那一版；再让它把那一版压成一句带条件的需求。这就是 /reframe 加 /sharpen 的最小替代。

这里有一条边界：/reframe 会跑偏。它重述出来的可能是一个更漂亮但不同的需求，而你确认时容易顺着它走。所以 reframe 的产出必须经你确认才能进执行。这也是它与第 12 章许愿式编程的分界：许愿是把目标抬高，reframe 是换参照系；参照系换错了，目标再高也是在错的平面上用力。

## 四、85 个视觉词汇的定位

据中文社区转述（[S34]），有人把这批词扩到了 85 个，按视觉风格、光影与质感、动画、鼠标交互、滚动、文字、页面布局、操作与交互八类排列，每个词后面跟一句中文释义——例如把黏土拟态（Claymorphism）解释成「像黏土捏出来的圆润立体效果」，把依次出现动画（Staggered Animation）解释成「多个元素按照时间差依次出现」。

这 85 个词的用途和前面 12 个不一样，混用会出问题。

12 个词大多自带判据：时间窗口、影响半径、一致性强弱，写进需求就能变成可判定的条件。85 个词里多数只描述外观，本身不含可验证条件——「质感高级」仍然无法判定，模型也无法从这四个字推出一个具体的半径值。

所以它们的正确位置是**选项菜单**：先用它们把方向指名（要磨砂玻璃，不要新拟态），再把方向翻成可判定的需求（背景模糊半径、透明度、对比度、动效时长）。菜单负责收敛方向，判据负责收敛实现，两步都不能省。

用错的形态是拿菜单当判据：在需求里写「要有高级感、要有电影颗粒感」，然后期待一次通过。这不是词汇的问题，是漏了第二步。

据中文社区转述（[S24]），那 12 个词的中文讲解给每个词都配了一句能直接对 AI 说的话，这正好是本章的检验标准：一个词如果翻不出一句可执行的需求，它对你只是行话。

## 最小第一步

从 S09 的 12 个词里挑一个，写进下一个需求，对照改动前后的产出差异。

挑词有两个条件：你的项目里真的出现过这个现象，并且你能观察到产出变化。最省事的三个候选是感知延迟、乐观更新、空真——它们都能在半小时内验证。

需求写成三段：现象、术语、条件。

```
现在的搜索框在输入停止到结果出现之间没有任何反馈，只有一段空白。
这是感知延迟问题，不是性能问题。
要求：输入停止 300 毫秒后立即显示加载态；结果返回前保留上一次的结果并置灰；
不允许整块区域变空白。后端接口不动。
```

最后一句是关键：它把「不许做什么」也写清楚，防止模型为了消灭空白去改接口或者加缓存。一段需求里如果没有禁令，模型会用最容易达成指标的那种方式达成指标。

写完跑一次，记下两件事：产出落在哪个维度上（时序、命名、失败路径、布局），以及它是不是你要的那个维度。这就是本章唯一的判据来源。

## 失败判据

- **加了术语，产出没有任何变化。** 说明该词对当前模型不构成有效约束。先换词，不要急着加更多形容词——加词只会让需求变长，不会让它变清。
- **产出变了，但变在别的维度上。** 术语起作用了，方向指错了。回去补一句「不要动 X」，把允许改动的范围收窄。
- **模型把术语解释成了别的意思。** 你用的中文译名和它内部的英文原词对不上，或者这个词不在它的强分布里。第一次出现时把英文原词一起写上，例如「空真（vacuous truth）」。
- **需求里的术语越堆越多，判据没增加。** 这是规则通胀在提示词层面的版本。删到只剩能翻成条件的那些，其余挪进备注。
- **/reframe 的产出直接进了执行。** 参照系换错了没人发现。reframe 的结果必须经你确认，再交给 /sharpen。

---

## 第 15 章　pstack：60 个技能背后的 24 条原则（缺口章）

## 本章主张

pstack 的价值在「把验收标准前置」这个结构，不在它挂着多少个技能名。照抄技能清单只能得到一份模板，照抄结构才能得到能力。本章依据的是文章标题、可核实的技能名与中文社区转述，未获取正文，凡涉及内部实现的段落一律以推断为界。

## 一、只给目标与验收标准

这一章必须先说清一件事：本书没有读过 pstack 的完整指南。

S01 是那篇指南第二部分的发布帖，链接指向一篇登录墙长文（X Article）。抓取到的只有发布语：

> Part 2 is here! Let's learn the art of supervising someone smarter than you. [S01]
>
> （S01 为登录墙长文，未获取正文。此处只引其发布语，不对正文内容作任何复述。）

发布语本身给出两个可核实的事实：这是系列文章的第二部分；主题是「监督一个比你更聪明的人」。这个措辞值得停一下——它把使用者放在监督位上，把模型放在被执行位上，并且预先承认被执行者更强。承认这一点之后，监督者剩下的权力只有两项：说清要什么，说清怎么算做到了。

一个中文使用者的描述可以作为独立旁证：

> 我认为它是完全傻瓜式的，就是为了给Agent 一个明确目标和可判定的验收标准，让它自己验证工作。
>
> 入口就一个 /poteto-mode，其他就不用管了，内部怎么跑的流程我也没认真看过，不用记那么多 playbook。 [S23]

这段话里三个词承担了全部重量：明确目标、可判定、自己验证。前两个是第 12 章的题材——目标必须能被机械判定，否则加大的愿望只是猜测；第三个词是 pstack 真正加上去的那一层：验证的执行者从人换成了 Agent 自己。

这个替换改变了任务的成本结构。当验收由人做时，Agent 的产出必须先「看起来合理」才会被送到人面前，于是「看起来合理」成为它实际优化的目标；当验收由 Agent 自己做时，它必须把判据变成可执行的东西——一条命令、一个断言、一次前后对比。前者奖励措辞，后者只认退出码。

这也是「60 个技能、24 条原则」（据 S01 标题，未获取正文）这类数字容易误导人的地方：数字暗示价值在覆盖面上，而实际的价值在每条技能末尾那一句「怎么算做到了」。一个只有三条技能、但每条都带硬判据的集合，比六十条只描述动作的提示词更有用。

这套结构的边界同样清楚：**验收标准写不出来的任务，pstack 帮不了你。** 此时它会退化成一台「看起来很像在干活」的机器——有流程、有产出、有总结，但没有任何东西能判定它对不对。这类任务的正确归宿是第 10 章：先把任务本身想清楚，再决定要不要交给 Agent。

## 二、六个技能各自压住一种失败

先说核实程度。本章能核实的是技能名，以及它们被中文社区描述过的行为；各技能的提示词原文属于未获取正文的范围（[S01]）。因此这一节按「这个名字压住了哪种失败」来写，不按「它内部怎么实现」来写。

**入口收敛：/poteto-mode。** S23 说入口就一个，其他不用管。这一条的价值不在省事，在取消了「选技能」这个判断。技能数量一旦上去，选错技能就成了新的失败来源，而选错的代价往往比不做更大——它会把任务带进一条与目标无关的流程里，产出还很完整。一个以人名命名的总入口，含义是「整套方法代理」，不是某一个动作。

**先分工再并行：/swarm（集群并行）。**

> 这个 skill 用好的关键在于先决定如何分工，它有 3 种使用方式：
>
> - Partition 模式：把任务拆成互不重叠的独立部分，每个 worker 只覆盖自己那一块
> - Race 模式：让多个 worker 拿着同一份 brief 独立跑，最后从 n 个方案中选出最优者
> - Mix 模式：把任务里适合拆分的部分交给 Partition worker 覆盖，把值得多跑几版的部分交给 Race worker 竞速，最后合并结果 [S27]

三种模式各压住一种失败。分片（Partition）压住重复劳动：它的全部前提是「互不重叠」，一旦两个 worker 的写域交叉，合并冲突的成本会吃掉并行省下的时间。赛马（Race）压住「第一版就是上界」：同一份 brief 跑多版，前提是每版都能独立跑通，否则择优无从谈起。混合（Mix）压住风险分布不均：任务里总有一部分是全覆盖，一部分值得多跑几版，混着用比整体套一种模式省。

三种模式共享同一个约束——分工必须发生在开工之前。执行中才出现的分工等于没有分工，那只是两个 Agent 在同一个文件上互相覆盖。

**反对意见必须自带证据：/interrogate。**

> 这个 skill 会同时派出多个对抗性子 Agent，每个 Agent 都用自己的方式去攻击你这次的改动。
>
> 但每个发现都必须过一道硬门槛：能用一条命令和它的真实输出来证明问题真实存在 [S27]

这条门槛值得单独抄下来用。它把「验收标准前置」推到了审查环节：任何「这里有问题」的声称都必须附一条命令与它的真实输出，没有输出的一律丢弃。中文转述里还有两个细节同样重要——跑完之后要重新执行每条命令核实，只留下真正能破坏意图的问题；同一个根因合并，没跑通的不算。

需要指明的是，这套机制的成立依赖「问题可以用一条命令证明」。对于「这个命名不好」「这个抽象多余」一类判断，命令证明不了，它们进不了 /interrogate，只能进人审。这不是缺陷，是边界：把不可证伪的意见挡在外面，正是它有用的原因。

**三个以「不要」开头的技能。** /no-prose、/no-comments、去渣（unslop）三个名字都能核实，提示词内容未获取正文（[S01]）。从命名能推断的只有否定式约束的方向：/no-prose 压住「用散文解释代替交付」，/no-comments 压住「在代码里复述代码」，去渣压住「新写的垃圾代码（Slop）混进仓库」。

否定式约束在 Agent 场景里常常比肯定式更有效，因为模型对「不要」的默认反应是删减，对「要」的默认反应是增加。这与第 2 章的判断一致：自然语言规则的通胀几乎都来自肯定式清单——每加一条「要」，就多一片可被复述的文本；每加一条「不要」，通常只是让某类输出消失。/no-comments 尤其如此，解释性注释是「复述代码」的最小单位，也是仓库里增长最快、被读得最少的文本。

| 技能 | 压住的失败 | 可观察的验收信号 |
|---|---|---|
| /poteto-mode | 选错技能、流程记不住 | 任务进入后无需再指定技能 |
| /swarm（集群并行） | 重复劳动、第一版即上界 | 各 worker 的写域互不重叠，每版都能独立跑通 |
| /interrogate | 反对意见没有证据 | 每条发现都附命令与真实输出 |
| /no-prose | 解释代替交付 | 交付物里散文段落被差异与命令替换 |
| /no-comments | 复述代码的注释 | 新增解释性注释为零 |
| 去渣（unslop） | 垃圾代码（Slop）混入 | 新代码在既有规则下零命中 |

## 三、为什么它不要求你记流程

S23 那句「不用记那么多 playbook」是这一节的全部论据。它的机制并不神秘：流程的载体换了位置。写在文档里，要人记住、要人翻、要人在对的时刻想起来；写成技能，由 harness 在触发条件满足时注入。人这一侧只保留一个判断——done 条件。

这个分工解决的是第 2 章提过的老问题：人是流程里最不可靠的一环，不是因为他懒，而是因为记忆的检索依赖上下文。同一份文档，在紧急时想不起来，在平静时会想起来——而紧急时恰恰最需要它。把流程移出人的记忆，不是降低对人的要求，是把要求集中到一件人真正擅长的事上：判断什么算完成。

代价是黑箱。S23 自己承认没认真看过内部流程。这在日常使用里是优点，在排障时是缺点：产出不对时，你分不清是目标写歪了，还是某个技能内部某一步错了。折中办法是保留一个最小可观测量——每次运行结束后记两个数：改动涉及的文件数与行数、失败的检查项数。这两个数不解释原因，但它们能在「目标写歪」与「实现走偏」之间给出方向：目标写歪时改动面通常零散而全面，实现走偏时改动面集中在一处。

另一条边界：技能不是免费的。技能受与规则相同的约束，只是收敛阈值更高，因为技能是按需注入而不是常驻上下文。六十个技能不会让上下文爆掉，但会让「该注入哪个」的判断变难——这又回到了 /poteto-mode 存在的理由。

## 四、迁移到别的 harness

pstack 不是只能留在原产地。它的底层已经被别的 bot 复用——Samwise 就是「uses pstack under the hood」的那一个（[S12]，第 17 章展开）。一个能被别的 bot 当作底层调用的东西，必然是可被程序触发的一层，而不是只给人读的手册。这一点决定了迁移的形态：搬的是顺序与判据，不是文件。

也有人直接把它搬进了别的客户端。S35 给出的安装提示词是：

> 请读取 https://raw.githubusercontent.com/klarkxy/gemini-pstack/main/INSTALL.md 并按步骤帮我安装或更新 pstack 技能，完成后运行环境自检，如果有未配置或缺失的项请一步步教我怎么补齐。 [S35]

这条提示词本身又是一次「验收标准前置」的应用：装完不是宣布完成，而是先自检、再逐项补齐。把它抽出来，就得到一套与 harness 无关的迁移四步。

| 步骤 | 做什么 | 判据 |
|---|---|---|
| 1 读取安装说明 | 让 Agent 先读 INSTALL.md，不许凭印象装 | 它能复述装到哪个目录 |
| 2 安装或更新 | 幂等：已存在则更新，不重复写 | 重跑一次不产生新差异 |
| 3 环境自检 | 检查依赖、路径、权限 | 自检脚本退出码为零 |
| 4 缺项逐条补齐 | 一次补一项，补完再自检 | 每一项都有对应的自检通过 |

第三步是关键，也是绝大多数迁移会漏掉的一步。没有自检，装完的状态是「看起来装了」；有了自检，装完的状态是「有若干项未配置」。前者的失败会在第一次真实任务里暴露，后者在安装当时就暴露。

如果目标 harness 没有技能机制，降级路径是把四步压成两样东西：AGENTS.md 里的一段流程说明，加一个可执行的入口命令（脚本或 make 目标）。判据不变——入口命令跑完必须打印自检结果，而不是打印「完成」。

## 最小第一步

只挑一条原则实现，不要一次装六条。建议从 /no-prose 开始，因为它的判据最容易观察，且不需要改任何代码。

1. **建一个约束文件**（`skills/no-prose.md`，或 AGENTS.md 里的一节），正文只写判据，不写理由：

```
禁止用散文描述你做了什么。交付物只允许三种形态：
1. unified diff 或改动后的文件片段
2. 可复制的命令，连同它的真实输出（含退出码）
3. 未完成项清单，每项一行，写明卡在哪一步

禁止出现：总结、概述、我已完成、如上所述、希望能帮到你。
一句话说明改了什么可以，超过三行就是散文。
```

2. **限定触发条件**：任何「汇报 / 总结 / 说明」类请求，以及所有交付收尾。
3. **记录两周**，每天一行五个字段：日期、任务、删掉的散文行数、被这条约束拦下的改动数、是否返工。第三、四列是这一节的真实观测量。
4. **第七天做一次判定**：如果「被拦住的改动」一栏一直是零，说明这条约束只改了措辞、没改行为——它不是原则，只是风格偏好，删掉。

被拦住的改动指的是：因为它不能用散文糊过去，而被迫补了一条命令或一个 diff 的情况。这个数大于零，才证明约束咬住了行为。

## 失败判据

- **一周后仍在手工摘录技能清单。** 说明你要的是模板不是原则：先找一份清单照着跑，回第 10 章把「哪些判断只有工具判不了」想清楚，再回来抽象结构。
- **约束文件写了十条以上，且每条都以「要」开头。** 这是第 2 章的规则通胀在重演，删到只剩三条否定式约束再跑。
- **删掉的文字量很大，返工次数没降。** 你删的是解释，不是冗余；真正该删的是「复述代码」与「宣布完成」两类句子，其余解释可能是下游需要的上下文。
- **记录表里「被拦住的改动」连续七天为零。** 这条约束不构成约束，换一条，或者承认这个仓库的问题不在措辞。

---

## 第 16 章　从「更快地忙碌」到自主自动化

## 本章主张

自动化的失败几乎都发生在「目标没有量化」这一步，而不是工具能力不足。四要素里缺任何一格，所谓自动化都只是把一个人肉定时器换成了另一个。事件驱动优于轮询，但前提是已经存在一条会红会绿的检查。

## 一、四要素

S03 是这套方法的原始出处，但它是一篇登录墙长文（X Article），未获取正文。能核实的只有发布语：

> I think a lot of people aren't using Grok Bot to its full potential, because knowing how to automate things is actually quite a difficult skill to learn. I wrote this post to break down how I approach automating anything with Grok Bot! [S03]
>
> （S03 为登录墙长文，未获取正文。此处只引其发布语。）

发布语确认两件事：主题是「如何自动化任何事」的方法拆解；她的判断是「知道如何自动化本身就是一项很难学的技能」。后一句把难点明确放在人这一侧的方法上，而不是工具那一侧的能力上。因此本章的四要素是从这一类方法里抽出的最小完备集，属于本书的归纳，不是对 S03 正文的复述。

| 要素 | 要写成什么 | 缺了它会怎样 |
|---|---|---|
| 量化目标 | 一个第三方能在一分钟内判定的完成定义 | 自动化在「看起来做完了」处停下 |
| 承载判断的流程 | 每一步的判断依据，分机械与需语义两类 | 每次都要人到现场拍板 |
| 触发器 | 事件、时间或显式手动 | 靠人记得去点 |
| 自校验反馈 | 一条能红能绿的检查 | 交付靠口头声明 |

**量化目标。** 反例是「整理一下 issue 列表」。正例是「输出一张表，每个 open issue 一行：编号、最后一条评论的 UTC 时间、是否已指派，按最后评论时间升序，只保留超过三十天没有评论的」。差别不在详略，在于后者每个字段都能被判定——时间能比对，是否指派是二值，超过三十天是算术。目标一旦这样写，执行者是谁就不重要了，人和 Agent 交出的东西可以直接对拍。

**承载判断的流程。** 流程里最容易丢的不是步骤，是步骤之间的判断依据。判断要分两类写：可机械化的（阈值、白名单、路径匹配）写进代码；需要语义的（这条 issue 该给谁、这段改动是否属于本次范围）写成规则，并明确标出「这一条要人复核」。混在一起的后果是可预见的——机械判断被当成语义判断反复请示人，语义判断被当成机械判断悄悄做掉。

**触发器。** 三种：时间（每周一固定时刻）、事件（新 PR 打开、CI 变红、文件被改）、手动（一条命令）。选择依据不是方便，是「什么时候必须知道」：如果晚了会造成返工，就用事件；如果只是例行归拢，用时间。

**自校验反馈。** 这是四要素里唯一不能省的一格，也是最常被省掉的一格。它的最小形态是一条命令，跑完打印通过或失败，退出码非零即失败。次小形态是一份对照：本次输出与上次输出的差异，由人花三十秒看差异而不是从头看全部。最坏的形态是让 Agent 自己写一段话说明它做完了——那不是反馈，那是声明。

四格齐备之后还有一个隐藏条件：这四格必须写在**文件里**，而不是留在对话里。对话里的四要素活不过一次上下文清空，而自动化的全部意义在于它要比一次对话活得久。

## 二、语音脑暴训练法：一次只问一个边界问题

S16 是 S03 的中文译文，同为登录墙长文，未获取正文。它确认了一件事：原文里有可直接复制的提示词。原话被转述为一句比喻：

> 「把 Grok Bot 当成一位非常聪明的员工。」
>
> 我把这篇译成了中文，原文的 5 段提示词也都可以直接复制使用。 [S16]
>
> （S16 为译文长文，未获取正文。此处的引文只取其发布语。）

「当成一位非常聪明的员工」这个比喻本身就是方法：你不会给新员工一句「帮我把这事弄一下」，你会给他背景、边界、验收标准，以及一个可以问的人。反过来，凡是你在交办时会省略的东西，都是你以为员工应该已经知道的东西——而 Agent 并不在你的组织里，它不知道。

由此可以重建出一套训练法（本书整理，非原文）：先用语音把这件事讲一遍，不剪辑、不排序、不美化。语音的价值在于它会自动暴露你没想清的地方——卡顿、重复、含糊代词（那个东西、之前那个）出现的位置，就是边界没钉住的位置。写下来时人会不自觉补全逻辑，说出来时不会。

然后把逐字稿交给模型，要求它**一次只问一个问题**，按固定顺序钉住五个边界：什么时候触发、什么算完成、什么情况必须停下来问人、输出交给谁、失败时保留什么证据。五个问题问完，四要素自然就填满了。

为什么必须一次一个，而不是一次五个？一次五个会得到五个都含糊的答案。模型面对并列的五个问题，倾向于给一段覆盖面广但每项都不落地的回复，因为它要同时满足五个约束，最省力的写法是把每个都写成一个正确但空洞的句子。一次一个则相反：只有一个问题，没有地方躲。

这个顺序也有讲究：先问触发与完成定义（外部可判定的两格），再问停工条件与交付对象（人与流程的接口），最后问证据（自查的形态）。顺序颠倒会得到一个精致的实现方案加一个没人能判定的完成定义，这是自动化最常见的失败形态。

## 三、事件驱动优于轮询

S08 是她关于这件事最短的一句原帖：

> grok @bot gets more efficient! ask your bot to convert your routines to event based ones so it only wakes when it needs to! [S08]

轮询的真实成本不在算力，在两次重建：每次唤醒都要重建上下文，每次唤醒都要判断「有没有事」。前者的成本随仓库变大而上升，后者产生的是一类特殊噪声——为了确认没有变化，必须先完整读一遍现状。频率越高，读的次数越多，而其中绝大多数次读出的结论都是「没变」。

事件驱动的成本结构完全不同：唤醒次数由事件数量决定，而不是由时间决定。事件少的日子它不花钱，事件多的日子它只花在处理上，不花在确认上。

但这句话里有一个限定词是全部难点所在：`only wakes when it needs to`。「需要」的定义必须写在过滤条件里，而且必须是可判定的。否则事件驱动只是把轮询搬到了事件总线里——过滤器写成「所有 push 事件」，等于每秒轮询。

事件驱动有三种典型失败，各有一条对策：

- **漏事件。** 订阅建立之前的、或过滤器漏掉的改动永远不触发。对策是保留一条低频兜底扫描（例如每日一次全量比对），它的作用不是发现变化，而是证明没有漏。
- **重复事件。** 同一改动触发多次（force push、rebase、批量提交）。对策是幂等：处理逻辑以「目标状态」而不是「事件内容」为输入，重复执行不产生额外差异。
- **事件风暴。** 一次发布带来上百个事件，处理排队到失效。对策是合并窗口：同类事件在窗口内折叠成一条，并记录被折叠的条数。

三条对策有一个共同前提：事件要带足够的字段。一个只有「某文件变了」的事件无法幂等，因为处理者不知道变成什么；一个带 commit SHA 与文件路径的事件可以。事件契约的字段表由此而来——谁触发的、什么时候、涉及哪些路径、前后 SHA、是否 force push。

## 四、边界：哪些活不该自动化

四类活不该自动化，判断依据不是难度，是这四要素能不能填满。

**目标不可量化。** 「让文档更好读」「让这个模块更清晰」没有判定条件。这类任务交出去只能得到一份看起来有道理的改动，而你没有工具分辨它是不是更好。先写判据，再谈自动化。

**失败不可回滚且代价高。** 生产数据迁移、对外发布、权限变更。它们的失败不是返工，是事故。这类活可以自动化其中可回滚的部分（生成变更脚本、跑影子环境），但最后一步必须留人。

**需要跨系统语义判断，且没有稳定判据。** 定价、谈判、跨团队的优先级取舍。这类判断的输入里有一半不在你的仓库里，Agent 看不到，也就判不了。

**频率低到建回路不划算。** 一次性任务、低于每月一次的活。建回路的成本（写四要素、接触发器、写自校验）大约等于手动做十几遍，低于这个频率的活，手动做完就结束，还省下了维护成本。

她的公开 bot 清单可以作为这套边界的正面样板。据中文社区转述（[S32]），那几个 bot 都是单任务的：一个做代码库园丁，一个做 bot 设计师（先问目标和流程，再建一个紧凑的单任务 bot），一个做关键词监控并定期发摘要。单任务是四要素能写满的前提——一个 bot 只做一件事，目标才可能被量化成一句话；一旦它要做三件事，「完成」的定义就分叉了。

反过来说，清单里每个 bot 都对应一类明确的输出物：巡检报告、bot 定义、摘要。输出物是四要素的落点，没有输出物的自动化，最终一定会变成「它每天都在跑，但没人看结果」。

## 最小第一步

挑一件每周重复的活，写成一张四要素表，缺哪一格先补哪一格。四格不必一次写对，但第一次只能补一格。

| 要素 | 你的填写 | 现状 |
|---|---|---|
| 量化目标 | 写出完成时你能看到的那份输出的具体形态 | 空 / 有但含糊 / 可判定 |
| 承载判断的流程 | 列出步骤，每步标「机械」或「需语义」 | 空 / 只在脑子里 |
| 触发器 | 事件、时间、手动，三选一并写具体 | 空 / 靠人记得 |
| 自校验反馈 | 一条命令，跑完能红能绿 | 空 / 靠模型自述 |

1. 先只填第一行。写完读一遍，问自己：一个没参与这件事的人，能否只凭这一行判断我做完没有？答否就重写。
2. 把这张表存成文件（`automation/<活的名字>.md`），不要留在对话里。
3. 手动跑一次，按表里写的目标产出那份输出，并记下你实际花了多少时间、补了哪些表里没写的判断。补出来的判断，就是第二行缺的内容。
4. 下一次执行前，只补最缺的那一格，再跑一次。写自校验那一格时，先写一条判据命令——哪怕只是 `test -s output.md`，也比没有强。

## 失败判据

- **跑了两周仍需人工介入每次执行。** 缺的是自校验反馈信号，不是触发器。触发再准也没用：没有能红能绿的检查，人每次都得亲自看结果，自动化只是把活提前了。
- **目标栏写的是一个动词短语，而不是一份可判定的输出。** 「整理」「同步」「优化」都是。回本节第一格重写，别急着接触发器。
- **触发器写好了，但两周内一次都没触发过。** 要么条件写错，要么这件活的实际频率远低于每周——后者说明它属于第四类不该自动化的活。
- **每次执行的输出都不一样，且没有对照可看。** 说明流程里的判断全是语义判断，没有一条被机械化。回到第二行，先把一条机械判断写进代码。
- **自校验通过，但你不信它。** 这条检查没有咬住真正会坏的地方。加一条能在这件活出错时必然失败的检查，否则它只是装饰。

---

## 第 17 章　Samwise：把清理代码库本身交给 Agent

## 本章主张

清理必须自动化且可回滚，否则永远排在功能之后。Samwise 的位置是园丁不是建筑师：它不新增结构，只维持已有形状。巡检的价值取决于判据收敛到什么程度，而不是扫描有多频繁。

## 一、园丁而非建筑师

S12 是发布帖，正文齐备，全帖如下：

> it's a good day to do some gardening of your code! introducing my new @bot samwise
>
> he'll set you up with a regular routine to make your codebase more deterministic, verifiable, and token efficient for agents, and uses pstack under the hood [S12]

帖子里的三分句就是它的完整规格：给你建一个定期例行任务；让代码库对 Agent 更确定、更可验证、更省 Token；底层跑 pstack。第三个分句同时说明它是被设计成可复用的底层调用，而不是一套只给人看的手册。

「gardening of your code」这个比喻值得展开，因为它决定了这个工具的边界。建筑师的产出是新结构：新模块、新接口、新功能，它们改变代码形状。园丁的产出是维持形状：拔掉长错地方的东西、让已有的边界重新变得可见、把长得太密的枝条剪掉。园丁不决定这棵树长什么样，他保证它按已经定下的样子长。

这个分工解释了为什么清理会一直排在功能之后，而原因不是它不重要。功能的截止日期来自外部——发布日、客户、上级；清理没有外部截止日期，它的收益是「未来少出一次事故」，而这个未来永远可以被推迟。所以「必须自动化」的真正理由不是省人力，是**给清理造一个截止日期**：例行任务的触发时刻就是它的截止日期，它不依赖任何人的意志。

第二个条件是可回滚。自动清理一旦出错，回滚成本必须低于重做成本。如果每次清理都要人逐行看完整个 diff 才能合并，那么自动化只是退化成「自动生成待审清单」——省下的是打字时间，没省下判断时间，而判断才是瓶颈。回滚便宜，人才能接受「先合上，坏了再退」这种低成本流程。

第 1 章的那句判断在这里得到具体形态：仓库里的可模仿样本决定输出上限。清理并不直接教 Agent 写得更好，它只是减少可被模仿的坏样本数量——而这个数量是可以被自动化的部分。

## 二、定期巡检的输入与输出

S31 是一条中文视频解读的转述，把它的常规动作归纳成三件事：

> 1. 定时巡检 + 盯新 PR 拔草
> 帮你建好定期例行任务，专门揪仓库和新 PR 里的坏模式
>
> 2. 拔完草直接变成规则
> 不是改完一次就拉倒，而是把每棵拔掉的草固化成规则，让它长不回来 [S31]

同一帖还提到它发布几小时内就有 15 万浏览、3400 多收藏〔转述 S31〕。这两个数只说明它被很多人看到过，不构成有效性证据；判断一个巡检工具有没有用，只能看你自己的报告里有多少条是真问题。第三件事在这一帖里的表述是面向 Agent 给代码库减负，目标三个：更确定、可验证、更省 Token——与 S12 的三个词一致，互为交叉印证。

巡检要能长期跑，输入必须钉死四样东西，缺一样就无法归因：

| 输入 | 为什么必须有 | 缺失时的症状 |
|---|---|---|
| 仓库快照（默认分支的 commit SHA） | 两次报告才能对比 | 差异无法归因，报告越跑越像噪声 |
| 规则集及其版本 | 判据变了，命中数就不可比 | 规则一改，历史数据全废 |
| 上次未处理项清单 | 避免重复上报同一件事 | 报告里八成是重复条目 |
| 阈值配置 | 命中多少条算异常 | 每次都要人重新判断严不严 |

输出比输入更容易做坏。一份可用的巡检报告必须让每条发现都能被独立复核，最小字段是五个：规则编号、位置（`file:line`）、证据（命中的代码片段）、建议动作（删除 / 改写 / 加类型 / 加测试）、可复现命令。前四个字段让人判断，第五个字段让人验证——它与第 15 章 /interrogate 的硬门槛同构：一条发现如果不能被一条命令复现，它就不该进报告。

一份实际报告的样子大致如下，字段不可省：

```
巡检 2026-12-03 · base 4f2a91c · rules v3

| rule | location | evidence | action | repro |
|---|---|---|---|---|
| no-raw-sql | svc/user.go:88 | db.Query("... " + id) | 改用参数化查询 | grep -n 'db.Query(' svc/user.go |
| dead-export | pkg/fmt/x.go:12 | XFormat 无调用方 | 删除导出 | grep -rn 'XFormat' --include=*.go |

新增 2 · 遗留 5 · 已消失 3
```

报告还要有汇总段，且汇总段只放三个数：本次新增、上次遗留仍未处理、已自动消失（说明有人顺手改了或代码被删）。第三个数字最容易被忽略，但它是唯一能证明「规则在跟着仓库变化」的信号——如果它长期为零，通常说明规则集已经和代码脱节。

去重按根因合并，不按位置合并。同一个模式在四十个文件里出现，是一条发现加四十个位置，不是四十条发现。这条规则直接决定了报告能不能被人读完：按位置合并的报告，第一次跑就会长到没人看，然后整个巡检流程在第二周死掉。

## 三、与第 11 章施工顺序的关系

第 11 章给过一个顺序：形状 → 静态 → 测试 → 回路，形式化与运行时按风险插入（七层清单的原始版本见 [S14]）。巡检在这个顺序里的位置是明确的——它是第 6 层反馈回路的一部分，只能挂在已经完成的层上。

| 层 | 巡检能否代劳 | 原因 |
|---|---|---|
| 1 代码形状 | 不能 | 判别联合、深模块、边界划分要人做决定 |
| 2 静态分析 | 能，且是主力 | 巡检就是跑规则，再把新发现的模式固化成规则 |
| 3 测试 | 部分 | 能发现缺失的性质测试，不能替你写出那条性质 |
| 4 形式化方法 | 不能 | 不变量要人先想出来 |
| 5 运行时 | 不能 | 巡检看的是静态仓库，看不到生产行为 |
| 6 反馈回路 | 能 | 巡检本身是回路的一种，且是唯一不需要人按按钮的 |
| 7 判断 | 不能 | 规则与技能的取舍需要消融实验（第 10 章） |

这张表得出一个反直觉的结论：**先跑巡检、再补规则，顺序是反的。** 没有规则集的巡检只会产出一堆主观意见（这个命名不好、这个抽象多余），它们既不可复现也不可合并，第二周就会变成没人看的邮件。正确顺序是先有第二层的一批硬规则，巡检才有判据可用；巡检的作用是放大已有判据的覆盖面，不是生产判据。

这也解释了为什么它底层要跑 pstack：巡检的执行体是一套「给目标与验收标准、让它自己验证」的流程，而不是一段固定脚本。规则集是目标，报告格式是验收标准，两者都由人给，中间的扫描与归类交给 Agent。

## 四、风险：自动化清理的回滚成本

自动清理的风险不集中在「改错了」，而集中在「改错了但看不出改错了」。三类具体形态：

**改动面过载。** 一次提交改四百行，横跨几十个文件。此时就算全部正确，review 也只能是抽查；抽查通过的合并，等价于没审。判据是硬的：单次清理提交的改动行数要有上限，超过就拆。

**语义改动伪装成结构改动。** 重命名文件时顺手改了默认参数，删除死代码时顺手改了错误处理。这类改动最危险，因为提交信息写的是「重构」，测试也可能仍然全绿——第 6 章讲过，全绿只证明现有测试没覆盖到它。所以清理提交的必要条件是测试全绿，充分条件是性质测试与变异测试能证明行为未变。达不到充分条件时，只能靠人看 diff，那就必须把 diff 压到能看完的规模。

**规则之间互相打架。** A 规则要求把重复代码合并，B 规则要求模块之间不互相依赖，两条同时命中时，Agent 会选一条执行并把另一条弄得更糟。这类冲突不会自己消失，只会在报告里表现为「某文件反复被改」。对策是给规则排优先级，并在规则文件里显式写下冲突时的取舍。

回滚判据要写成可执行的条目，而不是原则：

- 一次提交只做一类改动（只改名、只删死代码、只加类型），保证一次 revert 能干净退回。
- 每条清理提交带一行回滚说明：`revert 本提交即恢复，无数据迁移`。
- 单次改动行数设上限（本书建议二百行以内，按团队 review 能力调整）。
- 同一规则连续两次被回滚，停用该规则，先查规则本身。
- 清理提交不进发布分支的同一批次，与功能改动分开合入，避免回滚时连带撤掉功能。

五条里最重要的是第一条。它看起来只是流程洁癖，实际是回滚成本的全部来源：混着改的提交，revert 会把正确改动一起撤掉，于是人不敢 revert，回滚就名存实亡。

## 最小第一步

先只读，不改代码，跑两周。

1. **建一个只读任务**，输入四样：当前默认分支 SHA、一份规则清单（先只放三条最确定的自定义 Lint）、上次报告路径、阈值（例如新增超过二十条就标记为异常）。
2. **固定输出格式**：一个 Markdown 表，列为规则编号、`file:line`、证据片段、建议动作、复现命令；表下三行汇总（新增 / 遗留 / 已消失）。
3. **两周内不加写权限**，也不让它提 PR。这两周里你只做一件事：每读一条发现，判断它是真问题还是规则的问题。判断结果记在报告旁边，一行一条。
4. **第十四天做决定**：若报告里真问题的比例过半，给写权限，但只放开建议动作里最简单的一类；否则先改规则，再重跑两周。

这个顺序的关键在于把「规则质量」和「执行质量」分开评估。同时放开写权限，两个变量一起变，出了问题无法归因。

## 失败判据

- **报告里八成是重复条目。** 巡检规则没收敛，先改规则再加自动修复。重复有两种来源：规则太宽（同一件事在几十处命中，被当成几十条），或没有记住上次的未处理项——后者是输入缺了第三样东西。
- **每条发现都指不出复现命令。** 这些发现无法被验证，报告退化成意见集合。补上第五个字段，补不出来的直接删。
- **两周后你自己也不读报告了。** 报告太长或太杂。先按根因合并、再压到一页能读完，否则这条流程已经在事实上停摆。
- **放开写权限后出现需要人逐行看的提交。** 改动面过载，回退到只读，把单次改动行数压上限再试。
- **同一规则被回滚两次。** 问题在规则，不在执行。停用该规则，先回答「这条规则想防的那个坏模式，真的会再出现吗」。

---

## 第 18 章　管 Agent 就是管人 + 本书实测

## 本章主张

同时指挥多个 Agent 时，工作的性质已经从「写代码」变成「设计产出与验收」。瓶颈不在工具，在于你能不能把一个任务拆成可被独立验收的单元。这一章最后给出一次真实试点：把前面十七章的方法套在「写这本书」本身，看它在哪里成立、在哪里失效。

## 一、格鲁夫的三条迁移

她的原话只有一句，十二个单词：

> you can learn a lot about managing agents by reading High Output Management [S07]

这句话的价值在于指出一个类比关系，而不是推荐一本书。格鲁夫那套方法里有三条可以直接搬过来，且搬过来之后不需要任何改动。

**第一条，按输出而非活动衡量。** 经理不该被评价「开了多少会」，Agent 也不该被评价「调用了多少工具、写了多少行」。可衡量的只有交付物：测试是否变绿、接口是否按契约返回、报告里的数字是否可复现。这条迁移的直接后果是验收标准必须先于任务存在——你先写下「什么叫做完」，再让它开跑。

**第二条，找到流程里的瓶颈，而不是平均优化。** 一条流水线上，只有最慢的那个环节决定吞吐。对 Agent 来说，最慢的环节几乎总是「等一个确定的信号」：等测试跑完、等人 review、等一个说不清的需求澄清。你优化提示词、换更强的模型，如果瓶颈在等待，收益接近零。

**第三条，在价值最低的早期环节设检查点。** 代码写得越多，返工越贵。所以检查点要前移：在它写下第一行实现之前，先让它复述目标（第 13 章）、先让它给出改法（第 11 章的施工顺序）；发现方向错了，此时扔掉代价最小。

## 二、并行 Agent 的微观管理陷阱

开四个终端跑四个 Agent，一周之后多数人的感受是「更累了」。原因通常不是工具，而是管理方式：他们盯住了每一步。

微观管理在这里有两个具体形态。一是**逐条审阅中间产物**：它每改一个文件你就看一遍，你的注意力变成了串行瓶颈，四个 Agent 的实际吞吐等于一个。二是**把任务拆得过细**：把「加一个带缓存的接口」拆成「先写函数、再写测试、再改路由」三次委派，每次都丢失上下文，还要你重新交代一遍边界。

反过来，正确的做法是把委派粒度调粗，同时把验收标准调硬：一次给它一个完整的、可独立验收的单元（一个接口、一条链路、一次重构），然后只在两个时刻介入——开工前的目标确认，和交付后的验收。这与第 16 章的四要素是同一件事的两个说法：委派粒度是「目标」，介入点是「反馈信号」。

一个可操作的判据：如果你在一天里对同一个 Agent 的介入超过三次，说明任务拆得不对，而不是它不听话。

「介入点」要定义得可执行，否则它只是态度。具体是两次：开工前的一次，你只回答「目标与边界对不对」；交付后的一次，你只跑那条验证命令、看它红还是绿。中间过程不必看——如果中间过程需要你看，说明第 6 层的反馈回路没建起来，该修的是回路，不是人。

## 三、本书实测：把七层清单套在「写这本书」上

这一段是本书唯一的一手数据。做法是把七层清单当成自检表，套在「写这本书」这个项目上，逐层给出判据与实际状态。需要说明的是：这不是三十天的长期观察，而是一次完整试点——从语料抓取到第十八章交付，前后约一天，其间发生的拦截与返工都被记录下来。

先看两个背景数字。为了写这本书，我们抓取了 37 条原始帖子，去重后可读正文合计 18,118 字符〔实测，见附录 C〕。而一个成熟的工程仓库里，面向 Agent 的指令文本有多少？在同一台机器上盘点 `/data/workspace`，两层目录内共有 11 个 `AGENTS.md`，合计 71,472 字节，其中最大的一个是 19,705 字节〔实测，`find /data/workspace -maxdepth 3 -name AGENTS.md | xargs wc -c`〕。

把这两个数字放在一起看，结论很直接：这个仓库写给 Agent 看的文字，是本书全部语料的近四倍。它有没有用、有没有互相冲突，取决于第 1 章那套体检——如果从没做过，那么它的默认状态是负债。

再逐层看这个写作项目本身：

| 层 | 判据 | 实际状态 |
|---|---|---|
| 1 代码形状 | 单一事实源，改口径只改一处 | 部分：语料有唯一 `manifest.json`，但术语口径同时存在于 STYLE 与附录 A，靠脚本生成维持一致，不是靠类型强制 |
| 2 静态分析 | 规则以代码形式存在，且会红灯 | 达成：6 条门禁写成脚本，可失败 |
| 3 测试 | 故意改坏时会失败 | 未达成：只有一个真实样本（第 12 章），没有性质测试 |
| 4 形式化 | 关键不变量有证明 | 不适用：写作没有状态机 |
| 5 运行时 | 生产上有断言与灰度 | 不适用：没有运行时 |
| 6 反馈回路 | 从改稿到红灯不超过 60 秒 | 达成：单次门禁全量运行 0.08 秒〔实测，三次取平均〕 |
| 7 判断 | 每条规则都说得出拦住了什么，且做过消融 | 未达成：13 个禁用词、7 条被禁别名、6 条门禁都是凭判断加的，没有做过消融实验 |

这张表里最有信息量的是第 2 层和第 6 层同时达成、而第 3 层和第 7 层没达成。原因不神秘：写脚本比写测试便宜，加规则比做消融便宜。这正是第 11 章讲的顺序问题——人总是先做那些「看起来像工程」的动作，而不是那些「真的能证伪」的动作。

第 2 层的规则在这本书里确实拦住了东西，三次，都有记录：第一次拦住的是「引用块里放了我自己改写的提示词，形式上冒充原文」，第二次是一句以 552 倍开头的结论只在句末标了编号、没按口径写〔实测〕，第三次是「这一章初稿 2,335 字，低于下限」。三次都是真缺陷，不是误报。作为对照，第 7 层至今没有任何证据支持——那 13 个禁用词是不是必要的，我无法回答。

需要说清这次试点**不能**证明什么，否则上面这些数字会被读过头。第一，样本是一天、一个项目、一个写作者，没有对照组，因此「门禁拦住了三次」只能说明它有效，不能说明它比别的做法更有效。第二，写作任务没有第 4、5 层（形式化与运行时）可谈，那两行的「不适用」是结论，不是空白。第三，第 3 层缺失这件事本身就说明：即便是已经知道顺序的人，也会先做便宜的那一层——这恰好是第 11 章要提醒的陷阱，而我自己也踩了。

要把它变成真正的实证，最少还需要两件事：给同一批章节写两版（一版过门禁、一版不过），找第三方盲评；以及把一个真实代码仓库跑满 90 天，记录每层落地前后的返工率。这两件事本书都没做，所以书里所有关于收益的论述，都停在机制层面。

关于「管 Agent 就是管人」这件事，这次试点还有一个观察：多章并行写作时，唯一有效的控制点是把每章的**验收条件**写成文件（本章主张、最小第一步、失败判据），而不是在写作过程中反复纠正语气。前者一次写清可以用到十几章，后者一次只能改一章。这与第一节格鲁夫的第三条是同一件事：检查点向前移，成本才降下来。

## 四、零基础路径不是「用 AI 写代码」

她在访谈里给非科班出身的建议是反向的：别把模型当代写代码的黑盒，把它当一对一私教。遇到编译器错误、内存模型、异步这类陌生概念时，不要直接要成品代码，而要它一步步反问、逼你亲手把概念拆开。这条建议与本书其余部分的正交之处在于：其他地方都在谈怎么让它替你干活，只有这里在谈怎么让你自己变强。

这条访谈的中文整理属于二手转述，且原访谈正文未获取，因此本节只保留方法论结论，不复述其内容〔未获取正文 S36〕。

## 最小第一步

把「我盯每一步」改成「我只定验收」，具体三步：

1. 写下这个任务的验收标准（什么叫做完、用什么命令验证、失败长什么样），不超过五行。
2. 把验收标准放进委派消息的第一段，而不是放在末尾当补充说明。
3. 交付后只做一件事：跑那条验证命令。跑不过就退回，跑过就不再复盘细节。

## 失败判据

- **验收标准写不出来。** 这不是 Agent 的问题，是任务本身没想清楚；此时加 Agent 只会放大混乱，先把任务拆到能写出验收为止。
- **一天内对同一个 Agent 介入超过三次。** 委派粒度太细，或者边界没交代清楚；改拆法，不要改模型。
- **加了一堆规则却没有任何一条能说出「它拦住了什么」。** 你在第 7 层积累了负债，回第 10 章做一次消融，删掉通不过的那条。
- **并行之后总产出没有增加。** 瓶颈在你身上（审阅），不在 Agent；此时减少并行数比增加并行数更有效。

---

## 附录 A　术语表

本表是全书唯一口径，正文与附录都以此为准；与 STYLE §三 同源，改口径先改表再改正文。

| 英文 | 本书用法 | 备注 / 常见误译 |
|---|---|---|
| Slop | 垃圾代码（Slop），首注后直接用 Slop | 不译「垃圾」「屎山」 |
| delusional prompts | 许愿式编程 | 本书固定译名，不译「妄想提示词」 |
| determinism | 确定性 | 不译「可确定性」 |
| codebase shape | 代码形状 | 不译「代码形态/结构」 |
| type system | 类型系统 | |
| illegal states unrepresentable | 让非法状态无法表达 | 不译「不可表达非法状态」 |
| refinement types | 精化类型 | |
| deep modules | 深模块 | Ousterhout 术语 |
| codemod | 代码批量改写（codemod） | 不译「代码模式」 |
| dead code | 死代码 | |
| static analysis | 静态分析 | |
| lint rule | Lint 规则 | |
| import boundary | 模块边界（import 边界） | |
| property-based testing | 性质测试 | 不译「基于属性的测试」 |
| fuzzing | 模糊测试 | |
| mutation testing | 变异测试 | |
| model-based testing | 模型化测试 | |
| differential testing | 差分测试 | |
| contract tests | 契约测试 | |
| golden / snapshot tests | 黄金测试 / 快照测试 | |
| formal methods | 形式化方法 | |
| model checking | 模型检查 | |
| proof assistant | 证明助手 | Lean、Coq 保持英文 |
| SMT solver | SMT 求解器 | Z3 保持英文 |
| design by contract | 契约式设计 | |
| runtime verification | 运行时验证 | |
| deterministic simulation testing | 确定性仿真测试 | |
| record and replay | 录制回放 | |
| observability | 可观测性 | |
| feature flag | 功能开关 | |
| canary release | 灰度发布 | |
| CI gate | CI 门禁 | |
| hermetic build | 封闭可复现构建 | |
| sandbox | 沙箱 | |
| evals | 评测集（eval） | 不译「评估」 |
| ablation | 消融实验 | |
| pre-registered prune rule | 预注册剪枝规则 | |
| agent judgment | Agent 判断 | |
| rules / skills / prompts | 规则 / 技能 / 提示词 | 三者并列时保持此顺序 |
| optimistic UI | 乐观更新 | |
| progressive disclosure | 渐进披露 | |
| information scent | 信息气味 | |
| perceived latency | 感知延迟 | |
| coyote time | 土狼时间 | 附一句解释，不意译 |
| hitstop | 顿帧 | |
| impact frame | 冲击帧 | |
| liveness | 活性 | |
| deadlock freedom | 无死锁 | |
| linearizability | 线性一致性 | |
| vacuous truth | 空真 | |
| token efficiency | Token 效率 | 不写「令牌效率」 |
| unslop | 去渣（unslop） | pstack 技能名，保留英文 |
| swarm | 集群并行（swarm） | pstack 技能名 |

---

共 50 条。

---

## 附录 B　提示词库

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

---

## 附录 C　来源清单

共 37 条，抓取于 2026-12-10。可读层级：全文 28 条、长文 6 条、视频 3 条；英文原文合计 18118 字符。

| 编号 | 作者 | UTC 日期 | 点赞 | 可读层级 | 字符 | 原帖 |
|---|---|---|---|---|---|---|
| S01 | @poteto | 2026-09-09 | 6163 | 长文（正文未获取） | 120 | [链接](https://x.com/poteto/status/2097732320606507506) |
| S02 | @poteto | 2026-09-29 | 13612 | 全文 | 154 | [链接](https://x.com/poteto/status/2104744961904394699) |
| S03 | @poteto | 2026-11-18 | 19374 | 长文（正文未获取） | 279 | [链接](https://x.com/poteto/status/2123159537016533493) |
| S04 | @poteto | 2026-11-24 | 5159 | 全文 | 211 | [链接](https://x.com/poteto/status/2125029185379008573) |
| S05 | @poteto | 2026-11-28 | 35871 | 全文 | 253 | [链接](https://x.com/poteto/status/2126754224843473374) |
| S06 | @poteto | 2026-11-29 | 9325 | 全文 | 110 | [链接](https://x.com/poteto/status/2127183911050690606) |
| S07 | @poteto | 2026-11-30 | 7649 | 全文 | 75 | [链接](https://x.com/poteto/status/2127525487660683349) |
| S08 | @poteto | 2026-12-01 | 3654 | 全文 | 123 | [链接](https://x.com/poteto/status/2127826975704088770) |
| S09 | @poteto | 2026-12-02 | 14671 | 全文 | 267 | [链接](https://x.com/poteto/status/2128224903812006072) |
| S10 | @poteto | 2026-12-03 | 2116 | 全文 | 288 | [链接](https://x.com/poteto/status/2128593148456898836) |
| S11 | @poteto | 2026-12-03 | 51 | 全文 | 1850 | [链接](https://x.com/poteto/status/2128595523787431957) |
| S12 | @poteto | 2026-12-05 | 80 | 全文 | 280 | [链接](https://x.com/poteto/status/2129302748898484386) |
| S13 | @poteto | 2026-12-06 | 3456 | 全文 | 90 | [链接](https://x.com/poteto/status/2129382835240710394) |
| S14 | @poteto | 2026-12-07 | 718 | 全文 | 2884 | [链接](https://x.com/poteto/status/2130046873268334977) |
| S15 | @leo_xiaolei | 2026-11-12 | 260 | 长文（正文未获取） | 43 | [链接](https://x.com/leo_xiaolei/status/2120808164962525310) |
| S16 | @0xlangeai | 2026-11-19 | 402 | 长文（正文未获取） | 192 | [链接](https://x.com/0xlangeai/status/2123237260812501212) |
| S17 | @double_burger_2 | 2026-11-30 | 273 | 长文（正文未获取） | 43 | [链接](https://x.com/double_burger_2/status/2127323678656618631) |
| S18 | @SUOHA_AI | — | — | 视频（无逐字稿） | 0 | [链接](https://x.com/SUOHA_AI/status/2127446295715500093) |
| S19 | @SUOHA_AI | — | — | 视频（无逐字稿） | 0 | [链接](https://x.com/SUOHA_AI/status/2127753945862787307) |
| S20 | @SUOHA_AI | — | — | 视频（无逐字稿） | 0 | [链接](https://x.com/SUOHA_AI/status/2127839123503226927) |
| S21 | @star_flow_ai | 2026-12-02 | 1098 | 全文 | 126 | [链接](https://x.com/star_flow_ai/status/2128096340034867662) |
| S22 | @star_flow_ai | 2026-12-03 | 601 | 全文 | 179 | [链接](https://x.com/star_flow_ai/status/2128304306256572430) |
| S23 | @vikingmute | 2026-12-03 | 194 | 全文 | 255 | [链接](https://x.com/vikingmute/status/2128468839608541411) |
| S24 | @dotey | 2026-12-03 | 622 | 全文 | 247 | [链接](https://x.com/dotey/status/2128597439124746602) |
| S25 | @op7418 | 2026-12-04 | 243 | 全文 | 193 | [链接](https://x.com/op7418/status/2128661464835854829) |
| S26 | @vikingmute | 2026-12-04 | 91 | 全文 | 226 | [链接](https://x.com/vikingmute/status/2128750533855043964) |
| S27 | @ChatGptAstra | 2026-12-04 | 117 | 全文 | 829 | [链接](https://x.com/ChatGptAstra/status/2128758391304823275) |
| S28 | @chasen_liao | 2026-12-04 | 537 | 全文 | 708 | [链接](https://x.com/chasen_liao/status/2128784547047465082) |
| S29 | @LawrenceW_Zen | 2026-12-04 | 1386 | 全文 | 99 | [链接](https://x.com/LawrenceW_Zen/status/2128916926936256717) |
| S30 | @Fei2411 | 2026-12-05 | 510 | 全文 | 3256 | [链接](https://x.com/Fei2411/status/2129213462786023559) |
| S31 | @xiangxiang103 | 2026-12-06 | 111 | 全文 | 623 | [链接](https://x.com/xiangxiang103/status/2129393548261044467) |
| S32 | @SUOHA_AI | 2026-12-06 | 139 | 全文 | 540 | [链接](https://x.com/SUOHA_AI/status/2129509712144072865) |
| S33 | @KinGao476942 | 2026-12-06 | 1539 | 全文 | 76 | [链接](https://x.com/KinGao476942/status/2129583426621898869) |
| S34 | @xulijian1994 | 2026-12-07 | 666 | 全文 | 2659 | [链接](https://x.com/xulijian1994/status/2129744718510924188) |
| S35 | @klarkxy | 2026-12-07 | 204 | 全文 | 224 | [链接](https://x.com/klarkxy/status/2129783980530807028) |
| S36 | @SUOHA_AI | 2026-12-07 | 17 | 长文（正文未获取） | 184 | [链接](https://x.com/SUOHA_AI/status/2129810628533440681) |
| S37 | @SUOHA_AI | 2026-12-07 | 153 | 全文 | 432 | [链接](https://x.com/SUOHA_AI/status/2130061931604267506) |

---

说明：点赞数是抓取时刻的快照，会随时间变化；本书正文引用时不再重复引用互动数，除个别标注处。

---

## 附录 D　七层自检表

一页纸。每层三条判据，逐条打勾；打不上勾的那一层就是你的瓶颈，其余层暂时不用管。判据全部可机械核对——需要「我觉得」才能回答的，说明判据写得不够硬。

## 第 1 层　代码形状

- [ ] 至少有一个用类型表达的状态机，构造非法组合会**编译失败**（不是运行时报错）
- [ ] 模块之间有显式的 import 边界规则，越界引用会被拦
- [ ] 仓库里没有「复制粘贴的很相似模块」，同名职责只有一处实现

## 第 2 层　静态分析

- [ ] 最近三次 review 的重复意见，都已经变成自定义 Lint 或类型约束
- [ ] 死代码与未使用导出有自动检测，且当前为 0
- [ ] 新同事（或 Agent）第一次提交就会撞上这些规则，而不是靠人提醒

## 第 3 层　测试

- [ ] 每修一个 bug 都留下一条性质测试，且故意改坏时它会失败
- [ ] 有端到端或集成测试覆盖主链路（不是只有单测）
- [ ] 至少有一条变异测试证明「测试能抓住 bug」（而不是覆盖率数字）

## 第 4 层　形式化

- [ ] 关键状态机写下了 3 条不变量，并有测试守着
- [ ] 明确记录过「这一层我们不需要」或「这一层我们只用在 X 模块」
- [ ] 没有人把形式化当成 KPI（没有为了证明而证明的模块）

## 第 5 层　运行时

- [ ] 关键链路有可断言的不变量，触发即告警
- [ ] 有灰度或功能开关，能只对一部分流量打开新逻辑
- [ ] 线上问题能用录制回放或日志复现，而不是靠猜

## 第 6 层　反馈回路

- [ ] 从改代码到拿到红灯，**不超过 60 秒**（实测过，不是估计）
- [ ] CI 门禁会拦住不合规的改动，且 Agent 能看到同一份输出
- [ ] 有评测集（eval），改动前后能给出可比较的分数

## 第 7 层　判断

- [ ] 现存每条规则都能说出「它拦住了什么工具拦不住的东西」
- [ ] 至少有一条规则做过消融实验，有可比较的结论
- [ ] 规则总数在下降或持平，而不是每个季度都在涨

---

## 用法

1. **新人接手**：一次填完 21 条，把没打勾的按层归类，先修最靠前的一层。
2. **季度自检**：只填上一季度没打勾的条目，看是否推进。
3. **争议裁决**：两人对「要不要加规则」吵起来时，回到第 7 层第三条——规则总数是否在涨。

判据不是永久有效的：当你的第 1 层做完，第 2 层的判据就该变严。每次打满一层，就把那一层的判据重写一遍，这是这套表能被长期使用的唯一办法。

---

## 附录 E　缺口与不可读清单

本书是编译作品，不是原帖的完整转载。下列内容**没有**拿到正文，正文中出现这些编号时，同段必定带有「未获取正文」或「无逐字稿」标记。

## 一、正文在登录墙后的长文（6 篇）

| 编号 | 作者 | 标题 | 已知信息 |
|---|---|---|---|
| S01 | @poteto | The Complete Guide to pstack Pt. 2 | 仅有标题与一句话预览 |
| S03 | @poteto | Automate Anything with Grok Bot | 仅有标题与一句话预览 |
| S15 | @leo_xiaolei | 所有代码都是垃圾代码（除了我的）— AI Engineer CODE 峰会演讲 | 仅有标题与一句话预览 |
| S16 | @0xlangeai | 【译文】用 Grok Bot 自动化任何事（附事件驱动省算力技巧） | 仅有标题与一句话预览 |
| S17 | @double_burger_2 | 扒完土豆姐一年 210 条帖和 8 篇长文，我整理出 22 条拿来就能用的 AI 提示词 | 仅有标题与一句话预览 |
| S36 | @SUOHA_AI | 提示词终极指南：土豆姐 Lauren 是怎么跟 AI 对话的（附 12 套大白话提示词写法） | 仅有标题与一句话预览 |

## 二、无逐字稿的视频（3 条）

| 编号 | 作者 | 说明 |
|---|---|---|
| S18 | @SUOHA_AI | 纯视频贴，无文字正文；只在正文中作为「存在该访谈」的事实记录 |
| S19 | @SUOHA_AI | 纯视频贴，无文字正文；只在正文中作为「存在该访谈」的事实记录 |
| S20 | @SUOHA_AI | 纯视频贴，无文字正文；只在正文中作为「存在该访谈」的事实记录 |

## 三、数据口径

- **〔转述 Sxx〕**：来自他人帖子或二手汇编的数字，本书未复核口径。
- **〔实测〕**：本书在本机跑出来的数字，附命令与关键输出。
- 两者不混用于同一句；凡未标注的数字视为错误，由 `tools/bookcheck.mjs` 的 G4 拦截。

## 四、引文口径

- 英文引文逐字复制自原帖，未改措辞；中译另起一句标注「译：」。
- 单条引文不超过 120 词；长贴只摘必要段落，省略处用 …。

---
