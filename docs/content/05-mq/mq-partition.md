---
id: mq-partition
title: 分区与消费者组
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: JavaGuide：Kafka 常见问题总结
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: 掘金：Kafka 面试题
    url: https://juejin.cn/post/7566195186750980136
  - name: 李锋镝的博客：深度解析 Kafka Rebalance
    url: https://www.lifengdi.com/zhong-jian-jian/4548
  - name: 牛客网：Kafka 高频面试题及参考答案
    url: https://www.nowcoder.com/discuss/722529748491993088
oneLiner: 分区是并行的单位，消费者组内每个分区只被一个消费者消费
prerequisites: [mq-model]
links:
  - id: mq-order
    reason: 分区内的顺序性是消息有序的基础
  - id: mq-backlog
    reason: 扩容消费者治理积压时受分区数上限约束
interview:
  q: 如何提高消费者的消费能力？
  points: 增加分区数并扩容消费者（不超过分区数）；提高批量拉取；优化消费逻辑异步化
---

## 生活类比

**超市收银台**：一个超市只有 1 个收银台（单分区），顾客再多也只能排队；开 6 个收银台（6 个分区）就能 6 路并行结账。但每条队伍同一时刻只有一名收银员（组内每个分区只分给一个消费者），不可能两个收银员同时扫同一队顾客。

- 类比成立之处：通道数决定最大并行度，队伍与收银员一一对应正是消费者组分配规则；加通道（扩分区）后可以再增加收银员（扩消费者）。
- 类比失效之处：超市顾客会自己挑最短的队，而分区路由由生产者按 key 或轮询决定，消息不会「挑短队」；且超市通道可增可关，分区通常只能增加不能减少，减少会破坏数据路由与顺序。

## 动画分镜

镜头先给主题一个切分动画：一块完整主题被切成三格分区。随后生产者按 key 哈希把消息投入不同分区。接着镜头右移展示消费者组，三个消费者各绑定一个分区。最后一名新消费者加入触发再平衡，多余者闲置的画面揭示分区数是并行上限。

