---
id: go-pprof
title: pprof 性能分析
module: 10-Go
level: L3
hot2026: false
sources:
  - name: Golang常见面试题 - LearnKu
    url: https://learnku.com/articles/62720
  - name: 字节跳动 Go 微服务性能优化实践 - 火山引擎
    url: https://developer.volcengine.com/articles/7317093617242210342
oneLiner: 官方采样剖析工具，覆盖 CPU、堆、goroutine 与锁竞争
prerequisites: [go-gmp, go-memory]
links:
  - id: go-gmp
    reason: goroutine 剖面直接反映 GMP 队列堆积与协程泄漏状况
  - id: go-memory
    reason: heap 剖面按分配点定位逃逸对象与驻留内存来源
interview:
  q: pprof 有哪些常用剖面，分别用来排查什么问题？
  points: cpu 剖面按采样定位热点函数；heap 剖面查看分配与驻留内存来源；goroutine 剖面排查协程泄漏；block 与 mutex 剖面定位阻塞与锁竞争；火焰图宽度代表采样占比
---

## 生活类比

医院体检套餐：CPU 剖面像心肺功能测试（跑台上采样耗能在哪），heap 剖面像血液化验（查体内驻留了什么），goroutine 剖面像神经科检查（数一数有多少条"神经"卡在等待上），mutex 剖面像关节灵活性测试。类比成立在"分科检查、报告定位病灶"这一层。失效之处有两点：体检是一次性快照，而 CPU 剖面是持续采样后聚合的统计结果，看的是占比不是瞬时值；另外体检没有副作用，而剖析本身有采样开销，生产环境要控制采样率与开启时机。

## 动画分镜

屏幕上先出现一张跑动的火焰图，每个色块代表一个函数调用栈，越宽的色块越"烫"，镜头随鼠标从最宽块下钻，逐层展开调用链；随后切换为内存表格视图，按分配字节数排序，第一行被红圈标出；再切到一个漏水的管道（goroutine 持续堆积），管壁刻度不断上涨；最后一格是优化前后两张火焰图并排对比，宽块变窄。

```steps
- title: 挂剖析端点
  desc: 引入 net/http/pprof，把剖析接口挂在内部管理端口
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="60" width="140" height="48" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="90" font-size="13" text-anchor="middle">管理端口 pprof</text><rect x="240" y="66" width="50" height="36" rx="4" fill="#e0f2fe" stroke="#0284c7"/><text x="265" y="90" font-size="13" text-anchor="middle">运维</text></svg>
- title: 采 CPU 样本
  desc: 对运行中进程持续采样 30 秒调用栈并聚合
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="66" width="90" height="44" rx="6" fill="#fef3c7" stroke="#d97706"/><text x="95" y="94" font-size="13" text-anchor="middle">运行进程</text><rect x="190" y="66" width="90" height="44" rx="6" fill="#d9f99d" stroke="#65a30d"/><text x="235" y="94" font-size="13" text-anchor="middle">样本聚合</text><line x1="142" y1="88" x2="188" y2="88" stroke="#65a30d"/><polygon points="188,83 200,88 188,93" fill="#65a30d"/><text x="120" y="146" font-size="13">每 10ms 抽查调用栈</text></svg>
- title: 看火焰图
  desc: 色块宽度即耗时占比，从最宽处向下钻热点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="46" width="200" height="26" fill="#fca5a5" stroke="#dc2626"/><rect x="60" y="78" width="120" height="26" fill="#fdba74" stroke="#ea580c"/><rect x="184" y="78" width="76" height="26" fill="#fdba74" stroke="#ea580c"/><rect x="60" y="110" width="70" height="26" fill="#fde68a" stroke="#ca8a04"/><text x="132" y="160" font-size="13">宽块优先下钻</text></svg>
- title: 抓堆快照
  desc: heap 剖面按分配点排序，定位驻留内存来源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="50" width="200" height="26" fill="#fef9c3" stroke="#ca8a04"/><text x="70" y="68" font-size="13">alloc 512MB cache.New</text><rect x="60" y="82" width="90" height="26" fill="#e0f2fe" stroke="#0284c7"/><text x="70" y="100" font-size="13">alloc 96MB</text><text x="60" y="146" font-size="13">按字节数倒序排查</text></svg>
- title: 数 goroutine
  desc: goroutine 剖面发现协程数量异常堆积的泄漏点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="50" width="40" height="100" fill="#e0f2fe" stroke="#0284c7"/><circle cx="90" cy="134" r="6" fill="#14b8a6"/><circle cx="90" cy="112" r="6" fill="#14b8a6"/><circle cx="90" cy="90" r="6" fill="#14b8a6"/><circle cx="90" cy="68" r="6" fill="#14b8a6"/><text x="150" y="76" font-size="13">堆到 5 万个</text><text x="150" y="104" font-size="13">泄漏在等待</text><text x="150" y="132" font-size="13">定位阻塞点</text></svg>
- title: 对照验证
  desc: 优化后重新采样对比，确认指标收益再收工
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="46" y="60" width="110" height="40" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="101" y="86" font-size="13" text-anchor="middle">优化前 38 percent</text><rect x="180" y="60" width="100" height="40" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="230" y="86" font-size="13" text-anchor="middle">优化后 9 percent</text><text x="160" y="140" font-size="13" text-anchor="middle">用数据闭环</text></svg>
```

## 正文讲解

