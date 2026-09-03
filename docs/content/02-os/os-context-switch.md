---
id: os-context-switch
title: 上下文切换与进程调度
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: 牛客网：操作系统高频面试真题统计
    url: https://www.nowcoder.com/discuss/786947890961735680
  - name: 阿里云开发者社区：操作系统面试高频考点
    url: https://developer.aliyun.com/article/1324362
  - name: JavaGuide：操作系统常见面试题
    url: https://javaguide.cn/cs-basics/operating-system/operating-system-basic-questions-01.html
oneLiner: CPU 在多个进程线程间保存现场并挑选下一个任务的机制
prerequisites: [os-process-thread]
links:
  - id: os-process-thread
    reason: 切换的对象就是进程与线程，两者的差异决定了切换开销
  - id: os-io-model
    reason: 阻塞 I/O 会主动让出 CPU 触发一次切换
interview:
  q: 进程切换为什么比线程切换开销大？常见的调度算法有哪些？
  points: 现场包含寄存器与程序计数器；进程切换要换页表导致 TLB 失效；时间片轮转、优先级调度、多级反馈队列
---

## 生活类比

**一个厨师照看多口锅**。厨师就是 CPU，每口锅是一个任务（进程或线程）。厨师从灶台 A 转到灶台 B 之前，必须把 A 锅的火候、放料进度记到卡片上（保存现场），走到 B 锅前再翻出 B 的卡片照着继续（恢复现场）。

类比成立之处：换锅有真实成本——记录和回忆都要时间，对应 CPU 切换要保存恢复寄存器、做调度决策；锅越多换得越频繁，真正翻炒（业务计算）的时间就越少。

类比失效之处：厨师离开期间锅里的菜还在被小火加热，而任务被切走后是完全暂停、寸步不进的；厨师记录用纸笔很慢，CPU 的现场保存在内存里完成，只需微秒级。

## 动画分镜

分镜设计：先画 CPU 与正在运行的任务 A，时钟中断滴答声响起，A 的时间片耗尽；接着镜头切换到内核区，A 的现场被打包存入它的任务控制块；随后调度器从就绪队列中挑出任务 B 并恢复其现场；最后画面回到 CPU，B 从上次暂停的位置继续跑，用户毫无察觉。

```steps
- title: 时间片耗尽
  desc: 任务 A 正在运行，时钟中断到来，它的时间片用完了
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="110" y="40" width="150" height="60" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="140" y="75" font-size="13" fill="#065f46">任务 A 运行中</text>
      <circle cx="58" cy="70" r="22" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <line x1="58" y1="70" x2="58" y2="56" stroke="#f59e0b" stroke-width="2"/>
      <line x1="58" y1="70" x2="68" y2="76" stroke="#f59e0b" stroke-width="2"/>
      <text x="34" y="115" font-size="12" fill="#92400e">时钟中断</text>
      <line x1="82" y1="70" x2="106" y2="70" stroke="#f59e0b" stroke-width="2" marker-end="url(#csA)"/>
      <text x="92" y="132" font-size="12" fill="#334155">时间片用完，触发调度</text>
      <defs>
        <marker id="csA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#f59e0b"/>
        </marker>
      </defs>
    </svg>
- title: 保存现场
  desc: 内核把程序计数器、寄存器等现场写入任务 A 的控制块
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="100" y="30" width="120" height="40" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="126" y="55" font-size="13" fill="#065f46">任务 A 现场</text>
      <line x1="160" y1="72" x2="160" y2="100" stroke="#64748b" stroke-width="2" marker-end="url(#csB)"/>
      <rect x="90" y="102" width="140" height="52" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="104" y="122" font-size="12" fill="#3730a3">任务控制块 PCB</text>
      <text x="104" y="142" font-size="12" fill="#3730a3">寄存器快照已存好</text>
      <defs>
        <marker id="csB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 调度器选人
  desc: 调度器按策略从就绪队列中挑出下一个要运行的任务 B
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="120" height="70" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="42" y="80" font-size="13" fill="#334155">就绪队列</text>
      <rect x="34" y="92" width="40" height="24" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <text x="46" y="109" font-size="12" fill="#1e3a8a">B</text>
      <rect x="82" y="92" width="40" height="24" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <text x="94" y="109" font-size="12" fill="#1e3a8a">C</text>
      <line x1="142" y1="95" x2="192" y2="95" stroke="#10b981" stroke-width="2" marker-end="url(#csC)"/>
      <rect x="196" y="70" width="100" height="50" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="216" y="100" font-size="13" fill="#065f46">调度器</text>
      <text x="120" y="160" font-size="12" fill="#334155">按策略挑选，B 被选中</text>
      <defs>
        <marker id="csC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: 恢复现场
  desc: 从 B 的控制块里读出寄存器快照装回 CPU，跳回暂停点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="90" y="102" width="140" height="52" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="104" y="122" font-size="12" fill="#3730a3">任务 B 的控制块</text>
      <text x="104" y="142" font-size="12" fill="#3730a3">读出寄存器快照</text>
      <line x1="160" y1="100" x2="160" y2="72" stroke="#64748b" stroke-width="2" marker-end="url(#csD)"/>
      <rect x="100" y="30" width="120" height="40" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="134" y="55" font-size="13" fill="#854d0e">CPU 载入 B 现场</text>
      <defs>
        <marker id="csD" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 切换完成
  desc: 任务 B 从上次暂停处继续运行，整个过程用户无感知
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="90" y="40" width="150" height="60" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="140" y="75" font-size="13" fill="#854d0e">任务 B 运行中</text>
      <text x="66" y="130" font-size="12" fill="#334155">从上次暂停的指令处继续</text>
      <text x="76" y="152" font-size="12" fill="#64748b">切换本身不产生任何业务价值</text>
    </svg>
```

