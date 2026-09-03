---
id: go-sync
title: sync 并发原语
module: 10-Go
level: L2
hot2026: false
sources:
  - name: 百度二面：Go 并发原语解析 - 牛客网
    url: https://www.nowcoder.com/discuss/800056972962746368
  - name: Golang 大厂面试真题 - 稀土掘金
    url: https://juejin.cn/post/7417846306976874507
oneLiner: Mutex 等原语为共享内存提供互斥等待与一次性初始化
prerequisites: [go-goroutine]
links:
  - id: os-lock
    reason: 锁与临界区是操作系统通用概念，Mutex 是其在 Go 的落地
  - id: go-channel
    reason: channel 与 sync 原语是保护共享数据的两条思路，需懂得取舍
interview:
  q: Mutex、WaitGroup、sync.Once、atomic 分别解决什么问题？
  points: Mutex 保护临界区互斥访问，RWMutex 适合读多写少；WaitGroup 等待一组 goroutine 全部完成；sync.Once 保证初始化逻辑全局只执行一次；atomic 适合单个整型或指针变量的无锁原子读写
---

## 生活类比

sync.Mutex 像公共卫生间门锁：一次只许一人进入（互斥），门外的人排队等待（阻塞），但类比失效在两点——忘记解锁时编译器不会报错，只能靠 `defer mu.Unlock()` 这类纪律兜底，而卫生间的门不会自己记得开。sync.WaitGroup 像班级春游点名：老师（主 goroutine）等到报到人数（计数器）归零才发车（继续执行）；失效点在于计数器加减配对全靠人肉维护，多减一次会 panic，少加一次则永久等待。

## 动画分镜

画面中央是一块被反复涂改的白板（共享变量），两个工人同时伸手涂写导致数字错乱；随后白板装上门锁，同一时间只有持钥匙的工人能靠近，画面用钥匙的传递表现 Lock 与 Unlock；接着镜头切换为点名册，每完成一个任务划掉一格，格子清零后大巴发车；最后一格用天平表现 atomic 原子操作的不可分割。

```steps
- title: 竞态现场
  desc: 两个 goroutine 同时读改写同一变量，更新互相覆盖
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="60" width="80" height="54" rx="6" fill="#f1f5f9" stroke="#64748b"/><text x="160" y="94" font-size="14" text-anchor="middle">100</text><circle cx="60" cy="70" r="10" fill="#14b8a6"/><circle cx="60" cy="110" r="10" fill="#f97316"/><text x="36" y="52" font-size="13">G1</text><text x="36" y="140" font-size="13">G2</text><line x1="74" y1="72" x2="116" y2="82" stroke="#0d9488"/><line x1="74" y1="108" x2="116" y2="98" stroke="#ea580c"/></svg>
- title: 上锁互斥
  desc: mu.Lock() 拿不到锁就挂起，拿到锁才进入临界区
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="56" width="100" height="60" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="90" font-size="13" text-anchor="middle">临界区</text><circle cx="60" cy="86" r="10" fill="#4ade80"/><text x="40" y="66" font-size="13">持锁</text><circle cx="270" cy="86" r="10" fill="#fca5a5"/><text x="252" y="122" font-size="13">等待</text></svg>
- title: defer 解锁
  desc: defer mu.Unlock() 保证函数任何出口都释放锁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="40" width="140" height="100" rx="6" fill="#f8fafc" stroke="#64748b"/><text x="160" y="66" font-size="13" text-anchor="middle">函数体</text><rect x="150" y="120" width="20" height="14" fill="#fbbf24"/><text x="185" y="132" font-size="13">defer 解锁</text><line x1="230" y1="90" x2="266" y2="90" stroke="#0d9488"/><polygon points="266,85 278,90 266,95" fill="#0d9488"/></svg>
- title: WaitGroup 点名
  desc: Add 登记 Done 报到，Wait 阻塞直到计数归零
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="60" width="180" height="56" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="160" y="84" font-size="13" text-anchor="middle">计数 3 减到 0</text><text x="160" y="104" font-size="13" text-anchor="middle">Wait 放行</text><rect x="260" y="66" width="36" height="44" fill="#fef3c7" stroke="#d97706"/><text x="278" y="94" font-size="13" text-anchor="middle">车</text></svg>
- title: Once 一次性
  desc: sync.Once 保证初始化代码全局只执行一次
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="60" width="100" height="52" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="90" font-size="13" text-anchor="middle">初始化一次</text><circle cx="60" cy="70" r="9" fill="#14b8a6"/><circle cx="60" cy="106" r="9" fill="#14b8a6"/><circle cx="262" cy="88" r="9" fill="#94a3b8"/><text x="242" y="126" font-size="13">后来者跳过</text></svg>
- title: 原子操作
  desc: 单变量计数用 atomic.AddInt64 免锁完成读改写
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="60" width="100" height="56" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="160" y="92" font-size="14" text-anchor="middle">原子加一</text><circle cx="56" cy="88" r="9" fill="#14b8a6"/><circle cx="264" cy="88" r="9" fill="#14b8a6"/><line x1="68" y1="88" x2="104" y2="88" stroke="#0d9488"/><line x1="216" y1="88" x2="252" y2="88" stroke="#0d9488"/><polygon points="252,83 264,88 252,93" fill="#0d9488"/></svg>
```

