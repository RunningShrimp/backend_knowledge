---
id: mq-selection
title: 消息队列选型
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: 博客园（面渣逆袭作者）：美团面试——对比分析 RocketMQ/Kafka/RabbitMQ
    url: https://www.cnblogs.com/crazymakercircle/p/18867144
  - name: 小林 coding：消息队列面试题
    url: https://www.xiaolincoding.com/interview/mq.html
  - name: 阿里巴巴中间件：RocketMQ 5.0 存储计算分离新思路
    url: https://www.cnblogs.com/aliware/p/16322735.html
  - name: Pulsar 官方文档：架构概念
    url: https://pulsar.apache.org/docs/concepts-architecture-overview/
  - name: 牛客网：RocketMQ 之高频面试题大全
    url: https://www.nowcoder.com/discuss/513579530276167680
oneLiner: 选型在吞吐、延迟、顺序、事务、堆积与运维成本之间做权衡
prerequisites: [mq-model]
links:
  - id: mq-storage
    reason: Kafka 的高吞吐选型标签来自其顺序写日志的存储设计
  - id: mq-transactional
    reason: 事务消息能力是交易类系统选型的关键差异项
interview:
  q: Kafka、RocketMQ、RabbitMQ 如何选型？
  points: 先列需求（吞吐、延迟、顺序、延迟消息、事务消息、堆积能力），再对照产品特性，最后评估运维成本与团队熟悉度；具体能力随版本演进，以官方文档为准
---

## 生活类比

**为搬家选运输工具**：搬几个纸箱骑电驴就够，搬一整户人家要叫货车，搬工厂设备得找专业物流公司。选消息队列也一样——不是「哪个最牛用哪个」，而是「哪个合身用哪个」。

- 类比成立之处：运力对应吞吐量、能否运易碎品对应功能特性（延迟消息、事务消息）、租车成本对应运维成本，选型逻辑都是按需求匹配能力。
- 类比失效之处：搬家是一锤子买卖，而消息队列要长期随业务演进，今天的选型要考虑明天的数据量增长；且车的运力表一看便知，MQ 的真实性能还受集群规模、磁盘、参数调优影响，参数表之外的结论必须靠压测验证。

## 动画分镜

镜头先展示一张需求清单（吞吐、延迟、事务等勾选项），随后三辆「车」依次驶入画面：大卡车 Kafka、功能齐全的厢式货车 RocketMQ、灵活的面包车 RabbitMQ。镜头逐项给需求打勾比对，最后落到压测验证的仪表盘。

```steps
- title: 列出需求
  desc: 吞吐、延迟、顺序、延迟消息、事务消息、堆积能力逐项确认
- title: 三辆候选车
  desc: 以主流开源版本为例，Kafka、RocketMQ、RabbitMQ 各有所长
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="30" width="84" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="30" y="55" font-size="13">Kafka</text><rect x="118" y="30" width="84" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="132" y="55" font-size="13">RocketMQ</text><rect x="220" y="30" width="84" height="40" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="234" y="55" font-size="13">RabbitMQ</text><text x="16" y="100" font-size="12">高吞吐日志流</text><text x="118" y="100" font-size="12">交易功能全</text><text x="220" y="100" font-size="12">路由灵活低延迟</text><line x1="16" y1="112" x2="304" y2="112" stroke="#e5e7eb" stroke-width="2"/><text x="16" y="140" font-size="12">按需求匹配，</text><text x="16" y="160" font-size="12">再压测验证</text><text x="150" y="140" font-size="12">无银弹</text></svg>
- title: 逐项打分
  desc: 把需求与产品能力一一对照，标注不确定项
- title: 评估成本
  desc: 部署复杂度、社区生态、团队熟悉度同样影响落地
- title: 压测定案
  desc: 用真实业务流量压测，验证延迟与堆积表现后再拍板
```

## 正文讲解

新项目要引入消息队列，领导问「用哪个」。这是没有标准答案却有明显思考框架的问题。

先列**需求维度**：预期吞吐量是多少？能接受多大的端到端延迟？要不要严格顺序？需不需要延迟消息和事务消息？消息可能积压多少？对照主流产品（以社区开源版本为例，具体随版本演进，以官方文档为准）：**Kafka** 靠顺序写日志拿到极高吞吐，是日志采集、用户行为埋点、流式计算的事实标准，但原生不提供任意延迟消息与事务消息的完整方案；**RocketMQ** 为交易而生，原生支持定时延迟消息、事务消息与顺序消息，电商交易链路常见；**RabbitMQ** 路由规则灵活、延迟低、管理界面友好，适合中小规模的业务系统集成，但海量堆积能力较弱。

再列**成本维度**：部署要几个组件、要不要额外协调服务、团队里谁会运维、社区文档与周边生态是否成熟。一个吞吐再高但没人会运维的系统，故障时的代价远超性能收益。

实践中容易犯两个错误。一是**只看参数表**：官方宣称的百万级吞吐是在特定集群、特定消息体大小下测的，你的场景必须自己压测。二是**只看当下**：今天只要转发日志，明天要加上订单超时关单，选型时就要把两三年内的功能演进考虑进去。

