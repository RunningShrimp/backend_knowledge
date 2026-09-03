---
id: arch-microservice
title: 服务拆分与 DDD 入门
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 按业务边界拆分服务，用限界上下文划清职责
prerequisites: ["arch-evolution"]
links:
  - id: arch-registry
    reason: 拆出的服务实例要靠注册中心互相找到
  - id: mq-why
    reason: 异步消息是服务间解耦的常用手段
  - id: arch-observability
    reason: 拆分后必须能看清跨服务的调用关系
interview:
  q: 微服务应该怎么拆？DDD 在其中起什么作用？
  points: 主流做法是按业务能力与限界上下文拆，而不是按技术层拆；DDD 用通用语言对齐业务与技术词汇，用限界上下文划定模型边界；拆分粒度要匹配团队规模，警惕分布式单体
sources:
  - name: 掘金
    url: https://juejin.cn/post/7539932143432138767
  - name: 夸智网
    url: https://www.kuazhi.com/post/716269030.html
---

## 生活类比

一家公司怎么设部门？一种思路是按职能分：设计部、开发部、财务部——做一个项目要在三个部门之间反复流转（相当于按技术分层拆服务）。另一种思路是按业务线分：电商事业部、支付事业部，每条线里设计、开发、运营都有（相当于按业务域拆服务）。DDD（Domain-Driven Design，领域驱动设计）属于后者的方法论：让懂业务的人和写代码的人用同一套「行话」（通用语言）梳理业务，把语义边界清晰的地方划成一个「限界上下文」，一个上下文对应一个或一组服务。

- 类比成立之处：按业务线设部门后，一条业务线的日常决策不用跨部门协调，正如限界上下文内的模型变更不波及其他服务；每个事业部有自己的专业话术，对应上下文内自洽的业务模型。
- 类比失效之处：部门之间还能当面开会，服务之间只有网络调用；现实公司里业务线难免共享财务与 HR，服务里也会有共享的基础设施，边界做不到百分之百纯粹。

## 动画分镜

镜头先给单体代码库一个俯拍，订单、库存、用户三个模块之间红色引用线密密麻麻；接着一双手把线一根根剪断，按业务语义拉出三条虚线边界；最后每个边界里长出一个服务盒子和一个专属数据库。

```steps
- title: 单体纠缠
  desc: 订单、库存、用户代码互相引用，牵一发动全身
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="280" height="120" rx="10" fill="#f3f4f6" stroke="#6b7280"/><rect x="40" y="50" width="70" height="30" rx="6" fill="#dbeafe"/><text x="48" y="70" font-size="12">订单</text><rect x="125" y="50" width="70" height="30" rx="6" fill="#dcfce7"/><text x="133" y="70" font-size="12">库存</text><rect x="210" y="50" width="70" height="30" rx="6" fill="#fef3c7"/><text x="218" y="70" font-size="12">用户</text><line x1="75" y1="80" x2="140" y2="50" stroke="#ef4444"/><line x1="160" y1="80" x2="240" y2="50" stroke="#ef4444"/><line x1="230" y1="80" x2="90" y2="80" stroke="#ef4444"/><text x="84" y="132" font-size="12" fill="#ef4444">互相引用 牵一发动全身</text></svg>
- title: 梳理业务语言
  desc: 业务与开发对齐词汇，统一叫法消除歧义
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="120" height="40" rx="20" fill="#ede9fe"/><text x="43" y="70" font-size="12">商品算谁的？</text><rect x="185" y="45" width="120" height="40" rx="20" fill="#fef3c7"/><text x="203" y="70" font-size="12">价格怎么算？</text><rect x="56" y="105" width="208" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="76" y="130" font-size="12">通用语言：统一业务与技术词汇</text></svg>
- title: 划定上下文
  desc: 在语义边界清晰处划出限界上下文，边界内模型自治
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="45" width="88" height="90" rx="8" fill="none" stroke="#3b82f6" stroke-dasharray="6 4"/><text x="32" y="70" font-size="12">目录上下文</text><rect x="116" y="45" width="88" height="90" rx="8" fill="none" stroke="#f59e0b" stroke-dasharray="6 4"/><text x="128" y="70" font-size="12">交易上下文</text><rect x="212" y="45" width="88" height="90" rx="8" fill="none" stroke="#16a34a" stroke-dasharray="6 4"/><text x="224" y="70" font-size="12">库存上下文</text><text x="94" y="160" font-size="12" fill="#6b7280">边界内模型自治</text></svg>
- title: 映射为服务
  desc: 一个上下文对应一个服务，明确对外接口
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="50" width="90" height="56" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="38" y="83" font-size="12">订单服务</text><rect x="205" y="50" width="90" height="56" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="218" y="83" font-size="12">库存服务</text><line x1="115" y1="78" x2="205" y2="78" stroke="#6b7280" stroke-width="2"/><text x="118" y="70" font-size="12" fill="#374151">明确接口</text><text x="82" y="140" font-size="12" fill="#6b7280">上下文之间靠接口翻译</text></svg>
- title: 数据库随服务
  desc: 每个服务拥有私有库表，禁止跨服务直连数据库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="30" width="100" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="56" y="57" font-size="12">订单服务</text><rect x="70" y="90" width="40" height="30" rx="6" fill="#f3f4f6" stroke="#6b7280"/><text x="76" y="110" font-size="12">DB</text><rect x="180" y="30" width="100" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="196" y="57" font-size="12">库存服务</text><rect x="210" y="90" width="40" height="30" rx="6" fill="#f3f4f6" stroke="#6b7280"/><text x="216" y="110" font-size="12">DB</text><text x="102" y="150" font-size="12" fill="#ef4444">禁止跨库直连</text></svg>
```

