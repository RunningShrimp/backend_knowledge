---
id: os-memory-alloc
title: 内存分配器与内存池
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: 掘金：后端面试必看 Linux 高频面试题
    url: https://juejin.cn/post/7629679767084040243
  - name: kernel.org：内存管理官方文档
    url: https://www.kernel.org/doc/html/latest/admin-guide/mm/index.html
  - name: 小林coding：图解系统
    url: https://www.xiaolincoding.com/os/
oneLiner: 用户态的 malloc free 与内存池在内核之上二次管理内存
prerequisites: [os-virtual-memory]
links:
  - id: os-virtual-memory
    reason: 分配器申请的大块内存最终来自内核的虚拟内存机制
  - id: os-oom
    reason: 分配器行为影响进程内存占用，是排查 OOM 的基础
interview:
  q: malloc 的内存从哪里来？为什么高并发服务常用内存池？
  points: 小块由分配器在用户态切分空闲块；堆顶不够走 brk，大块走 mmap；free 归还分配器而非内核；内存池预分配减少系统调用与碎片
---

## 生活类比

**公司行政领文具 vs 员工随手取用**。内核是总仓库，进货一次手续繁琐（系统调用、上下文切换），仓库管理员还只按整箱发货（按页分配）。公司行政（内存分配器）一次进一大批货回来，员工（程序）要一支笔（几十字节的对象）直接找行政领，几秒钟搞定；用完的笔交回行政的柜子（free 归还分配器），行政留着发给下一个人，不必退回仓库。内存池则是行政提前按部门备好一格格文具盒，谁要直接拿格子里的，连挑选拼凑都省了。

类比成立之处：批量进货摊薄单次成本，对应减少系统调用；行政柜子里的笔再多，仓库看来只发过一整批，对应 RSS 与申请行为的差异。

类比失效之处：文具规格统一，内存请求大小却千差万别，分配器要费心把大块切成小块、防止越切越碎（碎片问题），行政不需要做拼图。

## 动画分镜

分镜设计：先画进程调用 malloc 申请 32 字节，分配器在用户态空闲链表里找到合适空闲块切出一角；空闲块不够时分配器向内核发起 brk 扩堆或 mmap 映射新区域；随后演示 free 只把块挂回空闲链表、并不缩小进程内存；接着展示反复分配释放留下细碎空洞导致碎片；最后内存池启动时一次性圈一大块地，自己划格管理。

