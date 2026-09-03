---
id: cache-why
title: 为什么需要缓存
module: 04-缓存
level: L1
hot2026: false
oneLiner: 用一层更快的存储挡在数据库前面，拿空间与一致性成本换吞吐
prerequisites: []
links:
  - id: cache-pattern
    reason: 缓存思维要通过旁路缓存等读写模式落地
  - id: cache-local
    reason: 本地缓存与分布式缓存是缓存的两种部署形态
interview:
  q: 为什么要引入缓存？它解决了什么问题、又付出了什么代价？
  points: 数据库读受磁盘 I/O 与连接数限制；缓存用内存级速度承接热点读，降低延迟并保护数据库；代价是多存一份副本带来的不一致风险、失效与淘汰的复杂度以及额外运维成本
sources:
  - name: 美团技术团队《缓存那些事》
    url: https://tech.meituan.com/2017/03/17/cache-about.html
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
---

## 生活类比

把数据库想象成城市郊区的**中央仓库**，把缓存想象成你家楼下的**便利店**。买瓶水你不会跑郊区，直接下楼就行——便利店离你近（内存远快于磁盘），而且常买的东西早就备好了货（热点数据提前加载）。

- 类比成立的地方：距离差对应速度差；提前备货对应缓存预热；中央仓库是唯一货源，对应数据库才是数据的源头。
- 类比失效的地方：便利店的货永远是现货正品，而缓存里的数据可能**过期、与源头不一致**——缓存本质是副本，不是真相；便利店备货不占你家的柜子，缓存却实打实消耗内存。

## 动画分镜

分镜从「没有缓存的世界」讲起，先让观众看到数据库在流量高峰下的窘迫；随后用一张请求分布图引出「热点集中」的事实并引入缓存层；再用命中与未命中两条路径做对比；最后一个镜头把命中率进度条和数据库负载放在同一画面，点出「命中率决定数据库压力」的核心结论。

```steps
- title: 全部直达数据库
  desc: 每个读请求都由数据库处理，磁盘 I/O 慢，高峰期请求大量排队
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="45" cy="90" r="20" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="30" y="95" font-size="14">用户</text><rect x="200" y="65" width="90" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="215" y="95" font-size="14">数据库</text><line x1="65" y1="90" x2="200" y2="90" stroke="#f59e0b" stroke-width="2"/><text x="90" y="78" font-size="13">全部请求</text><text x="90" y="118" font-size="13">排队变慢</text></svg>
- title: 观察请求分布
  desc: 少数热点数据被反复读取，大部分流量其实集中在小部分数据上
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="34" height="100" fill="#ef4444"/><rect x="74" y="95" width="34" height="45" fill="#f97316"/><rect x="118" y="115" width="34" height="25" fill="#facc15"/><rect x="162" y="128" width="34" height="12" fill="#84cc16"/><text x="26" y="158" font-size="13">热点数据</text><text x="150" y="158" font-size="13">长尾数据</text><text x="30" y="30" font-size="13">请求量集中在少数数据上</text></svg>
- title: 引入缓存层
  desc: 在应用与数据库之间加一层内存存储，把热点数据提前放进去
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="27" y="95" font-size="14">用户</text><rect x="110" y="65" width="80" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="132" y="95" font-size="14">缓存</text><rect x="225" y="65" width="80" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="244" y="95" font-size="14">数据库</text><line x1="190" y1="90" x2="225" y2="90" stroke="#f59e0b" stroke-width="2"/><text x="188" y="75" font-size="13">回源</text></svg>
- title: 请求先查缓存
  desc: 命中则由内存直接返回，延迟从毫秒级降到微秒级
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="27" y="95" font-size="14">用户</text><rect x="110" y="65" width="80" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="132" y="95" font-size="14">缓存</text><rect x="225" y="65" width="80" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" opacity="0.35"/><text x="244" y="95" font-size="14" opacity="0.5">数据库</text><line x1="58" y1="90" x2="110" y2="90" stroke="#22c55e" stroke-width="3"/><text x="58" y="75" font-size="13">命中返回</text></svg>
- title: 未命中再回源
  desc: 缓存没有的数据才查数据库，查到后写回缓存供下次使用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="42" y="95" font-size="14">缓存</text><rect x="220" y="65" width="80" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><line x1="100" y1="75" x2="220" y2="75" stroke="#f59e0b" stroke-width="2"/><text x="120" y="65" font-size="13">查库</text><line x1="220" y1="105" x2="100" y2="105" stroke="#22c55e" stroke-width="2"/><text x="115" y="125" font-size="13">结果回填</text></svg>
- title: 命中率决定压力
  desc: 命中率越高，落到数据库的请求越少，系统整体吞吐越高
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="110" height="22" rx="11" fill="#f1f5f9" stroke="#94a3b8"/><rect x="40" y="60" width="99" height="22" rx="11" fill="#22c55e"/><text x="52" y="76" font-size="13" fill="#ffffff">命中90%</text><rect x="40" y="100" width="110" height="22" rx="11" fill="#f1f5f9" stroke="#94a3b8"/><rect x="40" y="100" width="22" height="22" rx="11" fill="#f59e0b"/><text x="68" y="116" font-size="13">回源10%</text><text x="165" y="76" font-size="13">缓存扛下大头</text><text x="165" y="116" font-size="13">数据库轻装上阵</text></svg>
```

