---
id: os-page-table
title: 分页、页表与 TLB
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: kernel.org：内存管理官方文档
    url: https://www.kernel.org/doc/html/latest/admin-guide/mm/index.html
  - name: 小林coding：图解系统
    url: https://www.xiaolincoding.com/os/
  - name: GitHub：vllm-project/vllm（PagedAttention 借鉴分页）
    url: https://github.com/vllm-project/vllm
oneLiner: 内存按页切分，页表记录映射，TLB 缓存翻译结果加速访存
prerequisites: [os-virtual-memory]
links:
  - id: os-virtual-memory
    reason: 页表是实现虚拟地址翻译的具体机制
  - id: cache-why
    reason: TLB 就是对地址翻译结果的缓存，与缓存思想一脉相承
interview:
  q: 多级页表为什么省内存？TLB 为什么有效？
  points: 一页通常 4KB；单级页表按全空间建表太浪费；多级页表未用的区域不建下级表；TLB 缓存热点映射命中率极高；缺页异常触发调页
---

## 生活类比

**字典查字与便签**。页表像一本按页码排列的翻译对照表，每访问一次内存都要翻一次——如果每查一个词都从第一页翻起，读书速度会被查字典拖垮。TLB 就是你贴在桌角的便签：最近查过的十几个词直接写在上面，绝大多数时候瞟一眼便签就解决了，不用翻书；便签上没有才去翻字典，顺便把结果补写到便签上。

类比成立之处：便签容量小但命中率高，因为人短期反复用的词很集中，程序访存的局部性同理；便签写满了要擦掉旧的，对应 TLB 满了按策略淘汰。

类比失效之处：便签要手抄会写错，TLB 由硬件维护、与页表自动保持一致，页表更新时相关表项会被自动失效，不存在抄错的问题。

## 动画分镜

分镜设计：先画一条虚拟地址被切成「页号 + 页内偏移」两段；接着页号去查页表得到物理页号，拼上偏移组成物理地址；然后展示单级页表覆盖整个巨大地址空间的浪费，切换成多级页表树状结构，未用分支不建表；最后引入 TLB 小缓存，命中时一步直达，未命中才走完整查表流程。