## 正文讲解

一次大促压测，订单计数器最终显示 9937，日志里明明有 10000 次下单。排查发现代码是多个 goroutine 直接对 `counter++` 累加——这一句在机器层面是读取、加一、写回三步操作，两个 goroutine 交错执行时就会互相覆盖（读改写竞争的通用原理见操作系统域锁与临界区知识点，不再展开）。Go 修复它的工具箱叫 sync 包。首先是 sync.Mutex：进入临界区前 `Lock()`，退出时 `Unlock()`，惯例写成 `mu.Lock(); defer mu.Unlock()` 防止任何提前 return 漏掉解锁；读多写少的场景可换 sync.RWMutex，允许读读并行。其次是 sync.WaitGroup 解决"等所有工人收工"：主 goroutine `Add(n)` 登记，每个 worker 结束时 `Done()`，主流程 `Wait()` 阻塞到归零，配对关系一旦写错就是死等或 panic。再次是 sync.Once，单例初始化只跑一次，并发调用者中只有一个真正执行，其余原地等待结果。最后是 atomic（原子操作），对单个整型的计数、标志位交换可以完全免锁，性能最好，但只适合独立变量的简单操作——需要保护一段复杂逻辑时还是老老实实用锁。

```quiz
- type: single
  question: 一个包级共享 map 被多个 goroutine 频繁读写，最直接的并发安全做法是？
  options:
    - 每次读写前先 sleep 一毫秒错开时间
    - 用 sync.Mutex 把读写操作包进同一把锁的临界区
    - 为每个 goroutine 复制一份独立 map
    - 再多启动几个 goroutine 分摊写压力
  answer: 1
  explain: |-
    选项 0 错误：sleep 无法保证互斥，只是降低碰撞概率，竞态依然存在且浪费时间。
    选项 1 正确：Mutex 保证同一时刻只有一个 goroutine 读写该 map，是最直接的正确做法；读多写少还可以换 RWMutex。
    选项 2 错误：复制 map 会产生数据不一致，各副本之间无法同步对方的修改，除非再引入同步机制，得不偿失。
    选项 3 错误：增加 goroutine 只会加剧竞争，不能消除竞态。
- type: scenario
  scenario: |-
    秒杀接口用 10 个 goroutine 各自把全局计数器加 1000 次，压测后发现结果总是小于 10000。
    有人提议把 counter++ 换成先读后写的两行代码，结果依旧不对。
  question: 计数偏小的根因与正确修复方向是什么？
  options:
    - 计数器变量内存不足被截断，应换成更大的类型
    - 读改写三步非原子导致更新丢失，应用 Mutex 或 atomic 保证原子性
    - goroutine 数量太多超出 CPU 核心数，应减少到 10 个以内
    - 计数器应放在 channel 里，数值会自动累加
  answer: 1
  explain: |-
    选项 0 错误：int64 远未溢出，问题与位宽无关。
    选项 1 正确：counter++ 在机器层面是读取、修改、写回三步，交错执行会互相覆盖造成丢失更新，用 Mutex 串行化临界区或用 atomic 原子加法都能修复。
    选项 2 错误：并发数与核心数只影响并行度，不改变竞态是否存在，1 个核心同样会丢更新。
    选项 3 错误：channel 是传值通信手段，不会自动累加数值，换成 channel 而不解决原子性问题照样出错。
- type: code
  question: 用 JS 模拟丢失更新。两个 worker 各执行 rounds 次加一，每次加一分解为读取、加一、写回三条指令。参数 useMutex 为 false 时两个 worker 严格逐条指令交替执行（各自持有本地副本）；为 true 时每个 worker 的整个加一临界区不可分割地串行执行。返回最终计数器值。
  entry: simulateLostUpdate
  starter: |-
    function simulateLostUpdate(useMutex, rounds) {
      // 请实现
    }
  tests:
    - input: [false, 3]
      expect: 3
      name: 无锁交替执行丢一半更新
    - input: [true, 3]
      expect: 6
      name: 加锁串行执行更新不丢
    - input: [false, 10]
      expect: 10
      name: 无锁执行次数越多丢得越多
  solution: |-
    function simulateLostUpdate(useMutex, rounds) {
      let counter = 0;
      if (useMutex) {
        for (let i = 0; i < rounds * 2; i++) {
          counter += 1;
        }
        return counter;
      }
      const workers = [
        { local: 0, pc: 0 },
        { local: 0, pc: 0 }
      ];
      const total = rounds * 2 * 3;
      for (let step = 0; step < total; step++) {
        const w = workers[step % 2];
        const phase = w.pc % 3;
        if (phase === 0) {
          w.local = counter;
        } else if (phase === 1) {
          w.local += 1;
        } else {
          counter = w.local;
        }
        w.pc += 1;
      }
      return counter;
    }
  hint: 无锁时读取发生在对方写回之前，本地副本就过期了；加锁时把每次加一当作整体执行
```
