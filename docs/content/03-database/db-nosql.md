---
id: db-nosql
title: NoSQL 家族
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 放弃部分关系约束，换取灵活模型与水平扩展能力
prerequisites: [db-rdbms]
links:
  - id: db-cap
    reason: NoSQL 的取舍根源是 CAP 理论
  - id: cache-why
    reason: KV 存储与缓存共享同一套键值访问模型
  - id: db-column
    reason: 宽列存储与列式分析库是一脉的存储思想
interview:
  q: KV、文档、宽列、图数据库各自适合什么场景？
  points: KV 适合缓存、会话、配置这类按键访问；文档适合字段多变的画像、内容、订单快照；宽列适合海量写入的时序、日志、消息存储；图适合社交关系、风控图谱等多跳查询；共同点是弱化跨表事务与固定模式，换取扩展性
sources:
  - name: MongoDB 8.0 Release Notes（官方中文）
    url: https://www.mongodb.com/zh-cn/docs/manual/release-notes/8.0
  - name: 阿里云 PolarDB 数据库内核月报
    url: http://mysql.taobao.org/monthly/
---

## 生活类比

**关系数据库像一个标准化档案柜：每份档案必须按统一表格填写，缺一项都不收**。NoSQL 则是一整个收纳工具箱：贴标签的鞋盒（KV，拿起钥匙就能取）、活页夹（文档，每页格式可以不同）、批量货架（宽列，按排按列码放海量箱子）、关系网图板（图数据库，用线把人脉钉在一起）。

类比成立的地方：每种收纳工具都为特定的存取方式优化，用鞋盒塞档案、用档案柜放钥匙，都会别扭。

类比失效的地方：收纳工具之间互不关联，而很多 NoSQL 内部仍有精巧的索引与查询语言；"NoSQL 无结构"也是误解——文档库照样可以强制校验字段，只是结构由你自定义，而不是被表格逼着来。

## 动画分镜

动画开场是一张被各种奇怪字段撑爆的关系表（用户表里混着嵌套的收货地址数组），红色报错弹窗；随后画面四分：左上角钥匙与盒子（KV）、右上角一张可伸缩的 JSON 卡片（文档）、左下角成排的货架（宽列）、右下角由节点和连线织成的人际网（图）；每个分区依次点亮一个典型场景字幕；结尾一张对比表横扫四个象限，注明"各有各的战场"。

