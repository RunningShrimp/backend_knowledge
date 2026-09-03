---
id: java-lock
title: synchronized 与 AQS
module: 09-Java与Spring
level: L2
hot2026: false
sources:
  - name: 美团技术团队：从 ReentrantLock 的实现看 AQS 的原理及应用
    url: https://tech.meituan.com/2019/12/05/AQS.html
  - name: 牛客网：2026 年了，Java 面试还靠纯背八股？
    url: https://www.nowcoder.com/discuss/919547742072897536
oneLiner: synchronized 靠锁升级减开销，AQS 用状态加队列实现同步器
prerequisites: [java-jmm, os-lock]
links:
  - id: os-lock
    reason: 临界区与互斥是锁的通用概念，本篇聚焦 Java 的实现
  - id: java-jmm
    reason: 锁的释放与获取附带 happens-before 可见性保证
interview:
  q: synchronized 的锁升级过程是怎样的？AQS 的核心思想是什么？
  points: 无锁到偏向、轻量级、重量级逐级膨胀（JDK 15 起偏向锁默认禁用）；AQS 用 volatile state 加 CLH 变体队列；独占与共享两种模式
---

## 生活类比

洗手间配了取号机。state 是门口「使用中」的电子屏，取号机发的号排成一队（CLH 队列），门一空叫下一位（唤醒后继）。**类比成立点**：状态标记、排队等待、公平与否（允许 VIP 插队即非公平模式）都能对应。**类比失效点**：AQS 里等待的线程是被挂起休眠的，不是站在门口干瞪眼；而且 Java 还有「自旋」——先试着抢几把锁再入队，取号机不会让你先拉两下门再排队。

## 动画分镜

三个线程小人奔向同一扇门；第一人进屋，门口电子屏从绿色跳成红色（state 置一）；后两人取号排队坐下打盹；第一人出门后屏变绿并叫号，队列首位被唤醒进屋；镜头拉远展示公平模式排队整齐与非公平模式插队的对比画面；最后切换到对象头 Mark Word 的锁状态渐变条。

