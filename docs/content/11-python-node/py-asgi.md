---
id: py-asgi
title: WSGI 到 ASGI 演进
module: 11-Python与Node
level: L3
hot2026: false
sources:
  - name: PEP 3333 – Python Web Server Gateway Interface
    url: https://peps.python.org/pep-3333/
  - name: ASGI 官方规格站
    url: https://asgi.readthedocs.io/en/latest/
oneLiner: WSGI 一请求一同步调用，ASGI 用异步通道支撑长连接与推送
prerequisites: [py-asyncio, py-framework]
links:
  - id: py-framework
    reason: WSGI 与 ASGI 定义的是服务器与框架之间的调用约定
  - id: py-asyncio
    reason: ASGI 的异步处理能力建立在 asyncio 事件循环之上
interview:
  q: 为什么 Flask 应用难以原生支持 WebSocket？
  points: WSGI 约定是一次同步调用一进一出，没有服务器向应用反向推送的通道；ASGI 定义了带生命周期的双向消息事件，WebSocket 才成为协议的自然产物
---

## 生活类比

WSGI 像老式窗口点餐：顾客把单子递进窗口，里面的人做完把菜从同一个窗口递出来，随即这单结束、窗口关闭——一问一答，问完即散。ASGI 像给餐桌装了呼叫器：点单通道保持畅通，菜好了后厨能主动呼叫你（服务端推送），双方还能来回对话（WebSocket）。

类比成立的地方：一问一答与双向长连接的本质区别，正是两个协议的分水岭。失效的地方：ASGI 并不要求所有请求都保持连接，普通 HTTP 依旧是一来一回，只是协议允许一条连接的生命周期里承载多组消息。

## 动画分镜

上半屏是一扇「请求进、响应出」的单向旋转门，转完一次即锁死；镜头下移，旋转门替换为两条对开的双向通道，一条 WebSocket 长连接以持续发光的线保持，行情数据沿线闪烁流向浏览器。

```steps
- title: CGI 时代
  desc: 每个请求都新起一个进程处理，开销巨大，催生了统一的接口标准
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="56" width="80" height="48" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="32" y="78" font-size="12">每个请求</text><rect x="120" y="56" width="90" height="48" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="130" y="78" font-size="12">fork 新进程</text><polygon points="226,70 258,80 226,90" fill="#dc2626"/><text x="206" y="130" font-size="12">开销巨大难扩展</text><line x1="100" y1="80" x2="116" y2="80" stroke="#64748b"/></svg>
- title: WSGI 诞生
  desc: 定义 environ 加 start_response 的同步调用约定，一请求一调用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="66" width="86" height="48" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="28" y="88" font-size="12">服务器</text><rect x="218" y="66" width="86" height="48" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="230" y="88" font-size="12">应用函数</text><rect x="118" y="58" width="84" height="64" rx="10" fill="none" stroke="#16a34a" stroke-width="2"/><text x="124" y="82" font-size="12">environ</text><text x="124" y="100" font-size="12">start_resp</text><line x1="102" y1="86" x2="114" y2="86" stroke="#64748b"/><line x1="202" y1="86" x2="214" y2="86" stroke="#64748b"/><text x="78" y="150" font-size="12">一次同步调用完成一次请求</text></svg>
- title: WSGI 局限
  desc: 一请求一同步函数，没有反向通道，无法服务端推送与长连接
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="50" width="100" height="40" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="52" y="70" font-size="12">请求进</text><polygon points="150,62 180,70 150,78" fill="#94a3b8"/><rect x="40" y="110" width="100" height="40" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="52" y="130" font-size="12">响应出即结束</text><rect x="200" y="66" width="100" height="60" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="210" y="90" font-size="12">无法反向推送</text><text x="210" y="108" font-size="12">无法长连接</text></svg>
- title: ASGI 协议
  desc: 应用变成 async 可调用对象，scope 加 receive 加 send 双向事件通道
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="asg4" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#16a34a"/></marker><marker id="asg4b" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#3b82f6"/></marker></defs><rect x="14" y="60" width="84" height="56" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="26" y="84" font-size="12">ASGI 服务器</text><rect x="220" y="60" width="86" height="56" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="232" y="84" font-size="12">async 应用</text><line x1="100" y1="76" x2="216" y2="76" stroke="#16a34a" marker-end="url(#asg4)"/><line x1="216" y1="100" x2="100" y2="100" stroke="#3b82f6" marker-end="url(#asg4b)"/><text x="118" y="66" font-size="12">send</text><text x="114" y="118" font-size="12">receive</text><text x="104" y="150" font-size="12">双向事件通道</text></svg>
- title: 生态迁移
  desc: uvicorn 与 daphne 服务器，配合 FastAPI 与 Django Channels 形成新栈
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="60" width="86" height="48" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="82" font-size="12">uvicorn</text><rect x="118" y="60" width="84" height="48" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="128" y="82" font-size="12">FastAPI</text><rect x="218" y="60" width="88" height="48" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="228" y="82" font-size="12">Channels</text><text x="76" y="150" font-size="12">异步栈生态已成熟</text><line x1="102" y1="84" x2="114" y2="84" stroke="#64748b"/><line x1="202" y1="84" x2="214" y2="84" stroke="#64748b"/></svg>
```

