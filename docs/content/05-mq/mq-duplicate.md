---
id: mq-duplicate
title: 至少一次与幂等去重
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 牛客网：RocketMQ 之高频面试题大全
    url: https://www.nowcoder.com/discuss/513579530276167680
  - name: JavaGuide：Kafka 常见问题总结
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: JavaBetter：23 道 RocketMQ 八股文
    url: https://javabetter.cn/sidebar/sanfene/rocketmq.html
oneLiner: 至少一次投递必然可能重复，消费端要用唯一键做幂等去重
prerequisites: [mq-ack]
links:
  - id: dist-idempotent
    reason: 幂等设计是分布式系统通用的重复免疫手段
  - id: mq-ack
    reason: 确认与重试机制正是重复投递的直接来源
interview:
  q: 消息重复消费怎么办？
  points: 至少一次投递必然可能重复；消费端按业务唯一键做幂等（唯一索引、去重表、状态机）；生产端可开启幂等生产者减少 Broker 侧重复
---

## 生活类比

**快递重复投递**：快递员把包裹放门口后，你的确认短信没发出去，系统以为你没收到，又安排再送一次——你面前多了两件一样的商品。聪明的做法是核对运单号：同一单号只签收一次，第二件原封退回。

- 类比成立之处：「核对单号、同号只处理一次」正是消费端按唯一键去重；重复无法从源头彻底避免，只能在你这一端免疫，这与人不能控制快递公司失误、只能控制自己签收行为的处境一致。
- 类比失效之处：重复的快递可以整件退回，消费端却往往「已经开始处理了」才发现重复，所以幂等的关键不是拒收，而是让重复执行不产生额外效果（重复下单号第二次写入被唯一索引拦下）。

## 动画分镜

镜头演示重复的诞生：消费者处理完消息刚要回确认，网络抖动确认包丢失，Broker 图标闪红判定超时，同一消息再次投出，消费者桌上出现两个一样的方块。随后镜头切到去重表：以消息唯一键查表，命中则跳过，未命中则写入并执行业务。

```steps
- title: 确认丢失
  desc: 消费成功但确认在网络中丢失，Broker 判定超时
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="70" width="84" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="28" y="95" font-size="12">Broker</text><line x1="104" y1="80" x2="180" y2="80" stroke="#8b5cf6" stroke-width="2"/><polygon points="184,80 174,76 174,84" fill="#8b5cf6"/><line x1="184" y1="98" x2="108" y2="98" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3"/><line x1="140" y1="92" x2="152" y2="104" stroke="#ef4444" stroke-width="2"/><text x="146" y="120" font-size="12" fill="#ef4444">确认丢失</text><rect x="188" y="66" width="76" height="44" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="198" y="84" font-size="12">消费者</text><text x="198" y="100" font-size="12">已处理完成</text></svg>
- title: 重复投递
  desc: 超时未收到确认，Broker 把同一消息再投一次
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="66" width="84" height="44" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="28" y="92" font-size="12">Broker</text><line x1="104" y1="80" x2="176" y2="80" stroke="#8b5cf6" stroke-width="2"/><polygon points="180,80 170,76 170,84" fill="#8b5cf6"/><line x1="104" y1="98" x2="176" y2="98" stroke="#8b5cf6" stroke-width="2"/><polygon points="180,98 170,94 170,102" fill="#8b5cf6"/><rect x="184" y="66" width="76" height="44" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="192" y="84" font-size="12">消费者</text><text x="192" y="100" font-size="12" fill="#ef4444">收到两次</text><text x="264" y="92" font-size="12" fill="#ef4444">重复!</text></svg>
- title: 至少一次语义
  desc: 宁可重复也不丢失，是可靠投递的常见选择
- title: 幂等消费
  desc: 同一消息执行多次与一次的效果必须相同
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="70" width="76" height="40" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="28" y="95" font-size="12">消息A</text><rect x="116" y="40" width="90" height="36" rx="6" fill="#e0f2fe" stroke="#0ea5e9"/><text x="126" y="63" font-size="12">查唯一键记录</text><rect x="116" y="104" width="90" height="36" rx="6" fill="#e0f2fe" stroke="#0ea5e9"/><text x="122" y="127" font-size="12">已存在则跳过</text><line x1="94" y1="82" x2="112" y2="60" stroke="#10b981" stroke-width="2"/><line x1="94" y1="98" x2="112" y2="120" stroke="#10b981" stroke-width="2"/><rect x="230" y="40" width="76" height="36" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="240" y="63" font-size="12">执行业务</text><rect x="230" y="104" width="76" height="36" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="242" y="127" font-size="12">直接忽略</text></svg>
- title: 去重实现
  desc: 唯一索引、去重表或状态机挡住重复副作用
- title: 生产端兜底
  desc: 以 Kafka 为例，开启幂等生产者可避免分区内部重复
```

## 正文讲解

