---
id: arch-tracing
title: 分布式链路追踪
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 用全链路唯一的 TraceID 把跨服务调用串成时间线
prerequisites: ["arch-observability"]
links:
  - id: arch-observability
    reason: 链路追踪是可观测性三支柱之一
  - id: mq-why
    reason: 异步消息场景下追踪上下文随消息传递
  - id: dist-why
    reason: 跨服务调用链是分布式调用网络的可视化
interview:
  q: Trace、Span、TraceID 分别是什么？
  points: Trace 是一次请求的完整链路；Span 是一个调用片段，带父子关系与耗时；TraceID 跨进程传播把片段串起来；采样控制采集成本，优先保留慢请求与错误请求
sources:
  - name: 阿里云开发者社区
    url: https://developer.aliyun.com/article/1739884
  - name: OSCHINA
    url: https://my.oschina.net/emacs_7994310/blog/19671946
  - name: CSDN
    url: https://blog.csdn.net/huzhangka7378/article/details/161360707
---

## 生活类比

快递物流单号。一个单号（TraceID）贯穿揽收、转运、分拨、派送全流程；每一个环节的扫描记录是一条 Span，带时间与地点；把所有扫描记录按单号聚合，就还原出包裹的完整旅程与每一站的停留时长。

- 类比成立之处：「一个单号串起所有环节」正是 TraceID 的作用，单号丢了就查不了件，正如上下文没传播就断链。
- 类比失效之处：快递各环节基本串行，而服务调用是树状——一个服务会并行调用多个下游；快递单号靠人工贴在面单上，TraceID 由框架自动注入请求头或消息属性，全程无感。

## 动画分镜

一个请求进入网关时被盖上一枚「单号章」（TraceID）；镜头跟随单号在服务之间跳跃，每个服务头顶冒出一个缩进的耗时条；耗时条按调用关系长成一棵树；镜头拉近树上一条通红的超长条，旁白打出「最慢一跳」；最后画面角落出现一个过滤器，四条链路只有一条被留下。

```steps
- title: 生成 TraceID
  desc: 请求到达入口时生成全局唯一的链路标识
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="35" cy="90" r="14" fill="#f87171"/><text x="17" y="126" font-size="12">用户</text><line x1="49" y1="90" x2="105" y2="90" stroke="#6b7280" stroke-width="2"/><rect x="105" y="66" width="118" height="48" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="115" y="95" font-size="12">生成 TraceID</text><text x="56" y="150" font-size="12" fill="#6b7280">一次请求一个全局单号</text></svg>
- title: 跨服务传播
  desc: TraceID 随请求头或消息属性一路向下传递
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="70" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="36" y="93" font-size="12">网关</text><rect x="130" y="66" width="70" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="146" y="93" font-size="12">订单</text><rect x="240" y="66" width="70" height="44" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="252" y="93" font-size="12">库存</text><line x1="90" y1="88" x2="130" y2="88" stroke="#6b7280" stroke-width="2"/><line x1="200" y1="88" x2="240" y2="88" stroke="#6b7280" stroke-width="2"/><text x="86" y="78" font-size="12" fill="#6b7280">头传播</text><text x="200" y="78" font-size="12" fill="#6b7280">头传播</text></svg>
- title: 记录 Span
  desc: 每段调用记录父子关系、起止时间与耗时
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="220" height="18" rx="4" fill="#dbeafe"/><text x="48" y="54" font-size="12">Span 网关 40ms</text><rect x="90" y="70" width="150" height="18" rx="4" fill="#dcfce7"/><text x="98" y="84" font-size="12">Span 订单 150ms</text><rect x="150" y="100" width="70" height="18" rx="4" fill="#fef3c7"/><text x="158" y="114" font-size="12">库存 70ms</text><text x="48" y="145" font-size="12" fill="#6b7280">父子关系 + 起止时间</text></svg>
- title: 汇聚成链路树
  desc: 后端按 TraceID 把 Span 拼成一棵完整调用树
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="130" y="30" width="60" height="26" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="144" y="48" font-size="12">网关</text><rect x="55" y="90" width="60" height="26" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="69" y="108" font-size="12">订单</text><rect x="205" y="90" width="60" height="26" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="219" y="108" font-size="12">用户</text><line x1="140" y1="56" x2="95" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="180" y1="56" x2="225" y2="90" stroke="#6b7280" stroke-width="2"/><text x="92" y="150" font-size="12" fill="#6b7280">同一 TraceID 串成一棵树</text></svg>
- title: 定位最慢一跳
  desc: 按耗时排序下钻，瓶颈一目了然
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="45" width="100" height="20" rx="4" fill="#dcfce7"/><text x="48" y="60" font-size="12">订单 80ms</text><rect x="40" y="80" width="220" height="20" rx="4" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="48" y="95" font-size="12">DB 查询 600ms</text><rect x="40" y="115" width="70" height="20" rx="4" fill="#dcfce7"/><text x="48" y="130" font-size="12">缓存 5ms</text><text x="40" y="160" font-size="12" fill="#ef4444">最慢一跳一目了然</text></svg>
- title: 采样控成本
  desc: 只保留部分链路，慢请求与错误请求优先
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="45" cy="60" r="9" fill="#e5e7eb"/><circle cx="90" cy="60" r="9" fill="#16a34a"/><circle cx="135" cy="60" r="9" fill="#e5e7eb"/><circle cx="180" cy="60" r="9" fill="#e5e7eb"/><text x="66" y="35" font-size="12" fill="#6b7280">每 4 条保留 1 条</text><circle cx="45" cy="115" r="9" fill="#ef4444"/><text x="64" y="120" font-size="12" fill="#ef4444">错误链路必采</text><text x="64" y="150" font-size="12" fill="#6b7280">慢请求与错误优先保留</text></svg>
```

