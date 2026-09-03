---
id: arch-evolution
title: 从单体到微服务
module: 07-微服务与架构设计
level: L1
hot2026: false
oneLiner: 系统如何从单块应用演进为按业务拆分的微服务
prerequisites: []
links:
  - id: arch-microservice
    reason: 演进讲为什么拆，拆分讲具体怎么拆
  - id: arch-gateway
    reason: 拆分后需要统一入口对接各类客户端
interview:
  q: 单体和微服务各自的优缺点是什么？
  points: 单体开发、部署、排查都简单，但耦合重、发布风险大、只能整体扩容；微服务独立部署、故障隔离、按需扩容，代价是分布式复杂性与运维成本；架构应随团队与业务规模演进，微服务不是银弹
sources:
  - name: 掘金
    url: https://juejin.cn/post/7539932143432138767
  - name: Martin Fowler
    url: https://martinfowler.com/bliki/MonolithFirst.html
  - name: 夸智网
    url: https://www.kuazhi.com/post/716269030.html
---

## 生活类比

一家小面馆。刚开业时老板娘一个人收银、煮面、擦桌子，所有活儿挤在一个柜台上（单体应用）：沟通零成本，但一个碗摔了整个店停摆。生意火了以后她雇了三个伙计，收银、后厨、采购各管一摊（微服务）：煮面排队不影响收银，采购伙计休假也不耽误卖面。

- 类比成立之处：拆分让各岗位可以独立忙碌、独立替换，一个人请假不会让全店停业，这正是微服务的独立部署与故障隔离；哪个环节压力大就给哪个环节加人手，对应按服务单独扩容。
- 类比失效之处：面馆里伙计之间「喊一嗓子」就能沟通，而微服务之间只能走网络调用——会慢、会超时、会失败。拆得越细，跨网络协作的代价越大，所以微服务绝不是拆得越多越好。

## 动画分镜

镜头从一间小面馆的全景开始，所有职能挤在一个大柜台里；随着订单箭头不断砸向柜台，柜台裂开成三个独立小隔间，其中「订单」隔间不断复制变多；最后画面前方出现一个前台，把客人引导到对应隔间。

```steps
- title: 单体时代
  desc: 订单、用户、库存全部挤在一个应用里，一起开发一起发布
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="240" height="100" rx="10" fill="#f3f4f6" stroke="#6b7280" stroke-width="2"/><text x="118" y="30" font-size="12" fill="#374151">单体应用</text><rect x="55" y="55" width="64" height="28" rx="6" fill="#dbeafe"/><text x="62" y="74" font-size="12">订单</text><rect x="128" y="55" width="64" height="28" rx="6" fill="#dcfce7"/><text x="135" y="74" font-size="12">用户</text><rect x="201" y="55" width="64" height="28" rx="6" fill="#fef3c7"/><text x="208" y="74" font-size="12">库存</text><text x="64" y="122" font-size="12" fill="#6b7280">一个进程 · 一起发布</text></svg>
- title: 流量增长
  desc: 用户量上涨，只能整体复制整个应用，浪费机器且互相影响
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="60" r="10" fill="#f87171"/><circle cx="40" cy="90" r="10" fill="#f87171"/><circle cx="40" cy="120" r="10" fill="#f87171"/><line x1="52" y1="60" x2="120" y2="85" stroke="#ef4444" stroke-width="2"/><line x1="52" y1="90" x2="120" y2="90" stroke="#ef4444" stroke-width="2"/><line x1="52" y1="120" x2="120" y2="95" stroke="#ef4444" stroke-width="2"/><rect x="120" y="55" width="120" height="70" rx="10" fill="#f3f4f6" stroke="#6b7280" stroke-width="2"/><text x="140" y="95" font-size="12">单体应用</text><text x="246" y="60" font-size="12" fill="#ef4444">流量上涨</text><text x="252" y="82" font-size="14" fill="#ef4444">×10</text></svg>
- title: 按业务拆分
  desc: 按业务能力拆成订单、用户、库存等独立服务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="84" height="60" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="34" y="95" font-size="12">订单服务</text><rect x="118" y="60" width="84" height="60" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="132" y="95" font-size="12">用户服务</text><rect x="216" y="60" width="84" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="230" y="95" font-size="12">库存服务</text><text x="104" y="40" font-size="12" fill="#374151">按业务边界拆开</text></svg>
- title: 独立扩容
  desc: 哪个服务有压力就扩哪个，互不拖累
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="70" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="28" y="96" font-size="12">订单-1</text><rect x="110" y="70" width="70" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="118" y="96" font-size="12">订单-2</text><rect x="200" y="70" width="70" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="208" y="96" font-size="12">订单-3</text><text x="56" y="45" font-size="12" fill="#16a34a">订单服务按需扩容</text><text x="86" y="140" font-size="12" fill="#6b7280">库存、用户保持原样</text></svg>
- title: 引入网关
  desc: 客户端经统一入口访问各服务，路由与治理收敛到网关
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="30" cy="90" r="12" fill="#f87171"/><text x="14" y="122" font-size="12">客户端</text><rect x="90" y="60" width="70" height="60" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="100" y="95" font-size="12">API 网关</text><line x1="42" y1="90" x2="90" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="160" y1="75" x2="220" y2="55" stroke="#6b7280" stroke-width="2"/><line x1="160" y1="90" x2="220" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="160" y1="105" x2="220" y2="125" stroke="#6b7280" stroke-width="2"/><rect x="220" y="40" width="80" height="30" rx="6" fill="#dbeafe"/><text x="232" y="60" font-size="12">订单</text><rect x="220" y="75" width="80" height="30" rx="6" fill="#dcfce7"/><text x="232" y="95" font-size="12">用户</text><rect x="220" y="110" width="80" height="30" rx="6" fill="#fef3c7"/><text x="232" y="130" font-size="12">库存</text></svg>
```

