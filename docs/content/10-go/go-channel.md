---
id: go-channel
title: Channel 与 CSP 模型
module: 10-Go
level: L2
hot2026: false
sources:
  - name: 字节后端一面面经 - 牛客网
    url: https://www.nowcoder.com/discuss/648273029868400640
  - name: Go Channel 面试题 - golangstar
    url: https://golangstar.cn/go_series/go_interview/channel_interview.html
oneLiner: 通过通信共享内存，channel 是 goroutine 之间传值的管道
prerequisites: [go-goroutine]
links:
  - id: mq-why
    reason: channel 是进程内的消息队列，削峰与解耦思想与 MQ 一脉相承
  - id: go-goroutine
    reason: channel 的发送与接收语义围绕 goroutine 的阻塞与唤醒展开
interview:
  q: 向 nil channel 和已关闭的 channel 发送数据分别会怎样？
  points: 向 nil channel 发送或接收都会永久阻塞；向已关闭 channel 发送会 panic；重复 close 也会 panic；关闭后接收会先取完缓冲区剩余数据再得到零值
---

## 生活类比

无缓冲 channel 像当面交接的挂号信：快递员必须亲手递到你手里才能离开，也就是发送方一直阻塞到接收方就绪；带缓冲 channel 像小区快递柜：柜子没满，投递完就走人，柜子满了快递员只能在旁边等柜空。类比成立在"容量决定阻塞时机"这一点上。失效之处有二：快递柜塞满只会让快递员干等，而 channel 的等待队列由运行时精确唤醒；快递柜也不会有"打烊广播"，而 close 一个 channel 相当于向所有接收方广播"以后不会再有新件"，这是它作为控制信号的关键用法。

## 动画分镜

传送带上并排放三格缓冲区，工人 G1 从左侧不断放包裹，工人 G2 从右侧取包裹；缓冲区放满时 G1 头顶冒出等待气泡并挂到传送带旁的等待椅上，G2 一取货他就被叫醒继续投递；最后镜头里管理员按下红色关闭按钮，指示灯变红，G2 取完余货后从空带子上拿到一张"打烊"字条，表现零值返回。

```steps
- title: 创建通道
  desc: make(chan int) 无缓冲，make(chan int, 3) 带 3 格缓冲
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="66" width="60" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="100" y="94" font-size="13" text-anchor="middle">无缓冲</text><rect x="170" y="66" width="90" height="44" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="215" y="94" font-size="13" text-anchor="middle">缓冲 3</text></svg>
- title: 发送入队
  desc: ch <- v 把数据放到队尾，缓冲未满则发送方立即返回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="88" r="10" fill="#14b8a6"/><text x="30" y="68" font-size="13">G1</text><rect x="90" y="66" width="150" height="44" fill="#e0f2fe" stroke="#0284c7"/><line x1="150" y1="66" x2="150" y2="110" stroke="#0284c7"/><circle cx="215" cy="88" r="9" fill="#14b8a6"/><line x1="60" y1="88" x2="196" y2="88" stroke="#0d9488"/><polygon points="196,83 208,88 196,93" fill="#0d9488"/></svg>
- title: 接收出队
  desc: 接收方从队首取走数据，先进先出顺序由通道保证
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="66" width="150" height="44" fill="#e0f2fe" stroke="#0284c7"/><circle cx="95" cy="88" r="9" fill="#0d9488"/><circle cx="140" cy="88" r="9" fill="#14b8a6"/><circle cx="270" cy="88" r="10" fill="#fbbf24"/><text x="250" y="68" font-size="13">G2</text><line x1="232" y1="88" x2="252" y2="88" stroke="#d97706"/><polygon points="252,83 264,88 252,93" fill="#d97706"/></svg>
- title: 满则阻塞
  desc: 缓冲放满后发送方挂起，进入该通道的发送等待队列
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="66" width="150" height="44" fill="#e0f2fe" stroke="#0284c7"/><circle cx="95" cy="88" r="9" fill="#0d9488"/><circle cx="140" cy="88" r="9" fill="#0d9488"/><circle cx="185" cy="88" r="9" fill="#0d9488"/><circle cx="270" cy="140" r="10" fill="#fca5a5"/><text x="236" y="170" font-size="13">G1 等待中</text><circle cx="270" cy="40" r="10" fill="#fbbf24"/></svg>
- title: 接收唤醒
  desc: 接收方取走数据，运行时唤醒队首等待的发送方
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="66" width="150" height="44" fill="#e0f2fe" stroke="#0284c7"/><circle cx="140" cy="88" r="9" fill="#0d9488"/><circle cx="185" cy="88" r="9" fill="#0d9488"/><circle cx="60" cy="140" r="10" fill="#4ade80"/><text x="30" y="170" font-size="13">G1 被唤醒</text><line x1="72" y1="132" x2="120" y2="112" stroke="#16a34a"/><polygon points="118,104 130,108 122,118" fill="#16a34a"/><circle cx="270" cy="40" r="10" fill="#fbbf24"/></svg>
- title: close 广播
  desc: close 后接收方取完余量得到零值，相当于打烊广播
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="66" width="180" height="44" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="160" y="94" font-size="13" text-anchor="middle">已关闭 红灯</text><rect x="120" y="126" width="80" height="30" rx="4" fill="#f1f5f9" stroke="#64748b"/><text x="160" y="147" font-size="13" text-anchor="middle">零值</text></svg>
```

