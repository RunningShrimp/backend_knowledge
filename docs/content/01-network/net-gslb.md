---
id: net-gslb
title: 全局负载均衡与多机房接入
module: 01-计算机网络
level: L3
hot2026: false
oneLiner: 用智能 DNS 与健康探测把用户调度到最近且可用的机房入口
prerequisites: [net-dns, net-lb]
links:
  - id: net-lb
    reason: 机房内部的负载均衡是 GSLB 调度的下一层
  - id: net-dns
    reason: 智能 DNS 与 TTL 是全局调度的核心手段与约束
  - id: db-replication
    reason: 多机房多活依赖机房间数据复制
interview:
  q: GSLB 如何实现就近接入与故障切换？
  points: 智能 DNS 按用户来源 IP 与运营商返回不同机房入口；结合健康探测自动摘除故障机房；DNS TTL 决定切换生效速度；就近不是纯地理最近，要平衡容量水位与故障域；多活架构还需数据层同步支撑
sources:
  - name: 稀土掘金·CDN 的实现原理
    url: https://juejin.cn/post/7332836966353092623
  - name: JavaGuide 面试突击版·高性能系统面试题总结
    url: https://interview.javaguide.cn/high-performance/high-performance-system-interview-questions.html
  - name: 腾讯云开发者社区·美团点评移动端网络优化实践
    url: https://developer.cloud.tencent.com/article/1635100
---

## 生活类比

GSLB 像**全国连锁店的客服总台**。你打电话说位置，客服告诉你去最近的一家分店（智能 DNS 按来源返回就近机房入口）；总台还盯着各家分店的状态，哪家装修停业（机房故障）就把新客人改指引到隔壁城市的分店（故障切换）。

类比成立之处：「按你的位置推荐分店」与「分店停业就改推荐」，正对应智能 DNS 的地域解析与健康切换。失效之处：客服的推荐名单可以实时更新，而 DNS 的解析结果会被**沿途各级缓存**按 TTL 暂存，切换指令要等缓存过期才真正生效；另外「最近」不只是地理距离——总台还得看那家店挤不挤、货全不全（容量与数据完备性），不是无脑选最近的。

## 动画分镜

画面以一张简化中国地图为底（几个色块示意）：先出现北京机房被红色闪电击中熄灭；随后竖排的智能 DNS 大楼亮起，按不同方位的用户小人分别射出指向北京、上海入口的箭头；探测波纹（同心圆）周期性扫过两个机房；北京熄灭后，DNS 到北京的箭头变红打叉、指向上海的箭头变绿加粗；最后两个机房之间出现双向同步的双箭头。

