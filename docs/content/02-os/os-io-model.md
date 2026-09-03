---
id: os-io-model
title: 五种 I/O 模型与 epoll
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: man7.org：epoll(7) 手册页
    url: https://man7.org/linux/man-pages/man7/epoll.7.html
  - name: 美团技术团队：Java NIO 浅析
    url: https://tech.meituan.com/2016/11/04/nio.html
  - name: JavaGuide：I/O 多路复用详解
    url: https://javaguide.cn/cs-basics/operating-system/io-multiplexing.html
  - name: man7.org：io_uring_enter(2) 手册页
    url: https://man7.org/linux/man-pages/man2/io_uring_enter.2.html
oneLiner: 从阻塞轮询到事件驱动，一个线程管住成千上万个连接
prerequisites: [os-file-io]
links:
  - id: os-file-io
    reason: 所有 I/O 模型操作的对象都是文件描述符
  - id: os-io-arch
    reason: epoll 是 Reactor 模型的系统级底座
interview:
  q: 五种 I/O 模型的区别是什么？epoll 为什么比 select 高效？
  points: 阻塞与非阻塞的区别在等待方式；多路复用等多个 fd；信号驱动靠通知；异步 I/O 内核完成拷贝；select 每次全量扫描有 1024 限制；epoll 注册一次回调返回就绪列表
---

## 生活类比

**等外卖的五种姿势**。阻塞 I/O 是你下单后站在门口死等，快递不来不能干别的；非阻塞 I/O 是每隔五分钟跑去楼下问一次「到了吗」，问不到回来继续干活，腿都跑细了；I/O 多路复用是小区门口有个代收驿站（epoll），你把所有快递都登记在驿站，有件到了驿站通知你去取，一个人就能照看全小区的包裹；信号驱动是快递到了按你家门铃通知你；异步 I/O 是直接送餐上门摆好碗筷（数据已拷到你的缓冲区），你只管吃。

类比成立之处：后三种的共同点是「等待时你不用守着」，区别在通知的时机与谁来完成数据搬运。

类比失效之处：驿站只告诉你「包裹到了驿站」，取件拆包（把数据从内核拷到用户缓冲区）仍要你自己动手，这正是多路复用与异步 I/O 的本质区别；门铃信号驱动因窗口小、工程上少用。

## 动画分镜

分镜设计：先画一个线程对单个连接发起 read 并原地冻结的阻塞画面；接着展示线程反复询问反复碰壁的非阻塞轮询；然后镜头拉远，一个 select 线程面前摆满全部 fd 的格子盘，逐格扫描；随后切到 epoll 场景，fd 注册进红黑树，就绪者被回调挂上就绪链表；最后 epoll_wait 只递出就绪名单，线程按名单处理，万人连接一线掌控。