## 正文讲解

后台任务算完了，结果怎么交给主流程？老办法是共享一个 map 加锁读写，写多了就会发现锁的粒度、谁加谁解全是心智负担。Go 的口号是"不要通过共享内存来通信，而要通过通信来共享内存"（CSP，Communicating Sequential Processes 模型），载体就是 channel：`ch <- v` 发送，`v := <-ch` 接收，数据像流水线一样在 goroutine 之间单向流动。关键在阻塞语义。无缓冲 channel 是同步交接，发送方必须等到接收方就绪才能返回；带缓冲 channel 则像一个定长队列，不满不阻塞。三条铁律必须背下来：向 nil channel 收发永久阻塞；向已关闭的 channel 发送会 panic；channel 被 close 后，接收方先把缓冲区余货取完，之后每次接收都立刻得到元素类型的零值，配合 `v, ok := <-ch` 的 ok 标志即可感知"打烊"。工程上最常见的翻车是"向已关闭 channel 发送导致 panic"，所以原则是只由发送方关闭、且通常只关一次；关闭广播还常被当作退出信号，让多个 goroutine 同时听到收工哨声。

```quiz
- type: single
  question: 向一个已经 close 的 channel 发送数据，会发生什么？
  options:
    - 发送方永久阻塞
    - 触发 panic
    - 数据被静默丢弃
    - channel 自动重新打开
  answer: 1
  explain: |-
    选项 0 错误：永久阻塞是向 nil channel 发送的行为，不是向已关闭 channel。
    选项 1 正确：向已关闭的 channel 发送数据会触发运行时 panic，这是语言规范的明确行为。
    选项 2 错误：Go 不会静默丢弃数据，这类错误都显式崩溃暴露，方便定位。
    选项 3 错误：channel 无法重新打开，close 是单向且不可逆的。
- type: scenario
  scenario: |-
    某订单服务用容量为 2 的带缓冲 channel 在下单与发货两个 goroutine 之间传递订单号。
    当前缓冲区已有 2 条订单，此时发货方尚未取货，第二个下单 goroutine 执行了一次发送，随后发货方执行了一次接收。
    请判断这一先一后两次操作的整体结果。
  question: 第二个下单方的发送与发货方的接收，最终结果是什么？
  options:
    - 发送方永久阻塞，因为缓冲区已满
    - 发送方先阻塞进入等待队列，发货方接收一条后被唤醒并完成发送
    - 发送成功，缓冲区临时扩容纳入第 3 条数据
    - 发送触发 panic，程序崩溃
  answer: 1
  explain: |-
    选项 0 错误：只有缓冲区满且再无接收者时才会永久阻塞，这里随后发生了接收。
    选项 1 正确：缓冲区满时发送方挂起进入发送等待队列；接收方从缓冲区取走一条后，运行时唤醒队首发送方完成交接。
    选项 2 错误：channel 容量在 make 时固定，不存在临时扩容。
    选项 3 错误：缓冲区满只会阻塞，不会 panic，panic 只发生在向已关闭 channel 发送等场景。
- type: code
  question: 用 JS 模拟带缓冲 channel 的收发语义。capacity 为缓冲容量，ops 为操作序列，元素为 ["send", 值] / ["recv"] / ["close"]。返回每步结果，send 成功为 "ok"，缓冲满且无等待接收者时为 "blocked"，向已关闭通道 send 为 "panic"；recv 依次取缓冲区余货、再取等待中的 send 值，都取不到且已关闭时为 "zero"，未关闭时为 "blocked"。
  entry: simulateChannel
  starter: |-
    function simulateChannel(capacity, ops) {
      // 请实现
    }
  tests:
    - input: [2, [["send","a"],["send","b"],["send","c"],["recv"],["recv"],["recv"]]]
      expect: ["ok","ok","blocked","a","b","c"]
      name: 满后阻塞再被逐条取走
    - input: [1, [["send","x"],["close"],["send","y"],["recv"],["recv"]]]
      expect: ["ok","ok","panic","x","zero"]
      name: 关闭后发送 panic 接收零值
    - input: [0, [["recv"],["send","v"]]]
      expect: ["blocked","ok"]
      name: 无缓冲通道先收阻塞后直接交接
  solution: |-
    function simulateChannel(capacity, ops) {
      const buf = [];
      const sendQ = [];
      let recvWaiters = 0;
      let closed = false;
      const out = [];
      for (const op of ops) {
        if (op[0] === "send") {
          if (closed) { out.push("panic"); continue; }
          if (recvWaiters > 0) { recvWaiters--; out.push("ok"); }
          else if (buf.length < capacity) { buf.push(op[1]); out.push("ok"); }
          else { sendQ.push(op[1]); out.push("blocked"); }
        } else if (op[0] === "recv") {
          if (buf.length > 0) out.push(buf.shift());
          else if (sendQ.length > 0) out.push(sendQ.shift());
          else if (closed) out.push("zero");
          else { recvWaiters++; out.push("blocked"); }
        } else {
          closed = true;
          out.push("ok");
        }
      }
      return out;
    }
  hint: 用数组当缓冲区，另一个数组存等待中的发送值，close 只需一个布尔标记
```
