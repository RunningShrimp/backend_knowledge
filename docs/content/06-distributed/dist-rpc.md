---
id: dist-rpc
title: RPC 远程调用
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 把跨网络调用包装得像本地函数,背后是代理桩、序列化与网络传输
prerequisites: [dist-why]
links:
  - id: net-http-basics
    reason: 多数 RPC 以 HTTP 为承载协议,理解报文与方法是前提
  - id: dist-retry
    reason: RPC 的失败三态直接引出超时与重试问题
  - id: dist-idempotent
    reason: 超时后不知道结果,重试安全要靠幂等来兜底
interview:
  q: 本地函数调用和 RPC 最本质的区别是什么?
  points: 本地调用要么成功要么抛异常;RPC 有第三种结果——超时后请求结果未知,可能成功可能失败,由此派生出重试、幂等与超时预算等问题
sources:
  - name: JavaGuide：2026 最新分布式系统面试题总结
    url: https://javaguide.cn/distributed-system/distributed-system-interview-questions.html
  - name: 掘金：【微服务&分布式】八股总结
    url: https://juejin.cn/post/7399985797539758090
---

## 生活类比

你打电话给外地的会计同事:「帮我查一下 3 月第 47 笔报销到账没有。」你报出单号(传参数),对方敲键盘查了半分钟(远程执行),然后念给你听(返回结果)。整件事你的感受是「我问了一个问题,得到一个答案」,和问隔壁工位没区别。

类比成立的地方:你无需知道对方怎么查的、用什么系统查的——这就像 RPC 对调用方屏蔽了网络、序列化等细节,调用体验向本地函数看齐。

类比失效的地方:问隔壁工位,他要么答上来要么说不会;而电话可能占线、可能说到一半断线,你甚至不知道他查完没有。**本地调用要么成功要么失败,RPC 却多出第三种结果:超时——结果未知**。这一「未知」是分布式大量复杂性的源头:重试怕重复执行,不重怕丢失,只能靠幂等设计兜底。

## 动画分镜

先给一个普通的本地函数调用画面;然后镜头切到另一台机器,同一个函数签名却够不着;引入客户端桩 Stub 作为「本地替身」,把参数打包成字节流,沿线发出;服务端桩拆包、真正执行、结果原路返回;最后定格三种结局:成功、失败、超时未知。

```steps
- title: 本地调用
  desc: 参数压栈执行返回,一切发生在同一进程内存里
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="40" width="272" height="104" rx="10" fill="#f8fafc" stroke="#64748b"/><text x="40" y="66" font-size="13">进程内存</text><rect x="40" y="82" width="90" height="40" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="52" y="106" font-size="13">调用方</text><polygon points="140,96 168,96 160,106 168,116 140,116 148,106" fill="#94a3b8"/><rect x="190" y="82" width="90" height="40" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="202" y="106" font-size="13">被调函数</text></svg>
- title: 函数在远方
  desc: 目标函数跑在另一台机器的内存里,参数传不过去
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="96" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="36" y="95" font-size="13">机器A</text><rect x="204" y="66" width="96" height="48" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="220" y="95" font-size="13">机器B</text><line x1="116" y1="86" x2="188" y2="86" stroke="#94a3b8" stroke-dasharray="5 4"/><text x="118" y="72" font-size="12">网络</text><text x="76" y="150" font-size="12">内存不相连,直接传参失败</text></svg>
- title: 桩做替身
  desc: 客户端桩伪装成本地函数,接管调用并打包参数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="90" height="44" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="42" y="93" font-size="13">调用方</text><rect x="122" y="62" width="66" height="52" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="132" y="84" font-size="13">桩Stub</text><text x="136" y="102" font-size="12">打包参数</text><rect x="214" y="66" width="90" height="44" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="248" y="93" font-size="13">网络</text><line x1="110" y1="88" x2="120" y2="88" stroke="#94a3b8"/><line x1="188" y1="88" x2="212" y2="88" stroke="#94a3b8"/><polygon points="208,84 218,88 208,92" fill="#94a3b8"/></svg>
- title: 序列化上路
  desc: 对象变成字节流,经网络到达服务端桩并拆包
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="70" width="70" height="40" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="30" y="95" font-size="13">对象</text><rect x="104" y="78" width="112" height="22" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="112" y="94" font-size="12">010110字节流</text><rect x="234" y="70" width="70" height="40" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="246" y="95" font-size="13">还原对象</text><line x1="86" y1="90" x2="102" y2="90" stroke="#94a3b8"/><line x1="216" y1="90" x2="232" y2="90" stroke="#94a3b8"/><text x="96" y="140" font-size="12">序列化与反序列化</text></svg>
- title: 服务端执行
  desc: 真正调用目标函数,结果沿原路返回给调用方
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="90" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="36" y="95" font-size="13">调用方</text><rect x="210" y="66" width="90" height="48" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="222" y="88" font-size="13">服务端</text><text x="228" y="106" font-size="12">执行并返回</text><line x1="110" y1="80" x2="206" y2="80" stroke="#94a3b8"/><polygon points="202,76 212,80 202,84" fill="#94a3b8"/><line x1="206" y1="100" x2="110" y2="100" stroke="#16a34a"/><polygon points="114,96 104,100 114,104" fill="#16a34a"/><text x="118" y="124" font-size="12">绿色为返回值</text></svg>
- title: 失败三态
  desc: 成功、明确失败、超时未知——第三种最麻烦
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="50" r="26" fill="#dcfce7" stroke="#16a34a"/><text x="38" y="55" font-size="13">成功</text><circle cx="160" cy="50" r="26" fill="#fee2e2" stroke="#ef4444"/><text x="132" y="55" font-size="13">明确失败</text><circle cx="262" cy="50" r="26" fill="#fef9c3" stroke="#ca8a04"/><text x="240" y="48" font-size="13">超时未知</text><text x="30" y="120" font-size="12">成功可放心继续</text><text x="30" y="140" font-size="12">失败可换节点再试</text><text x="30" y="160" font-size="12">未知:重试怕重复,放弃怕丢失</text></svg>
```

