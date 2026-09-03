---
id: java-jmm
title: Java 内存模型与 volatile
module: 09-Java与Spring
level: L2
hot2026: false
sources:
  - name: 牛客网：27届暑期后端高频面试题汇总（字节腾讯美团等）
    url: https://www.nowcoder.com/discuss/889150185626955776
  - name: 阿里云开发者社区：2026 大厂后端技术岗笔面试高频 100 题
    url: https://developer.aliyun.com/article/1735787
oneLiner: JMM 约束共享变量的可见与有序，volatile 是轻量同步
prerequisites: [java-thread]
links:
  - id: java-thread
    reason: 可见性与有序性问题只在多线程共享数据时出现
  - id: os-lock
    reason: volatile 与锁同属并发同步原语，本篇讲更轻的那一档
interview:
  q: volatile 能解决什么问题？不能解决什么问题？
  points: 保证可见性并禁止特定指令重排；不保证原子性，count++ 仍会丢更新；典型用法是状态标志位，复合操作仍需锁或 CAS
---

## 生活类比

公告栏与个人备忘录。主内存是楼道公告栏，工作内存是每人抄在备忘录上的副本。volatile 相当于规定「这条通知一贴出，必须立刻广播作废所有人的旧抄本，谁要看必须重新抄最新版」。**类比成立点**：可见性语义。**类比失效点**：纸抄本不会乱序誊写，而 CPU 背后还有缓存一致性协议与指令重排——类比覆盖不了「禁止重排」这另一半语义。

## 动画分镜

画面左侧是主内存公告栏，两个线程小人各持一份抄本在右侧工作；写线程改写公告后，不加 volatile 时读小人盯着旧抄本打转；加 volatile 后一条电波扩散，两份旧抄本被标记作废并重新抄写；随后镜头切到流水线，两个积木块试图交换位置被屏障拦住复位；最后用计数器丢失更新的动画收尾。

