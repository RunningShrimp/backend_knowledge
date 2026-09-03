---
id: net-websocket
title: WebSocket 与服务端推送
module: 01-计算机网络
level: L2
hot2026: false
oneLiner: 借一次 HTTP 升级握手获得全双工长连接，双方可随时互发消息
prerequisites: [net-http-basics]
links:
  - id: net-http-basics
    reason: WebSocket 的握手借用了 HTTP 的报文格式
  - id: net-tcp-handshake
    reason: WebSocket 长连接建立在 TCP 可靠通道之上
interview:
  q: WebSocket 与 HTTP 轮询有什么区别？连接是如何建立的？
  points: HTTP 请求响应模型服务器不能主动推送；短轮询延迟高且大量空请求，长轮询挂住请求开销仍大；WebSocket 借带 Upgrade 头的 HTTP 请求握手，服务器回 101 后切换协议；此后全双工收发帧并用心跳保活
sources:
  - name: RFC 6455：WebSocket Protocol
    url: https://www.rfc-editor.org/rfc/rfc6455.html
  - name: JavaGuide·计算机网络常见面试题总结
    url: https://javaguide.cn/cs-basics/network/other-network-questions.html
  - name: 美团技术团队·消息投递服务 Pike 的演进
    url: https://tech.meituan.com/2021/07/22/Pike-2.0.html
---

## 生活类比

拿「知道快递到了」这件事打比方。**短轮询**：你每隔五分钟下楼看一次快递柜——多数白跑一趟（空响应），有件也可能晚知五分钟。**长轮询**：你站在快递柜前不走，有件立刻拿到，但人被占死了。**WebSocket**：你和快递员互留电话——彼此都能随时主动联系对方，谁也不用来回跑。

类比成立之处：轮询的「浪费与延迟」、推送的「即时」都对应两种模式的核心差异。失效之处：电话占线时双方说不了话，而 WebSocket 连接上双方可**同时**发消息（全双工）；且电话没心事跳线，长连接需要应用层**心跳**来确认对方还活着。

## 动画分镜

画面左侧手机小人、右侧服务器大楼：先出现一串灰色反复往返的小箭头表示轮询、多数箭头折返处标注「无新消息」；随后一条蓝色箭头带 Upgrade 标签出发，返回亮黄的 101 横幅，画面上半的 HTTP 字样翻转为 WS；接着上下两条并行通道同时流动帧；最后两条细小的 ping、pong 箭头循环摆动。

```steps
- title: 轮询的代价
  desc: 客户端定时反复请求，绝大多数是空响应
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="160" stroke="#888"/><line x1="260" y1="35" x2="260" y2="160" stroke="#888"/><line x1="70" y1="55" x2="260" y2="55" stroke="#d1d5db" stroke-width="2"/><text x="150" y="70" font-size="12">无</text><line x1="70" y1="85" x2="260" y2="85" stroke="#d1d5db" stroke-width="2"/><text x="150" y="100" font-size="12">无</text><line x1="70" y1="115" x2="260" y2="115" stroke="#d1d5db" stroke-width="2"/><text x="150" y="130" font-size="12">无</text><text x="76" y="152" font-size="12">十次问九次空，延迟还高</text></svg>
- title: 长轮询改进
  desc: 服务器挂住请求，有数据才返回，实时但占连接
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="160" stroke="#888"/><line x1="260" y1="35" x2="260" y2="160" stroke="#888"/><line x1="70" y1="60" x2="260" y2="60" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="110" y="52" font-size="12">有新的吗</text><line x1="260" y1="130" x2="70" y2="130" stroke="#10b981" stroke-width="2"/><text x="100" y="122" font-size="12">等了 20 秒，有了</text><text x="86" y="152" font-size="12">挂住不返回，占用连接资源</text></svg>
- title: 升级握手
  desc: 客户端发带 Upgrade 与 Sec-WebSocket-Key 的 HTTP 请求
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="160" stroke="#888"/><line x1="260" y1="35" x2="260" y2="160" stroke="#888"/><rect x="84" y="52" width="140" height="40" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="90" y="70" font-size="12">GET 与 Upgrade 头</text><text x="90" y="86" font-size="12">Connection 与 Key</text><line x1="70" y1="72" x2="256" y2="72" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="96" y="45" font-size="12">仍是普通 HTTP 请求</text></svg>
- title: 101 切换协议
  desc: 服务器同意升级，返回 101，协议切换为 WebSocket
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="160" stroke="#888"/><line x1="260" y1="35" x2="260" y2="160" stroke="#888"/><line x1="260" y1="60" x2="70" y2="60" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="96" y="52" font-size="12">101 Switching Protocols</text><rect x="86" y="90" width="60" height="26" fill="#dbeafe"/><text x="96" y="108" font-size="12">HTTP</text><rect x="160" y="90" width="60" height="26" fill="#fef3c7" stroke="#f59e0b"/><text x="176" y="108" font-size="12">WS</text><text x="90" y="145" font-size="12">同一条 TCP 连接换了说话方式</text></svg>
- title: 全双工通信
  desc: 双方都能随时主动发送消息帧，互不等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="160" stroke="#888"/><line x1="260" y1="35" x2="260" y2="160" stroke="#888"/><line x1="70" y1="70" x2="260" y2="70" stroke="#3b82f6" stroke-width="2"/><text x="110" y="62" font-size="12">上行帧</text><line x1="260" y1="105" x2="70" y2="105" stroke="#10b981" stroke-width="2"/><text x="110" y="97" font-size="12">服务器主动推</text><line x1="70" y1="135" x2="260" y2="135" stroke="#3b82f6" stroke-width="2"/><text x="110" y="128" font-size="12">随时再发</text></svg>
- title: 心跳保活
  desc: 定期 ping 与 pong 探活，及时发现断线并重连
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#f59e0b"/></marker><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="160" stroke="#888"/><line x1="260" y1="35" x2="260" y2="160" stroke="#888"/><line x1="70" y1="75" x2="256" y2="75" stroke="#f59e0b" stroke-width="2" marker-end="url(#a)"/><text x="140" y="66" font-size="12">ping</text><line x1="260" y1="115" x2="74" y2="115" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="140" y="106" font-size="12">pong</text><text x="66" y="150" font-size="12">循环探活，超时未回即判定断线</text></svg>
```

