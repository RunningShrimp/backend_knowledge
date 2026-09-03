---
id: sec-capacity
title: 容量规划与压测
module: 08-安全与稳定性
level: L3
hot2026: false
oneLiner: 用峰值流量倒推资源水位，压测验证上限并留出冗余
prerequisites: ["arch-ratelimit"]
links:
  - id: arch-ratelimit
    reason: 限流是容量耗尽时保护系统的最后闸门
  - id: sec-oncall
    reason: 容量不足引发的故障要进入应急与复盘流程
  - id: cache-why
    reason: 扩容前先看热点读能否用缓存卸载降低容量需求
interview:
  q: 大促前如何做容量规划？
  points: 从业务指标推峰值 QPS；按单机压测上限与水位目标计算实例数并留冗余；全链路压测找瓶颈；预设限流降级扩容预案
sources:
  - name: 阿里云开发者：独家揭秘——阿里怎么做双 11 全链路压测？
    url: https://developer.aliyun.com/article/723177
  - name: 阿里云：企业级高可用架构解决方案
    url: https://developer.aliyun.com/solution/ehasl/index
---

## 生活类比

春运铁路调度：先预测客流（业务增长预估），再决定加开多少列车（**容量计算**），发车前空载试跑一遍线路（**压测**），售票超员时果断停售（**限流保护**）。四个环节一环扣一环，缺了预测是拍脑袋，缺了试跑是拿乘客冒险。

类比成立之处：都是「预测、扩容、验证、兜底」的容量管理闭环，且都强调按峰值而非均值准备。类比失效之处：铁路运力调整周期以月计，而云上资源可以分钟级弹性伸缩；另外软件系统的瓶颈经常出现在完全没料到的环节（连接池、锁、下游依赖），所以必须**全链路**压测，而铁路线路的薄弱点是直观可见的。

## 动画分镜

左侧是不断上涨的流量预估曲线，中间经过「单机压测上限」的标尺换算，向右输出一排服务实例方块，方块上方悬浮 60% 水位线标记；随后全链路压测的机器人流量涌入，某个中间件方块率先变红（瓶颈被定位）；最后三张预案卡片依次亮起——限流、降级、扩容。

```steps
- title: 预估峰值
  desc: 从业务量与增长倍数推算峰值 QPS
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="40,130 90,120 140,100 190,70 240,40" fill="none" stroke="#3b82f6"/><text x="60" y="155" font-size="12">日常流量</text><text x="180" y="32" font-size="12">大促峰值预估</text><line x1="240" y1="40" x2="240" y2="140" stroke="#ef4444"/><text x="246" y="140" font-size="12">5 倍</text></svg>
- title: 单机摸底
  desc: 压测得到单实例的 QPS 上限与延迟
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="50" width="90" height="56" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="76" y="84" font-size="12">单实例压测</text><rect x="190" y="50" width="100" height="56" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="202" y="74" font-size="12">上限 800 QPS</text><text x="202" y="94" font-size="12">P99 50ms</text><line x1="150" y1="78" x2="190" y2="78" stroke="#64748b"/></svg>
- title: 计算容量
  desc: 按水位目标换算实例数并留出冗余
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="34" height="44" rx="6" fill="#dcfce7" stroke="#22c55e"/><rect x="82" y="60" width="34" height="44" rx="6" fill="#dcfce7" stroke="#22c55e"/><rect x="124" y="60" width="34" height="44" rx="6" fill="#dcfce7" stroke="#22c55e"/><text x="42" y="126" font-size="12">10000 ÷ 480 ≈ 21 台</text><rect x="178" y="60" width="34" height="44" rx="6" fill="#fef9c3" stroke="#eab308"/><text x="180" y="126" font-size="12">再留冗余</text><line x1="168" y1="82" x2="178" y2="82" stroke="#64748b"/></svg>
- title: 全链路压测
  desc: 模拟真实流量找整条链路的瓶颈
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="70" width="70" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="42" y="95" font-size="12">压测流量</text><rect x="130" y="70" width="60" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="144" y="95" font-size="12">网关</text><rect x="220" y="70" width="70" height="40" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="232" y="95" font-size="12">瓶颈</text><line x1="100" y1="90" x2="130" y2="90" stroke="#64748b"/><line x1="190" y1="90" x2="220" y2="90" stroke="#64748b"/></svg>
- title: 预案兜底
  desc: 限流降级与自动扩容预案提前就位
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="80" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="46" y="75" font-size="12">限流预案</text><rect x="120" y="50" width="80" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="136" y="75" font-size="12">降级预案</text><rect x="210" y="50" width="80" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="226" y="75" font-size="12">扩容预案</text><rect x="90" y="112" width="140" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="106" y="135" font-size="12">触发条件与责任人</text><line x1="70" y1="90" x2="120" y2="112" stroke="#64748b"/><line x1="250" y1="90" x2="200" y2="112" stroke="#64748b"/></svg>
```

## 正文讲解

