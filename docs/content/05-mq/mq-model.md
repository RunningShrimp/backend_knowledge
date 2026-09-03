---
id: mq-model
title: 点对点与发布订阅
module: 05-消息队列
level: L1
hot2026: false
sources:
  - name: 美团技术团队：消息队列设计精要
    url: https://tech.meituan.com/2016/07/01/mq-design.html
  - name: JavaGuide：2026 消息队列面试题总结
    url: https://javaguide.cn/high-performance/message-queue/message-queue-interview-questions.html
  - name: 牛客网：消息队列高频面试题
    url: https://www.nowcoder.com/discuss/382858431475052544
oneLiner: 点对点一条消息只被一个消费者消费，发布订阅一条消息可被多个订阅者各自消费
prerequisites: [mq-why]
links:
  - id: mq-partition
    reason: 分区与消费者组是这两种模型在现代消息队列中的工程化落地
  - id: mq-why
    reason: 削峰解耦异步的能力都依赖选择合适的消息模型
interview:
  q: 点对点模型和发布订阅模型的区别是什么？
  points: 点对点一条消息只被一个消费者消费后即出队；发布订阅一条消息广播给所有订阅者、各订阅者独立维护消费进度
---

## 生活类比

**快递上门**是点对点（Point-to-Point）模型：一件包裹贴着一个收件人，快递员送到了就完成投递，绝不会同时出现在两户人家。**小区业主群通知**是发布订阅（Publish-Subscribe）模型：物业发一条停水通知，群里每一户都能看到，各户什么时候看、看完做不做准备互不干扰。

- 类比成立之处：快递的「一件一份、谁签收归谁」对应点对点的竞争消费；群通知的「一次发送、人人可见」对应发布订阅的一对多广播，且每户可以有自己的阅读进度。
- 类比失效之处：群通知发出去后撤回困难，消息队列的订阅者则是从服务端按各自进度拉取历史，迟到的新订阅者能否读到旧消息由保留策略决定；另外群里能看到彼此的回复，队列中订阅者之间完全无感知。

## 动画分镜

分两个场景对比。前半段画一条队列，两个消费者争先从中取消息，每条消息只流向其中一个；后半段画一个主题向三个订阅者扇出，同一消息各复制一份，最后展示三个订阅者各自不同的消费进度条。

```steps
- title: 点对点投递
  desc: 队列中每条消息只被其中一个消费者取走
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="140" height="46" rx="6" fill="#f5f3ff" stroke="#8b5cf6"/><rect x="30" y="82" width="20" height="20" rx="3" fill="#c4b5fd"/><rect x="58" y="82" width="20" height="20" rx="3" fill="#c4b5fd"/><rect x="86" y="82" width="20" height="20" rx="3" fill="#c4b5fd"/><rect x="114" y="82" width="20" height="20" rx="3" fill="#c4b5fd"/><text x="44" y="136" font-size="12">消息队列</text><line x1="162" y1="82" x2="216" y2="48" stroke="#10b981" stroke-width="2"/><polygon points="220,45 210,44 214,54" fill="#10b981"/><line x1="162" y1="104" x2="216" y2="132" stroke="#10b981" stroke-width="2"/><polygon points="220,135 212,128 208,138" fill="#10b981"/><rect x="224" y="30" width="70" height="30" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="234" y="50" font-size="12">消费者A</text><rect x="224" y="120" width="70" height="30" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="234" y="140" font-size="12">消费者B</text></svg>
- title: 消费即出队
  desc: 一条消息被消费确认后从队列移除，不会被第二个消费者拿到
- title: 发布订阅广播
  desc: 生产者发到主题，主题把消息复制给每个订阅者
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="70" width="70" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="26" y="95" font-size="12">主题T</text><line x1="88" y1="80" x2="150" y2="40" stroke="#8b5cf6" stroke-width="2"/><polygon points="154,38 144,38 149,47" fill="#8b5cf6"/><line x1="88" y1="90" x2="150" y2="90" stroke="#8b5cf6" stroke-width="2"/><polygon points="154,90 144,86 144,94" fill="#8b5cf6"/><line x1="88" y1="100" x2="150" y2="140" stroke="#8b5cf6" stroke-width="2"/><polygon points="154,142 146,133 142,143" fill="#8b5cf6"/><rect x="158" y="22" width="86" height="28" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="166" y="41" font-size="12">积分订阅者</text><rect x="158" y="76" width="86" height="28" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="166" y="95" font-size="12">短信订阅者</text><rect x="158" y="130" width="86" height="28" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="166" y="149" font-size="12">推荐订阅者</text><line x1="248" y1="36" x2="268" y2="36" stroke="#10b981" stroke-width="2"/><text x="252" y="28" font-size="12">各一份</text><line x1="248" y1="90" x2="268" y2="90" stroke="#10b981" stroke-width="2"/><line x1="248" y1="144" x2="268" y2="144" stroke="#10b981" stroke-width="2"/></svg>
- title: 各自消费进度
  desc: 每个订阅者独立推进自己的消费位置，互不阻塞
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="40" font-size="12">积分订阅者</text><rect x="110" y="28" width="170" height="14" rx="7" fill="#e5e7eb"/><rect x="110" y="28" width="150" height="14" rx="7" fill="#10b981"/><text x="20" y="90" font-size="12">短信订阅者</text><rect x="110" y="78" width="170" height="14" rx="7" fill="#e5e7eb"/><rect x="110" y="78" width="90" height="14" rx="7" fill="#10b981"/><text x="20" y="140" font-size="12">推荐订阅者</text><rect x="110" y="128" width="170" height="14" rx="7" fill="#e5e7eb"/><rect x="110" y="128" width="40" height="14" rx="7" fill="#10b981"/></svg>
- title: 组的化归
  desc: 以 Kafka 为例，同组内类似点对点，组与组之间类似发布订阅
```