```steps
- title: 一个不退出的循环
  desc: 读线程把 stop 变量复制进工作内存，主线程改了主内存它也看不到。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="60" width="80" height="70" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="25" y="90" font-size="12">主内存</text><text x="25" y="110" font-size="12">stop 假</text><rect x="210" y="25" width="95" height="40" fill="#ffedd5" stroke="#f97316"/><text x="220" y="50" font-size="12">写线程改真</text><rect x="210" y="115" width="95" height="40" fill="#f1f5f9" stroke="#94a3b8"/><text x="220" y="140" font-size="12" fill="#94a3b8">读线程旧值</text><line x1="100" y1="80" x2="205" y2="45" stroke="#16a34a" stroke-width="2"/><polygon points="200,48 210,43 203,53" fill="#16a34a"/><line x1="100" y1="110" x2="205" y2="135" stroke="#94a3b8" stroke-dasharray="4 3"/><text x="120" y="165" font-size="12" fill="#94a3b8">虚线为看不见的更新</text></svg>
- title: JMM 抽象模型
  desc: JMM 规定共享变量存于主内存，线程只能操作自己工作内存里的副本。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="45" width="80" height="90" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="25" y="95" font-size="12">主内存</text><rect x="200" y="25" width="105" height="40" fill="#ffedd5" stroke="#f97316"/><text x="212" y="50" font-size="12">线程 A 工作内存</text><rect x="200" y="115" width="105" height="40" fill="#fef9c3" stroke="#ca8a04"/><text x="212" y="140" font-size="12">线程 B 工作内存</text><line x1="95" y1="75" x2="196" y2="45" stroke="#64748b" stroke-width="2"/><polygon points="192,42 202,43 195,51" fill="#64748b"/><line x1="95" y1="105" x2="196" y2="135" stroke="#64748b" stroke-width="2"/><polygon points="192,129 202,137 195,138" fill="#64748b"/><text x="104" y="130" font-size="12" fill="#64748b">读写均经副本</text></svg>
- title: 写立即可见
  desc: volatile 写立即刷回主内存，并使其他线程缓存的工作副本失效。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="45" width="80" height="90" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="25" y="95" font-size="12">主内存</text><circle cx="55" cy="90" r="10" fill="#16a34a"/><rect x="200" y="25" width="105" height="40" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="212" y="50" font-size="12">volatile 写</text><rect x="200" y="115" width="105" height="40" fill="#fee2e2" stroke="#ef4444"/><text x="212" y="140" font-size="12">旧副本作废</text><line x1="95" y1="70" x2="196" y2="42" stroke="#16a34a" stroke-width="2"/><polygon points="192,39 202,40 195,48" fill="#16a34a"/><line x1="95" y1="110" x2="196" y2="138" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 3"/><polygon points="192,135 202,140 193,145" fill="#ef4444"/><text x="108" y="166" font-size="12" fill="#ef4444">广播失效信号</text></svg>
- title: 禁止指令重排
  desc: 内存屏障限制编译器与处理器的乱序优化，保证关键读写顺序。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="70" height="40" fill="#ffedd5" stroke="#f97316"/><text x="58" y="85" font-size="12">操作一</text><rect x="210" y="60" width="70" height="40" fill="#fef9c3" stroke="#ca8a04"/><text x="228" y="85" font-size="12">操作二</text><path d="M 130 55 C 150 35, 170 35, 190 55" fill="none" stroke="#94a3b8" stroke-dasharray="4 3"/><polygon points="185,48 194,58 182,59" fill="#94a3b8"/><text x="130" y="30" font-size="12" fill="#94a3b8">试图交换</text><rect x="150" y="60" width="20" height="40" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="153" y="85" font-size="12">屏障</text><text x="86" y="140" font-size="12" fill="#64748b">屏障拦住跨屏障的重排</text></svg>
- title: 顺序规则
  desc: JMM 用 happens-before 描述跨线程顺序保证，如 volatile 写先于后续读。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="80" r="22" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="56" y="85" font-size="12">写线程</text><circle cx="250" cy="80" r="22" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="236" y="85" font-size="12">读线程</text><line x1="94" y1="80" x2="224" y2="80" stroke="#16a34a" stroke-width="2"/><polygon points="224,76 232,80 224,84" fill="#16a34a"/><text x="112" y="66" font-size="12" fill="#16a34a">写先于读可见</text><text x="96" y="130" font-size="12" fill="#64748b">满足 happens-before 即有顺序保证</text></svg>
- title: 不保证原子性
  desc: count++ 是读改写三步，volatile 下仍会丢失更新，需要锁或 CAS。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="60" width="80" height="50" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="130" y="90" font-size="12">count 为 0</text><circle cx="55" cy="60" r="18" fill="#ffedd5" stroke="#f97316"/><text x="44" y="65" font-size="12">线程A</text><circle cx="55" cy="125" r="18" fill="#fef9c3" stroke="#ca8a04"/><text x="44" y="130" font-size="12">线程B</text><line x1="73" y1="62" x2="116" y2="75" stroke="#f97316" stroke-width="2"/><line x1="73" y1="123" x2="116" y2="98" stroke="#ca8a04" stroke-width="2"/><line x1="205" y1="80" x2="245" y2="80" stroke="#64748b"/><text x="230" y="115" font-size="12">都写 1</text><text x="96" y="155" font-size="12" fill="#ef4444">两次自增只剩一次生效</text></svg>
```

## 正文讲解

一个真实 bug：服务里有个后台线程 `while (!stop) { ... }` 空转干活，主线程把 stop 置为 true 后，程序就是不退出。给 stop 加上 volatile 关键字立刻痊愈。为什么一个布尔赋值会「看不见」？

线程的通用概念在 os 域已讲过，这里看 Java 自己的规矩。为了榨取性能，线程工作时不会每次都直连主内存。JMM（Java Memory Model，Java 内存模型）抽象出「主内存 + 工作内存」：线程把变量拷贝进自己的工作内存操作，何时写回、何时读取最新值，若无约束则不受保证——这就是可见性（Visibility）问题的来源。上面的 bug 正是读线程一直用着本地副本里的旧值。

除了可见性，编译器与处理器还会做**指令重排**（Instruction Reordering）：在单线程语义不变的前提下调换语句执行顺序。单线程没问题，多线程协作时就可能出现「先赋值引用、后执行构造器」式的怪象。

