---
id: ai-llm-stream
title: LLM 流式输出与 SSE
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 用 SSE 边生成边推送，把首字等待从几十秒压到毫秒级
prerequisites: [net-websocket]
links:
  - id: net-websocket
    reason: SSE 与 WebSocket 是流式推送的两大候选，需要对比选型
  - id: ai-token-quota
    reason: 流式请求的 usage 统计直接影响 Token 计费与配额扣减
interview:
  q: 流式输出为什么常用 SSE 而不是 WebSocket？断点续传和停止生成怎么设计？
  points: SSE 基于普通 HTTP 做单向推送，复用现有网关与 CDN 基础设施，问答场景无需 WebSocket 的双向通道；报文以 data 行承载增量文本，事件之间用空行分界；停止生成要求后端取消上游推理任务并结算已生成部分，而不是只断开前端连接；断点续传给事件编号写入 id，服务端保留事件缓冲，客户端重连时携带 Last-Event-ID 从断点继续
sources:
  - name: JavaGuide·大模型 API 调用工程实践
    url: https://javaguide.cn/ai/llm-basis/llm-api-engineering.html
  - name: 拿个offer·SSE 大模型流式协议
    url: https://www.nageoffer.com/ai/basics/rag/streaming/sse-protocol/
  - name: 牛客网·大模型面经话题聚合页
    url: https://www.nowcoder.com/creation/subject/8603768d1f224b6bbaa48c6b32880a1a
---

## 生活类比

现场写春联的摊位。你可以站在旁边看师傅一笔一画地写（流式输出），也可以等他写完整张再拿走（一次性返回）。站在旁边看的好处是：第一个字落笔你就知道他有没有听懂你的需求，不对就立刻喊停，省纸省时间（省 Token 成本）。

- 类比成立的地方：边写边看把「确认内容对不对」的时间点大幅提前，对应流式输出把首字延迟从整篇完成时间压到首个字出现的时间；中途喊停对应停止生成。
- 类比失效的地方：书法字不会写一半换内容，而大模型逐词生成时后面的措辞仍可能变化；你看的只是「预览」，服务端还要留存完整底稿用于计费、审计与断线续传。

## 动画分镜

分镜沿一次流式请求的完整生命周期展开：客户端发起提问，后端以 event-stream 响应头建立 SSE 连接；模型每生成一段文本就封装成一个事件推送，事件之间以空行分界；随后展示用户点击停止后前后端协同终止；最后演示网络断开后凭 Last-Event-ID 从事件缓冲续传。

