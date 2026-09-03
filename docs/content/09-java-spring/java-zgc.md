---
id: java-zgc
title: 分代 ZGC 与 GC 演进
module: 09-Java与Spring
level: L2
hot2026: true
oneLiner: 分代假设回归 ZGC，低延迟收集器从选配变成默认
prerequisites: [java-gc]
links:
  - id: java-gc
    reason: 分代假设、可达性分析与收集器全景是本篇的前置
  - id: java-jvm-tuning
    reason: 换收集器是调优的最后手段，本篇补上 2026 年的新选项
interview:
  q: 截至 2026-09，低延迟 GC 的答案有什么变化？分代 ZGC 与 G1 怎么选？
  points: CMS 已于 JDK 14 移除；分代 ZGC 走 JEP 439（JDK 21 引入）→474（JDK 23 默认）→490（JDK 24 移除非分代）；JDK 25 增 Generational Shenandoah（JEP 521）；亚毫秒停顿且与堆大小无关；大堆低延迟选 ZGC，均衡省心选 G1（仍是默认）
sources:
  - name: OpenJDK：JEP 474 ZGC 分代模式默认化（JDK 23）
    url: https://openjdk.org/jeps/474
  - name: OpenJDK：JEP 490 移除非分代模式（JDK 24）
    url: https://openjdk.org/jeps/490
  - name: OpenJDK：JDK 25 自 JDK 21 以来的 JEP 清单（含 JEP 521）
    url: https://openjdk.org/projects/jdk/25/jeps-since-jdk-21
---

## 生活类比

垃圾清运制度改革。旧制度是「每周一次全楼大扫除」，清运期间全员停手（Stop The World 的 Full GC）；新制度把垃圾分了两类——每天倒的厨余（年轻代里朝生夕死的对象）随时清运，大件旧家具（老年代长期存活的对象）单独预约处理，而且清运车在楼道里持续干活、几乎不打扰住户（并发收集，亚毫秒级停顿）。**类比成立点**：分代清运效率高、对住户打扰极小。**类比失效点**：清运车占楼道多少还是会挡路，ZGC 的停顿不为零、只是短到几乎测不出来；而且「厨余」再少也得有人倒，并发收集要吃掉一部分吞吐。

## 动画分镜

一条版本时间轴上 ZGC 的形态逐步进化，21 节点亮起「分代实验」标签，23 节点亮起「分代默认」，24 节点上非分代分支被剪掉只剩一条主干，25 节点旁并排出 Shenandoah 的新芽；随后画面切到堆的剖面，年轻代频繁小幅闪烁清理，老年代低频整理；结尾停顿时间柱状图从 G1 的长柱切换到分代 ZGC 的贴地短柱，旁边吞吐柱略微下降。

```steps
- title: 低延迟目标
  desc: ZGC 追求单次停顿亚毫秒且与堆大小无关，标记、转移等重活全部并发执行。
- title: 分代假设回归
  desc: JEP 439 在 JDK 21 引入实验性分代 ZGC，让朝生夕死的对象在便宜的年轻代回收里快速消化。
- title: 默认化
  desc: JEP 474 于 JDK 23 把分代模式设为默认，吞吐与内存开销显著改善。
- title: 收敛唯一模式
  desc: JEP 490 于 JDK 24 直接移除非分代 ZGC，分代成为唯一形态，JDK 23+ 开启无需再带 ZGenerational。
- title: 生态扩展
  desc: JDK 25 把同样思路带给 Shenandoah，Generational Shenandoah（JEP 521）进入主线。
- title: 选型答案更新
  desc: 低延迟默认答案是分代 ZGC，与 G1 的取舍变成停顿、吞吐与省心程度的权衡。
```

## 正文讲解

上一篇的 GC 基线讲到「JDK 17/21 时代 ZGC、Shenandoah 能把停顿压到亚毫秒」，这一篇补上 2026 年的低延迟新答案。ZGC 的设计目标只有一个：无论堆多大，把单次停顿压到亚毫秒级。它靠着色指针与读屏障支撑并发移动对象，把标记、转移这些重活全部放到与业务线程并发执行，停顿只发生在极短的收尾阶段。

这两年的主线是**分代假设回归 ZGC**。ZGC 最初不分代，JEP 439（JDK 21）引入实验性分代模式：把堆分成年轻代与老年代，让「朝生夕死」的对象在便宜且频繁的年轻代回收中快速消化，只在必要时才处理老年代，吞吐与内存开销大幅改善。随后一路收敛——JEP 474（JDK 23）把分代设为默认；JEP 490（JDK 24）直接**移除非分代模式**，想退回去都不行。JDK 25 又把同样的思路带给另一个低延迟收集器：Generational Shenandoah（JEP 521）进入主线。

