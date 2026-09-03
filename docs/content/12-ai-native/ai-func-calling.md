---
id: ai-func-calling
title: Function Calling 原理
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 模型不执行函数，只输出调用意图，由你的后端执行
prerequisites: []
links:
  - id: ai-mcp
    reason: MCP 把工具定义与执行标准化成协议层，与 Function Calling 互补
  - id: ai-agent-orch
    reason: 单次工具调用升级为循环规划就是 Agent 编排
interview:
  q: Function Call 是怎么训练的？调用循环怎么设计？
  points: 模型用工具调用轨迹数据微调，学会在合适时机输出结构化 tool_calls（社区观察）；后端在请求中声明工具的名称、描述与 JSON Schema 参数；模型返回工具名加参数的调用意图而非执行结果；后端校验参数、执行函数、把结果回传模型继续生成；循环往复直到模型产出最终回答；参数要按 Schema 严格校验防幻觉
sources:
  - name: OpenAI·Function Calling 官方指南
    url: https://developers.openai.com/api/docs/guides/function-calling
  - name: 牛客网·大模型应用面经合集（字节）
    url: https://www.nowcoder.com/feed/main/detail/0503d45073494879bbe91f5fccd6efbe
  - name: MCP 官方规范（2025-06-18 版）
    url: https://modelcontextprotocol.io/specification/2025-06-18
---

## 生活类比

会填「采购单」的助理。你对助理（大模型）说「帮我订明天去上海的机票」。助理自己不会订票——他没有支付权限，也不会真的连上航司系统；他做的是填一张标准格式的采购单：事由（工具名）「订机票」、明细（参数）「出发地北京、时间明天」。真正的执行者是手里有权限和系统的行政（你的后端）：核对单据、下单出票，再把结果抄报给助理，助理据此整理出最终答复转告你。

- 类比成立的地方：「意图理解在模型、执行与权限在后端」的职责分离，正是 Function Calling 的安全与工程价值；采购单的固定格式对应 JSON Schema 约束的结构化输出。
- 类比失效的地方：真人助理发现单据有疑问会主动追问，而模型可能一本正经地编造不存在的参数值（幻觉），后端必须像验收员一样按 Schema 逐项校验；另外模型不是「调用 API」，而是「生成一段表示要调用 API 的文本」，执行永远发生在你的代码里。

## 动画分镜

分镜完整走一遍调用循环：后端把工具清单（JSON Schema）随问题一起发给模型；模型判断需要查天气，返回 tool_calls 结构化调用意图；后端按 Schema 校验参数后执行真实函数；执行结果作为消息回传；模型综合结果生成面向用户的最终回答。

