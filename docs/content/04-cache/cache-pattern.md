---
id: cache-pattern
title: 旁路缓存与读写模式
module: 04-缓存
level: L1
hot2026: false
oneLiner: 应用自己先查缓存，未命中再查库并回填的旁路缓存模式
prerequisites: [cache-why]
links:
  - id: cache-ttl
    reason: 回填缓存时通常要设置过期时间
  - id: cache-penetration
    reason: 未命中回源的极端情况就是缓存穿透
  - id: cache-consistency
    reason: 写路径的选择直接决定一致性行为
interview:
  q: 讲讲旁路缓存（Cache Aside）的读写流程，为什么写操作推荐删缓存而不是更新缓存？
  points: 读路径为先查缓存，未命中查库并回填；写路径为先更新数据库再删除缓存；删除而非更新是因为并发写可能让旧值覆盖新值，且懒加载能避免把冷数据写进缓存
sources:
  - name: 美团技术团队《缓存那些事》
    url: https://tech.meituan.com/2017/03/17/cache-about.html
  - name: 腾讯云开发者社区《Redis 与 MySQL 双写一致性》
    url: https://cloud.tencent.com/developer/article/1835316
---

## 生活类比

自习室的书架（缓存）与图书馆（数据库）。你要的书先看书架，没有就去图书馆借，回自习室时顺手多借一本放上书架，方便下一位同学。

- 类比成立的地方：书架上只放最近有人看过的书，对应旁路缓存的**懒加载**——数据是被读请求带进缓存的，不是提前塞进去的；书只是馆藏的副本，图书馆记录才是权威。
- 类比失效的地方：现实中没人会「还书后顺手把书架上那本也撤掉」，但缓存的写路径恰恰要显式做这个「删除」动作，否则书架上的旧书（旧值）永远不会被发现。

## 动画分镜

一条读路径走完「查缓存、未命中、查库、回填」四格；再切到写路径，对比「更新缓存」与「删除缓存」两种做法的差异；最后定格在推荐顺序「先更新数据库，再删除缓存」的画面上。

```steps
- title: 读请求先查缓存
  desc: 应用收到读请求，第一站是缓存而不是数据库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="27" y="95" font-size="14">用户</text><rect x="115" y="65" width="80" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="137" y="95" font-size="14">缓存</text><line x1="58" y1="90" x2="115" y2="90" stroke="#3b82f6" stroke-width="3"/><text x="55" y="75" font-size="13">第一站</text></svg>
- title: 命中直接返回
  desc: 缓存里有数据就直接返回，数据库全程无感
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="42" y="95" font-size="14">缓存</text><circle cx="260" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="247" y="95" font-size="14">用户</text><line x1="100" y1="90" x2="242" y2="90" stroke="#22c55e" stroke-width="3"/><text x="130" y="75" font-size="13">返回数据</text></svg>
- title: 未命中回源查库
  desc: 缓存没有该数据，应用转而查询数据库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="42" y="95" font-size="14">缓存</text><rect x="220" y="65" width="80" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><line x1="100" y1="90" x2="220" y2="90" stroke="#f59e0b" stroke-width="2"/><text x="120" y="78" font-size="13">未命中回源</text></svg>
- title: 回填并设过期
  desc: 把结果写回缓存并设置过期时间，供后续请求复用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="42" y="95" font-size="14">缓存</text><rect x="220" y="65" width="80" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><line x1="220" y1="90" x2="100" y2="90" stroke="#22c55e" stroke-width="2"/><text x="110" y="78" font-size="13">写入并设TTL</text></svg>
- title: 写请求先更库
  desc: 写操作先更新数据库，持久层始终是最新真相
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="27" y="95" font-size="14">写</text><rect x="220" y="65" width="80" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><line x1="58" y1="90" x2="220" y2="90" stroke="#22c55e" stroke-width="3"/><text x="95" y="75" font-size="13">第一步先落库</text></svg>
- title: 删除而非更新
  desc: 删掉对应缓存，等下次读取时再加载最新值，避免并发覆盖
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="220" y="65" width="80" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="239" y="95" font-size="14">数据库</text><rect x="20" y="65" width="80" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="42" y="95" font-size="14">缓存</text><line x1="220" y1="90" x2="100" y2="90" stroke="#ef4444" stroke-width="3"/><text x="110" y="78" font-size="13">第二步删缓存</text><text x="105" y="140" font-size="13">下次读取重新加载</text></svg>
```

