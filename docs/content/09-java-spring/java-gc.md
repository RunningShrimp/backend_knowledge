---
id: java-gc
title: 垃圾回收与收集器
module: 09-Java与Spring
level: L2
hot2026: false
sources:
  - name: OpenJDK：JEP 363 移除 CMS 收集器（JDK 14）
    url: https://openjdk.org/jeps/363
  - name: OpenJDK：JEP 474 ZGC 分代模式默认化（JDK 23）
    url: https://openjdk.org/jeps/474
oneLiner: 可达性分析判定生死，分代回收让朝生夕死的对象快速消亡
prerequisites: [java-jvm-memory]
links:
  - id: java-jvm-memory
    reason: 分代回收完全建立在堆的内存分区之上
  - id: os-oom
    reason: GC 追不上分配速度时最终表现为内存耗尽
interview:
  q: 如何判断对象可以被回收？主流收集器有哪些？
  points: 主流采用可达性分析（GC Roots）；引用计数有循环引用问题；JDK 9 起 G1 默认，JDK 17/21 时代 ZGC 可做到亚毫秒停顿；finalize 已废弃
---

## 生活类比

图书馆闭架书库的清理。管理员清理旧书前，先从「借阅登记台」（GC Roots）出发：凡是还能顺着手续查到关联的书都不能动；完全查无此据的书才清走。**类比成立点**：可达性思想——不看每本书被多少人提过（引用计数），只看从登记台能不能走到它。**类比失效点**：现实中管理员可以慢慢清，GC 却常被要求停顿越短越好；而且 JVM 会把活的书成批「搬上新书架」（复制算法），图书馆可不这么干。

## 动画分镜

镜头从堆的俯视图开始，新对象不断落入 Eden；Eden 放满后闪烁告警，存活对象沿箭头滑入 Survivor 并挂上年龄数字；年龄到达阈值的服务对象沿通道晋升老年代；画面切换到 GC Roots 发出射线逐个点亮可达对象，不可达对象变灰消散，右下角出现停顿时间进度条作为收尾元素。

