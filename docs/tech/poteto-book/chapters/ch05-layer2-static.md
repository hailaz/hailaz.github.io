---
title: "第 5 章　第 2 层：静态分析——在运行前拦住"
sidebar_position: 5
tags:
  - ai
  - agent
  - engineering
  - book
---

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