于是「低延迟 GC 选型」这道面试题的答案基线整体更新：CMS 早在 JDK 14 移除，ParNew 与 CMS 时代的低延迟叙事已成历史；如今的对比是**分代 ZGC 与 G1**——追求亚毫秒停顿、堆大（十几 GB 以上）、能接受一定吞吐损耗，选 ZGC（显式开启 `-XX:+UseZGC`，JDK 23+ 分代默认）；追求均衡、省心、生态默认，选 G1，它至今仍是 JVM 默认收集器。回答时把「为什么分代」讲清楚，比背收集器名单更能体现理解。

```quiz
- type: single
  question: 截至 2026-09，关于 ZGC 的版本演进，下列说法正确的是？
  options:
    - 非分代模式仍是可选的兼容开关，生产环境可自由来回切换
    - 分代 ZGC 自 JDK 23 默认开启，JDK 24 起非分代模式已被移除
    - ZGC 已取代 G1 成为 JVM 默认收集器
    - Generational Shenandoah 在 JDK 25 被移除
  answer: 1
  explain: |-
    A 错误：JEP 490 在 JDK 24 已把非分代模式彻底移除，不是留着的兼容开关。
    B 正确：JEP 474（JDK 23）默认化加 JEP 490（JDK 24）移除非分代，分代 ZGC 已是唯一形态。
    C 错误：G1 仍是 JVM 默认收集器，ZGC 需要显式开启，这是常见误记。
    D 错误：恰恰相反，Generational Shenandoah（JEP 521）是 JDK 25 新进入主线的特性。
- type: scenario
  scenario: |-
    直播连麦服务堆 64G，业务要求 GC 停顿 P99 不超过 2ms。当前使用 G1，压测出现 300ms 级停顿尖刺；团队评估后能接受约 10% 的吞吐损耗。
  question: 收集器选型建议是什么？
  options:
    - 继续调 G1 参数，把 MaxGCPauseMillis 压到 1ms
    - 切换分代 ZGC，大堆下停顿亚毫秒且与堆大小无关，用可接受的吞吐损耗换停顿达标
    - 回退 CMS，它的停顿一向最短
    - 堆越大停顿必然越长，无解，只能把堆拆小
  answer: 1
  explain: |-
    A 错误：G1 的停顿目标是软目标，大堆下 Region 多、并发标记周期长，压参数治不了停顿尖刺的根。
    B 正确：这正是分代 ZGC 的设计场景，用少量吞吐换亚毫秒停顿，且停顿不随 64G 堆变大而恶化。
    C 错误：CMS 已于 JDK 14 移除（JEP 363），这是过时答案。
    D 错误：停顿与堆大小解耦正是 ZGC 的卖点，不必拆堆。
- type: code
  question: 用 JS 模拟低延迟 GC 的停顿预算校验。实现 gcBudget(rounds, budget)，rounds 是每轮 GC 记录数组，元素形如 {gen:'young'|'old', pause: 停顿毫秒数}；budget 是单轮停顿预算（毫秒）。规则：young 轮的停顿上限为 budget 的 40%（向上取整），old 轮上限为 budget 全额。返回对象 {total, worst, violated}，total 为全部停顿之和，worst 为最大停顿（空输入为 0），violated 为超出对应上限的轮数。
  entry: gcBudget
  starter: |-
    function gcBudget(rounds, budget) {
      // rounds 形如 [{gen:'young', pause:1}, {gen:'old', pause:8}]
      // young 上限为 Math.ceil(budget * 0.4)，old 上限为 budget
      // 返回 {total, worst, violated}
    }
  tests:
    - input:
        - [{"gen": "young", "pause": 1}, {"gen": "old", "pause": 8}]
        - 10
      expect: {"total": 9, "worst": 8, "violated": 0}
      name: 双轮均达标
    - input:
        - [{"gen": "young", "pause": 5}]
        - 10
      expect: {"total": 5, "worst": 5, "violated": 1}
      name: young 轮超预算
    - input:
        - [{"gen": "old", "pause": 11}]
        - 10
      expect: {"total": 11, "worst": 11, "violated": 1}
      name: old 轮超预算
    - input:
        - [{"gen": "young", "pause": 4}, {"gen": "old", "pause": 10}, {"gen": "young", "pause": 9}]
        - 10
      expect: {"total": 23, "worst": 10, "violated": 1}
      name: 混合多轮含边界值
    - input:
        - []
        - 10
      expect: {"total": 0, "worst": 0, "violated": 0}
      name: 空输入
  solution: |-
    function gcBudget(rounds, budget) {
      let total = 0;
      let worst = 0;
      let violated = 0;
      const youngLimit = Math.ceil(budget * 0.4);
      for (const r of rounds) {
        const limit = r.gen === "young" ? youngLimit : budget;
        if (r.pause > limit) {
          violated = violated + 1;
        }
        total = total + r.pause;
        if (r.pause > worst) {
          worst = r.pause;
        }
      }
      return { total: total, worst: worst, violated: violated };
    }
  hint: 先按代算出各自上限，逐轮判断与累加；worst 与 violated 相互独立，边界值「恰好等于上限」不算违规。
```
