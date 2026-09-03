---
id: db-btree-lsm
title: B+ 树 vs LSM 树
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 读多选 B+ 树，写多选 LSM 树，核心是读放大与写放大的权衡
prerequisites: [db-index]
links:
  - id: db-index
    reason: B+ 树的结构与查找细节是对比的前提
  - id: db-wal
    reason: LSM 写入内存前同样要先追加日志防丢
interview:
  q: LSM 树为什么写入快？它的代价是什么？
  points: 写入先进内存表再顺序刷盘，把随机写变成顺序写；代价是读可能要逐层查找多个 SSTable 造成读放大，后台合并还会带来额外写放大
sources:
  - name: 美团技术团队：MySQL索引原理及慢查询优化
    url: https://tech.meituan.com/2014/06/30/mysql-index.html
  - name: 小林coding：图解MySQL
    url: https://www.xiaolincoding.com/mysql/
  - name: 阿里云 PolarDB 数据库内核月报
    url: http://mysql.taobao.org/monthly/
---

## 生活类比

**两种记账习惯**：B+ 树像一位一丝不苟的会计，每笔账立刻誊写进分好类的总账本，任何时候翻账本都一步到位；LSM 树像先抓起手边的便签纸飞快记下每笔流水，攒够一叠再按日期归档到账本里。

类比成立的地方：便签记账（内存写入）几乎零成本、速度飞快；归档（刷盘）是批量动作，还能把同一笔多次修改合并成最终值。

类比失效的地方：归档前想查一笔旧账，得先把几叠便签从头翻一遍——真实账本翻纸条尚且费劲，数据库里"读要查多层"就是读放大（Read Amplification）；而且归档时同一批账目会被反复誊写，磁盘总写入量远超原始数据量，这就是写放大（Write Amplification）。

## 动画分镜

动画先重播 B+ 树"原地改一行"的随机写场景并标出磁盘寻道代价；然后切换到 LSM 视角：数据先涌入内存表的小方块，方块装满后整体滑落为磁盘上有序的一层，随后后台动画演示两层归并去重成一层；最后并排放出两条曲线，一条读延迟、一条写吞吐，形象呈现两者的取舍。

