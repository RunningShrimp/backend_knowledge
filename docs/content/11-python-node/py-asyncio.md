---
id: py-asyncio
title: asyncio 与协程
module: 11-Python与Node
level: L2
hot2026: false
sources:
  - name: asyncio — Python 官方文档
    url: https://docs.python.org/3/library/asyncio.html
  - name: Python面经 - 牛客网
    url: https://www.nowcoder.com/feed/main/detail/38645c0fc0644293b888b7befb422311
oneLiner: 协程在 await 处主动让出，事件循环趁机调度其他任务
prerequisites: [py-gil, os-io-model]
links:
  - id: os-io-model
    reason: asyncio 事件循环底层依赖 epoll 等 I/O 多路复用
  - id: py-gil
    reason: 协程并发与多线程并发是 Python 处理并发的两条互补路线
interview:
  q: 在协程里写 time.sleep 会发生什么？
  points: 会阻塞整个事件循环，所有协程一起停摆；必须使用 await asyncio.sleep 等异步版本，让协程在等待时交还控制权
---

## 生活类比

一个手脚麻利的服务员（事件循环）照看十张桌子：给 3 号桌点完单，把单子递给后厨（发起 IO）后不等菜，立刻去服务 5 号桌；后厨喊一声「3 号桌好了」（IO 就绪通知），他再端菜过去。

类比成立的地方：服务员的高效率来自「等待时切换」，同一时刻他仍然只做一件事，这就是单线程并发。失效的地方：如果服务员自己下厨炒菜（执行 CPU 密集计算），所有桌子只能干等——协程世界里，CPU 密集任务会卡住整个循环，这与服务员的比喻完全一致。

## 动画分镜

中央一个圆形调度器自转，周围三张协程卡片各自停在 await 处并变灰冒泡；某张卡片的网络包到达后亮起，调度器把它拾起执行到下一个 await 又轻轻放下，全程调度器只在卡片之间移动。

```steps
- title: 创建协程
  desc: 调用 async 函数只生成协程对象，函数体一行都不执行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="110" height="56" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="34" y="84" font-size="13">fetch( )</text><text x="34" y="104" font-size="12">只返回协程对象</text><polygon points="170,74 206,88 170,102" fill="#c7d2fe"/><rect x="216" y="60" width="86" height="56" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="228" y="84" font-size="13">协程对象</text><text x="228" y="104" font-size="12">尚未执行</text></svg>
- title: 循环驱动
  desc: asyncio.run 把协程交给事件循环，由它决定何时执行哪个协程
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="90" cy="90" r="40" fill="#fef9c3" stroke="#eab308"/><text x="56" y="86" font-size="13">事件循环</text><text x="62" y="104" font-size="12">run( )</text><rect x="190" y="34" width="100" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="204" y="56" font-size="12">协程 fetch</text><rect x="190" y="96" width="100" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="204" y="118" font-size="12">协程 save</text><line x1="130" y1="76" x2="186" y2="54" stroke="#64748b"/><line x1="130" y1="104" x2="186" y2="112" stroke="#64748b"/></svg>
- title: await 让出
  desc: 执行到 await 的未就绪 IO 时协程挂起，控制权交还事件循环
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="asy3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#dc2626"/></marker></defs><rect x="16" y="64" width="120" height="48" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="28" y="86" font-size="12">协程执行到</text><text x="28" y="104" font-size="13">await 处</text><line x1="136" y1="88" x2="180" y2="88" stroke="#dc2626" marker-end="url(#asy3)"/><circle cx="230" cy="88" r="30" fill="#fee2e2" stroke="#dc2626"/><text x="206" y="84" font-size="12">挂起</text><text x="206" y="100" font-size="12">等待 IO</text><text x="86" y="150" font-size="12">控制权交还事件循环</text></svg>
- title: 就绪恢复
  desc: IO 完成后协程被标记就绪，事件循环把它从挂起点恢复执行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="asy4" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#16a34a"/></marker></defs><rect x="16" y="64" width="110" height="48" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="28" y="86" font-size="12">IO 完成</text><text x="28" y="104" font-size="12">回调入队</text><line x1="126" y1="88" x2="180" y2="88" stroke="#16a34a" marker-end="url(#asy4)"/><rect x="184" y="64" width="120" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="196" y="86" font-size="12">协程被恢复</text><text x="196" y="104" font-size="12">继续往下执行</text></svg>
- title: 阻塞全停
  desc: 在协程里调用 time.sleep 等同步阻塞，整个事件循环被卡住
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="90" cy="90" r="40" fill="#fecaca" stroke="#dc2626"/><text x="56" y="86" font-size="13">事件循环</text><text x="62" y="104" font-size="12">已卡死</text><rect x="190" y="34" width="104" height="34" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="198" y="56" font-size="12">time.sleep(3)</text><rect x="190" y="96" width="104" height="34" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="198" y="118" font-size="12">所有协程停摆</text><line x1="132" y1="90" x2="186" y2="90" stroke="#dc2626"/></svg>
```

## 正文讲解

你写了一个聚合接口：依次调用商品、库存、优惠券三个下游服务，每个约 100 毫秒，总耗时 300 毫秒。用 asyncio 改造后变成约 100 毫秒——三个请求同时发出去，谁先回来先处理谁。这就是协程（coroutine）的价值：单线程内的并发等待。

