---
id: mq-order
title: 消息顺序性保证
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 掘金：Kafka 面试题
    url: https://juejin.cn/post/7566195186750980136
  - name: JavaGuide：Kafka 常见问题总结
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: 牛客网：RocketMQ 之高频面试题大全
    url: https://www.nowcoder.com/discuss/513579530276167680
oneLiner: 全局有序代价高，通常按 key 路由到同一分区换取分区内有序
prerequisites: [mq-partition]
links:
  - id: mq-partition
    reason: 分区内有序与组内独占是顺序消费的结构基础
  - id: mq-backlog
    reason: 治理积压时扩分区会打破既有顺序需要权衡
interview:
  q: 如何保证消息顺序？
  points: 全局有序代价高；常规做法按业务 key 路由同分区，分区内串行消费；消费端按 key 哈希到固定线程；扩分区会带来短暂乱序需业务兜底
---

## 生活类比

**医院叫号看病**：同一个病人（同一业务 key）的化验单、处方、缴费单必须按时间顺序处理，插队读片会误诊；但不同病人之间谁先谁后毫无影响，多个诊室可以并行。

- 类比成立之处：「同一病人固定在同一个诊室按序处理」正是「同一 key 路由同一分区、分区内串行消费」；不同病人分诊到不同诊室正是多分区并行。
- 类比失效之处：医院临时换诊室，护士会拿着病历跟过去保证连续性，而消息队列扩分区后，同一 key 的新消息可能落到新分区，历史消息与新增消息之间没有「跟过去的护士」，需要业务侧用版本号兜底。

## 动画分镜

先演示错误场景：同一订单的「创建、支付、发货」三条消息被轮询投入三个分区，三个消费者乱序处理，屏幕上订单状态跳变报错。随后演示修复：以订单号为 key 哈希，三条消息进入同一分区并串行消费，状态机按序推进。最后出现扩容画面，提示乱序窗口。

```steps
- title: 乱序现场
  desc: 同一订单的消息分散多分区，处理顺序错乱
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="70" width="56" height="30" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="22" y="90" font-size="12">生产者</text><line x1="72" y1="78" x2="118" y2="40" stroke="#94a3b8" stroke-width="2"/><line x1="72" y1="85" x2="118" y2="85" stroke="#94a3b8" stroke-width="2"/><line x1="72" y1="92" x2="118" y2="130" stroke="#94a3b8" stroke-width="2"/><rect x="122" y="26" width="70" height="26" rx="4" fill="#ddd6fe"/><text x="130" y="44" font-size="12">发货消息</text><rect x="122" y="74" width="70" height="26" rx="4" fill="#ddd6fe"/><text x="130" y="92" font-size="12">创建消息</text><rect x="122" y="122" width="70" height="26" rx="4" fill="#ddd6fe"/><text x="130" y="140" font-size="12">支付消息</text><text x="208" y="92" font-size="12" fill="#ef4444">顺序错乱!</text></svg>
- title: 按键路由
  desc: 同一订单号哈希到同一分区，天然保序
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="70" width="56" height="30" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="22" y="90" font-size="12">生产者</text><rect x="90" y="70" width="78" height="30" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="96" y="90" font-size="12">订单号哈希</text><line x1="72" y1="85" x2="86" y2="85" stroke="#8b5cf6" stroke-width="2"/><line x1="170" y1="85" x2="208" y2="85" stroke="#8b5cf6" stroke-width="2"/><polygon points="212,85 202,81 202,89" fill="#8b5cf6"/><rect x="216" y="56" width="92" height="58" rx="6" fill="#ddd6fe"/><text x="226" y="76" font-size="12">分区1</text><text x="226" y="94" font-size="12">创建→支付→发货</text></svg>
- title: 分区内串行
  desc: 分区只绑组内一个消费者，单线程顺序处理
- title: 消费端别拆乱
  desc: 组内勿再对同分区消息开多线程乱序处理
- title: 扩容乱序窗口
  desc: 扩分区后同 key 新消息可能换分区，新旧衔接可能乱序
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="30" width="70" height="26" rx="4" fill="#ddd6fe"/><text x="28" y="48" font-size="12">旧分区1</text><rect x="16" y="120" width="70" height="26" rx="4" fill="#ddd6fe"/><text x="28" y="138" font-size="12">新分区4</text><rect x="150" y="30" width="80" height="26" rx="4" fill="#d1fae5" stroke="#10b981"/><text x="156" y="48" font-size="12">历史消息旧路</text><rect x="150" y="120" width="80" height="26" rx="4" fill="#d1fae5" stroke="#10b981"/><text x="156" y="138" font-size="12">新消息新路</text><path d="M 234 43 C 276 43 276 133 236 133" fill="none" stroke="#ef4444" stroke-width="2"/><text x="238" y="92" font-size="12" fill="#ef4444">可能乱序</text></svg>
- title: 业务兜底
  desc: 关键状态带版本号，消费时比较版本丢弃过期更新
```

## 正文讲解