```steps
- title: 超卖事故
  desc: 检查库存与扣减不是原子操作，并发下读到过期库存导致超卖。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="55" width="100" height="50" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="122" y="85" font-size="12">库存余 1 张</text><circle cx="45" cy="55" r="18" fill="#ffedd5" stroke="#f97316"/><text x="34" y="60" font-size="12">线程A</text><circle cx="45" cy="125" r="18" fill="#fef9c3" stroke="#ca8a04"/><text x="34" y="130" font-size="12">线程B</text><line x1="63" y1="57" x2="106" y2="72" stroke="#f97316" stroke-width="2"/><line x1="63" y1="123" x2="106" y2="92" stroke="#ca8a04" stroke-width="2"/><text x="120" y="145" font-size="12" fill="#ef4444">两张票都卖给了同一张余票</text></svg>
- title: 同步的三种用法
  desc: 实例方法锁当前对象，静态方法锁 Class 对象，代码块锁指定监视器对象。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="80" height="34" fill="#dbeafe" stroke="#2563eb"/><text x="38" y="62" font-size="12">实例方法</text><rect x="120" y="40" width="80" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="136" y="62" font-size="12">静态方法</text><rect x="215" y="40" width="80" height="34" fill="#ffedd5" stroke="#f97316"/><text x="230" y="62" font-size="12">代码块</text><rect x="45" y="110" width="55" height="30" fill="#bfdbfe" stroke="#2563eb"/><text x="56" y="130" font-size="12">对象锁</text><rect x="133" y="110" width="55" height="30" fill="#fde68a" stroke="#d97706"/><text x="144" y="130" font-size="12">Class 锁</text><rect x="228" y="110" width="55" height="30" fill="#fed7aa" stroke="#ea580c"/><text x="240" y="130" font-size="12">任意锁</text></svg>
- title: 锁升级
  desc: 无锁到偏向、轻量级再到重量级逐级膨胀，JDK 15 起偏向锁默认禁用。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="120" width="70" height="30" fill="#dcfce7" stroke="#16a34a"/><text x="34" y="140" font-size="12">偏向锁</text><rect x="90" y="120" width="70" height="30" fill="#fef9c3" stroke="#ca8a04"/><text x="90" y="140" font-size="12">轻量级锁</text><rect x="160" y="120" width="70" height="30" fill="#ffedd5" stroke="#f97316"/><text x="160" y="140" font-size="12">重量级锁</text><rect x="240" y="120" width="60" height="30" fill="#f1f5f9" stroke="#94a3b8"/><text x="250" y="140" font-size="12">已禁用</text><line x1="55" y1="116" x2="70" y2="50" stroke="#64748b"/><line x1="125" y1="116" x2="140" y2="50" stroke="#64748b"/><line x1="195" y1="116" x2="210" y2="50" stroke="#64748b"/><text x="70" y="40" font-size="12" fill="#64748b">竞争加剧逐级升级，不可逆</text></svg>
- title: AQS 双支柱
  desc: volatile int state 表达同步状态，CLH 变体双向队列管理等待线程。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="110" height="50" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="46" y="62" font-size="12">state 同步状态</text><text x="52" y="80" font-size="11">volatile int</text><rect x="170" y="40" width="120" height="50" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="186" y="62" font-size="12">CLH 变体队列</text><text x="190" y="80" font-size="11">存放获取失败的线程</text><line x1="140" y1="65" x2="166" y2="65" stroke="#64748b" stroke-width="2"/><rect x="30" y="115" width="260" height="30" fill="#f1f5f9" stroke="#94a3b8"/><text x="86" y="135" font-size="12">队头 - 等待中 - 等待中 - 队尾</text></svg>
- title: 入队与唤醒
  desc: 获取失败入队挂起，释放时唤醒队头后继；默认非公平，新请求可插队。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="60" r="16" fill="#93c5fd" stroke="#2563eb" stroke-width="2"/><text x="36" y="30" font-size="12">持有者</text><circle cx="130" cy="120" r="16" fill="#fef9c3" stroke="#ca8a04"/><circle cx="190" cy="120" r="16" fill="#fef9c3" stroke="#ca8a04"/><circle cx="250" cy="120" r="16" fill="#fef9c3" stroke="#ca8a04"/><line x1="146" y1="120" x2="172" y2="120" stroke="#64748b"/><line x1="206" y1="120" x2="232" y2="120" stroke="#64748b"/><line x1="66" y1="70" x2="116" y2="108" stroke="#16a34a" stroke-width="2"/><polygon points="110,100 118,110 106,110" fill="#16a34a"/><text x="150" y="160" font-size="12" fill="#64748b">释放时唤醒队头后继</text><circle cx="300" cy="80" r="14" fill="#fee2e2" stroke="#ef4444" stroke-dasharray="3 2"/><text x="272" y="112" font-size="11" fill="#ef4444">可插队</text></svg>
- title: 选型结论
  desc: 需要 tryLock、可中断、公平与条件队列选 ReentrantLock，否则 synchronized 足够。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="125" height="90" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="56" y="65" font-size="12">synchronized</text><text x="38" y="95" font-size="11">简洁 自动释放</text><text x="38" y="115" font-size="11">现代 JDK 性能接近</text><rect x="170" y="40" width="125" height="90" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="200" y="65" font-size="12">ReentrantLock</text><text x="180" y="95" font-size="11">tryLock 可中断 公平</text><text x="180" y="115" font-size="11">多条件队列</text></svg>
```

## 正文讲解

抢票系统 100 张票、1000 个线程并发扣减，最终卖出去 130 张——超卖了。根因是「检查库存再扣减」这段**临界区**（Critical Section）没保护。Java 提供两条主线：语言级的 synchronized 与 JDK 层基于 AQS 的显式锁。锁与死锁的通用概念在 os 域已讲，这里聚焦 Java 的实现。

**synchronized** 用法有三种：修饰实例方法锁当前对象、修饰静态方法锁 Class 对象、修饰代码块锁指定对象。它靠对象头里的 Mark Word 记录锁状态，并随竞争激烈程度「升级」：无锁、偏向锁（Biased Locking）、轻量级锁（CAS 自旋）、重量级锁（内核互斥量）。注意一个很多人背错的旧知识：JDK 15 起偏向锁已默认禁用并标记废弃，因为维护成本超过了收益。

