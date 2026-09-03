---
id: db-cap
title: CAP 与存储选型
module: 03-数据库与存储
level: L3
hot2026: false
oneLiner: 网络分区不可避免时，只能在一致性与可用性之间取舍
prerequisites: [db-replication, db-nosql]
links:
  - id: db-replication
    reason: 复制延迟正是 C 与 A 冲突的最常见现场
  - id: dist-consistency-model
    reason: 一致性模型谱系是 CAP 中 C 的精确展开
  - id: db-nosql
    reason: NoSQL 家族的取舍大多可以用 AP 或 CP 归类
interview:
  q: 为什么 CAP 三者不可兼得？CP 与 AP 系统的典型代表有哪些？
  points: 分区发生时，拒绝响应是保 C（CP，如 ZooKeeper、HBase），继续响应可能返回旧值是保 A（AP，如 Cassandra、Eureka）；P 不可放弃因为网络分区无法避免；无分区时 C 与 A 可以兼得；BASE（基本可用、软状态、最终一致）是 AP 路线的工程化表达
sources:
  - name: 阿里云：PolarDB 产品简介
    url: https://www.alibabacloud.com/help/zh/polardb/product-introduction
  - name: TiDB 官方文档：版本规则
    url: https://docs.pingcap.com/zh/tidb/stable/versioning/
---

## 生活类比

**CAP 像连锁仓库的库存册之争**。总部与分仓各持一本库存册，平时靠电话随时对账，两边数字始终一致，生意照做——一致性与可用性兼得。某天电话线断了（网络分区）：要么暂停售卖等电话恢复，保证册子永远一致，但要拒客（保 C 弃 A）；要么照常卖货，接受两边册子暂时对不上、可能超卖（保 A 弃 C）。

类比成立的地方：断网是**外部强加的故障**，不是你想不想的问题——这正是 P（分区容错）不可放弃的原因；取舍只在断网时被迫发生。

类比失效的地方：恢复电话后两个册子要人工对账，而分布式系统在分区愈合后会自动异步补齐，达到"最终一致"；另外真实系统的"拒绝"往往是降级或限流，比直接关门体面得多。

## 动画分镜

动画先画出三性格子：C、A、P 三个发光圆点组成三角形，标注"平时皆可得"；随后一道闪电劈断两个节点之间的连线（分区发生），系统被迫二选一：镜头左移展示 CP 分支——请求被红色挡板挡回，返回错误但保证读到最新；镜头右移展示 AP 分支——两个节点各自笑着响应，但头顶数据标签一个新一个旧；最后闪电消失，一条异步箭头把两边数据补齐，字幕打出 BASE。

