---
id: ai-mcp
title: MCP 协议与工具服务化
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 给模型连接工具与数据的开放协议，一次接入处处可用
prerequisites: [ai-func-calling]
links:
  - id: ai-func-calling
    reason: MCP 是工具调用能力的协议化与服务化
  - id: sec-supply-chain
    reason: 接入第三方 MCP Server 引入新的供应链安全面
interview:
  q: MCP 是什么？它和 Function Calling 是什么关系？
  points: MCP 是连接大模型与外部工具、数据源的开放协议，官方规范已迭代至 2025-06-18 版（截至 2026-09）；架构分 Host、Client、Server 三角色；对外暴露工具、资源、提示词三类原语；Function Calling 是模型输出调用意图的模型能力，MCP 把工具做成标准化服务，一个协议层一个能力层；远程 MCP Server 让工具生态跨应用复用
sources:
  - name: MCP 官方规范（2025-06-18 版）
    url: https://modelcontextprotocol.io/specification/2025-06-18
  - name: Anthropic·Model Context Protocol 发布公告
    url: https://www.anthropic.com/news/model-context-protocol
  - name: GitHub·langchain-ai/langchain
    url: https://github.com/langchain-ai/langchain
---

## 生活类比

USB-C 接口。早几年每部手机一个专用充电口，换手机换一堆线；USB-C 统一插口后，设备厂做一个标准插头，谁的口都能插。MCP（Model Context Protocol，模型上下文协议）做的就是大模型世界的这件事：以前你的日历、数据库、工单系统要为每个 AI 应用分别写一套私有对接（应用×工具的 M×N 问题）；现在工具方实现一次 MCP Server，所有支持 MCP 的应用都能即插即用。

- 类比成立的地方：统一接口带来生态复用——工具写一次、处处可用，这正是 MCP 解决 M×N 集成难题的核心价值。
- 类比失效的地方：USB-C 只管「物理插上」，MCP 还管能力发现（客户端能问服务端「你有哪些工具」）、调用与返回的结构化消息、以及多种传输方式；而且「插得上」不等于「该插」——接来路不明的第三方 Server 会带来数据外泄与供应链风险，接口标准不替你做安全审查。

## 动画分镜

分镜展示 MCP 的三角色协作：Host 应用内嵌 Client，与多个 Server 建立连接；先握手协商，再发现工具清单；模型决定调用后经 Client 转发 tools/call 请求，Server 执行并返回结构化结果。

```steps
- title: 三角色登场
  desc: Host 应用内嵌 Client，连接多个 Server
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="110" height="70" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="75" y="85" font-size="12" text-anchor="middle">Host 应用</text><text x="75" y="105" font-size="12" text-anchor="middle">内嵌 MCP Client</text><rect x="210" y="25" width="90" height="36" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="255" y="48" font-size="12" text-anchor="middle">日历 Server</text><rect x="210" y="120" width="90" height="36" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="255" y="143" font-size="12" text-anchor="middle">数据库 Server</text><line x1="130" y1="78" x2="210" y2="45" stroke="#7c3aed" stroke-width="2"/><line x1="130" y1="102" x2="210" y2="136" stroke="#7c3aed" stroke-width="2"/></svg>
- title: 握手协商
  desc: initialize 确认协议版本与双方能力
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="60" y="85" font-size="12" text-anchor="middle">Client</text><rect x="220" y="60" width="80" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="260" y="85" font-size="12" text-anchor="middle">Server</text><line x1="100" y1="72" x2="220" y2="72" stroke="#0284c7" stroke-width="2"/><polygon points="220,72 212,68 212,76" fill="#0284c7"/><line x1="220" y1="88" x2="100" y2="88" stroke="#7c3aed" stroke-width="2"/><polygon points="100,88 108,84 108,92" fill="#7c3aed"/><text x="160" y="60" font-size="12" text-anchor="middle">initialize / 响应</text><text x="160" y="140" font-size="12" text-anchor="middle">版本不匹配在此刻暴露</text></svg>
- title: 能力发现
  desc: tools/list 拉取工具清单交给模型参考
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="260" height="86" rx="8" fill="#0f172a"/><text x="45" y="65" font-size="12" fill="#e2e8f0">→ tools/list</text><text x="45" y="90" font-size="12" fill="#93c5fd">← create_event(时间, 参与人)</text><text x="45" y="112" font-size="12" fill="#93c5fd">← query_db(sql 描述)</text><text x="160" y="155" font-size="12" text-anchor="middle">工具描述供模型判断何时调用</text></svg>
- title: 模型决策
  desc: 模型按用户意图选择工具并填参数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="130" height="44" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="85" y="78" font-size="12" text-anchor="middle">「帮我约周三</text><text x="85" y="96" font-size="12" text-anchor="middle">下午和张三开会」</text><rect x="200" y="60" width="100" height="44" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="250" y="78" font-size="12" text-anchor="middle">选 create_event</text><text x="250" y="96" font-size="12" text-anchor="middle">填好参数</text><line x1="150" y1="82" x2="200" y2="82" stroke="#7c3aed" stroke-width="2"/><polygon points="200,82 192,78 192,86" fill="#7c3aed"/><text x="160" y="140" font-size="12" text-anchor="middle">决策在模型，执行在 Server</text></svg>
- title: 调用执行
  desc: 经 Client 转发 tools/call，Server 执行返回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="60" y="90" font-size="12" text-anchor="middle">Client</text><rect x="220" y="65" width="80" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="260" y="82" font-size="12" text-anchor="middle">tools/call</text><text x="260" y="98" font-size="12" text-anchor="middle">→ 创建成功</text><line x1="100" y1="80" x2="220" y2="80" stroke="#22c55e" stroke-width="2"/><polygon points="220,80 212,76 212,84" fill="#22c55e"/><text x="160" y="60" font-size="12" text-anchor="middle">结构化请求与响应</text><text x="160" y="140" font-size="12" text-anchor="middle">本地 stdio 或远程 HTTP 传输</text></svg>
- title: 结果回模型
  desc: 执行结果回传生成答复，生态可复用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="120" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="85" y="80" font-size="12" text-anchor="middle">执行结果回传</text><rect x="185" y="55" width="110" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="73" font-size="12" text-anchor="middle">「已创建周三</text><text x="240" y="91" font-size="12" text-anchor="middle">14:00 的会议」</text><line x1="145" y1="75" x2="185" y2="75" stroke="#22c55e" stroke-width="2"/><polygon points="185,75 177,71 177,79" fill="#22c55e"/><text x="160" y="140" font-size="12" text-anchor="middle">同一个 Server 可被任意 Host 复用</text></svg>
```

