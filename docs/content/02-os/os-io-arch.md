---
id: os-io-arch
title: Reactor 与 Proactor 模型
module: 02-操作系统
level: L3
hot2026: false
sources:
  - name: 美团技术团队：Java NIO 浅析
    url: https://tech.meituan.com/2016/11/04/nio.html
  - name: JavaGuide：I/O 多路复用详解
    url: https://javaguide.cn/cs-basics/operating-system/io-multiplexing.html
  - name: man7.org：io_uring_enter(2) 手册页
    url: https://man7.org/linux/man-pages/man2/io_uring_enter.2.html
oneLiner: 用事件分发与回调组织高并发 I/O 的两种经典架构
prerequisites: [os-io-model]
links:
  - id: os-io-model
    reason: Reactor 与 Proactor 都建立在多路复用等 I/O 模型之上
  - id: os-concurrency-model
    reason: Reactor 是事件循环并发模型的架构化表达
interview:
  q: Reactor 和 Proactor 的本质区别是什么？单 Reactor 多线程怎么设计？
  points: Reactor 通知就绪由应用自己读写；Proactor 通知完成内核已代劳；单 Reactor 单线程如 Redis；主从 Reactor 多线程如 Netty 主 accept 从读写
---

## 生活类比

**餐厅的传菜员与代客加工**。Reactor 是传菜员：他只负责喊「3 号桌的菜做好了，来端一下」（通知就绪），菜要你自己端、自己吃（应用自己完成读写）。Proactor 是代客加工服务：你提前下单「做好后直接摆到我桌上」（发起异步操作），等他再出现时菜已经摆好、餐具已备齐（数据已拷入用户缓冲区），你直接开吃（回调里直接用数据）。

类比成立之处：两者都是「事件来了才行动」的高效组织方式，区别在通知的是「可以动手了」还是「已经干完了」。

类比失效之处：传菜员同时服务几十桌也忙得过来（一个 Reactor 监听大量 fd），但他自己不能下场吃菜——Reactor 线程里执行耗时任务会饿死所有其他事件，这是真实餐厅没有的约束。

## 动画分镜

分镜设计：先画单个 Reactor 循环，accept 新连接、注册事件、分发就绪事件给 handler 的完整闭环；接着特写 handler 里应用自己 read 的动作，强调「就绪通知」；然后展示单 Reactor 的瓶颈——accept 与读写挤在一个线程，慢 handler 堵住全场；随后演进为主从架构，主 Reactor 专职 accept，子 Reactor 池负责读写，业务交给线程池；最后画 Proactor，发起异步读后内核完成拷贝再回调应用。

