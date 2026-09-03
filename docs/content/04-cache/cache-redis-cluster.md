---
id: cache-redis-cluster
title: Redis 集群与分片
module: 04-缓存
level: L3
hot2026: false
oneLiner: 以 Redis 为例：数据按 16384 个哈希槽分片到多节点
prerequisites: [cache-redis-data]
links:
  - id: cache-redis-data
    reason: 分片前要先理解单实例的数据结构与内存模型
  - id: mq-partition
    reason: 哈希槽与消息分区是同一类数据分片思想
  - id: db-cap
    reason: 容量上限与扩展是存储选型的共同命题
interview:
  q: 单机 Redis 撑不住怎么办？以 Redis Cluster 为例，分片是如何工作的？
  points: 按容量与 QPS 估算后水平拆分；以 Redis Cluster 为例把键空间划成 16384 个哈希槽，key 按 CRC16 值取模决定归属，节点各持一段槽区间；多 key 操作与事务受槽限制，可用哈希标签约束同槽；扩容靠在线迁移槽，热点靠本地缓存与 key 打散
sources:
  - name: SegmentFault：美团大规模 KV 存储挑战与架构实践
    url: https://segmentfault.com/a/1190000044714888
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
---

## 生活类比

图书馆扩容。一间阅览室放不下书了，不是简单按「书名首字母除以房间数」来分（那样每加一间房几乎所有书都要搬家），而是先把书架划成 16384 个固定「格子」，再把格子分给各间阅览室。

- 类比成立的地方：书按规则定位到格子、格子到房间，对应哈希槽的两级映射；新房间开业只需搬走一部分格子，对应扩容时在线迁移部分槽，其余书原地不动。
- 类比失效的地方：图书馆不存在「某一本书被所有人同时抢着看」的常态，而缓存里有热点 key——它所在的节点会单独过载，这是分片方案必须额外处理的问题。

## 动画分镜

分镜先展示单实例容量与 QPS 双触顶的告警画面；随后演示键空间被划成 16384 个槽、槽分给三个节点的分配过程；再演示扩容时新节点加入、部分槽在线迁移；最后聚焦两个工程难点——多 key 同槽约束与热点 key 打散。

```steps
- title: 单机触顶
  desc: 内存与 QPS 越过单实例边界，读写延迟开始抖动
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="45" width="140" height="70" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="125" y="75" font-size="13">单实例 Redis</text><text x="112" y="98" font-size="13">内存 95% 告警</text><polyline points="40,140 90,130 140,105 190,70 240,45 290,35" fill="none" stroke="#ef4444" stroke-width="3"/><text x="45" y="165" font-size="13">延迟曲线飙升</text></svg>
- title: 划分哈希槽
  desc: 键空间划成 16384 个槽，key 按取模结果决定归属
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="270" height="40" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="70" y="80" font-size="13">0 ~ 16383 号槽</text><rect x="25" y="110" width="88" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="38" y="132" font-size="13">节点A 持槽</text><rect x="116" y="110" width="88" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="129" y="132" font-size="13">节点B 持槽</text><rect x="207" y="110" width="88" height="34" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="220" y="132" font-size="13">节点C 持槽</text><text x="55" y="40" font-size="13">CRC16 取模定位</text></svg>
- title: 请求路由
  desc: 智能客户端按槽位表直连目标节点，错位则收到重定向
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="90" height="55" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="48" y="92" font-size="13">客户端</text><rect x="200" y="25" width="95" height="36" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="222" y="48" font-size="13">节点A 槽</text><rect x="200" y="100" width="95" height="36" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="222" y="123" font-size="13">节点B 槽</text><line x1="115" y1="80" x2="200" y2="45" stroke="#22c55e" stroke-width="2"/><text x="118" y="52" font-size="13">命中直连</text><line x1="115" y1="95" x2="200" y2="118" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 4"/><text x="122" y="132" font-size="13">MOVED 重定向</text></svg>
- title: 在线扩容迁移
  desc: 新节点加入时，只迁移一部分槽与其数据，其余不动
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="90" height="80" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="42" y="82" font-size="13">老节点A</text><rect x="205" y="45" width="90" height="80" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="222" y="82" font-size="13">新节点D</text><line x1="115" y1="75" x2="205" y2="75" stroke="#f59e0b" stroke-width="3"/><text x="120" y="63" font-size="13">槽段迁移中</text><text x="55" y="160" font-size="13">大部分数据原地不动</text></svg>
- title: 多key同槽约束
  desc: 多 key 命令与事务要求同槽，用哈希标签把相关 key 绑在一起
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="35" y="50" width="250" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="52" y="72" font-size="13">user {1001} profile</text><rect x="35" y="95" width="250" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="52" y="117" font-size="13">user {1001} orders</text><text x="60" y="155" font-size="13">标签相同即同槽可事务</text></svg>
- title: 热点key打散
  desc: 爆款 key 压垮所在节点，用本地缓存或随机后缀分流
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="45" cy="90" r="16" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="32" y="95" font-size="12">热key</text><rect x="140" y="25" width="70" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="152" y="47" font-size="13">后缀#1</text><rect x="140" y="73" width="70" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="152" y="95" font-size="13">后缀#2</text><rect x="140" y="121" width="70" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="152" y="143" font-size="13">后缀#3</text><line x1="61" y1="80" x2="140" y2="45" stroke="#94a3b8" stroke-width="2"/><line x1="61" y1="90" x2="140" y2="90" stroke="#94a3b8" stroke-width="2"/><line x1="61" y1="100" x2="140" y2="135" stroke="#94a3b8" stroke-width="2"/></svg>
```

