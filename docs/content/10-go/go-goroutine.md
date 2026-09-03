---
id: go-goroutine
title: Goroutine 与并发单元
module: 10-Go
level: L1
hot2026: false
sources:
  - name: Golang 社招面经集合 - 牛客网
    url: https://www.nowcoder.com/discuss/842908696819593216
  - name: Go 语言笔试面试题(并发编程) - 极客兔兔
    url: https://geektutu.com/post/qa-golang-3.html
oneLiner: go 关键字启动的轻量协程，由运行时调度，成本远低于线程
prerequisites: [os-process-thread]
links:
  - id: os-process-thread
    reason: goroutine 是用户态并发单元，需先理解线程的创建与切换成本
  - id: os-io-model
    reason: goroutine 阻塞在网络 I/O 时由 netpoller 转为非阻塞等待
interview:
  q: goroutine 与内核线程的区别是什么？
  points: goroutine 是运行时调度的用户态协程；初始栈约 2KB 且可动态伸缩；创建与切换不陷入内核；单进程可承载数十万 goroutine；线程由内核调度，栈通常以 MB 计
---

## 生活类比

一家奶茶店只有 3 名正式员工（内核线程），却能同时挂出 500 张订单小票（goroutine）：小票只记录"做什么"，真正动手的始终是那几位员工，他们按顺序轮流处理即可。类比成立在"任务凭证便宜、执行者昂贵"这一层。失效之处在于订单小票不会自己挑人——真实 goroutine 背后是运行时调度器在挑选执行线程，谁先谁后、何时让路、去别人队列偷任务（详见 GMP 知识点），这些都是类比没有覆盖的机制。

## 动画分镜

镜头对准一面贴满小票的订单墙，每来一个新订单（go 语句）就贴上一张极小的纸条，用尺寸表现成本低；随后镜头切到 3 名员工从墙上取单干活，员工编号始终不变而手中订单不断更换，表现线程与 goroutine 的解耦；最后一个镜头，店长拉闸（main 返回），墙上所有未完成的订单瞬间被撤下，强调程序退出不做任何等待。

```steps
- title: 主协程启动
  desc: main 函数本身运行在运行时创建的主 goroutine 上
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="66" width="100" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="94" font-size="14" text-anchor="middle">main</text><circle cx="52" cy="88" r="10" fill="#14b8a6"/><text x="30" y="66" font-size="13">G0</text></svg>
- title: go 起一个任务
  desc: go handle(conn) 立即返回，任务进入就绪队列等待调度
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="56" cy="90" r="10" fill="#14b8a6"/><text x="34" y="70" font-size="13">G0</text><line x1="68" y1="90" x2="146" y2="90" stroke="#0d9488"/><polygon points="146,85 158,90 146,95" fill="#0d9488"/><rect x="168" y="68" width="120" height="44" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="228" y="95" font-size="13" text-anchor="middle">就绪队列</text></svg>
- title: 运行时调度
  desc: 少量内核线程轮流执行海量 goroutine，切换在用户态完成
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="54" height="50" rx="6" fill="#fef3c7" stroke="#d97706"/><text x="67" y="90" font-size="13" text-anchor="middle">M1</text><rect x="140" y="60" width="54" height="50" rx="6" fill="#fef3c7" stroke="#d97706"/><text x="167" y="90" font-size="13" text-anchor="middle">M2</text><circle cx="262" cy="66" r="9" fill="#14b8a6"/><circle cx="286" cy="90" r="9" fill="#14b8a6"/><circle cx="262" cy="114" r="9" fill="#14b8a6"/><text x="228" y="152" font-size="13">多个 G 排队</text></svg>
- title: 栈按需增长
  desc: 初始栈约 2KB，调用变深时运行时自动复制扩容（Go 1.21 语境）
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="46" width="70" height="84" fill="#f1f5f9" stroke="#64748b"/><rect x="170" y="30" width="90" height="116" fill="#ccfbf1" stroke="#14b8a6"/><line x1="142" y1="88" x2="162" y2="88" stroke="#0d9488"/><polygon points="162,83 174,88 162,93" fill="#0d9488"/><text x="82" y="152" font-size="13">2KB</text><text x="182" y="152" font-size="13">扩容后</text></svg>
- title: 主退出即全停
  desc: main 返回时进程直接结束，未完成的 goroutine 不被等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="66" y="68" width="188" height="42" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="160" y="94" font-size="14" text-anchor="middle">main 返回 进程退出</text><circle cx="40" cy="89" r="9" fill="#94a3b8"/><circle cx="282" cy="89" r="9" fill="#94a3b8"/><text x="24" y="70" font-size="13">G</text><text x="276" y="70" font-size="13">G</text></svg>
```