```steps
- title: 事件循环闭环
  desc: 注册 fd 就绪事件到分发回调，Reactor 循环往复
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="100" y="25" width="120" height="34" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="118" y="47" font-size="12" fill="#065f46">注册 fd 事件</text>
      <rect x="30" y="90" width="110" height="40" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="46" y="115" font-size="12" fill="#1e3a8a">等待就绪</text>
      <rect x="180" y="90" width="110" height="40" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="196" y="115" font-size="12" fill="#92400e">分发回调</text>
      <path d="M150,60 C 110,72 90,80 82,88" fill="none" stroke="#64748b" stroke-width="2" marker-end="url(#raA)"/>
      <path d="M142,105 L 178,105" fill="none" stroke="#64748b" stroke-width="2" marker-end="url(#raA)"/>
      <path d="M232,88 C 240,70 230,56 222,54" fill="none" stroke="#64748b" stroke-width="2" marker-end="url(#raA)"/>
      <text x="96" y="165" font-size="12" fill="#334155">循环往复，事件驱动</text>
      <defs>
        <marker id="raA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 就绪而非完成
  desc: Reactor 只通知可读可写，数据搬运要应用自己 read write
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="60" width="110" height="50" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="38" y="82" font-size="12" fill="#854d0e">通知 fd 可读</text>
      <text x="42" y="100" font-size="12" fill="#854d0e">仅是就绪信号</text>
      <rect x="185" y="60" width="110" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="196" y="82" font-size="12" fill="#1e3a8a">应用自己 read</text>
      <text x="196" y="100" font-size="12" fill="#1e3a8a">把数据搬回来</text>
      <line x1="137" y1="85" x2="183" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#raB)"/>
      <text x="98" y="150" font-size="12" fill="#334155">同步 I/O 语义，拷贝不省</text>
      <defs>
        <marker id="raB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 单线程瓶颈
  desc: accept 与全部读写挤在一个 Reactor，慢回调拖垮全场
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="110" y="50" width="100" height="60" rx="10" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="126" y="76" font-size="12" fill="#991b1b">单 Reactor</text>
      <text x="118" y="96" font-size="12" fill="#991b1b">accept 加读写全包</text>
      <circle cx="55" cy="80" r="12" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
      <circle cx="55" cy="120" r="12" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
      <circle cx="265" cy="80" r="12" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
      <circle cx="265" cy="120" r="12" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
      <line x1="68" y1="90" x2="108" y2="82" stroke="#94a3b8" stroke-width="2"/>
      <line x1="68" y1="115" x2="108" y2="100" stroke="#94a3b8" stroke-width="2"/>
      <line x1="252" y1="90" x2="212" y2="82" stroke="#94a3b8" stroke-width="2"/>
      <line x1="252" y1="115" x2="212" y2="100" stroke="#94a3b8" stroke-width="2"/>
      <text x="78" y="160" font-size="12" fill="#ef4444">一个慢 handler 全场排队</text>
    </svg>
- title: 主从分工
  desc: 主 Reactor 只管 accept 新连接，子 Reactor 池负责读写
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="110" y="20" width="100" height="30" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="122" y="40" font-size="12" fill="#065f46">主 Reactor</text>
      <text x="76" y="88" font-size="12" fill="#334155">accept</text>
      <rect x="35" y="100" width="80" height="34" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="43" y="122" font-size="12" fill="#1e3a8a">子 Reactor 1</text>
      <rect x="205" y="100" width="80" height="34" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="213" y="122" font-size="12" fill="#1e3a8a">子 Reactor 2</text>
      <line x1="140" y1="52" x2="90" y2="98" stroke="#64748b" stroke-width="2" marker-end="url(#raC)"/>
      <line x1="180" y1="52" x2="230" y2="98" stroke="#64748b" stroke-width="2" marker-end="url(#raC)"/>
      <text x="92" y="162" font-size="12" fill="#334155">新连接与读写分离，互不拖累</text>
      <defs>
        <marker id="raC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: Proactor 完成制
  desc: 发起异步读后内核完成数据搬运，完成后才回调应用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="80" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="28" y="82" font-size="12" fill="#1e3a8a">应用发起</text>
      <text x="30" y="100" font-size="12" fill="#1e3a8a">异步读</text>
      <rect x="130" y="52" width="80" height="66" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="140" y="76" font-size="12" fill="#334155">内核完成</text>
      <text x="140" y="96" font-size="12" fill="#334155">读与拷贝</text>
      <rect x="235" y="60" width="70" height="50" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="243" y="82" font-size="12" fill="#854d0e">回调通知</text>
      <text x="243" y="100" font-size="12" fill="#854d0e">数据已就位</text>
      <line x1="102" y1="85" x2="128" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#raD)"/>
      <line x1="212" y1="85" x2="233" y2="85" stroke="#eab308" stroke-width="2" marker-end="url(#raD)"/>
      <text x="80" y="150" font-size="12" fill="#334155">回调里直接使用数据，无需再读</text>
      <defs>
        <marker id="raD" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

有了 epoll，一个线程确实能「看见」上万个连接的就绪事件，但把看见变成能用的服务，还需要一套组织代码的架构。这就是 Reactor（反应器）与 Proactor（前摄器）两种模式要解决的问题：事件怎么收、怎么分、业务逻辑写在哪。

Reactor 的骨架是事件循环：把 fd 与关心的事件（可读、可写）注册给多路复用器，循环里调用 epoll_wait，事件到了就分发给处理器回调。关键在于它通知的是「就绪」——fd 可以读了，但数据还在内核里，应用要自己在回调中调用 read 搬运。所以 Reactor 建立在同步 I/O 之上。

最简单的形态是单 Reactor 单线程：accept、读写、业务全在一个循环里。Redis 的经典模型就是它——命令天然串行执行，不需要锁，事务语义清晰。代价也明确：回调里只要有一步慢操作（慢查询、大 value、任何阻塞调用），全部连接一起排队。因此铁律是 handler 必须快进快出。

并发压力上来后演进为单 Reactor 多线程：Reactor 线程只负责监听与分发，业务计算丢给工作线程池；再进一步是主从 Reactor 多线程——主 Reactor 专职 accept，连接分给一组子 Reactor 各管读写，业务交给线程池。Netty 的 Boss 与 Worker 线程组就是这套结构的教科书实现；Nginx 的 worker 进程则是多进程加每进程单线程 Reactor 的同思路变体。

Proactor 则以「完成」为事件：应用发起异步读时连缓冲区一起交给内核，内核读完并拷入用户缓冲区后才通知「活干完了」。回调中直接使用数据，无需再 read。Linux 长期缺乏成熟的异步 I/O，直到 io_uring 才真正可用，生态因此以 Reactor 为主流；Windows 的 IOCP 是 Proactor 的成熟实现。选型主线：Linux 高并发服务先 Reactor，追求极致 I/O 密度再评估 io_uring。

```quiz
- type: design
  question: 为一个 10 万级长连接的 IM 接入网关设计 I/O 架构，并说明事件处理与线程划分。
  background: |-
    网关维持约 10 万条移动端长连接，心跳包每 30 秒一次，消息下行需要推送给在线用户，上行消息需要鉴权后转发给内部消息服务。要求单机 CPU 利用率可控，任意一条连接的处理不得阻塞其他连接。
  rubric:
    - 正确选择 Reactor 事件驱动架构并说明不用一连接一线程的理由
    - 采用主从 Reactor 结构，主 Reactor 专职 accept，多个子 Reactor 均摊连接的读写事件
    - 明确 handler 快进快出原则，上行鉴权与消息转发交给独立业务线程池执行
    - 说明事件对象与连接的绑定管理，连接断开时正确注销 fd 并释放会话资源
    - 处理写事件注册的时机，仅在发送缓冲区满时注册可写事件避免空转
    - 设计心跳检测与空闲连接回收机制，防止僵尸连接占用 fd 与内存
    - 给出背压策略，下行推送积压时对单连接限流或断开，保护整体内存水位
    - 说明与 io_uring 或 Proactor 形态的取舍条件，明确在 Linux 上的落地选择
  reference: |-
    参考思路：接入层选用主从 Reactor 多线程模型。主 Reactor（或主线程组）只调用 accept 接收新连接，注册到某个子 Reactor 的事件循环；子 Reactor 按连接哈希或轮询分组，各自持有一个 epoll 实例，10 万连接分摊到例如 8 个子循环，每个管理 1 万余连接。
    关键设计点：第一，Reactor 回调只做协议解析与事件入队，鉴权、消息转发、推送等耗时动作投递给业务线程池，完成后由 Reactor 线程统一写回，保证回调快进快出。第二，写回时不总是注册可写事件，先尝试直接写，写不完（内核发送缓冲满）才注册可写事件并挂起未发送数据，可写时再继续，避免无效事件空转。第三，连接生命周期用会话表管理，收到 FIN 或 RST、或心跳超时后注销 fd、清理会话并通知业务层下线。第四，心跳用时间轮统一调度，避免每连接一个定时器。第五，下行推送大促期间可能积压，对单连接设置待发送队列上限，超限则断开或降级，同时监控全局待发送内存，形成背压闭环。
    取舍说明：Linux 上 io_uring 已可用，但对纯网络长连接场景，epoll Reactor 生态成熟、调试工具链完善，通常优先；若未来文件 I/O 与网络 I/O 都需要高密度异步，可逐步引入 io_uring。
