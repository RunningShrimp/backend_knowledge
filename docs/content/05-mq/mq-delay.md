---
id: mq-delay
title: 延迟消息与定时任务
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 博客园（面渣逆袭作者）：美团面试——对比分析 RocketMQ/Kafka/RabbitMQ
    url: https://www.cnblogs.com/crazymakercircle/p/18867144
  - name: RocketMQ 官网：中文文档
    url: https://rocketmq.apache.org/zh/docs/
  - name: 牛客网：RocketMQ 之高频面试题大全
    url: https://www.nowcoder.com/discuss/513579530276167680
oneLiner: 延迟消息让消息到点才被消费，订单超时关单是它的招牌场景
prerequisites: [mq-partition]
links:
  - id: mq-selection
    reason: 延迟消息支持度是消息队列选型的关键差异项
  - id: mq-partition
    reason: 延迟消息同样依赖分区与消费机制完成到期投递
interview:
  q: 延迟消息怎么实现，适用什么场景？
  points: 典型场景是订单超时关单等到期触发类任务；RocketMQ 原生支持延迟消息（能力以版本为准）；Kafka 需借助时间轮或定时任务补偿；消费时须检查最新状态并幂等
---

## 生活类比

**烤箱的定时功能**：把面包放进去，拧到 10 分钟，人就可以去干别的；到点「叮」的一声（消息到期投递），你再回来取面包（处理）。你全程不需要站在烤箱前盯着（不需要阻塞等待）。

- 类比成立之处：「设定时间、到点提醒、期间解放人力」正是延迟消息的核心价值——把「等待」从业务流程中剥离出去。
- 类比失效之处：烤箱到点不取面包会烤糊，而延迟消息到期后只是进入正常消费队列，若消费积压，「到期」不等于「立即被处理」；且烤箱只服务你自己，延迟消息由 Broker 统一管理，即使你的服务重启，到期的消息也不会丢。

## 动画分镜

镜头左侧是下单页，订单创建后一个计时器启动；中间画面把「轮询扫表」的方案用一堆扫帚扫过整张订单表的画面表现，灰尘滚滚表示数据库压力。右侧演示延迟消息方案：订单消息带 30 分钟标签滑入延迟区，时间轴快进，指针扫过 30 分钟刻度，消息被推出延迟区进入消费队列，消费者查询订单状态后执行关单。

```steps
- title: 关单需求
  desc: 下单 30 分钟未支付需自动取消释放库存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="34" y="85" font-size="12">新订单</text><line x1="104" y1="80" x2="150" y2="80" stroke="#8b5cf6" stroke-width="2"/><polygon points="154,80 144,76 144,84" fill="#8b5cf6"/><circle cx="200" cy="80" r="34" fill="none" stroke="#8b5cf6" stroke-width="3"/><line x1="200" y1="80" x2="200" y2="56" stroke="#ef4444" stroke-width="3"/><line x1="200" y1="80" x2="216" y2="88" stroke="#8b5cf6" stroke-width="2"/><text x="176" y="140" font-size="12">30 分钟倒计时</text></svg>
- title: 轮询的代价
  desc: 定时扫表实现简单但查询有延迟且持续压库
- title: 延迟消息入队
  desc: 下单成功发送 30 分钟延迟消息后立即返回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="70" width="66" height="34" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="22" y="92" font-size="12">下单服务</text><line x1="82" y1="87" x2="118" y2="87" stroke="#8b5cf6" stroke-width="2"/><polygon points="122,87 112,83 112,91" fill="#8b5cf6"/><rect x="126" y="52" width="100" height="70" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="140" y="76" font-size="12">延迟队列</text><rect x="138" y="88" width="34" height="20" rx="3" fill="#fde68a"/><text x="142" y="103" font-size="12">10m</text><rect x="178" y="88" width="34" height="20" rx="3" fill="#fde68a"/><text x="182" y="103" font-size="12">30m</text></svg>
- title: 到期投递
  desc: 时间到达后消息被推入正常消费队列
- title: 检查再执行
  desc: 消费时先查订单最新状态，已支付则直接忽略
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="66" width="76" height="40" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="26" y="90" font-size="12">关单消费者</text><line x1="96" y1="86" x2="132" y2="86" stroke="#10b981" stroke-width="2"/><polygon points="136,86 126,82 126,90" fill="#10b981"/><rect x="140" y="40" width="76" height="34" rx="5" fill="#e0f2fe" stroke="#0ea5e9"/><text x="148" y="62" font-size="12">已支付?忽略</text><rect x="140" y="96" width="76" height="34" rx="5" fill="#fee2e2" stroke="#ef4444"/><text x="148" y="118" font-size="12">未支付?关单</text><line x1="220" y1="57" x2="248" y2="57" stroke="#0ea5e9" stroke-width="2"/><line x1="220" y1="113" x2="248" y2="113" stroke="#ef4444" stroke-width="2"/></svg>
- title: 到期非即时
  desc: 消费积压时会晚投递，业务须容忍并幂等处理
```

## 正文讲解

电商里有个绕不开的需求：下单后 30 分钟未支付，订单自动取消、库存释放。它要求「在未来的某个时刻执行一次动作」，听起来简单，实现方案却很能区分工程水平。

