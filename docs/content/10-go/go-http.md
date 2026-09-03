---
id: go-http
title: net/http 与 Web 服务
module: 10-Go
level: L1
hot2026: false
sources:
  - name: Golang Fiber SSE 流式通信实践 - 稀土掘金
    url: https://juejin.cn/post/7458293568401375259
  - name: 使用 Go 语言开发网关插件 - 阿里云 AI 网关
    url: https://help.aliyun.com/zh/api-gateway/ai-gateway/user-guide/develop-gateway-plug-ins-using-the-go-language
oneLiner: 标准库内置 HTTP 服务端，每个连接由独立 goroutine 服务
prerequisites: []
links:
  - id: net-http-basics
    reason: 报文方法与状态码等 HTTP 语义正是标准库封装的对象
  - id: net-tcp-handshake
    reason: ListenAndServe 背后就是监听端口与握手建立连接
interview:
  q: 用标准库启动一个 HTTP 服务的最小结构是什么，请求如何被处理？
  points: http.HandleFunc 注册路由处理函数；http.ListenAndServe 绑定地址开始监听；每个连接由独立 goroutine 服务因此天然并发；处理器通过 ResponseWriter 写响应；生产环境必须配置客户端与服务端超时
---

## 生活类比

一家餐厅的迎宾台：ServeMux 是门口的分流指示牌，按客人报的目的地把人引到对应窗口（路由分发），Handler 是各窗口的职员，ResponseWriter 是职员递出餐盘的窗口台面。类比成立在"按路径分发、窗口各自处理"。失效之处在于餐厅不会为每一桌客人单独雇一名新职员，而 net/http 真的会为每个 TCP 连接分配一个独立的 goroutine——这正是它天然扛并发的原因，也意味着你在 Handler 里写的阻塞代码不会拖垮别的请求。

## 动画分镜

一扇大门（监听端口）打开，客人（HTTP 请求）鱼贯而入，门口保安为每位客人发一张号码牌并领到对应窗口（每连接一个 goroutine）；窗口上方悬挂指示牌（ServeMux）标明路径，职员（Handler）接过菜单（Request）制作后从台面（ResponseWriter）递出餐盘（响应）；打烊后同一张桌子留着接待下一位客人（keep-alive 连接复用）。

```steps
- title: 监听端口
  desc: ListenAndServe 绑定地址接受 TCP 连接
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="56" width="80" height="60" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="90" font-size="13" text-anchor="middle">8080</text><circle cx="50" cy="86" r="9" fill="#0ea5e9"/><line x1="60" y1="86" x2="118" y2="86" stroke="#0284c7"/><polygon points="118,81 130,86 118,91" fill="#0284c7"/><text x="30" y="66" font-size="13">客户端</text></svg>
- title: 每连接一协程
  desc: 每个新连接由独立 goroutine 服务互不阻塞
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="60" r="9" fill="#14b8a6"/><circle cx="70" cy="90" r="9" fill="#14b8a6"/><circle cx="70" cy="120" r="9" fill="#14b8a6"/><rect x="170" y="48" width="70" height="30" rx="4" fill="#e0f2fe" stroke="#0284c7"/><rect x="170" y="86" width="70" height="30" rx="4" fill="#e0f2fe" stroke="#0284c7"/><rect x="170" y="124" width="70" height="30" rx="4" fill="#e0f2fe" stroke="#0284c7"/><text x="205" y="68" font-size="13" text-anchor="middle">G1</text><text x="205" y="106" font-size="13" text-anchor="middle">G2</text><text x="205" y="144" font-size="13" text-anchor="middle">G3</text></svg>
- title: 解析请求
  desc: 运行时按 HTTP 协议解析出 Request 对象
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="66" width="90" height="44" rx="6" fill="#f1f5f9" stroke="#64748b"/><text x="105" y="94" font-size="13" text-anchor="middle">原始报文</text><rect x="200" y="66" width="80" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="240" y="94" font-size="13" text-anchor="middle">Request</text><line x1="152" y1="88" x2="198" y2="88" stroke="#0d9488"/><polygon points="198,83 210,88 198,93" fill="#0d9488"/></svg>
- title: 路由分发
  desc: ServeMux 按路径匹配找到注册的 Handler
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="66" width="70" height="40" rx="6" fill="#fef3c7" stroke="#d97706"/><text x="75" y="92" font-size="13" text-anchor="middle">Mux</text><rect x="180" y="40" width="90" height="30" rx="4" fill="#e0f2fe" stroke="#0284c7"/><text x="225" y="60" font-size="13" text-anchor="middle">订单 Handler</text><rect x="180" y="100" width="90" height="30" rx="4" fill="#e0f2fe" stroke="#0284c7"/><text x="225" y="120" font-size="13" text-anchor="middle">用户 Handler</text><line x1="112" y1="80" x2="178" y2="58" stroke="#d97706"/><line x1="112" y1="92" x2="178" y2="112" stroke="#d97706"/></svg>
- title: 写回响应
  desc: Handler 调 ResponseWriter 生成响应并写回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="66" width="80" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="100" y="94" font-size="13" text-anchor="middle">Handler</text><rect x="200" y="66" width="80" height="44" rx="6" fill="#d9f99d" stroke="#65a30d"/><text x="240" y="94" font-size="13" text-anchor="middle">响应</text><line x1="142" y1="88" x2="198" y2="88" stroke="#65a30d"/><polygon points="198,83 210,88 198,93" fill="#65a30d"/></svg>
- title: 复用连接
  desc: keep-alive 下同一连接继续服务下一个请求
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="60" y1="90" x2="260" y2="90" stroke="#0284c7"/><circle cx="100" cy="90" r="8" fill="#14b8a6"/><circle cx="160" cy="90" r="8" fill="#14b8a6"/><circle cx="220" cy="90" r="8" fill="#14b8a6"/><text x="90" y="130" font-size="13">请求 1</text><text x="150" y="130" font-size="13">请求 2</text><text x="210" y="130" font-size="13">请求 3</text><text x="108" y="60" font-size="13">同一连接</text></svg>
```

