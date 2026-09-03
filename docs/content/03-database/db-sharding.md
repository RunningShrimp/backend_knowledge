---
id: db-sharding
title: 分库分表
module: 03-数据库与存储
level: L3
hot2026: false
oneLiner: 单表撑不住就按分片键水平拆分，代价是跨片查询与事务
prerequisites: [db-index, db-rdbms]
links:
  - id: db-replication
    reason: 分片解决写容量，复制解决读扩展与容灾，常组合使用
  - id: mq-partition
    reason: 消息队列的分区与数据库分片是同源的路由思想
  - id: db-index
    reason: 拆分后索引与查询设计必须跟着分片键走
interview:
  q: 分片键怎么选？跨片查询、扩容迁移怎么办？
  points: 分片键要覆盖主要查询路径，避免一次查询路由到全部分片；哈希分片分布均匀但扩容要迁移数据，范围分片利于范围查询但易热点；扩容常用成倍扩容或一致性哈希；跨片事务尽量通过设计规避，必要时引入最终一致或分布式事务
sources:
  - name: 小林coding：MySQL面试题
    url: https://www.xiaolincoding.com/interview/mysql.html
  - name: JavaGuide：MySQL常见面试题总结
    url: https://javaguide.cn/database/mysql/mysql-questions-01.html
---

## 生活类比

**分库分表就像图书馆扩容**。一个馆塞五千万册书时，找一本书要在巨型书库里走半天（单表查询慢），管理员登记新书要排长队（单库写入瓶颈）。扩容方案有两个方向：按学科分建多个馆（垂直拆分），或把同一学科的书按索书号均分到多个馆（水平分片）。

类比成立的地方：此后借书先看索书号判断去哪个馆（路由），各馆独立运转互不拖累。

类比失效的地方：图书馆的"跨馆借阅"顶多多跑一趟，数据库的跨分片 JOIN、跨片事务却是实打实的性能与一致性难题；而且数据库"搬馆"（扩容迁移）时要保证服务不停，比图书馆搬书复杂得多。

## 动画分镜

动画从一张被红色警报包围的巨型订单表开始：写入曲线顶到天花板。镜头拉远，订单表先按业务被搬进独立库（垂直分库），随后这张表横向切成四块，按 user_id 哈希落入四个库；一个查询请求带着 user_id 经过路由器动画算出 3 号分片，精准命中；最后一个不带分片键的查询被画成箭头扇出打到全部分片，红色警告标出"广播查询"的代价。

