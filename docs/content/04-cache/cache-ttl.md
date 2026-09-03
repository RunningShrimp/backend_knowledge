---
id: cache-ttl
title: 过期时间与删除策略
module: 04-缓存
level: L1
hot2026: false
oneLiner: 给缓存数据设寿命，到期后靠惰性删除与定期删除回收
prerequisites: [cache-pattern]
links:
  - id: cache-eviction
    reason: 过期与淘汰是两套机制，内存不足时靠淘汰兜底
  - id: cache-avalanche
    reason: 过期时间集中设置会引发雪崩
interview:
  q: 缓存的过期时间是怎么工作的？以 Redis 为例，过期 key 是如何被删除的？
  points: 每个 key 可设 TTL，到期后逻辑上不可见；以 Redis 为例采用惰性删除加定期删除的组合，访问时检查过期、后台周期性抽查清理；key 到期不等于立即释放内存，重复 SET 不带过期参数还会清掉原有 TTL
sources:
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
  - name: 牛客网：Redis 十大高频面试题详解
    url: https://www.nowcoder.com/discuss/775780163052236800
---

## 生活类比

超市牛奶的保质期。每盒牛奶印着保质期（TTL），到期后理论上要下架；但理货员不会盯着一整排牛奶逐盒掐秒表——顾客拿起某盒时看一眼过期没（惰性删除），理货员每天巡场随机抽查清理（定期删除）。

- 类比成立的地方：保质期是每盒牛奶自己的属性，对应 TTL 挂在每个 key 上；「有人拿才看」与「定时抽查」对应两种删除策略的分工。
- 类比失效的地方：超市到期牛奶会被强制下架，而内存里没人访问、又没被抽查到的过期 key，会暂时继续占着内存——过期只是逻辑上不可见，物理删除有延迟。

## 动画分镜

分镜从写入时设置 TTL 讲起，展示到期后 key 逻辑失效的画面；接着分别演示惰性删除「访问时才查」与定期删除「后台抽查」两个机制；最后引出「过期没清完由淘汰兜底」的完整闭环。

```steps
- title: 写入时设寿命
  desc: 回填缓存时带上 TTL，例如商品详情缓存十分钟
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="110" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="55" y="82" font-size="13">写入缓存</text><text x="48" y="102" font-size="13">带 TTL 10 分钟</text><rect x="185" y="55" width="100" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="205" y="90" font-size="13">倒计时开始</text></svg>
- title: 逻辑过期
  desc: 到期后 key 对外表现为不存在，读请求视为未命中
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="70" r="24" fill="#ffffff" stroke="#ef4444" stroke-width="3"/><line x1="60" y1="70" x2="60" y2="54" stroke="#ef4444" stroke-width="3"/><line x1="60" y1="70" x2="72" y2="76" stroke="#ef4444" stroke-width="2"/><text x="105" y="65" font-size="13">TTL 归零</text><rect x="105" y="80" width="170" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="120" y="102" font-size="13">key 逻辑上不可见</text></svg>
- title: 惰性删除
  desc: 下次访问时才检查过期并删除，零开销但清理不及时
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="15" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="28" y="95" font-size="13">读</text><rect x="110" y="60" width="90" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="125" y="85" font-size="13">访问时检查</text><text x="130" y="105" font-size="13">过期即删</text><rect x="230" y="60" width="70" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="246" y="95" font-size="13">冷key仍占内存</text></svg>
- title: 定期删除
  desc: 后台周期性随机抽查一批 key，清理其中的过期项
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="260" height="70" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><circle cx="70" cy="85" r="10" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><circle cx="110" cy="85" r="10" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><circle cx="150" cy="85" r="10" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><circle cx="190" cy="85" r="10" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><circle cx="230" cy="85" r="10" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="45" y="150" font-size="13">后台随机抽查，红色为过期清理</text></svg>
- title: 淘汰兜底
  desc: 过期没清完又写满内存时，由淘汰策略腾出空间
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="150" height="70" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><rect x="30" y="95" width="150" height="30" rx="6" fill="#ef4444"/><text x="55" y="82" font-size="13">内存水位 95%</text><rect x="210" y="55" width="80" height="70" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="222" y="85" font-size="13">LRU 淘汰</text><text x="228" y="105" font-size="13">腾出空间</text></svg>
```

