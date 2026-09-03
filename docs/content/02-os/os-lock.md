---
id: os-lock
title: 锁与临界区
module: 02-操作系统
level: L1
hot2026: false
sources:
  - name: JavaGuide：操作系统常见面试题
    url: https://javaguide.cn/cs-basics/operating-system/operating-system-basic-questions-01.html
  - name: 牛客网：【操作系统】面试题汇总
    url: https://www.nowcoder.com/discuss/825678
  - name: 掘金：硬核揭秘线程与进程的底层原理
    url: https://juejin.cn/post/7459381630885707810
oneLiner: 保证同一时刻只有一个线程进入共享资源代码区的同步手段
prerequisites: [os-process-thread]
links:
  - id: os-process-thread
    reason: 线程共享内存正是锁要解决的问题来源
  - id: os-deadlock
    reason: 锁使用不当会进一步引发死锁
interview:
  q: 自旋锁和互斥锁的区别？如何选择？
  points: 临界区保护共享数据；自旋锁忙等待适合极短临界区；互斥锁阻塞休眠让出 CPU；等待时间长短决定选型；锁粒度要尽量小
---

## 生活类比

**单人卫生间的门锁**。隔间里有一个共用的洗手台（共享数据），门上有一把锁（锁）。谁要使用，先试着拧门把手（加锁）：拧开了就进去关门（进入临界区）；拧不开说明有人，只能等。等的方式有两种——站在门口盯着门把手一有空立刻冲进去（自旋锁，Busy Waiting），或者先回工位坐着，等人出来喊你（互斥锁，阻塞睡眠）。

类比成立之处：锁保护的不是洗手台本身，而是「使用洗手台的那段过程」（临界区）；一个人在里面的时间长短，决定你应该站着等还是回去坐着等。

类比失效之处：现实中的锁可能被撞开，而程序的锁依赖硬件原子指令，无法被绕过；站着等的自旋锁会持续消耗 CPU，站着的人累了会自动坐下，线程不会。

## 动画分镜

分镜设计：先画两个线程同时对同一个共享计数器做加一的竞态画面，标注丢失更新；接着用一个黄色边框把操作共享数据的代码圈成临界区；然后演示线程 A 持锁进入、线程 B 在门口等待的持锁画面；再分出两条支线——B 原地空转自旋与 B 睡眠挂起等待唤醒；最后 A 释放锁，B 获得锁进入，数据保持正确。

