---
id: cache-eviction
title: LRU、LFU 与 FIFO 淘汰
module: 04-缓存
level: L2
hot2026: false
oneLiner: 内存写满后按 LRU、LFU 或 FIFO 策略淘汰旧数据腾空间
prerequisites: [cache-ttl]
links:
  - id: cache-ttl
    reason: 过期删除与容量淘汰是两套互补机制
  - id: os-oom
    reason: 同为内存耗尽问题，进程内是 OOM，缓存内是淘汰
  - id: cache-multilevel
    reason: 各级缓存的容量上限都依赖淘汰策略
interview:
  q: LRU 和 LFU 有什么区别？以 Redis 为例它用的是哪种？
  points: LRU 淘汰最久未被访问的 key，LFU 淘汰访问频次最低的 key；LRU 实现简单但怕偶发批量扫描污染，LFU 抗扫描但要维护频次与衰减；以 Redis 为例采用近似 LRU（随机采样而非全局排序），4.0 起提供 LFU 模式
sources:
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
  - name: 美团技术团队《缓存那些事》
    url: https://tech.meituan.com/2017/03/17/cache-about.html
---

## 生活类比

图书馆的存包柜。管理员定期清柜腾位子，规则有三种：FIFO 是「最早存包的先清走」，LRU 是「最久没人开柜取包的先清走」，LFU 是「整个学期开柜次数最少的先清走」。

- 类比成立的地方：三种规则对应三种「热度」的定义——按时间先后、按最近访问、按访问频率，缓存淘汰算法正是在这几种热度定义里做选择。
- 类比失效的地方：现实里管理员能记住每个柜子的完整历史，而缓存的淘汰必须在有限内存与极低耗时内完成，所以真实系统常用近似实现（如以 Redis 为例的采样式 LRU），不会维护全局精确排序。

## 动画分镜

分镜先呈现内存水位触顶的画面，随后依次演示 FIFO 按先后出队、LRU 按最近访问排序淘汰、LFU 按频次计数淘汰三个机制的对比；最后一个镜头回到线上，展示批量扫描把 LRU「骗」了、命中率骤跌的曲线。

```steps
- title: 容量触顶
  desc: 新数据不断写入，缓存内存达到上限
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="240" height="100" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><rect x="40" y="60" width="240" height="80" rx="6" fill="#ef4444"/><text x="110" y="105" font-size="14" fill="#ffffff">内存占用 98%</text><text x="110" y="30" font-size="13">新数据还在写入</text></svg>
- title: 触发淘汰
  desc: 不能任由写入失败或挤爆内存，需按策略移除旧数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="48" y="88" font-size="13">内存已满</text><text x="55" y="105" font-size="13">触发淘汰</text><rect x="185" y="60" width="105" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="203" y="88" font-size="13">选择策略</text><text x="210" y="105" font-size="13">腾出空间</text></svg>
- title: FIFO 先来先走
  desc: 按写入时间排队，与访问热度完全无关
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="70" width="55" height="40" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="40" y="95" font-size="13">最早</text><rect x="90" y="70" width="55" height="40" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="155" y="70" width="55" height="40" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="220" y="70" width="55" height="40" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="240" y="95" font-size="13">最新</text><line x1="52" y1="125" x2="100" y2="145" stroke="#ef4444" stroke-width="2"/><text x="95" y="160" font-size="13">先来先出</text></svg>
- title: LRU 最近最少用
  desc: 优先移除最久未被访问的数据，贴合时间局部性
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="80" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="42" y="77" font-size="13">最久未用</text><rect x="120" y="55" width="80" height="34" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="145" y="77" font-size="13">较近用</text><rect x="210" y="55" width="80" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="238" y="77" font-size="13">刚用过</text><line x1="70" y1="89" x2="70" y2="125" stroke="#ef4444" stroke-width="2"/><text x="40" y="145" font-size="13">淘汰它</text></svg>
- title: LFU 频次最低
  desc: 优先移除访问频次最低的数据，能抵御偶发批量扫描
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="80" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="48" y="72" font-size="13">频次1</text><rect x="120" y="50" width="80" height="34" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="138" y="72" font-size="13">频次5</text><rect x="210" y="50" width="80" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="228" y="72" font-size="13">频次99</text><text x="35" y="120" font-size="13">按累计访问次数淘汰</text><text x="35" y="145" font-size="13">扫描数据频次低先出局</text></svg>
- title: 命中率回归
  desc: 合适的策略把热数据留在缓存，命中率恢复
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="30,130 80,120 130,90 180,60 230,50 290,45" fill="none" stroke="#22c55e" stroke-width="3"/><text x="40" y="160" font-size="13">命中率回升</text><text x="160" y="40" font-size="13">热数据被保留</text></svg>
```

## 正文讲解

TTL 解决「数据该不该留」，淘汰策略解决「内存不够时留谁」。缓存内存写满后，新数据还要写入，就必须按某种规则请走一些旧数据——这就是淘汰（Eviction）。常见的三种策略性格迥异。

FIFO（先进先出）：按写入时间排队，最先进来的先走。实现最简单，但与访问热度完全无关——一个很多人在用的老数据可能仅仅因为来得早就被请走，命中率通常最差。

LRU（Least Recently Used，最近最少使用）：淘汰最久没被访问的数据。它的假设是时间局部性——刚被访问过的数据大概率还会被访问。用哈希表加双向链表能在 O(1) 内完成读写与淘汰，是面试手写频率最高的数据结构之一。它的软肋是偶发的批量扫描：一次全表遍历会把大量冷数据标记成「刚被访问」，把真正的热数据挤出去，命中率骤降。

