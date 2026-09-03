---
id: cache-consistency
title: 缓存与数据库一致性
module: 04-缓存
level: L2
hot2026: false
oneLiner: 缓存是副本不是真相，先更库再删缓存也有短暂不一致窗口
prerequisites: [cache-pattern]
links:
  - id: cache-pattern
    reason: 一致性讨论建立在旁路缓存读写路径之上
  - id: dist-consistency-model
    reason: 最终一致与强一致等模型是本话题的理论框架
interview:
  q: 如何保证缓存与数据库的一致性？
  points: 常用先更新数据库再删除缓存的写路径；它只能做到最终一致，存在极小概率的旧值回填窗口；缩小窗口可用延迟双删、订阅 binlog 异步删除，过期时间做最后兜底；强一致字段应绕过缓存直读数据库
sources:
  - name: 腾讯云开发者社区《Redis 与 MySQL 双写一致性》
    url: https://cloud.tencent.com/developer/article/1835316
  - name: 博客园（疯狂创客圈）《如何保障 MySQL 和 Redis 数据一致性》
    url: https://www.cnblogs.com/crazymakercircle/p/17171827.html
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
---

## 生活类比

后厨的价目账本（数据库）与门口的大招牌（缓存）。调价流程是先改账本，再换招牌；顾客看价只看招牌，快。招牌偶尔晚换几分钟，问题不大——这就是「读走缓存、写后失效」。

- 类比成立的地方：账本是唯一权威，招牌是供快速查看的副本；先改账本再换招牌，换完之后大家看到的都是新价，对应最终一致。
- 类比失效的地方：现实里不会出现「一个顾客拿着刚抄的旧价目纸条，转身把它贴回招牌上」（并发读线程把旧值回填进缓存），但在计算机的并发里，这正是那个千分之一的竞态窗口。

## 动画分镜

分镜先演示常规写路径「先更库、再删缓存、下次读回填新值」的三格顺畅画面；再用时序图放慢那个竞态瞬间——读线程拿到旧值、写线程删缓存、旧值回填；最后展示延迟双删与订阅变更日志两道加固防线。

```steps
- title: 副本与真相
  desc: 数据库是唯一真相，缓存是可能暂时落后的副本
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="48" y="88" font-size="13">数据库</text><text x="60" y="108" font-size="13">唯一真相</text><rect x="190" y="60" width="110" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="222" y="88" font-size="13">缓存</text><text x="212" y="108" font-size="13">可能落后</text></svg>
- title: 写路径先更库
  desc: 更新先落数据库，保证真相永远正确
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="45" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="32" y="95" font-size="14">写</text><rect x="215" y="60" width="90" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="233" y="88" font-size="13">数据库</text><text x="240" y="108" font-size="13">更新成功</text><line x1="63" y1="90" x2="215" y2="90" stroke="#22c55e" stroke-width="3"/><text x="95" y="75" font-size="13">第一步</text></svg>
- title: 再删除缓存
  desc: 删掉旧副本，让下次读取重新加载最新值
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="215" y="60" width="90" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="233" y="95" font-size="13">数据库新值</text><rect x="20" y="60" width="90" height="60" rx="8" fill="#ffffff" stroke="#ef4444" stroke-width="2"/><text x="35" y="88" font-size="13">缓存</text><text x="42" y="108" font-size="13">已删除</text><line x1="215" y1="90" x2="110" y2="90" stroke="#ef4444" stroke-width="3"/><text x="120" y="75" font-size="13">第二步删缓存</text></svg>
- title: 下次读回填新值
  desc: 后续读未命中后从库加载新值，缓存恢复一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="16" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="28" y="95" font-size="13">读</text><rect x="120" y="60" width="80" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="142" y="95" font-size="13">缓存新值</text><rect x="230" y="60" width="75" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="248" y="95" font-size="13">数据库</text><line x1="230" y1="90" x2="200" y2="90" stroke="#22c55e" stroke-width="2"/><text x="150" y="150" font-size="13">一致状态恢复</text></svg>
- title: 竞态旧值回填
  desc: 极端并发下，未完成的旧读可能把旧值写回缓存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="30" y="35" font-size="13">读A 取旧值v1</text><text x="30" y="60" font-size="13">写B 更新库删缓存</text><text x="30" y="85" font-size="13">读A 回填v1（旧）</text><rect x="220" y="45" width="85" height="55" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="245" y="70" font-size="13">缓存</text><text x="242" y="90" font-size="13">旧值v1</text><text x="30" y="140" font-size="13">不一致窗口出现</text></svg>
- title: 兜底与加固
  desc: 过期时间兜底，延迟双删与订阅变更日志缩小窗口
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="130" height="40" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="38" y="65" font-size="13">延迟双删</text><rect x="170" y="40" width="125" height="40" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="183" y="65" font-size="13">订阅变更再删</text><rect x="25" y="100" width="270" height="40" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="65" y="125" font-size="13">TTL 过期时间是最后防线</text></svg>
```

## 正文讲解

商品价格改了，页面却还显示旧价格——客诉来了。这就是缓存与数据库一致性（Consistency）问题：缓存是副本，数据库是真相，只要有副本，就有副本落后的窗口。以最主流的旁路缓存写路径「先更新数据库，再删除缓存」为例，看似严谨，也并非零风险。