## 正文讲解

想象你接手一个老服务：每个客户端连接分配一个线程。上线 5000 个连接后内存爆炸——因为内核线程的栈动辄以 MB 计，创建销毁还要陷入内核（这些通用成本在操作系统域的进程与线程知识点中已展开，这里不再重复）。Go 给出的答案是 goroutine（协程）：在任意函数调用前加 `go` 关键字，函数体就作为一个轻量任务被丢进运行时的就绪队列，`go` 语句立刻返回、绝不等待执行结果。它的便宜体现在三点。第一，初始栈只有约 2KB，并随调用深度自动伸缩；第二，调度发生在用户态，切换成本远低于内核线程切换；第三，成千上万个 goroutine 由少量内核线程复用执行，一个进程轻松挂起数十万个任务。随之而来的是新手第一坑：main 一返回，整个进程直接退出，你 `go` 出去的后台任务全部夭折。所以启动 goroutine 后必须用某种等待机制（channel 或 WaitGroup，后续知识点详解）等它们干完活。记住这条工程纪律——启动了谁，就要负责等到谁。

```quiz
- type: multi
  question: 关于 goroutine 与内核线程的对比，下列说法正确的有哪些？
  options:
    - goroutine 初始栈约 2KB 且可动态增长，线程栈通常以 MB 计
    - goroutine 的调度在用户态由 Go 运行时完成，一般不陷入内核
    - goroutine 的最大数量受 CPU 核心数限制
    - 一个 goroutine 一旦开始运行就必须固定绑定同一个内核线程
  answer: [0, 1]
  explain: |-
    选项 0 正确：goroutine 采用连续栈按需增长，初始约 2KB；内核线程栈通常默认 1 到 8MB。
    选项 1 正确：调度决策、队列管理都在用户态完成，只有真正执行计算时才占用线程。
    选项 2 错误：goroutine 数量主要受内存限制，与 CPU 核心数无关，核心数只决定同一时刻真正并行执行的数量。
    选项 3 错误：goroutine 与线程是解耦的，运行时可以把同一个 G 放到不同的 M 上执行，这正是 GMP 模型的核心设计。
- type: judge
  question: main 函数返回时，程序会等待所有未结束的 goroutine 执行完毕后再退出。
  answer: false
  explain: |-
    错误。main 返回意味着进程直接终止，运行时不会等待其他 goroutine，它们会被强制丢弃。因此启动 goroutine 后需要用 channel、WaitGroup 或 context 等机制显式等待或管理其生命周期。
- type: single
  question: 在 Go 中启动一个新的 goroutine 执行函数 work 的正确写法是？
  options:
    - work()
    - go work()
    - spawn work()
    - thread work()
  answer: 1
  explain: |-
    选项 0 错误：这是普通函数调用，同步执行完才返回，不会产生新 goroutine。
    选项 1 正确：go 关键字加函数调用即异步启动一个 goroutine，语句本身立即返回。
    选项 2 错误：Go 没有 spawn 关键字。
    选项 3 错误：Go 没有 thread 关键字，语言层面也不暴露创建线程的 API。
```