LFU（Least Frequently Used，最不经常使用）：淘汰访问频次最低的数据，能扛住扫描污染，但要维护频次并处理老数据频次衰减的问题，实现更复杂。

以 Redis 为例，它采用的是近似 LRU：每次淘汰时随机抽样若干 key，在样本里挑最久未用的淘汰，而不是维护全局链表，用少量精度换内存与性能；4.0 之后还提供 LFU 模式。选型的本质是判断你的业务里，冷热分布更接近「按最近时间」还是「按累计频率」。

```quiz
- type: single
  question: LRU 与 LFU 的核心区别是什么？
  options:
    - LRU 按写入先后淘汰，LFU 按数据大小淘汰
    - LRU 淘汰最久未被访问的数据，LFU 淘汰访问频次最低的数据
    - LRU 只用于本地缓存，LFU 只用于分布式缓存
    - LRU 会有误判，LFU 是精确算法不会有误差
  answer: 1
  explain: |-
    选项 A 错：按写入先后淘汰的是 FIFO，按数据大小淘汰不是任何主流策略的依据。
    选项 B 对：两者都为保留热数据服务，只是热度定义不同——LRU 看最近一次访问的时间，LFU 看一段时间内的访问频率。
    选项 C 错：两者都是通用算法，进程内缓存与 Redis 等分布式缓存都可以实现任何一种。
    选项 D 错：以 Redis 为例的近似 LRU 确实用采样引入了不精确，但 LFU 同样存在频次统计近似与衰减问题，谈不上精确无误差。
- type: scenario
  scenario: |-
    某缓存实例配置了 4GB 内存上限和 LRU 淘汰策略。运营做月末数据大盘时，用脚本把 8000 万条历史记录逐条读了一遍，这些数据平时几乎无人访问。大盘跑完后，线上正常业务接口的缓存命中率从 95% 跌到 40%，数据库压力骤增。
  question: 最合理的解释与改进是？
  options:
    - 批量扫描把大量冷数据标成「刚被访问」，LRU 误判它们为热点挤走了真热数据，应改用 LFU 或把批量任务与线上缓存隔离
    - 缓存出现了穿透，应给所有 key 加布隆过滤器
    - 这是缓存雪崩，应给所有 key 的过期时间加随机抖动
    - LRU 实现有 bug，应改用 FIFO
  answer: 0
  explain: |-
    选项 A 对：这正是 LRU 的「扫描污染」——它只看最近访问时间，无法区分正常业务访问与一次性批量遍历；LFU 按频次衡量热度，冷数据扫一遍频次依然低，抗污染能力更强，隔离批量任务则是工程上的根治手段。
    选项 B 错：穿透指不存在的数据每次回源，与命中率骤降发生在批量任务时间点、且数据真实存在的现象不符。
    选项 C 错：雪崩是大量 key 同一时刻失效或缓存宕机，本题 key 并未过期，是被新写入的数据挤出去的，机理不同。
    选项 D 错：FIFO 与访问历史完全无关，对扫描污染更没有抵抗力，这个现象是 LRU 语义的合理结果而不是实现缺陷。
- type: judge
  question: 判断：过期时间（TTL）和淘汰策略是两套独立的机制，一个 key 未过期也可能在内存不足时被淘汰掉。
  answer: true
  explain: 对。TTL 管「时间到了该不该留」，由惰性删除与定期删除处理；淘汰策略管「内存不够时留谁」，在内存写满时按 LRU 等规则强制移除数据，不管被移除的 key 是否还在有效期内。所以重要数据除了设 TTL，还要评估容量与淘汰风险。
- type: code
  question: 实现一个 LRU 缓存的纯函数版本：put 写入并标记最近使用，get 返回值并标记最近使用，容量超限时淘汰最久未使用的 key。
  entry: lru
  starter: |-
    function lru(capacity, ops) {
      // capacity 为容量上限；ops 元素形如 ["put", key, value] 或 ["get", key]
      // put 写入并把该 key 置为最近使用；get 返回值或 -1，命中时置为最近使用
      // 写入导致超限时淘汰最久未使用的 key
      // 返回所有 get 操作的结果数组
    }
  tests:
    - input: [2, [["put", "a", 1], ["put", "b", 2], ["get", "a"], ["put", "c", 3], ["get", "b"], ["get", "c"]]]
      expect: [1, -1, 3]
      name: 超容淘汰最久未用的b
    - input: [1, [["put", "a", 1], ["put", "b", 2], ["get", "a"], ["get", "b"]]]
      expect: [-1, 2]
      name: 容量1时a被淘汰
    - input: [2, [["put", "a", 1], ["put", "a", 9], ["get", "a"]]]
      expect: [9]
      name: 重复put覆盖并刷新位置
    - input: [2, [["get", "x"]]]
      expect: [-1]
      name: 空缓存get返回-1
  solution: |-
    function lru(capacity, ops) {
      const map = new Map();
      const out = [];
      for (const op of ops) {
        if (op[0] === "get") {
          const k = op[1];
          if (!map.has(k)) {
            out.push(-1);
            continue;
          }
          const v = map.get(k);
          map.delete(k);
          map.set(k, v);
          out.push(v);
        } else {
          const k = op[1];
          const v = op[2];
          if (map.has(k)) {
            map.delete(k);
          }
          map.set(k, v);
          if (map.size > capacity) {
            const oldest = map.keys().next().value;
            map.delete(oldest);
          }
        }
      }
      return out;
    }
  hint: 利用 Map 保持插入顺序的特性，每次访问先删除再插入把它移到「最新」位置，超限时删掉第一个 key。
```