选型结论通常不唯一，能自圆其说、有压测数据支撑、且团队能驾驭的，就是好选型。

**截至 2026-09**：RocketMQ 5.x 的无状态 Proxy 与存算分离、Pulsar 的分层存储（Broker 无状态加 BookKeeper 分层持久化）已成为选型对照表里的新维度——云原生弹性与存算解耦能力开始和吞吐、延迟一起进入选型权衡。

```quiz
- type: single
  question: 关于 Kafka、RocketMQ、RabbitMQ 的特性对比，下列说法正确的是？
  options:
    - Kafka 吞吐最高且原生支持任意延迟消息，最适合订单超时关单场景
    - RocketMQ 原生提供定时延迟消息与事务消息，常用于电商交易链路
    - RabbitMQ 单机吞吐通常高于 Kafka，更适合海量日志采集场景
    - 三者能力完全同质，选型只需比较吞吐量一个指标
  answer: 1
  explain: |-
    选项一错误：Kafka 高吞吐成立，但原生不提供任意延迟消息，用它做超时关单需自研时间轮或定时任务补偿。
    选项二正确：延迟消息与事务消息是 RocketMQ 面向交易场景的招牌能力（以当前主流版本为例）。
    选项三错误：RabbitMQ 优势在灵活路由与低延迟，吞吐量级通常低于 Kafka，不适合海量日志采集。
    选项四错误：顺序、延迟、事务、堆积能力与运维成本都是独立维度，只看吞吐会选错。
- type: scenario
  scenario: |-
    团队在搭一套电商交易系统，需求清单如下：订单下单后 30 分钟未支付要自动关单（要求分钟级任意延迟）；下单写库与发消息要保证一致（事务消息）；日消息量千万级。团队只有 3 名后端，运维人力有限，希望选一个功能开箱即用的产品。
  question: 综合功能需求与团队现状，最合适的选型是？
  options:
    - RabbitMQ，路由灵活且社区文档丰富
    - Kafka，吞吐最高且生态最大
    - RocketMQ，原生覆盖延迟消息与事务消息，贴合交易需求
    - 自研消息队列，完全按业务需求定制
  answer: 2
  explain: |-
    选项一不符合：RabbitMQ 缺少原生定时延迟消息与事务消息，两个核心需求都要自研补齐。
    选项二不符合：吞吐虽高，但延迟消息与事务消息需额外搭建，3 人团队运维成本陡增。
    选项三正确：延迟消息与事务消息原生支持，日消息千万级在其舒适区，功能开箱即用最省人力。
    选项四不符合：自研一个可靠消息队列的投入远超 3 人团队的承受范围，且可靠性与社区产品差距巨大。
- type: code
  question: 实现一个选型筛选器 selectMq：根据需求布尔值筛选满足全部已勾选需求的候选产品，返回产品名数组，保持候选列表原有顺序。needs 中为 true 的项表示必须满足，为 false 表示不关心。
  entry: selectMq
  starter: |-
    function selectMq(needs, candidates) {
      // needs 形如 {order, delay, throughput, transaction}，值均为布尔
      // candidates 中每项形如 {name, order, delay, throughput, transaction}
      // 返回满足全部为 true 需求的产品名数组
    }
  tests:
    - input: [{order: true, delay: true, throughput: true, transaction: true}, [{name: "Kafka", order: true, delay: false, throughput: true, transaction: false}, {name: "RocketMQ", order: true, delay: true, throughput: true, transaction: true}]]
      expect: ["RocketMQ"]
      name: 全需求只有 RocketMQ 通过
    - input: [{order: false, delay: false, throughput: false, transaction: false}, [{name: "Kafka", order: true, delay: false, throughput: true, transaction: false}, {name: "RocketMQ", order: true, delay: true, throughput: true, transaction: true}]]
      expect: ["Kafka", "RocketMQ"]
      name: 无硬性需求全部通过
    - input: [{order: true, delay: false, throughput: true, transaction: false}, [{name: "Kafka", order: true, delay: false, throughput: true, transaction: false}, {name: "RocketMQ", order: true, delay: true, throughput: true, transaction: true}, {name: "RabbitMQ", order: false, delay: false, throughput: false, transaction: false}]]
      expect: ["Kafka", "RocketMQ"]
      name: 只要顺序与吞吐过滤掉 RabbitMQ
    - input: [{order: false, delay: true, throughput: false, transaction: false}, [{name: "Kafka", order: true, delay: false, throughput: true, transaction: false}, {name: "RocketMQ", order: true, delay: true, throughput: true, transaction: true}]]
      expect: ["RocketMQ"]
      name: 只要求延迟消息
  solution: |-
    function selectMq(needs, candidates) {
      const result = [];
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const ok = (!needs.order || c.order) &&
          (!needs.delay || c.delay) &&
          (!needs.throughput || c.throughput) &&
          (!needs.transaction || c.transaction);
        if (ok) result.push(c.name);
      }
      return result;
    }
  hint: 对每一项需求，只有当 needs 为 true 且候选不满足时才淘汰
```