## 正文讲解

你同时开着音乐播放器、浏览器和一个编译任务，但电脑可能只有 8 个 CPU 核心，为什么感觉它们都在「同时」运行？答案是操作系统在极快地轮流执行：每个任务运行一小段时间（时间片，Time Slice），时间一到就换下一个。这个过程由时钟中断触发，由调度器（Scheduler）主导。

换人的动作分三步。第一步保存现场：把当前任务的程序计数器、各寄存器的值写进它的任务控制块（PCB），相当于给这个任务的「暂停瞬间」拍快照。第二步调度决策：调度器从就绪队列里按策略挑出下一个任务，常见策略有时间片轮转（Round Robin）、优先级调度、多级反馈队列等。第三步恢复现场：把新任务的快照装回 CPU，跳到它上次暂停的位置继续跑。

这套机制有一个隐藏成本：切换期间 CPU 忙的全是内核事务，没有执行任何一行业务代码。切换越频繁，浪费越多。而且进程切换比线程切换贵得多——进程要更换页表、切换地址空间，CPU 里缓存地址翻译结果的 TLB 会大量失效，之后的访存都会变慢；同一进程内的线程切换则不用动地址空间，便宜很多。

后端的实际影响非常直接：一个服务开了几千个线程，每个线程都频繁阻塞在锁或 I/O 上又被唤醒，监控上就会看到内核态 CPU（sy）异常高、每秒上下文切换次数（cs）暴涨，接口耗时随之上升。这也是线程池要控制最大线程数、高并发框架转向事件循环或协程的根本动机之一。

