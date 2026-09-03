---
id: cache-redis-data
title: Redis 数据结构与场景
module: 04-缓存
level: L2
hot2026: false
oneLiner: 以 Redis 为例：五种结构对应计数、对象、队列、去重与排行
prerequisites: [cache-pattern]
links:
  - id: cache-pattern
    reason: 结构选型要放在具体读写模式里考虑
  - id: cache-ttl
    reason: 任何结构都可以叠加过期时间使用
interview:
  q: Redis 有哪些常用数据结构？分别适合什么场景？
  points: String 存序列化值或做计数器；Hash 存对象并支持字段级读写；List 做简单队列或最新列表；Set 做去重、标签与共同关注；ZSet 做排行榜与按分数范围查询；选型取决于访问模式而不仅是存储形状（以 Redis 为例）
sources:
  - name: 牛客网：Redis 十大高频面试题详解
    url: https://www.nowcoder.com/discuss/775780163052236800
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
  - name: redis.io：What's New in Redis 8.0
    url: https://redis.io/docs/latest/develop/whats-new/8-0/
---

## 生活类比

厨房的收纳方式。保鲜袋（String）装整份食材，要拿全拿；分格调料盒（Hash）按格子取盐或取糖，互不打扰；叠盘架（List）从顶放从顶取；袜子分类筐（Set）只关心「有没有这一双」；按身高排队的队伍（ZSet）天然知道谁在前谁在后。

- 类比成立的地方：取用方式决定容器选择——要整体读写、要按字段改、要先进先出、要判存去重、要按分数排序，五种需求对应五种结构。
- 类比失效的地方：厨房选错容器顶多多费点事，而缓存选错结构会把本该 O(1) 或 O(logN) 的操作逼成应用层全量读写，性能与并发正确性双双受损。

## 动画分镜

分镜按五个结构依次给特写：String 的计数器跳表、Hash 的字段格、List 的双端管道、Set 的去重筐、ZSet 的计分板；每个特写配一个真实业务场景（阅读量、用户资料、消息列表、共同关注、排行榜）；最后一格给出选型口诀「先问怎么读写，再选结构」。

```steps
- title: String 计数器
  desc: 原子自增适合阅读量、库存余量与简单限流计数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="100" y="50" width="120" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="132" y="88" font-size="20">9987</text><text x="105" y="40" font-size="13">文章阅读量</text><text x="110" y="145" font-size="13">INCR 原子加一</text></svg>
- title: Hash 存对象
  desc: 对象拆字段存储，单改一个字段不必整体覆盖
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="45" width="200" height="90" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><line x1="60" y1="75" x2="260" y2="75" stroke="#ef4444" stroke-width="1"/><line x1="60" y1="105" x2="260" y2="105" stroke="#ef4444" stroke-width="1"/><text x="75" y="67" font-size="13">name 张三</text><text x="75" y="97" font-size="13">age  26</text><text x="75" y="127" font-size="13">city 北京</text><text x="60" y="160" font-size="13">按字段读写互不影响</text></svg>
- title: List 做队列
  desc: 双端进出构成简单队列，也可只保留最新 N 条动态
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="70" width="50" height="40" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="118" y="70" width="50" height="40" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="176" y="70" width="50" height="40" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><line x1="20" y1="90" x2="55" y2="90" stroke="#22c55e" stroke-width="3"/><line x1="231" y1="90" x2="270" y2="90" stroke="#3b82f6" stroke-width="3"/><polygon points="55,90 45,84 45,96" fill="#22c55e"/><polygon points="270,90 260,84 260,96" fill="#3b82f6"/><text x="18" y="75" font-size="13">入队</text><text x="252" y="75" font-size="13">出队</text></svg>
- title: Set 去重
  desc: 天然不重复，做标签、抽奖与共同关注
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="120" cy="90" r="45" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><circle cx="200" cy="90" r="45" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="95" y="85" font-size="12">小张关注</text><text x="185" y="85" font-size="12">小李关注</text><text x="108" y="103" font-size="12">交集即共同关注</text><text x="80" y="160" font-size="13">元素不重复</text></svg>
- title: ZSet 排行榜
  desc: 成员带分数自动排序，支持范围查询与名次查询
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="35" width="160" height="110" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="100" y="60" font-size="13">1 小李 980</text><text x="100" y="88" font-size="13">2 小张 950</text><text x="100" y="116" font-size="13">3 小王 920</text><text x="95" y="165" font-size="13">按分数自动有序</text></svg>
- title: 按访问模式选型
  desc: 先问怎么读写，再决定用什么结构
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="125" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="48" y="63" font-size="13">要判存去重</text><rect x="165" y="40" width="125" height="36" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="205" y="63" font-size="13">选 Set</text><rect x="30" y="95" width="125" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="48" y="118" font-size="13">要按分排序</text><rect x="165" y="95" width="125" height="36" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="200" y="118" font-size="13">选 ZSet</text></svg>
```

## 正文讲解