## 正文讲解

单实例 Redis 的内存上限通常建议控制在 10GB 量级，QPS 到十万级也开始吃紧。当容量或吞吐越过单机边界，就要把数据水平拆分到多台机器——这就是分片（Sharding）。以 Redis Cluster 为例，主流方案不是把机器编号直接对 key 取模（那样扩容时几乎全部数据要搬家），而是引入中间层：把整个键空间划成 16384 个哈希槽（Hash Slot），每个 key 按其 CRC16 值对 16384 取模落到某个槽，每个节点负责一段槽区间。

这样设计的好处是扩容平滑：新节点加入时，只需把一部分槽连同其数据在线迁过去，其余槽原地不动。客户端请求拿不到数据时会收到 MOVED 重定向，智能客户端会缓存槽位表直接路由到正确节点。

分片带来两个必须正视的限制。其一是多 key 命令与事务要求所有 key 落在同一槽，工程上用哈希标签（Hash Tag）把相关 key 的有效部分约束成同槽，例如 user:{1001}:profile 与 user:{1001}:orders。其二是热点 key：某爆款 key 的所有请求都涌向持有它的节点，分片再均匀也没用，解法是本地缓存承接，或给 key 加随机后缀把读写打散到多个槽。主从复制与自动故障转移保证某个分片宕机可被接管；而跨槽事务能力的让步，是这套方案最核心的权衡。

```quiz
- type: design
  question: 请设计缓存层从单机 8GB 升级到支撑 200GB 数据与 50 万 QPS 的分片方案，说明选型、key 设计、扩容与热点处理。
  background: |-
    现有单实例 Redis 内存 95%，读 QPS 峰值 50 万；存在少数爆款热点 key；业务使用少量多 key 命令与事务；要求在线扩容不停服。
  rubric:
    - 有容量与 QPS 的估算过程，说明单实例内存上限假设并推导所需分片数量
    - 选定分片方案（以 Redis Cluster 哈希槽为例）并说明 key 到槽的映射规则
    - key 设计合理：业务前缀加 id，多 key 操作用哈希标签保证同槽
    - 说明请求路由方式：MOVED 与 ASK 重定向、智能客户端或代理层
    - 给出在线扩容步骤：新增节点、迁移槽、迁移期间的重试与兼容处理
    - 识别热点 key 并给出处理：本地缓存承接、随机后缀打散、读写拆分
    - 高可用设计：每个分片配置主从与自动故障转移，说明脑裂防护的取舍
    - 说明限制与权衡：跨槽事务与 mget 受限、一致性与可用性的取舍
  reference: |-
    估算：200GB 数据按单实例不超过 10GB 规划，约需 24 个分片，考虑冗余取 30 个主节点；50 万 QPS 按单实例 3 到 5 万读上限同样支持多分片结论。方案采用 Redis Cluster：key 经 CRC16 对 16384 取模定位槽，槽均匀分配到节点。多 key 操作改写为哈希标签形式，如订单相关 key 统一带 {orderId}。客户端使用支持槽位缓存的智能客户端，处理 MOVED 与 ASK 重定向。扩容流程为加入空节点、按槽段迁移、迁移期间对 ASK 错误重试，业务无感。热点 key 以本地缓存承接读，写场景用 key 加随机后缀拆成多份再聚合。每个主节点配一个从节点并开启自动故障转移；接受集群分区下可能丢失少量写入的权衡，关键业务以数据库为准。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="20" width="260" height="30" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="85" y="40" font-size="13">智能客户端 按槽路由</text><rect x="30" y="65" width="78" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="45" y="87" font-size="13">分片A 主从</text><rect x="121" y="65" width="78" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="136" y="87" font-size="13">分片B 主从</text><rect x="212" y="65" width="78" height="34" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="227" y="87" font-size="13">分片C 主从</text><rect x="30" y="118" width="260" height="30" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="75" y="138" font-size="13">16384 槽均匀分配可在线迁移</text></svg>
- type: single
  question: 以 Redis Cluster 为例，为什么选择 16384 个哈希槽？（主流说法）
  options:
    - 槽数量必须等于集群最大节点数
    - 16384 是 CRC16 取模的顺手选择，心跳包中的槽位图只占约 2KB，规模够用又省带宽
    - 槽越多，单个 key 的读写延迟就越高
    - 16384 是为了兼容最大端口号
  answer: 1
  explain: |-
    选项 A 错：槽数远大于节点数，设计上是「槽分配给节点」，节点数变化只是槽的重新分配，两者本就不需要相等。
    选项 B 对：这是作者公开解释的主流说法——CRC16 值对 16384 取模正好方便（16 的倍数），心跳消息里携带槽位图按位表示，16384 位即 2KB，在分片规模与心跳开销之间取得平衡。
    选项 C 错：key 定位只是一次取模计算，开销与槽数基本无关，读写延迟不受槽数影响。
    选项 D 错：哈希槽与网络端口号没有任何关系。
```