```steps
- title: 三个性质
  desc: 一致性、可用性、分区容错各自承诺什么
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="45" r="22" fill="#f59e0b"/><text x="160" y="50" text-anchor="middle" font-size="14" fill="#ffffff">C</text><circle cx="90" cy="125" r="22" fill="#3b82f6"/><text x="90" y="130" text-anchor="middle" font-size="14" fill="#ffffff">A</text><circle cx="230" cy="125" r="22" fill="#16a34a"/><text x="230" y="130" text-anchor="middle" font-size="14" fill="#ffffff">P</text><line x1="140" y1="62" x2="108" y2="106" stroke="#374151" stroke-width="2"/><line x1="180" y1="62" x2="212" y2="106" stroke="#374151" stroke-width="2"/><line x1="113" y1="125" x2="207" y2="125" stroke="#374151" stroke-width="2"/><text x="160" y="168" text-anchor="middle" font-size="12" fill="#6b7280">一致 可用 分区容错</text></svg>
- title: 平时两全
  desc: 网络正常时复制与请求都通畅，C 与 A 同时满足
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="55" fill="#86efac"/><text x="85" y="92" text-anchor="middle" font-size="12" fill="#166534">节点 1 最新</text><rect x="180" y="60" width="110" height="55" fill="#86efac"/><text x="235" y="92" text-anchor="middle" font-size="12" fill="#166534">节点 2 最新</text><line x1="140" y1="87" x2="176" y2="87" stroke="#16a34a" stroke-width="3"/><polygon points="176,81 188,87 176,93" fill="#16a34a"/><line x1="176" y1="100" x2="140" y2="100" stroke="#16a34a" stroke-width="3"/><polygon points="144,94 132,100 144,106" fill="#16a34a"/><text x="160" y="155" text-anchor="middle" font-size="12" fill="#166534">同步顺畅，读写皆快且一致</text></svg>
- title: 分区发生
  desc: 网络故障让节点失联，消息丢失或延迟，P 成为现实
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="55" fill="#fde68a"/><text x="85" y="92" text-anchor="middle" font-size="12">节点 1</text><rect x="180" y="60" width="110" height="55" fill="#fde68a"/><text x="235" y="92" text-anchor="middle" font-size="12">节点 2</text><line x1="140" y1="87" x2="176" y2="87" stroke="#b91c1c" stroke-width="3" stroke-dasharray="6,4"/><polygon points="158,77 138,87 158,97" fill="#b91c1c"/><line x1="150" y1="30" x2="168" y2="150" stroke="#b91c1c" stroke-width="3"/><text x="160" y="165" text-anchor="middle" font-size="12" fill="#b91c1c">链路断裂，两节点互相失联</text></svg>
- title: 选 C 拒写
  desc: CP 路线拒绝或降级服务，宁可不可用也不给旧数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="55" fill="#fca5a5"/><text x="85" y="85" text-anchor="middle" font-size="12" fill="#b91c1c">请求被拒绝</text><text x="85" y="103" text-anchor="middle" font-size="12" fill="#b91c1c">返回错误</text><rect x="180" y="60" width="110" height="55" fill="#93c5fd"/><text x="235" y="92" text-anchor="middle" font-size="12" fill="#ffffff">CP 保一致</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">代表，ZooKeeper、HBase</text></svg>
- title: 选 A 继续
  desc: AP 路线继续响应，但可能返回尚未同步的旧值
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="55" fill="#86efac"/><text x="85" y="85" text-anchor="middle" font-size="12" fill="#166534">照常响应</text><text x="85" y="103" text-anchor="middle" font-size="12" fill="#166534">返回旧值 v1</text><rect x="180" y="60" width="110" height="55" fill="#93c5fd"/><text x="235" y="92" text-anchor="middle" font-size="12" fill="#ffffff">AP 保可用</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">代表，Cassandra、Eureka</text></svg>
- title: 恢复对齐
  desc: 分区愈合后异步补齐数据，收敛到最终一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="55" fill="#86efac"/><text x="85" y="92" text-anchor="middle" font-size="12" fill="#166534">节点 1 v2</text><rect x="180" y="60" width="110" height="55" fill="#86efac"/><text x="235" y="92" text-anchor="middle" font-size="12" fill="#166534">节点 2 v2</text><line x1="140" y1="87" x2="176" y2="87" stroke="#16a34a" stroke-width="3" stroke-dasharray="6,4"/><polygon points="176,81 188,87 176,93" fill="#16a34a"/><text x="160" y="150" text-anchor="middle" font-size="12" fill="#166534">最终一致（Eventually Consistent）</text></svg>
```

## 正文讲解

主从复制一节说过：异步复制下从库可能落后。当时这像一个工程小问题，CAP 理论告诉你它其实是**原理级抉择**。CAP 的三个字母：一致性（Consistency）指所有节点在同一时刻看到相同的数据；可用性（Availability）指每个请求都能在合理时间内得到非错误的响应；分区容错（Partition Tolerance）指网络分区（节点之间断联）发生时系统仍能继续运转。

经典的误读是"三选二，永远放弃一个"。正确的理解是：**P 不是选项而是现实**——跨机房、交换机、网线，分区必然发生，分布式系统只能带着 P 生存。于是真正的抉择只发生在分区发生的瞬间：此时节点 2 上的写无法同步到节点 1，若节点 1 继续响应读，就可能返回旧值，违背 C；若想保 C，就只能拒绝请求，违背 A。**分区时 C 与 A 不可兼得**，这就是 CAP 的完整含义；而网络正常时，复制与请求都通畅，C 与 A 完全可以同时满足。

由此把系统分成两大阵营：CP 系统（ZooKeeper、HBase、etcd）分区时宁可拒绝服务也保证读到最新；AP 系统（Cassandra、Eureka）分区时照常服务，接受暂时不一致、靠后续同步收敛。工程化的 AP 路线叫 **BASE**——基本可用（Basically Available）、软状态（Soft State）、最终一致（Eventually Consistent）。选型的判断标准只有一个：**你的业务能容忍多旧的读**。账户余额、库存扣减选 CP 倾向；社交点赞、推荐流选 AP 倾向，多数业务其实是两者的混合拼图。

