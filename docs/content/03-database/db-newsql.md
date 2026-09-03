---
id: db-newsql
title: 分布式事务与 NewSQL
module: 03-数据库与存储
level: L3
hot2026: false
oneLiner: 用分布式架构同时提供 SQL 强一致与水平扩展能力
prerequisites: [db-cap]
links:
  - id: db-cap
    reason: NewSQL 是在 CP 路线上把强一致与扩展性统一起来
  - id: db-sharding
    reason: 手工分库分表的痛点正是 NewSQL 要自动化的对象
  - id: dist-consistency-model
    reason: 分布式事务与全局快照依托线性一致等模型
interview:
  q: NewSQL 如何同时做到 SQL 强一致与水平扩展？
  points: 数据按键自动分片，每个分片多副本用 Raft 或 Paxos 维护强一致；跨分片事务用两阶段提交（如 Percolator 模型）协调；中心化组件分配全局时间戳实现快照隔离；对上层暴露标准 SQL，分片路由对业务透明
sources:
  - name: TiDB 官方文档：版本规则
    url: https://docs.pingcap.com/zh/tidb/stable/versioning/
  - name: TiDB 官方文档：版本发布时间线
    url: https://docs.pingcap.com/zh/tidb/stable/release-timeline
---

## 生活类比

**NewSQL 像一家高度标准化的连锁超市**。每家分店独立经营本店货架（数据分片），但价格与促销由总部统一发布，任何分店看到的价签永远一致（Raft 副本共识）；跨店调货要走"双方确认"流程——先问两边"都准备好了吗"，再同时执行（两阶段提交）。

类比成立的地方：顾客完全感知不到背后是几十家店，购物体验与逛一家大店无异（对业务暴露标准 SQL）；分店数量可以随客流增加（水平扩展）。

类比失效的地方：跨店调货的"两次确认"有真实时间成本，分布式事务的延迟也显著高于单机事务，这是 NewSQL 付出的主要代价；超市总部停业各分店还能卖货，而中心化授时组件故障可能阻塞整个 NewSQL 集群的事务，因此它自身也要做高可用。

## 动画分镜

动画开场是手工分库分表的"人肉路由器"漫画：业务代码里写满 if-else 判断去哪个库。镜头切换到 NewSQL 集群：数据被自动切成带多副本的分片，每个分片内部三个小圆点靠箭头同步（Raft）；一笔跨两个分片的转账被拆成准备与提交两幕：协调者先问两个分片"能提交吗"（两个绿色勾），再广播"提交"；顶部一个授时钟均匀吐出递增时间戳盖章；最后业务方发出标准 SQL，完全不知道底下发生了什么。