为什么订单会被创建两次？追溯一遍消息的一生就明白了。生产者发出消息，确认在网络上丢了，于是重发一次——Broker 里有了两条；消费者处理完一条消息，确认还没来得及送达就崩溃了，恢复后消息被重投——同一业务被执行两遍。**只要系统追求「至少一次（At Least Once）」投递——宁可重复也不许丢——重复就不可避免**，因为「恰好送达一次」需要对每一次投递都达成无歧义的共识，而网络故障恰恰让「确认是否送达」变得无法确定。既然源头堵不死，工程共识就是：**投递层保证至少一次，消费层用幂等消化重复**。

幂等（Idempotent）指同一操作执行多次与执行一次的效果相同。落到消息消费，有三种常见实现。一是**唯一键去重**：给业务表的关键字段（订单号、流水号）建唯一索引，重复消息插入时被数据库拒绝，天然原子。二是**去重表**：单独建一张已处理消息表，消费前先插入消息唯一键，插入成功才执行业务，两者放同一个本地事务。三是**状态机**：订单状态只允许「待支付到已支付」单向流转，重复的支付消息发现状态已是已支付，直接忽略。

生产端同样有兜底手段：以 Kafka 为例，开启幂等生产者后，Broker 会基于生产者编号与序列号剔除分区内的重复写入。

设计去重方案时先问一个问题：**这个业务的天然唯一键是什么**？能用业务键（订单号）就不要另造消息 ID，前者在业务层面天然防重，后者只防消息层重复。

```quiz
- type: single
  question: 为什么至少一次投递语义下必然可能出现重复消费？
  options:
    - 因为网络不可靠，确认可能丢失，Broker 超时后会把未确认的消息重新投递，而消费者其实已经处理成功
    - 因为消息队列会周期性把所有历史消息重新广播一遍
    - 因为消息体太大时会被拆成多次投递
    - 因为消费者组会把每条消息复制给组内每个消费者
  answer: 0
  explain: |-
    选项一正确：确认与处理结果无法原子地跨越网络送达，Broker 无法区分「没收到确认」与「确实没处理」，只能按未完成重投，这是重复的根源。
    选项二错误：消息队列按消费进度投递，不存在周期性全量重播的机制。
    选项三错误：消息分片属于传输实现细节，与投递语义层面的重复无关。
    选项四错误：组内分区互斥，每条消息在组内只被一个消费者消费；复制发生在跨订阅组之间，属于发布订阅的正常广播而非重复。
- type: scenario
  scenario: |-
    促销期间支付回调消息被重复投递。消费者收到消息后直接执行「创建发货单」，结果同一笔订单生成了两个发货单，仓库多发了一件货。该消费者目前没有任何去重逻辑，消息体里有全局唯一的支付流水号。
  question: 以下修复方案中最合适的是？
  options:
    - 把消费者改成单线程，处理慢一点就不会重复了
    - 换一个承诺绝不重复投递的消息队列产品
    - 以支付流水号为唯一键：流水号建唯一索引或去重表，消费前先登记，登记成功才创建发货单，重复消息直接忽略
    - 在消息体里加一个「勿重复处理」标记字段
  answer: 2
  explain: |-
    选项一错误：重复来自投递语义而非并发方式，单线程照样会收到重复投递。
    选项二错误：至少一次语义下的重复无法在源头彻底根除，任何产品都不能给出跨故障场景的「绝不重复」承诺。
    选项三正确：利用业务天然唯一键做幂等，登记与业务放同一本地事务，重复消息在入口处被拦下，且实现简单可靠。
    选项四错误：标记由谁在何时置位无法可靠协调，重复投递的正是旧消息，标记随旧消息一起重复到达，起不到去重作用。
- type: code
  question: 实现幂等记账函数 uniqueTotal：输入一组消息（每项含 id 与 amount），同一 id 可能重复投递。对每个 id 只在首次出现时把 amount 累加进总额，重复投递的忽略，返回去重后的金额总和。
  entry: uniqueTotal
  starter: |-
    function uniqueTotal(messages) {
      // messages 形如 [{id, amount}]
      // 返回按 id 去重后的金额总和
    }
  tests:
    - input: [[{id: "a", amount: 100}, {id: "b", amount: 50}, {id: "a", amount: 100}]]
      expect: 150
      name: 重复投递只计一次
    - input: [[]]
      expect: 0
      name: 空消息列表
    - input: [[{id: "x", amount: 30}, {id: "x", amount: 30}, {id: "x", amount: 30}]]
      expect: 30
      name: 同一消息三连投
    - input: [[{id: "p", amount: 10}, {id: "q", amount: 20}, {id: "p", amount: 5}, {id: "r", amount: 1}]]
      expect: 31
      name: 混合重复取首次金额
  solution: |-
    function uniqueTotal(messages) {
      const seen = {};
      let total = 0;
      for (let i = 0; i < messages.length; i++) {
        const m = messages[i];
        if (!seen[m.id]) {
          seen[m.id] = true;
          total += m.amount;
        }
      }
      return total;
    }
  hint: 用对象或集合记录已处理的 id，首次出现才累加
```