每年大促零点，流量洪峰会瞬间冲到日常的五倍十倍。容量规划要回答的问题只有一个：**需要多少台机器，才能让峰值水位停在安全线以下？**

推导链条是清晰的。第一步**推峰值**：从历史流量、活动玩法、增长目标估算峰值 QPS，比如日常峰值 2000、大促按 5 倍估就是 10000。第二步**测单机**：对单个实例压测，拿到它的 QPS 上限与对应的延迟，比如 800 QPS 时 P99 是 50ms。第三步**算规模**：不能按 100% 水位规划——高水位下延迟陡增、毫无抗抖动余量，行业惯例是稳态水位不超过 60%，即单实例按 480 QPS 计，10000 ÷ 480 ≈ 21 台，再按 N+1 预留容错冗余。

有了数字还不够，必须**验证**。单服务压测通过不代表全链路能扛——瓶颈常藏在连接池、分布式锁、下游弱依赖这些意外位置，所以要模拟真实流量做**全链路压测**：影子表隔离数据、从边缘入口灌压、逐级加压观察 QPS、P99、错误率与资源水位的拐点。

最后是**预案**：一旦真实流量超过预估，限流挡住超量请求、非核心功能降级、自动扩容顶上。容量规划的完整闭环是「预估、计算、压测、预案、复盘」，每一年的峰值数据都是下一年规划的输入。

```quiz
- type: design
  question: 为大促零点峰值给订单服务做一次完整的容量规划方案
  background: |-
    日常峰值流量 2000 QPS，大促预估增长到 5 倍。
    单实例压测上限 800 QPS（对应 P99 延迟 50ms）。
    要求稳态水位不超过 60%，并考虑容错冗余。
  rubric:
    - 能从业务量正确推算峰值 QPS（2000 乘 5 得 10000）
    - 能按水位目标换算单实例可用容量（800 乘 60% 得 480）
    - 能算出所需实例数（10000 除以 480 约等于 21，向上取整）并说明取整理由
    - 考虑容错冗余，如 N 加 1 或额外预留一台
    - 给出全链路压测方案，覆盖网关、服务、缓存、数据库整条链路而非只压单服务
    - 压测有完整的观察指标（QPS、P99、错误率、CPU 与内存水位）且数据隔离不污染生产
    - 给出超容量时的限流与降级预案，明确触发条件
    - 说明扩容触发条件与事后复盘机制，把峰值数据沉淀为下次输入
  reference: |-
    推导顺序：先按业务增长估出峰值 10000 QPS；单实例压测上限 800 QPS，但按 60% 水位规划，
    单实例可用 480 QPS；10000 除以 480 约等于 20.8，向上取整 21 台，再加 1 台容错冗余，规划 22 台。
    验证环节：搭全链路压测，影子流量从网关灌入，逐级加压，观察 QPS、P99、错误率与资源水位四个拐点，
    重点排查连接池、缓存命中率、下游依赖等非直观瓶颈；压测数据全部走影子表隔离。
    预案环节：设定三级触发——水位超过 70% 自动扩容，超过 85% 对非核心接口降级，QPS 超过系统上限
    由网关限流兜底；每个预案明确触发阈值、执行动作与责任人。
    收尾：大促后复盘实际峰值与预估的偏差，校准下一年规划。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="76" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="32" y="70" font-size="12">预估峰值</text><text x="32" y="88" font-size="12">10000 QPS</text><rect x="122" y="50" width="76" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="134" y="70" font-size="12">全链路压测</text><text x="134" y="88" font-size="12">找瓶颈</text><rect x="224" y="50" width="76" height="44" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="236" y="70" font-size="12">22 台实例</text><text x="236" y="88" font-size="12">水位 60%</text><line x1="96" y1="72" x2="122" y2="72" stroke="#64748b"/><line x1="198" y1="72" x2="224" y2="72" stroke="#64748b"/><rect x="90" y="118" width="140" height="34" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="104" y="140" font-size="12">限流 降级 扩容预案</text><line x1="160" y1="94" x2="160" y2="118" stroke="#64748b"/></svg>
- type: single
  question: 关于压力测试，下列说法正确的是？
  options:
    - 压出的 QPS 越高说明系统越好，错误率可以不看
    - 应逐步加压，同时观察 P99 延迟与错误率的拐点来确定容量上限
    - 直接在生产环境高峰期压测，数据最真实且没有风险
    - 单机压测结果乘以实例数就是全链路的真实容量
  answer: 1
  explain: |-
    选项 1 正确：逐步加压找到「延迟陡增、错误率抬头」的拐点，才是该实例的真实安全上限，这也是水位规划的数据来源。
    选项 0 错误：以牺牲正确性换吞吐毫无意义，错误率是压测的一票否决指标。
    选项 2 错误：生产高峰压测可能触发真实故障；压测应在压测环境或生产低峰用隔离流量进行。
    选项 3 错误：全链路容量受最薄弱环节制约，还受共享资源与下游依赖影响，简单相乘会严重高估。
```