## 正文讲解

想象你刚上线一个商品详情页，日活几千时一切正常。产品火了之后，同一件爆款商品每秒被打开上万次，每次打开都要查一次数据库。数据库的读路径依赖磁盘 I/O 和有限的连接数，很快 CPU 与连接池双双告急，页面响应从 50 毫秒涨到 3 秒。

解决思路很朴素：既然大家反复问的是同一批数据，为什么不把答案放在一个更快的地方？这就是缓存（Cache）：在应用和数据库之间加一层内存存储，数据从数据库加载一次，之后的读请求都由内存直接回答。内存访问比磁盘快几个数量级，缓存服务的并发能力也远高于数据库，于是一部分请求延迟大幅降低，数据库则被整体保护起来。

缓存能创造价值有两个业务前提：**读多写少**，以及**访问有热点**。如果每次读的数据都不同，或者数据刚缓存就被改掉，缓存的价值会大打折扣。同时必须认清代价——缓存只是副本，源数据更新后它可能暂时是旧的，于是衍生出失效策略、淘汰策略与一致性这些后续话题。

工程上的判断顺序通常是：先优化慢查询与索引，确实扛不住再上缓存；上了缓存就要盯住命中率，命中率突然下跌，往往就是数据库报警的前奏。

```quiz
- type: multi
  question: 引入缓存之后，下列说法正确的有哪些？
  options:
    - 热点读请求的响应延迟通常会更低
    - 数据库承受的读压力通常会变小
    - 缓存中的数据在任何时刻都一定与数据库完全一致
    - 团队需要额外处理缓存失效、淘汰与一致性等问题
  answer: [0, 1, 3]
  explain: |-
    选项 A 对：缓存基于内存，读取速度远快于数据库的磁盘 I/O 路径，命中时延迟显著降低。
    选项 B 对：命中缓存的请求不再落到数据库，数据库只需承接未命中的回源流量。
    选项 C 错：缓存只是数据的副本，源数据更新后存在不一致窗口，一致性恰恰是缓存引入的核心代价之一。
    选项 D 对：多存一份副本就多一套同步逻辑，失效策略、淘汰策略与一致性保证都是新增的工程复杂度。
- type: single
  question: 下列哪类数据最适合放入缓存？
  options:
    - 读多写少、访问集中的商品详情数据
    - 每笔都要求强一致且频繁变更的账户实时余额
    - 只会访问一次的一次性日志流水
    - 访问 key 完全随机、无热点可言的数据
  answer: 0
  explain: |-
    选项 A 对：读多写少且有热点，意味着同一份数据可以被反复复用，缓存收益最大。
    选项 B 错：余额频繁变更且对一致性要求极高，缓存的旧值可能造成资金错误，通常直接读库并依赖数据库自身机制。
    选项 C 错：只访问一次的数据没有复用价值，缓存它只是浪费内存。
    选项 D 错：没有热点意味着命中率极低，大部分请求仍会回源到数据库，还白白占用内存。
- type: judge
  question: 判断：缓存本质上是用额外的存储空间和短暂的数据不一致风险，换取读性能与对数据库的保护。
  answer: true
  explain: 对。缓存的核心逻辑是空间换时间：多花一份内存存放副本，换来更低的读延迟和更小的数据库压力；而副本与源数据之间存在不一致窗口，这正是它的固有代价，也是后续一致性话题的由来。
```