## 正文讲解

某天产品要求给网页加实时行情推送，你打开 Flask 文档搜索 WebSocket，发现根本没有官方答案。这不是文档缺失，而是 WSGI 协议的天花板。

WSGI（Web Server Gateway Interface）诞生于 2003 年，它定义的调用约定是一句同步的话：服务器每收到一个请求，就调用一次应用提供的函数，把请求环境 environ 传进去，应用通过 start_response 回调写出响应，函数返回即本次请求结束。一问一答、问完即散。这个模型简洁稳定，也解释了它的三个局限：应用无法在响应结束后继续推送数据；无法感知客户端断开；整个处理过程是同步的，一个请求占死一份线程或进程的执行权。

ASGI（Asynchronous Server Gateway Interface）把「一次函数调用」改写成「一个带生命周期的异步事件通道」：应用变成 async def app(scope, receive, send) 的形式，scope 携带连接类型与元信息（http、websocket、lifespan），receive 读取事件，send 发出事件。连接建立后可以多次收发消息，于是 WebSocket、服务端推送、长轮询都成了协议的自然产物；又因为整套模型跑在 asyncio 事件循环上，单进程可以挂起成千上万个连接。

工程上的权衡也要清楚：ASGI 不是全面替代。纯同步 CRUD 服务用 WSGI 栈（Gunicorn 加 Django 或 Flask）依旧简单稳定、生态成熟；只有出现长连接或高并发 IO 需求时，迁移到 uvicorn 加 FastAPI 或 Django Channels 才有收益。接口协议变了，多 worker 部署与广播的麻烦也随之而来，这正是设计题要练的内容。