```steps
- title: 阻塞死等
  desc: 调用 read 后线程挂起，数据就绪前什么都做不了
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="80" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="44" y="90" font-size="12" fill="#1e3a8a">线程 read</text>
      <rect x="180" y="60" width="110" height="50" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="204" y="90" font-size="12" fill="#334155">内核未就绪</text>
      <line x1="112" y1="85" x2="178" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#ioA)"/>
      <text x="86" y="150" font-size="12" fill="#64748b">线程冻结在原地等待</text>
      <defs>
        <marker id="ioA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 轮询碰壁
  desc: 非阻塞模式下 read 立即返回未就绪，线程反复空跑浪费 CPU
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="50" width="80" height="44" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="40" y="77" font-size="12" fill="#1e3a8a">线程询问</text>
      <rect x="200" y="50" width="90" height="44" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="216" y="77" font-size="12" fill="#991b1b">还没好</text>
      <path d="M112,72 C 150,40 160,40 198,68" fill="none" stroke="#64748b" stroke-width="2" marker-end="url(#ioB)"/>
      <path d="M198,80 C 160,116 150,116 112,80" fill="none" stroke="#64748b" stroke-width="2" marker-end="url(#ioB)"/>
      <text x="96" y="152" font-size="12" fill="#991b1b">循环往复，CPU 空转</text>
      <defs>
        <marker id="ioB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: select 全盘扫
  desc: 一个线程监听全部 fd，但每次调用都要传全量集合并逐个扫描
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="80" height="46" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="42" y="88" font-size="12" fill="#1e3a8a">select</text>
      <rect x="150" y="35" width="140" height="100" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <circle cx="172" cy="60" r="7" fill="#bbf7d0" stroke="#10b981"/>
      <circle cx="200" cy="60" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="228" cy="60" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="256" cy="60" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="172" cy="90" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="200" cy="90" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="228" cy="90" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="256" cy="90" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="172" cy="120" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="200" cy="120" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="228" cy="120" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <circle cx="256" cy="120" r="7" fill="#e2e8f0" stroke="#94a3b8"/>
      <text x="92" y="160" font-size="12" fill="#64748b">每个 fd 都要问一遍</text>
    </svg>
- title: epoll 注册一次
  desc: fd 注册进内核红黑树，就绪时回调把它挂入就绪链表
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="45" width="90" height="80" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="34" y="70" font-size="12" fill="#3730a3">红黑树</text>
      <text x="34" y="92" font-size="12" fill="#3730a3">注册的 fd</text>
      <rect x="200" y="45" width="100" height="80" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="216" y="70" font-size="12" fill="#854d0e">就绪链表</text>
      <text x="216" y="92" font-size="12" fill="#854d0e">回调自动挂入</text>
      <line x1="112" y1="85" x2="198" y2="85" stroke="#10b981" stroke-width="2" marker-end="url(#ioC)"/>
      <text x="122" y="72" font-size="12" fill="#065f46">就绪事件</text>
      <text x="66" y="160" font-size="12" fill="#334155">注册一次，事件到来自动排队</text>
      <defs>
        <marker id="ioC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: 只还就绪名单
  desc: epoll_wait 直接返回就绪 fd 列表，无需全量扫描
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="90" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="44" y="90" font-size="12" fill="#1e3a8a">epoll_wait</text>
      <rect x="170" y="60" width="120" height="50" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="186" y="82" font-size="12" fill="#065f46">就绪 fd 7 号</text>
      <text x="186" y="102" font-size="12" fill="#065f46">就绪 fd 42 号</text>
      <line x1="122" y1="85" x2="168" y2="85" stroke="#10b981" stroke-width="2" marker-end="url(#ioD)"/>
      <text x="76" y="150" font-size="12" fill="#334155">十万个连接只处理活跃的几百个</text>
      <defs>
        <marker id="ioD" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

一个后端服务同时挂着几万个 TCP 连接，但数据不会随时都到——绝大多数连接大部分时间是安静的。I/O 模型（I/O Model）回答的就是一个问题：线程怎么等这些数据？

最直观的是阻塞 I/O（Blocking I/O）：调 read，数据没到线程就睡在内核里，简单可靠，代价是一个连接就得搭上一个线程，万级连接直接不可行。非阻塞 I/O（Non-blocking I/O）让 read 立刻返回「还没好」，线程先干别的、过会再问，看似灵活，实际把等待变成了 CPU 空转的轮询，单独使用同样不划算。

真正的分水岭是 I/O 多路复用（I/O Multiplexing）：线程把一批 fd 交给 select、poll 或 epoll，由内核盯着，任何一个就绪就唤醒线程处理。一个线程看住上万连接，靠的是「等待集中化」。但 select 有两个硬伤：每次调用都要把整个 fd 集合从用户态拷进内核，返回后还要逐个遍历找出就绪的那个；集合大小受限于 1024 的位图上限。连接一多，全量拷贝加全量扫描的成本急剧膨胀。

epoll 针对性翻新了三处。其一，fd 用 epoll_ctl 注册进内核的红黑树，只注册一次，不用每次调用重传集合；其二，内核在网卡数据到达时通过回调把就绪 fd 挂入就绪链表，事件驱动而非轮询；其三，epoll_wait 只返回就绪列表，活跃连接占比通常很低，扫描成本从「全量」降到「按需」。这就是 epoll 支撑百万长连接的根本原因。第五种异步 I/O（Asynchronous I/O）则更彻底：内核把数据都拷进你的缓冲区之后才通知你，连最后一步搬运都省了，Linux 上的 io_uring 正让它逐渐实用化。

一条记忆主线：前四种在「数据就绪」时通知你，最后的数据拷贝由你自己完成（同步 I/O）；只有异步 I/O 在「数据已就位」时才通知。Redis 单线程模型、Nginx 事件驱动、Netty 的 NIO，底层全是 epoll 这套机制。

> **2026 注记（截至 2026-09）**：高并发网关的 I/O 选型讨论已从 epoll 延伸到 io_uring——它用提交队列（SQ）与完成队列（CQ）两个共享环形缓冲区把「提交请求」和「收割完成」解耦，已从概念走向生产落地。但生产引入仍需权衡内核版本与踩坑案例（社区有 SQPOLL 资源泄漏等翻车实录），存量系统目前仍多以 epoll 为稳妥基线。

```quiz
- type: single
  question: epoll 处理数十万并发连接时比 select 高效得多，最根本的原因是哪一项？
  options:
    - fd 只注册一次存于内核，就绪时经回调进入就绪链表，epoll_wait 只返回就绪列表
    - epoll 是多线程实现的，select 是单线程实现的
    - epoll 把数据从内核拷贝到用户缓冲区的速度比 select 快
    - epoll 支持的最大连接数是无限的，而 select 有 1024 上限
  answer: 0
  explain: |-
    选项 1 正确：select 每次调用都要把全量 fd 集合拷入内核，返回后又必须遍历全部 fd 找出就绪者，成本随总连接数线性增长；epoll 的红黑树注册、事件回调、就绪链表三件套把成本转移到事件发生时，每次 wait 只处理真正就绪的少量 fd，这才是量级差距的根源。
    选项 2 错误：两者的实现线程模型不是效率差异的本质，select 瓶颈在接口机制本身。
    选项 3 错误：数据从内核拷到用户缓冲这一步，epoll 与 select 的使用者都要自己做 read，epoll 并不加速拷贝，它优化的是「等待与发现就绪」的环节。
    选项 4 错误：epoll 没有类似 1024 的硬编码上限，但连接数最终仍受内存与文件描述符配额约束，并非无限；且上限差异只是表象，核心还是每次调用的成本结构不同。
