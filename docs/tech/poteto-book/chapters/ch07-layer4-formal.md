---
title: "第 7 章　第 4 层：形式化方法——什么时候值得"
sidebar_position: 7
tags:
  - ai
  - agent
  - engineering
  - book
---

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