```steps
- title: 声明工具
  desc: 后端随请求发送工具名、描述与参数 Schema
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="260" height="90" rx="8" fill="#0f172a"/><text x="45" y="65" font-size="12" fill="#e2e8f0">tools: [{</text><text x="45" y="86" font-size="12" fill="#93c5fd">name: "get_weather",</text><text x="45" y="107" font-size="12" fill="#93c5fd">params: {city: string} }]</text><text x="160" y="155" font-size="12" text-anchor="middle">描述写得越清楚，模型用得越准</text></svg>
- title: 模型出意图
  desc: 模型不执行，返回结构化 tool_calls
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="260" height="90" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="45" y="65" font-size="12">tool_calls: [{</text><text x="45" y="86" font-size="12">name: "get_weather",</text><text x="45" y="107" font-size="12">args: {city: "北京"} }]</text><text x="160" y="155" font-size="12" text-anchor="middle">这是「要调用的意图」不是结果</text></svg>
- title: 后端校验执行
  desc: 按 Schema 校验参数后调用真实函数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="90" height="44" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="65" y="74" font-size="12" text-anchor="middle">Schema 校验</text><text x="65" y="92" font-size="12" text-anchor="middle">city 必填？</text><rect x="210" y="55" width="90" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="255" y="74" font-size="12" text-anchor="middle">执行函数</text><text x="255" y="92" font-size="12" text-anchor="middle">get_weather</text><line x1="110" y1="77" x2="210" y2="77" stroke="#22c55e" stroke-width="2"/><polygon points="210,77 202,73 202,81" fill="#22c55e"/><text x="160" y="140" font-size="12" text-anchor="middle">非法参数直接拒绝执行</text></svg>
- title: 结果回传
  desc: 函数结果作为 tool 消息追加到对话
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="260" height="80" rx="8" fill="#0f172a"/><text x="45" y="70" font-size="12" fill="#e2e8f0">messages: [...原对话,</text><text x="45" y="92" font-size="12" fill="#86efac">{role: "tool", content: "晴 25°C"}]</text><text x="45" y="115" font-size="12" fill="#e2e8f0">再次请求模型</text><text x="160" y="155" font-size="12" text-anchor="middle">结果与上下文一起重新送入模型</text></svg>
- title: 生成最终回答
  desc: 模型综合结果用自然语言答复用户
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="60" y="90" font-size="12" text-anchor="middle">模型</text><rect x="210" y="65" width="90" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="255" y="82" font-size="12" text-anchor="middle">「北京今天</text><text x="255" y="98" font-size="12" text-anchor="middle">晴，25°C」</text><line x1="100" y1="85" x2="210" y2="85" stroke="#0284c7" stroke-width="2"/><polygon points="210,85 202,81 202,89" fill="#0284c7"/><text x="160" y="45" font-size="12" text-anchor="middle">不需要工具时直接回答，循环结束</text></svg>
```

## 正文讲解

大模型的知识止于训练数据，而且只会「说」不会「做」：查不了实时天气、读不了你的数据库、发不了邮件。Function Calling（函数调用，也叫 Tool Calling）补上这块短板，其分工必须先说死：**模型负责判断「该调哪个工具、填什么参数」，并以结构化 JSON 输出调用意图；真正的函数执行发生在你的后端代码里**。面试真题「Function Call 是怎么训练的」的答案是：模型在训练阶段见过大量「工具描述＋调用轨迹＋结果回传」的样本做微调，从而学会了看工具描述决定何时调用、如何填参（社区观察，官方未公开全部训练细节）。

调用循环有四步。第一步，声明工具：请求里带上每个工具的名称、功能描述和参数的 JSON Schema（类型、必填项、枚举值），描述写得好坏直接影响调用准确率。第二步，模型决策：普通问题直接回答；需要工具时返回 `tool_calls`——工具名加参数对象，支持一次返回多个并行调用。第三步，后端执行：这是后端工程师的主场——先按 Schema 校验参数（必填缺失、类型错误、枚举越界一律拒绝），再执行真实函数；同时要做权限控制，工具白名单加最小权限，高危操作（转账、删数据）必须加人工确认。第四步，结果回传：把函数结果作为 `role: tool` 消息追加进对话再次请求模型，模型综合结果生成最终回答；若它认为还需要更多信息，循环回到第二步，直到给出不含 tool_calls 的最终答复。

三个工程要点。参数幻觉是常态而非意外，Schema 校验是第一道防线；工具数量过多会降低选择准确率，按场景裁剪或做工具检索；并行调用之间无依赖时可同时执行以降低延迟。工具一多、跨应用复用的需求一出现，每家各写一套定义就会乱套——这正是下一篇 MCP 协议要解决的问题。

