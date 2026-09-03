---
id: cache-penetration
title: 缓存穿透
module: 04-缓存
level: L2
hot2026: false
oneLiner: 查询根本不存在的数据，缓存永远不命中，请求每次打到数据库
prerequisites: [cache-pattern]
links:
  - id: cache-bloom
    reason: 布隆过滤器是拦截穿透请求的常用手段
  - id: cache-breakdown
    reason: 与击穿、雪崩构成三大经典问题，需精确区分
interview:
  q: 缓存穿透和缓存击穿有什么区别？
  points: 穿透是查询根本不存在的数据，缓存与数据库里都没有，每次都回源；击穿是存在的热点 key 过期瞬间的并发回源；穿透靠布隆过滤器与空值缓存拦截，击穿靠互斥重建与逻辑过期化解
sources:
  - name: 牛客网：腾讯面试缓存穿透、击穿和雪崩
    url: https://www.nowcoder.com/discuss/757655282469134336
  - name: 阿里云开发者社区《Redis 缓存穿透和雪崩相关概念》
    url: https://developer.aliyun.com/article/1098715
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
---

## 生活类比

快递驿站查件。有人每天来问几百个根本不存在的单号，驿站小黑板（缓存）上当然查不到，只能打电话问总仓（数据库），总仓也查无此件。问题在于没人把「这个单号查无此件」记到小黑板上，于是同一个人第二天继续问，总仓电话被打爆。

- 类比成立的地方：不存在的结果从未被记住，导致每一次查询都要打扰源头——这正是穿透「缓存形同虚设」的本质。
- 类比失效的地方：现实中的驿站员很快会拒绝接听并拉黑对方（人有天然的防御直觉），系统不会，必须显式实现布隆过滤器、参数校验或空值缓存。

## 动画分镜

先画一条健康的查询链路作为对照；随后攻击者的随机 id 请求逐个穿过空空如也的缓存层直达数据库，数据库请求曲线陡增；再演示空值缓存把重复的空结果按住，以及布隆过滤器在缓存之前直接拒绝非法 id 的对比画面。

```steps
- title: 健康查询链路
  desc: 正常 id 先查缓存，未命中查库并回填，数据库只承受少量回源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="27" y="95" font-size="14">用户</text><rect x="110" y="65" width="80" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="132" y="95" font-size="14">缓存</text><rect x="225" y="65" width="80" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="244" y="95" font-size="14">数据库</text><line x1="190" y1="90" x2="225" y2="90" stroke="#22c55e" stroke-width="2"/><text x="186" y="75" font-size="13">少量回源</text></svg>
- title: 攻击者到来
  desc: 恶意脚本批量生成数据库中不存在的随机 id 发起请求
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="30" y="85" font-size="13">恶意脚本</text><text x="35" y="105" font-size="13">随机id</text><rect x="220" y="60" width="80" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="232" y="95" font-size="14">数据库</text><line x1="100" y1="90" x2="220" y2="90" stroke="#ef4444" stroke-width="3"/><text x="115" y="78" font-size="13">海量假请求</text></svg>
- title: 缓存永远未命中
  desc: 数据不存在，缓存中自然没有，命中率趋近于零
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="90" height="70" rx="8" fill="#ffffff" stroke="#ef4444" stroke-width="2"/><text x="35" y="85" font-size="13">缓存层</text><text x="32" y="110" font-size="13">空空如也</text><circle cx="200" cy="90" r="16" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="187" y="95" font-size="13">请求</text><line x1="110" y1="90" x2="184" y2="90" stroke="#ef4444" stroke-width="2" stroke-dasharray="6 4"/><text x="112" y="75" font-size="13">查不到</text></svg>
- title: 穿透直达数据库
  desc: 每个请求都落到数据库，读压力全由数据库硬扛
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="70" height="60" rx="8" fill="#ffffff" stroke="#ef4444" stroke-width="2"/><text x="35" y="95" font-size="13">缓存</text><rect x="220" y="60" width="80" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><line x1="90" y1="80" x2="220" y2="80" stroke="#ef4444" stroke-width="3"/><line x1="90" y1="100" x2="220" y2="100" stroke="#ef4444" stroke-width="3"/><line x1="90" y1="115" x2="220" y2="115" stroke="#ef4444" stroke-width="2"/><text x="120" y="70" font-size="13">穿透直达</text></svg>
- title: 空值缓存拦截
  desc: 把空结果也缓存一小段时间，重复的假 id 被挡在缓存层
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="100" height="70" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="35" y="82" font-size="13">缓存层</text><text x="30" y="105" font-size="13">记录空值短TTL</text><circle cx="230" cy="45" r="14" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="222" y="50" font-size="13">请求</text><line x1="200" y1="52" x2="125" y2="70" stroke="#22c55e" stroke-width="2"/><text x="140" y="150" font-size="13">重复假id不再回源</text></svg>
- title: 布隆过滤器拦截
  desc: 在缓存之前判定一定不存在的 id 直接拒绝，不再回源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="35" cy="90" r="15" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="25" y="95" font-size="13">请求</text><rect x="85" y="60" width="90" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="93" y="88" font-size="13">布隆过滤器</text><text x="100" y="108" font-size="13">判定不存在</text><rect x="220" y="60" width="80" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><line x1="50" y1="90" x2="85" y2="90" stroke="#22c55e" stroke-width="2"/><line x1="175" y1="90" x2="195" y2="90" stroke="#ef4444" stroke-width="2"/><text x="180" y="75" font-size="13">拒绝</text></svg>
```