```steps
- title: 新对象进 Eden
  desc: 绝大多数对象优先在新生代 Eden 区分配，分配指针简单右移，速度极快。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="30" width="150" height="80" fill="#ffedd5" stroke="#f97316"/><text x="60" y="75" font-size="12">Eden</text><rect x="180" y="30" width="55" height="80" fill="#f1f5f9" stroke="#94a3b8"/><text x="196" y="75" font-size="12" fill="#94a3b8">S0</text><rect x="250" y="30" width="55" height="80" fill="#f1f5f9" stroke="#94a3b8"/><text x="266" y="75" font-size="12" fill="#94a3b8">S1</text><rect x="15" y="125" width="290" height="35" fill="#f1f5f9" stroke="#94a3b8"/><text x="130" y="147" font-size="12" fill="#94a3b8">老年代</text><circle cx="90" cy="55" r="8" fill="#fb923c"/><circle cx="120" cy="70" r="8" fill="#fb923c"/></svg>
- title: Minor GC 复制
  desc: Eden 满触发 Minor GC，存活对象复制到 Survivor 区，Eden 与旧 Survivor 整体清空。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="30" width="150" height="80" fill="#f1f5f9" stroke="#cbd5e1"/><text x="60" y="75" font-size="12" fill="#94a3b8">Eden 已清空</text><rect x="180" y="30" width="55" height="80" fill="#f1f5f9" stroke="#94a3b8"/><text x="196" y="75" font-size="12" fill="#94a3b8">S0</text><rect x="250" y="30" width="55" height="80" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="266" y="75" font-size="12">S1</text><circle cx="277" cy="55" r="8" fill="#fb923c"/><circle cx="277" cy="85" r="8" fill="#fb923c"/><line x1="165" y1="70" x2="240" y2="70" stroke="#16a34a" stroke-width="2"/><polygon points="240,66 248,70 240,74" fill="#16a34a"/><text x="170" y="60" font-size="12" fill="#16a34a">存活复制</text><rect x="15" y="125" width="290" height="35" fill="#f1f5f9" stroke="#94a3b8"/><text x="130" y="147" font-size="12" fill="#94a3b8">老年代</text></svg>
- title: 年龄晋升
  desc: 每熬过一次 Minor GC 年龄加一，达到阈值（默认 15）晋升老年代，大对象可直接进老年代。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="30" width="150" height="80" fill="#f1f5f9" stroke="#cbd5e1"/><text x="60" y="75" font-size="12" fill="#94a3b8">Eden</text><rect x="180" y="30" width="55" height="80" fill="#f1f5f9" stroke="#94a3b8"/><text x="196" y="75" font-size="12" fill="#94a3b8">S0</text><rect x="250" y="30" width="55" height="80" fill="#dcfce7" stroke="#16a34a"/><text x="258" y="60" font-size="12">S1</text><text x="256" y="90" font-size="12">年龄 15</text><line x1="277" y1="110" x2="277" y2="125" stroke="#ea580c" stroke-width="2"/><polygon points="273,125 277,133 281,125" fill="#ea580c"/><rect x="15" y="135" width="290" height="30" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="130" y="155" font-size="12">老年代（接收晋升）</text></svg>
- title: GC Roots 标记
  desc: 从栈中引用、静态字段引用等根出发做可达性分析，标记全部存活对象。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="20" width="80" height="26" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="130" y="38" font-size="12">GC Roots</text><circle cx="80" cy="90" r="14" fill="#fed7aa" stroke="#ea580c"/><circle cx="240" cy="90" r="14" fill="#f1f5f9" stroke="#cbd5e1"/><line x1="140" y1="46" x2="92" y2="78" stroke="#2563eb" stroke-width="2"/><line x1="80" y1="104" x2="140" y2="130" stroke="#2563eb" stroke-width="2"/><circle cx="150" cy="140" r="14" fill="#fed7aa" stroke="#ea580c"/><text x="215" y="94" font-size="12" fill="#94a3b8">不可达即垃圾</text></svg>
- title: 老年代回收
  desc: G1 把堆划成 Region 优先回收垃圾密集区，ZGC 等可把停顿压到亚毫秒级。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="55" y="30" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="93" y="30" width="34" height="34" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><rect x="131" y="30" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="169" y="30" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="207" y="30" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="55" y="68" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="93" y="68" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="131" y="68" width="34" height="34" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><rect x="169" y="68" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="207" y="68" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="55" y="106" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="93" y="106" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="131" y="106" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><rect x="169" y="106" width="34" height="34" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><rect x="207" y="106" width="34" height="34" fill="#f1f5f9" stroke="#94a3b8"/><text x="55" y="165" font-size="12">Region 化的堆，橙色为垃圾密集区优先回收</text></svg>
- title: 停顿与并发
  desc: 标记整理等阶段需暂停业务线程即 STW，收集器演进史就是一部压缩停顿史。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="60" x2="300" y2="60" stroke="#334155" stroke-width="2"/><rect x="60" y="45" width="14" height="30" fill="#ef4444"/><rect x="130" y="45" width="14" height="30" fill="#ef4444"/><rect x="200" y="45" width="14" height="30" fill="#ef4444"/><text x="20" y="40" font-size="12">业务线程时间线</text><line x1="20" y1="130" x2="300" y2="130" stroke="#334155" stroke-width="2"/><rect x="80" y="118" width="4" height="24" fill="#16a34a"/><rect x="160" y="118" width="4" height="24" fill="#16a34a"/><rect x="240" y="118" width="4" height="24" fill="#16a34a"/><text x="20" y="160" font-size="12">红为长停顿，绿为并发收集器的亚毫秒级停顿</text></svg>
```

## 正文讲解

C 语言程序员写完 `malloc` 要记得 `free`；Java 程序员似乎从没操心过「释放内存」。那内存满了谁来管？答案是垃圾回收（Garbage Collection，GC）：JVM 自动找出「再也不用的对象」，收回它们占用的内存。

怎么判断一个对象「再也不会用」？直觉方案是引用计数（Reference Counting）：记着「多少人引用我」，归零就回收。但它处理不了 A 引用 B、B 又引用 A 的循环引用。主流 JVM 采用**可达性分析**（Reachability Analysis）：从一系列肯定活着的对象（GC Roots，如栈中局部变量引用、静态字段引用、JNI 引用）出发顺藤摸瓜，摸不到的就是垃圾。

有了判定还不够快，于是引入**分代假设**：绝大多数对象朝生夕死，熬过一轮轮回收的对象会活得久。JVM 把堆分成新生代与老年代——新对象在新生代的 Eden 区出生，Eden 满了触发 Minor GC，用复制算法把活对象搬到 Survivor 区；每熬过一次 Minor GC 年龄加一，达到阈值（默认 15）晋升老年代。老年代回收更重，通常伴随更长停顿。