- type: single
  question: Reactor 模式与 Proactor 模式的本质区别是哪一项？
  options:
    - Reactor 通知应用「事件就绪」由应用自己完成读写，Proactor 通知「操作已完成」数据已由内核放好
    - Reactor 用单线程实现，Proactor 必须用多线程实现
    - Reactor 只能处理网络 I/O，Proactor 只能处理文件 I/O
    - Reactor 是同步阻塞模型，Proactor 是非阻塞模型
  answer: 0
  explain: |-
    选项 0 正确：Reactor 基于同步 I/O，事件到来时数据仍在内核，应用需自己 read/write 搬运；Proactor 基于异步 I/O，内核完成读取并把数据拷入应用缓冲区后才回调，两者分界就是「谁来搬数据」。
    选项 1 错误：线程数量是工程实现的选择，与模式本质无关，Reactor 也有多线程形态，Proactor 在实现上同样自由。
    选项 2 错误：两者都是通用的 I/O 组织模式，网络与文件都可使用，没有这种专属划分。
    选项 3 错误：Reactor 是同步非阻塞模型的架构化，并非阻塞模型；Proactor 是异步模型，说它是「非阻塞」太宽泛，没有点中「内核代劳、完成通知」的本质。
- type: scenario
  scenario: |-
    某团队用单 Reactor 单线程模型（类似 Redis）实现了一个缓存代理。上线初期性能极佳，后来有用户反馈偶发整体卡顿。排查发现卡顿时恰有客户端拉取一个 50 MB 的大 value，代理把它一次性序列化并发送，期间其他所有请求都无响应。
  question: 对该现象的根因分析与改造方案，哪一项最合理？
  options:
    - 线程数太少导致 CPU 不够用，把事件循环改成多线程即可
    - 单 Reactor 循环内执行了大而慢的序列化与发送，阻塞了整个事件循环，应把重活移出循环或对大 value 分片处理
    - 网络带宽不足导致数据发送慢，升级网卡与带宽即可
    - 50 MB 超过了内核 socket 缓冲区上限，把缓冲区调大就能根治
  answer: 1
  explain: |-
    选项 0 错误：单 Reactor 单线程的价值恰恰包括命令串行无锁；直接多线程会引入对共享状态的并发访问，需要全面的加锁或分片改造，且没有解决「慢任务堵循环」的架构问题。
    选项 1 正确：事件循环模型的铁律是 handler 快进快出，50 MB 的序列化与发送属于典型的慢操作，占住循环期间 epoll_wait 无法被调用，所有连接全部排队，这正是卡顿的根因。改造方向有二：重活投递给工作线程池，完成后回到循环写回；或对大 value 分片发送，每轮循环只写一小块并注册可写事件续传，均能让循环保持响应。
    选项 2 错误：带宽不足会影响传输时长，但架构上「慢操作阻塞全服务」的问题与带宽大小无关，扩带宽只是缩短阻塞时间，没有消除风险。
    选项 3 错误：socket 缓冲区小于数据量时本应分多次写并依赖可写事件，这是标准处理方式；单纯调大缓冲区既受内核上限约束，也改变不了序列化耗时占住循环的事实。
```
