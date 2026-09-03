---
id: ai-agent-orch
title: Agent 编排、记忆与状态
module: 12-AI原生后端与2026趋势
level: L3
hot2026: true
oneLiner: 让模型带工具循环干长活：编排、记忆与状态是三根支柱
prerequisites: [ai-func-calling]
links:
  - id: ai-func-calling
    reason: 单次工具调用是 Agent 循环里的一个基本动作
  - id: ai-mcp
    reason: Agent 通过 MCP 等协议消费服务化的工具
interview:
  q: 设计一个长时运行的有状态 Agent 系统，你会怎么做？
  points: 状态外置到持久化存储并支持检查点恢复，进程重启不丢任务；记忆分短期（上下文窗口内）与长期（外置存储按需召回）；编排用状态机管理步骤转移与终止条件，而不是裸 while 循环；多 Agent 按职责拆分并定义消息协议；工具调用幂等可重试；设置步数、Token 成本与时间预算上限防失控；全程 trace 与工具审计
sources:
  - name: 牛客网·AI-Agent 面试题汇总（大模型篇）
    url: https://www.nowcoder.com/discuss/860538803759386624
  - name: LangChain 官方博客·LangChain 与 LangGraph 1.0
    url: https://www.langchain.com/blog/langchain-langgraph-1dot0
  - name: 美团技术团队官网
    url: https://tech.meituan.com/
  - name: InfoQ·中国软件技术发展洞察和趋势预测研究报告 2026
    url: https://www.infoq.cn/minibook/p1vg8jZCDe63u4WFq9NL
---

## 生活类比

把项目交给一个聪明的新实习生。Function Calling 相当于你递一张单子他办一件事；Agent 则是你交给他一个目标——「调研三家供应商并出对比报告」——他自己拆步骤、查资料、发邮件、反复修改，干上一天。你必须给他配四样东西：任务清单与流程规范（编排）、随身的进展笔记本（短期记忆）、可随时查阅的档案柜（长期记忆）、以及「每完成一步就在周报上打钩，下班前存档」（状态与检查点）——不然他摸鱼或者钻牛角尖你都无从知晓。

- 类比成立的地方：编排（先查什么再做什么）、记忆（笔记本加档案柜）、状态（干到哪一步了）恰好对应 Agent 的三要素；「卡住了先存档求助」对应检查点与人工介入。
- 类比失效的地方：真人实习生发现需求模糊会来问你，LLM Agent 会「自信地跑偏」——连续调用工具不收敛、预算烧穿也不停，所以步数与成本熔断必须做成硬性架构约束，而不是靠「他懂事」。

## 动画分镜

分镜展示一个长时任务 Agent 的运行全景：解析目标生成计划，状态机逐步推进并调用工具，过程中读写短期与长期记忆，每步落检查点；失败后从最近检查点恢复而不是从头再来；最后在预算内交付并结算。