- type: judge
  question: 使用 I/O 多路复用后，线程在数据就绪时仍要自己调用 read 把数据从内核拷到用户缓冲区，这一步无法省略。
  answer: true
  explain: |-
    正确。select、poll、epoll 都属于同步 I/O 范畴：它们只解决「什么时候有数据可读」的通知问题，数据搬运仍由应用调用 read/write 完成。只有异步 I/O（如 io_uring 这类机制）才由内核完成拷贝后再通知应用。这个区别正是多路复用与异步 I/O 的分界线。
- type: scenario
  scenario: |-
    一个消息推送平台需要维护 20 万条客户端长连接，连接大多数时间空闲，每秒只有几千条连接有数据收发。团队当前实现基于 select，压测时发现连接数一过 1 万 CPU 就接近打满，大量时间消耗在系统调用与遍历上。
  question: 对该现象的分析与改造方案，哪一项最合理？
  options:
    - select 的 1024 上限导致超限后出错，把上限调大并继续使用 select
    - select 每次全量拷贝与全量扫描的成本随连接数线性膨胀，空闲连接占绝大多数时浪费严重，应迁移到 epoll 事件驱动模型
    - 为每条连接分配一个线程阻塞等待数据，线程数等于连接数最直观
    - 把每条连接的超时时间调短，让 select 更快返回以降低 CPU
  answer: 1
  explain: |-
    选项 1 错误：1024 只是 select 的问题之一，即使解除上限，每次调用的全量拷贝与全量扫描在 20 万连接下依然是天文数字的 CPU 开销，换汤不换药。
    选项 2 正确：长连接场景空闲率极高，select 为每一条空闲连接都付出拷贝与扫描成本，与活跃数无关；epoll 注册一次、事件回调、只返回就绪列表，成本只与活跃连接数相关，正是海量长连接的标准解法，Redis、Nginx 均如此。
    选项 3 错误：20 万线程仅栈内存就要数十 GB，加上调度开销，机器直接被压垮，与多路复用要解决的问题背道而驰。
    选项 4 错误：缩短超时只会让 select 返回得更频繁，全量扫描次数不减反增，CPU 更高；超时属于业务语义参数，不是性能优化手段。
- type: code
  question: 请模拟一个简化的事件循环，按批次处理事件，listen 事件会注入新的连接事件。
  entry: runEventLoop
  starter: |-
    function runEventLoop(initialEvents, batchSize) {
      // initialEvents 是初始待处理事件名数组，按到达顺序排队
      // 每轮循环从队列头部取最多 batchSize 个事件处理
      // 处理 "listen" 事件时，会向队尾追加一个新事件 "accept-conn"
      // 其他事件处理后不产生新事件
      // 队列为空时循环结束
      // 返回按实际处理顺序排列的事件名数组
    }
  tests:
    - input: [[], 2]
      expect: []
      name: 空队列直接结束
    - input: [["read-1", "listen", "read-2"], 1]
      expect: ["read-1", "listen", "read-2", "accept-conn"]
      name: listen 注入的新事件被处理
    - input: [["a", "b", "c"], 2]
      expect: ["a", "b", "c"]
      name: 按批次依次处理
    - input: [["listen", "listen"], 5]
      expect: ["listen", "listen", "accept-conn", "accept-conn"]
      name: 两个 listen 各注入一个事件
  solution: |-
    function runEventLoop(initialEvents, batchSize) {
      const queue = initialEvents.slice();
      const order = [];
      while (queue.length > 0) {
        const take = Math.min(batchSize, queue.length);
        for (let i = 0; i < take; i++) {
          const ev = queue.shift();
          order.push(ev);
          if (ev === "listen") {
            queue.push("accept-conn");
          }
        }
      }
      return order;
    }
  hint: 用数组当事件队列，每轮取 min(batchSize, 长度) 个，取出的 listen 事件向队尾追加 accept-conn。
```