```steps
- title: 客户端提问
  desc: 一次普通 HTTP 请求把问题发给后端服务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="80" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="60" y="95" font-size="13" text-anchor="middle">客户端</text><rect x="220" y="70" width="80" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="260" y="95" font-size="13" text-anchor="middle">后端服务</text><line x1="100" y1="90" x2="212" y2="90" stroke="#0284c7" stroke-width="2"/><polygon points="220,90 212,86 212,94" fill="#0284c7"/><text x="160" y="80" font-size="12" text-anchor="middle">POST 提问</text></svg>
- title: 建立流式连接
  desc: 响应头声明 event-stream，连接保持打开
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="260" height="90" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="45" y="72" font-size="13">HTTP/1.1 200 OK</text><text x="45" y="98" font-size="13">Content-Type: text/event-stream</text><text x="45" y="122" font-size="12" fill="#64748b">连接不关闭，事件持续推送</text></svg>
- title: 逐段生成推送
  desc: 模型每生成一段文本就推送给客户端渲染
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="70" height="36" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="55" y="83" font-size="12" text-anchor="middle">模型</text><rect x="130" y="66" width="36" height="24" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="148" y="83" font-size="12" text-anchor="middle">你</text><rect x="178" y="66" width="36" height="24" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="196" y="83" font-size="12" text-anchor="middle">好</text><rect x="226" y="66" width="44" height="24" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="248" y="83" font-size="12" text-anchor="middle">！</text><line x1="90" y1="78" x2="124" y2="78" stroke="#22c55e" stroke-width="2"/><polygon points="130,78 122,74 122,82" fill="#22c55e"/><text x="160" y="130" font-size="12" text-anchor="middle">每生成一段就推一个事件</text></svg>
- title: 空行分隔事件
  desc: 报文按空行切分事件，结尾用 DONE 标记
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="35" width="260" height="110" rx="8" fill="#0f172a"/><text x="45" y="60" font-size="12" fill="#e2e8f0">data: {"delta": "你"}</text><text x="45" y="80" font-size="12" fill="#e2e8f0">data: {"delta": "好"}</text><text x="45" y="102" font-size="12" fill="#fbbf24">（空行＝事件边界）</text><text x="45" y="128" font-size="12" fill="#e2e8f0">data: [DONE]</text></svg>
- title: 停止生成
  desc: 后端取消上游请求并结算已生成部分
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="90" r="16" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="60" y="95" font-size="12" text-anchor="middle">停止</text><line x1="100" y1="90" x2="170" y2="90" stroke="#94a3b8" stroke-width="2"/><line x1="186" y1="90" x2="292" y2="90" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 4"/><text x="238" y="78" font-size="12" text-anchor="middle">终止推理</text><text x="160" y="130" font-size="12" text-anchor="middle">断开连接并结算已生成部分</text></svg>
- title: 断线续传
  desc: 重连携带 Last-Event-ID，从事件缓冲续传
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="35" width="130" height="34" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="85" y="57" font-size="12" text-anchor="middle">事件缓冲区 1..N</text><rect x="20" y="112" width="90" height="34" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="65" y="134" font-size="12" text-anchor="middle">断线重连</text><text x="170" y="55" font-size="12">Last-Event-ID: 42</text><line x1="110" y1="129" x2="240" y2="129" stroke="#ca8a04" stroke-width="2"/><polygon points="248,129 240,125 240,133" fill="#ca8a04"/><text x="248" y="118" font-size="12">从 43 续传</text></svg>
```

## 正文讲解

大模型是逐词（token）生成的，一次完整回答可能要几十秒。如果像普通接口那样等全部生成完再返回，用户会盯着空白页面失去耐心。流式输出的做法是生成一段就推送一段，首字延迟从「整篇完成时间」变成「第一个字出现的时间」，体感速度提升一个数量级。

工程上首选 SSE（Server-Sent Events，服务器发送事件）。它是构建在普通 HTTP 之上的单向推送协议：响应头声明 `Content-Type: text/event-stream`，连接保持打开，服务端持续写入报文——每个事件由若干 `data:` 行组成，事件之间用空行分隔，最后常以 `data: [DONE]` 收尾。与 WebSocket 的全双工长连接相比，SSE 复用现有 HTTP 基础设施，网关、负载均衡与 CDN 的兼容性好，实现也简单；问答场景「请求一次、持续下行」的形态刚好匹配，不需要双向通道。这正是 JavaGuide 收录的快手、网易面试真题考察的选型判断。

三个必考的工程细节。第一，事件边界：网络分包可能把一个事件切成两半到达，客户端必须按「空行」做缓冲切分，而不是按收到的字节直接渲染，这也是面试手写题的原型。第二，停止生成：用户点停止不能只是前端断开连接，后端要同时取消对上游模型的请求、终止推理任务并结算已生成部分的费用，否则计费与算力都在空转。第三，断线续传：给每个事件编号写入 `id:` 字段，服务端维护近期事件缓冲，客户端重连时携带 `Last-Event-ID` 请求头，从断点继续推送而不是从头重答——重答既浪费 Token，又可能给出与已显示内容不一致的答案。流式场景下 usage 统计与计费怎么落地，见下一篇 Token 计费与限流配额。