```steps
- title: 目标解析
  desc: 模型把目标拆成带依赖的步骤计划
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="100" height="44" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="70" y="78" font-size="12" text-anchor="middle">「调研三家</text><text x="70" y="96" font-size="12" text-anchor="middle">供应商」</text><rect x="180" y="30" width="120" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="50" font-size="12" text-anchor="middle">1 搜索 2 汇总</text><rect x="180" y="70" width="120" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="90" font-size="12" text-anchor="middle">3 对比 4 报告</text><line x1="120" y1="82" x2="180" y2="55" stroke="#94a3b8" stroke-width="2"/><line x1="120" y1="82" x2="180" y2="85" stroke="#94a3b8" stroke-width="2"/></svg>
- title: 状态机推进
  desc: 每步转移显式定义，退出条件明确
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="90" r="20" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="50" y="95" font-size="12" text-anchor="middle">搜索</text><circle cx="160" cy="90" r="20" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="160" y="95" font-size="12" text-anchor="middle">汇总</text><circle cx="270" cy="90" r="20" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="270" y="95" font-size="12" text-anchor="middle">报告</text><line x1="70" y1="90" x2="140" y2="90" stroke="#94a3b8" stroke-width="2"/><polygon points="140,90 132,86 132,94" fill="#94a3b8"/><line x1="180" y1="90" x2="250" y2="90" stroke="#94a3b8" stroke-width="2"/><polygon points="250,90 242,86 242,94" fill="#94a3b8"/><text x="160" y="45" font-size="12" text-anchor="middle">每个节点可校验可重放</text><text x="160" y="145" font-size="12" text-anchor="middle">到报告节点即终止</text></svg>
- title: 调用工具
  desc: 按计划调用搜索与查询工具并记录
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="60" y="90" font-size="12" text-anchor="middle">Agent 循环</text><rect x="200" y="30" width="100" height="30" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="250" y="50" font-size="12" text-anchor="middle">search()</text><rect x="200" y="70" width="100" height="30" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="250" y="90" font-size="12" text-anchor="middle">query_db()</text><rect x="200" y="110" width="100" height="30" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="250" y="130" font-size="12" text-anchor="middle">send_mail()</text><line x1="100" y1="85" x2="200" y2="47" stroke="#94a3b8" stroke-width="2"/><line x1="100" y1="85" x2="200" y2="85" stroke="#94a3b8" stroke-width="2"/><line x1="100" y1="85" x2="200" y2="123" stroke="#94a3b8" stroke-width="2"/></svg>
- title: 读写记忆
  desc: 上下文放要点，结论沉淀进长期记忆库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="125" height="50" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="87" y="66" font-size="12" text-anchor="middle">短期记忆</text><text x="87" y="86" font-size="12" text-anchor="middle">当前对话上下文</text><rect x="175" y="45" width="120" height="50" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="235" y="66" font-size="12" text-anchor="middle">长期记忆</text><text x="235" y="86" font-size="12" text-anchor="middle">向量库按需召回</text><line x1="150" y1="70" x2="175" y2="70" stroke="#7c3aed" stroke-width="2"/><polygon points="175,70 167,66 167,74" fill="#7c3aed"/><text x="160" y="135" font-size="12" text-anchor="middle">窗口放不下就摘要压缩</text></svg>
- title: 检查点存档
  desc: 每步状态落库，中断可从最近一步恢复
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="90" r="14" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="50" y="95" font-size="12" text-anchor="middle">✓1</text><circle cx="120" cy="90" r="14" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="120" y="95" font-size="12" text-anchor="middle">✓2</text><circle cx="190" cy="90" r="14" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="190" y="95" font-size="12" text-anchor="middle">3…</text><rect x="235" y="65" width="70" height="50" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="270" y="86" font-size="12" text-anchor="middle">检查点</text><text x="270" y="104" font-size="12" text-anchor="middle">DB</text><line x1="204" y1="90" x2="235" y2="90" stroke="#94a3b8" stroke-width="2"/><text x="160" y="145" font-size="12" text-anchor="middle">重启后从第 3 步继续</text></svg>
- title: 预算熔断
  desc: 步数与成本超限即停，转人工接管
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="120" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="85" y="78" font-size="12" text-anchor="middle">步数 50/50</text><text x="85" y="100" font-size="12" text-anchor="middle">Token 超预算</text><rect x="205" y="65" width="90" height="40" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="250" y="82" font-size="12" text-anchor="middle">停止执行</text><text x="250" y="100" font-size="12" text-anchor="middle">转人工</text><line x1="145" y1="85" x2="205" y2="85" stroke="#ef4444" stroke-width="2"/><polygon points="205,85 197,81 197,89" fill="#ef4444"/><text x="160" y="150" font-size="12" text-anchor="middle">熔断是架构约束不是建议</text></svg>
```

## 正文讲解

Function Calling 回答「一步怎么做」，Agent 回答「一件事怎么干完」：围绕一个目标，模型自主地「规划—调工具—看结果—再规划」，循环多轮直到交付。这个循环把三个后端老问题带到了 LLM 场景——流程怎么编排、上下文怎么管理、断点怎么恢复。2026 年面试对 Agent 岗的考察已从「用过什么框架」深入到「状态机怎么设计、长任务怎么不丢」（牛客 Agent 面经的追问模式），InfoQ 2026 趋势报告也把 Agent Infra 列为竞争焦点。

编排：用状态机，别用裸循环。最朴素的 Agent 是 while 循环（有目标就继续调工具），但生产环境要求每一步可校验、可重放、可限流。把流程建模成显式的状态图（哪个节点、什么条件转移、何时终止），中断后才知道「死在哪一步」。LangGraph 是这条路线的代表：截至 2026-09，LangChain 与 LangGraph 1.0 已把图编排、标准化工具与中间件作为生产级 Agent 平台对外发布。多 Agent 是编排的延伸：按职责拆成检索员、写手、审核员，代价是通信协议与一致性复杂度，团队协作类任务（如美团实践的多 Agent 系统）才有必要上。

记忆：短期记忆就是上下文窗口，容量有限且每轮全量重算成本随长度增长，实践是保留关键消息、把旧对话摘要压缩；长期记忆外置到数据库或向量库，按当前任务相关性召回（「档案柜」），写入时要防污染——错误结论一旦沉淀会被反复引用。

状态与可靠性：任务状态（当前节点、中间产物、已花预算）必须外置到持久化存储，每步落检查点（Checkpoint），进程重启、模型超时后从最近检查点恢复；工具调用设计成幂等，重试才安全。最后两道硬约束：步数、Token 成本、时间预算的上限熔断，以及关键动作（发邮件、下订单）的人工审批节点。加上全程 trace 与工具调用审计（成本能归因到单个任务），这套系统才敢放到生产里过夜。

