---
id: cache-breakdown
title: 缓存击穿
module: 04-缓存
level: L2
hot2026: false
oneLiner: 热点 key 过期瞬间，大量并发同时回源拖垮数据库
prerequisites: [cache-pattern]
links:
  - id: cache-penetration
    reason: 与穿透同属三大经典问题，按数据是否存在精确区分
  - id: cache-avalanche
    reason: 与雪崩的区别在于失效范围是一个热点还是大面积
  - id: cache-redis-lock
    reason: 互斥重建可用 Redis 分布式锁实现
interview:
  q: 缓存击穿是怎么发生的？有哪些应对方案？
  points: 某个被高并发访问的热点 key 在过期瞬间，大量请求同时未命中并同时回源；主流方案是互斥锁重建，只放一个请求去查库，其余等待；或用逻辑过期，物理上不删除、异步刷新；热点数据也可预热并延长有效期
sources:
  - name: 牛客网：腾讯面试缓存穿透、击穿和雪崩
    url: https://www.nowcoder.com/discuss/757655282469134336
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
  - name: 掘金：字节飞书后端一面面经
    url: https://juejin.cn/post/7338731016738308133
---

## 生活类比

教室的饮水机（缓存）与锅炉房（数据库）。下课铃一响（热点 key 到期失效），五十个人同时按出水键（并发未命中），发现水被放空，于是全班一起冲向锅炉房打水，锅炉房瞬间挤爆。

- 类比成立的地方：失效的是「唯一的那台热门设备」（单个热点 key），失效瞬间的并发是同一时刻集体到达的，数据库承压来自重复的并发回源。
- 类比失效的地方：现实中大家会自然排队（人的社会性天然互斥），系统不会——必须显式实现互斥锁：选一个代表去打水，其他人原地等他回来灌满饮水机；「逻辑过期」则像饮水机永远显示有水，后台发现水快见底就悄悄换新的。

## 动画分镜

用一条时间轴呈现：过期前一秒命中率满格；过期瞬间请求洪峰同时未命中；切到数据库视角看连接数被瞬间拉满；再演示互斥锁方案——第一个请求拿到锁去查库，其余请求等待，新值就位后大家一起从缓存拿到数据。