收集器也在演进（版本语境：JDK 8 默认 Parallel 追求吞吐；JDK 9 起 G1 成为默认，把堆划成 Region 争取可预期的停顿；JDK 17/21 时代的 ZGC、Shenandoah 能把停顿压到毫秒级甚至亚毫秒级）。选型的核心是**吞吐与停顿的权衡**。而当 GC 追不上分配速度时，最终就会走向内存耗尽——操作系统层的表现见 os 域「OOM」，Java 层的排查见下一篇「JVM 调优与 OOM 排查」。

截至 2026-09：GC 面试答案基线已更新——CMS 早已于 JDK 14 被移除（JEP 363），「CMS 与 G1 对比」不再是有效答案；分代 ZGC 自 JDK 23 默认开启（JEP 474），JDK 24 更移除了非分代模式（JEP 490），低延迟收集器的默认答案已经换人，详见新篇「分代 ZGC 与 GC 演进」（java-zgc）。

```quiz
- type: single
  question: 下列哪一组都可以作为可达性分析中的 GC Roots？
  options:
    - 虚拟机栈局部变量引用的对象与类的静态字段引用的对象
    - 所有被 final 修饰的类
    - 所有已晋升到老年代的对象
    - 引用计数归零的对象
  answer: 0
  explain: |-
    A 正确：栈帧局部变量引用、静态字段引用、常量引用、JNI 引用等都是标准的 GC Roots 起点。
    B 错误：final 修饰的类只是不可继承，与是否可达毫无关系。
    C 错误：老年代对象同样要接受可达性分析，不可达照样回收，「年纪大」不是免死金牌。
    D 错误：引用计数归零是另一种判定思路，且主流 JVM 根本不采用引用计数，GC Roots 是可达性分析的起点概念。
- type: scenario
  scenario: |-
    运行一周的老服务，监控显示老年代占用缓慢爬升，Full GC 后能回落一点但基线持续走高，最终抛出 OutOfMemoryError。
  question: 最可能的原因与处理方向是什么？
  options:
    - 堆内存太小，调大 -Xmx 即可根治
    - 存在对象泄漏，存活对象回收不掉，应抓取堆转储分析引用链并修复代码
    - 新生代太大导致对象晋升过慢，应缩小新生代
    - CPU 资源不足导致 GC 变慢，应扩容机器
  answer: 1
  explain: |-
    A 错误：Full GC 后基线仍持续走高说明有回收不掉的存活对象，单纯扩堆只是推迟 OOM。
    B 正确：老年代「爬升 + 回不下来」是泄漏的典型曲线，常见于静态集合、未关闭资源等持有者，需要 dump 后用工具看支配树与引用链。
    C 错误：新生代大小与「回收不掉的老对象」无关，方向就错了。
    D 错误：CPU 不足影响的是 GC 耗时，无法解释内存曲线持续走高。
- type: code
  question: 分代回收中对象每熬过一次 Minor GC 年龄加一。实现 countPromotions(ages, rounds, threshold)，ages 是若干对象的初始年龄数组，进行 rounds 轮 Minor GC，每轮所有未被晋升对象的年龄加一，年龄达到 threshold（含）即晋升并离开 Survivor 区，返回最终晋升的对象总数。
  entry: countPromotions
  starter: |-
    function countPromotions(ages, rounds, threshold) {
      // ages 形如 [0, 0]，rounds 是 GC 轮数，threshold 是晋升年龄阈值
      // 返回晋升到老年代的对象总数
    }
  tests:
    - input:
        - [0, 0]
        - 3
        - 3
      expect: 2
      name: 三轮后全部晋升
    - input:
        - [5]
        - 1
        - 10
      expect: 0
      name: 未达阈值不晋升
    - input:
        - [2, 0, 1]
        - 2
        - 3
      expect: 2
      name: 分批晋升
    - input:
        - []
        - 5
        - 1
      expect: 0
      name: 空 Survivor 区
  solution: |-
    function countPromotions(ages, rounds, threshold) {
      let promoted = 0;
      let current = ages.slice();
      for (let r = 0; r < rounds; r++) {
        const next = [];
        for (const age of current) {
          const nextAge = age + 1;
          if (nextAge >= threshold) {
            promoted = promoted + 1;
          } else {
            next.push(nextAge);
          }
        }
        current = next;
      }
      return promoted;
    }
  hint: 每轮遍历当前 Survivor 里的年龄，达标者计数并移除，未达标者年龄加一进入下一轮。
```
