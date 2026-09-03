---
id: db-cloudnative
title: 云原生数据库与存算分离
module: 03-数据库与存储
level: L2
hot2026: true
oneLiner: 计算与存储分开部署，弹性按需扩缩
prerequisites: [db-replication, dist-consistent-hash]
links:
  - id: db-replication
    reason: 一写多读的读节点本质是复制体系
  - id: dist-consistent-hash
    reason: 共享存储层的数据分布与扩容思想与之同源
  - id: db-newsql
    reason: HTAP 混合负载与分布式形态的关系在那一课展开
interview:
  q: 存算分离解决了什么问题？
  points: 弹性扩缩不搬数据；存储多副本高可用；计算层无状态快速漂移；代价是网络 IO 与缓存命中率
sources:
  - name: 阿里云 PolarDB 产品简介
    url: https://www.alibabacloud.com/help/zh/polardb/product-introduction
  - name: TiDB 版本规则文档
    url: https://docs.pingcap.com/zh/tidb/stable/versioning/
  - name: 阿里云 PolarDB 数据库内核月报
    url: http://mysql.taobao.org/monthly/
---

## 生活类比

**存算分离像中央厨房替代每个门店的自建后厨**。传统主从复制像每家分店都带一间完整后厨：开新店要把锅碗瓢盆、半成品全套搬齐（加节点要全量拷贝数据），扩店慢、成本高。存算分离是中央厨房模式：门店只留出餐台与保温柜（计算节点无状态、只持缓存），食材由中央厨房统一供应（共享分布式存储）——新开一家店只需摆好桌椅接上配送（分钟级挂载新节点），客流暴涨就临时加人手，客流回落就遣散（秒级弹性、按量付费）。

类比成立的地方：门店越多不占更多厨房，出餐台坏了换一间即可继续营业（计算故障快速漂移）。类比失效的地方：出餐台到中央厨房多了一段配送路程（网络 IO），高峰期保温柜命中率（缓存命中率）直接决定出餐速度——这是分离后必须经营的新成本。

## 动画分镜

动画从三个紧挨着的"计算加本地盘"盒子开始，每个盒子都塞满同一份数据，加一个盒子就要推着一车数据全量复制；随后一双手把盒子里的存储抽出来，落到下方一条共享分布式存储带上（带三个副本），上方只剩轻飘飘的计算节点；一根虚线连出第四个新节点，标注"分钟级挂载、不搬数据"；最后弹性刻度尺来回伸缩，展示升配与缩容，字幕点出网络一跳的代价。