## 正文讲解

商品详情接口上线三个月后突然告警：凌晨两点 QPS 从 800 涨到 2 万，数据库 CPU 打满。排查发现请求都来自同一批 IP，参数是随机生成的商品 id——数据库里根本没有这些商品。诡异的是缓存命中率接近零：不是缓存失效了，而是这些数据**从未存在过**，永远不可能被缓存命中。这就是缓存穿透（Cache Penetration）：查询的数据在缓存和数据库中都不存在，导致每个请求都穿透缓存直达数据库。

正常业务也会偶然触发，但穿透的威力在恶意流量下被放大：攻击者批量伪造 key，成本极低，你的数据库却要为每个假 key 买单。

对症的思路有两条。第一条是**把空结果也缓存**：数据库查不到就往缓存写一个约定的空标记，配一个较短的过期时间，这样同一个假 key 的重复请求会被缓存挡住；缺点是攻击者每次换新 key 就失效，还会占用额外内存。第二条是**在更前面拦截**：用布隆过滤器把数据库全量 id 建成一个「存在性索引」，请求先问它，判定不存在的直接拒绝，根本不查缓存和数据库；此外入口的参数校验（如 id 格式、长度、合法性）也能过滤掉大部分低质攻击。两者通常组合使用，布隆过滤器的原理下一节展开。

与击穿、雪崩的区分是高频考点，口诀看两点：数据存在吗？失效范围多大？数据不存在是穿透，一个热点过期是击穿，大面积失效是雪崩。