```quiz
- type: judge
  question: CAP 理论意味着分布式系统在任何时刻都必须放弃一致性或可用性之一。
  answer: false
  explain: |-
    错误。CAP 的取舍只在网络分区（P）实际发生时才被迫做出：此时同步中断，保 C 就要拒绝请求（弃 A），保 A 就可能返回旧值（弃 C）。网络正常运行时，节点间通信顺畅，一致性与可用性可以同时满足，并不存在取舍。P 之所以必选，是因为跨网络部署的分区无法从根本上避免。所以正确表述是"分区发生时 C 与 A 不可兼得"，而不是"永远三选二"。
- type: design
  question: 为一个日活千万的社交 App 设计存储与一致性策略。核心数据：用户账户与密码（要求永不读错）、点赞与浏览计数（量极大、可容忍偏差）、关注关系（要求本人操作立即可见）、信息流 Timeline（高峰期可用性优先于新鲜度）。机房分布两地，网络偶发抖动。请给出每类数据的 CP/AP 倾向、存储选型与分区时的降级策略。
  background: 团队可用组件包括 MySQL 主从、Redis、Cassandra、ZooKeeper；CAP 理论与 BASE 概念已在本模块学习。
  rubric:
    - 正确指出账户密码数据属于强一致需求，选 CP 倾向（如以 MySQL 主库单点写为准），分区时拒绝或降级登录写入而非返回错误数据
    - 指出计数类数据量极大且可偏差，选 AP 路线（如 Redis 或 Cassandra 异步聚合），分区时允许短暂少计、事后收敛
    - 指出关注关系的"本人可见"可用读写一致性（Read-your-writes）实现，如本人操作后短时间读主或会话粘连，不必全系统强一致
    - 指出 Timeline 高峰期可用性优先，选 AP（推拉结合或 Cassandra 存储），分区时降级返回可能略旧的列表
    - 明确说明分区无法避免（P 必选），取舍只发生在分区发生时，平时 C 与 A 兼得
    - 给出分区恢复后的异步对齐与对账机制，体现最终一致
    - 对不同数据给出可量化的容忍度（如计数允许偏差、延迟秒级），体现按业务分级而非一刀切
    - 提及监控与切换：分区期间记录降级状态、恢复后补偿，避免静默丢失写
  reference: |-
    账户与密码：强一致，走 MySQL 主库写、登录读强制走主或强同步从库；分区时宁可登录降级（提示稍后重试），绝不放行旧凭据。
    点赞与浏览计数：AP，写进 Redis 或 Cassandra 后异步批量聚合回写，允许秒级偏差与丢失极小部分，分区时照常累加本地、恢复后对账合并。
    关注关系：数据存 AP 系统，但为"本人可见"加读写一致性保证，本人写后短窗口内读主或按会话路由；他人看到关注列表延迟秒级可接受。
    Timeline：AP 优先，采用推拉结合（大 V 拉模式、普通人推模式），底层 Cassandra 或内存Timeline 服务；分区时返回兜底缓存列表并标注"内容可能有延迟"。
    恢复：所有 AP 数据带版本或时间戳，分区愈合后异步复制并周期对账；CP 数据以主库为准自动补齐。
    全程监控分区与降级状态，恢复后触发补偿任务，保证写不丢。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="25" width="130" height="40" fill="#93c5fd"/><text x="85" y="50" text-anchor="middle" font-size="12" fill="#ffffff">账户密码 CP 强一致</text><rect x="170" y="25" width="130" height="40" fill="#86efac"/><text x="235" y="50" text-anchor="middle" font-size="12" fill="#166534">计数 AP 可偏差</text><rect x="20" y="85" width="130" height="40" fill="#fde68a"/><text x="85" y="110" text-anchor="middle" font-size="12">关注关系 读己之写</text><rect x="170" y="85" width="130" height="40" fill="#fca5a5"/><text x="235" y="110" text-anchor="middle" font-size="12" fill="#b91c1c">Timeline AP 可降级</text><text x="160" y="155" text-anchor="middle" font-size="12" fill="#6b7280">同一系统内按业务分级取舍</text></svg>
```