## 正文讲解

如果缓存里的数据永远有效，它很快会变成一堆没人要的旧货：既占满内存，又持续提供错误答案。所以回填缓存时几乎总要带一个过期时间（TTL，Time To Live）：商品详情缓存十分钟，验证码缓存五分钟，登录态缓存三十分钟。TTL 到期后，key 在逻辑上被视作不存在，读请求表现为未命中。

那么过期的数据由谁删除？以 Redis 为例，主流实现是两种策略的组合。惰性删除（Lazy Expiration）：平时不主动碰它，等下次有访问落到这个 key 时才检查，过期就删除并当作未命中——优点是零额外开销，缺点是没人访问的过期 key 会一直占着内存。定期删除（Periodic Expiration）：后台周期性运行，每次随机抽查一小批设置了过期时间的 key，清掉其中已过期的，并限制单次时长避免阻塞主流程——优点是内存回收更及时，但抽样不可能全覆盖。

两条策略合起来也清不干净，剩余的过期 key 由淘汰机制兜底：内存写满时按 LRU 等策略腾地方，那是下一节的主题。

另有一个实用细节：以 Redis 为例，对同一个 key 再次执行普通 SET 会清掉它原有的 TTL，想保留过期就要用带过期参数的写法——这是经典的线上 bug 来源。TTL 的取值本身就是一致性窗口：设得短，不一致窗口小但回源多；设得长，省数据库但旧值停留久；集中设相同 TTL 还有雪崩风险，记得加随机抖动。

```quiz
- type: multi
  question: 以 Redis 为例，关于过期 key 的删除，下列说法正确的有哪些？
  options:
    - 惰性删除是指访问某个 key 时才检查它是否过期，过期则删除并视为未命中
    - 定期删除是后台周期性地随机抽查一批设置了过期时间的 key，清理其中的过期项
    - key 一到过期时间就会被立即物理删除并释放内存
    - 定期删除会每秒对全部 key 做一次完整扫描
  answer: [0, 1]
  explain: |-
    选项 A 对：惰性删除把检查成本摊到访问时刻，读写碰到该 key 才处理，平时零开销，缺点是冷 key 过期后仍占内存。
    选项 B 对：定期删除通过随机抽样控制开销，以少量多次的方式逐步回收过期内存，无法保证实时清干净。
    选项 C 错：过期只是让 key 逻辑上不可见，物理删除依赖惰性或定期策略被触发，过期 key 可能暂时继续占用内存。
    选项 D 错：全量扫描的代价过高、会阻塞主流程，主流实现是每次限时限量地随机抽样，不是全量遍历。
- type: single
  question: 下列哪一项最准确地描述了以 Redis 为例的过期删除策略？
  options:
    - 只使用惰性删除，访问时才清理
    - 只使用定期删除，后台定时清理
    - 惰性删除与定期删除相结合，并由内存淘汰策略兜底
    - 为每个 key 启动一个定时器，到期精确删除
  answer: 2
  explain: |-
    选项 A 错：纯惰性会让无人访问的过期 key 永久占据内存。
    选项 B 错：纯定期靠抽样无法全覆盖，冷 key 仍会滞留。
    选项 C 对：主流说法是以 Redis 为例采用惰性加定期的组合，剩余的过期 key 在内存不足时再由 LRU 等淘汰策略兜底回收。
    选项 D 错：海量 key 各挂一个定时器的管理开销不可接受，主流实现不采用这种方式。
- type: judge
  question: 判断：以 Redis 为例，对同一个 key 再次执行普通 SET 命令会清除它原有的过期时间。
  answer: true
  explain: 对。以 Redis 为例，不带过期参数的 SET 会覆盖整个值并把该 key 变成永不过期，这是常见的线上事故来源——本想更新值却意外取消了 TTL。需要保留过期时应使用带过期参数的写法，或在 SET 之后重新补设过期时间。
```
