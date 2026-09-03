---
id: mq-event-driven
title: 事件驱动架构与 Saga
module: 05-消息队列
level: L3
hot2026: false
sources:
  - name: JavaGuide：2026 消息队列面试题总结
    url: https://javaguide.cn/high-performance/message-queue/message-queue-interview-questions.html
  - name: tianpan.co：When Your AI Agent Consumes from Kafka
    url: https://tianpan.co/blog/2026-04-16-agents-event-driven-architecture-message-queues
  - name: 美团技术团队：消息队列设计精要
    url: https://tech.meituan.com/2016/07/01/mq-design.html
oneLiner: 事件驱动用事件串联服务，Saga 用本地事务加逆序补偿达成最终一致
prerequisites: [mq-transactional]
links:
  - id: mq-transactional
    reason: 事务消息与本地消息表是 Saga 事件可靠流转的底座
  - id: dist-consistency-model
    reason: Saga 放弃强一致选择最终一致
  - id: arch-circuit
    reason: 补偿失败与下游故障需要熔断与告警治理
interview:
  q: 什么是 Saga 模式？适用于什么场景？
  points: 把长事务拆成一串本地事务，失败按逆序补偿达成最终一致；分编排式与协同式；无隔离性需业务容忍中间态
---

## 生活类比

**旅行预订链条**：你订了一次行程——机票、酒店、租车分别向三家预订（三次独立确认，各自成功或失败，互不牵连）。如果最后租车订不到，你就按相反顺序退订：先退酒店，再退机票（逆序补偿）。行程照样成行或整体取消，但没有哪个环节需要「三方同时签字」的原子操作。

- 类比成立之处：各环节独立确认对应各服务的本地事务，退订链条对应补偿事务，整体「要么都成要么都退」的效果就是最终一致。
- 类比失效之处：退订通常能全额原路退回，业务补偿却可能失败（优惠券过期无法自动退），需要重试与人工兜底；而且行程「订了一半」的状态别人能看见（如你可能被提示已扣款未出票），Saga 没有隔离性，中间态对外可见。

## 动画分镜

镜头沿一条流水线推进：创建订单、扣库存、核销优惠券、发起支付四个工位依次亮绿灯。走到支付工位红灯骤亮，画面倒放：优惠券回流、库存归还、订单置为取消，三个补偿动作按逆序逐个执行。侧栏小窗同步展示编排器上的流程状态机，失败节点被标记并发出告警。

```steps
- title: 长事务的困境
  desc: 跨服务操作无法用一个数据库事务包住
- title: 拆局部事务
  desc: 全流程拆成一串各自可提交的本地事务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="12" y="70" width="64" height="34" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="18" y="92" font-size="12">创订单</text><rect x="88" y="70" width="64" height="34" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="94" y="92" font-size="12">扣库存</text><rect x="164" y="70" width="64" height="34" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="170" y="92" font-size="12">核销券</text><rect x="240" y="70" width="66" height="34" rx="5" fill="#fef9c3" stroke="#ca8a04"/><text x="246" y="92" font-size="12">发起支付</text><line x1="76" y1="87" x2="84" y2="87" stroke="#10b981" stroke-width="2"/><line x1="152" y1="87" x2="160" y2="87" stroke="#10b981" stroke-width="2"/><line x1="228" y1="87" x2="236" y2="87" stroke="#10b981" stroke-width="2"/></svg>
- title: 事件串联
  desc: 每步成功发布事件，驱动下一步执行
- title: 失败逆补偿
  desc: 某步失败按已完成步骤的逆序执行补偿
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="12" y="40" width="64" height="30" rx="5" fill="#fee2e2" stroke="#ef4444"/><text x="18" y="60" font-size="12" fill="#ef4444">支付失败</text><rect x="88" y="40" width="64" height="30" rx="5" fill="#e5e7eb" stroke="#6b7280"/><text x="94" y="60" font-size="12">退优惠券</text><rect x="164" y="40" width="64" height="30" rx="5" fill="#e5e7eb" stroke="#6b7280"/><text x="170" y="60" font-size="12">还库存</text><rect x="240" y="40" width="66" height="30" rx="5" fill="#e5e7eb" stroke="#6b7280"/><text x="246" y="60" font-size="12">订单取消</text><path d="M 270 96 L 40 96" fill="none" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 3"/><polygon points="36,96 46,91 46,101" fill="#94a3b8"/><text x="118" y="118" font-size="12">按逆序逐个补偿</text></svg>
- title: 编排与协同
  desc: 中央编排器集中控制，或事件链去中心化
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="20" width="120" height="60" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="28" y="46" font-size="12">编排式</text><text x="28" y="66" font-size="12">中心状态机</text><rect x="184" y="20" width="120" height="60" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="196" y="46" font-size="12">协同式</text><text x="196" y="66" font-size="12">事件链接力</text><text x="16" y="120" font-size="12">编排易监控但中心化</text><text x="16" y="146" font-size="12">协同松耦合但难排障</text></svg>
- title: 幂等与状态机
  desc: 每步与补偿均幂等，编排器状态可持久化续跑
- title: 补偿失败兜底
  desc: 重试加告警加人工工单，绝不静默吞掉失败
```

