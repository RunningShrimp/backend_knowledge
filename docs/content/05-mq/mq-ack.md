---
id: mq-ack
title: 消息确认与重试
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 掘金：Kafka 面试题
    url: https://juejin.cn/post/7566195186750980136
  - name: JavaGuide：Kafka 常见问题总结
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: JavaBetter：23 道 RocketMQ 八股文
    url: https://javabetter.cn/sidebar/sanfene/rocketmq.html
  - name: 牛客网：RocketMQ 之高频面试题大全
    url: https://www.nowcoder.com/discuss/513579530276167680
oneLiner: 消费成功手动确认推进位点，失败重试配退避，耗尽后进死信队列兜底
prerequisites: [mq-partition]
links:
  - id: mq-duplicate
    reason: 重试机制必然带来重复消费的可能
  - id: dist-retry
    reason: 重试次数限制与指数退避是通用的容错设计
interview:
  q: 消息确认与重试机制是怎么工作的？
  points: 消费成功后手动确认推进位点，失败不确认触发重试并配合退避策略，重试耗尽进入死信队列人工兜底
---

## 生活类比

**快递签收**：快递员送到，你签字确认（Ack，Acknowledgement），这一单才算完结。你不在家或主动拒收，快递员不会把这单「标记完成」，而是按策略再投几次（重试）；始终送不到，包裹被退回快递网点等待人工处理（死信队列）。

- 类比成立之处：签收对应确认机制、再次投递对应重试、退回网点对应死信队列，三段一一映射，且都遵循「没确认就没完成」的原则。
- 类比失效之处：快递退回后你去网点取即可，而死信队列里的消息往往需要代码修复或人工补偿才能重新入流；另外快递员的重投间隔全凭经验，系统的重试间隔则由退避策略精确控制。

## 动画分镜

镜头跟随一条消息进入消费者：处理成功，绿色对勾亮起，分区上的消费位点（Offset）前进一格；下一条消息处理抛出红色异常，消息被投入重试队列并按 1 秒、2 秒、4 秒的退避节奏回流；第三次仍失败，消息滑入灰色死信队列，警报灯亮起。

```steps
- title: 拉取消息
  desc: 消费者从分区拉取消息，位点之前视为已消费
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="60" width="150" height="56" rx="6" fill="#ddd6fe"/><rect x="26" y="74" width="20" height="20" rx="3" fill="#a78bfa"/><rect x="52" y="74" width="20" height="20" rx="3" fill="#a78bfa"/><rect x="78" y="74" width="20" height="20" rx="3" fill="#c4b5fd"/><rect x="104" y="74" width="20" height="20" rx="3" fill="#c4b5fd"/><rect x="130" y="74" width="20" height="20" rx="3" fill="#c4b5fd"/><text x="46" y="136" font-size="12">分区日志（位点在第三格）</text><line x1="170" y1="88" x2="214" y2="88" stroke="#8b5cf6" stroke-width="2"/><polygon points="218,88 208,84 208,92" fill="#8b5cf6"/><rect x="222" y="68" width="80" height="40" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="234" y="93" font-size="12">消费者</text></svg>
- title: 成功即确认
  desc: 处理成功后手动确认，消费位点前进
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="60" width="150" height="56" rx="6" fill="#ddd6fe"/><rect x="26" y="74" width="20" height="20" rx="3" fill="#e5e7eb"/><rect x="52" y="74" width="20" height="20" rx="3" fill="#e5e7eb"/><rect x="78" y="74" width="20" height="20" rx="3" fill="#a78bfa"/><rect x="104" y="74" width="20" height="20" rx="3" fill="#c4b5fd"/><rect x="130" y="74" width="20" height="20" rx="3" fill="#c4b5fd"/><text x="30" y="136" font-size="12" fill="#10b981">已确认（位点前进）</text><line x1="170" y1="88" x2="214" y2="88" stroke="#10b981" stroke-width="2"/><polygon points="218,88 208,84 208,92" fill="#10b981"/><rect x="222" y="68" width="80" height="40" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="236" y="86" font-size="12">消费者</text><text x="240" y="102" font-size="12" fill="#10b981">确认 ok</text></svg>
- title: 失败不确认
  desc: 处理抛异常时不确认，消息保留等待重试
- title: 退避重试
  desc: 按指数退避间隔重投，避免瞬间压垮下游
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="70" width="76" height="36" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="28" y="93" font-size="12">消费者</text><path d="M 96 82 L 160 52 L 230 82" fill="none" stroke="#f59e0b" stroke-width="2"/><polygon points="234,84 226,74 220,84" fill="#f59e0b"/><rect x="110" y="28" width="90" height="24" rx="5" fill="#fef9c3" stroke="#ca8a04"/><text x="118" y="45" font-size="12">重试队列</text><text x="104" y="120" font-size="12">间隔 1s → 2s → 4s</text><path d="M 96 100 L 160 130 L 230 100" fill="none" stroke="#f59e0b" stroke-width="2"/></svg>
- title: 死信兜底
  desc: 重试次数耗尽的消息进入死信队列不再自动重投
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="72" width="76" height="36" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="28" y="95" font-size="12">消费者</text><line x1="96" y1="90" x2="152" y2="90" stroke="#94a3b8" stroke-width="2"/><polygon points="156,90 146,86 146,94" fill="#94a3b8"/><rect x="160" y="70" width="86" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="172" y="95" font-size="12">死信队列</text><circle cx="286" cy="90" r="12" fill="#fee2e2" stroke="#ef4444"/><text x="280" y="95" font-size="13" fill="#ef4444">!</text><line x1="248" y1="90" x2="270" y2="90" stroke="#ef4444" stroke-width="2"/><text x="160" y="136" font-size="12" fill="#6b7280">人工介入或补偿</text></svg>
- title: 人工处理
  desc: 排查修复后重放死信或人工补偿数据
```

