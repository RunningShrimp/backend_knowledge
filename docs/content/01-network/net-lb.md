---
id: net-lb
title: 负载均衡：四层与七层
module: 01-计算机网络
level: L3
hot2026: false
oneLiner: 四层改包转发扛海量连接，七层读懂内容做精细路由
prerequisites: [net-ip-basics, net-http-basics]
links:
  - id: net-gslb
    reason: 机房外的全局调度是负载均衡的上一层
  - id: os-io-model
    reason: 高性能转发设备依赖事件驱动的 I/O 模型
  - id: arch-ratelimit
    reason: 流量入口通常同时承担限流等治理职责
interview:
  q: 四层负载均衡与七层负载均衡有什么区别？如何配合使用？
  points: 四层工作在传输层，只看 IP 与端口改写转发，性能高但不懂业务；七层解析 HTTP，可按域名、路径、Cookie 路由，灵活但开销大；生产常见两级架构，四层在前扛流量，七层在后做业务路由；配合健康检查、会话保持与多种分发算法
sources:
  - name: JavaGuide 面试突击版·高性能系统面试题总结
    url: https://interview.javaguide.cn/high-performance/high-performance-system-interview-questions.html
  - name: 稀土掘金·正向代理、反向代理和 CDN 的区别
    url: https://juejin.cn/post/6844903800365383687
  - name: 牛客网·计算机网络基础常考面试题题库
    url: https://www.nowcoder.com/ta/review-network
---

## 生活类比

负载均衡像**医院的分诊体系**。四层 LB 是大门口的分流闸机：只看你「来办事」就放行，把你均匀分到几个大厅排队机，速度快但完全不管你办什么业务。七层 LB 是分诊台护士：听你描述症状（读 HTTP 的域名、路径、Cookie），把你精确分到皮肤科还是急诊（不同后端服务），服务贴心但每次分诊都要花时间。

类比成立之处：闸机快而粗、护士慢而准，正对应四层性能高、七层功能强；「先闸机后护士」正是生产环境的两级架构。失效之处：护士分诊可以同时细看病情，而七层 LB 每条连接都要付出解析报文的性能代价，所以真实系统里闸机（四层）的吞吐能力必须远大于护士（七层）的数量。

## 动画分镜

画面自左向右生长出一棵「流量树」：客户端小人流到门口闸机（四层 LB），被分往两个分诊台（七层 LB），再各自伸向成排的服务器小格子；四层步骤强调报文上地址标签被撕下重贴，七层步骤放大一张 HTTP 报文露出路径字段；健康检查步骤中一台服务器变红被划掉，箭头绕行；最后镜头拉远展示完整两级架构。

