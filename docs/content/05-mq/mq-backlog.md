---
id: mq-backlog
title: 消息积压处理
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 牛客网：腾讯面试——大厂必问消息队列场景面试题
    url: https://www.nowcoder.com/discuss/765502779900162048
  - name: JavaGuide：2026 消息队列面试题总结
    url: https://javaguide.cn/high-performance/message-queue/message-queue-interview-questions.html
  - name: 李锋镝的博客：深度解析 Kafka Rebalance
    url: https://www.lifengdi.com/zhong-jian-jian/4548
oneLiner: 积压先定位消费瓶颈，再扩分区扩消费者或批量降级快速追平
prerequisites: [mq-partition]
links:
  - id: mq-partition
    reason: 扩容消费者的上限由分区数决定
  - id: arch-ratelimit
    reason: 消费限速与限流同源，防止追平过程压垮下游
interview:
  q: 消息大量积压怎么处理？
  points: 先定位消费瓶颈；分区允许范围内扩消费者，不足则扩分区；批量拉取与逻辑降级提速；严重时用临时主题搬运；事后配置积压告警与容量预案
---

## 生活类比

**高速收费站大堵车**：车流（消息）在收费站前排起长龙（队列积压）。疏解手段有三类：多开收费通道（扩容消费者）、提高单车放行速度（优化消费逻辑）、引导部分车辆提前下高速绕行（降级分流）。而通道总数是修路时定死的（分区数上限），想加通道得先拓宽路面（扩分区）。

- 类比成立之处：堵车的根因无非「入口流量太大」或「放行速度太慢」，积压治理同样先区分这两者；通道数受基建限制，对应消费者数受分区数限制。
- 类比失效之处：被堵的司机可以掉头不来了，消息却必须被处理、不会自己消失；另外现实里车流高峰过去路自然通，而消息积压若不主动干预，产大于消只会越积越多。

## 动画分镜

开场是监控大盘：消费延迟（Lag）曲线陡峭爬升。镜头钻进消费者内部，火焰图显示单条消息里一次远程调用占了九成耗时。随后两条修复路线并行展开：右侧加开消费者受分区上限受阻，于是先扩分区；左侧消费逻辑批量拉取、非核心校验降级。最后 Lag 曲线掉头向下归零。

```steps
- title: 发现积压
  desc: 监控消费延迟持续增长，确认积压规模
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="150" x2="300" y2="150" stroke="#94a3b8" stroke-width="2"/><line x1="30" y1="150" x2="30" y2="20" stroke="#94a3b8" stroke-width="2"/><polyline points="30,145 80,140 130,120 180,80 230,45 280,25" fill="none" stroke="#ef4444" stroke-width="2"/><text x="150" y="40" font-size="12" fill="#ef4444">消费延迟飙升</text><text x="36" y="168" font-size="12">时间</text><text x="6" y="30" font-size="12">Lag</text></svg>
- title: 定位瓶颈
  desc: 区分消费逻辑慢、并发不足还是下游依赖拖累
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="30" width="200" height="22" rx="4" fill="#ddd6fe"/><text x="24" y="46" font-size="12">单条耗时 500ms 拆解</text><rect x="16" y="60" width="30" height="22" rx="4" fill="#a78bfa"/><rect x="48" y="60" width="150" height="22" rx="4" fill="#ef4444"/><rect x="200" y="60" width="16" height="22" rx="4" fill="#a78bfa"/><text x="70" y="76" font-size="12" fill="#ffffff">远程调用 340ms</text><text x="56" y="100" font-size="12">计算 30ms</text><text x="176" y="100" font-size="12">落库</text><rect x="16" y="120" width="288" height="26" rx="5" fill="#f5f3ff" stroke="#8b5cf6"/><text x="26" y="138" font-size="12">结论：瓶颈在下游调用，批量化并发化</text></svg>
- title: 扩容消费者
  desc: 分区范围内增加实例，立即提升并行度
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="20" width="58" height="24" rx="5" fill="#ddd6fe"/><text x="28" y="37" font-size="12">分区0</text><rect x="16" y="76" width="58" height="24" rx="5" fill="#ddd6fe"/><text x="28" y="93" font-size="12">分区1</text><rect x="16" y="132" width="58" height="24" rx="5" fill="#ddd6fe"/><text x="28" y="149" font-size="12">分区2</text><rect x="150" y="20" width="70" height="24" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="158" y="37" font-size="12">消费者A</text><rect x="150" y="76" width="70" height="24" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="158" y="93" font-size="12">消费者B</text><rect x="150" y="132" width="70" height="24" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="158" y="149" font-size="12">消费者C</text><rect x="244" y="76" width="70" height="24" rx="5" fill="#d1fae5" stroke="#10b981"/><text x="252" y="93" font-size="12">消费者D</text><line x1="76" y1="32" x2="146" y2="32" stroke="#10b981" stroke-width="2"/><line x1="76" y1="88" x2="146" y2="88" stroke="#10b981" stroke-width="2"/><line x1="76" y1="144" x2="146" y2="144" stroke="#10b981" stroke-width="2"/><text x="238" y="120" font-size="12" fill="#ef4444">无分区可分</text></svg>
- title: 扩分区再扩
  desc: 分区不够时扩分区，注意顺序影响与再平衡
- title: 提速降级
  desc: 批量拉取落库、非核心校验降级跳过
- title: 临时队列搬运
  desc: 积压巨大时转发到高分区数临时主题并行消化
```

## 正文讲解

