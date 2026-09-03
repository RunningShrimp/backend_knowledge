---
id: os-process-thread
title: 进程与线程
module: 02-操作系统
level: L1
hot2026: false
sources:
  - name: 牛客网：操作系统高频面试真题统计
    url: https://www.nowcoder.com/discuss/786947890961735680
  - name: JavaGuide：操作系统常见面试题
    url: https://javaguide.cn/cs-basics/operating-system/operating-system-basic-questions-01.html
  - name: 掘金：硬核揭秘线程与进程的底层原理
    url: https://juejin.cn/post/7459381630885707810
oneLiner: 进程是资源分配的单位，线程是调度执行的单位
prerequisites: []
links:
  - id: os-lock
    reason: 线程共享内存才有了锁的问题
  - id: java-thread
    reason: Java 线程池是进程线程概念的工程化落地
interview:
  q: 进程和线程的区别是什么？
  points: 资源分配 vs 调度单位；地址空间隔离 vs 共享；切换开销；崩溃影响范围
---

## 生活类比

**公司（进程）与员工（线程）**。一家公司租下独立办公室、有自己的预算和资产，这是「资源分配的单位」；真正干活、被老板（调度器）安排任务的，是一个个员工，这是「调度执行的单位」。同一公司的员工共用办公场地和文件柜，沟通无需跨公司发快递。

类比成立之处：员工间共享资源、沟通快（线程共享内存，通信无需内核）；公司之间互相独立，一家倒闭不影响另一家（进程地址空间隔离）。

类比失效之处：现实中一个人可以兼职多家公司，而一个线程只能属于一个进程；公司之间也能借设备，进程之间的资源默认绝不共享，必须走进程间通信（IPC）。

## 动画分镜

分镜设计：先画两栋独立办公楼代表进程 A、B，各自带围栏表示地址空间隔离；随后镜头推近进程 A，楼内出现三个小人代表线程，各自持有自己的记事本（栈），共用中央文件柜（堆）；最后演示 A 楼冒烟坍塌时 B 楼安然无恙，对应「一个进程崩溃不影响其他进程」。

```steps
- title: 启动两个进程
  desc: 操作系统为每个进程分配独立虚拟地址空间，互不可见
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="40" width="120" height="100" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="60" y="70" font-size="14" fill="#1e3a8a">进程 A</text>
      <text x="52" y="95" font-size="12" fill="#334155">独立地址空间</text>
      <text x="67" y="115" font-size="12" fill="#334155">独立资源</text>
      <rect x="175" y="40" width="120" height="100" rx="10" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="208" y="70" font-size="14" fill="#92400e">进程 B</text>
      <text x="200" y="95" font-size="12" fill="#334155">独立地址空间</text>
      <text x="215" y="115" font-size="12" fill="#334155">独立资源</text>
      <line x1="152" y1="30" x2="152" y2="150" stroke="#94a3b8" stroke-dasharray="6 4" stroke-width="2"/>
    </svg>
- title: 进程内建线程
  desc: 同一地址空间内划分出多条执行流，每条流有自己的栈和寄存器
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="20" width="260" height="140" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="120" y="42" font-size="14" fill="#1e3a8a">进程 A</text>
      <circle cx="85" cy="80" r="14" fill="#10b981"/>
      <text x="73" y="85" font-size="12" fill="#ffffff">线程1</text>
      <circle cx="160" cy="80" r="14" fill="#10b981"/>
      <text x="148" y="85" font-size="12" fill="#ffffff">线程2</text>
      <circle cx="235" cy="80" r="14" fill="#10b981"/>
      <text x="223" y="85" font-size="12" fill="#ffffff">线程3</text>
      <text x="60" y="130" font-size="12" fill="#334155">私有：栈、寄存器、程序计数器</text>
      <text x="82" y="150" font-size="12" fill="#334155">共享：堆、全局变量、文件描述符</text>
    </svg>
- title: 线程读写共享堆
  desc: 线程 1 与线程 2 访问同一个堆对象，通信无需经过内核
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="20" width="260" height="140" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <circle cx="70" cy="55" r="13" fill="#10b981"/>
      <text x="58" y="60" font-size="12" fill="#ffffff">线程1</text>
      <circle cx="250" cy="55" r="13" fill="#10b981"/>
      <text x="238" y="60" font-size="12" fill="#ffffff">线程2</text>
      <rect x="110" y="95" width="100" height="40" rx="6" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="127" y="120" font-size="13" fill="#92400e">共享堆</text>
      <line x1="80" y1="65" x2="125" y2="95" stroke="#64748b" stroke-width="2" marker-end="url(#a1)"/>
      <line x1="240" y1="65" x2="195" y2="95" stroke="#64748b" stroke-width="2" marker-end="url(#a1)"/>
      <defs>
        <marker id="a1" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 一个进程崩溃
  desc: 进程 A 触发非法内存访问被终止，进程 B 完全不受影响
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="40" width="120" height="100" rx="10" fill="#fee2e2" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/>
      <text x="55" y="75" font-size="14" fill="#991b1b">进程 A</text>
      <text x="48" y="100" font-size="12" fill="#991b1b">已崩溃终止</text>
      <line x1="55" y1="112" x2="115" y2="58" stroke="#ef4444" stroke-width="2"/>
      <rect x="175" y="40" width="120" height="100" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="208" y="75" font-size="14" fill="#1e3a8a">进程 B</text>
      <text x="200" y="100" font-size="12" fill="#334155">继续正常运行</text>
    </svg>
```

