---
id: mq-reliable-delivery
title: 消息不丢失全链路
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 掘金：Kafka 面试题
    url: https://juejin.cn/post/7566195186750980136
  - name: JavaGuide：Kafka 常见问题总结
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: 牛客网：腾讯面试——大厂必问消息队列场景面试题
    url: https://www.nowcoder.com/discuss/765502779900162048
oneLiner: 生产端确认、Broker 持久化副本、消费端手动确认，三段都可靠才不丢
prerequisites: [mq-ack, mq-duplicate]
links:
  - id: mq-ack
    reason: 消费端确认是防丢链路的最后一环
  - id: mq-duplicate
    reason: 可靠优先的代价是接受重复并幂等消化
  - id: db-replication
    reason: Broker 主从副本与数据库主从复制同理
interview:
  q: 如何保证消息全链路不丢失？
  points: 生产端用确认机制与失败重试；Broker 侧持久化并配多副本；消费端处理成功后再手动确认；辅以全链路对账兜底
---

## 生活类比

**寄送贵重物品的三段凭证链**：你把包裹交给快递员要拿到底单（生产端确认），包裹入转运仓要扫码登记入库（Broker 持久化），收件人签收后回传电子回执（消费端确认）。三段中任何一段只凭「口头说送到了」而不留凭证，包裹都可能无声无息地消失。

- 类比成立之处：每一段交接都必须拿到确认凭证才算完成，这与消息系统的三段确认完全对应；出现纠纷时按底单逐段核查，正对应排查丢消息时的链路定位与对账。
- 类比失效之处：快递凭证的效力是统一的「签收即完成」，而消息系统的确认分多个强度级别（以 Kafka 为例，acks 可配 0、1、all），凭证的力度由配置决定，选错级别等于拿白条当收据。

## 动画分镜

镜头把消息的旅程切成三段接力：第一段生产者握着消息等待 Broker 的绿色回执，回执不到就重发；第二段 Broker 内部消息先落盘日志再同步给两个副本，三个图标全部点亮；第三段消费者处理完成才回传确认。结尾画面出现对账报表，逐段核对三段计数。

```steps
- title: 生产端确认
  desc: 发送后等待 Broker 确认，失败或超时则重试
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="66" width="80" height="44" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="28" y="92" font-size="12">生产者</text><line x1="100" y1="80" x2="172" y2="80" stroke="#8b5cf6" stroke-width="2"/><polygon points="176,80 166,76 166,84" fill="#8b5cf6"/><line x1="176" y1="100" x2="104" y2="100" stroke="#10b981" stroke-width="2"/><polygon points="100,100 110,96 110,104" fill="#10b981"/><text x="112" y="120" font-size="12" fill="#10b981">确认回执</text><rect x="180" y="66" width="80" height="44" rx="6" fill="#ddd6fe"/><text x="196" y="92" font-size="12">Broker</text></svg>
- title: 持久化落盘
  desc: 消息写入磁盘日志，不能只留在内存
- title: 多副本冗余
  desc: 以 Kafka 为例，acks 等全部同步副本确认才算写入成功
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="84" height="48" rx="6" fill="#ddd6fe" stroke="#8b5cf6"/><text x="34" y="86" font-size="12">主副本</text><text x="34" y="104" font-size="12">接受写入</text><line x1="108" y1="78" x2="152" y2="52" stroke="#8b5cf6" stroke-width="2"/><polygon points="156,50 146,50 151,60" fill="#8b5cf6"/><line x1="108" y1="102" x2="152" y2="128" stroke="#8b5cf6" stroke-width="2"/><polygon points="156,130 146,130 151,120" fill="#8b5cf6"/><rect x="160" y="36" width="80" height="32" rx="5" fill="#e0f2fe" stroke="#0ea5e9"/><text x="172" y="57" font-size="12">副本1</text><rect x="160" y="112" width="80" height="32" rx="5" fill="#e0f2fe" stroke="#0ea5e9"/><text x="172" y="133" font-size="12">副本2</text><circle cx="280" cy="52" r="11" fill="#d1fae5" stroke="#10b981"/><text x="274" y="57" font-size="12" fill="#10b981">ok</text><circle cx="280" cy="128" r="11" fill="#d1fae5" stroke="#10b981"/><text x="274" y="133" font-size="12" fill="#10b981">ok</text></svg>
- title: 消费端确认
  desc: 处理成功后再手动确认，未确认消息会重投
- title: 自动提交的坑
  desc: 先提交位移后处理，崩溃瞬间消息无声丢失
- title: 对账兜底
  desc: 定时比对发送量、存储量、消费量，发现缺口即补偿
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="130" height="30" rx="5" fill="#f5f3ff" stroke="#8b5cf6"/><text x="30" y="50" font-size="12">发送总量 10000</text><rect x="20" y="74" width="130" height="30" rx="5" fill="#f5f3ff" stroke="#8b5cf6"/><text x="30" y="94" font-size="12">存储总量 10000</text><rect x="20" y="118" width="130" height="30" rx="5" fill="#f5f3ff" stroke="#8b5cf6"/><text x="30" y="138" font-size="12">消费总量 9998</text><rect x="176" y="74" width="120" height="30" rx="5" fill="#fee2e2" stroke="#ef4444"/><text x="186" y="94" font-size="12" fill="#ef4444">缺口 2 补偿</text></svg>
```

## 正文讲解

老板提要求：订单消息一条都不能丢。把这句话翻译成工程语言，就是要把消息旅程的三段都钉牢，任何一段松了都会漏。