```quiz
- type: single
  question: 某纯问答产品要为网页端增加「逐字输出」体验，团队在 SSE 与 WebSocket 之间选型，最合理的判断是？
  options:
    - 必须用 WebSocket，因为流式输出一定要全双工通道
    - 选 SSE：单向推送即可满足，复用 HTTP 基础设施且网关兼容性好
    - 必须升级 HTTP/3 才能实现流式响应
    - 用轮询每 100 毫秒拉取一次最新文本即可
  answer: 1
  explain: |-
    选项 A 错：问答场景是「一次请求、服务端持续下行」，没有客户端向服务端持续发消息的需求，单向推送足够。
    选项 B 对：SSE 建立在普通 HTTP 之上，网关、负载均衡与 CDN 兼容性好，实现简单，是大模型流式输出的主流选择。
    选项 C 错：HTTP/1.1 的 chunked 与 SSE 已经能实现流式，协议版本不是必要条件。
    选项 D 错：轮询延迟高、请求次数多且浪费服务端资源，无法做到真正的逐字推送。
- type: scenario
  scenario: |-
    某团队把大模型流式接口接到公司统一 API 网关后面。用户反馈：回答不再逐字出现，而是等待很久后「一次性蹦出全文」。直连模型服务时流式正常，经过网关就复现。
  question: 最可能的原因与修复方式是？
  options:
    - 网关把 SSE 响应当普通响应缓冲并压缩，应关闭 event-stream 的响应缓冲、逐块透传
    - 模型服务并发太高，应给网关增加更多上游实例
    - 客户端浏览器不支持 SSE，应全部改为 WebSocket
    - 应该把提示词缩短以减少生成时间
  answer: 0
  explain: |-
    选项 A 对：网关默认缓冲完整响应体（或开启压缩等待完整数据）会破坏流式语义，必须对 text/event-stream 关闭缓冲与压缩、逐块转发。
    选项 B 错：直连正常、经网关异常，说明问题在网关转发行为，与上游并发无关。
    选项 C 错：客户端能直连看到流式效果，说明浏览器支持没有问题。
    选项 D 错：缩短提示词不能改变「一次性到达」的现象，瓶颈在网关缓冲。
- type: code
  question: '实现客户端的 SSE 事件切分器：把收到的原始文本解析成事件数据数组。规则：事件之间用空行分隔；每个事件块内收集所有 data: 行的内容（去掉「data:」前缀及紧跟的一个空格）；同一事件多个 data 行用换行符拼接；没有 data 行的事件块（如纯 event: 行）跳过。'
  entry: splitSseChunks
  starter: |-
    function splitSseChunks(raw) {
      // raw 为收到的原始 SSE 文本
      // 返回每个事件的数据内容组成的数组
    }
  tests:
    - input: ["data: 你\n\ndata: 好\n\n"]
      expect: ["你", "好"]
      name: 两个事件按空行切分
    - input: ["event: delta\ndata: {\"t\": 1}\n\n"]
      expect: ["{\"t\": 1}"]
      name: 非 data 行被忽略
    - input: ["data: a\ndata: b\n\n"]
      expect: ["a\nb"]
      name: 多 data 行换行拼接
    - input: ["data: [DONE]\n\n"]
      expect: ["[DONE]"]
      name: 结束标记也是事件
    - input: ["data: x\n\n\n"]
      expect: ["x"]
      name: 末尾多余空行不产生空事件
  solution: |-
    function splitSseChunks(raw) {
      const blocks = raw.split(/\n\n+/);
      const out = [];
      for (const block of blocks) {
        if (!block.trim()) continue;
        const datas = [];
        for (const line of block.split("\n")) {
          if (line.startsWith("data:")) {
            datas.push(line.slice(5).replace(/^ /, ""));
          }
        }
        if (datas.length > 0) out.push(datas.join("\n"));
      }
      return out;
    }
  hint: '先按连续空行切出事件块，再逐行找 data: 前缀，最后处理多行拼接与空块跳过。'
```