## 正文讲解

Function Calling 解决了「模型会用工具」，但没解决「工具怎么管理」。每个 AI 应用都为自己的工具写一套私有定义：应用 A 接日历写一套，应用 B 再写一套，工具方维护 M 个应用×N 个工具的集成——典型的 M×N 集成噩梦。MCP 的思路是抽出中间层：工具方把能力封装成标准化的 MCP Server，应用方（Host）实现一次 MCP Client，双方按同一协议对话，M×N 塌缩成 M+N。协议由 Anthropic 于 2024 年底开源发布，规范已迭代至 2025-06-18 版（截至 2026-09），支持远程 Server 后各框架（如 LangChain）纷纷提供适配器，已成为大模型连接工具与数据的事实标准（社区观察，InfoQ 2026 趋势报告亦印证）。

三个角色要分清：**Host** 是用户使用的 AI 应用（如 IDE 助手、聊天客户端）；**Client** 内嵌在 Host 中，与每个 Server 维持一对一连接；**Server** 是暴露能力的轻量服务，可以管一个文件系统、一套数据库或一个 SaaS。Server 对外提供三类原语：**工具（Tools）**，模型可决定调用的函数；**资源（Resources）**，可读取的文件或数据；**提示词（Prompts）**，预置的提示模板。交互流程与 Function Calling 循环同构：initialize 握手协商版本与能力、tools/list 发现工具、模型决策后经 Client 发 tools/call、Server 执行并返回结构化内容。传输上支持本地进程的 stdio 与远程的 HTTP（Streamable HTTP），远程模式让一个团队维护的 Server 服务全公司的 Agent 使用。

对后端工程师，MCP 意味着新的服务形态与新的安全面：把内部系统能力封装成 MCP Server 是典型的后端工作（鉴权、限流、审计一个不少）；而接入第三方 Server 时，工具描述可能被注入、数据可能被带出——它与软件供应链安全（见跨域链接）是同一类风险，接前要审核来源，接上要最小授权。记住两者的关系一句话：Function Calling 是模型的「能力」，MCP 是工具的「协议」。