```steps
- title: 手工分片的痛
  desc: 应用层自己路由、自己补事务，复杂度全压给业务代码
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="120" height="70" fill="#fca5a5"/><text x="90" y="85" text-anchor="middle" font-size="12" fill="#b91c1c">业务代码里</text><text x="90" y="105" text-anchor="middle" font-size="12" fill="#b91c1c">写满路由 if-else</text><rect x="180" y="55" width="110" height="70" fill="#fde68a"/><text x="235" y="85" text-anchor="middle" font-size="12">跨库事务自己拼</text><text x="235" y="105" text-anchor="middle" font-size="12">扩容自己迁</text><text x="160" y="155" text-anchor="middle" font-size="12" fill="#6b7280">分库分表的复杂度外溢</text></svg>
- title: 自动分片
  desc: 数据按键范围或哈希自动切分，调度均衡无需人工搬
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="85" y="25" width="150" height="26" fill="#93c5fd"/><text x="160" y="43" text-anchor="middle" font-size="12" fill="#ffffff">键空间自动切 Region</text><rect x="30" y="95" width="70" height="36" fill="#fde68a"/><rect x="125" y="95" width="70" height="36" fill="#fde68a"/><rect x="220" y="95" width="70" height="36" fill="#fde68a"/><text x="65" y="117" text-anchor="middle" font-size="12">Region 1</text><text x="160" y="117" text-anchor="middle" font-size="12">Region 2</text><text x="255" y="117" text-anchor="middle" font-size="12">Region 3</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">满了自动分裂，热了自动调度</text></svg>
- title: 多副本共识
  desc: 每个分片三副本，Raft 多数派写入保证强一致与容灾
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="60" r="20" fill="#16a34a"/><text x="80" y="65" text-anchor="middle" font-size="12" fill="#ffffff">Leader</text><circle cx="200" cy="45" r="20" fill="#86efac"/><circle cx="230" cy="120" r="20" fill="#86efac"/><line x1="99" y1="68" x2="182" y2="50" stroke="#374151" stroke-width="2"/><line x1="98" y1="72" x2="212" y2="112" stroke="#374151" stroke-width="2"/><text x="160" y="165" text-anchor="middle" font-size="12" fill="#6b7280">多数派确认才算写入成功</text></svg>
- title: 两阶段提交
  desc: 跨分片事务先逐一询问准备，再统一下令提交
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="25" width="100" height="30" fill="#f59e0b"/><text x="160" y="45" text-anchor="middle" font-size="12" fill="#ffffff">协调者</text><rect x="30" y="105" width="110" height="36" fill="#86efac"/><text x="85" y="128" text-anchor="middle" font-size="12" fill="#166534">分片 A 准备好了</text><rect x="180" y="105" width="110" height="36" fill="#86efac"/><text x="235" y="128" text-anchor="middle" font-size="12" fill="#166534">分片 B 准备好了</text><line x1="130" y1="55" x2="90" y2="101" stroke="#374151" stroke-width="2"/><line x1="190" y1="55" x2="230" y2="101" stroke="#374151" stroke-width="2"/><text x="160" y="165" text-anchor="middle" font-size="12" fill="#6b7280">两票赞成后才统一下达提交</text></svg>
- title: 全局授时
  desc: 中心组件发全局递增时间戳，让快照读跨分片一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="70" r="34" fill="#93c5fd"/><text x="160" y="75" text-anchor="middle" font-size="12" fill="#ffffff">TSO 授时</text><rect x="35" y="125" width="80" height="26" fill="#fde68a"/><text x="75" y="143" text-anchor="middle" font-size="12">ts 1001</text><rect x="205" y="125" width="80" height="26" fill="#fde68a"/><text x="245" y="143" text-anchor="middle" font-size="12">ts 1002</text><line x1="130" y1="98" x2="90" y2="123" stroke="#374151" stroke-width="2"/><line x1="190" y1="98" x2="230" y2="123" stroke="#374151" stroke-width="2"/><text x="160" y="170" text-anchor="middle" font-size="12" fill="#6b7280">时间戳定全序，快照跨片一致</text></svg>
- title: SQL 门户
  desc: 对业务仍是标准 SQL，路由与事务细节完全透明
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="40" width="180" height="34" rx="4" fill="#16a34a"/><text x="160" y="62" text-anchor="middle" font-size="13" fill="#ffffff">标准 SQL 接口</text><rect x="40" y="105" width="110" height="36" fill="#fde68a"/><text x="95" y="128" text-anchor="middle" font-size="12">业务无感知</text><rect x="170" y="105" width="110" height="36" fill="#93c5fd"/><text x="225" y="128" text-anchor="middle" font-size="12" fill="#ffffff">分布式集群</text><line x1="160" y1="74" x2="160" y2="101" stroke="#374151" stroke-width="2"/><text x="160" y="165" text-anchor="middle" font-size="12" fill="#6b7280">代表，TiDB、CockroachDB、Spanner</text></svg>
```

## 正文讲解

上一站的结论是：要水平扩展就得分片，而分片的代价是跨片查询与事务的复杂度外溢到业务代码。NewSQL 的野心就是把这个代价收回来——**让分布式集群对外表现得像一台单机数据库**：标准 SQL、完整事务、强一致，同时数据自动分片、容量随节点线性增长。代表玩家是 Google Spanner、TiDB、CockroachDB。

三个关键设计支撑这个承诺。第一，**分片自动化**：键空间被切成一个个 Region（区间），写满了自动分裂，节点增减时自动调度，彻底取代人工的分库分表路由。第二，**多副本共识**：每个 Region 三副本，用 Raft 或 Paxos 让多数派确认写入，任一节点宕机不丢数据、不中断服务——副本间是强一致的，不是主从异步复制那种"慢半拍"。第三，**分布式事务**：跨 Region 的修改用两阶段提交（Two-Phase Commit）协调——先向所有参与者询问"能否提交"，全部确认后再统一下达提交；Google Percolator 论文给出了在 KV 之上实现它的经典方案。再配一个中心组件发放全局递增时间戳（如 TiDB 的 TSO），让"快照读"在任何分片上看到的时间线一致，快照隔离由此成立。

代价要说清楚：跨分片事务的延迟明显高于单机事务，中心授时与 Raft 都引入额外跳数，所以 NewSQL 不是万能替代——**强一致要求高、数据量大到单机扛不住的场景才值得上**；小系统硬上属于杀鸡用牛刀。理解了 NewSQL，你也就把本模块的索引、事务、复制、分片、CAP 全部串成了一条线。

截至 2026-09，TiDB 已进入 v8.5 LTS 时代，并把"agentic 负载 + 原生向量搜索 + ACID"作为新定位，开始服务 AI 时代的新负载；把计算与存储拆开部署的云原生形态，详见「云原生数据库与存算分离」一课。

