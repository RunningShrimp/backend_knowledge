---
id: os-concurrency-model
title: 并发模型选型：线程池、协程与事件循环
module: 02-操作系统
level: L3
hot2026: false
sources:
  - name: 牛客网：进程线程协程对比
    url: https://www.nowcoder.com/discuss/353148753949433856
  - name: 掘金：硬核揭秘线程与进程的底层原理
    url: https://juejin.cn/post/7459381630885707810
  - name: 美团技术团队：Java NIO 浅析
    url: https://tech.meituan.com/2016/11/04/nio.html
oneLiner: 用多线程、协程或事件循环组织并发并权衡开销与场景
prerequisites: [os-io-arch, os-lock]
links:
  - id: os-io-arch
    reason: 事件循环并发模型正是 Reactor 架构的落地形态
  - id: os-context-switch
    reason: 三种模型的核心差异之一是上下文切换成本
  - id: os-lock
    reason: 共享内存并发才需要锁，事件循环天然串行避开它
interview:
  q: 线程池、协程、事件循环各自的适用场景是什么？如何选型？
  points: 线程池利用多核但切换与栈内存贵；事件循环单线程无锁但怕阻塞；协程用户态切换极轻可撑百万并发；CPU 密集选多线程多进程，IO 密集选协程或事件循环
---

## 生活类比

**餐厅的三种用人模式**。线程池是雇五个固定厨师，每人一灶，菜来了领走从头做到尾——并行能力强，但每位厨师都是正式工，工资（栈内存）和交接手续（上下文切换）都不便宜。事件循环是只雇一个收银员，站在柜台前按铃取餐递餐，谁也不抢谁的活——绝不内耗，但他一旦亲自去后厨炖汤（阻塞调用），全场点单无人理睬。协程是雇一批兼职钟点工，随叫随到、交接只要递一下工牌（用户态切换，极轻），可以同时「照看」成百上千口锅，只是每口锅的火候切换要他们自己配合好。

类比成立之处：用人成本与任务类型的匹配是三种模式的选型核心；收银员的铁律是绝不离开柜台，对应事件循环里禁用阻塞调用。

类比失效之处：钟点工之间若要共改一本账仍要排队登记（协程间共享数据同样要同步原语），并非完全无成本；线程的切换由内核完成，协程切换由运行时在用户态完成，两者的实现层级完全不同。

## 动画分镜

分镜设计：先画一请求一线程的原始模式，连接数涨到千级时线程方块铺满屏幕告警；接着线程池登场，固定几个工人线程从队列领任务；然后切换到事件循环单线程，铃铛事件逐个处理、宣称无锁；再演示一次阻塞调用把整个循环冻住的灾难画面；最后协程方阵出场，百万个小方块由少量线程快速轮转，三种模型并排给出适用场景标签。