## 正文讲解

HTTP 是**请求响应**模型：永远客户端先开口，服务器答完就闭嘴。这在「页面由用户操作驱动」的世界里没问题，但聊天消息、股票行情、协同编辑这类需求要的是**服务器主动告诉我**。于是一路演进：**短轮询**定时发请求，简单但空请求泛滥、延迟取决于轮询间隔；**长轮询**让服务器挂住请求直到有数据，实时性好，但每次响应后都要重新发起，连接与线程开销大；**SSE**（Server-Sent Events）让服务器单向流式推送，只能服务端到客户端。

**WebSocket** 则彻底换模型。它的握手**借用 HTTP**：客户端发送带 `Upgrade: websocket` 与 `Connection: Upgrade` 首部的 GET 请求，附一个随机 Key；服务器若支持，返回 **101 Switching Protocols**。从这一刻起，还是同一条 TCP 连接，说的却不再是 HTTP——升级为 WebSocket 帧协议。之后连接**保持长连**，双方**全双工**：谁都能随时主动发消息帧，没有「请求」和「响应」的先后之分，头部开销也从 HTTP 的几百字节降到几字节。

长连接还要管「生死」。中间的 NAT、防火墙可能静默清掉空闲连接，对端也可能悄悄失联，所以要有**心跳**：定期发 ping、对方回 pong，超时未回就判定断线并重连。

选型口诀：**低频更新用轮询就够**（简单、无状态、好扩容）；**高频双向实时**（聊天、对战、行情）用 WebSocket；只要服务器单向推（通知、行情大屏）可以考虑更轻的 SSE。注意 WebSocket 让服务器要长期持有海量连接，需要事件驱动的高并发 I/O 模型支撑。

```quiz
- type: single
  question: WebSocket 握手成功时，服务器返回的状态码是什么？
  options:
    - 101
    - 200
    - 301
    - 426
  answer: 0
  explain: |-
    选项 0 正确：101 Switching Protocols 表示服务器同意协议升级，此后同一条 TCP 连接切换为 WebSocket 帧协议。
    选项 1 错误：200 表示普通 HTTP 请求处理成功，协议并未切换，客户端仍停留在 HTTP 模式。
    选项 2 错误：301 是永久重定向，与协议升级无关。
    选项 3 错误：426 Upgrade Required 是服务器要求客户端换用其他协议的提示错误，不是升级成功的标志。
- type: scenario
  scenario: |-
    某股票行情页面要求行情变化后一秒内必须展示出来，行情每秒可能变化数十次。
    目前的实现是客户端每 500 毫秒发一次 HTTP 请求拉取全量行情，服务器负载高且偶发延迟超标。
  question: 下列改造方案哪个最符合协议特性与业务需求？
  options:
    - 改用 WebSocket 长连接，行情变化时由服务器主动推送增量数据
    - 把轮询间隔缩短到 50 毫秒，靠更勤快地问来降低延迟
    - 每次行情变化都让浏览器整页刷新重新加载
    - 改用纯静态页面，把行情写在图片里定时更换
  answer: 0
  explain: |-
    选项 0 正确：行情高频更新且要求秒级以内延迟，WebSocket 长连接免去了反复建连与无数据空响应，服务器可主动推增量帧，负载与延迟同时下降。
    选项 1 错误：更短的轮询间隔意味着约二十倍的请求量，服务器负载不降反升，且延迟上限仍受轮询机制约束。
    选项 2 错误：整页刷新开销巨大，用户体验与服务器压力都更差，没有解决推送问题。
    选项 3 错误：把动态数据塞进图片既无法增量更新，也失去了结构化数据能力，完全是反模式。
- type: code
  question: 请计算轮询模式下用户感知事件的延迟，规则见注释。
  entry: pollDelay
  starter: |-
    // 客户端每 interval 毫秒查询一次，查询时刻为 0、interval、2 倍 interval 以此类推
    // 事件在 moment 毫秒发生
    // 客户端在严格大于 moment 的第一个查询时刻才能感知到事件
    // 返回感知延迟，即感知时刻减去 moment
    function pollDelay(moment, interval) {
      // 在这里实现
    }
  tests:
    - input: [10, 100]
      expect: 90
      name: 事件后等下一轮
    - input: [0, 100]
      expect: 100
      name: 事件在第 0 毫秒
    - input: [100, 100]
      expect: 100
      name: 事件恰在查询时刻
    - input: [250, 100]
      expect: 50
      name: 跨过两轮边界
    - input: [99, 50]
      expect: 1
      name: 下一轮紧随其后
  solution: |-
    function pollDelay(moment, interval) {
      let t = 0;
      while (t <= moment) {
        t = t + interval;
      }
      return t - moment;
    }
  hint: 从 0 开始不断加 interval，直到时刻严格大于 moment 为止，再相减
```
