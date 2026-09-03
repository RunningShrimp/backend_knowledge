---
id: mq-transactional
title: 事务消息与本地消息表
module: 05-消息队列
level: L3
hot2026: false
sources:
  - name: 小林 coding：消息队列面试题
    url: https://www.xiaolincoding.com/interview/mq.html
  - name: JavaGuide：2026 消息队列面试题总结
    url: https://javaguide.cn/high-performance/message-queue/message-queue-interview-questions.html
  - name: JavaBetter：23 道 RocketMQ 八股文
    url: https://javabetter.cn/sidebar/sanfene/rocketmq.html
oneLiner: 先落本地消息表或用半消息机制，保证业务与消息同生共死
prerequisites: [mq-reliable-delivery]
links:
  - id: db-txn
    reason: 难题源于本地事务与消息发送两个资源无法原子协作
  - id: dist-consistency-model
    reason: 该方案追求的是最终一致而非强一致
interview:
  q: 如何保证本地事务与消息发送的原子性？
  points: 本地消息表同库同事务写入加扫描投递；或 RocketMQ 事务消息半消息加回查；消费端幂等；定时对账兜底
---

## 生活类比

**餐厅后厨的传菜小票**：厨房做完一道菜（本地事务提交）后要喊传菜员端出去（发消息）。怕的就是「菜做好了却忘叫传菜」——菜永远烂在灶台上。聪明的做法是每出一道菜就打一张小票贴在出菜口（本地消息表与业务同事务落库），传菜员见票就传（扫描投递），传完划掉（更新状态）。

- 类比成立之处：小票与菜出自同一个厨房动作，同源生成、不会凭空多出或消失，正对应业务数据与消息记录在同一本地事务内写入；划票防止重复传菜，对应投递后标记状态。
- 类比失效之处：传菜员一眼就能扫到所有小票，系统则需要定时任务主动扫描，小票漏传抬头可见，消息漏投要靠对账才能发现；此外纸张小票不会重复送达，消息投递可能重复，必须依赖下游幂等。

## 动画分镜

镜头先演示事故：订单库事务提交的对勾刚亮，发消息的网络请求啪地断线，消息消失，两侧图标颜色失衡。随后演示本地消息表方案：同一个事务框内同时写入订单表与消息表，扫描任务轮询消息表，把未发送消息推给 MQ，成功后标记。最后演示 RocketMQ 半消息：消息先以半状态落盘，等本地事务结果再提交或回滚，Broker 定时回查。

```steps
- title: 两步不原子
  desc: 先写库后发消息，任一步失败都产生不一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="40" width="90" height="44" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="28" y="66" font-size="12">订单库写入 ok</text><line x1="110" y1="62" x2="156" y2="62" stroke="#94a3b8" stroke-width="2"/><polygon points="160,62 150,58 150,66" fill="#94a3b8"/><rect x="164" y="40" width="90" height="44" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="176" y="66" font-size="12">发消息失败</text><text x="60" y="120" font-size="12" fill="#ef4444">下游永远收不到事件</text></svg>
- title: 本地消息表
  desc: 业务数据与消息记录在同一个本地事务内写入
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="52" width="180" height="76" rx="8" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-dasharray="6 3"/><rect x="32" y="64" width="70" height="52" rx="5" fill="#ddd6fe"/><text x="40" y="86" font-size="12">订单表</text><text x="40" y="104" font-size="12">写入成功</text><rect x="118" y="64" width="70" height="52" rx="5" fill="#fef9c3" stroke="#ca8a04"/><text x="128" y="86" font-size="12">消息表</text><text x="128" y="104" font-size="12">待发送</text><text x="46" y="150" font-size="12">同一本地事务提交</text></svg>
- title: 扫描投递
  desc: 独立任务轮询消息表，把待发送消息投给 MQ
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="66" width="80" height="48" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="24" y="86" font-size="12">消息表</text><text x="24" y="104" font-size="12">扫描任务</text><line x1="98" y1="90" x2="148" y2="90" stroke="#8b5cf6" stroke-width="2"/><polygon points="152,90 142,86 142,94" fill="#8b5cf6"/><rect x="156" y="66" width="72" height="48" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="168" y="95" font-size="12">MQ</text><line x1="232" y1="90" x2="266" y2="90" stroke="#10b981" stroke-width="2"/><polygon points="270,90 260,86 260,94" fill="#10b981"/><text x="250" y="76" font-size="12" fill="#10b981">成功标记</text></svg>
- title: 标记与重试
  desc: 投递成功更新状态，失败留待下轮并告警
- title: 半消息机制
  desc: 以 RocketMQ 为例，先落半消息等本地事务结果
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="70" width="72" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="24" y="95" font-size="12">生产者</text><line x1="90" y1="90" x2="126" y2="90" stroke="#8b5cf6" stroke-width="2"/><polygon points="130,90 120,86 120,94" fill="#8b5cf6"/><rect x="134" y="66" width="86" height="48" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="146" y="86" font-size="12">半消息</text><text x="146" y="104" font-size="12">不可见</text><line x1="224" y1="76" x2="262" y2="52" stroke="#10b981" stroke-width="2"/><text x="240" y="44" font-size="12" fill="#10b981">提交投递</text><line x1="224" y1="104" x2="262" y2="128" stroke="#ef4444" stroke-width="2"/><text x="238" y="146" font-size="12" fill="#ef4444">回滚删除</text></svg>
- title: 回查兜底
  desc: Broker 定时回查本地事务状态，防提交信号丢失
```

## 正文讲解

