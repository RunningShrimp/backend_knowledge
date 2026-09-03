---
id: mq-pushpull
title: 推模式与拉模式
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 美团技术团队：消息队列设计精要
    url: https://tech.meituan.com/2016/07/01/mq-design.html
  - name: 牛客网：消息队列高频面试题
    url: https://www.nowcoder.com/discuss/382858431475052544
oneLiner: 推模式实时但可能压垮消费者，拉模式由消费端控速但有空轮询
prerequisites: [mq-model]
links:
  - id: mq-model
    reason: 推与拉是两种消息模型的投递实现方式
  - id: mq-backlog
    reason: 拉模式让消费者控速是治理积压的结构基础
interview:
  q: 推模式和拉模式怎么选？
  points: 推实时但消费者被动可能过载；拉由消费者控速但有空轮询开销；主流做法是长轮询折中（以 Kafka 为例）
---

## 生活类比

**送奶工与自取牛奶**：推模式像送奶工每天准时把牛奶塞进你家奶箱——省心、及时，但如果你出差半个月，奶箱会塞满爆掉（消费者过载）；拉模式像你每天自己去奶站取——什么时候取、取多少全由你决定（消费者控速），但奶站没奶时你白跑一趟（空轮询）。

- 类比成立之处：推送的实时性与被动过载、自取的控速与白跑成本，两组特性一一对应，正是两种模式的核心权衡。
- 类比失效之处：现实中你不会为了「及时取奶」一分钟去一趟奶站，系统却为了低延迟高频拉取，于是产生了现实没有的折中——**长轮询**：你到奶站后如果暂时没奶，就坐在店里等一会儿，奶一到立刻带走。

## 动画分镜

镜头左半场：Broker 像投掷手把消息一个个抛向消费者，消费者手忙脚乱，头顶堆积气泡越来越高。右半场：消费者推着购物车主动到 Broker 货架取货，节奏从容，但画面角落出现「空手而归」的灰色气泡反复闪烁。结尾合流：消费者到货架前坐下等待，货一到立即装车（长轮询）。

```steps
- title: 推模式
  desc: Broker 主动把消息推给消费者，实时性好
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="66" width="80" height="48" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="32" y="95" font-size="12">Broker</text><line x1="100" y1="80" x2="200" y2="60" stroke="#8b5cf6" stroke-width="2"/><polygon points="204,59 194,55 195,65" fill="#8b5cf6"/><line x1="100" y1="90" x2="200" y2="90" stroke="#8b5cf6" stroke-width="2"/><polygon points="204,90 194,86 194,94" fill="#8b5cf6"/><line x1="100" y1="100" x2="200" y2="120" stroke="#8b5cf6" stroke-width="2"/><polygon points="204,121 194,121 199,111" fill="#8b5cf6"/><rect x="208" y="46" width="84" height="88" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="220" y="84" font-size="12">消费者</text><text x="220" y="104" font-size="12">被动接收</text></svg>
- title: 推的风险
  desc: 消费者处理慢时消息越推越多直至过载
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="70" width="76" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="28" y="95" font-size="12">Broker</text><line x1="96" y1="90" x2="170" y2="90" stroke="#8b5cf6" stroke-width="2"/><polygon points="174,90 164,86 164,94" fill="#8b5cf6"/><rect x="178" y="96" width="80" height="46" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="190" y="124" font-size="12">消费者</text><circle cx="272" cy="66" r="20" fill="#fee2e2" stroke="#ef4444"/><text x="262" y="71" font-size="12" fill="#ef4444">过载!</text></svg>
- title: 拉模式
  desc: 消费者主动按自己的节奏拉取消息
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="210" y="66" width="84" height="48" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="226" y="95" font-size="12">Broker</text><line x1="206" y1="90" x2="126" y2="90" stroke="#10b981" stroke-width="2"/><polygon points="122,90 132,86 132,94" fill="#10b981"/><rect x="30" y="66" width="92" height="48" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="44" y="88" font-size="12">消费者</text><text x="44" y="106" font-size="12">主动拉取</text></svg>
- title: 空轮询问题
  desc: 无消息时反复拉取白白消耗资源
- title: 长轮询折中
  desc: 无消息时挂起等待，消息一到立即返回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="86" height="50" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="34" y="82" font-size="12">消费者</text><text x="34" y="100" font-size="12">发起拉取</text><path d="M 110 74 L 180 74" fill="none" stroke="#10b981" stroke-width="2"/><text x="120" y="64" font-size="12">挂起等待</text><path d="M 180 100 L 110 100" fill="none" stroke="#8b5cf6" stroke-width="2"/><text x="112" y="116" font-size="12">到货即返</text><rect x="196" y="60" width="86" height="50" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="208" y="82" font-size="12">Broker</text><text x="208" y="100" font-size="12">暂存请求</text></svg>
- title: 各家选型
  desc: 以 Kafka 为例采用拉模式加长轮询，兼顾控速与低延迟
```

## 正文讲解

