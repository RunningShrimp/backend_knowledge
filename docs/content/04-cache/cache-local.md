---
id: cache-local
title: 本地缓存与分布式缓存
module: 04-缓存
level: L1
hot2026: false
oneLiner: 进程内缓存最快但各节点不一致，集中式缓存一致但多一跳网络
prerequisites: [cache-why]
links:
  - id: cache-multilevel
    reason: 两者常组合成分层缓存架构
  - id: cache-redis-data
    reason: 以 Redis 为例认识分布式缓存的典型形态
interview:
  q: 本地缓存和分布式缓存各自的优缺点是什么？如何选型？
  points: 本地缓存零网络开销、实现简单，但容量受进程限制且多实例间不一致；分布式缓存全局一份、可水平扩容，但多一次网络往返且依赖其可用性；常见做法是本地缓存热点小数据，分布式缓存做全局一致的底座
sources:
  - name: 美团技术团队《缓存那些事》
    url: https://tech.meituan.com/2017/03/17/cache-about.html
  - name: Spring Framework 官方缓存文档
    url: https://docs.spring.io/spring-framework/reference/integration/cache/store-configuration.html
  - name: GitHub：ben-manes/caffeine
    url: https://github.com/ben-manes/caffeine
---

## 生活类比

口袋里的便签条（本地缓存）与楼下的公告栏（分布式缓存）。要确认今天有没有会，掏出便签看一眼，零成本；但要保证全组人看到同一份通知，就得贴到楼下公告栏，每人多走几步路。

- 类比成立的地方：掏便签最快，对应本地缓存无网络开销；公告栏大家看同一份，对应集中式缓存的全局一致。
- 类比失效的地方：现实里你会主动去公告栏抄最新版来保持一致，而本地缓存没人帮你抄——多实例各自的副本会悄悄过期，成为不一致的来源；公告栏也从不宕机，缓存服务却会。

## 动画分镜

分镜先并列展示两种缓存的放置位置，再分别演示本地缓存的极速读取与它的不一致隐患，随后切到分布式缓存的集中读写与网络代价，最后以「组合使用」的架构图收尾。

```steps
- title: 两种放置位置
  desc: 缓存可以放在应用进程内存里，也可以放在独立的缓存服务中
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="130" height="80" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="45" y="85" font-size="13">应用进程</text><text x="45" y="110" font-size="13">内含本地缓存</text><rect x="190" y="50" width="110" height="80" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="210" y="85" font-size="13">独立缓存服务</text><text x="222" y="110" font-size="13">如 Redis</text></svg>
- title: 本地缓存读取
  desc: 直接读进程内存，没有网络开销，微秒级返回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="37" y="95" font-size="13">请求</text><rect x="130" y="60" width="120" height="60" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="152" y="85" font-size="13">应用进程</text><rect x="150" y="92" width="80" height="20" rx="4" fill="#dcfce7" stroke="#22c55e"/><text x="160" y="107" font-size="13">本地缓存</text><text x="55" y="150" font-size="13">进程内直读不联网</text></svg>
- title: 不一致的隐患
  desc: 多台实例各存一份，更新时机不同就会读到不同值
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="80" height="60" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="38" y="82" font-size="13">实例A</text><text x="45" y="102" font-size="13">库存5</text><rect x="120" y="55" width="80" height="60" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="138" y="82" font-size="13">实例B</text><text x="145" y="102" font-size="13">库存3</text><rect x="220" y="55" width="80" height="60" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="238" y="82" font-size="13">实例C</text><text x="245" y="102" font-size="13">库存5</text><text x="70" y="150" font-size="13">同一数据各节点看到不同值</text></svg>
- title: 分布式缓存部署
  desc: 以 Redis 为例独立部署，所有实例读写同一份数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="70" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="35" y="52" font-size="13">实例A</text><rect x="125" y="30" width="70" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="140" y="52" font-size="13">实例B</text><rect x="230" y="30" width="70" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="245" y="52" font-size="13">实例C</text><rect x="80" y="110" width="160" height="40" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="112" y="135" font-size="13">Redis 同一份数据</text><line x1="55" y1="66" x2="120" y2="110" stroke="#94a3b8" stroke-width="2"/><line x1="160" y1="66" x2="160" y2="110" stroke="#94a3b8" stroke-width="2"/><line x1="265" y1="66" x2="200" y2="110" stroke="#94a3b8" stroke-width="2"/></svg>
- title: 分布式的代价
  desc: 每次读写多一跳网络往返，还要面对缓存服务自身的可用性
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="90" height="50" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="40" y="95" font-size="13">应用实例</text><rect x="210" y="65" width="90" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="228" y="95" font-size="13">Redis 服务</text><line x1="110" y1="90" x2="210" y2="90" stroke="#f59e0b" stroke-width="3"/><text x="115" y="78" font-size="13">网络往返</text><text x="120" y="145" font-size="13">多一跳延迟约零点几毫秒</text></svg>
- title: 组合使用
  desc: 本地缓存挡热点小数据，分布式缓存做全局一致的底座
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="30" width="260" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="95" y="53" font-size="13">本地缓存（极快，容忍短暂陈旧）</text><rect x="30" y="80" width="260" height="36" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="105" y="103" font-size="13">分布式缓存（全局一致）</text><rect x="30" y="130" width="260" height="30" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="120" y="150" font-size="13">数据库（唯一真相）</text></svg>
```