一个高频事故：订单创建成功，用户却没收到任何积分。排查发现，代码是「先写订单库，再发消息」，写库成功了，发消息那一刻网络抖动，消息没了。两个动作分属数据库与消息队列两个系统，**无法放进同一个事务**——这就是分布式环境下最典型的原子性难题，解法有两个流派。

**流派一，本地消息表（Transactional Outbox 的常见实现）。**既然业务和消息没法一起跨系统提交，那就把消息先变成业务库里的数据：在同一个本地事务里，写入订单表的同时写入一张消息表（状态为待发送）。事务提交，两者同生；事务回滚，两者同死，原子性由数据库保证。之后由独立的投递任务轮询消息表，把待发送消息投给 MQ，成功后标记；失败留在表里下一轮再投。代价是业务库多了一张表和扫描开销，且投递可能重复，下游必须幂等。

**流派二，事务消息（以 RocketMQ 为例）。**流程是：先向 Broker 发送一条**半消息（Half Message）**——它已持久化但对消费者不可见；接着执行本地事务；根据结果向 Broker 提交（消息转正投递）或回滚（消息删除）。如果提交信号在网络中丢了，Broker 会定时**回查**生产者「那个事务到底成没成」，生产者查库后应答。它把「防漏发」的责任从业务库挪给了 MQ，好处是业务库不需要消息表，代价是绑定了特定 MQ 并要实现回查接口。

两个流派殊途同归：都只保证「业务成功了消息一定能发出去」，属于**最终一致**。因此下游幂等与定时对账（比对业务量与消息量，缺口补偿）是无论选哪条路都必须配齐的安全网。

```quiz
- type: design
  question: 设计「订单服务创建订单后通知积分服务发放积分」的可靠消息方案，要求不出现「订单写成功但消息丢了」或「消息发了但订单不存在」。请给出完整方案、异常处理与方案对比。
  background: |-
    订单库使用 MySQL，消息队列已具备至少一次投递能力；积分服务支持按订单号幂等；团队当前未使用 RocketMQ，可自由选择本地消息表或事务消息方案。
  rubric:
    - 能指出「先写订单库再发消息」两步非原子，存在不一致窗口
    - 本地消息表方案中业务数据与消息记录同库同事务写入
    - 有独立投递任务扫描待发送消息并投递，失败可重试
    - 投递成功后更新消息状态，并要求消费端按订单号幂等
    - 能说明 RocketMQ 事务消息半消息、本地事务与回查机制的流程及适用条件
    - 有定时对账兜底与人工补偿入口，覆盖扫描任务长期故障的场景
    - 能对比两种方案在耦合度、依赖绑定与运维成本上的取舍并给出选型理由
  reference: |-
    方案一（本地消息表）：订单与消息记录在同一个 MySQL 事务内写入，消息初始状态待发送；定时任务扫描待发送消息投递到 MQ，成功后标记已发送；投递失败依赖重试与告警；积分服务按订单号幂等去重；再辅以每日对账比对订单量与消息量，缺口走补偿工单。
    方案二（以 RocketMQ 事务消息为例）：先发送半消息（对消费者不可见），执行本地事务，按结果提交或回滚半消息；Broker 定时回查本地事务状态，防止提交信号丢失造成消息悬挂；消费端同样按订单号幂等。
    取舍：本地消息表简单可靠、不绑定 MQ，但与业务库耦合且有扫描成本；事务消息不侵入业务库，但绑定特定 MQ 且需实现回查。中小团队通常先落本地消息表，规模变大或已用 RocketMQ 时再迁移事务消息。
- type: single
  question: 以 RocketMQ 为例，事务消息中「半消息」的作用是？
  options:
    - 指消息体只发送了一半内容给消费者
    - 先以对消费者不可见的方式落盘，等本地事务提交后再转正投递，失败则删除或经回查后处理
    - 表示消息被压缩了一半以节省带宽
    - 一种只发送给一半消费者的灰度投递机制
  answer: 1
  explain: |-
    选项一错误：半消息内容完整，与消息体大小无关。
    选项二正确：半消息机制的核心正是「先占位后定夺」，把本地事务的结果与消息是否投递绑定起来，回查解决信号丢失。
    选项三错误：与压缩无关，半消息是完整消息的特殊状态。
    选项四错误：灰度投递是流量切分手段，与事务原子性无关，半消息在转正前对所有消费者不可见。
- type: scenario
  scenario: |-
    某团队采用本地消息表方案。某天负责扫描投递的定时任务因配置错误静默挂掉 10 分钟，期间业务正常写库，消息表里堆积了 3000 条待发送消息。任务恢复后自动把这批消息补投了出去。
  question: 对这 10 分钟内系统行为的评估，正确的是？
  options:
    - 消息在这 10 分钟里彻底丢失，必须人工从日志捞回
    - 订单业务在这 10 分钟里全部失败，因为没有消息发出去了
    - 消息不丢但下游延迟了约 10 分钟，恢复后补投，依赖下游幂等消化可能的重复
    - 必须立刻重启整个订单服务才能恢复消息投递
  answer: 2
  explain: |-
    选项一错误：消息已随业务事务落入消息表，任务恢复后必然补投，没有丢失。
    选项二错误：业务写库与消息表写入同事务完成，不依赖投递任务是否存活，业务全程正常。
    选项三正确：这正是本地消息表的价值——投递任务故障只造成延迟不造成丢失；补投可能重复，下游幂等兜底。
    选项四错误：与订单服务无关，修复或重启扫描任务本身即可。
```