```steps
- title: 单表瓶颈
  desc: 数据量与写入量逼近单机极限，加索引和升配置都失效
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="40" width="180" height="70" fill="#fca5a5"/><text x="160" y="72" text-anchor="middle" font-size="13" fill="#b91c1c">订单表 5 亿行</text><text x="160" y="95" text-anchor="middle" font-size="12" fill="#b91c1c">单机写入见顶</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">纵向升级存在物理与成本上限</text></svg>
- title: 垂直拆分
  desc: 先按业务把不同表拆进不同库，分离冷热与写入压力
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="85" height="60" fill="#fde68a"/><text x="62" y="82" text-anchor="middle" font-size="12">订单库</text><rect x="117" y="55" width="85" height="60" fill="#93c5fd"/><text x="159" y="82" text-anchor="middle" font-size="12">商品库</text><rect x="214" y="55" width="85" height="60" fill="#86efac"/><text x="256" y="82" text-anchor="middle" font-size="12" fill="#166534">用户库</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">按业务边界拆，表与表分离</text></svg>
- title: 水平分片
  desc: 同一张表按分片键切成多份，分布到多个库表
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="85" y="25" width="150" height="28" fill="#fca5a5"/><text x="160" y="44" text-anchor="middle" font-size="12" fill="#ffffff">订单表 按用户拆</text><rect x="20" y="90" width="60" height="40" fill="#fde68a"/><rect x="95" y="90" width="60" height="40" fill="#fde68a"/><rect x="170" y="90" width="60" height="40" fill="#fde68a"/><rect x="245" y="90" width="60" height="40" fill="#fde68a"/><text x="50" y="115" text-anchor="middle" font-size="12">分片 0</text><text x="125" y="115" text-anchor="middle" font-size="12">分片 1</text><text x="200" y="115" text-anchor="middle" font-size="12">分片 2</text><text x="275" y="115" text-anchor="middle" font-size="12">分片 3</text><line x1="160" y1="53" x2="160" y2="86" stroke="#374151" stroke-width="2"/></svg>
- title: 路由计算
  desc: 请求携带分片键，哈希取模或范围映射定位唯一分片
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="80" height="36" fill="#93c5fd"/><text x="60" y="92" text-anchor="middle" font-size="12" fill="#ffffff">user_id</text><rect x="125" y="70" width="80" height="36" fill="#f59e0b"/><text x="165" y="92" text-anchor="middle" font-size="12" fill="#ffffff">路由器</text><rect x="240" y="30" width="60" height="26" fill="#fde68a"/><text x="270" y="48" text-anchor="middle" font-size="12">分片 2</text><line x1="100" y1="88" x2="121" y2="88" stroke="#374151" stroke-width="2"/><line x1="205" y1="80" x2="236" y2="48" stroke="#374151" stroke-width="2"/><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">哈希(user_id) 取模定位</text></svg>
- title: 跨片代价
  desc: 无分片键的查询要广播全部分片，跨片事务与 JOIN 变复杂
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="130" y="30" width="60" height="26" fill="#fca5a5"/><text x="160" y="48" text-anchor="middle" font-size="12" fill="#b91c1c">无分片键</text><line x1="160" y1="56" x2="55" y2="100" stroke="#ef4444" stroke-width="2"/><line x1="160" y1="56" x2="125" y2="100" stroke="#ef4444" stroke-width="2"/><line x1="160" y1="56" x2="195" y2="100" stroke="#ef4444" stroke-width="2"/><line x1="160" y1="56" x2="265" y2="100" stroke="#ef4444" stroke-width="2"/><rect x="30" y="105" width="50" height="24" fill="#fde68a"/><rect x="105" y="105" width="50" height="24" fill="#fde68a"/><rect x="180" y="105" width="50" height="24" fill="#fde68a"/><rect x="255" y="105" width="50" height="24" fill="#fde68a"/><text x="160" y="160" text-anchor="middle" font-size="12" fill="#b91c1c">广播全部 4 个分片，最贵路径</text></svg>
- title: 扩容迁移
  desc: 成倍扩容只搬一半数据，双写加校验实现平滑迁移
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="55" fill="#fde68a"/><text x="85" y="85" text-anchor="middle" font-size="12">4 分片</text><line x1="145" y1="87" x2="180" y2="87" stroke="#f59e0b" stroke-width="3"/><polygon points="180,81 192,87 180,93" fill="#f59e0b"/><rect x="196" y="60" width="110" height="55" fill="#86efac"/><text x="251" y="85" text-anchor="middle" font-size="12" fill="#166534">8 分片</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">模数翻倍后每片只迁一半数据</text></svg>
```

## 正文讲解

订单表涨到五亿行是什么体验？单表 B+ 树层级变深、缓冲池装不下热点页，即使命中索引也是上亿行里翻找；单库写入 TPS 顶到磁盘与连接数上限，从库再多也只分担读，**写瓶颈只能靠拆**。分库分表（Sharding）分两步走：先垂直拆——按业务边界把订单、商品、用户拆进独立库，这一步靠架构划分就能完成；不够再做水平拆——把同一张表按**分片键**切成 N 份，散布到多个数据库实例上。

水平分片的所有得失都系于分片键的选择。订单场景 90% 的查询带着 user_id，用它做分片键，买家查询一次精准路由；代价是卖家的"我店铺的所有订单"变成广播全分片，通常要靠异构一份按卖家维度组织的索引表来解决。分布策略上，哈希取模分布均匀但扩容要大规模搬数据，工程上用**成倍扩容**（4 片变 8 片时每片只迁一半）缓解；范围分片天然利于范围查询却容易热点。跨分片事务则是最深的水：能靠设计规避就规避（订单与库存拆开时用消息驱动最终一致），实在绕不开才上分布式事务——那正是本模块最后一站的主题。

分片是"用复杂度换容量"的重型武器，主流做法是引入 ShardingSphere 这类中间件在应用与数据库间做路由，让业务代码尽量无感知。**先垂直、后水平、能不拆就不拆**，是过来人的顺序建议。

