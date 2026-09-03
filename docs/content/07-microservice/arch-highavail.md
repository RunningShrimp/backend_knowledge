---
id: arch-highavail
title: 高可用设计方法论
module: 07-微服务与架构设计
level: L3
hot2026: false
oneLiner: 通过冗余、隔离、降级与预案，把故障影响降到可接受
prerequisites: ["arch-circuit", "db-replication"]
links:
  - id: db-replication
    reason: 存储层冗余依赖主从复制机制
  - id: arch-circuit
    reason: 熔断降级是限制故障半径的核心手段
  - id: sec-release
    reason: 灰度发布把变更风险控制在错误预算内
interview:
  q: 高可用体系怎么设计？
  points: 消除单点、冗余多副本、故障自动转移；隔离限制爆炸半径；降级预案并定期演练；用可用性几个 9、RPO、RTO 度量，未演练过的预案等于没有预案
sources:
  - name: 美团技术团队（服务容错模式）
    url: https://tech.meituan.com/2016/11/11/service-fault-tolerant-pattern.html
  - name: 美团技术团队（孵化业务快速落地与优化）
    url: https://tech.meituan.com/2017/06/29/fuhua-haiwai.html
  - name: DTStack 技术博客
    url: https://www.dtstack.com/zh-cn/blogs/bbs-article-12846/
---

## 生活类比

城市供水系统。水厂不止一座互为备份（冗余），管网环状互联、断一段还能绕行（多路径），某段爆管只停一个片区（故障域隔离），停水期间启用应急送水车（降级预案），水利部门定期演练爆管抢修（预案演练）。

- 类比成立之处：不追求「永不断管」，而追求「任何一段出事，影响范围可控、恢复时间有数」，这正是高可用工程思维的内核。
- 类比失效之处：城市爆管以小时计且居民可储水缓冲，线上故障以分钟计且用户实时依赖、毫无缓冲；而且供水演练一年一两次已属不易，线上系统靠混沌工程可以天天演练——频率与手段完全不同。

## 动画分镜

一张链路图徐徐展开，一个红色节点被圈出标注「单点」；它旁边长出一模一样的影子节点（冗余），红叉亮起时箭头自动滑向影子（切换）；一面灰色防火墙把火光圈在左半屏（隔离）；右下角一个「降级」开关被按下，页面切换到简化版界面；最后日历上圈出「季度演练」。