```steps
- title: 两人同时改账
  desc: 两个线程同时读改写同一变量，一次更新凭空丢失
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <circle cx="60" cy="55" r="13" fill="#3b82f6"/>
      <text x="48" y="60" font-size="12" fill="#ffffff">A</text>
      <circle cx="260" cy="55" r="13" fill="#f59e0b"/>
      <text x="248" y="60" font-size="12" fill="#ffffff">B</text>
      <rect x="115" y="90" width="90" height="46" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="128" y="112" font-size="12" fill="#92400e">计数器</text>
      <text x="136" y="128" font-size="12" fill="#92400e">值 99</text>
      <line x1="72" y1="68" x2="120" y2="92" stroke="#3b82f6" stroke-width="2" marker-end="url(#lkA)"/>
      <line x1="248" y1="68" x2="200" y2="92" stroke="#f59e0b" stroke-width="2" marker-end="url(#lkA)"/>
      <text x="86" y="165" font-size="12" fill="#ef4444">本应 101 却停在 100 或 99</text>
      <defs>
        <marker id="lkA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 圈出临界区
  desc: 把访问共享数据的代码段标记为临界区，一次只放一人
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="70" y="35" width="180" height="110" rx="10" fill="#fef9c3" stroke="#eab308" stroke-width="3"/>
      <text x="104" y="58" font-size="12" fill="#854d0e">临界区</text>
      <text x="94" y="88" font-size="12" fill="#334155">读共享数据</text>
      <text x="94" y="110" font-size="12" fill="#334155">修改共享数据</text>
      <text x="94" y="132" font-size="12" fill="#334155">写回结果</text>
    </svg>
- title: 抢锁进门
  desc: 线程 A 加锁成功进入，线程 B 加锁失败原地等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="110" height="60" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="44" y="86" font-size="12" fill="#065f46">线程 A 持锁</text>
      <text x="48" y="106" font-size="12" fill="#065f46">正在临界区</text>
      <rect x="185" y="60" width="105" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/>
      <text x="202" y="86" font-size="12" fill="#334155">线程 B</text>
      <text x="196" y="106" font-size="12" fill="#334155">拿锁失败等待</text>
      <rect x="152" y="72" width="22" height="34" rx="4" fill="#eab308"/>
      <text x="156" y="94" font-size="12" fill="#854d0e">锁</text>
    </svg>
- title: 等待二选一
  desc: 自旋原地空转轮询，互斥则睡眠挂起让出 CPU
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="50" width="130" height="70" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="40" y="74" font-size="12" fill="#991b1b">自旋锁</text>
      <text x="34" y="96" font-size="12" fill="#991b1b">原地反复试</text>
      <text x="34" y="112" font-size="12" fill="#991b1b">持续耗 CPU</text>
      <rect x="170" y="50" width="130" height="70" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="190" y="74" font-size="12" fill="#1e3a8a">互斥锁</text>
      <text x="186" y="96" font-size="12" fill="#1e3a8a">睡进等待队列</text>
      <text x="186" y="112" font-size="12" fill="#1e3a8a">让出 CPU</text>
      <text x="98" y="155" font-size="12" fill="#334155">临界区极短选自旋，较长选互斥</text>
    </svg>
- title: 放行下一人
  desc: A 退出临界区释放锁，唤醒 B 获得锁进入，数据无错
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="105" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/>
      <text x="46" y="86" font-size="12" fill="#334155">A 释放锁</text>
      <text x="42" y="106" font-size="12" fill="#334155">离开临界区</text>
      <rect x="185" y="60" width="105" height="60" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="200" y="86" font-size="12" fill="#065f46">B 获得锁</text>
      <text x="198" y="106" font-size="12" fill="#065f46">进入临界区</text>
      <line x1="137" y1="90" x2="183" y2="90" stroke="#10b981" stroke-width="2" marker-end="url(#lkB)"/>
      <text x="86" y="155" font-size="12" fill="#065f46">共享数据始终正确</text>
      <defs>
        <marker id="lkB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

设想你的服务里有一个计数器记录当前在线用户数，两个线程同时执行 `count = count + 1`。这行代码在 CPU 眼里是三步：读出 count、加一、写回。线程 A 读到 100，还没写回时线程 B 也读到 100，A 写回 101，B 也写回 101——两次加一只生效了一次。这就是竞态条件（Race Condition），而保护它的手段就是锁。

做法是把操作共享数据的那段代码标记为临界区（Critical Section），规定同一时刻只有一个线程能进入。进入前先加锁：第一个线程拿到锁，其余线程等；退出时解锁，等的人里再放一个进来。锁保证的不是变量本身，而是「读改写整个过程不被打断」。

等待的姿势决定了两类主流锁。互斥锁（Mutex）拿不到就把线程挂起睡眠，让出 CPU，解锁时由操作系统唤醒等待者；代价是睡眠与唤醒涉及上下文切换，微秒级的开销。自旋锁（Spinlock）则原地循环重试，不睡不让，锁一释放立刻抢到；代价是等待期间 CPU 一直空转烧着。选型口诀就一句：临界区极短（比如改一个指针、查一个哈希），自旋更快因为省了切换；临界区较长或有 I/O，必须互斥，否则空转的浪费远超切换成本。工程实现常混合两者：先自旋几轮，抢不到再睡，取长补短。

后端视角还有两条纪律比选型更常踩坑。一是锁粒度要小：只圈住真正碰共享数据的那几行，千万不要在持锁状态下做数据库查询、远程调用这类慢操作，那等于让所有线程排队等你一个 I/O。二是同一份共享数据应始终用同一把锁保护——两个线程各用各的锁保护同一变量，等于没锁。锁用多了还有新的风险：互相等待就是死锁，那是下一篇的主题。

```quiz
- type: single
  question: 关于自旋锁与互斥锁的选择，下列说法最准确的是哪一项？
  options:
    - 临界区极短时自旋锁往往更快，临界区较长时应使用互斥锁让线程睡眠
    - 自旋锁在任何场景下都优于互斥锁，因为它不发生上下文切换
    - 互斥锁拿不到锁时会持续占用 CPU 空转，自旋锁则会立即休眠
    - 两种锁行为完全一致，只是不同编程语言里的叫法不同
  answer: 0
  explain: |-
    选项 0 正确：临界区极短时，睡眠加唤醒的上下文切换开销可能比临界区本身还贵，自旋几轮就能等到锁，更快；临界区较长时空转浪费大量 CPU，睡眠让出更划算。
    选项 1 错误：自旋锁等待期间持续占用 CPU，竞争激烈或临界区较长时会把 CPU 烧在空转上，吞吐反而远差于互斥锁。
    选项 2 错误：把两者的行为说反了，空转的是自旋锁，睡眠的是互斥锁。
    选项 3 错误：两者语义与实现机制完全不同，一个忙等待一个阻塞睡眠，绝非仅是叫法差异。
- type: multi
  question: 关于锁的正确使用方式，下列哪些做法是恰当的？
  options:
    - 临界区只包含真正访问共享数据的最小代码段，尽量缩短持锁时间
    - 在持锁状态下执行数据库查询等慢 I/O 操作，反正锁能保证正确性
    - 对同一份共享数据，所有访问线程约定使用同一把锁
    - 拿到锁后尽早释放，异常路径也要保证解锁逻辑被执行
  answer: [0, 2, 3]
  explain: |-
    选项 0 正确：持锁时间越长，其他线程等待越久、系统并发度越低，缩小临界区是锁优化的第一原则。
    选项 1 错误：正确性虽然保住了，但所有线程会在你做慢 I/O 期间全部排队，吞吐崩塌，这是典型的反模式；慢操作应移出临界区，或先在锁外准备数据、锁内只做快速提交。
    选项 2 正确：同一份共享数据必须对应同一把锁，若两个线程各持一把锁访问同一变量，互斥关系根本不成立，锁形同虚设。
    选项 3 正确：忘记解锁会让后续所有线程永久等待，异常路径上的解锁必须由语言的 defer、finally 或 RAII 机制兜底保证执行。
- type: judge
  question: 临界区执行时间越长，越应该选用自旋锁来保护它。
  answer: false
  explain: |-
    错误。自旋锁的等待方式是持续占用 CPU 空转重试，临界区越长，后来者空转的时间越长，CPU 白白浪费在无效循环上。长临界区或包含 I/O 的场景应使用互斥锁，让等待线程睡眠让出 CPU，锁释放时再唤醒。自旋锁的适用前提是「预期很快就能等到锁」，即临界区极短且竞争不激烈。
```