```steps
- title: 传统主从的束缚
  desc: 每个节点本地盘各存全量数据，加节点就是一次全量复制
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="80" height="80" fill="#86efac"/><text x="60" y="70" text-anchor="middle" font-size="12">主节点</text><text x="60" y="95" text-anchor="middle" font-size="12">本地盘全量</text><rect x="120" y="40" width="80" height="80" fill="#fde68a"/><text x="160" y="70" text-anchor="middle" font-size="12">从库 A</text><text x="160" y="95" text-anchor="middle" font-size="12">本地盘全量</text><rect x="220" y="40" width="80" height="80" fill="#fde68a"/><text x="260" y="70" text-anchor="middle" font-size="12">从库 B</text><text x="260" y="95" text-anchor="middle" font-size="12">本地盘全量</text><text x="160" y="155" text-anchor="middle" font-size="12" fill="#6b7280">数据被复制成多份，扩容要搬数据</text></svg>
- title: 存算分离
  desc: 计算节点无状态化，数据收敛到共享分布式存储层
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="80" height="36" fill="#86efac"/><text x="60" y="53" text-anchor="middle" font-size="12">计算节点</text><rect x="120" y="30" width="80" height="36" fill="#86efac"/><text x="160" y="53" text-anchor="middle" font-size="12">计算节点</text><rect x="220" y="30" width="80" height="36" fill="#86efac"/><text x="260" y="53" text-anchor="middle" font-size="12">计算节点</text><line x1="60" y1="66" x2="140" y2="110" stroke="#374151" stroke-width="2"/><line x1="160" y1="66" x2="160" y2="110" stroke="#374151" stroke-width="2"/><line x1="260" y1="66" x2="180" y2="110" stroke="#374151" stroke-width="2"/><rect x="30" y="112" width="260" height="34" fill="#93c5fd"/><text x="160" y="134" text-anchor="middle" font-size="12" fill="#ffffff">共享分布式存储（多副本）</text><text x="160" y="168" text-anchor="middle" font-size="12" fill="#6b7280">数据只此一份，计算随便加</text></svg>
- title: 一写多读
  desc: 主节点负责写，读节点共享同一份存储页，挂载不必搬数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="30" width="110" height="34" fill="#16a34a"/><text x="85" y="52" text-anchor="middle" font-size="12" fill="#ffffff">主节点（写）</text><rect x="180" y="20" width="110" height="30" fill="#fde68a"/><text x="235" y="40" text-anchor="middle" font-size="12">读节点 1</text><rect x="180" y="60" width="110" height="30" fill="#fde68a"/><text x="235" y="80" text-anchor="middle" font-size="12">读节点 2（新挂载）</text><rect x="55" y="120" width="210" height="30" fill="#93c5fd"/><text x="160" y="140" text-anchor="middle" font-size="12" fill="#ffffff">共享存储：同一份数据页</text><line x1="85" y1="64" x2="120" y2="118" stroke="#374151" stroke-width="2"/><line x1="235" y1="90" x2="210" y2="118" stroke="#374151" stroke-width="2"/><text x="160" y="168" text-anchor="middle" font-size="12" fill="#6b7280">新节点分钟级就绪</text></svg>
- title: 秒级弹性
  desc: 计算规格独立升降配，Serverless 按用量计费
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="40" y1="130" x2="290" y2="130" stroke="#374151" stroke-width="2"/><rect x="60" y="90" width="40" height="40" fill="#fde68a"/><text x="80" y="150" text-anchor="middle" font-size="11">平时 4 核</text><rect x="130" y="40" width="40" height="90" fill="#86efac"/><text x="150" y="150" text-anchor="middle" font-size="11">大促 32 核</text><rect x="200" y="90" width="40" height="40" fill="#fde68a"/><text x="220" y="150" text-anchor="middle" font-size="11">促后缩回</text><text x="160" y="25" text-anchor="middle" font-size="12" fill="#374151">计算层伸缩，存储不动</text></svg>
- title: 一致性新形态
  desc: 复制从重放 binlog 变成日志同步共享存储，读节点读同一份数据页
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="30" width="110" height="36" fill="#16a34a"/><text x="85" y="53" text-anchor="middle" font-size="12" fill="#ffffff">主节点写日志</text><line x1="145" y1="48" x2="185" y2="48" stroke="#f59e0b" stroke-width="3"/><polygon points="185,42 197,48 185,54" fill="#f59e0b"/><rect x="200" y="30" width="90" height="36" fill="#93c5fd"/><text x="245" y="53" text-anchor="middle" font-size="12" fill="#ffffff">共享存储更新</text><rect x="80" y="100" width="160" height="30" fill="#fde68a"/><text x="160" y="120" text-anchor="middle" font-size="12">读节点读到最新数据页</text><line x1="245" y1="66" x2="195" y2="98" stroke="#374151" stroke-width="2"/><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">不再是各库重放一份全量数据</text></svg>
- title: 代价要看清
  desc: 计算与存储之间多一跳网络，缓存命中率要重新经营
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="100" height="40" fill="#86efac"/><text x="80" y="85" text-anchor="middle" font-size="12">计算节点</text><line x1="130" y1="80" x2="190" y2="80" stroke="#b91c1c" stroke-width="3" stroke-dasharray="6,4"/><text x="160" y="65" text-anchor="middle" font-size="12" fill="#b91c1c">网络一跳</text><rect x="195" y="60" width="100" height="40" fill="#93c5fd"/><text x="245" y="85" text-anchor="middle" font-size="12" fill="#ffffff">远端存储</text><rect x="80" y="125" width="160" height="30" fill="#fde68a"/><text x="160" y="145" text-anchor="middle" font-size="12">本地缓存命中率决定体验</text></svg>
```

## 正文讲解

传统数据库把计算与存储绑在同一台机器里：每个节点本地盘存一份全量数据，主从复制靠从库重放 binlog 慢慢追平主库。加一个只读节点要先全量拷贝再追日志；想扛大促，升配连着存储一起动，事后缩容更是伤筋动骨。存算分离（Disaggregated Storage and Compute）把两层拆开：计算节点只跑 SQL、维护缓存，不带本地全量数据；数据收敛到底层的共享分布式存储，多副本与高可用由存储层统一负责。这正是阿里云 PolarDB 等云原生数据库的架构卖点：一写多读——主节点写，多个读节点共享同一份数据页，新增读节点不搬数据、分钟级挂载；计算规格秒级弹性升降，Serverless 形态下按用量付费。

与传统主从的本质区别在复制语义：主从是从库"重放日志造出第二份全量数据"，读节点则是"读共享存储里的同一份数据"，日志只负责同步存储层的页版本。于是"主从延迟、读写分离"这套话题在云原生下有了新形态——一致性问题没有消失，只是换了个发生位置，建议与「主从复制与读写分离」一课对照复习。代价也要讲清：计算与存储之间多一跳网络 IO，本地缓存命中率决定体验，跨机带宽是新增成本。顺带一提，TiDB 这类数据库把 HTAP 混合负载作为卖点，让交易与分析共用一份数据，也是"算存各司其职"潮流的一部分。截至 2026-09，存算分离已成为云数据库的标配问法。