## 正文讲解

一个经典事故：消费者从队列取出订单消息，刚处理到一半进程崩了。重启后这条消息去哪了？如果队列「取出即完成」，这笔订单就永远丢了。确认机制正是为了回答这个问题。

核心原则是**谁确认谁完成**。消费者取到消息后先处理，处理成功才向 Broker 发送确认（Ack）；没有确认的消息，Broker 认为没消费完，会重新投递。以 Kafka 为例，消费者通过提交位移（Offset Commit）来确认；RabbitMQ 则有显式的手动 Ack 模式。反例是自动确认：消息一到手就确认，处理中崩溃消息就丢了——图省事的配置往往埋着丢消息的雷。

失败的消息怎么办？直接反复重投会把下游打得更死，所以重试要有两个约束。一是**次数上限**，超过就认定这条消息「救不回来了」；二是**退避（Backoff）**，重试间隔按 1 秒、2 秒、4 秒的指数节奏拉开，给下游喘息时间。

重试耗尽的消息进入**死信队列（Dead Letter Queue，DLQ）**。它不是垃圾场而是急诊室：进入死信意味着这类消息有系统性问题（比如消息格式变更、下游接口契约改了），需要人工排查修复后重放，或直接对账补偿数据。

这套「确认加重试加死信」的机制闭环了可靠消费的最后一环，但请注意代价：重试必然造成同一条消息被处理多次的可能，这就引出幂等去重的设计要求。

```quiz
- type: single
  question: 消费者取出消息后在处理过程中崩溃，重启后希望这条消息仍能被再次处理，应当？
  options:
    - 使用自动确认，取到消息就立即确认，避免消息堆积
    - 使用手动确认，处理成功后才确认，未确认的消息由 Broker 重新投递
    - 把消息内容写进日志文件，方便人工补录
    - 把消费超时时间调大，让消息处理完自动消失
  answer: 1
  explain: |-
    选项一错误：自动确认意味着消息一到手就算完成，处理中崩溃该消息已被标记消费，直接丢失。
    选项二正确：手动确认把「完成」的判定权交给业务处理结果，未确认消息会被重新投递，是可靠消费的基础。
    选项三错误：日志补录是被动的兜底手段，无法保证不丢也不能自动化，不能替代确认机制。
    选项四错误：超时调大既不能解决崩溃丢失，还会拖慢失败消息的重投速度。
- type: scenario
  scenario: |-
    某下游库存接口夜间抖动，响应全部超时。消费者每处理一条消息失败后立即原样重发，同一秒内打出上万请求，最终把本已恢复中的库存服务彻底压垮，死信队列也堆积了大量消息。
  question: 以下改造组合中，最能避免重试风暴的是？
  options:
    - 取消重试，失败消息直接确认丢弃，靠下游数据自愈
    - 重试不设上限，直到成功为止，保证消息绝不进死信
    - 限制重试次数并采用指数退避，配合死信告警与下游熔断
    - 把消费者线程数调大 10 倍，用更高并发尽快消化重试
  answer: 2
  explain: |-
    选项一错误：静默丢弃会造成数据缺失，库存少记的后果比短暂延迟严重得多。
    选项二错误：无限重试正是压垮下游的元凶，且永不进死信意味着问题被掩盖。
    选项三正确：次数上限截断风暴源，指数退避给下游恢复窗口，死信告警保留问题可见性，熔断防止把已脆弱的下游继续打挂。
    选项四错误：加大并发会让重试流量成倍放大，风暴更猛烈，方向完全相反。
- type: code
  question: 模拟带重试与死信的消费过程 consume：输入消息数组（每项含 id 与 failTimes，表示该消息会连续失败多少次）和最大重试次数 maxRetries。按队列先进先出逐条处理：failTimes 大于 0 视为本次失败，failTimes 减 1、累计失败次数加 1，若累计失败次数超过 maxRetries 则进入死信，否则重新排到队尾；failTimes 为 0 视为消费成功并记录。返回对象包含按完成顺序的 success 数组与 dead 数组。
  entry: consume
  starter: |-
    function consume(messages, maxRetries) {
      // messages 形如 [{id, failTimes}]
      // 返回 {success: [id...], dead: [id...]}
    }
  tests:
    - input: [[{id: "a", failTimes: 1}, {id: "b", failTimes: 0}], 2]
      expect: {"success": ["b", "a"], "dead": []}
      name: 重试一次后成功
    - input: [[{id: "x", failTimes: 5}], 2]
      expect: {"success": [], "dead": ["x"]}
      name: 连续失败进死信
    - input: [[{id: "m", failTimes: 1}], 0]
      expect: {"success": [], "dead": ["m"]}
      name: 零重试额度首次失败即死信
    - input: [[{id: "a", failTimes: 1}, {id: "b", failTimes: 2}], 3]
      expect: {"success": ["a", "b"], "dead": []}
      name: 多条消息交替重试最终全部成功
  solution: |-
    function consume(messages, maxRetries) {
      const queue = messages.map(function (m) {
        return { id: m.id, failTimes: m.failTimes, attempts: 0 };
      });
      const success = [];
      const dead = [];
      while (queue.length > 0) {
        const msg = queue.shift();
        if (msg.failTimes > 0) {
          msg.failTimes -= 1;
          msg.attempts += 1;
          if (msg.attempts > maxRetries) {
            dead.push(msg.id);
          } else {
            queue.push(msg);
          }
        } else {
          success.push(msg.id);
        }
      }
      return { success: success, dead: dead };
    }
  hint: 每个消息对象要自带 attempts 计数，失败入队尾、超过额度入死信
```