**第一段，生产端到 Broker。**最危险的写法是发完就忘（以 Kafka 为例，acks=0 时 Broker 收没收到都不管）。正确姿势是等确认：acks=1 表示主副本写入即确认，acks=all（配合最小同步副本数）表示所有同步副本都落盘才确认。确认超时或失败就重试。注意这里有个不对称性——重试可能造成重复（确认实际成功但回执丢了），这正是幂等去重要兜的底：**宁可重复，不可丢失**。

**第二段，Broker 自身。**消息必须持久化到磁盘，只存内存的队列在断电时就是黑洞。单机持久化还不够，磁盘坏了消息照样没，所以要配多副本：主副本接受写入，同步副本实时复制，主副本宕机后从同步副本中选出新主。以 Kafka 为例，acks=all 配合 min.insync.replicas 大于 1，才能在单机故障下不丢消息。

**第三段，Broker 到消费者。**先处理后确认，绝不用「取到即确认」的自动模式；以 Kafka 为例还要警惕位移自动提交的时机——提交早了，处理中崩溃就丢消息。

三段都做到，丢的概率已极低，但工程上仍要**对账兜底**：定时比对生产总量、存储总量、消费总量，发现缺口就触发补偿重发。对账是把「理论上不丢」变成「可验证不丢」的最后一道保险。

```quiz
- type: single
  question: 以 Kafka 为例，生产者发送消息后立刻收到「发送成功」，消息是否一定不会丢失？
  options:
    - 一定不会丢，收到成功响应就代表消息已持久化到所有磁盘
    - 不一定，acks=1 时仅主副本写入成功即返回，若主副本随即宕机且消息未同步到其他副本，消息可能丢失
    - 一定丢失，Kafka 为了吞吐从不保证可靠
    - 与配置无关，Kafka 从任何配置下都不丢消息
  answer: 1
  explain: |-
    选项一错误：成功响应的含义随 acks 配置变化，acks=1 不代表所有副本都已持久化。
    选项二正确：acks=1 只等主副本落盘，主副本宕机且未完成同步时该消息丢失；要更强保证需 acks=all 配合最小同步副本数。
    选项三错误：Kafka 在合理配置下可做到很强的不丢保证，丢与不丢取决于配置取舍。
    选项四错误：acks=0 等配置下明显可能丢消息，可靠性从来与配置强相关。
- type: scenario
  scenario: |-
    上线后运营反馈偶尔有订单消息「消失」。消息链路为 生产者 → Kafka 集群 → 消费者。你需要系统性排查到底哪一段丢了。
  question: 以下排查顺序中最合理的是？
  options:
    - 先怀疑消费者代码有 bug，直接重写消费逻辑
    - 先查生产端确认配置（acks、重试），再查 Broker 副本与持久化配置，再查消费端位移提交时机，最后用对账定位缺口在哪一段
    - 先把消息队列换成另一款产品再说
    - 只看消费者日志，没报错就说明消费端没问题
  answer: 1
  explain: |-
    选项一错误：没有定位就重写代码，属于盲目动作，也可能真正丢在别段。
    选项二正确：按消息旅程从生产、存储到消费逐段核查配置，再以对账数据验证缺口位置，符合先定位后修复的工程方法。
    选项三错误：换产品不改变丢消息的配置或代码根因，新链路大概率原样复现。
    选项四错误：消费端丢失往往表现为「无消息可消费」，没有报错恰恰可能是生产端或 Broker 段丢失。
- type: code
  question: 实现全链路对账函数 auditMessages：输入三个数组——sent（生产者已发送的 id）、stored（Broker 已存储的 id）、consumed（已成功消费的 id）。返回对象 lostInSend（已发送但未入 Broker 的 id，按 sent 顺序）与 lostInConsume（已入 Broker 但未被消费的 id，按 stored 顺序），用于定位丢失发生在哪一段。
  entry: auditMessages
  starter: |-
    function auditMessages(sent, stored, consumed) {
      // 返回 {lostInSend: [...], lostInConsume: [...]}
    }
  tests:
    - input: [["m1", "m2", "m3"], ["m1", "m3"], ["m1"]]
      expect: {"lostInSend": ["m2"], "lostInConsume": ["m3"]}
      name: 两段各有一条丢失
    - input: [["a", "b"], ["a", "b"], ["a", "b"]]
      expect: {"lostInSend": [], "lostInConsume": []}
      name: 全链路无丢失
    - input: [["x"], [], []]
      expect: {"lostInSend": ["x"], "lostInConsume": []}
      name: 生产段即丢
    - input: [["k1", "k2", "k3"], ["k1", "k2", "k3"], ["k2"]]
      expect: {"lostInSend": [], "lostInConsume": ["k1", "k3"]}
      name: 消费段丢失两条
  solution: |-
    function auditMessages(sent, stored, consumed) {
      const storedSet = {};
      const consumedSet = {};
      for (let i = 0; i < stored.length; i++) {
        storedSet[stored[i]] = true;
      }
      for (let i = 0; i < consumed.length; i++) {
        consumedSet[consumed[i]] = true;
      }
      const lostInSend = [];
      const lostInConsume = [];
      for (let i = 0; i < sent.length; i++) {
        if (!storedSet[sent[i]]) {
          lostInSend.push(sent[i]);
        }
      }
      for (let i = 0; i < stored.length; i++) {
        if (!consumedSet[stored[i]]) {
          lostInConsume.push(stored[i]);
        }
      }
      return { lostInSend: lostInSend, lostInConsume: lostInConsume };
    }
  hint: 先把 stored 与 consumed 转成集合，再分别对 sent、stored 做差集
```