消息从 Broker 到消费者，有两种根本不同的走法，选择权在谁手里，决定了整个消费链路的性格。

**推模式（Push）**：Broker 主导。消息一到达就主动推给消费者。好处是实时性好，消息几乎零等待；坏处是节奏由 Broker 掌握——消费者正处理一批慢查询，Broker 又推来一万条，消费者内存爆了、线程堵死了，故障还可能沿着链路反向蔓延。RabbitMQ 是典型推模式（带 prefetch 限流补偿）。

**拉模式（Pull）**：消费者主导。消费者按自己的能力主动向 Broker 拉取一批消息，处理完再拉下一批。过载问题天然缓解：忙不过来就少拉点。代价是**空轮询**——没消息时消费者还得一遍遍问「有货吗」，白耗 CPU 和网络；拉取间隔拉长又牺牲实时性。

主流消息队列给出的答案是**长轮询（Long Polling）**：消费者发起拉取请求，如果暂时没消息，Broker 不立刻回空，而是把请求挂住一小段时间，期间消息一到立即响应。既避免了高频空轮询的浪费，又把投递延迟压到接近推模式。以 Kafka 为例，其消费者就是拉模式加长轮询的组合。

理解这个权衡还有一层实践意义：**拉模式是消费者限速的结构基础**。治理积压时我们能说「让消费者按能力消费」，前提就是拉模式下节奏归消费者管；推模式要达到同样效果，必须依赖 Broker 侧的限流配置（如 prefetch），主动权不在自己手里。

```quiz
- type: single
  question: 推模式与拉模式的核心区别是？
  options:
    - 推模式由 Broker 主动投递实时性好但消费者被动可能过载，拉模式由消费者控速但有空轮询开销
    - 推模式一定比拉模式延迟低，任何场景都应选推
    - 拉模式不支持消费者组与分区分配
    - 推模式不需要网络连接，拉模式才需要
  answer: 0
  explain: |-
    选项一正确：投递主导权的归属带来实时性与控速能力的经典权衡，这是两种模式的定义性差异。
    选项二错误：推模式实时性通常更好，但过载风险使其不适合消费能力波动的场景，不存在「任何场景都应选推」。
    选项三错误：消费者组与分区分配是消费组织机制，与推拉投递方式正交，Kafka 即是拉模式加消费者组。
    选项四错误：两种模式都依赖网络通信，区别在于谁发起数据传输。
- type: scenario
  scenario: |-
    你在设计一套行情告警推送系统：告警消息要求秒级触达，但下游处理能力随市场行情波动剧烈，高峰期处理速度可能掉到平时的十分之一，且不允许告警丢失。
  question: 投递模式的选择与理由，最合理的是？
  options:
    - 纯推模式且不设任何流控，保证最快触达
    - 拉模式配合长轮询，消费者按自身能力控速拉取，空闲时挂起等待降低空轮询，高峰时少拉防止过载（以 Kafka 为例即如此）
    - 不用消息队列，告警直接写数据库由人工查询
    - 把拉取间隔固定设为 1 毫秒，用高频轮询逼近实时
  answer: 1
  explain: |-
    选项一错误：高峰期消费者本就脆弱，无流控推送必然过载，丢失与崩溃风险直接违背需求。
    选项二正确：长轮询拉模式同时满足秒级触达（挂起即回）与动态控速（忙时少拉），是波动负载下的标准解。
    选项三错误：人工查询无实时性也无可靠性，等于放弃自动化。
    选项四错误：1 毫秒轮询在无消息时是纯粹的资源空烧，比长轮询多付出千倍无效请求，没有解决问题。
- type: code
  question: 实现批量拉取模拟函数 pullLoop：队列 queue 是消息 id 数组。消费者每次拉取最多 batchSize 条（从队首连续取走），最多拉取 maxPulls 轮。返回累计拉取到的消息 id 数组，按拉取顺序。
  entry: pullLoop
  starter: |-
    function pullLoop(queue, batchSize, maxPulls) {
      // 返回累计拉取的消息 id 数组
    }
  tests:
    - input: [["a", "b", "c", "d", "e"], 2, 2]
      expect: ["a", "b", "c", "d"]
      name: 两轮各拉两条
    - input: [["a", "b"], 3, 2]
      expect: ["a", "b"]
      name: 一轮拉完即停
    - input: [["a", "b", "c", "d"], 1, 10]
      expect: ["a", "b", "c", "d"]
      name: 拉取次数充足拉光队列
    - input: [[], 2, 3]
      expect: []
      name: 空队列空手而归
  solution: |-
    function pullLoop(queue, batchSize, maxPulls) {
      const pulled = [];
      let rounds = 0;
      let index = 0;
      while (rounds < maxPulls && index < queue.length) {
        let taken = 0;
        while (taken < batchSize && index < queue.length) {
          pulled.push(queue[index]);
          index += 1;
          taken += 1;
        }
        rounds += 1;
      }
      return pulled;
    }
  hint: 外层循环控制轮数，内层循环在一轮内最多取 batchSize 条
```