```steps
- title: 一连接一线程
  desc: 逻辑直观，但千级连接的线程栈与切换开销开始失控
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="30" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="72" y="30" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="114" y="30" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="156" y="30" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="198" y="30" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="240" y="30" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="30" y="64" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="72" y="64" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="114" y="64" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="156" y="64" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="198" y="64" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <rect x="240" y="64" width="34" height="26" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <text x="66" y="120" font-size="12" fill="#334155">每个连接一个线程</text>
      <text x="52" y="145" font-size="12" fill="#ef4444">千级连接后内存与切换双爆</text>
    </svg>
- title: 线程池复用
  desc: 固定工人从任务队列领活，创建销毁开销被摊薄
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="30" width="270" height="34" rx="6" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="86" y="52" font-size="12" fill="#334155">任务队列 待处理任务排队</text>
      <rect x="45" y="95" width="60" height="40" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="56" y="120" font-size="12" fill="#065f46">工人1</text>
      <rect x="130" y="95" width="60" height="40" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="141" y="120" font-size="12" fill="#065f46">工人2</text>
      <rect x="215" y="95" width="60" height="40" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="226" y="120" font-size="12" fill="#065f46">工人3</text>
      <line x1="160" y1="66" x2="80" y2="93" stroke="#64748b" stroke-width="2" marker-end="url(#cmA)"/>
      <line x1="160" y1="66" x2="160" y2="93" stroke="#64748b" stroke-width="2" marker-end="url(#cmA)"/>
      <line x1="160" y1="66" x2="240" y2="93" stroke="#64748b" stroke-width="2" marker-end="url(#cmA)"/>
      <text x="92" y="162" font-size="12" fill="#334155">吃满多核，共享状态要加锁</text>
      <defs>
        <marker id="cmA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 事件循环单线程
  desc: 一个循环处理全部事件，天然串行无锁，切换开销为零
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <circle cx="160" cy="85" r="48" fill="#dcfce7" stroke="#10b981" stroke-width="3"/>
      <text x="126" y="80" font-size="12" fill="#065f46">事件循环</text>
      <text x="132" y="98" font-size="12" fill="#065f46">单线程</text>
      <circle cx="52" cy="40" r="9" fill="#bfdbfe" stroke="#3b82f6" stroke-width="2"/>
      <circle cx="268" cy="40" r="9" fill="#bfdbfe" stroke="#3b82f6" stroke-width="2"/>
      <circle cx="52" cy="135" r="9" fill="#bfdbfe" stroke="#3b82f6" stroke-width="2"/>
      <circle cx="268" cy="135" r="9" fill="#bfdbfe" stroke="#3b82f6" stroke-width="2"/>
      <text x="94" y="168" font-size="12" fill="#334155">万级连接一线掌控，绝不允许阻塞</text>
    </svg>
- title: 阻塞是毒药
  desc: 循环里一次慢查询或长计算，所有连接的响应全部冻结
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="95" y="40" width="130" height="55" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="110" y="63" font-size="12" fill="#991b1b">循环内慢操作</text>
      <text x="104" y="83" font-size="12" fill="#991b1b">同步调用 3 秒</text>
      <rect x="30" y="120" width="70" height="30" rx="6" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="38" y="140" font-size="12" fill="#854d0e">连接1 等</text>
      <rect x="125" y="120" width="70" height="30" rx="6" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="133" y="140" font-size="12" fill="#854d0e">连接2 等</text>
      <rect x="220" y="120" width="70" height="30" rx="6" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="228" y="140" font-size="12" fill="#854d0e">连接3 等</text>
    </svg>
- title: 协程海量并发
  desc: 用户态切换纳秒级，少量线程即可轮转百万个协程
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="58" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="86" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="114" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="142" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="170" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="198" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="226" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="254" y="30" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="30" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="58" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="86" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="114" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="142" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="170" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="198" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="226" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="254" y="54" width="22" height="18" rx="3" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="95" y="105" width="130" height="40" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="112" y="130" font-size="12" fill="#065f46">少量线程轮转调度</text>
      <text x="74" y="170" font-size="12" fill="#334155">栈可小到 KB 级，切换在用户态完成</text>
    </svg>
- title: 按负载定模型
  desc: CPU 密集选多线程多进程吃满核，IO 密集选协程或事件循环
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="35" width="130" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="38" y="56" font-size="12" fill="#92400e">CPU 密集</text>
      <text x="34" y="76" font-size="12" fill="#92400e">多线程 多进程</text>
      <rect x="170" y="35" width="130" height="50" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="186" y="56" font-size="12" fill="#065f46">IO 密集 高并发</text>
      <text x="180" y="76" font-size="12" fill="#065f46">协程 事件循环</text>
      <text x="66" y="120" font-size="12" fill="#334155">看瓶颈在计算还是在等待</text>
      <text x="60" y="145" font-size="12" fill="#64748b">混合负载可组合使用两者</text>
    </svg>
```

## 正文讲解

