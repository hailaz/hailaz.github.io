---
title: "第 4 章　第 1 层：代码形状——让错误写不出来"
sidebar_position: 4
tags:
  - ai
  - agent
  - engineering
  - book
---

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
# sgconfig.yml 里的规则片段：禁止从 internal/ 直接 import 到 routes/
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
