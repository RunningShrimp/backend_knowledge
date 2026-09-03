---
id: os-fork
title: fork 与写时复制
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: man7.org：fork(2) 手册页
    url: https://man7.org/linux/man-pages/man2/fork.2.html
  - name: 小林coding：图解系统
    url: https://www.xiaolincoding.com/os/
  - name: 掘金：2.5w 字操作系统面试题
    url: https://juejin.cn/post/6934500044057870350
oneLiner: 创建子进程时先共用父进程内存页，写入时才真正复制
prerequisites: [os-process-thread]
links:
  - id: os-virtual-memory
    reason: 写时复制依赖虚拟内存的页表机制才能实现
  - id: os-page-table
    reason: 页标记只读与缺页异常是写时复制的实现细节
interview:
  q: fork 之后父子进程的关系是什么？写时复制解决了什么问题？
  points: fork 一次调用两次返回；子进程复制页表而非内存；页面标只读，写触发缺页才复制；fork 加 exec 场景 COW 避免无用拷贝
---

## 生活类比

**双胞胎合租一套房，各买各的家具才分家**。fork 相当于复制了一份「房屋布局图」（页表），但两兄弟仍然住在同一套房子里（共享同一批物理内存页）；房东在图上注明所有家具「只许看不许动」（页标记只读）。谁真想改装某件家具，比如把旧沙发换成新的，房东才去仓库调一张一模一样的沙发给他（触发缺页，复制该页），从此这件家具归他私有，兄弟那件不受影响。

类比成立之处：复制布局图很便宜，复制整套家具很贵，对应复制页表远快于复制全部内存；只有真正动手写的页才会产生复制成本。

类比失效之处：房东复制家具需要时间，而内核复制一个 4KB 页通常在微秒级完成；另外现实中房子面积有限，物理内存不够时内核还有换页和回收手段。

## 动画分镜

分镜设计：先画父进程方框内一排内存页，调用 fork 后克隆出一个子进程，两方之间用多条细线连向同一排物理页，标注「只复制页表」；接着每个物理页盖上一枚「只读」印章；然后子进程对某页发起写入，页面弹出「缺页异常」提示框，内核复制出新页交给写者；最后两排页各自独立，其余未写的页仍共享。