```steps
- title: 找出单点
  desc: 画出全链路调用图，标出挂了就全站挂的节点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="75" width="60" height="30" rx="6" fill="#dbeafe"/><text x="28" y="95" font-size="12">接入</text><rect x="120" y="75" width="60" height="30" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="128" y="95" font-size="12">单 DB</text><rect x="225" y="75" width="60" height="30" rx="6" fill="#dcfce7"/><text x="233" y="95" font-size="12">服务</text><line x1="80" y1="90" x2="120" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="180" y1="90" x2="225" y2="90" stroke="#6b7280" stroke-width="2"/><text x="108" y="140" font-size="12" fill="#ef4444">它挂全站挂</text></svg>
- title: 冗余多副本
  desc: 实例多副本、存储主从，单点变多点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="90" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="56" y="62" font-size="12">主库</text><rect x="180" y="40" width="90" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="186" y="62" font-size="12">从库 1</text><rect x="180" y="100" width="90" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="186" y="122" font-size="12">从库 2</text><line x1="130" y1="57" x2="180" y2="57" stroke="#6b7280" stroke-width="2"/><line x1="130" y1="63" x2="180" y2="115" stroke="#6b7280" stroke-width="2"/><text x="66" y="160" font-size="12" fill="#6b7280">实例与副本成对出现</text></svg>
- title: 故障转移
  desc: 健康检查失联后自动切换，恢复时间就是 RTO
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="90" height="34" rx="6" fill="#e5e7eb" stroke="#9ca3af" stroke-dasharray="5 3"/><text x="40" y="82" font-size="12">主库宕机</text><rect x="190" y="60" width="90" height="34" rx="6" fill="#fef9c3" stroke="#eab308" stroke-width="2"/><text x="198" y="82" font-size="12">从库提升</text><line x1="120" y1="77" x2="190" y2="77" stroke="#eab308" stroke-width="2"/><text x="122" y="68" font-size="12" fill="#b45309">自动切换</text><text x="78" y="140" font-size="12" fill="#6b7280">失联检测后自动接管</text></svg>
- title: 隔离故障域
  desc: 机房、线程池、租户分级隔离，限制爆炸半径
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="120" height="90" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="38" y="85" font-size="12" fill="#b91c1c">故障域 A</text><rect x="175" y="45" width="120" height="90" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="188" y="85" font-size="12" fill="#166534">正常域 B</text><line x1="160" y1="35" x2="160" y2="145" stroke="#6b7280" stroke-width="3"/><text x="52" y="160" font-size="12" fill="#6b7280">分级隔离限制影响范围</text></svg>
- title: 降级预案
  desc: 关键路径准备兜底方案，故障时牺牲次要保核心
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="86" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="30" y="95" font-size="12">详情页</text><line x1="106" y1="80" x2="170" y2="80" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/><text x="108" y="72" font-size="12" fill="#ef4444">搜索挂</text><line x1="106" y1="104" x2="170" y2="104" stroke="#16a34a" stroke-width="2"/><rect x="170" y="56" width="110" height="30" rx="6" fill="#fee2e2"/><text x="180" y="76" font-size="12">实时搜索</text><rect x="170" y="96" width="110" height="30" rx="6" fill="#dcfce7"/><text x="180" y="116" font-size="12">缓存兜底</text></svg>
- title: 度量与演练
  desc: 可用性写成数字目标，用混沌工程验证预案
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="58" y="60" font-size="20" fill="#1d4ed8">99.99%</text><text x="58" y="82" font-size="12" fill="#6b7280">可用性目标可度量</text><rect x="58" y="100" width="200" height="34" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="76" y="122" font-size="12">混沌演练：主动注入故障</text></svg>
```

## 正文讲解

「系统挂了」是后端工程师最怕听到的四个字。高可用（High Availability，HA）设计的目标不是「永不故障」——硬件会坏、网络会断、人会犯错，故障是必然事件——而是让单点故障不演变为全局事故，并把恢复时间压到用户无感或可接受。业界用「几个 9」度量：99.9% 表示一年最多停机约 8.8 小时，99.99% 则是约 52 分钟。

方法论可以归纳为五层。第一层消灭单点（SPOF，Single Point of Failure）：画出全链路调用图，凡是「挂了就全站不可用」的节点都要冗余——多实例、多可用区、存储主从。第二层故障转移（Failover）：冗余只有在能自动切换时才有效，健康检查发现主节点失联后，备节点在秒级到分钟级内接管，这段恢复时间的目标就是 RTO（Recovery Time Objective）。第三层隔离爆炸半径：机房级、服务级（舱壁）、租户级的隔离，保证故障只烧掉一个隔间。第四层降级预案：大促前明确「如果搜索挂了，详情页展示缓存兜底」这类预案，并且真的演练。第五层度量与演练：混沌工程（Chaos Engineering）主动向系统注入故障，验证冗余与预案真的有效——没被演练过的预案等于没有预案。

存储层的高可用（主从复制、多活）在第 03 域已有展开，这里强调一条铁律：任何冗余方案都必须回答两个数字——RPO（灾难发生时最多丢多少数据）与 RTO（多久恢复）。答不出数字的高可用方案，只是愿望。