## 正文讲解

业务第一次做缓存，多半是在应用进程里放一个 Map：读数据前先看一眼内存，没有再查库。这就是本地缓存（Local Cache）——离数据消费者最近的缓存，读取不经过网络，微秒级返回，实现只需几行代码，常用现成组件如 Caffeine 或各语言内置的内存缓存库。

单实例时代它近乎完美，问题在横向扩容后出现：3 台实例就是 3 份副本。数据更新时，你几乎不可能让 3 个进程在同一瞬间刷新各自的 Map，于是不同用户的请求被负载均衡到不同机器，看到不同的值——秒杀库存显示不一致就是真实写照。此外进程内存有限，缓存塞太多还会挤占业务对象的空间，甚至引发内存不足。

于是有了分布式缓存（Distributed Cache）：把缓存从应用进程里搬出来，独立部署成服务，以 Redis 为例是当前最主流的形态。所有应用实例读写同一份集中数据，实例间不一致的问题消失；缓存容量独立于应用进程，可以单独扩容；数据也不随应用重启而丢失。代价是每次读写多一跳网络往返（约零点几到几毫秒），并且系统从此多了一个必须保证可用性的组件——缓存挂了，流量就会瞬间砸向数据库。

工程上的常见答案是组合使用：本地缓存放访问最频繁、体积小、容忍短暂不一致的热点数据，分布式缓存做全局一致的主缓存，两者再叠加出多级缓存架构。

```quiz
- type: multi
  question: 关于本地缓存与分布式缓存的对比，下列说法正确的有哪些？
  options:
    - 本地缓存直接读进程内存，没有网络往返，延迟最低
    - 多个应用实例各自的本地缓存之间可能出现数据不一致
    - 分布式缓存独立部署，多实例读写的是同一份数据
    - 本地缓存的容量可以随业务数据增长而无限扩大
  answer: [0, 1, 2]
  explain: |-
    选项 A 对：本地缓存就是进程内的哈希表或缓存库，读取不经过网络，是所有缓存形态里最快的。
    选项 B 对：每台实例各自持有一份副本，数据更新时难以在同一瞬间刷新所有实例，这是本地缓存的核心缺陷。
    选项 C 对：以 Redis 为例的分布式缓存把数据集中在独立服务中，所有应用实例看到的是同一份，天然避免实例间不一致。
    选项 D 错：本地缓存占用的是应用进程自身的内存，容量受进程内存上限约束，无限增长还会引发内存不足甚至进程被杀。
- type: single
  question: 某秒杀系统有 3 台应用实例，各自用一个进程内 Map 缓存商品剩余库存。用户刷新页面时，有时显示 5 件、有时显示 3 件。最可能的原因是？
  options:
    - 本地缓存的数据在实例之间不一致，不同请求被路由到了不同实例
    - 本地缓存的读取速度太慢，返回了旧数据
    - 数据库压力过大，返回了错误的结果
    - 网络带宽不足，部分请求被截断
  answer: 0
  explain: |-
    选项 A 对：库存变化发生后，三台实例的本地 Map 各自刷新节奏不同，请求落到不同实例就看到不同数字，这正是本地缓存不一致的典型表现。
    选项 B 错：本地缓存是进程内存读取，微秒级完成，慢不是它的特征。
    选项 C 错：现象发生在缓存读路径，与数据库压力无直接关系；恰恰相反，本地缓存还在替数据库挡流量。
    选项 D 错：页面显示的是完整但不同的数字，说明响应没有被截断，与带宽无关。
- type: judge
  question: 判断：分布式缓存服务短暂不可用时，应用通常可以退化为直读数据库继续服务，但响应延迟和数据库压力会明显上升。
  answer: true
  explain: 对。分布式缓存是独立服务，它不可用时读请求只能回源数据库，数据库的请求量会瞬间接近「没有缓存」的水平。所以接入分布式缓存的系统一般还要准备降级开关与限流保护——这也说明缓存本身给系统引入了新的可用性依赖。
```