## 正文讲解

学 Go 后端的第一课往往是十行代码起一个 Web 服务：`http.HandleFunc("/hello", func(w http.ResponseWriter, r *http.Request) { ... })` 注册路由，`http.ListenAndServe(":8080", nil)` 启动监听，服务就跑起来了。这份"开箱即用"来自标准库 net/http，它把 TCP 监听、HTTP 报文解析（协议知识见计算机网络域 HTTP 基础知识点）、路由分发、响应写回全部打包。最值得理解的一条设计是"每连接一个 goroutine"：每当 accept 到新连接，标准库就 `go` 出一个 goroutine 专职服务它。对比每连接一个线程的传统模型，成千上万并发连接的内存成本从 GB 级降到 MB 级，这正是当年 C10K 问题在 Go 世界里悄然消失的原因。写 Handler 时你拿到两个对象：Request 封装了方法、路径、头与请求体，ResponseWriter 是写响应的接口。同时要立刻养成两个习惯。其一，别以为标准库默认就万无一失——`http.DefaultClient` 没有任何超时，生产代码必须用 `http.Client{Timeout: ...}` 自带超时或手动控制 context，否则一次对方故障就能把你的 goroutine 无限挂起。其二，Handler 内的 panic 会被标准库逐请求 recover 并返回 500，服务不会整体崩溃，但业务一致性要自己保证。

```quiz
- type: multi
  question: 关于 net/http 标准库的行为，下列说法正确的有哪些？
  options:
    - http.HandleFunc 用于注册路径与处理函数的映射
    - 每个接受的 TCP 连接由一个独立的 goroutine 服务
    - 标准库服务同一时刻只能处理一个请求，需要自行加线程池
    - Handler 中通过 http.ResponseWriter 写出响应内容
  answer: [0, 1, 3]
  explain: |-
    选项 0 正确：HandleFunc 把路径模式注册到默认 ServeMux，请求到达时按最长前缀匹配分发。
    选项 1 正确：每连接一个 goroutine 是标准库的固定行为，这也是 Go 服务天然高并发的来源。
    选项 2 错误：goroutine 极其廉价且每个连接独立，无需也不应该自己造线程池，单机数万并发连接是常态。
    选项 3 正确：ResponseWriter 是 Handler 的第一个参数，调用其 Write 写响应体，WriteHeader 设置状态码。
- type: sort
  question: 将一个 HTTP 请求在 net/http 服务端的处理环节按实际顺序排列。
  options:
    - ServeMux 按路径匹配到 Handler
    - 接受 TCP 连接
    - Handler 执行并写回响应
    - 为该连接分配专属 goroutine
    - 连接复用等待下一个请求
    - 按 HTTP 协议解析出 Request 对象
  answer: [1, 3, 5, 0, 2, 4]
  explain: |-
    正确顺序为接受 TCP 连接、为连接分配 goroutine、解析出 Request、ServeMux 匹配路由、Handler 写回响应、keep-alive 复用连接。
    连接必须先于一切存在，所以接受 TCP 连接是第一步；goroutine 在 accept 后立刻创建；报文解析完成后才谈得上路由；Handler 拿到解析好的 Request 执行业务并写响应；keep-alive 连接在响应后保留，回到等待状态服务下一个请求。
- type: judge
  question: http.DefaultClient 没有设置超时，生产代码直接用它请求外部服务，极端情况下对应的 goroutine 可能无限期阻塞。
  answer: true
  explain: |-
    正确。DefaultClient 的 Timeout 为零值，表示永不超时。一旦对端不响应且 TCP 层无断连信号，调用会一直挂在读上，goroutine 与其占用的资源持续累积。生产代码应显式构造带 Timeout 的 Client，或在请求上使用带超时的 context。
```