```quiz
- type: single
  question: 存算分离架构与传统主从复制架构最本质的区别是什么？
  options:
    - 计算节点不再保存本地全量数据，数据收敛到共享分布式存储，扩容不必搬数据
    - 存算分离彻底消除了复制延迟，读节点永远与主节点实时一致
    - 存算分离不再需要任何副本，存储成本大幅下降
    - 存算分离支持的 SQL 语法比传统数据库更丰富
  answer: 0
  explain: |-
    选项 A 正确：分离的核心正是"计算无状态加共享存储"，新增计算节点只需挂载共享存储即可服务，不再经历全量拷贝与追日志的过程，这是弹性能力的来源。
    选项 B 错误：一致性约束依然存在，读节点能看到的数据版本取决于日志同步与页更新的进度，只是延迟的形态与传统主从不同，并未彻底消除。
    选项 C 错误：共享存储层为了可靠性通常保留多个副本，副本数并没有减少，只是副本的管理从各个数据库节点上移到了存储层。
    选项 D 错误：SQL 能力与架构解耦无关，兼容 MySQL 或 PostgreSQL 语法是云原生数据库的常见设计目标，并非分离架构带来的差异。
- type: scenario
  scenario: |-
    电商平台的订单库平时负载约 4 核 8G（一主一从、本地盘），大促当天流量预计上涨 10 倍、持续约 6 小时，之后回落到日常水平。
    团队比较两个方案：
    方案一：把主从两台机器永久升配到 32 核 64G；
    方案二：迁移到存算分离的云原生数据库，大促前把计算规格临时升到 32 核并快速增加只读节点，大促结束后缩回原规格。
  question: 关于两个方案的对比，下列说法正确的是哪一项？
  options:
    - 方案一更省钱，因为配置越高单价越低
    - 方案二的计算层扩缩不搬数据，只为峰值时段付费，长期总成本通常更低
    - 方案二扩容时必须把全量数据复制到新节点，大促前来不及
    - 两种方案的最终成本完全一样，选哪个只看团队习惯
  answer: 1
  explain: |-
    选项 B 正确：存算分离下扩容只动计算层，不发生数据搬运，扩缩在分钟级完成；按峰值付费几小时、平时按小规格计费，比永久维持 32 核的总成本更低，这正是"秒级弹性加按量付费"的价值。
    选项 A 错误：大促峰值一年只有少数几天，为几小时的高负载全年付费，总成本远高于弹性付费，高配单价折扣也补不回这个差值。
    选项 C 错误：把传统主从的扩容成本套到了存算分离上；新只读节点挂载共享存储即可服务，不存在全量复制数据的环节。
    选项 D 错误：成本模型差异明显（永久高配对按需弹性），不是"无所谓"的选择。
- type: code
  question: 模拟读写分离的读路由：nodes 是只读节点数组，每项含 name、lag（复制延迟毫秒数）与 load（当前负载值）；maxLag 是业务允许的最大延迟。实现 pickReadNode：只在 lag 不大于 maxLag 的节点中选择 load 最小的一个并返回其 name；若 load 相同取数组中靠前的；没有任何节点满足条件则返回字符串 master 表示回落主库。
  entry: pickReadNode
  starter: |-
    function pickReadNode(nodes, maxLag) {
      // nodes 如 [{"name": "r1", "lag": 10, "load": 5}, {"name": "r2", "lag": 20, "load": 2}]
      // lag 小于等于 maxLag 的节点才有资格
      // 在合格节点里选 load 最小的，并列取靠前的
      // 没有合格节点返回 "master"
    }
  tests:
    - input: [[{"name": "r1", "lag": 10, "load": 5}, {"name": "r2", "lag": 20, "load": 2}], 50]
      expect: "r2"
      name: 都合格时选负载最小的
    - input: [[{"name": "r1", "lag": 10, "load": 5}, {"name": "r2", "lag": 20, "load": 2}], 15]
      expect: "r1"
      name: 延迟超限的节点被排除
    - input: [[{"name": "r1", "lag": 10, "load": 5}, {"name": "r2", "lag": 20, "load": 2}], 5]
      expect: "master"
      name: 全部超限回落主库
    - input: [[{"name": "a", "lag": 1, "load": 3}, {"name": "b", "lag": 2, "load": 3}], 10]
      expect: "a"
      name: 负载并列取靠前的节点
  solution: |-
    function pickReadNode(nodes, maxLag) {
      var best = null;
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.lag <= maxLag) {
          if (best === null || n.load < best.load) {
            best = n;
          }
        }
      }
      return best === null ? "master" : best.name;
    }
  hint: 一趟遍历维护当前最优节点，先检查延迟资格，再用严格小于比较负载，天然实现并列取靠前
```