```steps
- title: 关系库的束缚
  desc: 固定表结构与跨表 JOIN 在海量并发与多型数据下吃力
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="45" width="240" height="30" fill="#fde68a"/><text x="160" y="65" text-anchor="middle" font-size="12">每行字段必须一模一样</text><rect x="40" y="85" width="240" height="30" fill="#fca5a5"/><text x="160" y="105" text-anchor="middle" font-size="12" fill="#b91c1c">嵌套与多型字段无处安放</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">模式（Schema）先行，改动要迁表</text></svg>
- title: KV 键值对
  desc: 最简模型，按 key 定位 value，读写路径极短
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="36" fill="#93c5fd"/><text x="90" y="83" text-anchor="middle" font-size="12" fill="#ffffff">key 会话 889</text><line x1="145" y1="78" x2="175" y2="78" stroke="#f59e0b" stroke-width="3"/><polygon points="175,72 187,78 175,84" fill="#f59e0b"/><rect x="192" y="60" width="100" height="36" fill="#86efac"/><text x="242" y="83" text-anchor="middle" font-size="12" fill="#166534">value</text><text x="160" y="140" text-anchor="middle" font-size="12" fill="#6b7280">代表，Redis、DynamoDB</text></svg>
- title: 文档模型
  desc: JSON 文档自描述，字段可灵活增减，天然贴合对象结构
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="40" width="200" height="100" fill="#fde68a"/><text x="90" y="65" text-anchor="middle" font-size="12">用户文档</text><text x="160" y="90" text-anchor="middle" font-size="12">昵称 标签 收货地址数组</text><text x="160" y="115" text-anchor="middle" font-size="12">字段随需增减</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">代表，MongoDB</text></svg>
- title: 宽列家族
  desc: 按列族组织海量行，写入吞吐高，适配时序与日志
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="80" height="90" fill="#86efac"/><rect x="120" y="45" width="80" height="90" fill="#86efac"/><rect x="210" y="45" width="80" height="90" fill="#86efac"/><text x="70" y="95" text-anchor="middle" font-size="12" fill="#166534">列族 1</text><text x="160" y="95" text-anchor="middle" font-size="12" fill="#166534">列族 2</text><text x="250" y="95" text-anchor="middle" font-size="12" fill="#166534">列族 3</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">代表，HBase、Cassandra</text></svg>
- title: 图数据库
  desc: 直接存点与边，多跳关系查询不必反复 JOIN
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="60" r="18" fill="#93c5fd"/><circle cx="230" cy="50" r="18" fill="#fca5a5"/><circle cx="150" cy="120" r="18" fill="#fde68a"/><circle cx="260" cy="130" r="18" fill="#86efac"/><line x1="96" y1="70" x2="134" y2="106" stroke="#374151" stroke-width="2"/><line x1="167" y1="108" x2="213" y2="62" stroke="#374151" stroke-width="2"/><line x1="168" y1="126" x2="242" y2="130" stroke="#374151" stroke-width="2"/><text x="160" y="170" text-anchor="middle" font-size="12" fill="#6b7280">代表，Neo4j</text></svg>
- title: 取舍与选型
  desc: 用弱化事务与固定模式换扩展性，按访问模式选家族
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="100" fill="#fde68a"/><rect x="170" y="40" width="130" height="100" fill="#93c5fd"/><text x="85" y="80" text-anchor="middle" font-size="12">关系库</text><text x="85" y="105" text-anchor="middle" font-size="12">强事务 强模式</text><text x="235" y="80" text-anchor="middle" font-size="12" fill="#ffffff">NoSQL</text><text x="235" y="105" text-anchor="middle" font-size="12" fill="#ffffff">易扩展 灵活模型</text><text x="160" y="165" text-anchor="middle" font-size="12" fill="#6b7280">按场景搭配，不是取代</text></svg>
```

## 正文讲解

为什么有了功能完备的关系数据库，还会长出整个 NoSQL 家族？回到 2000 年代的真实压力：互联网数据量暴涨，而单机关系库**向上扩展**（换更强的机器）很快撞上价格与物理天花板；同时大量场景的数据根本不是整齐的表格——用户画像字段天天变、会话数据只是个带过期时间的字符串、社交关系要查"朋友的朋友喜欢什么"。**要么放弃固定模式，要么放弃单机**，NoSQL（Not Only SQL）选择了两者都松绑。

四个家族对应四种访问模式：**KV 存储**（如 Redis、DynamoDB）把一切简化为按键取值，读写路径极短，是缓存与会话的标配；**文档数据库**（如 MongoDB）存自描述的 JSON 文档，字段可以逐条不同，订单快照、内容管理很贴合；**宽列存储**（如 HBase、Cassandra）按列族组织海量行，写入吞吐极高，扛日志与消息流；**图数据库**（如 Neo4j）把关系当一等公民存点与边，三跳、五跳的关系查询不必像关系库那样反复 JOIN。

代价必须记牢：多数 NoSQL 弱化了跨文档事务与复杂查询，很多默认最终一致。所以选型的正确姿势不是"关系库过时了"，而是**按访问模式分而治之**——交易与强一致场景仍留在关系库，海量、多型、高吞吐的数据交给对应家族，一个系统里多存储共存是常态。

截至 2026-09，这个家族的边界还在松动：MongoDB 8.0 重点打磨了性能（新版 TCMalloc、复制与 reshard 优化），并把向量搜索能力纳入文档数据库——"文档库只管文档"的老印象需要更新。