## 正文讲解

上一节我们知道消息队列能削峰、解耦、异步。但「一条消息到底该给谁」有两种截然不同的答案，对应两种基础消息模型。

第一种是**点对点（Point-to-Point）模型**。生产者把消息放进队列，多个消费者盯着同一条队列「抢活干」，一条消息被其中某个消费者取走并处理成功后，就从队列中消失，其他消费者永远见不到它。典型场景是任务分发：一千个待处理的视频转码任务，开十个 worker 各领各的，快者多劳。

第二种是**发布订阅（Publish-Subscribe）模型**。生产者不再面对队列，而是面向「主题（Topic）」发布消息；任何关心这个主题的系统都可以订阅它。一条「订单已创建」的消息发到主题上，积分服务、短信服务、推荐服务三个订阅者都会各自拿到一份，并且各自维护自己的消费进度——积分系统宕机一小时，恢复后把欠的消息补上即可，完全不影响短信系统继续前进。

两种模型不是对立的，现代消息队列把两者统一了起来。以 Kafka 为例：同一个消费者组（Consumer Group）内部，分区只会分给组内一个消费者，这相当于点对点的竞争消费；而多个不同的消费者组同时订阅同一主题，每组都能拿到全量消息，这又是发布订阅的广播。

选模型的口诀很简单：**一条消息只需要一个人处理，用点对点；一条消息要通知多个人，用发布订阅**。工程上通常用「主题加消费者组」一个机制同时表达两者。

```quiz
- type: single
  question: 一条「订单已创建」消息需要同时被积分系统和短信系统各自完整消费一次，应当采用？
  options:
    - 点对点模型，两个系统竞争消费，各消费一半消息
    - 发布订阅模型，两个系统各自作为独立订阅者订阅同一主题
    - 只能让两个系统被下单服务串行同步调用
    - 在消息体里写上两个系统的名字，由一个消费者代为处理
  answer: 1
  explain: |-
    选项一错误：点对点中一条消息只会被一个消费者拿到，两个系统竞争会导致每条消息只有一个系统收到。
    选项二正确：发布订阅保证每个订阅者都获得消息副本并独立消费，正是本需求。
    选项三错误：串行同步调用把下游故障传导给下单主流程，恰恰是消息队列要解决的耦合问题。
    选项四错误：代处理形成新的单点和耦合，任何一方异常都会拖垮整体，不属于消息模型本身的解法。
- type: multi
  question: 关于点对点与发布订阅两种消息模型，下列说法正确的有？
  options:
    - 点对点模型中一条消息被消费确认后即从队列移除
    - 发布订阅模型中各订阅者可以拥有各自独立的消费进度
    - 点对点模型中一条消息可以被多个消费者同时独立消费
    - 发布订阅要求生产者把同一条消息逐个重复发送给每个订阅者
  answer: [0, 1]
  explain: |-
    选项一对：竞争消费、消费后出队是点对点的核心特征。
    选项二对：独立进度让慢订阅者不影响其他订阅者，这是发布订阅解耦的关键。
    选项三错：点对点中同一条消息只能被其中一个消费者消费，多消费者是为了分担消息量而不是复制消息。
    选项四错：扇出复制由消息队列服务端完成，生产者只需向主题发送一次。
- type: judge
  question: 在发布订阅模型中，某个订阅者消费很慢甚至宕机，不应影响其他订阅者各自的消费进度。
  answer: true
  explain: |-
    正确。每个订阅者维护独立的消费位置，互不阻塞。以 Kafka 为例，每个消费者组有独立的位移（Offset），一组停滞不影响其他组继续消费。这也是发布订阅能支撑多个异构下游的根本原因。
```