```steps
- title: 地址切两段
  desc: 虚拟地址拆成页号与页内偏移，页号负责查表偏移原样保留
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="65" width="150" height="40" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="52" y="90" font-size="12" fill="#3730a3">虚拟页号</text>
      <rect x="177" y="65" width="118" height="40" rx="6" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="196" y="90" font-size="12" fill="#065f46">页内偏移</text>
      <text x="76" y="140" font-size="12" fill="#64748b">高位的页号去查表</text>
      <text x="196" y="140" font-size="12" fill="#64748b">偏移直接拼接</text>
    </svg>
- title: 查表得物理页
  desc: 页号在页表中查到物理页号，拼上偏移就是物理地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="80" height="46" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="34" y="88" font-size="12" fill="#3730a3">虚拟页号</text>
      <rect x="120" y="45" width="90" height="76" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="136" y="68" font-size="12" fill="#334155">页表</text>
      <rect x="130" y="78" width="70" height="14" rx="3" fill="#cbd5e1"/>
      <rect x="130" y="96" width="70" height="14" rx="3" fill="#94a3b8"/>
      <rect x="230" y="60" width="76" height="46" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="240" y="88" font-size="12" fill="#92400e">物理页号</text>
      <line x1="102" y1="83" x2="118" y2="83" stroke="#64748b" stroke-width="2" marker-end="url(#ptA)"/>
      <line x1="212" y1="83" x2="228" y2="83" stroke="#64748b" stroke-width="2" marker-end="url(#ptA)"/>
      <defs>
        <marker id="ptA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 单级表太浪费
  desc: 给巨大地址空间建一整张表，绝大部分表项从未被用到
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="35" width="260" height="46" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="58" y="63" font-size="12" fill="#991b1b">单级页表：每个虚拟页都要占一个表项</text>
      <rect x="30" y="95" width="260" height="46" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/>
      <text x="52" y="123" font-size="12" fill="#334155">程序只用了零星几段地址，表却必须建满</text>
      <text x="86" y="166" font-size="12" fill="#64748b">64 位空间下单级表大得离谱</text>
    </svg>
- title: 多级按需建表
  desc: 一级表项指向下级表，没用到的地址区间干脆不建下级表
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="125" y="20" width="70" height="26" rx="6" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>
      <text x="136" y="38" font-size="12" fill="#334155">一级表</text>
      <rect x="40" y="85" width="70" height="26" rx="6" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="48" y="103" font-size="12" fill="#065f46">二级表 A</text>
      <rect x="210" y="85" width="70" height="26" rx="6" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="218" y="103" font-size="12" fill="#065f46">二级表 B</text>
      <rect x="145" y="85" width="50" height="26" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="150" y="103" font-size="12" fill="#991b1b">空缺</text>
      <line x1="145" y1="46" x2="80" y2="83" stroke="#64748b" stroke-width="2" marker-end="url(#ptB)"/>
      <line x1="160" y1="46" x2="168" y2="83" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 3"/>
      <line x1="175" y1="46" x2="240" y2="83" stroke="#64748b" stroke-width="2" marker-end="url(#ptB)"/>
      <text x="66" y="150" font-size="12" fill="#334155">只有用到的区间才建下级表</text>
      <defs>
        <marker id="ptB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: TLB 先查便签
  desc: 翻译前先查 CPU 内的 TLB，命中则一步直达物理地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="70" width="80" height="44" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="36" y="97" font-size="12" fill="#3730a3">虚拟地址</text>
      <rect x="130" y="30" width="90" height="40" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="146" y="55" font-size="12" fill="#854d0e">TLB 命中</text>
      <rect x="130" y="95" width="90" height="40" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="142" y="120" font-size="12" fill="#334155">查多级页表</text>
      <line x1="107" y1="85" x2="128" y2="55" stroke="#eab308" stroke-width="2" marker-end="url(#ptC)"/>
      <line x1="107" y1="100" x2="128" y2="112" stroke="#64748b" stroke-width="2" marker-end="url(#ptC)"/>
      <text x="236" y="86" font-size="12" fill="#334155">物理地址</text>
      <line x1="222" y1="50" x2="252" y2="80" stroke="#eab308" stroke-width="2" marker-end="url(#ptC)"/>
      <line x1="222" y1="115" x2="252" y2="90" stroke="#64748b" stroke-width="2" marker-end="url(#ptC)"/>
      <defs>
        <marker id="ptC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 缺页触发调页
  desc: 页不在物理内存时触发缺页异常，内核从磁盘调入该页
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="90" height="50" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="40" y="90" font-size="12" fill="#065f46">CPU 访问页</text>
      <rect x="140" y="52" width="90" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="150" y="76" font-size="12" fill="#92400e">缺页异常</text>
      <text x="150" y="96" font-size="12" fill="#92400e">页不在内存</text>
      <rect x="245" y="60" width="60" height="50" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="252" y="90" font-size="12" fill="#334155">磁盘调入</text>
      <line x1="122" y1="85" x2="138" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#ptD)"/>
      <line x1="232" y1="85" x2="243" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#ptD)"/>
      <defs>
        <marker id="ptD" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

虚拟内存说「每个进程都有独立地址空间」，但虚拟地址毕竟不是真地址，访问内存前必须完成一次翻译。翻译的依据是页表（Page Table），管理的单位是页（Page）——主流系统一页 4 KB，虚拟内存和物理内存都被切成一页一页，页表记录「虚拟页号对应哪个物理页号」。

麻烦在于表的大小。以 48 位地址空间算，如果用一张单级页表覆盖全部虚拟页，仅表本身就要占用数百 GB——比大多数程序的物理内存还大，这显然荒谬。解法是多级页表：把大表拆成树。一级表的表项指向二级表，二级表再指向三级表；关键在于，某个地址区间根本没被使用时，对应的下级表干脆不建，表项标个空。程序实际只用地址空间的零星几块，树的叶子也只长在这几块上，表的总开销从天文数字降到每进程几 MB 的量级。

但多级又带来新问题：一次翻译可能要查三级、四级表，等于一次访存变成了四五次访存，性能崩了。救场的是 TLB（Translation Lookaside Buffer，地址翻译缓存）——CPU 里专门缓存「最近用过的虚拟页号到物理页号映射」的小型高速缓存。程序访存有很强的局部性：刚访问过的数据、正在顺序遍历的数组，其页映射会反复用到，所以 TLB 命中率通常高达 99% 以上。命中时翻译一步完成；未命中才老老实实走多级查表，并把结果补进 TLB。

还有一个重要分支：查页表时发现目标页根本不在物理内存（被换出或还没加载），硬件触发缺页异常（Page Fault），内核从磁盘把页调进来、更新页表再恢复执行。缺页是正常机制的一部分，COW、mmap 文件读取都靠它实现；但如果进程频繁缺页、内存在磁盘间来回倒腾，就会出现「颠簸」，这是排查服务性能劣化时要重点盯的指标。

> **2026 注记（截至 2026-09）**：分页概念重新成为热门考点——AI 推理框架 vLLM 的 PagedAttention 明确借鉴操作系统分页思想管理 KV Cache：把每个请求的 KV Cache 切成固定大小的块（block），像页表一样按块分配、映射与共享，从而消解显存碎片并支持前缀复用。大模型推理成为主流后端负载后，这道老题有了新语境。

```quiz
- type: single
  question: TLB 能显著加速地址翻译，最主要的原因是哪一项？
  options:
    - 程序访存具有局部性，最近用过的页映射会被反复访问，TLB 命中率因此极高
    - TLB 的容量比内存大得多，可以把整张页表全部装进去
    - TLB 保存的是数据本身，命中后连内存都不用访问了
    - TLB 由操作系统软件查询，比硬件查表更灵活快速
  answer: 0
  explain: |-
    选项 1 正确：程序访存呈现时间局部性和空间局部性（循环、热点数据、顺序遍历），最近翻译过的映射大概率马上还会用到，TLB 虽小但命中率通常超过 99%，绝大多数翻译一步完成。
    选项 2 错误：TLB 是 CPU 内的极小型高速结构，通常只有几百到几千个表项，远小于页表，它的高效靠命中率而不是容量。
    选项 3 错误：TLB 缓存的是「虚拟页号到物理页号的映射关系」，翻译之后仍要按物理地址去内存取真正的数据。
    选项 4 错误：TLB 由硬件自动查询与维护，软件不参与逐条查找，操作系统只在页表变更时做失效等辅助操作。