## 正文讲解

服务化改造的第一步总是把「都写在一个进程里」的代码拆开:订单服务和库存服务变成两台机器上的两个进程。于是原来一行 `inventory.deduct(skuId, n)` 的调用,现在要跨越网络完成。让开发者继续像写本地函数那样写远程调用,这就是 RPC(Remote Procedure Call,远程过程调用)框架要做的事。

一次 RPC 在背后经历了五步:调用方调用的是框架生成的**客户端桩(Stub)**,它长得和原函数一模一样;桩把参数**序列化**成字节流(JSON、Protobuf 等格式);字节流经**网络传输**到服务端;服务端桩**反序列化**还原参数,真正执行目标函数;结果沿原路返回,调用方拿到返回值,整个过程对业务代码几乎透明。主流框架还会顺手解决服务发现(去哪找这台机器)、连接管理、负载均衡等问题。

但 RPC 与本地调用有一条不可逾越的鸿沟:**失败三态**。本地调用要么返回、要么抛异常;RPC 却存在「超时」——请求发出去,约定时间内没等到回复。此时你无法区分三种情况:请求根本没到达、对方执行失败、或者对方**已经执行成功但响应在回程丢了**。扣款接口超时后盲目重试,就可能扣两次钱;直接放弃,又可能钱扣了订单却没生成。所以成熟的工程实践是:给每次调用设超时预算,重试必须配合幂等键,下游更新升级要保证接口兼容。

**一句话:RPC 给了你本地调用的写法,却给了你网络世界的不确定性,后续的超时、重试、幂等全部由此而生。**

```quiz
- type: multi
  question: 以下哪些通常属于 RPC 框架的职责范围?(多选)
  options:
    - 把方法参数序列化成字节流并在网络中传输
    - 通过注册中心发现目标服务的可用实例地址
    - 为数据库表建立合适的 B+ 树索引
    - 对调用设置超时时间并在失败时发起重试
  answer: [0, 1, 3]
  explain: |-
    选项0正确:序列化与网络传输是 RPC 桩的核心工作,让跨进程调用像本地函数。
    选项1正确:主流 RPC 框架集成服务发现,调用方据此找到服务提供者的地址列表。
    选项2错误:建索引是数据库与业务 DBA 的职责,与 RPC 框架无关,RPC 只负责进程间调用通道。
    选项3正确:超时控制、失败重试、负载均衡等治理能力是 RPC 框架的标配功能。
- type: scenario
  scenario: |-
    下单服务调用库存服务的扣减接口 `deduct(orderId, skuId, count)`。某次调用 3 秒超时,下单服务捕获超时后准备重试,但工程师不确定库存到底扣没扣。直接重试可能把库存扣两次,不重试又可能少扣。
  question: 从 RPC 失败三态的角度,超时意味着什么?工程上应如何改造才能安全重试?
  options:
    - 超时说明库存服务一定没收到请求,直接重试即可,无需任何改造
    - 超时说明库存一定已扣成功,只补写订单即可,不要重试
    - 超时表示结果未知,应给扣减接口加幂等键(如用 orderId),重试时服务端对同一 orderId 只扣一次
    - 应把超时时间调到 60 秒,等待对方一定返回,从根本上消灭超时
  answer: 2
  explain: |-
    选项0错误:超时只说明调用方没等到响应,请求可能没到达、可能执行失败、也可能已成功但响应丢失,「一定没收到」是错误推断。
    选项1错误:同样是对三态的误判,超时并不能证明执行成功。
    选项2正确:超时的本质是结果未知;让扣减操作幂等化——同一 orderId 只生效一次,重复请求返回首次结果——重试才安全,这是超时与幂等的标准搭配。
    选项3错误:无限调大超时会长时间占用连接与线程,下游真故障时把调用方也拖死;超时必须设预算,不确定性要靠幂等消化而不是靠等待消除。
- type: code
  question: 模拟一条串行 RPC 调用链的耗时判定。编写 chainLatency(latencies, timeout)：latencies 为各环节耗时的毫秒数组,从左到右累加;只要某个环节自身耗时超过 timeout,整条链视为失败返回 -1;所有环节都未超时则返回总耗时
  entry: chainLatency
  starter: |-
    function chainLatency(latencies, timeout) {
      // 逐个检查环节:任一环节耗时 > timeout 返回 -1
      // 否则返回所有环节耗时之和
      return 0;
    }
  tests:
    - input: [[30, 50, 40], 100]
      expect: 120
      name: 全部未超时返回总和
    - input: [[30, 150, 40], 100]
      expect: -1
      name: 中间环节超时整链失败
    - input: [[100], 100]
      expect: 100
      name: 恰好等于超时不算超时
    - input: [[], 50]
      expect: 0
      name: 空调用链耗时为零
  solution: |-
    function chainLatency(latencies, timeout) {
      let total = 0;
      for (const t of latencies) {
        if (t > timeout) {
          return -1;
        }
        total += t;
      }
      return total;
    }
  hint: 超时判断是严格大于,等于 timeout 仍算成功
```
