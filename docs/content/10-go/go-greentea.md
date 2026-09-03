---
id: go-greentea
title: Green Tea GC 与运行时演进
module: 10-Go
level: L2
hot2026: true
oneLiner: Go 的新一代 GC，从实验到默认开启只用了两版
prerequisites: [go-gc]
links:
  - id: go-gc
    reason: 三色标记与写屏障是理解新 GC 的前置
interview:
  q: Green Tea GC 和三色标记是什么关系？
  points: 仍是标记式 GC，优化小对象标记局部性；1.25 实验→1.26 默认→1.27 定型；GC 开销降 10-40%（官方数据）
sources:
  - name: Go 官方 Release Notes（1.25）
    url: https://go.dev/doc/go1.25
  - name: Go 官方 Release Notes
    url: https://go.dev/doc/go1.26
  - name: Green Tea GC - The Go Blog
    url: https://go.dev/blog/greenteagc
  - name: Go 1.27 Release Notes - go.dev
    url: https://go.dev/doc/go1.27
---

## 生活类比

图书馆盘点藏书的新旧两套办法：旧法像一位管理员拿着全局待核清单，查到一本就跨过整个馆去定位下一本，书与书隔着好几排书架，来回跑个不停；Green Tea 像改成按书架分片包干——把同一架上的书（一小块内存区域里的一批小对象）集中一次处理完再换下一架，少跑路、顺手把整片扫干净。类比成立在「工作单位从单个对象变成区域批量」。失效之处在于图书之间不会互相引用，而 GC 必须沿指针跨区域追踪，所以 Green Tea 仍要处理跨架引用，并不是闭门只扫自己那一片。

## 动画分镜

画面左侧是旧式 GC：管理员推着小推车在全馆平面图上乱线穿行，足迹稀碎（缓存不友好）；右侧 Green Tea 登场，平面图被划分成一格格书架区，管理员按区批量盖章，足迹变成整齐的横扫；随后一条版本时间轴亮起三站：GOEXPERIMENT 实验牌、默认启用绿灯、退路开关被拆除；下一格数字牌显示「GC 开销 下降 10%–40%」；最后一格一个哨兵举着写有 goroutineleak 的检测仪，扫描出一串挂在等待上的协程并标注持有链。

```steps
- title: 旧法的跨馆奔跑
  desc: 经典三色标记把单个对象放进全局队列，小对象散落各处，扫描足迹稀碎
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="240" height="110" fill="#f8fafc" stroke="#94a3b8"/><circle cx="80" cy="70" r="7" fill="#84cc16"/><circle cx="230" cy="60" r="7" fill="#84cc16"/><circle cx="120" cy="120" r="7" fill="#84cc16"/><circle cx="210" cy="130" r="7" fill="#84cc16"/><path d="M80 70 L230 60 L120 120 L210 130" fill="none" stroke="#dc2626" stroke-dasharray="4 3"/><text x="100" y="170" font-size="13">逐对象扫描 缓存不友好</text></svg>
- title: 按区域批量标记
  desc: Green Tea 以小对象所在内存区域为工作单位，整批集中扫描
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="110" height="50" fill="#ccfbf1" stroke="#14b8a6"/><rect x="170" y="40" width="110" height="50" fill="#f1f5f9" stroke="#94a3b8"/><rect x="40" y="100" width="110" height="50" fill="#f1f5f9" stroke="#94a3b8"/><rect x="170" y="100" width="110" height="50" fill="#ccfbf1" stroke="#14b8a6"/><text x="95" y="70" font-size="12" text-anchor="middle">整区扫描</text><text x="225" y="130" font-size="12" text-anchor="middle">整区扫描</text><text x="160" y="170" font-size="13" text-anchor="middle">局部性提升</text></svg>
- title: 三部曲定型
  desc: 1.25 实验引入 GOEXPERIMENT=greenteagc，1.26 默认启用，1.27 移除退路开关
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="90" x2="290" y2="90" stroke="#64748b"/><circle cx="70" cy="90" r="9" fill="#fbbf24"/><text x="70" y="124" font-size="12" text-anchor="middle">1.25 实验</text><circle cx="160" cy="90" r="9" fill="#4ade80"/><text x="160" y="124" font-size="12" text-anchor="middle">1.26 默认</text><circle cx="250" cy="90" r="9" fill="#14b8a6"/><text x="250" y="124" font-size="12" text-anchor="middle">1.27 定型</text></svg>
- title: 收益数字
  desc: 官方数据 GC 开销平均下降 10%–40%，高分配率小对象负载受益最明显
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="60" width="90" height="80" fill="#fca5a5" stroke="#dc2626"/><rect x="180" y="100" width="90" height="40" fill="#86efac" stroke="#16a34a"/><text x="105" y="150" font-size="12" text-anchor="middle">旧实现</text><text x="225" y="150" font-size="12" text-anchor="middle">Green Tea</text><text x="160" y="44" font-size="13" text-anchor="middle">GC CPU 开销 降 10%–40%</text></svg>
- title: 泄露检测工具化
  desc: 1.26 实验 goroutineleak profile，1.27 正式可用，直接报告疑似泄露与持有链
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="56" width="100" height="60" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="100" y="82" font-size="12" text-anchor="middle">goroutineleak</text><text x="100" y="102" font-size="12" text-anchor="middle">profile</text><circle cx="230" cy="70" r="9" fill="#fca5a5"/><circle cx="230" cy="96" r="9" fill="#fca5a5"/><line x1="152" y1="86" x2="214" y2="76" stroke="#0284c7"/><polygon points="214,71 226,76 214,81" fill="#0284c7"/><text x="196" y="130" font-size="12">泄露点与持有链</text></svg>
```