```steps
- title: malloc 要小块
  desc: 程序申请几十字节的小对象，频率极高
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="90" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="42" y="90" font-size="12" fill="#1e3a8a">业务代码</text>
      <rect x="160" y="52" width="130" height="66" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="188" y="80" font-size="12" fill="#334155">malloc 请求</text>
      <text x="176" y="102" font-size="12" fill="#334155">32 字节小对象</text>
      <line x1="122" y1="85" x2="158" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#maA)"/>
      <defs>
        <marker id="maA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 分配器内部切
  desc: 优先在用户态空闲链表中找到合适空闲块切出，不走内核
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="260" height="56" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="44" y="50" font-size="12" fill="#334155">分配器持有的空闲内存</text>
      <rect x="44" y="74" width="60" height="28" rx="4" fill="#bfdbfe" stroke="#3b82f6"/>
      <text x="50" y="93" font-size="12" fill="#1e3a8a">切出32B</text>
      <rect x="112" y="74" width="80" height="28" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
      <text x="120" y="93" font-size="12" fill="#475569">剩余空闲</text>
      <rect x="200" y="74" width="76" height="28" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
      <text x="212" y="93" font-size="12" fill="#475569">空闲</text>
      <text x="66" y="150" font-size="12" fill="#64748b">用户态完成，无系统调用开销</text>
    </svg>
- title: 不够找内核
  desc: 空闲块不足时小块走 brk 扩堆，大块直接 mmap 映射
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="90" height="50" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="30" y="90" font-size="12" fill="#334155">分配器缺货</text>
      <rect x="150" y="30" width="140" height="34" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="162" y="52" font-size="12" fill="#92400e">brk 扩展堆顶（小块）</text>
      <rect x="150" y="100" width="140" height="34" rx="6" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="162" y="122" font-size="12" fill="#065f46">mmap 映射（大块）</text>
      <line x1="112" y1="80" x2="148" y2="52" stroke="#64748b" stroke-width="2" marker-end="url(#maB)"/>
      <line x1="112" y1="92" x2="148" y2="114" stroke="#64748b" stroke-width="2" marker-end="url(#maB)"/>
      <defs>
        <marker id="maB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: free 只记账
  desc: 释放把块挂回分配器空闲链表，通常并不立即归还内核
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="55" width="120" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="52" y="80" font-size="12" fill="#991b1b">free 释放</text>
      <text x="46" y="100" font-size="12" fill="#991b1b">块标记可复用</text>
      <rect x="190" y="55" width="110" height="60" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="204" y="80" font-size="12" fill="#334155">空闲链表</text>
      <text x="204" y="100" font-size="12" fill="#334155">等待下次分配</text>
      <line x1="152" y1="85" x2="188" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#maC)"/>
      <text x="76" y="150" font-size="12" fill="#64748b">进程 RSS 不会立刻下降</text>
      <defs>
        <marker id="maC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 碎片悄悄堆积
  desc: 反复切分释放后，空闲内存被切成无法利用的小块
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="55" width="260" height="60" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <rect x="42" y="70" width="34" height="30" rx="4" fill="#fecaca" stroke="#ef4444"/>
      <rect x="82" y="70" width="30" height="30" rx="4" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="118" y="70" width="26" height="30" rx="4" fill="#fecaca" stroke="#ef4444"/>
      <rect x="150" y="70" width="52" height="30" rx="4" fill="#bbf7d0" stroke="#10b981"/>
      <rect x="208" y="70" width="30" height="30" rx="4" fill="#fecaca" stroke="#ef4444"/>
      <rect x="244" y="70" width="34" height="30" rx="4" fill="#bbf7d0" stroke="#10b981"/>
      <text x="60" y="150" font-size="12" fill="#334155">红色碎片加起来不小却个个太小</text>
    </svg>
- title: 内存池预分配
  desc: 启动时一次圈一大块，按固定格子自产自销高效分配
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="45" width="260" height="76" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="108" y="38" font-size="12" fill="#065f46">一次性向内核申请的大块</text>
      <line x1="95" y1="45" x2="95" y2="121" stroke="#10b981" stroke-width="2"/>
      <line x1="160" y1="45" x2="160" y2="121" stroke="#10b981" stroke-width="2"/>
      <line x1="225" y1="45" x2="225" y2="121" stroke="#10b981" stroke-width="2"/>
      <text x="42" y="88" font-size="12" fill="#065f46">格子1</text>
      <text x="108" y="88" font-size="12" fill="#065f46">格子2</text>
      <text x="172" y="88" font-size="12" fill="#065f46">格子3</text>
      <text x="236" y="88" font-size="12" fill="#065f46">格子4</text>
      <text x="76" y="156" font-size="12" fill="#334155">分配归还都是指针搬移，极快</text>
    </svg>
```

## 正文讲解

后端服务每秒要创建成千上万个对象：请求上下文、临时缓冲、JSON 解析节点。如果每次 malloc 都去内核申请，代价是难以承受的——系统调用加上下文切换动辄微秒级，而内核最小只按页（4 KB）发放，你要 32 字节它也给一整页。于是在内核之上还有一层「二道贩子」：内存分配器（Allocator），如 Linux 默认的 ptmalloc、性能更陡的 jemalloc 与 tcmalloc。

分配器的分工是：真正缺货时才向内核批量进货——小块内存不够就通过 brk 扩展堆顶，超过阈值的大块直接 mmap 映射新区域；平时程序要内存，分配器从自己囤的空闲块里切一块出来，纯用户态操作，快到纳秒级。相应地，free 通常只是把块挂回空闲链表记账，并不马上还给内核，下次分配直接复用。这就解释了一个排查时的经典困惑：服务刚释放了海量对象，进程 RSS（常驻内存）却不下降——内存还在分配器手里，不等于泄漏，但要看趋势判断。

这套机制带来两个坑。一是碎片：大小不一的请求反复分配释放，空闲内存被切成东一块西一块的「豆腐渣」，总量够却拼不出一个连续大块，申请大内存失败。二是伪泄漏：分配器囤货囤得太多，进程内存居高不下。业界对策就是内存池（Memory Pool）：启动或初始化时一次性向内核要一大块，按对象大小切好格子，之后分配归还只是移动指针或链表节点。它把系统调用次数压到几乎为零，同规格对象各回各的格子也从根上缓解碎片，Netty 的 ByteBuf 池、数据库的 buffer pool、各语言运行时的对象池，都是这个思路。