```quiz
- type: design
  question: 设计一个「长时运行的有状态 Agent」系统：给定一个目标（如「调研并生成报告，可能运行几十分钟」），要求进程重启不丢进度、成本可控、行为可审计。请给出整体架构与关键设计决策。
  background: |-
    面试真题背景：Agent 岗常要求候选人从零设计长时任务 Agent。考察点在于是否理解「LLM 循环」之外的后端工程约束：持久化、恢复、预算、幂等与可观测。
  rubric:
    - 用状态机或图定义步骤转移与终止条件，而不是裸 while 循环，能说明这样做的可校验与可重放收益
    - 任务状态与中间产物外置到持久化存储，每步落检查点，进程重启或模型超时后可从最近检查点恢复
    - 记忆分层：短期记忆在上下文窗口内管理（含摘要压缩），长期记忆外置到存储或向量库并按相关性召回，提到记忆污染防护
    - 工具调用做幂等设计与退避重试，说明状态可重放的前提是副作用可重复执行
    - 设置步数、Token 成本、时间三类预算上限，超限熔断降级或转人工，并说明这是架构硬约束
    - 高危操作（发邮件、支付、删除）设人工审批节点，工具按最小权限与白名单暴露
    - 全链路 trace、工具调用审计与成本归因，能定位单个任务的每一步决策
    - 给出关键权衡：如多 Agent 拆分与单 Agent 的复杂度取舍、检查点粒度与性能的取舍
  reference: |-
    参考架构：接入层（目标提交、任务查询）→ 编排层（状态机引擎：节点定义、转移条件、终止判定、检查点读写）→ 执行层（LLM 调用＋工具执行，工具经 MCP 或内部服务网关，幂等键防重复）→ 存储层（任务表、检查点表、长期记忆库）→ 治理层（预算计量与熔断、人工审批队列、trace 与审计日志）。
    关键决策示例：检查点在「每个节点完成后」落库（粒度权衡：过细拖慢执行、过粗丢进度）；恢复语义是「从最近完成节点重放」，要求节点副作用幂等；短期记忆采用「最近 N 轮原文＋更早内容摘要」；预算在编排层统一计量而非散落在提示词里；多 Agent 仅在职责边界清晰且可并行时引入，否则单 Agent 加清晰状态机更易维护。
- type: single
  question: 下列哪一项最能区分「Agent 系统」与「单次 Function Calling」？
  options:
    - Agent 使用的模型参数量更大
    - Agent 围绕目标自主多轮循环：规划、调用工具、根据结果再决策，并管理记忆与状态
    - Agent 必须使用流式输出
    - Agent 的提示词一定更长
  answer: 1
  explain: |-
    选项 A 错：模型大小不是边界，小模型驱动的 Agent 也是 Agent。
    选项 B 对：本质区别在「自主循环与任务级管理」——多轮规划与工具调用、记忆与状态管理、终止判定，都是单次调用没有的。
    选项 C 错：流式是用户体验层的选项，与是否是 Agent 无关。
    选项 D 错：提示词长度是手段不是定义，长提示词的单次调用仍不是 Agent。
- type: scenario
  scenario: |-
    你的数据分析 Agent 上线后出现两类事故：一是某任务连续调用搜索工具 200 多次仍不收敛，Token 花费是正常任务的 80 倍；二是编排服务发布重启后，正在运行的任务全部「失忆」，从第一步重跑，重复给用户发了多封邮件。
  question: 两类事故分别暴露了什么缺失？怎么改？
  options:
    - 模型太弱应换更大参数模型；重启是正常现象用户应理解
    - 缺预算与步数熔断（应设上限超限熔断转人工）；缺状态外置与检查点恢复（每步落库、重启从检查点续跑），且发邮件工具不幂等（应带幂等键防重复发送）
    - 应该禁止 Agent 使用循环，只允许单轮调用
    - 把超时时间调长就能同时解决两个问题
  answer: 1
  explain: |-
    选项 A 错：不收敛与失忆是架构缺陷，换模型与拉长超时都不触及根因。
    选项 B 对：事故一对应「无熔断」——步数、Token、时间预算是硬性架构约束，超限即停并转人工；事故二对应「状态在内存里」——任务状态与检查点必须外置持久化，恢复从检查点续跑；重复发邮件暴露工具非幂等，要引入幂等键让重放安全。
    选项 C 错：取消循环等于放弃 Agent 的自主性，退回 Function Calling，需求本身需要长任务。
    选项 D 错：超时调长只是让不收敛跑得更久、让重复发送来得更晚，两个问题都会恶化。
```