volatile 提供两重保证：**写操作立即对其他线程可见**；通过内存屏障**禁止特定重排**。它还有一个重要边界——不保证原子性，count++ 这种「读改写」三步的复合操作照样会丢更新，需要锁或 CAS（比较并交换，Compare-And-Swap）。JMM 用 **happens-before** 规则统一描述这些顺序保证：volatile 写先于后续的读，锁的释放先于下一次加锁——锁的部分见下一篇「synchronized 与 AQS」。

```quiz
- type: single
  question: 关于 volatile，下列说法正确的是？
  options:
    - volatile 保证变量的复合操作具备原子性
    - volatile 保证可见性与有序性，但不保证原子性
    - volatile 可以完全替代 synchronized
    - volatile 修饰的变量存放在线程工作内存中独占
  answer: 1
  explain: |-
    A 错误：count++ 这类读改写复合操作即使加了 volatile 仍会丢更新，原子性需要锁或 CAS。
    B 正确：volatile 的两重保证是可见性与禁止特定重排（有序性），原子性不在保证范围内。
    C 错误：synchronized 既保证原子性又保证可见性，还能构成临界区，volatile 无法替代需要互斥的场景。
    D 错误：恰恰相反，volatile 的意义就是绕开工作内存副本，写回主内存并让他人副本失效。
- type: scenario
  scenario: |-
    服务里有个后台线程执行 while 循环等待停止信号，主线程把布尔变量 stop 置为 true 后程序迟迟不退出；给 stop 加上 volatile 后问题消失。
  question: 最合理的解释是什么？
  options:
    - stop 未加 volatile，读线程可能一直读到工作内存中的旧值 false，volatile 强制每次读写都同步到主内存
    - 这是 JVM 的调度 bug，升级 JDK 才能解决
    - stop 是静态变量导致跨线程不可见，改成实例变量即可
    - 循环体内没有 sleep 导致 CPU 占满，所以永远检测不到变化
  answer: 0
  explain: |-
    A 正确：JMM 允许线程长期使用工作内存副本，可见性没有保证；volatile 的语义让写立即刷回、读绕过副本，这正是标志位的标准用法。
    B 错误：这是规范允许的可见性行为，不是实现缺陷，换 JDK 无济于事。
    C 错误：静态与否与可见性无关，实例变量不加 volatile 一样会出问题。
    D 错误：CPU 占满只影响功耗，循环仍会反复执行读操作；问题出在每次读到的都是旧副本。
- type: code
  question: volatile 不保证原子性。用 JS 模拟两个线程交错执行读改写：实现 lostUpdate(ops)，ops 是形如 'A.read'、'B.add'、'A.write' 的字符串数组，语义为 read 把共享计数当前值抄入该线程的寄存器，add 把该线程寄存器值加一，write 把该线程寄存器值写回共享计数。共享计数初始为 0，返回最终值。
  entry: lostUpdate
  starter: |-
    function lostUpdate(ops) {
      // ops 形如 ['A.read', 'B.read', 'A.add', 'B.add', 'A.write', 'B.write']
      // 返回共享计数的最终值
    }
  tests:
    - input:
        - ["A.read", "A.add", "A.write", "B.read", "B.add", "B.write"]
      expect: 2
      name: 串行执行无丢失
    - input:
        - ["A.read", "B.read", "A.add", "B.add", "A.write", "B.write"]
      expect: 1
      name: 完全交错丢失一次更新
    - input:
        - ["A.read", "A.add", "B.read", "A.write", "B.add", "B.write"]
      expect: 1
      name: 部分交错仍丢失
    - input:
        - ["A.read", "A.add", "A.write"]
      expect: 1
      name: 单线程正常自增
    - input:
        - []
      expect: 0
      name: 无操作保持初值
  solution: |-
    function lostUpdate(ops) {
      let value = 0;
      const reg = { A: 0, B: 0 };
      for (const op of ops) {
        const who = op[0];
        const action = op.slice(2);
        if (action === "read") {
          reg[who] = value;
        } else if (action === "add") {
          reg[who] = reg[who] + 1;
        } else if (action === "write") {
          value = reg[who];
        }
      }
      return value;
    }
  hint: 用一个对象存两个线程各自的寄存器值，共享计数只有一个，write 直接覆盖。
```