写一个能扛并发的后端服务，本质上是在回答一个问题：当成千上万个请求同时到达，而 CPU 只有一颗到几十颗时，用什么单元去「装」这些并发？主流答案有三个，各有鲜明的性格。

第一个是线程池。每个任务在内核线程里执行，能直接吃满多核，CPU 密集型计算的吞吐随核数线性涨。代价来自内核本身：每个线程默认栈就是 MB 级，上千线程内存先扛不住；线程间切换要陷入内核、保存恢复现场，切换成本微秒级；共享状态要靠锁保护，锁用不好就是上一章的死锁。所以线程池的线程数要按 CPU 核数与任务类型谨慎设定，绝不是越多越好。

第二个是事件循环。单线程跑一个 epoll 循环，所有连接的事件排队处理。它把线程的两大开销（切换、锁）直接清零：没有切换因为没有第二个线程，不需要锁因为天然串行。Redis 用它实现了单机十万 QPS。但它的命门同样醒目——循环里任何阻塞调用（慢查询、大计算、同步网络请求）都会冻结全部连接，之前 Reactor 一章讲过，handler 必须快进快出，重活必须外包给线程池。

第三个是协程。它在用户态实现「可暂停的执行流」：切换不进内核，只保存少量寄存器，纳秒到百纳秒级；栈按需生长，KB 级起步，百万协程也可行。写代码是同步风格的顺序逻辑，运行时却获得异步的并发能力，这是 Go goroutine、Kotlin 协程、Python asyncio 各自生态的成功密码。代价是心智负担：协程之间共享数据仍要同步原语，而一次不小心阻塞了底层线程（如 Go 里调用 cgo 阻塞、Python 里绕过 asyncio 用阻塞库），调度器整体受损。

选型主线一句话：看瓶颈在算还是在等。CPU 密集，线程池、多进程直接吃满核；IO 密集高并发，协程或事件循环，等的时候把 CPU 让出来。Go 用「轻量协程 + 多线程调度器」一招通吃两类负载，是混合路线的代表；Java 传统线程池加 NIO，Python asyncio 主打 IO 场景，都是同一思想的方言版本。