```steps
- title: 单机瓶颈
  desc: 连接数、带宽与计算都顶到上限，扩单机已无意义
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#ef4444"/></marker></defs><circle cx="40" cy="90" r="14" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="120" font-size="12">海量用户</text><rect x="180" y="65" width="90" height="50" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="196" y="88" font-size="12">单台服务器</text><text x="190" y="106" font-size="12">连接数打满</text><line x1="54" y1="90" x2="176" y2="90" stroke="#ef4444" stroke-width="2" marker-end="url(#a)"/><text x="60" y="60" font-size="12">全部流量压向一台</text></svg>
- title: 四层转发
  desc: 只看 IP 与端口，改写后转发，性能极高
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><circle cx="30" cy="90" r="12" fill="#dbeafe" stroke="#3b82f6"/><rect x="90" y="68" width="70" height="44" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="98" y="88" font-size="12">四层 LB</text><text x="100" y="104" font-size="12">改 IP 端口</text><rect x="230" y="42" width="76" height="28" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="242" y="61" font-size="12">服务器 A</text><rect x="230" y="110" width="76" height="28" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="242" y="129" font-size="12">服务器 B</text><line x1="42" y1="86" x2="88" y2="86" stroke="#3b82f6" stroke-width="2"/><line x1="160" y1="80" x2="228" y2="58" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="160" y1="100" x2="228" y2="122" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="50" y="35" font-size="12">不看内容，只看地址端口</text></svg>
- title: 七层路由
  desc: 解析 HTTP 内容，按域名、路径、Cookie 精细分发
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker><marker id="c" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#f59e0b"/></marker></defs><rect x="20" y="68" width="76" height="44" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="28" y="88" font-size="12">七层 LB</text><text x="30" y="104" font-size="12">解析 HTTP</text><rect x="230" y="42" width="76" height="28" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="238" y="61" font-size="12">api 服务</text><rect x="230" y="110" width="76" height="28" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="238" y="129" font-size="12">img 服务</text><line x1="96" y1="82" x2="228" y2="58" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="118" y="46" font-size="12">路径 api 开头</text><line x1="96" y1="100" x2="228" y2="122" stroke="#f59e0b" stroke-width="2" marker-end="url(#c)"/><text x="118" y="140" font-size="12">路径 img 开头</text></svg>
- title: 分发算法
  desc: 轮询、加权轮询、最少连接、一致性哈希各有侧重
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="110" y="70" width="100" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="126" y="95" font-size="12">负载均衡器</text><circle cx="50" cy="45" r="16" fill="#dbeafe" stroke="#3b82f6"/><text x="44" y="50" font-size="12">A</text><circle cx="50" cy="95" r="16" fill="#dcfce7" stroke="#10b981"/><text x="44" y="100" font-size="12">B</text><circle cx="50" cy="145" r="16" fill="#fef3c7" stroke="#f59e0b"/><text x="44" y="150" font-size="12">C</text><line x1="68" y1="48" x2="118" y2="78" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="68" y1="95" x2="108" y2="92" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="68" y1="140" x2="118" y2="104" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="150" y="140" font-size="12">轮询，一人一次打圈转</text><text x="150" y="160" font-size="12">强机器可加权重多分担</text></svg>
- title: 健康检查
  desc: 周期探测后端，摘除故障节点，恢复后自动加回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="40" y="70" width="76" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="52" y="95" font-size="12">LB 转发</text><rect x="200" y="42" width="80" height="28" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="212" y="61" font-size="12">A 正常</text><rect x="200" y="110" width="80" height="28" rx="4" fill="#fee2e2" stroke="#ef4444"/><text x="212" y="129" font-size="12">B 故障</text><line x1="116" y1="82" x2="198" y2="58" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="116" y1="98" x2="198" y2="122" stroke="#ef4444" stroke-width="2"/><text x="130" y="150" font-size="12">探测失败即摘除，流量绕行</text></svg>
- title: 两级架构
  desc: 四层在前扛海量连接，七层在后做业务路由
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><circle cx="26" cy="90" r="12" fill="#dbeafe" stroke="#3b82f6"/><text x="14" y="118" font-size="12">用户</text><rect x="70" y="72" width="60" height="36" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="76" y="94" font-size="12">四层 LB</text><rect x="170" y="40" width="62" height="28" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="176" y="58" font-size="12">七层1</text><rect x="170" y="112" width="62" height="28" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="176" y="130" font-size="12">七层2</text><rect x="266" y="30" width="44" height="20" rx="3" fill="#dcfce7" stroke="#10b981"/><text x="270" y="45" font-size="12">机器</text><rect x="266" y="80" width="44" height="20" rx="3" fill="#dcfce7" stroke="#10b981"/><text x="270" y="95" font-size="12">机器</text><rect x="266" y="122" width="44" height="20" rx="3" fill="#dcfce7" stroke="#10b981"/><text x="270" y="137" font-size="12">机器</text><line x1="38" y1="90" x2="68" y2="90" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="130" y1="86" x2="168" y2="56" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="130" y1="94" x2="168" y2="124" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/></svg>
```

## 正文讲解

单机总有天花板：连接数、带宽、算力都有限。**负载均衡**（Load Balancing）的思路是把流量摊到一排机器上，对外仍表现为一个服务地址。而「摊」到哪一层、按什么规则摊，就分出了**四层与七层**两大流派。

**四层负载均衡**工作在传输层：它只看到 IP 报文和端口，不打开内容。收到连接后按算法挑一台后端，改写报文的目标地址（或做转发），原样送过去。因为不解析应用数据，处理极快、单机可扛百万级连接，代表如 LVS。代价是「看不懂业务」：没法按路径把 /api 和 /img 分到不同集群，也没法基于 Cookie 做会话保持。

**七层负载均衡**工作在应用层：它完整解析 HTTP，可以按域名、路径、请求头、Cookie 做精细路由，还能顺带做压缩、缓存、限流、统一鉴权，代表如 Nginx。代价是解析报文的开销大，单机吞吐远低于四层。

所以生产环境几乎都是**两级配合**：前面的四层 LB（集群部署）先按连接把海量流量分到多个七层网关，七层网关再按业务规则把请求分到后端服务。流量树一共三层枝干，每层只做自己擅长的事。

无论哪一层，都绕不开三件事。**分发算法**：轮询、加权轮询（机器配置不一时按权重分）、最少连接（把新请求给最闲的）、一致性哈希（同类请求固定落同一台，利于缓存）；**健康检查**：周期性探测后端，故障自动摘除、恢复自动加回，这是高可用的根基；**会话保持**：如果登录态存在单机内存里，轮询会让用户一会儿登录一会儿掉线，要么粘性会话、要么把状态外移让服务无状态化。