```quiz
- type: single
  question: 关于 MCP 与 Function Calling 的关系，表述最准确的是？
  options:
    - MCP 是 Function Calling 的替代品，用了 MCP 就不再需要模型输出 tool_calls
    - Function Calling 是模型输出调用意图的能力，MCP 是把工具定义与执行标准化成服务的协议，两者互补
    - MCP 是某家模型厂商的私有 API 格式
    - MCP 只能调用本地文件，不能访问远程服务
  answer: 1
  explain: |-
    选项 A 错：模型仍然要决定「调哪个工具、填什么参数」，MCP 替换的是工具的定义与接入方式，不是模型的决策能力。
    选项 B 对：能力层（模型会调用）与协议层（工具标准化服务化）分工不同，MCP 的交互循环正是建立在工具调用能力之上。
    选项 C 错：MCP 是开放协议，由 Anthropic 开源发布，任何厂商与应用都可以实现。
    选项 D 错：2025-06-18 版规范已支持远程 MCP Server，可通过 HTTP 访问远程服务。
- type: scenario
  scenario: |-
    你的团队要给公司内部 AI 助手接入三个能力：查 HR 制度文档、创建日程、查询订单数据库。有同事把一个 GitHub 上星标很高的第三方「全能文件 Server」直接接入了生产 Host，该 Server 申请了整个文件系统的读写权限，两周后发现有内网文档路径被外发。
  question: 从 MCP 接入规范的角度，最主要的问题与整改是？
  options:
    - 星标高说明安全，问题出在使用者误操作
    - 第三方 Server 未审核就接入且授予过大权限，应评估来源、最小授权（只读、限定目录）、审计其工具与数据流，内部能力尽量自研 Server 并加鉴权限流
    - 禁用所有 MCP Server，改回每应用私有集成
    - 把 Host 部署到外网就好了
  answer: 1
  explain: |-
    选项 A 错：星标反映热度不反映安全；MCP 生态里恶意或被投毒的 Server 是真实风险面。
    选项 B 对：MCP Server 等于把内部能力与数据交给一个外部进程，接入前审来源与代码、按需最小授权、运行期审计日志，是协议生态下必须补的供应链式安全动作。
    选项 C 错：因噎废食回到 M×N 私有集成，丢掉了协议带来的复用价值；正确姿势是治理而非禁止。
    选项 D 错：部署位置与权限过大、数据外泄无关，反而扩大暴露面。
- type: code
  question: '实现 MCP Server 的请求处理器 handleMcpRequest(req, server)。req 为 {method, params}；server 为 {name, protocolVersion, tools: [{name, reply}]}。规则：method 为 initialize 时返回 {protocolVersion, serverName}（取 server 的对应字段）；为 tools/list 时返回 {tools: 工具名数组}；为 tools/call 时按 params.name 找工具，找到返回 {content: 该工具的 reply}，找不到返回 {error: "tool not found"}；其他 method 返回 {error: "unknown method"}。'
  entry: handleMcpRequest
  starter: |-
    function handleMcpRequest(req, server) {
      // initialize → {protocolVersion, serverName}
      // tools/list → {tools: [名字]}
      // tools/call → {content} 或 {error: "tool not found"}
      // 其他 → {error: "unknown method"}
    }
  tests:
    - input: [{"method": "initialize"}, {"name": "weather", "protocolVersion": "2025-06-18", "tools": []}]
      expect: {"protocolVersion": "2025-06-18", "serverName": "weather"}
      name: 握手返回版本与服务名
    - input: [{"method": "tools/list"}, {"name": "s", "protocolVersion": "2025-06-18", "tools": [{"name": "get_weather", "reply": ""}, {"name": "get_time", "reply": ""}]}]
      expect: {"tools": ["get_weather", "get_time"]}
      name: 能力发现列出工具名
    - input: [{"method": "tools/call", "params": {"name": "get_weather"}}, {"name": "s", "protocolVersion": "2025-06-18", "tools": [{"name": "get_weather", "reply": "晴 25°C"}]}]
      expect: {"content": "晴 25°C"}
      name: 调用返回工具内容
    - input: [{"method": "tools/call", "params": {"name": "nope"}}, {"name": "s", "protocolVersion": "2025-06-18", "tools": []}]
      expect: {"error": "tool not found"}
      name: 调用不存在工具报错
    - input: [{"method": "ping/legacy"}, {"name": "s", "protocolVersion": "2025-06-18", "tools": []}]
      expect: {"error": "unknown method"}
      name: 未知方法返回错误
  solution: |-
    function handleMcpRequest(req, server) {
      if (req.method === "initialize") {
        return { protocolVersion: server.protocolVersion, serverName: server.name };
      }
      if (req.method === "tools/list") {
        return { tools: server.tools.map(function (t) { return t.name; }) };
      }
      if (req.method === "tools/call") {
        const tool = server.tools.find(function (t) { return t.name === req.params.name; });
        if (!tool) {
          return { error: "tool not found" };
        }
        return { content: tool.reply };
      }
      return { error: "unknown method" };
    }
  hint: 按方法逐一分支处理即可；tools/list 用 map 抽名字，tools/call 用 find 找不到时要先判空。
```