```steps
- title: 主题切分区
  desc: 主题被切成多个分区，分区是存储与并行的基本单位
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="16" width="200" height="28" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="130" y="35" font-size="13">主题 Topic</text><line x1="110" y1="46" x2="70" y2="72" stroke="#8b5cf6" stroke-width="2"/><line x1="160" y1="46" x2="160" y2="72" stroke="#8b5cf6" stroke-width="2"/><line x1="210" y1="46" x2="250" y2="72" stroke="#8b5cf6" stroke-width="2"/><rect x="36" y="76" width="76" height="60" rx="6" fill="#ddd6fe"/><text x="48" y="100" font-size="13">分区0</text><rect x="44" y="112" width="14" height="14" fill="#a78bfa"/><rect x="64" y="112" width="14" height="14" fill="#a78bfa"/><rect x="84" y="112" width="14" height="14" fill="#a78bfa"/><rect x="122" y="76" width="76" height="60" rx="6" fill="#ddd6fe"/><text x="134" y="100" font-size="13">分区1</text><rect x="130" y="112" width="14" height="14" fill="#a78bfa"/><rect x="150" y="112" width="14" height="14" fill="#a78bfa"/><rect x="208" y="76" width="76" height="60" rx="6" fill="#ddd6fe"/><text x="220" y="100" font-size="13">分区2</text><rect x="216" y="112" width="14" height="14" fill="#a78bfa"/><rect x="236" y="112" width="14" height="14" fill="#a78bfa"/><rect x="256" y="112" width="14" height="14" fill="#a78bfa"/></svg>
- title: 按键路由
  desc: 按 key 哈希或轮询选择分区，同 key 消息进同一分区
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="72" width="62" height="32" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="24" y="93" font-size="12">生产者</text><rect x="96" y="72" width="70" height="32" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="104" y="93" font-size="12">key 哈希</text><line x1="78" y1="88" x2="92" y2="88" stroke="#8b5cf6" stroke-width="2"/><line x1="168" y1="80" x2="212" y2="36" stroke="#8b5cf6" stroke-width="2"/><polygon points="216,33 206,33 211,43" fill="#8b5cf6"/><line x1="168" y1="88" x2="212" y2="88" stroke="#8b5cf6" stroke-width="2"/><polygon points="216,88 206,84 206,92" fill="#8b5cf6"/><line x1="168" y1="96" x2="212" y2="140" stroke="#8b5cf6" stroke-width="2"/><polygon points="216,143 206,143 211,133" fill="#8b5cf6"/><rect x="220" y="18" width="76" height="28" rx="5" fill="#ddd6fe"/><text x="238" y="37" font-size="12">分区0</text><rect x="220" y="74" width="76" height="28" rx="5" fill="#ddd6fe"/><text x="238" y="93" font-size="12">分区1</text><rect x="220" y="130" width="76" height="28" rx="5" fill="#ddd6fe"/><text x="238" y="149" font-size="12">分区2</text></svg>
- title: 组内分配
  desc: 消费者组内每个分区只绑定一个消费者
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="216" y="10" width="92" height="160" rx="8" fill="none" stroke="#10b981" stroke-dasharray="5 3"/><text x="226" y="168" font-size="12" fill="#10b981">消费者组G1</text><rect x="16" y="20" width="66" height="26" rx="5" fill="#ddd6fe"/><text x="28" y="38" font-size="12">分区0</text><rect x="16" y="76" width="66" height="26" rx="5" fill="#ddd6fe"/><text x="28" y="94" font-size="12">分区1</text><rect x="16" y="132" width="66" height="26" rx="5" fill="#ddd6fe"/><text x="28" y="150" font-size="12">分区2</text><rect x="228" y="20" width="66" height="26" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="238" y="38" font-size="12">消费者A</text><rect x="228" y="76" width="66" height="26" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="238" y="94" font-size="12">消费者B</text><rect x="228" y="132" width="66" height="26" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="238" y="150" font-size="12">消费者C</text><line x1="84" y1="33" x2="224" y2="33" stroke="#10b981" stroke-width="2"/><line x1="84" y1="89" x2="224" y2="89" stroke="#10b981" stroke-width="2"/><line x1="84" y1="145" x2="224" y2="145" stroke="#10b981" stroke-width="2"/></svg>
- title: 扩容消费者
  desc: 新消费者加入触发再平衡，分区被重新分配
- title: 分区数是上限
  desc: 消费者数超过分区数时，多余消费者闲置
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="20" width="60" height="24" rx="5" fill="#ddd6fe"/><text x="28" y="37" font-size="12">分区0</text><rect x="16" y="76" width="60" height="24" rx="5" fill="#ddd6fe"/><text x="28" y="93" font-size="12">分区1</text><rect x="16" y="132" width="60" height="24" rx="5" fill="#ddd6fe"/><text x="28" y="149" font-size="12">分区2</text><rect x="150" y="20" width="70" height="24" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="158" y="37" font-size="12">消费者A</text><rect x="150" y="76" width="70" height="24" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="158" y="93" font-size="12">消费者B</text><rect x="150" y="132" width="70" height="24" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="158" y="149" font-size="12">消费者C</text><rect x="244" y="76" width="66" height="24" rx="5" fill="#fee2e2" stroke="#ef4444"/><text x="250" y="93" font-size="12">消费者D</text><text x="244" y="120" font-size="12" fill="#ef4444">闲置</text><line x1="78" y1="32" x2="146" y2="32" stroke="#10b981" stroke-width="2"/><line x1="78" y1="88" x2="146" y2="88" stroke="#10b981" stroke-width="2"/><line x1="78" y1="144" x2="146" y2="144" stroke="#10b981" stroke-width="2"/></svg>
- title: 生产端含义
  desc: 要提升并行先扩分区，分区顺序与扩容代价需提前规划
```

## 正文讲解

一个真实问题：订单消费者处理不动了，运维加了 3 台机器，吞吐却几乎没变。为什么？因为主题只有 2 个分区——机器再多，分区分不出去。

以 Kafka 为例（RocketMQ 的队列与此概念等价），**分区（Partition）**是主题的水平切分，是存储和并行的基本单位。生产者发消息时按 key 哈希或轮询选择分区；每个分区是一个独立追加写的日志，内部消息天然有序。分区越多，理论上并行写入与消费的能力越强。

**消费者组（Consumer Group）**是消费侧的组织单位，核心规则只有一条：**组内一个分区同一时刻只分配给一个消费者**。这条规则带来两个直接推论。第一，组内消费者的最大有效数量就是分区数，超过部分只能闲置——开头加机器无效正源于此。第二，同一个分区不会被组内两个消费者同时消费，这既避免了重复消费，也让分区内顺序有了保障（这也是顺序性方案的基础，见消息顺序性一节）。