**AQS**（AbstractQueuedSynchronizer，抽象队列同步器）是 ReentrantLock、Semaphore、CountDownLatch 的共同地基，思想浓缩为两点：一个 `volatile int state` 表示同步状态——在 ReentrantLock 里是重入次数，在 Semaphore 里是剩余许可；一个 CLH 变体的**双向队列**存放获取失败的线程。获取失败就入队挂起，释放时唤醒队头后继。它默认**非公平**——新来的线程可以直接插队抢一次，抢不到才乖乖排队，用一点饥饿换吞吐。

选型结论：现代 JDK 上两者性能接近。需要 tryLock、可中断获取、公平锁、多条件队列时选 ReentrantLock；否则 synchronized 更简洁，还不用担心忘记释放。

```quiz
- type: single
  question: 关于 AQS（AbstractQueuedSynchronizer），下列说法正确的是？
  options:
    - state 是普通 int 变量，修改不需要任何同步措施
    - AQS 内部用 CLH 变体的双向队列管理获取失败的线程
    - AQS 只能实现独占模式，无法实现共享模式
    - AQS 的排队挂起机制依赖 synchronized 实现
  answer: 1
  explain: |-
    A 错误：state 是 volatile 的，可见性靠内存语义保证，修改依赖 CAS，普通变量在并发下会丢失更新。
    B 正确：等待线程按顺序串成 CLH 变体的双向队列，这是 AQS 的两大支柱之一。
    C 错误：AQS 同时支持独占与共享两种模式，Semaphore 与 CountDownLatch 就是共享模式的典型实现。
    D 错误：AQS 的挂起与唤醒用 LockSupport 的 park 与 unpark 实现，与 synchronized 无关。
- type: scenario
  scenario: |-
    秒杀扣库存接口临界区只有几行代码，但产品要求：抢不到锁时必须立刻返回「已售罄」，绝不能排队傻等拖慢响应。
  question: 锁方案应该怎么选？
  options:
    - 必须用 synchronized，它性能最好
    - 用 ReentrantLock 的 tryLock，尝试获取失败立即走售罄分支
    - 用 volatile 修饰库存变量就足够了
    - 在 synchronized 块里 sleep 一小段再重试
  answer: 1
  explain: |-
    A 错误：synchronized 没有「尝试获取」语义，拿不到锁只能阻塞排队，满足不了立刻返回的诉求。
    B 正确：tryLock 提供非阻塞尝试，抢不到立即返回，正是快速失败场景的标准答案。
    C 错误：可见性不等于原子性，扣减的读改写三步仍会交错，照样超卖。
    D 错误：在临界区内 sleep 会拉长持锁时间、加剧竞争，而且本质上还是阻塞等待，没有解决诉求。
- type: code
  question: 用 JS 模拟最简互斥锁的行为：实现 simpleAQS(ops)，ops 是由 'acquire' 与 'release' 组成的字符串数组。规则：锁未被持有时 acquire 立即成功并持有锁；锁已被持有时该请求失败并进入等待队列；release 时若队列中有等待者则唤醒队首（锁保持被持有状态），否则释放锁。返回整个过程中进入等待队列的请求总数。
  entry: simpleAQS
  starter: |-
    function simpleAQS(ops) {
      // ops 形如 ['acquire', 'acquire', 'release']
      // 返回进入等待队列的请求总数
    }
  tests:
    - input:
        - ["acquire", "release"]
      expect: 0
      name: 一次获取一次释放
    - input:
        - ["acquire", "acquire", "acquire", "release", "release"]
      expect: 2
      name: 两次请求排队
    - input:
        - ["acquire", "acquire", "release", "acquire", "release"]
      expect: 2
      name: 唤醒后新请求仍排队
    - input:
        - ["acquire", "acquire", "acquire"]
      expect: 2
      name: 从未释放全部排队
    - input:
        - []
      expect: 0
      name: 空操作序列
  solution: |-
    function simpleAQS(ops) {
      let held = false;
      let waiting = 0;
      let failed = 0;
      for (const op of ops) {
        if (op === "acquire") {
          if (!held) {
            held = true;
          } else {
            waiting = waiting + 1;
            failed = failed + 1;
          }
        } else if (op === "release") {
          if (waiting > 0) {
            waiting = waiting - 1;
          } else {
            held = false;
          }
        }
      }
      return failed;
    }
  hint: 维护三个状态即可，持有标志、当前排队数、历史入队总数；释放时优先唤醒队首。
```
