---
id: mq-cdc
title: CDC 变更数据捕获
module: 05-消息队列
level: L3
hot2026: false
sources:
  - name: Apache Kafka 官方文档
    url: https://kafka.apache.org/documentation/
  - name: JavaGuide：Kafka 常见问题总结
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: 掘金：Kafka 面试题
    url: https://juejin.cn/post/7566195186750980136
oneLiner: CDC 解析数据库日志把行变更投递给下游，是数据同步的底座
prerequisites: [mq-storage]
links:
  - id: mq-storage
    reason: Kafka 日志是 CDC 变更事件的常见下游载体
  - id: db-replication
    reason: 主从复制本质上就是消费数据库的变更日志
  - id: cache-pattern
    reason: CDC 事件可驱动旁路缓存模式的失效与更新
interview:
  q: 什么是 CDC？为什么用日志而不用双写？
  points: CDC 解析数据库变更日志把行变更作为事件投递下游；双写有不一致窗口且侵入业务；日志是单一事实来源、顺序完整、不侵入应用
---

## 生活类比

**银行流水凭证**：每一笔交易发生时，银行都会先记一条流水（数据库的变更日志 binlog）。任何需要对账的部门——风控、财务、外部合作方——都以流水为准做同步，而不是各自去翻千千万万本存折（查业务表）。

- 类比成立之处：流水是唯一的权威记录、按时间天然有序、一笔不落，正对应变更日志作为单一事实来源（Single Source of Truth）的三个特征；下游各部门各自按进度消费流水，互不干扰。
- 类比失效之处：流水只记录「账户余额从 100 变成 80」这类事实，不包含「因为什么业务扣的钱」等语义，下游通常还要二次加工；且流水保留期有限，错过只能重新对账（全量快照），不像翻存折随时能补。

## 动画分镜

镜头先演示双写的裂痕：应用同时向 MySQL 与 Elasticsearch 两个方块发射箭头，第二支箭头中途断落，两侧颜色从此不一致。切换方案：MySQL 把每次变更写进底部滚动的水流（binlog），CDC 组件伪装成从库在水流下方接水，按主键分渠送入 Kafka，消费端把变更按版本号覆盖写入 ES。

```steps
- title: 双写的裂痕
  desc: 应用同时写库与写搜索，一失败就永久不一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="66" width="70" height="44" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="26" y="92" font-size="12">应用</text><line x1="90" y1="76" x2="150" y2="46" stroke="#10b981" stroke-width="2"/><polygon points="154,44 144,44 149,54" fill="#10b981"/><line x1="90" y1="100" x2="150" y2="130" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 3"/><text x="112" y="126" font-size="12" fill="#ef4444">断</text><rect x="158" y="30" width="86" height="30" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="166" y="50" font-size="12">MySQL 成功</text><rect x="158" y="118" width="86" height="30" rx="5" fill="#fee2e2" stroke="#ef4444"/><text x="170" y="138" font-size="12">ES 失败</text><text x="252" y="92" font-size="12" fill="#ef4444">不一致!</text></svg>
- title: 日志是事实之源
  desc: binlog 完整记录每行变更，天然有序
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="24" width="120" height="34" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="52" y="46" font-size="12">MySQL 订单库</text><line x1="100" y1="60" x2="100" y2="86" stroke="#0ea5e9" stroke-width="2"/><polygon points="100,90 95,80 105,80" fill="#0ea5e9"/><rect x="30" y="92" width="150" height="34" rx="5" fill="#e0f2fe" stroke="#0ea5e9"/><text x="40" y="114" font-size="12">binlog 变更日志</text><rect x="196" y="92" width="40" height="24" rx="3" fill="#bae6fd"/><rect x="242" y="92" width="40" height="24" rx="3" fill="#bae6fd"/><rect x="288" y="92" width="24" height="24" rx="3" fill="#bae6fd"/><text x="80" y="150" font-size="12">插入 更新 删除 依次追加</text></svg>
- title: CDC 组件捕获
  desc: 组件伪装成从库订阅 binlog 并解析为事件
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="92" height="44" rx="6" fill="#e0f2fe" stroke="#0ea5e9"/><text x="30" y="84" font-size="12">binlog</text><line x1="116" y1="88" x2="152" y2="88" stroke="#0ea5e9" stroke-width="2"/><polygon points="156,88 146,84 146,92" fill="#0ea5e9"/><rect x="160" y="62" width="86" height="50" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="168" y="82" font-size="12">CDC 组件</text><text x="168" y="100" font-size="12">伪装从库</text><text x="60" y="140" font-size="12">如 Canal 或 Debezium</text></svg>
- title: 变更入队列
  desc: 按表或主键分区写入 Kafka 保住同行顺序
- title: 下游幂等消费
  desc: ES 按版本或整行覆盖写，重复事件无害
- title: 全量接增量
  desc: 快照初始化后从 binlog 位点续传补齐差异
```