理解 asyncio 抓住三个角色。async def 函数被调用时并不执行，而是返回一个协程对象，它是一份「待执行的任务说明书」。事件循环（event loop）是唯一的执行者，asyncio.run 把协程交给它调度。await 是任务让出控制权的时刻：协程执行到 await 一个未就绪的 IO 操作时主动挂起，循环转去跑别的协程；IO 完成后循环再把协程从挂起点恢复。写法是同步的顺序语句，执行却是异步的交错，这就是 async/await 被称为语法糖的原因。

协程并发与上一节的 GIL 并不矛盾：协程是单线程内的切换，靠「等待重叠」提速，不涉及并行计算，也就不受 GIL 约束；多线程是操作系统级的并发。两条路线互补——IO 密集用协程，CPU 密集用多进程。

最容易踩的坑也在这里：在协程里写了 time.sleep、同步的数据库驱动或大计算，整个事件循环都会被卡住，所有协程一起停摆。凡是等待，都要用异步版本——asyncio.sleep、异步 HTTP 客户端、异步数据库驱动，这是一条铁律。

```quiz
- type: single
  question: 定义了 async def fetch(): return 1，然后调用 fetch()，会发生什么？
  options:
    - 函数体立即执行并返回数字 1
    - 抛出 TypeError，async 函数不能直接调用
    - 返回一个协程对象，函数体并未执行
    - 自动在新建线程里执行函数体
  answer: 2
  explain: |-
    A 错：async 函数被调用只创建协程对象，函数体一行都不会执行，直到被 await 或交给事件循环。
    B 错：async 函数可以直接调用，只是返回值是协程对象而不是函数结果；把协程对象当数字用才会报错。
    C 对：协程对象是待执行任务的说明书，需要 await 它或由 asyncio.run 等驱动执行。
    D 错：协程不创建线程，它依附于事件循环所在的线程，靠让出与恢复实现并发。
- type: scenario
  scenario: |-
    一个聚合接口需要调用三个互相独立的下游 HTTP 服务，每个耗时约 100 毫秒。初版代码依次 await 三个请求，接口总耗时约 300 毫秒，超出预算。
  question: 改用 asyncio 后总耗时最接近多少？关键改动是什么？
  options:
    - 仍约 300 毫秒，asyncio 只能减少内存不能省时间
    - 约 100 毫秒，用 asyncio.gather 让三个请求并发等待
    - 约 0 毫秒，await 会跳过网络等待
    - 约 33 毫秒，三个请求被拆到三个线程并行
  answer: 1
  explain: |-
    A 错：串行 await 才是 300 毫秒的根源；asyncio 恰恰能通过并发等待缩短总耗时。
    B 对：三个请求互相独立，gather 把它们一起交给事件循环，总耗时约等于最慢的一个，约 100 毫秒。
    C 错：await 不会消除等待，只是等待期间让循环去服务别的任务。
    D 错：协程不使用线程；即使拆线程，总耗时也不会低于最慢的单次请求。
- type: code
  question: 模拟事件循环调度协程任务。tasks 中每项为名称、就绪时刻 readyAt、处理时长 cost。从时刻 0 开始，每次从已就绪（readyAt 不大于当前时刻）的任务中选 readyAt 最小者执行，readyAt 相同则选输入顺序靠前者；若当前没有就绪任务，把时间直接推进到最早的就绪时刻。执行一个任务时时间前进其 cost。返回按执行顺序排列的名称数组。
  entry: runLoop
  starter: |-
    function runLoop(tasks) {
      // tasks 形如 [["db", 0, 3], ["api", 1, 2]]
      // 返回执行顺序的名称数组
    }
  tests:
    - input: [[["db", 0, 3], ["api", 1, 2], ["log", 2, 1]]]
      expect: ["db", "api", "log"]
      name: 按就绪顺序调度
    - input: [[["a", 0, 1], ["b", 1, 1], ["c", 0, 3]]]
      expect: ["a", "c", "b"]
      name: 就绪者优先且同刻按输入序
    - input: [[["late", 5, 1], ["early", 0, 4]]]
      expect: ["early", "late"]
      name: 时空闲则推进到就绪时刻
    - input: [[["only", 0, 2]]]
      expect: ["only"]
      name: 单任务直接执行
  solution: |-
    function runLoop(tasks) {
      const left = [];
      for (let i = 0; i < tasks.length; i++) {
        left.push({ name: tasks[i][0], readyAt: tasks[i][1], cost: tasks[i][2], idx: i });
      }
      let time = 0;
      const order = [];
      while (left.length > 0) {
        let pick = -1;
        for (let i = 0; i < left.length; i++) {
          if (left[i].readyAt <= time) {
            if (pick === -1 || left[i].readyAt < left[pick].readyAt ||
                (left[i].readyAt === left[pick].readyAt && left[i].idx < left[pick].idx)) {
              pick = i;
            }
          }
        }
        if (pick === -1) {
          let minAt = left[0].readyAt;
          for (let i = 1; i < left.length; i++) {
            if (left[i].readyAt < minAt) minAt = left[i].readyAt;
          }
          time = minAt;
          pick = 0;
          for (let i = 1; i < left.length; i++) {
            if (left[i].idx < left[pick].idx) pick = i;
          }
        }
        const t = left.splice(pick, 1)[0];
        order.push(t.name);
        time = time + t.cost;
      }
      return order;
    }
  hint: 每轮先扫一遍找 readyAt 最小的就绪任务；找不到就把时钟跳到最小的 readyAt。
```
