---
id: arch-slo
title: SLO 与错误预算
module: 07-微服务与架构设计
level: L3
hot2026: false
oneLiner: 用可度量的可靠性目标与错误预算平衡稳定与迭代
prerequisites: ["arch-observability"]
links:
  - id: arch-observability
    reason: SLI 的数据来自指标体系
  - id: arch-highavail
    reason: 错误预算是高可用方法论中的决策货币
  - id: sec-release
    reason: 预算耗尽时应收紧灰度发布节奏
interview:
  q: SLI、SLO 与错误预算是什么关系？
  points: SLI 是从指标提炼的服务质量度量，SLO 是对其设定的目标值；错误预算等于 1 减 SLO，是允许失败的额度；预算驱动发布节奏、告警与优先级决策
sources:
  - name: 美团技术团队（孵化业务快速落地与优化）
    url: https://tech.meituan.com/2017/06/29/fuhua-haiwai.html
  - name: 阿里云开发者社区
    url: https://developer.aliyun.com/article/1739884
---

## 生活类比

外卖平台的「30 分钟必达」承诺。承诺本身像 SLO：可量化、可考核；每一单的实际送达时间是 SLI 数据；平台允许 1% 的订单超时，这 1% 就是错误预算——预算充足时骑手可以冒险抄近路提速度，预算快花完就老老实实走大路。

- 类比成立之处：把模糊的「要快」变成可计算的额度，用额度决定激进与保守，这正是错误预算的精髓；预算花完自动收紧策略，也和工程上的冻结发布一致。
- 类比失效之处：外卖超时主要是体验损失，系统可靠性预算花完意味着真实的事故与资损；而且「30 分钟必达」是对用户的硬承诺（对应 SLA），工程团队的 SLO 通常要定得比对外的 SLA 更严格，留出缓冲。

## 动画分镜

一块仪表盘亮起：第一格写下统计口径，第二格弹出大大的 99.9%，第三格一条横带被划分出一小段红色额度；随着时间推进红色额度被故障一块块啃掉；额度见底时，屏幕上「发布」按钮变灰，「修复」按钮亮起。

```steps
- title: 选定 SLI
  desc: 定义成功率与延迟的统计口径并写成文档
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="260" height="36" rx="8" fill="#f3f4f6" stroke="#6b7280"/><text x="42" y="74" font-size="12">成功且 P99 达标的请求占比</text><text x="30" y="130" font-size="12" fill="#6b7280">统计口径要白纸黑字写清楚</text></svg>
- title: 设定 SLO
  desc: 核心链路给出有依据的目标值而非拍脑袋
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="45" width="140" height="70" rx="10" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="118" y="92" font-size="26" fill="#1d4ed8">99.9%</text><text x="96" y="150" font-size="12" fill="#6b7280">月度可用性目标</text></svg>
- title: 算错误预算
  desc: 30 天月度 99.9% 对应约 43 分钟失败额度
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="60" y="55" font-size="13" fill="#374151">30 天共 43200 分钟</text><rect x="40" y="75" width="240" height="26" rx="6" fill="#dcfce7" stroke="#16a34a"/><rect x="246" y="75" width="34" height="26" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="72" y="94" font-size="12" fill="#166534">正常额度</text><text x="88" y="130" font-size="12" fill="#ef4444">错误预算约 43 分钟</text></svg>
- title: 预算驱动决策
  desc: 预算富余加快迭代，耗尽则冻结非紧急变更
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="110" height="50" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="52" y="85" font-size="12">预算充足 快发</text><rect x="180" y="55" width="110" height="50" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="192" y="85" font-size="12">预算耗尽 冻结</text><line x1="165" y1="45" x2="165" y2="120" stroke="#9ca3af" stroke-dasharray="5 4"/><text x="66" y="140" font-size="12" fill="#6b7280">用剩余额度决定发布节奏</text></svg>
- title: 按消耗速率告警
  desc: 预算烧得太快时立即介入而不是等月底
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="40,130 90,125 130,120 160,100 190,60 220,40" fill="none" stroke="#ef4444" stroke-width="2"/><line x1="40" y1="80" x2="280" y2="80" stroke="#f59e0b" stroke-dasharray="5 4"/><text x="226" y="74" font-size="12" fill="#f59e0b">告警线</text><text x="40" y="160" font-size="12" fill="#6b7280">预算烧得太快立即介入</text></svg>
```

## 正文讲解

系统上线只是开始，用户关心的是一个更朴素的问题：它到底有多可靠？直觉式的回答「我们尽力保证稳定」无法被验证、也无法被反驳。SRE（Site Reliability Engineering，站点可靠性工程）给出的方案是把可靠性变成可以被度量和谈判的数字，这就是 SLI、SLO 与错误预算的三层结构。