```quiz
- type: design
  question: 为一个聚合了多个第三方接口的资讯聚合服务选择并发模型并设计线程与协程结构。
  background: |-
    该服务每次用户请求需要并发调用 3 至 5 个上游 HTTP 接口（超时各 200 毫秒），再做数据合并与轻量计算后返回。峰值 QPS 5000，机器 8 核 16 GB，团队技术栈为 Java 与 Go 可任选。要求 CPU 占用可控、尾延迟稳定。
  rubric:
    - 正确判断该负载为 IO 密集型，选择以协程或异步事件为核心而非纯线程池阻塞等待
    - 每个用户请求内对多个上游接口并发调用，总耗时取决于最慢接口而非串行累加
    - 说明线程数或协程量的设定依据，与上游接口的连接池和超时上限联动
    - 处理上游超时与失败，任一接口超时按策略降级，不拖垮整体请求
    - 保证请求内共享数据结构在并发访问下的安全，或通过结构化并发避免共享
    - 设计全局限流与并发上限，防止上游抖动时协程或连接无限堆积
    - 论证尾延迟控制手段，如对上游设置硬超时与整体请求预算
    - 说明监控指标，包括在途协程或请求数、上游耗时分布与超时率
  reference: |-
    参考思路：负载特征是典型的 IO 密集——单请求大部分时间在等上游响应，计算量极小。选型上优先 Go goroutine（或 Java 虚拟线程/CompletableFuture 异步）方案：每个用户请求启动后，用结构化并发同时发起 3 至 5 个上游调用，各协程独立等待，全部返回或到达预算后合并。这样单请求耗时约等于最慢接口的耗时（约 200 毫秒上限），而非串行叠加的 1 秒。
    资源设定：8 核机器上 goroutine 本身可轻松承载 5000 QPS 每秒瞬时在途 5000 乘 5 约等于 2.5 万个协程，内存无压力；关键是上游 HTTP 客户端要配置连接池上限、每主机并发上限与硬超时，避免慢上游拖垮全局。
    异常与背压：任一上游超时立即放弃该数据源，用缓存旧值或空值降级合并，保证用户请求在整体预算（如 500 毫秒）内返回；全局限流按上游健康度动态调整，上游大面积超时时熔断并直接返回降级内容，防止协程与连接无限堆积。
    共享安全：单请求内的多接口结果各自独立存放于请求级上下文，合并阶段统一读取，避免共享可变状态；跨请求的全局配置用原子引用或不可变对象发布。
    观测：采集在途协程数、各上游 P99 耗时、超时率、降级触发率，尾延迟异常时能快速定位到具体上游。
- type: scenario
  scenario: |-
    团队用 Node.js（单线程事件循环）实现了一个图片处理服务，需要调用一个同步的图像缩放库对上传图片做压缩。压测发现并发 50 时接口耗时从 30 毫秒暴涨到 2 秒，事件循环几乎空转等待，CPU 利用率却只有 25%。
  question: 对该现象的根因分析与改造方案，哪一项最合理？
  options:
    - 事件循环不适合图片处理，应整体改写为多进程阻塞模型
    - 同步图像缩放是 CPU 密集慢操作，阻塞了事件循环，应把缩放任务交给工作线程池或子进程异步执行，主循环继续处理 I/O
    - 并发数太高导致排队，把并发上限压到 10 就能根治
    - 用异步 I/O 改写图片读写部分，缩放仍保持同步调用即可
  answer: 1
  explain: |-
    选项 1 错误：问题不在事件循环模型本身，而在于把 CPU 密集任务放进了循环；整体改写为多进程阻塞模型成本巨大，且放弃了 Node 处理 I/O 的优势，正确的做法是保留事件循环管 I/O、把重计算隔离出去。
    选项 2 正确：同步缩放几十毫秒到数百毫秒的计算期间，事件循环无法处理任何其他事件，所有并发请求排队，耗时随并发线性恶化，而 CPU 利用率低是因为大部分连接在等队列而非真正并行计算。把缩放投递给工作线程池（如 worker_threads 或线程池库）异步执行、完成后回调主循环写回响应，是标准解法，主循环保持轻快，多核也得到利用。
    选项 3 错误：压低并发只是减少排队长度、掩盖阻塞，单位请求的排队本质没变，容量上限被人为锁死，不是根治。
    选项 4 错误：图片读写的 I/O 环节本来就不是瓶颈，瓶颈是同步缩放的计算；只改读写对耗时暴涨几乎无改善，方向错了。
- type: single
  question: 关于三种并发模型的适用场景，下列说法最准确的是哪一项？
  options:
    - CPU 密集型任务适合线程池或多进程吃满多核，IO 密集型高并发适合协程或事件循环
    - 事件循环通过创建大量线程来提高并发度，线程越多性能越好
    - 协程的切换需要陷入内核，所以切换成本与线程切换相当
    - 线程池线程数应设置为连接数相同，才能保证每个请求立即处理
  answer: 0
  explain: |-
    选项 0 正确：这是选型的基本主线——瓶颈在计算就并行吃满核，瓶颈在等待就用轻量并发单元在等待期间让出执行权。
    选项 1 错误：事件循环恰恰是单线程模型，它的优势来自无锁与零线程切换，而不是靠堆线程。
    选项 2 错误：协程切换在用户态由运行时完成，通常只保存少量寄存器与栈指针，不陷入内核，成本比线程切换低一到两个数量级，这正是它能撑百万并发的原因。
    选项 3 错误：线程按连接数配置会让万级连接耗尽内存且调度开销失控；线程池大小应依据核数与任务是计算还是等待来估算，等待型任务可适当放大，但远小于连接数。
```