```steps
- title: fork 双返回
  desc: 父进程里返回子进程 PID，子进程里返回 0，各走各的分支
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="55" width="110" height="60" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="42" y="80" font-size="13" fill="#1e3a8a">父进程</text>
      <text x="30" y="102" font-size="12" fill="#334155">返回子进程 PID</text>
      <rect x="190" y="55" width="110" height="60" rx="10" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="212" y="80" font-size="13" fill="#065f46">子进程</text>
      <text x="212" y="102" font-size="12" fill="#334155">返回 0</text>
      <line x1="132" y1="85" x2="188" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#fkA)"/>
      <text x="140" y="72" font-size="12" fill="#64748b">fork</text>
      <defs>
        <marker id="fkA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 只复制页表
  desc: 子进程拿到页表副本，页表项仍指向父进程那批物理页
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="30" width="100" height="120" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="40" y="52" font-size="12" fill="#1e3a8a">父进程页表</text>
      <rect x="200" y="30" width="100" height="120" rx="10" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="220" y="52" font-size="12" fill="#065f46">子进程页表</text>
      <rect x="130" y="70" width="60" height="44" rx="6" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="136" y="96" font-size="12" fill="#92400e">物理页</text>
      <line x1="120" y1="90" x2="128" y2="90" stroke="#3b82f6" stroke-width="2" marker-end="url(#fkB)"/>
      <line x1="198" y1="90" x2="192" y2="90" stroke="#10b981" stroke-width="2" marker-end="url(#fkB)"/>
      <text x="106" y="166" font-size="12" fill="#64748b">两张表指向同一批页</text>
      <defs>
        <marker id="fkB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 页面标只读
  desc: 父子双方的数据页都被硬件标记为只读，写入会被拦截
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="40" y="60" width="70" height="50" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="50" y="90" font-size="12" fill="#991b1b">页 只读</text>
      <rect x="130" y="60" width="70" height="50" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="140" y="90" font-size="12" fill="#991b1b">页 只读</text>
      <rect x="220" y="60" width="70" height="50" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="230" y="90" font-size="12" fill="#991b1b">页 只读</text>
      <text x="86" y="150" font-size="12" fill="#334155">fork 后所有数据页暂时只读</text>
    </svg>
- title: 写入触发缺页
  desc: 子进程写某页触发缺页异常，控制权交给内核处理
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="80" height="46" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="42" y="88" font-size="12" fill="#065f46">子进程写</text>
      <rect x="130" y="52" width="90" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="140" y="76" font-size="12" fill="#92400e">缺页异常</text>
      <text x="140" y="96" font-size="12" fill="#92400e">页被标只读</text>
      <line x1="112" y1="83" x2="128" y2="83" stroke="#64748b" stroke-width="2" marker-end="url(#fkC)"/>
      <text x="236" y="90" font-size="12" fill="#334155">内核介入</text>
      <line x1="222" y1="83" x2="234" y2="83" stroke="#64748b" stroke-width="2" marker-end="url(#fkC)"/>
      <defs>
        <marker id="fkC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 复制这一页
  desc: 内核只为被写的这一页分配新物理页并拷贝内容
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="45" width="90" height="40" rx="6" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="40" y="70" font-size="12" fill="#92400e">原页（父）</text>
      <line x1="122" y1="65" x2="178" y2="65" stroke="#10b981" stroke-width="2" marker-end="url(#fkD)"/>
      <text x="128" y="52" font-size="12" fill="#065f46">复制</text>
      <rect x="182" y="45" width="90" height="40" rx="6" fill="#bbf7d0" stroke="#10b981" stroke-width="2"/>
      <text x="192" y="70" font-size="12" fill="#065f46">新页（子）</text>
      <text x="72" y="130" font-size="12" fill="#334155">其余未写的页依然共享不复制</text>
      <defs>
        <marker id="fkD" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: 此后各自独立
  desc: 写者持有私有副本继续执行，另一方的数据不受影响
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="45" width="120" height="80" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="50" y="75" font-size="13" fill="#1e3a8a">父进程</text>
      <text x="42" y="102" font-size="12" fill="#334155">旧数据原样保留</text>
      <rect x="180" y="45" width="120" height="80" rx="10" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="205" y="75" font-size="13" fill="#065f46">子进程</text>
      <text x="197" y="102" font-size="12" fill="#334155">写过的页是私有副本</text>
    </svg>
```

## 正文讲解

在 Linux 里创建一个新进程，最常见的姿势不是「从零组装」，而是调用 fork 把当前进程复制一份。fork 有个著名的行为：一次调用，两次返回——父进程里返回子进程的 PID，子进程里返回 0，代码用返回值区分自己是谁，走不同的分支。

直觉上「复制进程」应该把父进程几个 G 的内存全部拷贝一遍，这既慢又浪费。实际靠写时复制（COW，Copy-On-Write）化解：fork 只复制页表，让父子进程的虚拟页暂时指向同一批物理页，同时把这些页标记为只读。只要双方都在「读」，就什么都没发生，开销几乎为零；一旦某一方写入，硬件发现页是只读的，触发缺页异常，内核这才分配一个新物理页、把内容拷贝过去，让写者持有私有副本。复制被推迟到「真的要写」的那一刻，而且精确到单个页。

这个机制最经典的工程应用是 Redis 生成 RDB 快照：主进程 fork 一个子进程，子进程遍历内存写快照文件，主进程继续对外服务。因为 COW，fork 瞬间完成，两边平时读同一份内存；只有主进程后续修改过的页才会被复制。由此带来一个必须理解的运维风险——如果 fork 之后主进程还在疯狂写入大量 key，被复制的页会越来越多，内存占用可能显著上涨，严重时触发 OOM。这就是为什么大实例做 RDB 时要控制写入速率、预留内存余量。

另一个常见组合是 fork 加 exec：shell 执行命令时先 fork 再让子进程立刻 exec 加载新程序。因为新程序会整个换掉地址空间，复制父进程内存本来就没意义，COW 让这份「注定被丢弃」的拷贝成本几乎为零，fork 才敢被如此大量地使用。