```quiz
- type: scenario
  scenario: |-
    某单体应用部署在两台服务器上，负载均衡使用轮询策略。
    用户登录后浏览几秒，页面偶尔跳回登录页；多刷新几次又能正常访问，随后又可能掉线。
    登录态的实现是：登录成功后把 Session 存在处理该请求的那台机器的内存里。
  question: 对该故障的解释与修复方向，哪个最准确？
  options:
    - 轮询把后续请求分到另一台机器，而 Session 在单机内存，应外移会话状态或做会话保持
    - 说明浏览器禁用了所有 Cookie，必须换浏览器
    - 说明 DNS 把域名解析错了，应更换 DNS 服务商
    - 说明 TCP 三次握手经常失败，应增加重试次数
  answer: 0
  explain: |-
    选项 0 正确：轮询让同一用户的请求交替落到两台机器，Session 只存在于其中一台的内存里，落到另一台就像没登录过。治本是把会话状态外移到集中存储（如 Redis）让服务无状态化，也可临时用粘性会话或七层 Cookie 保持。
    选项 1 错误：Cookie 完全被禁用时应当表现为始终无法登录，而不是「时好时坏」，与轮询节奏强相关的间歇性故障指向负载分配。
    选项 2 错误：无论解析到哪个 IP，最终都进入同一个负载均衡入口；DNS 解析错误通常导致整体不可用，而非登录态丢失。
    选项 3 错误：握手失败的表现是连接建立不起来、页面打不开，而不是「能访问但登录态时有时无」。
- type: design
  question: 请为日均千万次请求的图片下载服务设计接入层负载均衡方案。
  background: 图片为静态资源，单文件 50KB 到 5MB，读多写少；全国用户访问；后端有 40 台图片服务器；要求单机房故障时 5 分钟内恢复服务。
  rubric:
    - 能说明入口采用四层负载均衡扛连接量，并给出性能理由
    - 能说明四层之后再接七层网关按域名与路径路由的必要性
    - 能给出分发算法选型并结合读多写少场景说明理由（如加权轮询或一致性哈希）
    - 能设计健康检查机制，包含探测方式、间隔、失败阈值、摘除与恢复流程
    - 能说明后端服务无状态化的价值，或需要会话保持时的处理方式
    - 能给出单机房故障的切换手段（GSLB 或 DNS 切换）并考虑生效时间
    - 能指出 LB 自身需高可用（主备或多活），避免均衡器成为单点
    - 能讨论权衡，七层更灵活但更耗资源，需按量配置七层集群规模
  reference: |-
    参考思路，用户先经 GSLB 或智能 DNS 调度到就近机房；机房内入口部署四层 LB 集群（如 LVS 或云四层负载均衡，主备或多活），
    只按 IP 与端口把连接分发到后端多个七层网关集群；七层网关（如 Nginx）按域名与路径路由到图片服务集群，
    静态图片更适合前置 CDN，回源流量再进入该体系。
    分发算法选加权轮询即可满足同质机器，若节点有本地缓存则一致性哈希能提高缓存命中。
    健康检查用 HTTP 探测接口或 TCP 探活，间隔秒级，连续多次失败摘除，恢复后自动加回，摘除与恢复都要有告警。
    图片服务保持无状态，不依赖本机会话，扩缩容只需在 LB 后端列表增减节点。
    机房故障时靠 DNS 或 GSLB 把流量整体切到备份机房，需提前把 DNS TTL 调短到分钟级以内以满足 5 分钟恢复目标。
    权衡上，七层解析耗 CPU，网关数量要按峰值带宽与 QPS 压测决定；LB 自身必须冗余，任何一环的单点都会让整套设计失效。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><circle cx="24" cy="88" r="12" fill="#dbeafe" stroke="#3b82f6"/><text x="12" y="116" font-size="12">用户</text><rect x="66" y="70" width="58" height="34" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="70" y="92" font-size="12">四层 LB</text><rect x="164" y="36" width="56" height="24" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="168" y="53" font-size="12">七层 A</text><rect x="164" y="104" width="56" height="24" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="168" y="121" font-size="12">七层 B</text><rect x="252" y="30" width="56" height="22" rx="3" fill="#dcfce7" stroke="#10b981"/><text x="258" y="46" font-size="12">图片机群</text><rect x="252" y="70" width="56" height="22" rx="3" fill="#dcfce7" stroke="#10b981"/><text x="258" y="86" font-size="12">图片机群</text><rect x="252" y="110" width="56" height="22" rx="3" fill="#dcfce7" stroke="#10b981"/><text x="258" y="126" font-size="12">图片机群</text><line x1="36" y1="88" x2="64" y2="88" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="124" y1="82" x2="162" y2="52" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="124" y1="94" x2="162" y2="114" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="220" y1="48" x2="250" y2="44" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="220" y1="118" x2="250" y2="118" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="60" y="160" font-size="12">CDN 前置，回源进入该链路</text></svg>
```