```steps
- title: B+ 树原地改
  desc: 更新要先找到对应数据页，随机写盘是主要开销
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="60" height="34" fill="#fde68a"/><rect x="105" y="60" width="60" height="34" fill="#fca5a5"/><rect x="180" y="60" width="60" height="34" fill="#fde68a"/><rect x="255" y="60" width="45" height="34" fill="#fde68a"/><text x="135" y="82" text-anchor="middle" font-size="12" fill="#b91c1c">改这里</text><text x="160" y="140" text-anchor="middle" font-size="12" fill="#6b7280">页散落磁盘，定位即随机写</text></svg>
- title: 随机写代价
  desc: 机械盘随机 IO 远慢于顺序追加，高并发写入成为瓶颈
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="130" x2="290" y2="130" stroke="#374151" stroke-width="2"/><rect x="50" y="60" width="24" height="70" fill="#fca5a5"/><rect x="120" y="95" width="24" height="35" fill="#fde68a"/><rect x="200" y="40" width="24" height="90" fill="#86efac"/><text x="62" y="50" text-anchor="middle" font-size="12" fill="#b91c1c">随机写慢</text><text x="212" y="30" text-anchor="middle" font-size="12" fill="#166534">顺序写快</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">柱高代表相对速度</text></svg>
- title: 先写内存表
  desc: LSM 把写入先排入内存中的 memtable，随即返回成功
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="40" width="140" height="50" fill="#93c5fd"/><text x="160" y="70" text-anchor="middle" font-size="13" fill="#ffffff">memtable 内存表</text><rect x="120" y="120" width="80" height="30" fill="#86efac"/><text x="160" y="140" text-anchor="middle" font-size="12" fill="#166534">写入飞快</text></svg>
- title: 满了顺序刷盘
  desc: memtable 攒满后整块转成有序的 SSTable 落盘，顺序写
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="20" width="140" height="36" fill="#93c5fd"/><text x="160" y="43" text-anchor="middle" font-size="12" fill="#ffffff">memtable 满</text><line x1="160" y1="60" x2="160" y2="88" stroke="#f59e0b" stroke-width="3"/><polygon points="154,86 160,100 166,86" fill="#f59e0b"/><rect x="70" y="104" width="180" height="34" fill="#fde68a"/><text x="160" y="126" text-anchor="middle" font-size="12">SSTable 有序文件</text><text x="160" y="165" text-anchor="middle" font-size="12" fill="#6b7280">整块顺序落盘，一步到位</text></svg>
- title: 后台分层合并
  desc: 后台把多层 SSTable 归并去重，控制层数并合并重复键
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="30" width="90" height="24" fill="#fde68a"/><rect x="170" y="30" width="90" height="24" fill="#fde68a"/><line x1="105" y1="54" x2="145" y2="76" stroke="#f59e0b" stroke-width="2"/><line x1="215" y1="54" x2="175" y2="76" stroke="#f59e0b" stroke-width="2"/><rect x="115" y="80" width="90" height="24" fill="#86efac"/><text x="160" y="97" text-anchor="middle" font-size="12" fill="#166534">合并去重</text><text x="160" y="140" text-anchor="middle" font-size="12" fill="#6b7280">Compaction 后台持续进行</text></svg>
- title: 读要查多层
  desc: 一个键可能存在于内存表或任何一层，逐层查找即读放大
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="25" width="100" height="22" fill="#93c5fd"/><text x="160" y="41" text-anchor="middle" font-size="12" fill="#ffffff">先查内存表</text><rect x="90" y="65" width="140" height="22" fill="#fde68a"/><text x="160" y="81" text-anchor="middle" font-size="12">再查 L1 层</text><rect x="70" y="105" width="180" height="22" fill="#fde68a"/><text x="160" y="121" text-anchor="middle" font-size="12">再查 L2 层……</text><text x="160" y="158" text-anchor="middle" font-size="12" fill="#b91c1c">最坏要查遍所有层</text></svg>
- title: 选型看负载
  desc: 读多写少选 B+ 树，写吞吐优先选 LSM，没有全能选手
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="130" height="70" fill="#fde68a"/><rect x="170" y="50" width="130" height="70" fill="#93c5fd"/><text x="85" y="80" text-anchor="middle" font-size="13">B+ 树</text><text x="85" y="102" text-anchor="middle" font-size="12">读快写一般</text><text x="235" y="80" text-anchor="middle" font-size="13">LSM 树</text><text x="235" y="102" text-anchor="middle" font-size="12">写快读要查多层</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">按读写比例选存储引擎</text></svg>
```

## 正文讲解

同样是存海量键值数据，为什么 MySQL/InnoDB 用 B+ 树，而 RocksDB、HBase、Cassandra 这类系统用 LSM 树（Log-Structured Merge Tree）？分歧点只有一个：**磁盘最怕什么**。

B+ 树的更新是"原地改"：先按树定位到某个数据页，再改写这一页。页在磁盘上东一块西一块，机械盘上每次改写都要寻道旋转，高并发写入时磁盘疲于奔命。LSM 树反其道而行：写入先进内存中的 memtable（为防宕机丢失，同时追加一份 WAL），攒满后把整块有序数据一次性顺序刷成磁盘上的 SSTable 文件；后台再把多层文件归并去重。它把昂贵的随机写彻底换成了廉价的顺序写，写入吞吐可以高出一个数量级。

代价在另一头。查一个键时，它可能在 memtable 里，也可能在任何一层的 SSTable 里，必须从新到旧逐层找，层数越多读得越慢，这叫读放大；归并时同一份数据被反复读写，磁盘总写入量成倍超过原始数据，这叫写放大。所以选型口诀是看负载：读多写少的业务（用户资料、商品详情）选 B+ 树系；写吞吐压倒一切的场景（日志、监控、消息存储）选 LSM 系。两者没有优劣，只有匹配与否。