把数据搬进 Redis 只是第一步，选对数据结构才决定它好不好用。以 Redis 为例，最常用的五种结构各有性格：String 是万能口袋，存序列化 JSON、做计数器（INCR 原子自增）都行；Hash 把对象拆成字段，可以只改「年龄」不动「姓名」，既省传输也避免整体覆盖引发并发冲突；List 是双端管道，左进右出就是简单队列，也可以只保留最新的 N 条动态；Set 强调「唯一」，天然去重，求交集就是「共同关注」；ZSet 给每个成员配一个分数并自动排序，排行榜与延迟队列都靠它。

选型的关键不是数据「长什么样」，而是**访问模式**。同样是用户资料：只整体读写就用 String 存 JSON；频繁单改某字段、或按字段读取，Hash 更合适。同样是 id 集合：要判存在与去重用 Set；还要按分数排序取前 N 名，就得上 ZSet。结构选错不是不能用，而是把本该常数级或对数级的操作逼成应用层全量读写，性能与正确性（如并发覆盖）双输。

以 Redis 为例还有两条纪律。其一，所有结构都可以叠加过期时间，但同名写操作会覆盖整个 key 的值与 TTL。其二，Redis 的命令在主流部署模式下由单线程执行，INCR 这类命令天然原子，这也是它做计数器与简单限流器备受青睐的原因。

**截至 2026-09**：Redis 8.0（2025-05 GA）已把原 Stack 组件收编进内核——Query Engine、JSON、时序与概率结构随发行版内置，并新增面向相似检索的 Vector set（beta），选型时多数场景不再需要单独安装模块，详见本域新点「Redis 8 与内置查询引擎」（cache-redis8）。

```quiz
- type: single
  question: 需要实现一个积分排行榜，支持实时更新分数并随时查询前 100 名。以 Redis 为例，最合适的结构是？
  options:
    - String，每个用户存一个分数
    - List，按顺序追加用户名
    - Set，把上榜用户放在一起去重
    - ZSet，成员带分数自动排序并支持范围查询
  answer: 3
  explain: |-
    选项 A 错：String 只能逐个取分再在应用层排序，榜单大时每次查询都是全量计算。
    选项 B 错：List 不按分数排序，插入新分数要重排，也无法按名次范围高效查询。
    选项 C 错：Set 无序，只解决去重，回答不了「前 100 名是谁」。
    选项 D 对：ZSet 按分数有序，更新分数是对数级操作，取前 N 名用范围命令直接返回，正是排行榜的标配结构。
- type: scenario
  scenario: |-
    团队用 List 保存每个用户的「关注列表」，支持关注与取关。上线后发现同一对用户之间出现重复关注记录，取关后列表里仍残留数据，且「是否关注了某人」的判断需要遍历整个列表。
  question: 问题根源与更合适的结构是？
  options:
    - List 允许重复且按位置组织，判存只能遍历；应改用 Set，天然去重、判存常数级
    - List 本身有 bug，应换用 String 存 JSON 数组
    - 这是网络抖动导致的写入丢失，应加重试机制
    - 关注关系应放数据库，加缓存即可，无需改造结构
  answer: 0
  explain: |-
    选项 A 对：List 是有序可重复结构，重复点击关注会追加重复元素，判断是否关注只能线性扫描；Set 的语义就是不重复集合，添加自动去重、移除即取关、判存常数级，还能直接求两人关注交集做「共同关注」。
    选项 B 错：String 存 JSON 数组每次都要整体读写，还要防并发覆盖，比 List 更糟。
    选项 C 错：重复恰恰说明写入成功了多次，与写入丢失相反。
    选项 D 错：数据库方案可行但放弃了缓存收益，且判存与去重的痛点依然存在，结构语义才是问题核心。
- type: code
  question: 模拟一个排行榜：add 累加成员分数，top 返回前 k 名的名字数组（分数降序，同分按名字字典序升序）。
  entry: leaderboard
  starter: |-
    function leaderboard(ops) {
      // ops 元素形如 ["add", name, score] 或 ["top", k]
      // add 把分数累加到该成员；top 返回前 k 名名字数组
      // 同分成员按名字字典序升序排列
      // 返回所有 top 操作的结果组成的数组
    }
  tests:
    - input: [[["add", "a", 10], ["add", "b", 20], ["top", 2]]]
      expect: [["b", "a"]]
      name: 按分数降序返回
    - input: [[["add", "a", 10], ["add", "a", 5], ["top", 1]]]
      expect: [["a"]]
      name: 同名成员分数累加
    - input: [[["add", "b", 10], ["add", "a", 10], ["top", 2]]]
      expect: [["a", "b"]]
      name: 同分按名字字典序
    - input: [[["add", "a", 5], ["top", 3]]]
      expect: [["a"]]
      name: 不足k名返回全部
  solution: |-
    function leaderboard(ops) {
      const m = new Map();
      const out = [];
      for (const op of ops) {
        if (op[0] === "add") {
          m.set(op[1], (m.get(op[1]) || 0) + op[2]);
        } else {
          const sorted = [...m.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1));
          out.push(sorted.slice(0, op[1]).map((e) => e[0]));
        }
      }
      return out;
    }
  hint: 用 Map 累加分数，top 时先按分数降序、再按名字升序做稳定排序，然后截取前 k 个名字。
```