```quiz
- type: single
  question: 关于进程切换与线程切换的开销，下列说法正确的是哪一项？
  options:
    - 进程切换需要更换页表与地址空间，开销比同一进程内的线程切换大
    - 进程切换只换寄存器，线程切换还要换页表，所以线程切换更贵
    - 进程切换和线程切换开销完全相同，都只是保存恢复寄存器
    - 线程切换必须先把数据写入磁盘才能完成，因此总是更慢
  answer: 0
  explain: |-
    选项 1 正确：同一进程内的线程共享地址空间，切换时不必更换页表和地址映射，只需保存恢复寄存器等少量现场；进程切换则要切换页表，还会让 TLB 中的地址翻译缓存大量失效，之后一段时间的访存都变慢，开销明显更大。
    选项 2 错误：把两者的开销关系说反了，换页表的是进程切换。
    选项 3 错误：进程切换除了保存恢复寄存器，还涉及地址空间与页表的切换，两者开销并不相同。
    选项 4 错误：上下文切换是对内存和寄存器的操作，正常情况下完全不涉及磁盘 I/O。
- type: judge
  question: 发生上下文切换的那段时间里，CPU 没有执行任何用户的业务代码。
  answer: true
  explain: |-
    正确。切换期间 CPU 运行在内核态，执行的是保存现场、调度决策、恢复现场这些内核代码，对业务而言是纯开销。如果服务每秒发生数百万次切换，大量 CPU 时间就耗在调度上而不是处理请求上。所以调优时常见手段是控制线程数量、减少锁竞争、避免频繁的阻塞与唤醒。
- type: scenario
  scenario: |-
    一台 8 核服务器最近接口耗时升高。监控显示 CPU 用户态使用率只有 30%，但内核态占比高达 50%，每秒上下文切换次数从 2 万涨到 120 万，其中非自愿切换（线程因等锁或等 I/O 被换下）占绝大多数。
  question: 最可能的原因与处理方向是哪一项？
  options:
    - 业务计算量暴增，应当升级 CPU 主频
    - 大量线程在锁或 I/O 上阻塞又被频繁唤醒，应控制线程数并排查锁竞争与热点资源
    - 物理内存不足导致频繁 swap，应当立即重启服务器
    - 网络带宽被打满，应当紧急扩容带宽
  answer: 1
  explain: |-
    选项 1 错误：用户态使用率只有 30%，说明业务计算并不是瓶颈，升级主频解决不了调度开销问题。
    选项 2 正确：非自愿切换占绝大多数，说明大量线程频繁「被强制换下」，典型诱因是线程竞争锁或等待 I/O，醒来后又要参与调度；内核态占比高正是内核在做海量调度工作的直接证据。处理方向是控制并发线程数、缩小锁粒度、合并小 I/O。
    选项 3 错误：swap 频繁通常伴随磁盘 I/O 等待升高和换页指标异常，题干没有任何相关证据，重启也不是处理方案。
    选项 4 错误：带宽打满表现为网络重传率上升和请求延迟增大，与上下文切换次数暴涨没有直接因果关系。
- type: code
  question: 请用 JavaScript 模拟时间片轮转调度，返回任务按完成先后排列的名称数组。
  entry: roundRobin
  starter: |-
    function roundRobin(jobs, quantum) {
      // jobs 是二维数组，每项为 [任务名, 所需运行时长]，全部在 0 时刻到达
      // quantum 是每次调度最多允许连续运行的时长
      // 每轮从队首取任务，运行 min(quantum, 剩余时长)
      // 未完成则排到队尾，完成则记录完成顺序
      // 示例：roundRobin([["A",5],["B",2]], 2) 返回 ["B", "A"]
    }
  tests:
    - input: [[["A", 5], ["B", 2], ["C", 3]], 2]
      expect: ["B", "C", "A"]
      name: 三任务轮转短任务先完成
    - input: [[["A", 5], ["B", 2]], 2]
      expect: ["B", "A"]
      name: 两任务基础场景
    - input: [[["X", 4]], 3]
      expect: ["X"]
      name: 单任务需两轮才完成
    - input: [[["P", 1], ["Q", 1]], 2]
      expect: ["P", "Q"]
      name: 时间片大于任务时长按序完成
  solution: |-
    function roundRobin(jobs, quantum) {
      const queue = jobs.map(function (j) {
        return { name: j[0], left: j[1] };
      });
      const order = [];
      while (queue.length > 0) {
        const cur = queue.shift();
        const run = Math.min(quantum, cur.left);
        cur.left = cur.left - run;
        if (cur.left > 0) {
          queue.push(cur);
        } else {
          order.push(cur.name);
        }
      }
      return order;
    }
  hint: 用一个数组当队列，每次 shift 队首，剩余时长大于 0 就 push 回队尾。
```
