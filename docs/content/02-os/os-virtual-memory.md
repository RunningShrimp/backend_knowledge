---
id: os-virtual-memory
title: 虚拟内存与地址空间
module: 02-操作系统
level: L1
hot2026: false
sources:
  - name: 小林coding：图解系统
    url: https://www.xiaolincoding.com/os/
  - name: 掘金：操作系统专题（虚拟内存与局部性原理）
    url: https://juejin.cn/post/7138018985064267789
  - name: 掘金：2.5w 字操作系统面试题
    url: https://juejin.cn/post/6934500044057870350
oneLiner: 每个进程独享一套假地址，由硬件翻译映射到真实物理内存
prerequisites: [os-process-thread]
links:
  - id: os-process-thread
    reason: 进程隔离正是靠各自独立的虚拟地址空间实现的
  - id: os-page-table
    reason: 页表与 TLB 是虚拟地址翻译的具体实现
interview:
  q: 什么是虚拟内存？它解决了什么问题？
  points: 隔离进程互不干扰；地址空间布局固定便于链接加载；按需调页让程序可用内存超过物理内存；MMU 硬件完成翻译
---

## 生活类比

**酒店房卡与真实房间**。每个进程拿到的是一把「从 101 号开始的万能房卡」，它以为整个酒店都是按自己卡的编号排的；前台（MMU）拿着小本子（页表）把 101 翻译成真实楼层里的某个房间。两位客人的 101 号卡对应完全不同的两个房间，谁也闯不进对方的房间。

类比成立之处：编号统一让客人（程序）无需关心真实布局，换酒店（换机器）也不用心疼地址写死；前台查本子挡住了越界闯入，对应硬件地址保护。

类比失效之处：酒店房间是物理独占的，而虚拟内存背后同一物理页可以被映射进多个进程；客人的卡对应固定房间，虚拟页却可能暂时「不在屋里」（被换出到磁盘），访问时前台才临时安排。

## 动画分镜

分镜设计：先画两个进程各自坚持使用同一地址 0x1000 直接写物理内存导致互相覆盖报错；接着引入翻译层 MMU，同一虚拟地址经各自页表映射到不同物理页，冲突消失；然后镜头拉出，展示一个进程地址空间的经典分层布局，代码段在下、堆向上长、栈向下长；最后画物理内存吃紧时冷页被换出到磁盘的场景。

