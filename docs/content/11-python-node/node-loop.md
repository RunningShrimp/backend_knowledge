---
id: node-loop
title: Node 事件循环
module: 11-Python与Node
level: L1
hot2026: false
sources:
  - name: Node.js 面试题 - 掘金
    url: https://juejin.cn/post/7236325900719783995
  - name: Node.js 面试题整理 - 牛客网
    url: https://www.nowcoder.com/discuss/515670730776772608
oneLiner: 单线程事件循环轮流处理回调，IO 交给底层线程池
prerequisites: []
links:
  - id: os-io-model
    reason: 事件循环的底层是操作系统提供的 I/O 多路复用
interview:
  q: Node 是单线程的吗？
  points: JS 执行单线程；libuv 线程池处理文件 IO/DNS；CPU 密集任务会阻塞循环
---

## 生活类比

一个只有一位柜员的银行柜台（主线程）：柜员本人只做「核对材料并盖章」（执行你的 JS 回调），去档案室取材料（文件 IO）、查系统（DNS 解析）这类跑腿活都交给后台的助理团队（libuv 线程池）。顾客再多，柜台前也永远只有一个人在办业务，但等待的活都被外包了，柜员几乎不用干等。

类比成立的地方：柜员确实只有一位，办事窗口同时只有一个，这就是「Node 单线程」的确切含义。失效的地方：如果核对盖章本身极慢（CPU 密集的 JS 计算），柜台照样大排长龙——助理再多也帮不上忙，因为章只能柜员盖。

## 动画分镜

传送带（事件循环）分段亮灯轮流运转：定时器区、轮询区、检查区依次亮起；每跑完一段，插队通道（微任务队列）先被清空一次；背景里线程池的小人默默搬着文件往来，主线程的章始终只有一枚。

```steps
- title: 同步代码执行
  desc: 主调用栈清空之后，才会进入事件循环开始处理回调
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="110" height="100" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="60" y="95" font-size="13">调用栈</text><circle cx="230" cy="60" r="26" fill="#fde68a" stroke="#d97706"/><text x="206" y="65" font-size="12">宏任务</text><circle cx="230" cy="130" r="22" fill="#d9f99d" stroke="#65a30d"/><text x="208" y="135" font-size="12">微任务</text></svg>
- title: 清空微任务
  desc: 每个阶段结束后先清空 Promise 与 nextTick 微任务队列
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="nl2" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#65a30d"/></marker></defs><rect x="20" y="60" width="100" height="60" rx="8" fill="#d9f99d" stroke="#65a30d"/><text x="34" y="86" font-size="12">微任务队列</text><text x="34" y="104" font-size="12">Promise</text><line x1="120" y1="90" x2="180" y2="90" stroke="#65a30d" marker-end="url(#nl2)"/><rect x="184" y="60" width="110" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="198" y="86" font-size="12">逐个清空</text><text x="198" y="104" font-size="12">清完才下一阶段</text></svg>
- title: timers 阶段
  desc: 处理到期的 setTimeout 与 setInterval 注册的回调
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="56" width="110" height="64" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="40" y="82" font-size="13">timers 阶段</text><text x="40" y="102" font-size="12">setTimeout 到期</text><circle cx="240" cy="88" r="34" fill="#fde68a" stroke="#d97706"/><line x1="240" y1="88" x2="240" y2="62" stroke="#b45309" stroke-width="3"/><line x1="240" y1="88" x2="260" y2="98" stroke="#b45309" stroke-width="3"/></svg>
- title: poll 阶段
  desc: 取出网络等 IO 就绪事件，执行对应的回调函数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="56" width="110" height="64" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="38" y="82" font-size="13">poll 阶段</text><text x="38" y="102" font-size="12">网络 IO 就绪</text><rect x="200" y="56" width="96" height="64" rx="8" fill="#eff6ff" stroke="#60a5fa"/><text x="214" y="82" font-size="12">socket 事件</text><text x="214" y="102" font-size="12">执行回调</text><line x1="134" y1="88" x2="196" y2="88" stroke="#3b82f6"/></svg>
- title: check 阶段
  desc: 执行 setImmediate 注册的回调，总在本轮 poll 之后
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="56" width="110" height="64" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="38" y="82" font-size="13">check 阶段</text><text x="38" y="102" font-size="12">setImmediate</text><rect x="200" y="56" width="96" height="64" rx="8" fill="#f0fdf4" stroke="#4ade80"/><text x="212" y="82" font-size="12">立即回调</text><text x="212" y="102" font-size="12">本轮执行</text><line x1="134" y1="88" x2="196" y2="88" stroke="#16a34a"/></svg>
- title: 循环往复
  desc: 无事可做时线程阻塞在多路复用调用上等待新事件，并不空转
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><path d="M160,44 A56,56 0 1,1 159.9,44" fill="none" stroke="#64748b" stroke-width="3"/><polygon points="214,128 232,136 220,150" fill="#64748b"/><rect x="120" y="16" width="80" height="28" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="128" y="35" font-size="12">timers</text><rect x="216" y="76" width="86" height="28" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="230" y="95" font-size="12">poll</text><rect x="120" y="140" width="80" height="28" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="128" y="159" font-size="12">check</text><rect x="18" y="76" width="86" height="28" rx="6" fill="#fde68a" stroke="#d97706"/><text x="26" y="95" font-size="12">微任务</text></svg>
```