```quiz
- type: single
  question: LSM 树写入速度快于 B+ 树的根本原因是什么？
  options:
    - 把随机写变成了先写内存、再批量顺序刷盘的写法
    - LSM 树不占用任何磁盘空间
    - LSM 树不需要为数据建立任何索引
    - B+ 树必须把整张表读入内存才能更新
  answer: 0
  explain: |-
    选项 A 正确：B+ 树原地更新要寻道定位散落的数据页，是随机写；LSM 先写内存 memtable 即返回，满后整块顺序刷成 SSTable，顺序写对磁盘友好得多，这是吞吐优势的来源。
    选项 B 错误：memtable 刷盘后就是磁盘上的 SSTable 文件，数据最终都落盘，磁盘占用甚至因写放大而更高。
    选项 C 错误：SSTable 内部与 memtable 中都有有序结构或稀疏索引支撑查找，查找依赖索引只是形式不同。
    选项 D 错误：B+ 树更新只涉及从根到目标页的少数节点，不需要读入整张表。
- type: scenario
  scenario: |-
    团队要为新业务选数据库：日志网关每秒写入 50 万条埋点，读取主要靠离线批处理每天跑几次全量分析；另一个业务是商品详情页，每秒 3 万次点查、写入仅每秒 200 次。
    团队内部有 InnoDB（B+ 树）与基于 LSM 的 RocksDB 两种候选。
  question: 针对这两个业务，更合理的引擎搭配是哪一项？
  options:
    - 埋点用 LSM 系，商品详情用 B+ 树系
    - 埋点用 B+ 树系，商品详情用 LSM 系
    - 两者都用 B+ 树系，因为它是关系数据库默认
    - 两者都用 LSM 系，因为写入快的引擎读也不会差
  answer: 0
  explain: |-
    选项 A 正确：埋点是典型写密集负载，LSM 把随机写变顺序写，写吞吐优势能完全兑现，而读取走离线批处理对单次读延迟不敏感；商品详情是典型读多点查负载，B+ 树读路径短、无多层查找，读延迟更稳定。
    选项 B 错误：正好颠倒了，写多读少用 B+ 树会让随机写成为瓶颈，读多点查用 LSM 要承受读放大。
    选项 C 错误：默认不代表适配，埋点场景 B+ 树随机写会先撞墙。
    选项 D 错误：LSM 的读要逐层查找多个 SSTable，读性能恰恰是它的短板，"写快的读也不会差"不成立。
- type: code
  question: 用简化模型模拟 LSM 树的写放大：传入总写入条数 writeCount 与 memtable 刷盘阈值 threshold（每攒满 threshold 条触发一次刷盘，不足部分留在内存不刷）。规则为已刷盘的每条数据写磁盘两次（刷盘一次、后台合并再重写一次）。返回磁盘总写入条数。
  entry: diskWriteTotal
  starter: |-
    function diskWriteTotal(writeCount, threshold) {
      // writeCount：总写入条数，如 1050
      // threshold：每次刷盘的条数，如 100
      // 已刷盘条数 = 整除部分的条数；每条写盘两次
      // 返回磁盘总写入条数
    }
  tests:
    - input: [1000, 100]
      expect: 2000
      name: 1000 条全部刷盘，写放大为两倍
    - input: [1050, 100]
      expect: 2000
      name: 剩余 50 条未刷盘不计入
    - input: [99, 100]
      expect: 0
      name: 未达到阈值，尚未刷盘
    - input: [0, 100]
      expect: 0
      name: 无写入则为 0
  solution: |-
    function diskWriteTotal(writeCount, threshold) {
      var flushedUnits = Math.floor(writeCount / threshold);
      var flushedRows = flushedUnits * threshold;
      return flushedRows * 2;
    }
  hint: 先算能凑满几个整批（向下取整），再乘每条数据落盘的次数
```