```quiz
- type: single
  question: 关于 Function Calling 中模型与后端的分工，下列说法正确的是？
  options:
    - 模型在服务端执行函数后把结果返回给调用方
    - 模型只输出工具名与参数的调用意图，函数由接入方的后端执行
    - 模型生成 JSON 表示调用失败，需要人工执行
    - 工具描述只写给开发者看，模型不需要读取
  answer: 1
  explain: |-
    选项 A 错：模型是文本生成器，没有执行代码与访问外部系统的能力，「执行」永远发生在接入方代码里。
    选项 B 对：模型产出结构化的 tool_calls（工具名＋参数），后端校验并执行，再把结果回传，职责分离保证了安全与可控。
    选项 C 错：tool_calls 是正常的调用意图表达，不是失败信号；是否执行由后端决定。
    选项 D 错：模型恰恰依赖工具描述来判断何时调用、如何填参，描述质量直接影响调用准确率。
- type: scenario
  scenario: |-
    你为「查订单」工具定义了参数 Schema：order_id（字符串，必填，格式为 16 位数字）。上线后发现两类异常：模型偶尔返回 order_id 为「大概是 138 开头那个单号」；还有用户通过精心构造的提问，诱导模型调用了原本只该内部用的「删除订单」工具。
  question: 后端最应该补上的两道防线是？
  options:
    - 提高模型温度让输出更稳定；给删除接口加注释提醒
    - 按 Schema 严格校验参数，非法直接拒绝并回传错误让模型重试；工具按角色做白名单与最小权限，高危工具不暴露给该场景
    - 在提示词里写「请不要编造参数」即可解决两者
    - 关闭 Function Calling，改让模型输出自由文本再正则抽取
  answer: 1
  explain: |-
    选项 A 错：温度影响随机性但不保证格式合规；注释是给人看的，权限控制必须在调用链路上强制生效。
    选项 B 对：Schema 校验拦截「编造的参数」，这是参数幻觉的必然防线；白名单与最小权限保证即使模型被诱导，越权工具在架构上就不可达，符合纵深防御。
    选项 C 错：提示词约束是「软约束」，无法作为安全边界，两者都防不住。
    选项 D 错：放弃结构化协议退回正则抽取，准确率与可维护性都会大幅下降，是开倒车。
- type: code
  question: '实现工具调用分发器 runToolCalls(calls, registry)：calls 是模型返回的调用意图数组，每项为 {name, args}；registry 是工具注册表，每项为 {args: 必填参数名数组, reply: 预设执行结果}。对每个调用：注册表中不存在该工具返回 {name, error: "tool not found"}；有必填参数缺失返回 {name, error: "missing args: 参数名1,参数名2"}（按 registry 中声明的顺序）；否则返回 {name, result: reply}。'
  entry: runToolCalls
  starter: |-
    function runToolCalls(calls, registry) {
      // calls: [{name, args}]，registry: {工具名: {args: [必填名], reply: 结果}}
      // 未注册 → "tool not found"；缺必填 → "missing args: a,b"
      // 返回结果数组，顺序与 calls 一致
    }
  tests:
    - input: [[{"name": "getWeather", "args": {"city": "北京"}}], {"getWeather": {"args": ["city"], "reply": "晴 25°C"}}]
      expect: [{"name": "getWeather", "result": "晴 25°C"}]
      name: 参数齐全正常执行
    - input: [[{"name": "delOrder", "args": {"id": "1"}}], {"getWeather": {"args": ["city"], "reply": "ok"}}]
      expect: [{"name": "delOrder", "error": "tool not found"}]
      name: 未注册工具被拒绝
    - input: [[{"name": "book", "args": {"date": "明天"}}], {"book": {"args": ["from", "to", "date"], "reply": "已订"}}]
      expect: [{"name": "book", "error": "missing args: from,to"}]
      name: 缺多个必填按声明顺序报
    - input: [[{"name": "a", "args": {}}, {"name": "b", "args": {"x": 1}}], {"a": {"args": [], "reply": 1}, "b": {"args": ["x"], "reply": 2}}]
      expect: [{"name": "a", "result": 1}, {"name": "b", "result": 2}]
      name: 多调用保持原顺序
  solution: |-
    function runToolCalls(calls, registry) {
      return calls.map(function (c) {
        const tool = registry[c.name];
        if (!tool) {
          return { name: c.name, error: "tool not found" };
        }
        const missing = tool.args.filter(function (k) {
          return !(k in c.args);
        });
        if (missing.length > 0) {
          return { name: c.name, error: "missing args: " + missing.join(",") };
        }
        return { name: c.name, result: tool.reply };
      });
    }
  hint: 用 map 保持顺序；先查注册表再校验必填，缺失列表要用 join 拼成逗号分隔的错误信息。
```