## 正文讲解

Cache Aside（旁路缓存）是最常用的缓存读写模式：缓存放在旁边，由应用代码自己决定何时读它、何时绕过它。读路径很直观——先查缓存，命中直接返回；未命中就查数据库，把结果写回缓存（同时设一个过期时间），再返回给调用方。这就是「旁路」的含义：数据库永远先落库，缓存只是被顺手更新的副本。

写路径的选择更有讲究。为什么主流建议是「更新数据库之后删除缓存」，而不是顺手把新值写进缓存？两个原因。其一是并发安全：两个写请求同时发生时，如果各自「更新库加更新缓存」，后执行缓存更新的一方可能携带旧值，把新值覆盖回旧值；删除则没有这个问题，谁后删都一样。其二是避免写脏冷数据：更新缓存意味着每次写都要往缓存塞数据，但很多被更新的数据之后根本没人读，白白占用内存；删除让缓存保持「按需加载」，读到才回填。

这个模式不追求强一致：删除与下一次回填之间，总存在一个短暂的旧值窗口。工程上的共识是接受这种最终一致的短窗口，用过期时间兜底，特殊场景再用延迟双删等手段加固，这正是本章一致性一节要展开的内容。

```quiz
- type: sort
  question: 请将一次缓存未命中的读请求按正确执行顺序排序。
  options:
    - 把结果回填缓存并设置过期时间
    - 先查询缓存
    - 把结果返回给调用方
    - 未命中后查询数据库
  answer: [1, 3, 0, 2]
  explain: |-
    正确顺序是先查缓存（下标 1）；未命中则回源查数据库（下标 3）；查到结果后写回缓存并设置过期时间，让后续请求能命中（下标 0）；最后把结果返回给调用方（下标 2）。若先查库就失去了缓存拦截的意义；若查完不回填，同样的请求会反复打到数据库；若不返回，调用方拿不到任何数据。
- type: single
  question: 旁路缓存模式下，写操作的主流推荐顺序是什么？
  options:
    - 先删除缓存，再更新数据库
    - 先更新数据库，再删除缓存
    - 更新数据库的同时更新缓存
    - 只更新缓存，数据库定时同步
  answer: 1
  explain: |-
    选项 A 错：先删后更的窗口更长，期间的并发读必然未命中并回源，读到旧库值后回填，旧值会长时间留在缓存里。
    选项 B 对：这是主流推荐的写路径，数据库先落定为唯一真相，再删缓存让下次读取加载新值；它仍有极小概率的旧值回填窗口，但概率与影响远小于选项 A。
    选项 C 错：两个并发写各自「更新库加更新缓存」时，后更新缓存的一方可能携带旧值，把新值覆盖回旧值；而且会往缓存塞入可能无人再读的冷数据。
    选项 D 错：缓存不是持久层，重启或缓存故障即丢数据，数据库必须先更新，定时同步也回答不了「真相在哪」的问题。
- type: judge
  question: 判断：旁路缓存模式下，缓存中的数据是在第一次读请求未命中后才被加载的，而不是提前写好的。
  answer: true
  explain: 对。Cache Aside 采用懒加载：数据只有在被读取且缓存未命中时，才会从数据库回填进缓存。好处是不会把没人访问的冷数据写进缓存；代价是每个 key 的第一次访问必然回源，需要靠预热解决冷启动问题。
```