```quiz
- type: single
  question: 业务要存亿级用户的在线会话（按会话 id 取出、带过期时间、字段简单、追求微秒级响应），最合适的 NoSQL 家族是？
  options:
    - KV 键值存储，如 Redis
    - 图数据库，如 Neo4j
    - 宽列存储，如 HBase
    - 文档数据库，如 MongoDB
  answer: 0
  explain: |-
    选项 A 正确：会话场景只有按键取值、设过期两个动作，KV 模型读写路径最短、延迟最低，Redis 还内置了 TTL 过期机制，是完全对口的选择。
    选项 B 错误：图数据库的强项是点边关系与多跳遍历，会话数据没有关系遍历需求，用它属于大材小用且延迟更高。
    选项 C 错误：宽列存储面向海量写入吞吐的批量场景，单键微秒级响应不是它的设计目标。
    选项 D 错误：文档数据库的优势在字段多变、结构复杂的数据，会话字段简单，用文档模型反而增加解析开销。
- type: scenario
  scenario: |-
    团队要重做内容社区：帖子的字段随类型变化明显（文字帖、投票帖、商品帖结构完全不同），每天新增帖子千万级且以写入为主，热门帖需要按 id 毫秒级读取，站内"可能认识的人"推荐需要查询三度以内好友关系。
  question: 四类数据需求与存储的搭配，哪一项最合理？
  options:
    - 帖子正文用文档数据库承接多型结构，热门帖读加速交给 KV 缓存，好友关系用图数据库
    - 全部数据放进一个 KV 存储，因为它的响应最快
    - 全部放进关系数据库并建满索引，保证功能完整
    - 好友关系用宽列存储，因为好友数量增长快
  answer: 0
  explain: |-
    选项 A 正确：多型结构正是文档模型的主场；按 id 毫秒级读热门内容用 KV 缓存挡在最前面；三度好友是典型的多跳遍历，图数据库存点边后一次查询即可，关系库要多层 JOIN，宽列做深度遍历也很吃力。三类存储各管一段，是社区类系统的常见架构。
    选项 B 错误：KV 只擅长按键存取，帖子的复杂结构查询与关系遍历都不支持，"响应快"不等于"什么都能干"。
    选项 C 错误：单库建索引解决不了千万级写入吞吐与多型结构的建模问题，三度关系查询在关系库中是多层自连接，代价高昂。
    选项 D 错误：宽列适合海量写入的扁平记录，深度关系遍历不是它的强项，好友关系的数据量级也远用不上宽列的吞吐优势。
- type: code
  question: 模拟 KV 存储的过期清理：items 是键值项数组，每项形如（含 key 与 expireAt 过期时间）；now 是当前逻辑时间。实现 aliveKeys：返回所有仍存活的 key 组成的数组（expireAt 大于 now 视为存活，等于视为过期），保持原顺序。
  entry: aliveKeys
  starter: |-
    function aliveKeys(items, now) {
      // items 如 [{"key": "a", "expireAt": 100}, {"key": "b", "expireAt": 200}]
      // now 是当前逻辑时间，expireAt 大于 now 的项视为存活
      // 返回存活的 key 数组，保持原有顺序
    }
  tests:
    - input: [[{"key": "a", "expireAt": 100}, {"key": "b", "expireAt": 200}], 150]
      expect: ["b"]
      name: a 已过期只剩 b
    - input: [[{"key": "a", "expireAt": 100}, {"key": "b", "expireAt": 200}], 50]
      expect: ["a", "b"]
      name: 都未过期按原顺序返回
    - input: [[{"key": "x", "expireAt": 300}], 300]
      expect: []
      name: 等于过期时刻视为过期
    - input: [[], 100]
      expect: []
      name: 空集合返回空数组
  solution: |-
    function aliveKeys(items, now) {
      var out = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].expireAt > now) {
          out.push(items[i].key);
        }
      }
      return out;
    }
  hint: 一次遍历，判断条件是严格大于，注意等于 expireAt 时已过期
```
