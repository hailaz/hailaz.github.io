---
title: "第 6 章　第 3 层：测试——从单测转向性质与端到端"
sidebar_position: 6
tags:
  - ai
  - agent
  - engineering
  - book
---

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