## 正文讲解

几乎每个后端项目都从单体（Monolith）开始：一个工程、一个进程，所有功能写在一起。这并不可耻——单体开发快、调试容易、部署只要一个包，业务早期它是最高效的形态。

问题出现在长大之后。第一是发布风险：改一行优惠券代码，也要把订单、支付全部重新发布一遍，任何一处疏忽都可能让整站不可用。第二是扩容笨重：只有商品详情访问量大，却只能把整个应用复制十份，白花机器钱。第三是耦合蔓延：代码没人敢删、没人敢改，改一处崩三处。

微服务（Microservices）的思路是把应用按业务边界拆开：订单、用户、库存各自成为独立服务，独立开发、独立部署、独立扩容。拆分带来三个直接收益：发布互不影响、故障被隔离在单个服务内、可以针对热点服务单独加机器，不同服务还能按需选择技术栈。

但微服务的代价同样真实：服务间调用走网络，会超时、会失败；跨服务的业务一致性变得复杂；几十个服务的监控、发布、排错都需要专门的工程能力。业界主流说法是：微服务解决的是「组织与规模化」问题——当团队大到多人挤在一个代码库上互相阻塞时，拆分才有净收益。所以主流建议是：从模块化良好的单体起步，在业务与团队规模需要时，再逐步演进到微服务。

```quiz
- type: multi
  question: 相比单体架构，微服务架构通常能带来哪些好处？
  options:
    - 各服务可以独立发布与部署，改一处不用全量上线
    - 出现故障时影响面被隔离在单个服务内，不至于全站不可用
    - 可以针对热点服务单独扩容，机器资源利用更精准
    - 微服务消除了软件的复杂性，开发比单体更简单
  answer: [0, 1, 2]
  explain: |-
    选项一正确：服务独立成部署单元后，发布只影响自身，不必整包上线。
    选项二正确：故障被限制在单个服务内，配合熔断降级可以避免级联崩溃，这是故障隔离的价值。
    选项三正确：扩容粒度从「整个应用」变成「单个服务」，热点服务按需加机器，资源利用率更高。
    选项四错误：微服务并没有消除复杂性，而是把进程内的函数调用变成网络调用，引入分布式一致性、服务治理、可观测性等新复杂性，复杂性总量往往更大，只是被分散到了各服务中。

- type: single
  question: 关于「从单体到微服务」的演进时机，下列说法最合理的是？
  options:
    - 微服务是技术先进性的标志，所有新项目都应直接从微服务起步
    - 先把单体做好模块化，当团队规模与业务复杂度需要时再逐步拆分
    - 拆分粒度越细越好，服务数量越多说明架构越成熟
    - 单体架构无法支撑任何高并发场景，必须尽快抛弃
  answer: 1
  explain: |-
    选项一错误：新项目业务边界尚不清晰，过早拆分容易拆错，返工成本极高，业界主流说法是先做模块化单体。
    选项二正确：拆分的收益来自多人协作与独立扩容的需求，团队与业务规模到了再拆，是主流且低风险的演进路径。
    选项三错误：服务过细会导致运维成本与调用链路复杂度暴涨，形成「分布式单体」，粒度应匹配业务边界与团队规模。
    选项四错误：单体配合缓存、读写分离、负载均衡完全可以支撑相当大的并发，大量规模可观的系统至今仍是单体。

- type: judge
  question: 拆出微服务后，服务间通过网络通信，一次业务操作可能由多次远程调用组成，因此出现「部分失败」的概率比单体进程内调用更高。
  answer: true
  explain: |-
    正确。单体里一次方法调用在进程内完成，要么成功要么抛异常，失败模式简单；微服务的一次下单可能依次调用库存、账户、优惠券等多个服务，任何一跳都可能超时或失败，于是必须面对部分成功的一致性问题，这正是第 06 域分布式事务、重试与幂等设计要解决的场景。这也说明拆分会把简单问题复杂化，拆分决策需要权衡。
```
