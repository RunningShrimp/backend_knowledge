---
id: arch-tradeoff
title: 架构权衡与 ADR
module: 07-微服务与架构设计
level: L3
hot2026: false
oneLiner: 架构没有银弹，用 ADR 记录每个关键决策的取舍
prerequisites: ["arch-microservice"]
links:
  - id: arch-evolution
    reason: 架构演进本身就是一系列权衡决策
  - id: db-cap
    reason: CAP 是存储选型中最典型的权衡框架
  - id: arch-microservice
    reason: 拆与不拆是最常见的架构权衡之一
interview:
  q: 什么是 ADR？架构决策应该怎么做？
  points: ADR 记录背景、候选选项、决策与后果；康威定律指出组织结构影响架构；决策要区分可逆与不可逆，可逆的快速试错，不可逆的充分论证并留档
sources:
  - name: Martin Fowler
    url: https://martinfowler.com/bliki/MonolithFirst.html
  - name: 掘金
    url: https://juejin.cn/post/7539932143432138767
---

## 生活类比

买房决策。面积、通勤、学区、预算互相牵制，没有全优选项（权衡）；认真的人会列一张表，写清楚当时为什么选这套、放弃了哪些候选以及原因（ADR）；几年后搬家或朋友来请教时，有据可依。

- 类比成立之处：决策依赖当时的约束（预算、家庭阶段），约束变了结论就可以变——ADR 记录的是「当时的合理判断」而非永恒真理；把候选与理由写下来，才能复盘与传承。
- 类比失效之处：买房主要看个人偏好且不可逆，架构决策要同时考虑团队演进与业务变化；不少架构决策是可逆的，应该快速试错而不是像买房那样反复纠结半年。

## 动画分镜

一杆天平摆在画面中央，左右托盘分别写「性能」与「成本」，指针来回摆动；镜头拉远，天平旁出现两块候选方案告示牌；一只手把结论写进一页文档，文档盖上的不是「最终」而是「当前最佳判断」的章；末尾一个循环箭头绕文档一周，标注「新信号触发重评」。

```steps
- title: 面临取舍
  desc: 性能、成本、复杂度与工期无法同时最优
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="160" y1="40" x2="160" y2="90" stroke="#6b7280" stroke-width="3"/><line x1="70" y1="55" x2="250" y2="55" stroke="#6b7280" stroke-width="3"/><rect x="40" y="60" width="60" height="24" rx="6" fill="#dbeafe"/><text x="52" y="77" font-size="12">性能</text><rect x="220" y="45" width="60" height="24" rx="6" fill="#dcfce7"/><text x="232" y="62" font-size="12">成本</text><text x="74" y="140" font-size="12" fill="#6b7280">此消彼长没有全优解</text></svg>
- title: 列出候选
  desc: 至少给出两个方案，被否决的也要写明原因
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="120" height="50" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="75" font-size="12">方案 A</text><rect x="170" y="45" width="120" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="186" y="75" font-size="12">方案 B</text><text x="50" y="130" font-size="12" fill="#6b7280">至少两个候选含否决理由</text></svg>
- title: 评估约束
  desc: 团队能力、业务阶段与运维成本都要算账
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="35" y="40" width="250" height="100" rx="8" fill="#f3f4f6" stroke="#6b7280"/><text x="55" y="68" font-size="12">团队能力 / 业务阶段</text><text x="55" y="94" font-size="12">运维成本 / 演进空间</text><text x="55" y="120" font-size="12" fill="#6b7280">约束决定取舍的权重</text></svg>
- title: 记录 ADR
  desc: 背景、候选、决策、后果一页写清并存档
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="35" width="180" height="110" rx="8" fill="#fffbeb" stroke="#f59e0b" stroke-width="2"/><text x="90" y="65" font-size="12">背景 / 候选 / 决策</text><text x="90" y="90" font-size="12">后果 / 重新评估条件</text><text x="86" y="120" font-size="12" fill="#b45309">一页纸存档可追溯</text></svg>
- title: 区分可逆性
  desc: 可逆决策快速试错，不可逆决策充分论证
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="50" width="125" height="60" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="35" y="75" font-size="12">可逆：快速试错</text><text x="35" y="95" font-size="12" fill="#166534">选型、命名</text><rect x="170" y="50" width="125" height="60" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="180" y="75" font-size="12">不可逆：充分论证</text><text x="180" y="95" font-size="12" fill="#b91c1c">分片键、对外契约</text></svg>
- title: 复盘演进
  desc: 新信号出现时依据 ADR 重新评估决策
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><path d="M 160 50 A 45 45 0 1 1 115 95" fill="none" stroke="#3b82f6" stroke-width="3"/><polygon points="115,95 106,79 126,82" fill="#3b82f6"/><text x="118" y="100" font-size="12" fill="#374151">新信号出现</text><text x="86" y="145" font-size="12" fill="#6b7280">依据 ADR 重新评估决策</text></svg>
```