```steps
- title: 单机房风险
  desc: 断电、断网、火灾任一发生，全站随机房一起消失
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="100" y="55" width="120" height="70" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="118" y="95" font-size="12">唯一机房</text><path d="M160,15 L150,40 L162,40 L150,62" fill="none" stroke="#ef4444" stroke-width="3"/><text x="60" y="155" font-size="12">机房一倒，服务全停</text><text x="60" y="172" font-size="12">单点是可用性最大的敌人</text></svg>
- title: 多机房部署
  desc: 在多个城市建设机房，各自具备完整入口能力
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="100" height="60" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="44" y="95" font-size="12">北京机房</text><rect x="190" y="60" width="100" height="60" rx="8" fill="#dcfce7" stroke="#10b981"/><text x="204" y="95" font-size="12">上海机房</text><circle cx="30" cy="40" r="10" fill="#dbeafe" stroke="#3b82f6"/><circle cx="290" cy="40" r="10" fill="#dcfce7" stroke="#10b981"/><text x="90" y="155" font-size="12">两个入口都能独立服务</text></svg>
- title: 智能 DNS
  desc: 按用户来源 IP 与运营商返回就近机房入口 IP
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker><marker id="c" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><ellipse cx="160" cy="40" rx="60" ry="22" fill="#fef3c7" stroke="#f59e0b"/><text x="122" y="45" font-size="12">智能 DNS</text><rect x="30" y="100" width="90" height="30" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="40" y="120" font-size="12">北方用户</text><rect x="200" y="100" width="90" height="30" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="210" y="120" font-size="12">南方用户</text><line x1="120" y1="55" x2="80" y2="98" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="52" y="75" font-size="12">回北京 VIP</text><line x1="200" y1="55" x2="242" y2="98" stroke="#10b981" stroke-width="2" marker-end="url(#c)"/><text x="212" y="75" font-size="12">回上海 VIP</text></svg>
- title: 健康探测
  desc: GSLB 持续探测各机房入口，确认服务真实可用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><ellipse cx="60" cy="90" rx="42" ry="24" fill="#fef3c7" stroke="#f59e0b"/><text x="32" y="95" font-size="12">GSLB 探测</text><rect x="190" y="40" width="100" height="34" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="204" y="62" font-size="12">北京入口</text><rect x="190" y="106" width="100" height="34" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="204" y="128" font-size="12">上海入口</text><circle cx="160" cy="57" r="9" fill="none" stroke="#f59e0b" stroke-width="2"/><circle cx="160" cy="123" r="9" fill="none" stroke="#f59e0b" stroke-width="2"/><text x="40" y="160" font-size="12">周期拨测，连续失败才判故障</text></svg>
- title: 故障切换
  desc: 摘除故障机房解析，流量整体切到健康机房
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><ellipse cx="60" cy="90" rx="42" ry="24" fill="#fef3c7" stroke="#f59e0b"/><text x="32" y="95" font-size="12">智能 DNS</text><rect x="200" y="40" width="96" height="32" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="216" y="61" font-size="12">北京，故障</text><rect x="200" y="108" width="96" height="32" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="216" y="129" font-size="12">上海，健康</text><line x1="104" y1="82" x2="196" y2="58" stroke="#ef4444" stroke-width="2"/><text x="118" y="52" font-size="12">解析摘除</text><line x1="104" y1="98" x2="196" y2="124" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="70" y="160" font-size="12">TTL 过期后新解析全部指向上海</text></svg>
- title: 数据多活
  desc: 机房间同步数据，切流后业务才能真正无缝
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="110" height="60" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="40" y="95" font-size="12">北京机房数据</text><rect x="190" y="60" width="110" height="60" rx="8" fill="#dcfce7" stroke="#10b981"/><text x="204" y="95" font-size="12">上海机房数据</text><line x1="132" y1="82" x2="188" y2="82" stroke="#f59e0b" stroke-width="2"/><line x1="188" y1="98" x2="132" y2="98" stroke="#f59e0b" stroke-width="2"/><text x="120" y="70" font-size="12">双向同步</text><text x="50" y="155" font-size="12">入口切得动，数据也要跟得上</text></svg>
```

## 正文讲解

机房内的负载均衡再强，也解决不了一个问题：**机房本身是个更大的单点**。断电、光纤断、区域网络故障，任何一次都会让整站消失。全局负载均衡（GSLB，Global Server Load Balance）要做的，是把调度半径从「机房内」扩大到「机房间」，让多个机房互为备份、用户就近接入。

调度的核心抓手还是 DNS。普通 DNS 对所有人返回同一个 IP，**智能 DNS** 则先看提问者是谁：根据用户本地 DNS 的来源 IP 判断地理区域与运营商，返回不同答案——北方电信用户拿到北京机房的 VIP，南方移动用户拿到上海机房的 VIP。用户连接的机房近了，延迟与跨网损耗都下降；平时两机房各自服务半壁江山，流量天然分流。

另一只抓手是**健康探测**。GSLB 持续拨测各机房入口，连续多次失败才判定故障（避免网络抖动误杀），随后把故障机房的解析摘除，流量切到健康机房。这里有个绕不开的约束：**DNS 缓存与 TTL**。解析结果被用户本机、运营商各级缓存持有，TTL 内不会重新查询——TTL 设一小时，最坏要一小时后流量才切完。所以多机房接入通常把解析 TTL 压到分钟级甚至更短，用一点解析量换切换速度；对实时性敏感的 App 还会用 HTTPDNS 绕开传统解析链路。