用户投诉：账户余额显示错误，上一秒还是扣款成功，下一秒又变回未支付。排查发现，同一笔订单的「创建、支付、发货」三条消息被轮询投进了三个分区，三个消费者并行处理，发货消息反而先落库——这就是并行换顺序的代价。

先想清楚需求层次。**全局有序**（所有消息严格按发送顺序被处理）只有一种实现：整个主题只有 1 个分区、组内 1 个消费者、单线程处理。吞吐瞬间跌回个位数，绝大多数业务付不起这个代价。而实际业务需要的往往是**局部有序**：同一笔订单的消息有序即可，不同订单之间顺序无关。

于是有了标准方案，它由三段组成。第一段在**生产端**：以业务 key（如订单号）做哈希路由，把同一 key 的消息固定送进同一个分区，这是以 Kafka 为例的默认路由方式。第二段在**分区本身**：分区是只允许追加的日志，内部天然按写入顺序排列。第三段在**消费端**：由分区与消费者组的独占规则，一个分区只会被组内一个消费者消费；还要注意别「自拆城墙」——如果消费者内部再开多线程随机处理同分区消息，顺序又乱了，必须按 key 哈希到固定线程。

还有两个工程陷阱。其一，**扩分区会打破路由**：同一 key 的新消息可能落入新分区，与旧分区里的在途消息产生短暂的乱序窗口，扩容要选业务低峰并评估影响。其二，对强一致要求高的状态（如余额），消息里带上版本号，消费时比较版本、丢弃过期更新，让系统对乱序免疫。

```quiz
- type: single
  question: 以 Kafka 为例，要保证同一订单的状态变更消息被严格按序消费，最合理的做法是？
  options:
    - 以订单 ID 作为消息 key，相同 key 被路由到同一分区，利用分区内有序顺序消费
    - 生产者随机选择分区，消费端按消息里的时间戳重新排序后再处理
    - 任何有序需求都必须把分区数设为 1
    - 消费端开多线程并发处理，靠数据库最后一次写入覆盖旧值来纠错
  answer: 0
  explain: |-
    选项一正确：同 key 同分区、分区内追加有序、组内独占消费，三段拼出局部有序，且保留了多分区并行能力。
    选项二错误：随机分区会打散同 key 消息，时间戳重排需要把消息全部攒齐再排，内存开销与延迟都不可控，实践中不可行。
    选项三错误：单分区只适用于确需全局有序的场景，代价是吞吐骤降；局部有序需求用 key 路由即可。
    选项四错误：并发处理本身制造乱序，覆盖写只能掩盖部分冲突，无法保证状态机类逻辑（创建先于支付）的正确性。
- type: scenario
  scenario: |-
    账户服务消费「余额变更」消息，消息体携带本笔交易完成后的余额快照（如「余额变更为 900」）。团队为了提速，把消费逻辑改成 16 线程并发处理。上线后出现余额异常：同一账户先后产生的两条快照消息被乱序处理，旧快照后落库，把新余额覆盖回了旧值。
  question: 问题的根因与最合理的修复方案是？
  options:
    - 消息体太大导致丢失，压缩消息体即可解决
    - 主题分区数太少，立刻把分区数翻倍就能自动有序
    - 同一账户的消息被并发乱序处理，应以账户 ID 为 key 路由同分区，并保证该分区串行或按 key 哈希到固定线程
    - 换一个支持全局有序的消息队列产品即可根治
  answer: 2
  explain: |-
    选项一错误：问题不是丢失而是乱序，压缩消息体不改变处理顺序。
    选项二错误：分区数翻倍不改变并发乱序的现状，同账户消息若仍被多线程抢处理照样乱序。
    选项三正确：把有序范围从「全部消息」缩小到「同一账户」，用 key 路由加串行或按 key 哈希固定线程，兼顾正确性与并行度。
    选项四错误：乱序源于消费端并发方式，不是产品选型问题，全局有序队列会牺牲掉业务并不需要的大规模并行。
- type: code
  question: 实现简化版分区路由函数 routeToPartition：把字符串 key 的每个字符的字符编码求和，再对分区数取模，返回分区编号。这模拟了「同 key 必进同一分区」的路由行为。
  entry: routeToPartition
  starter: |-
    function routeToPartition(key, partitionCount) {
      // 返回 0 到 partitionCount-1 的分区编号
    }
  tests:
    - input: ["order1", 3]
      expect: 1
      name: 订单号路由到分区一
    - input: ["user1", 3]
      expect: 1
      name: 同分区不同键
    - input: ["pay2", 3]
      expect: 2
      name: 另一个键路由到分区二
    - input: ["ab", 4]
      expect: 3
      name: 短字符串取模
  solution: |-
    function routeToPartition(key, partitionCount) {
      let sum = 0;
      for (let i = 0; i < key.length; i++) {
        sum += key.charCodeAt(i);
      }
      return sum % partitionCount;
    }
  hint: 用 charCodeAt 累加每个字符编码，最后对分区数取模
```