```quiz
- type: single
  question: WSGI 应用签名 def application(environ, start_response) 体现的核心约定是什么？
  options:
    - 每个请求起一个新进程来处理，进程结束请求结束
    - 服务器同步调用应用一次，应用写出响应后函数返回，本次请求即结束
    - 应用主动向客户端推送数据，服务器只负责转发
    - 应用内部必须使用多线程才能返回响应
  answer: 1
  explain: |-
    A 错：那是更早的 CGI 模型的做法，WSGI 的意义恰恰是让应用跑在常驻进程里被反复调用。
    B 对：一请求一同步调用一返回，没有生命周期事件，也没有反向推送通道，这是 WSGI 的本质。
    C 错：WSGI 只有请求进响应出，应用无法主动推送，这正是它不支持 WebSocket 的原因。
    D 错：WSGI 不约束并发模型，多线程、多进程、协程托管由服务器决定，与应用签名无关。
- type: design
  question: 为一个 Python 服务设计技术方案：它既要提供常规 REST 接口，又要通过 WebSocket 给网页端推送实时行情。请给出框架与服务器选型、多进程部署方式，以及广播消息时的关键问题与解法。
  background: |-
    现有服务是 Flask 加 Gunicorn 的 WSGI 栈。产品要求增加行情推送，连接数峰值约 5000，行情每秒更新一次。
  rubric:
    - 指出 WSGI 无法承载 WebSocket，迁移到 ASGI 栈是前提
    - 框架给出 FastAPI 或 Django Channels 之一，并说明其 WebSocket 支持方式
    - 服务器选 uvicorn 或 daphne，说明 worker 进程数与 CPU 核数的关系
    - 指出多 worker 下 WebSocket 连接归属各自进程，跨进程广播必须借助 Redis pub/sub 等外部通道
    - 考虑发布更新时对长连接的排空与客户端重连策略
    - 提出连接数、推送延迟等监控指标
    - 给出权衡：若推送规模很小，可降级为轮询以保留现有 WSGI 栈
  reference: |-
    迁移路线：框架换成 FastAPI（或 Django Channels），服务器换成 uvicorn，REST 逻辑迁移成本低。WebSocket 端点用框架原生支持实现，连接对象保存在各 worker 进程内存中。
    关键问题：行情由行情源产生后需要广播到所有 worker 的所有连接，而进程内存互不可见，所以用 Redis pub/sub 作为跨进程总线，每个 worker 订阅行情频道并转发给自己的连接。
    部署与发布：worker 数约等于 CPU 核数；发布时先摘流量再逐 worker 优雅排空长连接，客户端实现断线重连与指数退避。
    监控：当前连接数、订阅积压、端到端推送延迟。若产品侧只是低频提醒，也可以保留 Flask 用轮询顶住，推迟架构迁移。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="asgd" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#64748b"/></marker></defs><rect x="10" y="18" width="60" height="28" rx="6" fill="#e0e7ff" stroke="#6366f1"/><text x="14" y="37" font-size="12">行情源</text><rect x="120" y="12" width="90" height="40" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="134" y="28" font-size="12">Redis</text><text x="130" y="44" font-size="12">pub/sub</text><rect x="16" y="92" width="86" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="24" y="108" font-size="12">worker 1</text><text x="24" y="124" font-size="12">uvicorn</text><rect x="126" y="92" width="86" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="134" y="108" font-size="12">worker 2</text><text x="134" y="124" font-size="12">uvicorn</text><rect x="238" y="92" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="246" y="116" font-size="12">浏览器</text><line x1="70" y1="32" x2="116" y2="32" stroke="#64748b" marker-end="url(#asgd)"/><line x1="60" y1="92" x2="130" y2="52" stroke="#64748b" marker-end="url(#asgd)"/><line x1="170" y1="52" x2="170" y2="88" stroke="#64748b" marker-end="url(#asgd)"/><line x1="212" y1="118" x2="234" y2="114" stroke="#64748b" marker-end="url(#asgd)"/></svg>
- type: reading
  question: 阅读下面这个最小的 ASGI 应用，说明每一行的作用以及一次浏览器请求的事件序列。
  code: |-
    async def app(scope, receive, send):
        if scope["type"] == "http":
            await send({"type": "http.response.start", "status": 200})
            await send({"type": "http.response.body", "body": b"hello"})
  annotation: |-
    第 1 行：ASGI 应用是一个 async 可调用对象，固定接收三个参数。scope 是连接级元信息字典，包含连接类型（http 或 websocket）、路径、请求头等；receive 与 send 是两个异步通道，用于收发协议事件。
    第 1 行（续）：函数声明为 async，意味着它运行在事件循环上，await 时可以挂起，让同一进程里的其他连接继续被处理。
    第 2 行：通过 scope 的 type 字段区分连接种类。同一份应用既能处理 http 请求也能处理 websocket 连接，这是 ASGI 与 WSGI 的关键差异之一。
    第 3 行：send 一个 http.response.start 事件，携带状态码与响应头，告诉服务器响应元信息已就绪。
    第 4 行：send 一个 http.response.body 事件，携带字节串主体，服务器收到后把响应写给客户端。分两次发送对应「先头后体」的事件模型。
    事件序列：浏览器发起请求，服务器建立 HTTP 连接并把 scope 交给应用，应用经 send 通道先后发出 start 与 body 两个事件，服务器写出响应后本次请求处理结束。
```