```quiz
- type: single
  question: 程序调用 malloc 申请一块 32 字节的小内存，下列说法最准确的是哪一项？
  options:
    - 通常由用户态分配器从已持有的空闲块中切出，不发生系统调用
    - 每次都触发一次 brk 系统调用向内核申请 32 字节
    - 内核直接把物理内存的某个地址返回给程序使用
    - malloc 必须先清零整块内存，因此耗时与内存总量成正比
  answer: 0
  explain: |-
    选项 1 正确：分配器平时批量向内核拿内存囤着，普通小请求直接在用户态的空闲链表或 bins 里完成切分，没有系统调用开销，这正是 malloc 快的原因。
    选项 2 错误：只有分配器自己缺货时才会用 brk 或 mmap 向内核补货，而且内核按页发放，不存在按 32 字节的粒度申请。
    选项 3 错误：程序拿到的是虚拟地址，由 MMU 负责翻译，内核从不会把物理地址直接交给用户程序。
    选项 4 错误：malloc 本身一般不做清零，清零是 calloc 的语义或操作系统出于安全在页首次映射时按页处理，与申请字节数没有直接的正比关系。
- type: judge
  question: 程序调用 free 释放内存后，操作系统进程的常驻内存（RSS）通常会立刻下降。
  answer: false
  explain: |-
    错误。free 的常规行为是把内存块挂回分配器的空闲链表供后续复用，并不立刻通过 brk 缩小堆或解除 mmap，进程的 RSS 往往维持不变。这不代表泄漏：只要分配器持有的量在业务高峰水位内波动就是正常的。只有分配器主动归还（如大块 mmap 区域被解除映射，或满足特定归还阈值）时 RSS 才会下降。
- type: scenario
  scenario: |-
    一个网关服务 QPS 峰值 5 万，每个请求生命周期极短，处理中会分配释放几十个大小不一的小对象。压测发现 CPU 占用偏高，火焰图上 malloc 和 free 占了 8% 的采样，运行数小时后进程 RSS 稳定在高位且偶发大块分配失败。
  question: 最合理的优化方向是哪一项？
  options:
    - 直接调大机器内存，RSS 高就说明内存不够用了
    - 引入对象池或切换到 tcmalloc、jemalloc 等分配器，减少系统调用与碎片，并复用固定规格对象
    - 把所有小对象合并成一个巨大的全局数组手动管理下标
    - 在代码里手动调用内存收缩接口，每次请求结束都把内存还给内核
  answer: 1
  explain: |-
    选项 1 错误：RSS 稳定在高位是分配器囤货的正常表现，不是内存不足；malloc 和 free 占 CPU 才是核心症状，加内存解决不了 CPU 消耗与碎片问题。
    选项 2 正确：短命小对象高频分配正是分配器开销与碎片的典型来源。对象池把同规格对象的分配归还变成指针操作；tcmalloc、jemalloc 按尺寸分级缓存并减少锁竞争，都能显著降低这两项开销；大块偶发分配失败则指向碎片，分级分配器对此同样有效。
    选项 3 错误：全局数组无法承载大小不一的生命周期各异的对象，还要自己处理越界与并发，是倒退回手写分配器且更容易出错。
    选项 4 错误：频繁把内存还给内核再要回来会重新引入系统调用与缺页开销，正是性能问题的放大器；内存归还应当由分配器按水位策略自行决定。
- type: code
  question: 请模拟「最佳适应」策略的内存分配器，返回每次申请是否成功。
  entry: bestFitAllocate
  starter: |-
    function bestFitAllocate(freeBlocks, requests) {
      // freeBlocks 是初始空闲块大小数组，如 [100, 60, 30]
      // requests 是依次到来的申请大小数组
      // 每次申请选择能装下它的「最小」空闲块，切走需要的部分
      // 被切的块保留剩余大小继续可用；没有任何块装得下则本次失败跳过
      // 返回每次申请是否成功的布尔数组
    }
  tests:
    - input: [[100, 20], [90, 15, 15]]
      expect: [true, true, false]
      name: 剩余过小导致最终失败
    - input: [[50], [50, 1]]
      expect: [true, false]
      name: 整块用尽后无法分配
    - input: [[100, 60, 30], [30, 25, 10]]
      expect: [true, true, true]
      name: 优先选择最小合适块
    - input: [[80], [10, 75, 10]]
      expect: [true, false, true]
      name: 装不下时失败后剩余可继续使用
  solution: |-
    function bestFitAllocate(freeBlocks, requests) {
      const blocks = freeBlocks.slice();
      const results = [];
      for (let i = 0; i < requests.length; i++) {
        const need = requests[i];
        let best = -1;
        for (let j = 0; j < blocks.length; j++) {
          if (blocks[j] >= need) {
            if (best === -1 || blocks[j] < blocks[best]) {
              best = j;
            }
          }
        }
        if (best === -1) {
          results.push(false);
        } else {
          blocks[best] = blocks[best] - need;
          results.push(true);
        }
      }
      return results;
    }
  hint: 每次遍历所有空闲块，记录「装得下且最小」的那一块的下标，切完后把剩余大小写回。
```