## 正文讲解

上一知识点的三色标记加写屏障仍是面试基本盘，但从 2025 年起它多了一问「然后呢」：Green Tea GC。这是一次算法骨架不变、数据组织重排的升级——仍是并发标记清除，写屏障与极短 STW 的框架照旧，改的是标记工作的组织方式。经典实现把单个对象放进全局灰色队列，小对象散落在堆的各个角落，扫一个挪一步，缓存局部性差；Green Tea 把工作单位从「对象」换成「小对象所在的内存区域」，凑齐一批后整区域集中处理，同一块内存一次进出，官方数据显示 GC 开销下降 10%–40%，分配海量小对象的服务受益最大。落地节奏是教科书式三部曲：Go 1.25 以 GOEXPERIMENT=greenteagc 实验引入，Go 1.26 起默认启用，Go 1.27 移除退路开关彻底定型，全程不需要用户改代码，GOGC、GOMEMLIMIT 语义不变——升级红利免费拿，这正是它进入面试的原因。同期还有一条工具线：goroutine 泄露检测从「靠 goroutine 剖面人工归并栈」走向工具化，Go 1.26 提供实验性的 goroutineleak pprof profile，Go 1.27 正式可用，能直接报告疑似泄露的 goroutine 及其持有链。「如何排查 goroutine 泄露」这道老题的标准答案，因此从口述思路升级为说出 runtime 工具，GC 面试题也相应从「三色标记+写屏障」扩展到对新实现的理解。

```quiz
- type: single
  question: 关于 Green Tea GC 的落地节奏与原理，下列说法正确的是？
  options:
    - Go 1.25 默认启用，Go 1.26 才开始实验
    - Go 1.25 以 GOEXPERIMENT=greenteagc 实验引入，Go 1.26 起默认启用，Go 1.27 移除退路开关
    - Green Tea 抛弃了标记式算法与写屏障，STW 彻底消失
    - goroutineleak 泄露检测 profile 在 Go 1.25 就已正式可用
  answer: 1
  explain: |-
    选项 0 错误：顺序颠倒，Go 1.25 是实验阶段（需 GOEXPERIMENT=greenteagc），Go 1.26 才默认启用。
    选项 1 正确：实验引入、默认启用、移除退路开关的三部曲是 Green Tea 的准确版本节奏。
    选项 2 错误：Green Tea 仍是并发标记清除，写屏障与极短 STW 框架不变，优化的是标记工作的局部性。
    选项 3 错误：goroutineleak profile 在 Go 1.26 才以实验性提供，Go 1.27 正式可用。
- type: scenario
  scenario: |-
    某订单服务以海量小对象分配为主，在 Go 1.24 上压测 GC 相关 CPU 占比约 18%。
    团队把镜像原样升级到 Go 1.26，业务代码与 GOGC 均未改动，重压后 GC CPU 占比明显下降。
    有同事坚持认为「没设置 GOEXPERIMENT=greenteagc，新 GC 不可能生效，收益来自网络抖动」；也有人担心必须重调 GOGC 才能稳住。
  question: 对该现象的正确解读是？
  options:
    - 收益确非 GC 带来，必须设置 GOEXPERIMENT=greenteagc 新实现才启用
    - Go 1.26 起 Green Tea 已默认启用，小对象标记局部性优化带来开销下降，GOGC 语义不变无需重调
    - Green Tea 改变了 GC 触发时机，GOGC 必须按新算法整体重调
    - 应回退到 Go 1.24，默认启用的新 GC 通常伴随更长的 STW
  answer: 1
  explain: |-
    选项 0 错误：GOEXPERIMENT=greenteagc 只是 1.25 的实验开关，1.26 起默认启用，无需任何设置。
    选项 1 正确：1.26 默认启用 Green Tea，标记局部性优化对高分配率小对象负载收益最大，且 GOGC 等调优参数语义不变，代码零改动即可受益。
    选项 2 错误：Green Tea 改的是标记工作的组织方式，不改变 pacer 与 GOGC 定义的堆增长触发关系。
    选项 3 错误：官方数据是 GC 开销下降 10%–40%，停顿框架不变，回退只会放弃免费收益。
- type: code
  question: 用 JS 模拟简化版 GC 触发节奏。live 为每轮 GC 后的存活堆大小，gogc 为 GOGC 百分比（触发阈值等于 live 的 (1 + gogc/100) 倍），allocs 为依次追加的每步分配量。堆从 live 起逐步累加，每步累加后若堆达到阈值则立即完成一次 GC：周期数加一，堆回落到 live，继续处理剩余分配。返回 [周期数, 最终堆大小]。
  entry: simulateGC
  starter: |-
    function simulateGC(live, gogc, allocs) {
      // 请实现
    }
  tests:
    - input: [10, 100, [4, 6, 4, 6, 4]]
      expect: [2, 14]
      name: GOGC 100 堆翻倍触发两轮
    - input: [10, 50, [5, 5, 5, 5]]
      expect: [4, 10]
      name: GOGC 50 触发更频繁
    - input: [8, 100, [1, 1, 1]]
      expect: [0, 11]
      name: 分配不足阈值整轮不触发
  solution: |-
    function simulateGC(live, gogc, allocs) {
      let heap = live;
      let cycles = 0;
      const trigger = live * (1 + gogc / 100);
      for (const a of allocs) {
        heap += a;
        if (heap >= trigger) {
          cycles += 1;
          heap = live;
        }
      }
      return [cycles, heap];
    }
  hint: 先按 live 与 gogc 算出触发阈值，循环里累加后立即与阈值比较，触发就清零回 live 并计数
```