- type: multi
  question: 关于多级页表，下列说法中正确的有哪些？
  options:
    - 地址空间中未使用的区域可以不建下级页表，从而大幅节省表内存
    - 多级页表让一次翻译可能需要多次访存，TLB 用来弥补这个开销
    - 使用多级页表后，虚拟地址的页内偏移部分在翻译中会被改变
    - 多级页表是一棵树，程序使用的地址稀疏程度决定了树的实际大小
  answer: [0, 1, 3]
  explain: |-
    选项 1 正确：这是多级页表的核心收益，一级表项可以标记「对应的下级表不存在」，没人用的地址区间完全不占下级表空间。
    选项 2 正确：查一棵多级表可能要逐级访存多次，TLB 缓存热点映射，让多数翻译不用走完整流程。
    选项 3 错误：页内偏移在翻译过程中原样保留，直接拼接到物理页号后面，页内偏移本身不会被翻译或改变。
    选项 4 正确：多级页表本质是一棵树，程序用到的地址区间越稀疏，实际建立的下级表越少，开销与使用模式相关。
- type: scenario
  scenario: |-
    某数据分析服务有两种负载：负载甲按顺序遍历几个 GB 的大数组做求和；负载乙沿着一条随机指针链反复跳转访问。两种负载的数据总量相同。上线后发现负载乙的 CPU 时间明显更长，且表现随机器更换（TLB 与缓存大小不同）波动很大。
  question: 对负载乙更慢、且波动更大的解释，哪一项最准确？
  options:
    - 负载乙计算量大，CPU 主频不够，与内存子系统无关
    - 随机跳转访存缺乏局部性，TLB 与 CPU 缓存命中率都低，既要多级查表又常缺页缓存，且对硬件参数敏感
    - 负载乙的数组太大导致页表装不下，操作系统拒绝了部分映射
    - 随机跳转让时钟中断更频繁，上下文切换变多拖慢了负载
  answer: 1
  explain: |-
    选项 1 错误：两种负载数据量与计算量相当，差异不在计算本身；题干强调随机器 TLB 与缓存大小波动，恰恰说明瓶颈在内存子系统。
    选项 2 正确：顺序遍历对 TLB 和 CPU 缓存都友好，一页 4KB 内的数据连续命中；随机跳转每访问一个节点都可能落在不同页上，TLB 反复未命中要走多级页表查表，CPU 缓存也反复失效，甚至可能触发缺页从内存重新取数，整体访存成本成倍上升，而硬件的 TLB 与缓存容量差异会直接放大或缩小这部分成本。
    选项 3 错误：页表放在内存中按需建立，不存在「装不下就拒绝映射」，虚拟内存的容量限制来自地址位数与磁盘交换空间。
    选项 4 错误：时钟中断频率由内核配置决定，与访存模式无关，随机跳转不会让上下文切换变多。
- type: code
  question: 请模拟固定容量内存的先进先出（FIFO）页面置换，统计缺页次数。
  entry: pageFaults
  starter: |-
    function pageFaults(pages, capacity) {
      // pages 是按访问顺序排列的页编号数组
      // capacity 是物理内存能同时容纳的页数
      // 访问的页已在内存中则命中，不产生缺页
      // 未命中则发生一次缺页，若内存已满，淘汰最早进入的页再装入新页
      // 返回总缺页次数
      // 示例：pageFaults([1, 2, 1], 2) 返回 2
    }
  tests:
    - input: [[1, 2, 3, 1, 2, 3], 2]
      expect: 6
      name: 容量不足时每次都缺页
    - input: [[1, 2, 3, 1, 2, 3], 3]
      expect: 3
      name: 容量足够时只首次缺页
    - input: [[5, 4, 3, 4, 5], 2]
      expect: 4
      name: 命中可避免缺页
    - input: [[7], 1]
      expect: 1
      name: 单页单次访问
  solution: |-
    function pageFaults(pages, capacity) {
      const memory = [];
      let faults = 0;
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        if (memory.indexOf(page) === -1) {
          faults = faults + 1;
          if (memory.length >= capacity) {
            memory.shift();
          }
          memory.push(page);
        }
      }
      return faults;
    }
  hint: 用数组按进入顺序保存内存中的页，indexOf 判断命中，满员时 shift 掉最早的。
```