```quiz
- type: single
  question: 在父进程中调用 fork 成功后，关于返回值的说法正确的是哪一项？
  options:
    - 父进程中 fork 返回子进程的 PID，子进程中 fork 返回 0
    - 父进程中 fork 返回 0，子进程中 fork 返回父进程的 PID
    - 父子进程中 fork 都返回 0，用全局变量区分身份
    - fork 只在父进程中返回一次，子进程是复制出来的不存在返回值
  answer: 0
  explain: |-
    选项 1 正确：fork 实现了「一次调用两次返回」，父进程拿到新创建子进程的 PID 便于管理它，子进程拿 0 表示自己是孩子，需要父进程 PID 时可调用相应系统接口获取。代码通常写成 if (pid == 0) 走子进程逻辑，else 走父进程逻辑。
    选项 2 错误：把两个返回值说反了。
    选项 3 错误：fork 之后父子进程的内存是各自独立的（写时复制），不存在能用来传递身份信息的共享全局变量。
    选项 4 错误：fork 的核心特征就是从同一段代码的两个执行流中各自返回一次，子进程同样会从 fork 调用处返回。
- type: judge
  question: fork 返回之后，子进程把某个全局变量改成 100，父进程随后读取这个变量，读到的仍然是旧值。
  answer: true
  explain: |-
    正确。fork 之后父子进程是两个独立进程，地址空间相互隔离。子进程修改变量会触发写时复制，它写的是自己的私有物理页副本，父进程的页丝毫未变，读到的自然还是旧值。父子进程若真要传数据，必须使用进程间通信手段如管道、共享内存等。
- type: scenario
  scenario: |-
    某缓存服务内存占用 20 GB，定时任务通过 fork 子进程生成内存快照落盘。某天运营活动期间写入 QPS 暴涨，快照生成期间监控发现该服务内存持续攀升接近物理内存上限，最终进程被系统杀掉。
  question: 对这一现象的解释与缓解措施，哪一项最准确？
  options:
    - fork 本身复制了全部 20 GB 内存导致翻倍，应改用线程代替子进程
    - 写时复制让主进程后续修改过的页不断被复制，写入越多内存涨得越快，应控制写入速率并预留内存余量
    - 子进程写快照文件占满了磁盘，导致内存被耗尽，应扩容磁盘
    - 主进程和子进程同时读同一块内存产生了冲突，应给内存加互斥锁
  answer: 1
  explain: |-
    选项 1 错误：fork 借助写时复制只复制页表，并不会立刻复制全部内存，否则快照功能早就不可用了；换成线程也解决不了快照需要一致视图的问题。
    选项 2 正确：fork 后父子共享只读页，主进程每修改一个页就触发一次该页的复制，写入量越大被复制的页越多，内存占用从 20 GB 向上攀爬；活动期写入暴涨放大了这个效应。缓解手段包括错峰生成快照、控制写入速率、预留足够内存余量，或改用更省内存的持久化方案。
    选项 3 错误：写磁盘占用的是磁盘空间，与进程内存被杀没有直接因果关系，题干中触发的是内存上限。
    选项 4 错误：写时复制机制下父子进程读到的是各自的视图，不存在数据竞争问题，加锁既无必要也无处可加（两进程地址空间独立）。
- type: code
  question: 请模拟写时复制的物理页计数：子进程依次写若干页，返回最终物理页总数。
  entry: simulateCow
  starter: |-
    function simulateCow(totalPages, childWrites) {
      // totalPages 是 fork 时父子共享的物理页总数，页编号从 0 到 totalPages-1
      // childWrites 是子进程依次尝试写入的页编号数组
      // 每个页第一次被子进程写入时触发一次写时复制，物理页总数加一
      // 同一页无论被写多少次，只在第一次触发复制
      // 返回最终物理页总数
    }
  tests:
    - input: [8, [0, 1, 0, 2]]
      expect: 11
      name: 重复写同一页只复制一次
    - input: [4, []]
      expect: 4
      name: 不写则不发生任何复制
    - input: [3, [2, 2, 2]]
      expect: 4
      name: 同一页写三次只复制一次
    - input: [5, [4, 4, 3]]
      expect: 7
      name: 两个不同页分别复制
  solution: |-
    function simulateCow(totalPages, childWrites) {
      const copied = {};
      let count = totalPages;
      for (let i = 0; i < childWrites.length; i++) {
        const page = childWrites[i];
        if (copied[page] !== true) {
          copied[page] = true;
          count = count + 1;
        }
      }
      return count;
    }
  hint: 用一个对象记录哪些页已经复制过，首次写入时计数加一。
```