## 正文讲解

微服务拆分后，一笔下单不再是「一个事务的事」：创建订单、扣库存、核销优惠券、发起支付，横跨四个服务四个库。数据库事务帮不上忙——它们不在同一个库里。硬要同步调用串起来，任何一步失败都会留下半成品数据：库存扣了、订单没建。这正是**事件驱动架构（Event-Driven Architecture）**与 **Saga 模式**要解的题。

事件驱动的思路是反转控制流：服务不再互相调用，而是各自发布事件、订阅事件。订单服务发一条「订单已创建」，库存服务听到了就扣库存，完成后发「库存已扣」，优惠券服务接着动。流程知识分散在各个订阅关系里，服务之间彻底解耦。

但事件驱动只解决了「怎么串」，没解决「失败了怎么办」。**Saga 模式**补上这一块：把长事务拆成一串本地事务 T1 到 Tn，每个 Ti 配一个补偿事务 Ci，Ci 的职责是把 Ti 的效果抵消掉（扣库存的补偿是还库存）。全部 Ti 成功则流程完成；某个 Tj 失败，则按逆序执行 C(j-1) 到 C1，把已完成的部分一一回退，达到**最终一致**。

落地时两种组织方式。**编排式（Orchestration）**：一个中央编排器持有流程状态机，依次发命令、收结果，集中易监控，但编排器本身是中心依赖。**协同式（Choreography）**：没有指挥中心，服务通过事件链自发接力，松耦合，但流程散落各处、排障困难。

三条铁律别忘：每步与补偿都要**幂等**（事件会重复投递）；Saga **没有隔离性**，中间态对外可见，需要业务容忍或用语义锁缓解；补偿自身也会失败，必须重试加告警加人工兜底，绝不能静默吞掉。

```quiz
- type: design
  question: 为电商下单设计 Saga 流程：创建订单、扣库存、核销优惠券、发起支付四个步骤，任一步失败需补偿已完成步骤。请给出编排方案、补偿设计与失败兜底，并说明模式取舍。
  background: |-
    各服务独立数据库只能本地事务；消息队列至少一次投递；库存与优惠券服务支持按订单号释放与退还。
  rubric:
    - 把全局流程拆为一串本地事务，每步成功后发布事件驱动下一步
    - 为每个正向步骤定义对应补偿动作（释放库存、退还优惠券、订单置为取消）
    - 失败时按已完成步骤的逆序触发补偿
    - 编排器或流程状态持久化，崩溃恢复后能从断点续跑
    - 每步与补偿均按订单号幂等，容忍事件重复投递
    - 补偿失败要有重试、告警与人工兜底，不能静默丢弃
    - 指出 Saga 无隔离性，中间态对外可见，需业务容忍或语义锁缓解
    - 能说明编排式与协同式在中心化依赖与排障成本上的取舍
  reference: |-
    编排式实现：由订单服务或独立 Saga 编排器维护流程状态机。正向链：创建订单（待支付）→ 扣库存 → 核销优惠券 → 发起支付。任一步失败，按逆序补偿：退还优惠券 → 释放库存 → 订单置为已取消。
    每一步通过命令或事件消息驱动，消费端按订单号幂等；编排器把流程状态落库，崩溃恢复后从断点继续；补偿失败的消息进入重试队列并告警，多次失败升级为人工工单处理。
    取舍：编排式流程集中、状态可视、易监控告警，但引入中心组件；协同式无中心、服务松耦合，但流程逻辑分散在各订阅者中，理解与排障成本高、端到端追踪依赖链路追踪体系。
- type: single
  question: 关于 Saga 模式，下列说法正确的是？
  options:
    - Saga 能像两阶段提交一样提供全局强隔离，中间状态对外不可见
    - Saga 把长事务拆成一串本地事务，失败时按逆序执行补偿事务，达成最终一致
    - Saga 要求所有参与方在整个流程期间持有全局锁
    - Saga 的补偿事务只要定义了就一定自动成功，无需监控
  answer: 1
  explain: |-
    选项一错误：Saga 恰恰不提供隔离性，中间状态对外可见，这是它与两阶段提交的本质区别，也是它高可用的代价。
    选项二正确：拆分本地事务加逆序补偿是 Saga 的定义，最终一致是其一致性目标。
    选项三错误：Saga 正是为了避免长事务持锁阻塞才把流程拆开，全程持锁违背其设计初衷。
    选项四错误：补偿可能与新请求冲突、可能再次失败，必须重试、告警并保留人工兜底通道。
```