```quiz
- type: judge
  question: 只要把服务部署到两个机房做双活，就一定能保证任何灾难下都不丢失数据。
  answer: false
  explain: |-
    错误。是否丢数据取决于复制方式而非机房数量：主从异步复制下，主机房宕机瞬间尚未同步到备机房的写入会丢失，此时 RPO 大于 0；只有半同步或同步复制（并承受跨机房延迟）才能把 RPO 压到趋近 0。此外双活还面临脑裂与冲突数据合并问题，切换机制是否有效必须靠定期演练验证。正确表述是：双机房是必要条件，RPO 与 RTO 是否达标取决于复制协议、切换机制与演练结果。

- type: design
  question: 为「订单创建服务 + MySQL 存储」设计一套高可用方案，要求给出 RPO 与 RTO 目标，并说明每一层如何消除单点。
  background: 双机房部署；业务要求常态下已确认的订单不丢失（RPO 趋近 0），故障切换需在分钟级完成；下游还有支付与库存服务。
  rubric:
    - 接入层无单点：域名解析到双机房负载均衡，网关多实例跨机房部署
    - 服务层无状态多实例，至少分布在两个机房，任一机房可独立承载全量流量
    - 存储层采用主从复制并说明半同步如何把 RPO 压到趋近 0
    - 故障检测与自动切换机制明确：探活间隔、防脑裂仲裁（如第三方仲裁节点）、给出预计 RTO 数字
    - 依赖治理：对支付、库存等下游调用配置熔断降级与舱壁隔离，防止级联故障
    - 预案与演练：切换流程文档化，定期真实切流演练并记录实际 RTO
    - 与错误预算联动：可用性目标写成 SLO，故障消耗预算驱动改进优先级
    - 权衡说明：半同步带来的写延迟上升与数据安全之间的取舍，最好给出压测数据支撑
  reference: |-
    分层作答。接入层：DNS 智能解析到两个机房的负载均衡集群，网关双机房各部署多实例并互为热备。
    服务层：订单服务无状态化，每机房保留足以承载全量流量的实例数。
    存储层：MySQL 一主两从跨机房部署，使用半同步复制，写确认需要至少一个从库落盘应答，使 RPO 趋近 0；主机房故障时由仲裁服务确认主库失联后提升从库为新主，RTO 目标 3 分钟内，仲裁节点防止双主脑裂。
    应用层：对支付、库存配置熔断降级与独立线程池，避免下游故障级联；核心接口预设降级开关。
    运维层：切换 SOP 文档化，每季度真实切流演练并输出实际 RTO 与问题清单；可用性目标写成月度 SLO，与错误预算联动。
    权衡：半同步使写延迟增加约一个机房往返，同城低延时专线加压测通常可接受；若做跨城异地则需评估异步复制与业务补偿方案。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="25" width="135" height="130" rx="8" fill="#f8fafc" stroke="#94a3b8"/><text x="40" y="45" font-size="12" fill="#374151">机房 A</text><rect x="170" y="25" width="135" height="130" rx="8" fill="#f8fafc" stroke="#94a3b8"/><text x="195" y="45" font-size="12" fill="#374151">机房 B</text><rect x="30" y="58" width="105" height="26" rx="5" fill="#ede9fe"/><text x="42" y="76" font-size="12">网关 x2</text><rect x="185" y="58" width="105" height="26" rx="5" fill="#ede9fe"/><text x="197" y="76" font-size="12">网关 x2</text><rect x="30" y="96" width="105" height="26" rx="5" fill="#dbeafe"/><text x="40" y="114" font-size="12">订单服务 x3</text><rect x="185" y="96" width="105" height="26" rx="5" fill="#dbeafe"/><text x="195" y="114" font-size="12">订单服务 x3</text><rect x="30" y="128" width="105" height="22" rx="5" fill="#dcfce7"/><text x="44" y="144" font-size="12">MySQL 主</text><rect x="185" y="128" width="105" height="22" rx="5" fill="#fef3c7"/><text x="196" y="144" font-size="12">MySQL 从</text><line x1="135" y1="139" x2="185" y2="139" stroke="#16a34a" stroke-width="2"/><text x="128" y="170" font-size="12" fill="#16a34a">半同步复制</text></svg>
```