## 正文讲解

线上偶发怪事：某个接口平时 5 毫秒返回，但只要运营导出一次大报表，全服务所有接口一起卡住十几秒。原因往往就一行代码——在请求回调里写了同步的大循环。要理解它，必须理解 Node 事件循环（event loop）。

Node 的 JS 代码确实跑在单个主线程上：同一时刻只有一段 JS 在执行。它之所以能扛住上万并发连接，靠的是把「等待」外包出去——网络 IO 的就绪监听交给操作系统提供的 I/O 多路复用（epoll 等机制），文件读写和 DNS 解析这类操作系统没有就绪通知的活，交给 libuv 维护的线程池。主线程自己只做最擅长的事：执行你写的回调函数。

事件循环就是主线程的工作日程表。以 Node 20 为参照，它按阶段轮流运转：timers 阶段处理到期的 setTimeout 与 setInterval 回调；poll 阶段处理网络等 IO 事件的回调；check 阶段执行 setImmediate 注册的回调；每个阶段切换之间还会先清空微任务队列（Promise 回调与 process.nextTick），它们优先级更高。没有事件可处理时，线程就阻塞在多路复用调用上等新事件，并不空转烧 CPU。

结论顺着就出来了：回调执行得再快，一个 10 秒的同步循环也会让日程表停摆 10 秒，所有请求陪绑。所以 CPU 密集计算必须移出主线程——这正是后面 cluster 与 worker_threads 两个知识点存在的理由。

```quiz
- type: single
  question: 在请求回调里写了一个需要 10 秒的同步 for 循环，这期间新请求到达会发生什么？
  options:
    - 新请求由另一个线程立即处理，互不影响
    - 新请求的连接可以被接受，但它的回调要等循环空出来才会执行
    - Node 自动把同步循环移到线程池，主循环不受影响
    - 新请求直接被操作系统拒绝，无法建立 TCP 连接
  answer: 1
  explain: |-
    A 错：JS 代码只在主线程执行，Node 不会自动把回调分给其他线程。
    B 对：TCP 连接与数据接收由操作系统完成，但处理该请求的回调必须等主线程的事件循环轮到它，期间所有请求一起排队。
    C 错：libuv 线程池只承担文件 IO、DNS 等特定任务，用户写的同步 JS 循环永远在主线程。
    D 错：连接由内核完成握手，通常仍能建立，卡住的是应用层处理，表现为超时而非拒绝连接。
- type: multi
  question: 下列哪些工作默认由 libuv 线程池完成，而不是主线程？
  options:
    - 文件读写 fs.readFile
    - dns.lookup 域名解析
    - TCP socket 数据收发
    - 执行 V8 字节码
  answer: [0, 1]
  explain: |-
    A 对：文件系统 IO 没有通用的内核就绪通知，默认交给线程池执行阻塞调用。
    B 对：dns.lookup 调用系统的 getaddrinfo，属于阻塞调用，由线程池执行以免卡住主线程。
    C 错：网络 socket 的就绪由 epoll 等多路复用通知，主线程直接处理回调，不占线程池。
    D 错：JS 的编译与执行永远在主线程，这正是「Node 单线程」的确切含义。
- type: sort
  question: 依次写下三行代码：同步输出 A；setTimeout 里输出 B；Promise.then 里输出 C。控制台的实际输出顺序是什么？
  options:
    - setTimeout 回调 B
    - 同步日志 A
    - Promise 回调 C
  answer: [1, 2, 0]
  explain: 同步代码最先执行输出 A；主栈清空后先清空微任务队列输出 C；最后才进入 timers 阶段执行宏任务输出 B。顺序为 A、C、B，考察微任务优先于宏任务的规则。
```