**方案一，定时扫表。**起个定时任务，每分钟查一次「创建时间超过 30 分钟且状态为待支付」的订单。能用，但问题明显：查询频率决定了关单的最大延迟，扫表本身持续消耗数据库资源，订单表越大扫得越贵。订单量小可以接受，量大就是灾难。

**方案二，延迟消息（Delayed Message）。**下单成功后，顺手发一条「30 分钟后提醒我关单」的消息到队列。Broker 把它放进延迟区，不参与普通消费；时间一到，自动转入正常投递。关单消费者收到消息后先查订单最新状态——已支付就忽略，仍未支付就执行关单。整个方案没有轮询、没有空转，精确到「有单才动作」。以 RocketMQ 为例，其原生支持延迟消息（早期版本提供固定延迟级别，新版本支持任意时间定时，以所用版本文档为准）；Kafka 原生不支持，常用做法是基于时间轮自研，或延迟消息与定时任务扫表组合兜底。

落地时两个细节必须做对。其一，**到期不等于立即处理**：消费积压时关单消息可能晚到几分钟，库存释放随之延后，业务上要能容忍。其二，**检查加幂等**：投递可能重复，关单动作必须可重复执行而不产生副作用（状态机判断是最自然的实现）。

```quiz
- type: single
  question: 订单下单后 30 分钟未支付需自动关闭，最适合的实现方式是？
  options:
    - 用定时任务每秒全表扫描订单表，找出超时订单关闭
    - 下单接口内部休眠 30 分钟，醒来后检查订单状态
    - 用延迟消息，下单成功后发送 30 分钟延迟消息，消费者收到时检查订单状态决定是否关单
    - 在订单详情页提示用户手动取消，不做自动关单
  answer: 2
  explain: |-
    选项一错误：每秒扫表延迟虽小但数据库压力巨大，订单量大时不可持续，扫描频率与精度也难以兼顾。
    选项二错误：休眠会长期占用线程或进程，服务重启即丢失任务，本质是把状态存在内存里，完全不可靠。
    选项三正确：延迟消息把「等待」交给 Broker，无轮询开销、服务重启不丢任务，消费时查状态再动作天然正确。
    选项四错误：用户可能关闭页面遗忘操作，库存被无效占用，自动关单是资源回收的兜底，不能依赖用户自觉。
- type: scenario
  scenario: |-
    团队现有 Kafka 集群，新业务要求订单支持「任意分钟数」的延迟关单，如 15 分钟、45 分钟、90 分钟。团队调研到 RocketMQ 早期版本的延迟消息只支持固定级别（如 30 秒、1 分钟、5 分钟等 18 档），而 RocketMQ 新版本已支持任意时间定时消息（以官方文档为准）。
  question: 以下方案中评估最合理的是？
  options:
    - 在 Kafka 上自研基于时间轮的延迟服务，或延迟消息与定时扫表组合兜底
    - 直接宣布该业务无法实现，要求产品删掉需求
    - 把延迟时间全部改成整点触发，用固定定时任务凑合
    - 每种延迟时间都建一个独立主题，靠人工盯守手动投递
  answer: 0
  explain: |-
    选项一正确：Kafka 生态的标准做法是时间轮或组合方案，也可评估迁移或引入支持任意延迟的版本，按成本权衡落地。
    选项二错误：需求常见且有成熟方案，因技术惯性砍需求不可取。
    选项三错误：整点触发无法满足任意分钟精度，用户体验直接受损，属于需求降级而非实现。
    选项四错误：主题数量随延迟值无限膨胀，人工投递不可靠也不可运维，完全不可行。
- type: code
  question: 实现延迟队列到期筛选函数 dueMessages：输入消息数组（每项含 id 与 delay 秒数，全部在 0 时刻入队）和当前时间 now。返回此刻应被投递的 id 数组，按 delay 升序排列，delay 相同时按 id 字典序排列。
  entry: dueMessages
  starter: |-
    function dueMessages(messages, now) {
      // messages 形如 [{id, delay}]
      // 返回到期的 id 数组，按 delay 升序，同 delay 按 id 字典序
    }
  tests:
    - input: [[{id: "b", delay: 30}, {id: "a", delay: 10}, {id: "c", delay: 60}], 30]
      expect: ["a", "b"]
      name: 时刻三十到期两条
    - input: [[{id: "x", delay: 5}], 4]
      expect: []
      name: 尚未到期为空
    - input: [[{id: "b", delay: 10}, {id: "a", delay: 10}], 100]
      expect: ["a", "b"]
      name: 同时到期按字典序
    - input: [[], 50]
      expect: []
      name: 空队列返回空
  solution: |-
    function dueMessages(messages, now) {
      const due = [];
      for (let i = 0; i < messages.length; i++) {
        if (messages[i].delay <= now) {
          due.push(messages[i]);
        }
      }
      due.sort(function (a, b) {
        if (a.delay !== b.delay) {
          return a.delay - b.delay;
        }
        return a.id < b.id ? -1 : 1;
      });
      return due.map(function (m) { return m.id; });
    }
  hint: 先过滤 delay 不超过 now 的消息，再按 delay 与 id 双关键字排序
```