凌晨三点你被告警叫醒：某 Go 服务内存持续上涨。凭感觉加机器只能续命，正确的姿势是让服务自己交代问题——pprof 就是官方发放的"体检仪"。接入几乎零成本：`import _ "net/http/pprof"` 后，默认 mux 上就挂好了 `/debug/pprof` 系列端点，生产环境建议单独挂管理端口。各剖面分工明确。CPU 剖面靠采样：每 10 毫秒抓一次各线程调用栈，30 秒后聚合出热点，火焰图上越宽的块占用越多，从最宽处往下钻就是优化靶点。heap 剖面记录分配点，配合 `-inuse_objects`、`-alloc_objects` 等视图区分"当前驻留"与"累计分配"，定位内存增长来源（逃逸与分配原理见上一知识点）。goroutine 剖面是查泄漏神器：数量从几百涨到几万时，转储文本会按相同调用栈归并计数，一眼看出所有协程卡在哪个 channel 或锁上——多数是"只发送没人接收"或"忘了退出分支"。block 与 mutex 剖面则量化等待与锁竞争。一个高频结论值得记住：当 CPU 火焰图里 `runtime.mallocgc` 占比异常高，说明热点根本不在业务逻辑而在对象分配，方向是减少逃逸与复用对象，而不是加机器。优化闭环永远是三步——采样定位、修改、重新采样对比数据（调度层面现象可回看 GMP 知识点）。

```quiz
- type: single
  question: 线上怀疑存在 goroutine 泄漏，应优先查看哪个 pprof 剖面？
  options:
    - cpu 剖面
    - heap 剖面
    - goroutine 剖面
    - threadcreate 剖面
  answer: 2
  explain: |-
    选项 0 错误：cpu 剖面反映计算热点，泄漏的协程往往在睡眠等待，几乎不耗 CPU。
    选项 1 错误：heap 剖面看对象与内存，能间接看到内存涨，但说不清是谁卡住了。
    选项 2 正确：goroutine 剖面列出全部协程的调用栈并按栈归并计数，能直接看到堆积发生在哪个 channel 或锁的等待上。
    选项 3 错误：threadcreate 剖面记录线程创建来源，定位的是 OS 线程问题，不是协程堆积的首选。
- type: scenario
  scenario: |-
    某 Go 服务 CPU 使用率高达 70 percent，火焰图最宽的块既不是业务函数也不是序列化库，而是 runtime.mallocgc 及其下的内存分配路径。
    团队讨论下一步动作。
  question: 对这一现象的正确解读与处理方向是？
  options:
    - Go 运行时出了 bug，应升级版本后重启观察
    - 业务对象分配过于频繁，GC 与分配成为热点，应排查逃逸与大对象并复用内存
    - 说明机器 CPU 核数不足，应直接扩容再加副本
    - 应调小 GOGC 让 GC 更频繁跑，摊薄单次成本
  answer: 1
  explain: |-
    选项 0 错误：mallocgc 占比高是典型的应用层分配压力信号，不是运行时缺陷。
    选项 1 正确：分配热点说明每秒在堆上造了海量对象，用逃逸分析命令找出逃逸点，缩小对象、留栈或用 sync.Pool 复用，分配降下来 CPU 自然回落。
    选项 2 错误：扩容只是把同样的浪费翻倍花钱，根因不除，流量涨上去问题复现。
    选项 3 错误：调小 GOGC 会让 GC 跑得更勤，CPU 占用进一步升高，方向完全相反。
- type: design
  question: 某 Go 服务运行一周后 RSS 从 200MB 涨到 4GB 且不回落，疑似内存泄漏。请设计一套基于 pprof 的完整定位方案，说明采集什么、怎么对比、如何确认根因与验证修复。
  background: 服务部署在 Kubernetes 中，只能通过内部管理端口访问，线上不允许长时间高开销剖析。
  rubric:
    - 先看趋势与现象定性，确认是驻留内存增长而非瞬时高峰，记录 goroutine 数量曲线
    - 服务预埋 net/http/pprof 管理端点，保持低开销常开， heap 剖面默认采样率足够
    - 抓取 heap 剖面，分别查看 inuse_space 与 alloc_space 两个视图区分驻留与累计
    - 间隔数分钟到数小时抓两次快照，用 pprof 的 diff 基线对比找出增长最快的分配点
    - 同时抓 goroutine 剖面，若协程数量同步上涨则按调用栈归并定位泄漏等待点
    - 检查全局缓存、map、闭包引用、time.After 误用等常见驻留根因，结合代码确认持有链
    - 修复后在预发布环境复现压测，对比修复前后 heap 快照验证驻留曲线走平
    - 讨论兜底手段，例如设置 GOMEMLIMIT 软上限与周期性重启策略争取修复时间
  reference: |-
    参考思路：
    1. 第一步不是抓剖面，而是看监控曲线判断增长形态，线性增长多为泄漏，锯齿平稳多为缓存膨胀。
    2. curl 内部端口抓取两次 heap 剖面快照，用 go tool pprof -base 对比，锁定 diff 最高的分配调用栈。
    3. 若增长点是业务缓存，则确认是否缺少容量上限与过期淘汰。
    4. goroutine 剖面数量级异常时，转储文本尾部会归并显示 N 万个协程卡在同一行，如阻塞在某 channel 接收，顺着栈找到只写不关的生产者。
    5. 结合代码审查确认持有链，删除无用引用或补全退出分支。
    6. 修复后压测对比快照，驻留走平即闭环，再评估 GOMEMLIMIT 与发布顺序。
```