消费者加入或退出会触发**再平衡（Rebalance）**：分区被重新分配。例如 3 分区 3 消费者，某消费者宕机后它的分区会短暂停止消费，再平衡后分给幸存的两人。再平衡期间消费会短暂停顿，频繁触发会显著影响可用性，这是扩缩容时要评估的成本。

所以提升消费能力的标准路径是：**先扩分区，再扩消费者，且消费者数不超过分区数**；单条消费耗时长时，配合批量拉取与逻辑优化效果更佳。

```quiz
- type: single
  question: 以 Kafka 为例，某主题有 6 个分区，消费者组内有 4 个消费者，分配结果是？
  options:
    - 每个消费者平均分到 1.5 个分区
    - 按分配策略近似均衡，部分消费者分 2 个分区、部分分 1 个，每个分区只属于组内一个消费者
    - 6 个分区每个都可以同时被两个消费者消费以提高可靠性
    - 全部分区只分给其中 1 个消费者，其余 3 个永远不可用
  answer: 1
  explain: |-
    选项一错误：分区是不可再分的最小分配单位，无法拆成 1.5 个。
    选项二正确：主流分配策略会尽量均衡，2、2、1、1 的组合即典型结果，且组内分区与消费者一一绑定。
    选项三错误：同组内分区互斥，重复消费同一分区违背模型；可靠性靠副本机制而不是组内多人共读。
    选项四错误：6 个分区 4 个消费者，主流策略下每个消费者至少分到 1 个分区，不存在三人完全闲置。
- type: scenario
  scenario: |-
    某主题 4 个分区，消费者组内 4 个消费者实例刚好一一对应。业务量翻倍后，团队把消费者实例扩到 6 个，发现总消费能力没有提升，监控里两个实例完全没有消费记录。
  question: 分析原因并选择正确的扩容方案？
  options:
    - 继续增加消费者实例到 10 个，靠数量堆出吞吐
    - 先把主题分区数扩到 6 个，让 6 个消费者各绑一个分区，同时评估扩分区对消息顺序的影响
    - 手动配置让闲置的两个消费者和已有消费者一起消费同一个分区
    - 减少分区数到 3 个，让消费者数量与分区数刚好错开
  answer: 1
  explain: |-
    选项一错误：消费者上限受分区数约束，分区不增加，再加实例也只是闲置，还浪费资源并增加再平衡风险。
    选项二正确：扩分区才能支撑更多消费者并行；扩分区会改变路由结果、可能带来短暂乱序，需按顺序性方案评估，故选项强调先评估。
    选项三错误：违背组内一个分区只被一个消费者消费的规则，强行共读会导致重复消费与消费进度冲突。
    选项四错误：减少分区既不能提升吞吐，还会丢失既有分区的消息路由关系，方向完全反了。
- type: code
  question: 实现一个简化版消费者组分配器 assignPartitions：把 partitionCount 个分区按编号 0 到 partitionCount-1 轮询分配给 consumerCount 个消费者，分区 0 给消费者 0，分区 1 给消费者 1，依此循环。返回一个二维数组，第 i 个元素是第 i 个消费者分到的分区编号数组（升序）。
  entry: assignPartitions
  starter: |-
    function assignPartitions(partitionCount, consumerCount) {
      // 返回长度为 consumerCount 的二维数组
    }
  tests:
    - input: [6, 3]
      expect: [[0, 3], [1, 4], [2, 5]]
      name: 六分区三消费者轮询分配
    - input: [3, 5]
      expect: [[0], [1], [2], [], []]
      name: 消费者多于分区出现闲置
    - input: [4, 2]
      expect: [[0, 2], [1, 3]]
      name: 四分区两消费者交替分配
    - input: [5, 2]
      expect: [[0, 2, 4], [1, 3]]
      name: 奇数分区多一个落在首个消费者
  solution: |-
    function assignPartitions(partitionCount, consumerCount) {
      const result = [];
      for (let i = 0; i < consumerCount; i++) {
        result.push([]);
      }
      for (let p = 0; p < partitionCount; p++) {
        result[p % consumerCount].push(p);
      }
      return result;
    }
  hint: 分区 p 的归属消费者下标是 p 对 consumerCount 取模
```