## 正文讲解

搜索团队提需求：订单数据要能全文检索，请把 MySQL 里的订单实时同步到 Elasticsearch。你怎么做？最常见的两个「直觉方案」都有坑。

**方案一，双写**：业务代码里写完 MySQL 再写 ES。问题是这两个写没法放进一个事务——写库成功、写 ES 失败，数据从此不一致，而且没有天然的「对齐机制」能发现这个裂痕。它还把 ES 的可用性焊死在交易主链路上。

**方案二，定时扫描**：每分钟扫一遍更新时间变化过的行。能用，但延迟以分钟计，扫表持续压数据库，而且「查哪些行变过」本身就是个昂贵的查询。

**CDC（Change Data Capture，变更数据捕获）**换了思路：数据库自己本来就把每次变更记进了日志——MySQL 的 binlog。让一个 CDC 组件（如 Canal 或 Debezium）**伪装成一台从库**去订阅 binlog，把每一条行变更（插入、更新、删除）解析成结构化事件，写入 Kafka；下游消费者从 Kafka 拉取事件写入 ES。

这个方案的优雅之处在于：**binlog 是已经存在的、按序追加的、绝不遗漏的事实记录**，复用它零侵入业务代码、不影响交易链路性能。主从复制本质上就是消费这套日志，CDC 只是把同样的日志流导向了新的下游。工程要点有四：事件按表或主键做 Kafka 分区，保证同一行的变更顺序不乱；下游用版本号或整行覆盖写实现幂等；上线时先做全量快照再从指定 binlog 位点消费增量，衔接处的重复靠幂等消化；监控 binlog 位点延迟并对 DDL 变更保持警惕。

记住它的边界：CDC 提供**最终一致**，秒级延迟是常态，强一致的读必须仍走主库。

```quiz
- type: design
  question: 设计将 MySQL 订单库的变更准实时同步到 Elasticsearch 的 CDC 方案，要求下游最终一致、不影响线上交易库性能。请给出链路设计、初始化与容错方案。
  background: |-
    MySQL 已开启 row 格式 binlog；公司已有 Kafka 集群；ES 用于订单搜索，业务允许秒级延迟。
  rubric:
    - 能说明不选双写与定时扫描的原因（不一致窗口、延迟与数据库压力）
    - 选择基于 binlog 的 CDC 组件，伪装从库订阅并解析行变更为事件
    - 变更写入 Kafka 并按表或主键分区，保证同一行变更有序
    - 下游按版本号或整行覆盖幂等写入 ES，容忍事件重复
    - 设计全量快照与增量位点的衔接方案
    - 位点持久化，组件故障重启后从位点续传不丢不乱
    - 监控 binlog 位点延迟告警，并处理 DDL 引发的 schema 兼容
    - 说明方案是最终一致，强一致读仍需走主库
  reference: |-
    链路：Canal 或 Debezium 伪装成 MySQL 从库拉取 row binlog，解析出插入、更新、删除事件，以「库表主键」作为 Kafka 消息 key 写入，保证同一行的变更落在同一分区顺序不乱；消费程序批量拉取事件，按主键 upsert 写入 ES，重复事件覆盖写天然幂等。
    初始化：先对订单表做一致性快照全量导入 ES 并记录当时的 binlog 位点，再从该位点开始消费增量，衔接处的少量重叠靠覆盖写消化。
    容错与运维：位点持久化到 Kafka 或本地存储，组件重启从位点续传；监控 binlog 拉取延迟并告警；上游执行 DDL 时同步更新字段映射，必要时暂停消费灰度升级；定期比对 MySQL 与 ES 的文档量，异常触发重建索引兜底。
- type: single
  question: CDC 变更数据捕获的基本工作原理是？
  options:
    - 定期全表扫描业务表，与下游逐条比对找出差异
    - 解析数据库自身的变更日志（如 MySQL binlog），把行变更解析为事件按序投递给下游
    - 让应用在每次写库时手动再发一条消息到队列（双写）
    - 在业务表上创建触发器，实时调用下游同步接口
  answer: 1
  explain: |-
    选项一错误：全表扫描延迟大且持续压库，属于要被替代的旧方案。
    选项二正确：复用数据库已有的变更日志，单一事实来源、天然有序、对业务零侵入，是 CDC 的定义。
    选项三错误：双写跨系统不原子存在不一致窗口，且侵入业务代码，正是 CDC 要解决的问题。
    选项四错误：触发器在事务内同步执行，显著拖慢写入且耦合下游可用性，生产环境一般禁用。
```