## 正文讲解

上一节讲了为什么要从单体走向微服务，这一节回答最关键的问题：沿着哪条线切？

新人最容易想到的切法是按技术分层：界面一层、业务逻辑一层、数据访问一层。这看起来清晰，实际上是灾难——任何一个业务需求都要同时改三层、发布三个服务，服务边界和技术分层重合，等于把一个单体竖着切成了三个更难用的单体。

主流方法论是领域驱动设计（DDD，Domain-Driven Design）。它的起点不是技术，而是语言：让产品、运营和工程师坐在一起，把业务里的名词和动作梳理成统一词汇表，DDD 称之为通用语言（Ubiquitous Language）。比如「商品」这个词，在目录团队眼里是标题、图片、分类，在交易团队眼里是价格、库存、限购——同一个词，两套模型。DDD 的处理方式不是强行统一，而是承认差异：把语义一致的区域划成限界上下文（Bounded Context），上下文之内模型自洽，上下文之间通过明确的接口翻译。

于是拆分原则水到渠成：一个限界上下文对应一个服务，服务自持数据库，禁止别家直接来查自己的表——想用数据，走我暴露的接口或事件。这保证了每个服务的内部实现可以自由重构而不惊动别人。

最后提醒粒度：拆多少要匹配团队规模。康威定律指出系统结构会趋同于组织的沟通结构，五人团队拆五十个服务，只会得到高昂的运维账单和遍地「分布式单体」。

```quiz
- type: single
  question: DDD 中「限界上下文（Bounded Context）」的核心作用是？
  options:
    - 把代码按 controller、service、dao 分成三层目录
    - 让同一业务概念在不同边界内可以有不同的模型，边界内部语义保持一致
    - 限制每个服务的代码行数与接口数量
    - 规定数据库表必须按业务前缀命名
  answer: 1
  explain: |-
    选项一错误：那是技术分层，恰恰是 DDD 反对的拆分依据；三层只是代码组织手段，不是业务边界。
    选项二正确：「商品」在目录上下文和交易上下文中的属性与规则可以完全不同，限界上下文承认这种差异，让每个上下文内部的模型自洽，避免一个「大而全的商品模型」被所有团队争夺修改。
    选项三错误：限界上下文是语义边界，不是代码规模指标，行数与接口数和边界没有必然关系。
    选项四错误：命名规范是工程约定，与限界上下文要解决的问题不在同一个层面。

- type: scenario
  scenario: |-
    某电商要把单体拆成微服务，团队提出三种方案。
    方案甲：按技术层拆成 UI 服务、Service 服务、DAO 服务，任何业务改动都要横跨三个服务。
    方案乙：按业务能力拆成订单、库存、支付、用户四个服务，每个服务自带私有数据库，通过接口与消息协作。
    方案丙：一口气拆出 50 个服务，平均每个开发者要维护 10 个。
  question: 三种方案中哪种最合理？
  options:
    - 方案甲，技术层边界清晰，人人都能看懂
    - 方案乙，按业务能力与限界上下文拆，边界稳定且团队可自治
    - 方案丙，拆得越多越先进，能最快体现架构升级
    - 三种都不可取，任何情况下都不应该拆分服务
  answer: 1
  explain: |-
    选项一错误：按技术层拆会让一个业务需求散落在三个服务里，发布要三方协同，是典型的「分布式单体」，恰是拆分最应避免的形态。
    选项二正确：业务边界相对稳定，需求变化大多落在单个上下文内；服务与私有库配套，数据所有权清晰，与 DDD 的主流实践一致。
    选项三错误：小团队维护 50 个服务，联调、排错、运维成本会压垮团队，拆分粒度必须匹配团队规模（康威定律）。
    选项四错误：方案乙正是合理的拆分方式，「任何情况下都不拆」的说法过于绝对，规模上去后单体反而成为瓶颈。

- type: code
  question: 拆分后要治理服务间依赖。给定调用关系数组 calls，每个元素形如 [调用方, 被调方]，实现 mostDepended(calls) 返回被调用次数最多的服务名。数据保证被调次数最多的服务唯一。
  entry: mostDepended
  starter: |-
    function mostDepended(calls) {
      // calls 形如 [["order","pay"],["user","pay"],["user","order"]]
      // 返回被调用次数最多的服务名
    }
  tests:
    - input: [[["order","pay"],["user","pay"],["user","order"]]]
      expect: "pay"
      name: 电商依赖统计
    - input: [[["a","b"]]]
      expect: "b"
      name: 单条调用
    - input: [[["a","b"],["b","c"],["a","c"],["d","c"]]]
      expect: "c"
      name: 扇入最多的服务
  solution: |-
    function mostDepended(calls) {
      const count = {};
      for (const pair of calls) {
        const to = pair[1];
        count[to] = (count[to] || 0) + 1;
      }
      let best = "";
      let bestN = -1;
      for (const name in count) {
        if (count[name] > bestN) {
          bestN = count[name];
          best = name;
        }
      }
      return best;
    }
  hint: 用对象统计每个被调方出现的次数，再遍历找最大值。
```