```steps
- title: 热点平稳期
  desc: 爆款商品数据常驻缓存，绝大多数请求被缓存挡住
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="25" y="95" font-size="13">海量读</text><rect x="120" y="65" width="80" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="142" y="95" font-size="14">热点</text><rect x="235" y="65" width="70" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" opacity="0.4"/><text x="248" y="95" font-size="13" opacity="0.6">数据库</text><line x1="58" y1="90" x2="120" y2="90" stroke="#22c55e" stroke-width="3"/><text x="60" y="75" font-size="13">全部命中</text></svg>
- title: 过期瞬间到来
  desc: key 到期失效，缓存中关于它的数据被清除
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="60" width="80" height="55" rx="8" fill="#ffffff" stroke="#ef4444" stroke-width="2"/><text x="140" y="85" font-size="13">热点位</text><text x="142" y="105" font-size="13">已清空</text><text x="45" y="40" font-size="13">TTL 到期时刻</text><line x1="20" y1="140" x2="300" y2="140" stroke="#94a3b8" stroke-width="2"/><polygon points="300,140 288,134 288,146" fill="#94a3b8"/><line x1="160" y1="140" x2="160" y2="118" stroke="#ef4444" stroke-width="2"/></svg>
- title: 并发同时未命中
  desc: 同一瞬间成百上千个请求发现缓存空了
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="50" r="13" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><circle cx="40" cy="90" r="13" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><circle cx="40" cy="130" r="13" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="30" y="55" font-size="12">R1</text><text x="30" y="95" font-size="12">R2</text><text x="30" y="135" font-size="12">R3</text><rect x="150" y="60" width="80" height="55" rx="8" fill="#ffffff" stroke="#ef4444" stroke-width="2"/><text x="168" y="92" font-size="13">缓存空</text><line x1="53" y1="50" x2="150" y2="80" stroke="#ef4444" stroke-width="2"/><line x1="53" y1="90" x2="150" y2="88" stroke="#ef4444" stroke-width="2"/><line x1="53" y1="130" x2="150" y2="98" stroke="#ef4444" stroke-width="2"/></svg>
- title: 全部涌向数据库
  desc: 每个请求都独立查库重建，数据库连接被瞬间占满
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="70" height="60" rx="8" fill="#ffffff" stroke="#ef4444" stroke-width="2"/><text x="32" y="95" font-size="13">缓存空</text><rect x="220" y="60" width="80" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><line x1="90" y1="75" x2="220" y2="75" stroke="#ef4444" stroke-width="3"/><line x1="90" y1="90" x2="220" y2="90" stroke="#ef4444" stroke-width="3"/><line x1="90" y1="105" x2="220" y2="105" stroke="#ef4444" stroke-width="3"/><text x="115" y="65" font-size="13">重复并发查库</text></svg>
- title: 互斥锁重建
  desc: 只放一个请求去查库，其余等待结果后共享缓存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="60" r="13" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="28" y="65" font-size="12">R1</text><circle cx="40" cy="110" r="13" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="28" y="115" font-size="12">R2</text><rect x="160" y="50" width="70" height="40" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="172" y="75" font-size="12">数据库</text><rect x="160" y="110" width="70" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="175" y="135" font-size="12">缓存</text><line x1="53" y1="60" x2="160" y2="70" stroke="#22c55e" stroke-width="2"/><text x="60" y="48" font-size="12">持锁查库</text><line x1="53" y1="110" x2="160" y2="128" stroke="#94a3b8" stroke-width="2" stroke-dasharray="5 4"/><text x="60" y="145" font-size="12">等待</text></svg>
- title: 缓存恢复命中
  desc: 新值写回缓存，流量重新回到内存级路径
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="27" y="95" font-size="14">用户</text><rect x="120" y="65" width="80" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="142" y="95" font-size="14">热点</text><rect x="235" y="65" width="70" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2" opacity="0.35"/><text x="248" y="95" font-size="13" opacity="0.5">数据库</text><line x1="58" y1="90" x2="120" y2="90" stroke="#22c55e" stroke-width="3"/><text x="60" y="75" font-size="13">恢复命中</text></svg>
```

## 正文讲解

大促当晚，爆款商品的详情数据一直稳稳待在缓存里，每秒五千的读请求几乎全被内存消化。到了第 30 分钟整，这个 key 的过期时间到了——缓存把它清掉，下一次请求必须回源。麻烦在于这不是一次请求，而是同一瞬间涌来的五千个并发：它们几乎同时发现缓存空了，于是同时去查数据库、同时尝试回填。数据库要在几十毫秒内接住原本由缓存挡住的五千次查询，连接池瞬间耗尽，超时顺着调用链向上蔓延。这就是缓存击穿（Cache Breakdown）：一个热点 key 在过期瞬间的并发回源风暴。

它与穿透的区别要记牢：击穿的数据**真实存在**，只是恰好过期；穿透的数据**根本不存在**。它与雪崩的区别在范围：击穿是一个热点，雪崩是大面积失效。

主流对策有三类。互斥锁重建：只放一个请求去查库并回填，其余请求短暂等待后直接读新缓存，代价是等待会拉长个别请求的延迟。逻辑过期：热点数据物理上不设过期，把过期时间存在值里；读到「逻辑上已过期」就触发一个异步线程刷新，读请求永远拿到旧值或新值，而不是空。热点预热与延长有效期：明知要被疯抢的数据，提前灌进缓存并设置足够长的过期时间，从源头降低失效概率。