## 正文讲解

你写好了一个 Web 服务，启动后它在系统里以什么形态存在？答案是进程（Process）：操作系统把程序从磁盘加载进内存，为它分配一套独立的虚拟地址空间、文件描述符表等资源，并把它登记为调度对象。在 Linux 里可以用 `ps` 命令看到它，用唯一的 PID 标识。

但如果一个服务从头到尾只有一条执行路径，处理一个请求时就没法同时做别的事。于是有了线程（Thread）：在同一进程的地址空间里再划分出多条执行流。每个线程有自己的栈和寄存器（这两样必须私有，否则执行流会互相踩踏），却共享进程的堆、全局变量和文件描述符表。

这个「共享」是双刃剑：

- **好处**：线程之间交换数据直接读写同一个变量即可，不需要内核参与，比进程间通信快得多；创建和切换线程的开销也远小于创建和切换进程，因为不用换地址空间。
- **坏处**：两个线程同时改一个变量，结果会错乱（竞态条件）；一个线程发生野指针写坏共享内存，整个进程里所有线程一起遭殃——这就是为什么浏览器厂商把每个标签页拆成独立进程，一个页面崩了，其他页面还活着。

实际后端开发中的对应关系：Nginx、Redis 用「单进程多路复用」或「多进程」换取隔离与稳定；MySQL 用「多线程」处理并发连接换取轻量。选哪种，取决于你更需要隔离性还是更看重资源开销。

| 维度 | 进程 | 线程 |
| --- | --- | --- |
| 定位 | 资源分配的单位 | 调度执行的单位 |
| 地址空间 | 独立 | 共享所属进程的 |
| 私有数据 | 全部 | 栈、寄存器、程序计数器 |
| 切换开销 | 大（要切换页表） | 小 |
| 崩溃影响 | 仅自身 | 整个进程内所有线程 |

```quiz
- type: single
  question: 关于进程与线程，下列说法最准确的是哪一项？
  options:
    - 进程是资源分配的基本单位，线程是调度执行的基本单位
    - 进程是调度执行的基本单位，线程是资源分配的基本单位
    - 进程和线程都是资源分配的基本单位，只是粒度不同
    - 线程拥有完全独立的虚拟地址空间，因此切换开销更大
  answer: 0
  explain: |-
    选项 1 正确：这是教科书的经典定义，操作系统以进程为单位分配地址空间等资源，以线程为单位进行 CPU 调度。
    选项 2 错误：把两者的定位说反了。
    选项 3 错误：线程本身不拥有独立的地址空间等资源，它依附于进程，共享进程的资源。
    选项 4 错误：线程没有独立地址空间，恰恰因为不切换地址空间和页表，线程切换的开销才比进程切换小。
- type: multi
  question: 同一进程内的多个线程，下列哪些资源是它们共享的？
  options:
    - 堆内存中 new 出来的对象
    - 打开文件得到的文件描述符表
    - 每个线程自己的函数调用栈
    - 当前寄存器的内容和程序计数器
  answer: [0, 1]
  explain: |-
    选项 1 属于共享资源：堆是进程级资源，进程内所有线程都能访问堆上的对象，这也是线程通信方便又容易出竞态问题的根源。
    选项 2 属于共享资源：文件描述符表挂在进程上，进程内任一线程打开的文件，其他线程都能用同一个描述符读写。
    选项 3 是线程私有资源：栈是函数调用的载体，每条执行流必须有独立的栈，否则局部变量和调用返回会互相破坏。
    选项 4 是线程私有资源：寄存器和程序计数器描述「当前执行到哪条指令」，多条执行流若共用就会跳来跳去，因此线程切换时这两样必须单独保存和恢复。
- type: judge
  question: 一个线程发生空指针等严重错误导致崩溃时，同进程的其他线程通常还能继续运行。
  answer: false
  explain: |-
    错误。线程运行在同一地址空间内，共享堆和代码段。一个线程的严重内存错误（如非法写）破坏的是整个进程的地址空间，操作系统通常会终止整个进程，进程内所有线程一起消失。这正是「进程提供故障隔离」的意义：想把故障限制在局部，就应该拆成多个进程，浏览器多进程架构就是典型应用。
```