## 正文讲解

用户投诉「下单好慢」，可下单要经过网关、订单服务、库存服务、优惠券服务、数据库——慢在哪儿？挨个服务翻日志再人肉对时间戳，既慢又容易错。分布式链路追踪（Distributed Tracing）就是为这种场景准备的放大镜。

核心概念有三层。Trace 是一次请求的完整旅程，用一个全局唯一的 TraceID 标识；Span 是旅程中的一段调用，比如「订单服务调用库存服务」是一个 Span，带名称、起止时间、耗时，并通过父 SpanID 表达「谁调了我」，整条链路因此构成一棵树；TraceID 与 SpanID 会随请求在服务间传播——HTTP 场景放在请求头（以 W3C Trace Context 规范的 traceparent 头为例），消息队列场景附着在消息属性里，这样无论调用链多深、是否经过异步消息，都能串成一条完整记录。

有了链路数据，排障从「猜」变成「看」：按耗时排序找到最慢的 Span，沿着父子关系看它阻塞在哪个下游——是数据库慢查询、远程调用超时还是锁等待，一目了然。聚合大量链路还能自动生成服务依赖拓扑，为容量规划与故障半径分析提供依据。

追踪的代价是每个请求都要额外记录与上报数据，全量采集在大流量下得不偿失，因此主流做法是采样（Sampling）：头部采样按比例保留，尾部采样则等请求结束后优先保留慢请求与错误请求——毕竟排障时最有价值的恰恰是那些不正常的链路。

```quiz
- type: single
  question: 一条 trace 总耗时 1000ms，其中某个 span 耗时 900ms。最应该先做什么？
  options:
    - 忽略它，先去优化其他耗时较小的 span
    - 优先下钻该 span 对应的调用，查看它阻塞在哪个下游
    - 直接对全部服务扩容一倍
    - 把该接口的超时时间调大，避免报错
  answer: 1
  explain: |-
    选项一错误：90% 的耗时集中在这一跳，优化小 span 是捡芝麻丢西瓜。
    选项二正确：链路追踪的核心价值就是把瓶颈「摆」出来，应沿该 span 继续下钻到数据库、下游 RPC 或锁等待等具体原因。
    选项三错误：盲目扩容成本高且未必有效，瓶颈在下游 I/O 时加机器几乎无改善。
    选项四错误：调大超时只是掩盖慢的问题，用户依然要等 1 秒，属于延迟问题误判为稳定性问题。

- type: scenario
  scenario: |-
    调用关系为：A 调用 B 与 D，B 调用 C，C 再调用 E，属于并行加串行的混合链路。
    用户反馈该请求慢，但四个服务的负责人都说「我的服务监控看起来正常」。
  question: 用链路追踪定位该问题的正确姿势是？
  options:
    - 让四个服务的同学分别打印各自日志，人工拼时间线
    - 拿到该用户请求的 TraceID，查看完整调用树与各 span 耗时，锁定关键路径上最慢的 span 后下钻
    - 逐个重启四个服务，看重启谁之后变快
    - 只看 A 服务的 CPU 曲线，CPU 高就扩容 A
  answer: 1
  explain: |-
    选项一错误：并行调用让人工对时序极易出错，且拿不到父子关系，定位效率极低。
    选项二正确：TraceID 已经把并行与串行的调用组织成一棵带耗时的树，关键路径与最慢 span 直接可见，这正是追踪系统存在的意义。
    选项三错误：重启是碰运气，还会引入新的变量，无法回答「为什么慢」。
    选项四错误：慢的根源常常在下游 I/O，A 的 CPU 未必有任何异常，单点视角会漏掉真相。

- type: code
  question: 链路耗时往往藏在叶子调用上。实现 slowestLeaf(spans)：spans 为形如 {id, parent, name, dur} 的数组，parent 为父 Span 的 id，根 Span 的 parent 为 null。「叶子 Span」指没有被任何其他 Span 引用为父的 Span。返回 dur 最大的叶子 Span 的 name（数据保证叶子中 dur 最大的唯一）。
  entry: slowestLeaf
  starter: |-
    function slowestLeaf(spans) {
      // spans 形如 [{id:"r", parent:null, name:"gateway", dur:500}]
      // 返回 dur 最大的叶子 Span 的 name
    }
  tests:
    - input: [[{id:"r", parent:null, name:"gateway", dur:500},{id:"a", parent:"r", name:"order", dur:200},{id:"b", parent:"r", name:"user", dur:50}]]
      expect: "order"
      name: 根节点再慢也不算叶子
    - input: [[{id:"r", parent:null, name:"g", dur:10},{id:"a", parent:"r", name:"db", dur:90},{id:"b", parent:"a", name:"cache", dur:5}]]
      expect: "cache"
      name: 有孩子的不是叶子
    - input: [[{id:"r", parent:null, name:"g", dur:100}]]
      expect: "g"
      name: 单节点即是叶子
    - input: [[{id:"r", parent:null, name:"g", dur:400},{id:"a", parent:"r", name:"s1", dur:300},{id:"b", parent:"r", name:"s2", dur:250}]]
      expect: "s1"
      name: 两个叶子取更慢者
  solution: |-
    function slowestLeaf(spans) {
      const hasChild = new Set();
      for (const s of spans) {
        if (s.parent !== null) {
          hasChild.add(s.parent);
        }
      }
      let bestName = "";
      let bestDur = -1;
      for (const s of spans) {
        if (hasChild.has(s.id)) continue;
        if (s.dur > bestDur) {
          bestDur = s.dur;
          bestName = s.name;
        }
      }
      return bestName;
    }
  hint: 先收集所有作为父出现的 id 构成集合，再从非父节点中找 dur 最大者。
```