```quiz
- type: single
  question: 订单系统 90% 的查询请求都携带 user_id，另有少量按订单号、按卖家的查询。选择哪个字段作为分片键最合理？
  options:
    - user_id，让占比最高的查询路径一次精准路由到单个分片
    - created_at，让数据按时间天然分散到各分片
    - 商品类目 id，让同类商品订单聚在一起便于统计
    - 随机数，保证每个分片的数据量绝对均匀
  answer: 0
  explain: |-
    选项 A 正确：分片键的第一原则是覆盖主要查询路径，90% 的请求带 user_id，用它分片后绝大多数查询一次命中单分片，不需要广播；按订单号查可异构映射表解决，按卖家查可建异构索引表。
    选项 B 错误：按时间分片后，绝大多数带 user_id 的查询不知道该去哪个分片，只能广播全部时间分片，主路径反而变贵；且当前时间分片会成为写入热点。
    选项 C 错误：买家查订单的请求大多不携带类目 id，主查询路径无法路由，同样退化为广播。
    选项 D 错误：随机分片虽然均匀，但任何查询都无法路由，所有查询都变成广播，等于放弃分片的最大收益。
- type: design
  question: 为一个电商平台设计订单表的分库分表方案。现状与要求：订单表已 5 亿行、单库写入 TPS 见顶；查询路径包括按 user_id 查我的订单（占比 85%）、按 order_id 查订单详情（占比 10%）、按 seller_id 查店铺订单（占比 5%，可容忍秒级延迟）；要求扩容时尽量少搬数据，方案要给出路由规则、跨片问题处理与迁移步骤。
  background: 团队使用 MySQL，已有按业务的垂直拆分（订单独立库），本次只解决订单单表的水平拆分；中间件可选 ShardingSphere 一类代理层。
  rubric:
    - 明确选择 user_id 作为分片键，并说明其覆盖了 85% 主查询路径
    - 给出具体分片算法（如 user_id 哈希对 16 或 32 取模），片数预留 2 到 4 倍增长空间
    - 指出按 order_id 查询的解法：订单号中嵌入分片位（基因法）或维护 id 到分片的映射表
    - 指出按 seller_id 查询的解法：异构一份按卖家维度的索引表或宽表，接受秒级延迟走异步同步
    - 说明写入路由由中间件完成、业务代码无感知，并给出分片键不缺失的约束（无分片键语句禁止或拦截）
    - 扩容方案采用成倍扩容（如 16 变 32），说明只需迁移一半数据并按位校验
    - 迁移步骤包含双写、全量校验、灰度切读、回滚预案
    - 识别跨片事务风险并给出规避策略（同用户订单落同分片、跨片操作走最终一致）
  reference: |-
    推荐方案：以 user_id 为分片键，哈希取模拆 16 个分片（预留到 32、64 的成倍扩容路径）。
    路由：分片 = hash(user_id) % 16；订单号生成时把 user_id 哈希的低位嵌入单号尾部，使按 order_id 查询无需查映射即可路由（基因法）。
    卖家查询：通过 binlog 或 MQ 异步同步订单摘要到按 seller_id 分片的索引表，查询先查索引表拿订单 id 列表再回源，容忍秒级延迟。
    约束：所有下单与查询 SQL 必须携带分片键，中间件拦截无分片键的全分片广播语句并告警。
    扩容：16 到 32 时按 hash % 32 重算，每个旧分片恰好一半数据迁往新分片；迁移期间新写双写新旧库，后台全量比对行数与抽样字段，校验通过后灰度切读，保留旧库一段时间作为回滚退路。
    事务：同一 user 的订单天然同分片保证单机事务；下单扣库存跨分片时，订单库本地事务加消息驱动库存最终一致，避免引入强一致分布式事务。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="20" width="70" height="30" fill="#93c5fd"/><text x="55" y="40" text-anchor="middle" font-size="12" fill="#ffffff">下单请求</text><rect x="125" y="20" width="80" height="30" fill="#f59e0b"/><text x="165" y="40" text-anchor="middle" font-size="12" fill="#ffffff">路由中间件</text><rect x="30" y="95" width="55" height="35" fill="#fde68a"/><rect x="100" y="95" width="55" height="35" fill="#fde68a"/><rect x="170" y="95" width="55" height="35" fill="#fde68a"/><rect x="240" y="95" width="55" height="35" fill="#fde68a"/><text x="57" y="117" text-anchor="middle" font-size="12">分片 0</text><text x="127" y="117" text-anchor="middle" font-size="12">分片 1</text><text x="197" y="117" text-anchor="middle" font-size="12">分片 2</text><text x="267" y="117" text-anchor="middle" font-size="12">分片 3</text><line x1="90" y1="50" x2="121" y2="50" stroke="#374151" stroke-width="2"/><line x1="165" y1="50" x2="165" y2="91" stroke="#374151" stroke-width="2"/><text x="160" y="165" text-anchor="middle" font-size="12" fill="#6b7280">携带分片键，一次命中一个分片</text></svg>
```