```steps
- title: 物理地址的乱局
  desc: 程序直接用物理地址会互相踩内存，还要求加载位置固定
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="110" y="50" width="100" height="70" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="122" y="80" font-size="12" fill="#991b1b">物理内存</text>
      <text x="122" y="102" font-size="12" fill="#991b1b">A 覆盖了 B</text>
      <rect x="15" y="60" width="75" height="40" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="24" y="85" font-size="12" fill="#1e3a8a">进程 A</text>
      <rect x="230" y="60" width="75" height="40" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="239" y="85" font-size="12" fill="#92400e">进程 B</text>
      <line x1="92" y1="80" x2="108" y2="80" stroke="#ef4444" stroke-width="2" marker-end="url(#vmA)"/>
      <line x1="228" y1="80" x2="212" y2="80" stroke="#ef4444" stroke-width="2" marker-end="url(#vmA)"/>
      <defs>
        <marker id="vmA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444"/>
        </marker>
      </defs>
    </svg>
- title: 虚拟地址登场
  desc: 每个进程拥有从零开始的独立地址空间，互相看不见
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="30" width="130" height="120" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="36" y="52" font-size="12" fill="#1e3a8a">进程 A 地址空间</text>
      <rect x="170" y="30" width="130" height="120" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="186" y="52" font-size="12" fill="#92400e">进程 B 地址空间</text>
      <text x="44" y="92" font-size="12" fill="#334155">从 0 开始编号</text>
      <text x="194" y="92" font-size="12" fill="#334155">也从 0 开始编号</text>
      <text x="56" y="130" font-size="12" fill="#64748b">两套编号互相独立</text>
    </svg>
- title: MMU 负责翻译
  desc: CPU 访存时硬件把虚拟地址按页表换成物理地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="70" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="30" y="90" font-size="12" fill="#1e3a8a">虚拟地址</text>
      <rect x="120" y="52" width="90" height="60" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="132" y="78" font-size="12" fill="#334155">MMU 加页表</text>
      <text x="136" y="98" font-size="12" fill="#334155">查表翻译</text>
      <rect x="240" y="60" width="70" height="50" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="250" y="90" font-size="12" fill="#92400e">物理内存</text>
      <line x1="92" y1="85" x2="118" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#vmB)"/>
      <line x1="212" y1="85" x2="238" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#vmB)"/>
      <defs>
        <marker id="vmB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 经典五段布局
  desc: 代码段数据段在低位，堆向上长栈向下长，中间是大片空隙
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="100" y="15" width="140" height="22" rx="4" fill="#e2e8f0" stroke="#64748b"/>
      <text x="128" y="31" font-size="12" fill="#334155">内核空间（高）</text>
      <rect x="100" y="41" width="140" height="22" rx="4" fill="#fef3c7" stroke="#f59e0b"/>
      <text x="139" y="57" font-size="12" fill="#92400e">栈（向下长）</text>
      <rect x="100" y="88" width="140" height="22" rx="4" fill="#dcfce7" stroke="#10b981"/>
      <text x="145" y="104" font-size="12" fill="#065f46">堆（向上长）</text>
      <rect x="100" y="114" width="140" height="20" rx="4" fill="#e0e7ff" stroke="#6366f1"/>
      <text x="133" y="129" font-size="12" fill="#3730a3">数据段 全局变量</text>
      <rect x="100" y="138" width="140" height="20" rx="4" fill="#fee2e2" stroke="#ef4444"/>
      <text x="139" y="153" font-size="12" fill="#991b1b">代码段（低）</text>
    </svg>
- title: 冷页换出去
  desc: 物理内存不够时，不常用的页被写入磁盘腾出空间
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="55" width="120" height="70" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="46" y="85" font-size="12" fill="#92400e">物理内存</text>
      <text x="52" y="108" font-size="12" fill="#92400e">页被挤出去</text>
      <rect x="200" y="55" width="100" height="70" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="216" y="85" font-size="12" fill="#334155">磁盘换出区</text>
      <text x="222" y="108" font-size="12" fill="#334155">swap 暂存冷页</text>
      <line x1="152" y1="90" x2="198" y2="90" stroke="#64748b" stroke-width="2" marker-end="url(#vmC)"/>
      <text x="90" y="158" font-size="12" fill="#64748b">再访问时会缺页换回来</text>
      <defs>
        <marker id="vmC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

假设没有虚拟内存，程序里写的每个地址就是内存条上的真实位置。两个问题立刻出现：第一，你编译程序时根本不知道运行时会和谁共用内存，两个程序都把数据放在 1000 号地址，后启动的直接把先启动的覆盖了；第二，程序加载位置必须提前约定死，想同时跑两份同一程序都做不到。

虚拟内存（Virtual Memory）的解法很优雅：给每个进程发一套「假的」地址空间，从 0 开始编号，每个进程都以为自己独占整台机器。CPU 执行指令用到地址时，硬件单元 MMU 查页表，把虚拟地址实时翻译成物理地址再访存。翻译发生在硬件层，每条访存指令都过一遍，程序完全无感。

这套机制送来三件礼物。一是隔离：进程 A 的虚拟地址 0x1000 和进程 B 的 0x1000 映射到不同物理页，谁也碰不到谁，一个进程崩溃烧的是自己的空间。二是简化：所有进程的地址空间布局长一个样——低位是代码段和全局数据，堆从数据段后面向高地址生长，栈从高位向低地址生长，编译器和链接器可以按统一布局生成程序。三是「超卖」：程序申请的地址空间可以远大于物理内存，暂时不用的页放在磁盘上（换出），访问到时再调入（缺页），这就是为什么 16 GB 内存的机器能同时跑一堆加起来声称要用 40 GB 的程序。

后端排查问题时这套知识直接可用：看进程内存地图（如 pmap 输出）时，低地址的 r-xp 段是代码，堆上大块匿名内存往往是内存池或泄漏嫌疑犯；服务变慢且 swap 使用率上升，说明冷页在内存和磁盘间来回搬运，本质是物理内存不够用了。

```quiz
- type: single
  question: 进程 A 和进程 B 的代码里都使用了虚拟地址 0x1000，下列说法正确的是哪一项？
  options:
    - 两个地址经各自的页表翻译后，通常映射到不同的物理内存位置
    - 两个进程访问的必然是同一块物理内存，因此可以用来共享数据
    - 后启动的进程 B 会因为地址冲突而无法分配该地址
    - 操作系统会强制进程 B 改用其他虚拟地址避免与 A 重复
  answer: 0
  explain: |-
    选项 0 正确：虚拟地址是每个进程私有的编号，MMU 按各自页表翻译，同样的虚拟地址在两个进程里指向不同的物理页，这正是进程隔离的基础。
    选项 1 错误：两个进程的同一虚拟地址默认互相独立，进程间共享数据必须显式使用共享内存等 IPC 手段，而不是碰巧共用地址。
    选项 2 错误：虚拟地址空间是每进程独立编号的，不存在跨进程的地址冲突，后启动的进程照样有自己的 0x1000。
    选项 3 错误：操作系统不需要也不会做这种调整，因为同一虚拟地址在不同进程本来就指向不同物理页。
- type: sort
  question: 请将 Linux 64 位用户进程地址空间的典型区域，按虚拟地址从低到高排列。
  options:
    - 堆（向高地址增长）
    - 代码段（程序指令）
    - 栈（向低地址增长）
    - 数据段（全局变量与静态变量）
    - 内核空间（地址空间最高处）
  answer: [1, 3, 0, 2, 4]
  explain: |-
    正确顺序是代码段、数据段、堆、栈、内核空间。选项 1（代码段）位于最低处，存放程序指令；选项 3（数据段）紧随其后，存放全局与静态变量；选项 0（堆）从数据段上方开始向高地址生长，new 和 malloc 的对象大多在这里；选项 2（栈）从用户空间顶部附近向低地址生长，存放函数调用帧和局部变量；选项 4（内核空间）占据整个地址空间的最高区域，用户代码无权直接访问。堆和栈之间隔着大片未映射空隙，供两者未来增长使用。
- type: judge
  question: 有了虚拟内存，一个进程申请并使用的地址空间总量可以超过机器的物理内存大小。
  answer: true
  explain: |-
    正确。虚拟内存机制允许把暂时不活跃的页换出到磁盘，进程继续使用更大的地址空间；等访问到被换出的页时触发缺页，内核再把它调回物理内存。代价是换页涉及磁盘 I/O，频繁换页（颠簸）会让性能急剧下降，所以「能用」不等于「随便用」，内存超卖要靠监控 swap 和缺页率来兜底。
```