再往下就是多活架构的深水区：**入口切得动，数据也要跟得上**。切流后用户的订单、余额必须在新机房读得到，这依赖机房间数据库同步甚至单元化设计，复杂度远超网络层。工程权衡上，「就近」永远是相对的：要兼顾机房容量水位、数据完备性与故障域隔离，而不是教条地选地理最近的机房。

```quiz
- type: design
  question: 请为覆盖全国用户的电商下单业务设计多机房接入（GSLB）方案。
  background: 北京与上海两机房，要求任一机房故障 5 分钟内完成流量切换；下单涉及数据库写入；用户分布全国且三大运营商网络并存。
  rubric:
    - 能说明用智能 DNS（并提及 HTTPDNS 补充）按用户来源与运营商返回就近机房入口
    - 能说明机房内仍是两级负载均衡架构，四层在前七层在后
    - 能设计入口健康探测机制，包含探测频率、失败阈值与误报防护
    - 能说明故障切换流程，并指出 DNS TTL 对切换生效时间的约束（需调短 TTL）
    - 能讨论下单写入的数据层问题（跨机房同步延迟、写中心或单元化）
    - 能考虑运营商链路差异与解析污染风险
    - 能说明切流按比例灰度与快速回滚的手段
    - 能指出就近不等于最近，需平衡机房容量水位与数据完备性
  reference: |-
    参考思路，接入层由智能 DNS 承担一级调度，按用户地理区域与运营商返回北京或上海机房的入口 VIP；
    对 App 类实时性要求高的客户端补充 HTTPDNS，绕开运营商递归缓存与解析劫持。
    每个机房内部仍是两级 LB，四层集群扛连接，七层网关按业务路由。
    健康探测由独立的拨测集群执行，多点多运营商探测，秒级间隔、连续多次失败才判定故障，避免单点误报；
    判定后自动摘除故障机房解析并告警，人工可一键切回。
    为满足 5 分钟切换目标，解析 TTL 配置在 1 分钟以内，并提前验证各级缓存的实际生效时间。
    数据层是难点，下单写请求：低配方案是两机房共用一个写中心（跨机房写，延迟高但一致），
    高配方案是按用户分片单元化，写本机房数据再异步互同步，需容忍短暂不一致并处理冲突。
    发布与切流都按百分比灰度，异常时按机房或按用户比例快速回滚。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><ellipse cx="160" cy="30" rx="70" ry="22" fill="#fef3c7" stroke="#f59e0b"/><text x="112" y="35" font-size="12">智能 DNS 加 HTTPDNS</text><rect x="20" y="80" width="100" height="44" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="34" y="100" font-size="12">北京机房</text><text x="34" y="116" font-size="12">四层加七层</text><rect x="200" y="80" width="100" height="44" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="214" y="100" font-size="12">上海机房</text><text x="214" y="116" font-size="12">四层加七层</text><line x1="126" y1="44" x2="76" y2="78" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="194" y1="44" x2="244" y2="78" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="122" y1="98" x2="198" y2="98" stroke="#f59e0b" stroke-width="2"/><text x="130" y="90" font-size="12">数据双向同步</text><text x="70" y="155" font-size="12">故障时 DNS 摘除一侧，灰度切流</text></svg>
- type: single
  question: 智能 DNS 已把故障机房的解析摘除，但部分用户仍被调度到故障机房，最主要的原因是什么？
  options:
    - DNS 解析结果被各级缓存按 TTL 持有，未到期不会重新查询
    - 机房间光缆已经彻底断裂
    - 用户浏览器的版本太旧
    - 机房服务器的内存容量不足
  answer: 0
  explain: |-
    选项 0 正确：用户的本机缓存、浏览器缓存、运营商递归服务器都会缓存解析结果，TTL 之内它们继续返回旧 IP；这就是多机房接入必须把 TTL 压短、并用 HTTPDNS 补位的原因。
    选项 1 错误：光缆断裂正是触发切换的故障本身，它解释不了「为什么摘除后还有用户去旧机房」。
    选项 2 错误：解析缓存的持有与浏览器版本无关，任何遵守 DNS 协议的客户端都会按 TTL 缓存。
    选项 3 错误：内存容量影响机房服务能力，与「解析结果仍指向它」这一调度层现象无关。
```