考虑一个并发时序：读线程 A 未命中缓存，从数据库读到旧值 v1；这时写线程 B 完成更新，数据库变为 v2，并删除了缓存；随后 A 把手里的 v1 写回缓存。从此缓存里躺着旧值，直到过期前所有读取都出错。这个窗口概率极小——要求一次读比一次写还慢地穿插在中间——但确实存在。所以工程上的共识是：Cache Aside 只能提供最终一致（Eventual Consistency），即停止写入后，副本终将与真相一致，但中间存在短暂偏差。

想缩小窗口有几招。延迟双删：写完删一次缓存后，隔几百毫秒再删一次，清掉竞态回填的旧值。订阅变更日志：通过 binlog 异步再次删除，兜住删除失败与漏删。给缓存设过期时间是最后防线，保证不一致最多持续一个 TTL。要强一致也可以——读写都走数据库，或对缓存加分布式锁——但性能大打折扣，多数业务不值得。正确姿势是先问业务：价格展示容忍几秒陈旧吗？库存扣减容忍吗？按字段分级处理。

```quiz
- type: single
  question: 为什么推荐「更新数据库后删除缓存」，而不是「更新数据库后更新缓存」？
  options:
    - 因为删除命令比更新命令执行更快，性能一定更好
    - 因为并发写时更新缓存可能把旧值覆盖新值，且删除能避免把冷数据写进缓存
    - 因为数据库不支持在更新后触发缓存更新
    - 因为更新缓存会直接导致缓存雪崩
  answer: 1
  explain: |-
    选项 A 错：两者都是单次内存操作，速度差异微不足道，选择的依据是正确性而不是这点性能。
    选项 B 对：两个并发写各自「更新库加更新缓存」时，后执行缓存更新的一方可能携带旧值，把新值覆盖回旧值；而删除没有版本问题，且保持缓存按需加载、不塞冷数据。
    选项 C 错：缓存更新由应用代码发起，与数据库是否支持触发无关。
    选项 D 错：雪崩指大面积 key 同时失效或缓存宕机导致的回源洪峰，与「写路径选择更新还是删除」是两回事。
- type: scenario
  scenario: |-
    读线程 A 未命中缓存，从数据库读到旧值 v1；写线程 B 随即更新数据库为 v2 并删除缓存；之后 A 才把 v1 回填进缓存。此后一段时间内，所有读请求拿到的都是 v1。
  question: 对这个现象的解释与处置，哪一项是正确的？
  options:
    - 说明先更库再删缓存完全不可用，必须改成先删缓存再更新数据库
    - 说明该模式只能保证最终一致，可用延迟双删或订阅变更日志再次删除来缓解
    - 说明数据库事务隔离级别设置错误，应调整为串行化
    - 说明必须停机维护才能安全地更新数据
  answer: 1
  explain: |-
    选项 A 错：先删缓存后更库的窗口更大——删除后到更新前的所有读都会回源旧值并回填，不一致概率更高，是倒退不是修复。
    选项 B 对：这正是「旧值回填」竞态，先更库再删缓存只能保证最终一致；延迟双删在几百毫秒后补删一次，订阅 binlog 异步删除则兜住失败场景，都能把窗口压到可接受范围。
    选项 C 错：该竞态发生在应用层的缓存读写之间，与数据库事务隔离级别无关，调隔离级别解决不了缓存旧值。
    选项 D 错：停机维护代价巨大且非必要，主流做法就是接受短窗口并叠加多重删除与 TTL 兜底。
- type: judge
  question: 判断：给缓存设置过期时间（TTL）是缓存与数据库一致性的最后一道防线，能把不一致的持续时间限制在一个 TTL 以内。
  answer: true
  explain: 对。即使删除缓存的操作失败或被竞态绕过，key 到期后必然失效，下一次读取会重新从数据库加载最新值。因此 TTL 决定了不一致窗口的上限；代价是 TTL 内的读可能拿到旧值，业务要据此评估可接受的陈旧时长。
- type: code
  question: 实现一个旁路缓存读写模拟器，观察正常写路径与竞态回填分别产生什么读取结果。
  entry: cacheAside
  starter: |-
    function cacheAside(ops) {
      // ops 为按顺序执行的操作数组，元素形如
      // ["write", v] 更新数据库为 v 并删除缓存
      // ["deleteCache"] 仅删除缓存
      // ["staleFill", v] 模拟并发竞态中旧值 v 被回填进缓存
      // ["read"] 读一次：命中返回缓存值，未命中读库并回填
      // 数据库初始值为 0，返回所有 read 的结果数组
    }
  tests:
    - input: [[["write", 1], ["read"], ["write", 2], ["read"]]]
      expect: [1, 2]
      name: 正常写路径读到新值
    - input: [[["read"], ["write", 2], ["staleFill", 1], ["read"]]]
      expect: [0, 1]
      name: 竞态回填导致读到旧值
    - input: [[["write", 5], ["deleteCache"], ["read"]]]
      expect: [5]
      name: 删除后重新回填新值
    - input: [[["read"], ["read"]]]
      expect: [0, 0]
      name: 未写过的key读库初始值
  solution: |-
    function cacheAside(ops) {
      let db = 0;
      let cache = null;
      const reads = [];
      for (const o of ops) {
        if (o[0] === "write") {
          db = o[1];
          cache = null;
        } else if (o[0] === "deleteCache") {
          cache = null;
        } else if (o[0] === "staleFill") {
          cache = o[1];
        } else {
          if (cache === null) {
            cache = db;
          }
          reads.push(cache);
        }
      }
      return reads;
    }
  hint: 用变量 db 表示数据库值，cache 用 null 表示无缓存；read 时先判断未命中再回填并记录结果。
```