凌晨两点告警响起：订单消息积压 2000 万条，且每分钟还在涨。怎么办？很多团队的第一反应是「重启一下」「多加几台机器」，结果往往无效甚至更糟。积压治理有一个固定动作序列。

**第一步，定位瓶颈。**积压的数学本质是生产速率持续大于消费速率。要么产量确实暴涨（大促、上游重试风暴），要么消费变慢了。钻进消费者看两样东西：单条消息处理耗时花在哪（常见元凶是逐条远程调用、逐条落库）、消费并行度有没有跑满（消费者数是否已达分区数）。不定位就动手，八成是无效扩容。

**第二步，扩容。**如果消费者数还没到分区数，直接加实例立竿见影；如果已一一对应，就要**先扩分区再扩消费者**。注意扩分区会改变消息路由，对顺序敏感的业务要先评估（见消息顺序性一节）。

**第三步，提速。**改消费逻辑：把逐条处理改成批量拉取、批量落库，把同步远程调用改为并发或异步，非核心校验临时降级跳过。这一步常常比扩机器更有效——瓶颈在代码里时，加多少机器都没用。

**第四步，极端情况搬运。**积压达到亿级、按现有速度要好几天时，新建一个分区数很大的临时主题，用一个只做转发的消费者把积压消息快速搬过去，再由几十个消费者并行消费新主题，把小时级的活压缩到几分钟。

最后是**防复发**：配置积压告警、给消费能力留出峰值冗余、把「扩容预案」写成文档。积压不可怕，可怕的是每次都靠凌晨的灵光一现。

```quiz
- type: single
  question: 消费者数量已经等于主题分区数，消息仍在持续积压，最有效的扩容方式是？
  options:
    - 继续增加消费者实例数量
    - 先增加主题分区数，再同步扩容消费者，并配合优化单条消费耗时
    - 通知生产者降低发送速度即可根治
    - 清空队列里的消息，让系统轻装重新开始
  answer: 1
  explain: |-
    选项一错误：消费者上限受分区数约束，分区不变时新增实例只能闲置。
    选项二正确：扩分区才能解锁更多消费者并行，同时优化单条耗时提升单位吞吐，双管齐下。
    选项三错误：降速只是不涨了，存量积压依旧，且限流通常治标不治本，消费能力不恢复问题就还在。
    选项四错误：清空即丢数据，订单消息丢失的代价远大于积压延迟。
- type: sort
  question: 将处理消息积压的步骤按正确顺序排列？
  options:
    - 定位瓶颈，分析消费逻辑耗时与并行度是否跑满
    - 监控发现消费延迟持续增长，确认积压规模
    - 恢复后复盘，配置积压告警与容量预案
    - 扩容，在分区允许范围内增加消费者实例
    - 提速，批量拉取、逻辑异步化与非核心降级
  answer: [1, 0, 3, 4, 2]
  explain: |-
    正确顺序是先「监控发现积压」，再「定位瓶颈」确认是并发不足还是逻辑慢，然后「扩容消费者」快速增加并行，接着「提速优化」改善单位吞吐，最后「复盘并配置告警」防止复发。先动手后定位是积压处理最常见的错误路径。
- type: scenario
  scenario: |-
    凌晨告警：订单主题积压 2000 万条且持续增长。值班同学准备立刻执行以下操作之一。
  question: 作为现场指挥，你首先应该做的是？
  options:
    - 直接重启全部消费者进程，可能碰到奇迹恢复
    - 先定位消费慢的原因：看单条消费耗时分布、消费者与分区配比、下游依赖健康度，再决定扩容还是优化
    - 立刻清空消息队列，保住线上服务要紧
    - 把消费者拉取超时时间调大，让消息多等一会
  answer: 1
  explain: |-
    选项一错误：重启不改变任何速率变量，还可能触发再平衡让消费暂停，积压更严重。
    选项二正确：先定位是并发不足、逻辑慢还是下游故障，才能选对后续手段，避免无效扩容。
    选项三错误：清空即丢订单数据，业务损失不可接受。
    选项四错误：调大超时只会降低拉取频率，消费能力进一步下降，方向相反。
- type: code
  question: 实现积压追平时长估算函数 drainHours：输入当前积压量 backlog、每小时新增消息量 producePerHour、单个消费者每小时消费量 consumePerConsumerPerHour、消费者数量 consumerCount。净消费速度为消费总量减去新增量；若净速度小于等于 0 表示永远追不平，返回 -1；否则返回追平所需小时数（向上取整）。
  entry: drainHours
  starter: |-
    function drainHours(backlog, producePerHour, consumePerConsumerPerHour, consumerCount) {
      // 返回追平小时数，追不平返回 -1
    }
  tests:
    - input: [12000, 2000, 1500, 3]
      expect: 5
      name: 三消费者五小时追平
    - input: [5000, 1000, 600, 2]
      expect: 25
      name: 小幅净速度要更久
    - input: [9000, 3000, 2000, 1]
      expect: -1
      name: 消费不抵生产永远追不平
    - input: [1000, 0, 500, 3]
      expect: 1
      name: 生产停止后一小时内清完
  solution: |-
    function drainHours(backlog, producePerHour, consumePerConsumerPerHour, consumerCount) {
      const net = consumePerConsumerPerHour * consumerCount - producePerHour;
      if (net <= 0) {
        return -1;
      }
      return Math.ceil(backlog / net);
    }
  hint: 净速度等于总消费速率减去生产速率，结果用 Math.ceil 向上取整
```