```quiz
- type: single
  question: 关于缓存击穿，下列说法正确的是？
  options:
    - 请求数据在缓存和数据库中都不存在，导致每次都回源
    - 热点数据过期瞬间，大量并发同时未命中并同时回源
    - 大量 key 在同一时刻集中失效，数据库瞬间承压
    - 缓存与数据库中的值不一致，读到了旧数据
  answer: 1
  explain: |-
    选项 A 错：这是缓存穿透的定义，穿透与击穿的判别点就在于数据是否存在。
    选项 B 对：击穿的三个关键词是热点 key、过期瞬间、并发回源，缺一不可。
    选项 C 错：这是缓存雪崩，区别在于失效范围是一个热点还是大面积 key。
    选项 D 错：这是缓存一致性问题，与并发回源风暴无关。
- type: scenario
  scenario: |-
    大促零点，某爆款商品的缓存 key 恰好到期失效。瞬时约 5000 QPS 同时查询该商品，数据库连接池迅速耗尽，大量请求超时。团队紧急讨论修复方案。
  question: 下列哪个方案最对症？
  options:
    - 把数据库最大连接数调大一倍，让回源请求都能排上队
    - 引入互斥锁，只允许一个请求回源重建缓存，其余请求等待结果
    - 把所有商品缓存都改成永不过期，一劳永逸
    - 对该接口做主从切换，把读压力分散到从库
  answer: 1
  explain: |-
    选项 A 错：放大连接数只是让数据库更慢地处理更多请求，5000 个并发查询本身就能把 CPU 与 I/O 打满，治标不治本。
    选项 B 对：击穿的根因是同一瞬间的并发重复回源，互斥锁让查库重建只发生一次，其余请求在结果写回缓存后直接读缓存，正面消除风暴。
    选项 C 错：所有 key 永不过期会让内存持续膨胀，且数据更新后旧值长期存在；通常只对极少数热点用「逻辑过期」变体，不适合全量 key。
    选项 D 错：主从切换解决的是实例故障问题，5000 个并发查询分散到从库同样会压垮它，与击穿机理无关。
- type: judge
  question: 判断：逻辑过期方案中，热点数据在物理上会一直保留在缓存里，不会因到期被删除。
  answer: true
  explain: 对。逻辑过期的做法是不给 key 设置真实的过期时间（或设得很长），而是把过期时间存进 value；读到「逻辑上已过期」的数据时返回旧值并触发异步重建。因此缓存中始终有数据，读请求不会看到缓存为空的瞬间，代价是短时间内可能读到旧值。
- type: code
  question: 模拟互斥重建的查库计数器：同一瞬间到达的一批请求中，每个未缓存的 key 只允许一个请求真正查库，统计总查库次数。
  entry: dbLoadCount
  starter: |-
    function dbLoadCount(batches) {
      // batches 为二维数组，每个子数组表示同一瞬间到达的一批请求，元素为请求的 key
      // 模拟互斥重建：某 key 未被缓存时，只有一个请求真正查库并回填
      // 缓存一经重建就一直有效（本题不考虑再次过期）
      // 返回总查库次数
    }
  tests:
    - input: [[["hot", "hot", "hot"]]]
      expect: 1
      name: 同批并发热点key只查一次
    - input: [[["hot", "hot"], ["hot", "other"]]]
      expect: 2
      name: 跨批命中缓存后不再查库
    - input: [[["a"], ["b"], ["a"]]]
      expect: 2
      name: 重复key跨批只查一次
    - input: [[["x", "y"], ["x", "y"]]]
      expect: 2
      name: 两个key各重建一次
  solution: |-
    function dbLoadCount(batches) {
      const cache = new Set();
      let loads = 0;
      for (const batch of batches) {
        for (const key of batch) {
          if (!cache.has(key)) {
            loads++;
            cache.add(key);
          }
        }
      }
      return loads;
    }
  hint: 用一个集合表示已重建的缓存，遍历每批请求，未缓存的 key 计一次查库并加入集合。
```