## 正文讲解

「我们该用微服务还是单体？」「该选 MySQL 还是 MongoDB？」——新手期待一个标准答案，资深工程师却总会反问：你的团队多大？流量多少？团队能驾驭什么？这不是敷衍，而是架构设计的本质：架构决策几乎没有全优解，只有基于约束的取舍（Trade-off），而成熟的工程组织会把取舍过程记录下来。

架构决策记录（ADR，Architecture Decision Record）就是这样一份轻量文档，通常一页纸，包含四要素：背景（为什么现在要做这个决策）、候选选项（至少两个，被否决的也要写明原因）、决策（选了什么）、后果（这个选择带来哪些收益与代价、什么信号出现时应该重新评估）。它解决的是「半年后没人记得当时为什么这么选」的问题——新人不必考古，复盘时有据可查，推翻旧决策也有明确的出发点。

做决策还有两个实用心法。其一是可逆性分级：可逆的决策（选个消息队列、起个服务名）应当快速试错，不必争论太久；不可逆的决策（数据库分片键、对外 API 契约）才值得反复论证——把争论的火力对准真正昂贵的决定。其二是康威定律（Conway's Law）：系统结构会趋同于组织的沟通结构，五人团队照搬大厂的百人微服务矩阵，通常是灾难的开始。好的架构决策永远把「我们是谁」当作与「业务是什么」同等级的输入。

截至 2026-09：「微服务不是银弹」仍在被反复验证——「Monolith First」回潮，社区广泛讨论 Amazon Prime Video 把微服务/Serverless 架构回退为单体以大幅降本的案例，说明拆与不拆始终要回到团队与业务约束上做权衡，而非追随潮流。

```quiz
- type: single
  question: 关于 ADR（Architecture Decision Record），下列说法正确的是？
  options:
    - ADR 是形式主义文档，对工程实践没有实际影响
    - ADR 记录决策背景、被否决的选项与后果，帮助后人理解「为什么这么做」
    - 一次决策记录之后永久不可更改
    - ADR 只记录成功上线的技术选型，失败的尝试不必记录
  answer: 1
  explain: |-
    选项一错误：ADR 解决决策不可追溯、反复重吵的问题，是工程组织沉淀判断力的核心手段，绝非形式主义。
    选项二正确：背景、候选（含否决原因）、决策、后果四要素让半年后的新人不必考古，也让推翻旧决策有明确的出发点。
    选项三错误：ADR 记录的是「当时的合理判断」，约束变化后可以推翻并新增一条 ADR 引用旧条目，决策是演进的不是永恒的。
    选项四错误：被否决方案与失败尝试恰恰是最有价值的部分，它们能防止团队日后踩同一个坑。

- type: design
  question: 你们是 5 人团队、MVP 阶段、融资尚未确定的初创项目，CEO 要求「直接上微服务，显得技术先进」。请写一份 ADR 陈述你的建议与理由。
  background: 产品方向每两周一变，当前日活约五千，单人部署全量代码只需 5 分钟，团队没有任何 Kubernetes 与服务治理经验。
  rubric:
    - 陈述背景与约束：团队规模、业务不确定性、交付压力与当前部署成本
    - 列出至少两个候选方案（如模块化单体与直接微服务），不偏废任何一方
    - 对每个方案分析收益与代价：部署、调试、人力、发布频率等维度
    - 给出明确决策及理由，而不是「两者结合、看情况」式的含糊表达
    - 体现康威定律意识：5 人团队维护几十个服务的人力与运维成本
    - 说明后果与触发条件：写明什么信号出现时（团队扩到多少人、哪个域独立迭代）再拆分
    - 记录被否决方案的主要原因，便于日后业务变化时重启评估
    - 说明决策的可逆性与迁移成本评估，如保留模块边界以降低未来拆分成本
  reference: |-
    ADR 示例结构。背景：5 人团队、MVP 阶段、需求两周一变、当前单体部署 5 分钟、无服务治理经验。
    候选一：直接微服务——收益是组织先进性与独立扩容；代价是服务发现、网关、链路追踪、分布式事务等治理成本，需要至少 2 人专职运维，对 5 人团队意味着研发效率下降一半以上，且业务边界未稳，拆错返工成本极高。
    候选二：模块化单体——以严格的模块边界与接口约束组织代码，部署与调试成本最低，交付最快。
    决策：选择模块化单体，坚持模块间只经接口通信、数据库 schema 按模块划分所有权，为将来拆分预留缝线。
    后果与触发条件：当团队超过 15 人且出现两个以上需要独立发布节奏的域，或某模块的扩容需求与其他模块显著冲突时，重启拆分评估。
    否决理由存档：微服务方案被否的主因是组织规模不匹配康威定律，而非技术不可行；届时可引用本条重新评估。
```