```quiz
- type: single
  question: 恶意用户用大量随机且不存在的商品 id 请求详情接口，缓存与数据库都没有这些数据。这属于哪类问题？
  options:
    - 缓存穿透，因为数据在缓存和数据库中都不存在，请求每次都回源
    - 缓存击穿，因为请求绕过了缓存
    - 缓存雪崩，因为数据库压力突然增大
    - 缓存不一致，因为缓存里查不到数据
  answer: 0
  explain: |-
    选项 A 对：穿透的定义特征就是「查询的数据在缓存与数据库中都不存在」，任何正常的缓存策略都拦不住，每个请求都落到数据库。
    选项 B 错：击穿的前提是数据真实存在，只是热点 key 在过期瞬间被并发打穿，与「数据根本不存在」完全不同。
    选项 C 错：雪崩是大面积 key 同时失效或缓存整体宕机造成的流量洪峰，起因是「曾经缓存过」，不是「从未存在」。
    选项 D 错：不一致问题指缓存与数据库的值不同，本题两边都没有数据，不属于值不一致。
- type: scenario
  scenario: |-
    凌晨两点，商品详情接口的 QPS 从平时的 800 突涨到 2 万，数据库 CPU 打满并出现大量慢查询。排查发现请求全部来自同一批 IP，参数是随机生成的商品 id，缓存命中率接近 0，这些 id 在数据库中都不存在。
  question: 最可能发生了什么问题？下列哪组应对措施最对症？
  options:
    - 缓存击穿，应给热点商品设置永不过期
    - 缓存雪崩，应把过期时间加上随机抖动
    - 缓存穿透，应在入口做参数校验或布隆过滤器，并对空结果做空值缓存
    - 缓存不一致，应改为先删缓存再更新数据库
  answer: 2
  explain: |-
    选项 A 错：击穿的前提是热点数据真实存在、只是在过期瞬间被并发打穿；本题数据根本不存在，也看不出单一热点 key。
    选项 B 错：雪崩是大量已有 key 同时失效或缓存整体宕机，本题命中率接近 0 且请求参数是随机 id，特征不符。
    选项 C 对：不存在的数据永远无法被缓存命中，每个请求都穿透到数据库，同时具备攻击来源集中、随机参数、命中率归零三个特征；参数校验与布隆过滤器能提前拦截，空值缓存则把空结果也存起来挡住重复请求，两者是对症组合。
    选项 D 错：一致性问题的表现是读到旧值，与数据库被打满、命中率归零无关。
- type: judge
  question: 判断：只要给缓存设置足够长的过期时间，就能防止缓存穿透。
  answer: false
  explain: 错。穿透的根源是数据在数据库中也不存在，无论过期时间多长，缓存里都永远不会有这条数据，无法命中。对抗穿透要靠空值缓存（把空结果存起来）、布隆过滤器（提前判定不存在）与入口参数校验，而不是调整已有数据的过期时间。
- type: code
  question: 实现一个统计数据库查询次数的模拟器，验证空值缓存对穿透的拦截效果。
  entry: countDbQueries
  starter: |-
    function countDbQueries(requests, existingIds, cacheNull) {
      // requests 为按顺序到达的请求 id 数组
      // existingIds 为数据库中真实存在的 id 数组
      // cacheNull 为 true 时空结果也写入缓存，为 false 时空结果不缓存
      // 规则：缓存命中不查库；未命中查库一次；查到真实数据的请求总是回填缓存
      // 返回总查库次数
    }
  tests:
    - input: [["x", "x", "x"], [], false]
      expect: 3
      name: 无空值缓存时同一假id反复穿透
    - input: [["x", "x", "x"], [], true]
      expect: 1
      name: 空值缓存让重复假id只查一次
    - input: [["a", "a", "b"], ["a", "b"], true]
      expect: 2
      name: 不同真实id各查一次
    - input: [["a", "b", "a", "b"], ["a"], false]
      expect: 3
      name: 假id不缓存时每次穿透
    - input: [["a", "b", "a", "b"], ["a"], true]
      expect: 2
      name: 空值缓存拦下假id重复查询
  solution: |-
    function countDbQueries(requests, existingIds, cacheNull) {
      const db = new Set(existingIds);
      const cache = new Set();
      let queries = 0;
      for (const id of requests) {
        if (cache.has(id)) continue;
        queries++;
        if (db.has(id) || cacheNull) {
          cache.add(id);
        }
      }
      return queries;
    }
  hint: 用一个集合记录已缓存的结果，注意空结果是否缓存取决于 cacheNull 参数。
```