SLI（Service Level Indicator，服务等级指标）是从指标体系提炼出的服务质量度量，比如「非 5xx 且 P99 延迟小于 800ms 的请求占比」。注意口径必须白纸黑字：探活流量算不算、慢请求算不算失败，都要写清楚，否则相关方永远吵不出结果。SLO（Service Level Objective，服务等级目标）是给 SLI 定的目标值，如月度 99.9%。而错误预算（Error Budget）= 1 − SLO，是这份契约里最妙的部分：99.9% 意味着一个月允许约 43 分钟的失败额度。

错误预算的精髓是把「稳定与迭代」的争论变成算术。预算充足，团队可以加快发布、承担实验性变更——那是创新的本钱；预算快速烧穿，触发燃烧率告警，冻结非紧急发布，全员优先修复可靠性。产品与工程不再互相指责，而是共同盯着同一个仪表盘做决策。

实践中有两个常见的坑：SLO 定得过高（张口就是 99.99%）会让预算形同虚设、迭代被窒息；只定目标却不定义「预算耗尽后做什么」，整套契约就沦为装饰。SLO 的价值不在数字本身，而在它驱动的决策。

```quiz
- type: single
  question: 某服务 SLO 为月度可用性 99.9%，按 30 天计算，当月的错误预算折合多少分钟？
  options:
    - 4.32 分钟
    - 43.2 分钟
    - 432 分钟
    - 43.2 秒
  answer: 1
  explain: |-
    计算过程：30 天共 30 × 24 × 60 = 43200 分钟，错误预算 = 43200 × (1 − 99.9%) = 43200 × 0.1% = 43.2 分钟。
    选项一错误：4.32 分钟是 99.99% 目标对应的预算，高了一个 9。
    选项二正确：43.2 分钟，即每月允许约 43 分钟的不可用额度。
    选项三错误：432 分钟对应 99% 的目标，低了一个 9，核心服务一般不会接受每月 7 小时多的不可用。
    选项四错误：单位错误，43.2 秒连一个 9 都不到，量级完全不对。

- type: design
  question: 为核心「下单 API」设计一套 SLO 与错误预算治理方案，并说明预算将如何影响发布与告警决策。
  background: 电商核心链路，日均千万订单，团队每周两次发布，最近一个月发生两次故障，业务与 SRE 在可用性目标和迭代速度上争执不下。
  rubric:
    - 明确 SLI 统计口径：如「非 5xx 且 P99 延迟达标（如 800ms 内）的请求占比」，说明统计窗口与排除规则（如探活流量）
    - SLO 取值有依据：核心交易链路建议 99.95% 至 99.99% 区间，结合历史故障数据与用户影响论证，而非拍脑袋
    - 换算错误预算：给出月度可失败时长或可失败请求数的具体数字
    - 基于预算消耗速率设计多窗口告警：如 1 小时消耗 2% 预算、6 小时消耗 5% 预算即告警
    - 定义预算耗尽后的动作：冻结非紧急发布，只允许修复与回滚类变更，复盘优先
    - 定义预算富余时的动作：允许加快灰度节奏或承担一定实验性变更
    - 考虑上下游传导：依赖的网关、数据库 SLO 影响本服务可达目标，需要与依赖方对齐
    - 说明权衡：SLO 过高抑制迭代且成本陡增，过低失去用户信任，预算机制的本质是给稳定与速度之争一个量化裁判
  reference: |-
    先与业务对齐「什么算失败」：以下单 API 为例，失败不仅指 5xx，超时与超慢请求也应计入，口径写成 SLI 文档并双方签字。
    取历史 90 天数据计算当前真实水平，SLO 设在「略高于现状、可达但需努力」的位置，如现状 99.93% 则定 99.95%。
    月度错误预算 = 43200 分钟 × 0.05% = 21.6 分钟，或换算为日均千万请求下的可失败请求数。
    配置多窗口燃烧率告警（如 1 小时烧 2% 与 6 小时烧 5% 双条件），在预算快速流失时提前介入。
    治理规则写入团队章程：预算剩余低于 25% 时只允许修复与回滚类变更；耗尽即冻结非紧急发布并复盘。
    每月回顾预算消耗来源，把「变更引发」与「容量引发」分类统计，针对性改进。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="40" y="35" font-size="12" fill="#374151">错误预算燃尽示意</text><line x1="40" y1="140" x2="290" y2="140" stroke="#6b7280" stroke-width="2"/><line x1="40" y1="50" x2="40" y2="140" stroke="#6b7280" stroke-width="2"/><rect x="50" y="70" width="90" height="60" rx="4" fill="#dcfce7"/><rect x="140" y="95" width="60" height="35" rx="4" fill="#fef3c7"/><rect x="200" y="120" width="80" height="10" rx="4" fill="#fee2e2"/><text x="52" y="64" font-size="12" fill="#16a34a">预算充足</text><text x="142" y="90" font-size="12" fill="#b45309">收紧发布</text><text x="198" y="115" font-size="12" fill="#ef4444">冻结修复</text></svg>
```