```quiz
- type: single
  question: 相比手工分库分表，TiDB 这类 NewSQL 数据库给业务方带来的最核心收益是什么？
  options:
    - 分片路由、副本一致与分布式事务都由数据库内部完成，业务继续用标准 SQL 而无需感知分片
    - 单条 SQL 的执行速度一定比单机 MySQL 快几倍
    - 集群彻底没有网络开销，事务延迟更低
    - 不再需要任何副本，存储成本更低
  answer: 0
  explain: |-
    选项 A 正确：NewSQL 的定位就是把分库分表时代压在业务代码上的路由、扩容、跨库事务复杂度收进数据库内核，对外暴露标准 SQL 与完整事务，这是"最核心收益"的准确表述。
    选项 B 错误：NewSQL 引入 Raft 复制、两阶段提交与全局授时，单条简单查询未必快于单机 MySQL，某些场景反而更慢，它的价值在扩展性与强一致而非单点速度。
    选项 C 错误：分布式架构天然增加网络跳数与 RPC 开销，不可能"没有网络开销"。
    选项 D 错误：NewSQL 每个分片通常三副本，副本比单机更多而非更少，是用副本换强一致与容灾。
- type: design
  question: 为一个支付平台设计跨行转账的分布式事务方案：用户 A 在分片 1 的账户扣款 100 元，用户 B 在分片 2 的账户入账 100 元，要求不出现"A 被扣了、B 没到账"或"B 到账了、A 没扣款"，同时单笔延迟需控制在百毫秒级。请对比强一致两阶段提交与基于消息的最终一致两条路线，给出选型、关键步骤与异常处理。
  background: 系统基于分片部署的 MySQL（每分片独立事务），已有 MQ 集群与对账系统可用；NewSQL 尚未引入。金额相关数据受监管要求必须可审计、可追溯。
  rubric:
    - 明确两条路线的取舍：本地消息表加 MQ 的最终一致是支付转账的主流选择，两阶段提交强一致但阻塞与单点协调风险高
    - 若选最终一致，给出本地消息表方案：扣款与"转账流水待发送"记录在分片 1 的同一本地事务中提交，保证业务与消息原子
    - 给出下游幂等设计：入账以全局转账单号做唯一键防重复入账
    - 给出补偿机制：MQ 投递失败的重试与退避，长期失败进入人工或定时补偿队列
    - 给出对账兜底：定时比对两端转账流水，发现悬挂（单边账）自动冲正或告警
    - 讨论两阶段提交的具体风险以佐证选型：协调者故障导致参与者锁定资源、 prepare 后宕机的阻塞窗口、网络分区下的不确定性
    - 金额操作全程留痕可审计：转账单号贯穿两端、状态机明确（初始化、扣款成功、入账成功、冲正）
    - 给出延迟与一致性级别的匹配说明：转账链路用最终一致但秒级收敛，查询侧展示"处理中"状态管理用户预期
  reference: |-
    选型：转账要求两端状态最终必然一致且可审计，但监管场景多为内部系统，秒级收敛可接受；因此主流做法是"本地消息表 + MQ + 幂等入账 + 对账冲正"的最终一致，而不是跨库 XA 两阶段提交（协调者单点、prepare 后阻塞锁资源、故障窗口处理复杂，且多数分片 MySQL 的 XA 运维成本高）。
    关键步骤：1 应用在分片 1 本地事务内完成扣款并插入转账流水（状态为处理中、携带全局转账单号）；2 事务提交后由投递器把流水发往 MQ，发送成功更新状态为已通知；3 分片 2 消费消息，以转账单号为唯一键幂等入账，成功后回发确认；4 确认回到分片 1 更新流水为完成。
    异常处理：投递失败指数退避重试；消费端先查单号防重；超过阈值未完成的流水由定时任务扫描补偿；每日对账比对两端流水，单边账自动冲正并告警。
    用户侧：转账发起后展示"处理中"，入账完成后变更为成功，用状态管理一致性延迟的体验。
    若未来迁移 NewSQL（如 TiDB），转账落在同一数据库内核内可退化为普通的跨 Region 事务（内部两阶段提交），业务代码可简化，但当前阶段不为此引入新数据库。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="90" height="40" fill="#93c5fd"/><text x="65" y="55" text-anchor="middle" font-size="12" fill="#ffffff">分片 1 扣款</text><rect x="130" y="30" width="70" height="40" fill="#f59e0b"/><text x="165" y="48" text-anchor="middle" font-size="12" fill="#ffffff">本地消息</text><text x="165" y="63" text-anchor="middle" font-size="12" fill="#ffffff">表</text><rect x="220" y="30" width="80" height="40" fill="#93c5fd"/><text x="260" y="55" text-anchor="middle" font-size="12" fill="#ffffff">分片 2 入账</text><line x1="110" y1="50" x2="126" y2="50" stroke="#374151" stroke-width="2"/><line x1="200" y1="50" x2="216" y2="50" stroke="#374151" stroke-width="2"/><rect x="40" y="115" width="240" height="30" fill="#fde68a"/><text x="160" y="135" text-anchor="middle" font-size="12">对账系统 单边账冲正</text><text x="160" y="170" text-anchor="middle" font-size="12" fill="#6b7280">转账单号贯穿全程，幂等防重</text></svg>
```
