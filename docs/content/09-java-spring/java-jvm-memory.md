---
id: java-jvm-memory
title: JVM 内存区域
module: 09-Java与Spring
level: L2
hot2026: false
sources:
  - name: 牛客网：27届暑期后端高频面试题汇总（字节腾讯美团等）
    url: https://www.nowcoder.com/discuss/889150185626955776
  - name: 阿里云开发者社区：2026 大厂后端技术岗笔面试高频 100 题
    url: https://developer.aliyun.com/article/1735787
oneLiner: 线程私有栈与共享堆分区而治，对象都在堆上分配
prerequisites: [os-virtual-memory]
links:
  - id: os-virtual-memory
    reason: JVM 各内存区域都是进程虚拟地址空间上的一段映射
  - id: java-gc
    reason: 堆是垃圾回收的主战场，本篇是理解 GC 的前置
interview:
  q: JVM 运行时数据区包括哪几部分？哪些线程共享？
  points: 程序计数器与虚拟机栈线程私有；堆与方法区线程共享；JDK 8 后方法区由元空间实现并使用本地内存
---

## 生活类比

公司里的「公共仓库 + 个人储物柜」。堆（Heap）像公共仓库，所有员工（线程）都能往里放东西；虚拟机栈像每个人的储物柜，只放自己手头任务的随身物品，任务结束就清空。**类比成立点**：共享与私有的边界清晰，而且储物柜放不下了会明确报错（StackOverflowError）。**类比失效点**：仓库不会自动腾地方，需要保洁（GC）定期清理；而储物柜是「方法返回即自动回收」，比现实里的柜子聪明得多。

## 动画分镜

用一张 JVM 内存布局图作为主视觉，随步骤推进依次高亮不同区域：先点亮程序计数器，再展示栈帧压入虚拟机栈的动画，随后镜头右移给堆特写并划出新生代与老年代分区，最后镜头下移高亮元空间并标注「本地内存」。

```steps
- title: 程序计数器
  desc: 每个线程独享一个小本子，记录下一条待执行的字节码指令位置，是唯一不会内存溢出的区域。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="25" width="130" height="26" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="50" y="43" font-size="12">程序计数器</text><rect x="15" y="61" width="130" height="52" fill="#f1f5f9" stroke="#cbd5e1"/><text x="56" y="92" font-size="12" fill="#94a3b8">虚拟机栈</text><rect x="15" y="123" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="141" font-size="12" fill="#94a3b8">本地方法栈</text><rect x="165" y="25" width="140" height="88" fill="#f1f5f9" stroke="#cbd5e1"/><text x="202" y="74" font-size="12" fill="#94a3b8">堆（共享）</text><rect x="165" y="123" width="140" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="217" y="141" font-size="12" fill="#94a3b8">元空间</text></svg>
- title: 虚拟机栈
  desc: 方法调用压入栈帧，帧内存放局部变量表与操作数栈，递归过深抛 StackOverflowError。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="25" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="43" font-size="12" fill="#94a3b8">程序计数器</text><rect x="15" y="61" width="130" height="52" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><rect x="25" y="97" width="110" height="12" fill="#bfdbfe" stroke="#2563eb"/><text x="34" y="107" font-size="11">main</text><rect x="25" y="83" width="110" height="12" fill="#bfdbfe" stroke="#2563eb"/><text x="34" y="93" font-size="11">a()</text><rect x="25" y="69" width="110" height="12" fill="#bfdbfe" stroke="#2563eb"/><text x="34" y="79" font-size="11">b()</text><text x="60" y="66" font-size="11" fill="#2563eb">栈帧依次压入</text><rect x="15" y="123" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="141" font-size="12" fill="#94a3b8">本地方法栈</text><rect x="165" y="25" width="140" height="88" fill="#f1f5f9" stroke="#cbd5e1"/><text x="202" y="74" font-size="12" fill="#94a3b8">堆（共享）</text><rect x="165" y="123" width="140" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="217" y="141" font-size="12" fill="#94a3b8">元空间</text></svg>
- title: 本地方法栈
  desc: 为 native 方法服务，HotSpot 虚拟机中它与虚拟机栈合二为一。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="25" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="43" font-size="12" fill="#94a3b8">程序计数器</text><rect x="15" y="61" width="130" height="52" fill="#f1f5f9" stroke="#cbd5e1"/><text x="56" y="92" font-size="12" fill="#94a3b8">虚拟机栈</text><rect x="15" y="123" width="130" height="26" fill="#f3e8ff" stroke="#9333ea" stroke-width="2"/><text x="50" y="141" font-size="12">本地方法栈</text><rect x="165" y="25" width="140" height="88" fill="#f1f5f9" stroke="#cbd5e1"/><text x="202" y="74" font-size="12" fill="#94a3b8">堆（共享）</text><rect x="165" y="123" width="140" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="217" y="141" font-size="12" fill="#94a3b8">元空间</text></svg>
- title: 堆与分代
  desc: 对象主要在堆分配，按存活时长分为新生代与老年代，全线程共享一块。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="25" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="43" font-size="12" fill="#94a3b8">程序计数器</text><rect x="15" y="61" width="130" height="52" fill="#f1f5f9" stroke="#cbd5e1"/><text x="56" y="92" font-size="12" fill="#94a3b8">虚拟机栈</text><rect x="15" y="123" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="141" font-size="12" fill="#94a3b8">本地方法栈</text><rect x="165" y="25" width="140" height="88" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><rect x="173" y="35" width="124" height="36" fill="#fed7aa" stroke="#ea580c"/><text x="215" y="57" font-size="12">新生代</text><rect x="173" y="79" width="124" height="26" fill="#fee2e2" stroke="#ef4444"/><text x="215" y="96" font-size="12">老年代</text><rect x="165" y="123" width="140" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="217" y="141" font-size="12" fill="#94a3b8">元空间</text></svg>
- title: 方法区与元空间
  desc: 存类元信息与运行时常量池，JDK 8 起由元空间实现并使用本地内存，注意与堆区分。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="25" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="43" font-size="12" fill="#94a3b8">程序计数器</text><rect x="15" y="61" width="130" height="52" fill="#f1f5f9" stroke="#cbd5e1"/><text x="56" y="92" font-size="12" fill="#94a3b8">虚拟机栈</text><rect x="15" y="123" width="130" height="26" fill="#f1f5f9" stroke="#cbd5e1"/><text x="50" y="141" font-size="12" fill="#94a3b8">本地方法栈</text><rect x="165" y="25" width="140" height="88" fill="#f1f5f9" stroke="#cbd5e1"/><text x="202" y="74" font-size="12" fill="#94a3b8">堆（共享）</text><rect x="165" y="123" width="140" height="26" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="217" y="141" font-size="12">元空间</text></svg>
```

## 正文讲解

服务刚上线，运维同学在告警群里看到一条 `java.lang.OutOfMemoryError: Java heap space`。第一反应往往是「内存不够了，加内存」。但 JVM 里的「内存」不是一个整体，而是分成几个用途不同的区域——不加区分地加内存，可能根本治不了病。

先说底层：这些区域都位于进程的虚拟地址空间中（进程与虚拟内存的通用概念见 os 域「虚拟内存与地址空间」，此处不展开），JVM 只是向操作系统申请内存并自行规划用途。

线程私有的区域有三块。**程序计数器**（Program Counter Register）记录当前线程执行到哪条字节码，是唯一不会发生内存溢出的区域；**虚拟机栈**（JVM Stack）随方法调用压入栈帧，局部变量、方法参数都住在这里，递归太深会抛 StackOverflowError；**本地方法栈**服务于 native 方法。

线程共享的是**堆**（Heap）与**方法区**。所有 `new` 出来的对象几乎都分配在堆上，堆按对象寿命分为新生代与老年代；方法区存放类元信息与运行时常量池，JDK 8 起由**元空间**（Metaspace）实现，使用本地内存而不是堆内存。

所以看到 OOM 先问一句：是哪块区域溢出？堆溢出大概率是对象堆积或泄漏，元空间溢出常见于反射与动态代理大量生成类，栈溢出则是调用太深。分清区域，排查才有方向。

```quiz
- type: single
  question: 下列运行时数据区中，属于线程共享的是哪一个？
  options:
    - 程序计数器
    - 虚拟机栈
    - 堆
    - 本地方法栈
  answer: 2
  explain: |-
    A 错误：程序计数器是线程私有的小本子，每个线程各记各的执行位置。
    B 错误：虚拟机栈随方法调用压栈弹栈，生命周期与线程一致，是线程私有的。
    C 正确：堆上存放几乎所有的对象实例，供所有线程访问，是典型的线程共享区域。
    D 错误：本地方法栈服务于 native 方法，同样是线程私有的。
- type: scenario
  scenario: |-
    某服务上线后运行数小时抛出 OutOfMemoryError，空间类型是 Metaspace，重启后几小时又复发。该服务大量使用反射与动态代理生成类。
  question: 最可能的原因与处理方向是什么？
  options:
    - 堆内存不足，应调大 -Xmx 并增大新生代
    - 动态生成的类撑爆了元空间，应排查类加载器泄漏或限制动态代理生成，调大 Metaspace 只能缓解
    - 栈深度超限，应调小 -Xss
    - 直接内存不足，应关闭 NIO 功能
  answer: 1
  explain: |-
    A 错误：报错空间是元空间而非堆，调 -Xmx 治不了元空间溢出。
    B 正确：元空间存类元信息，反射、CGLib 动态代理会持续生成类；类数量失控或类加载器无法卸载时元空间持续增长，调大参数只是延缓，根治要找到类泄漏来源。
    C 错误：栈问题报 StackOverflowError，与 Metaspace 无关。
    D 错误：直接内存不足通常报 Direct buffer memory 类错误，与本题场景不符。
- type: code
  question: 用 JS 模拟虚拟机栈的压栈弹栈，实现 maxStackDepth(ops)，返回整个执行过程中同时存活的栈帧数峰值。ops 是由 'call'（方法调用压栈）与 'return'（方法返回弹栈）组成的字符串数组，初始深度为 0，空栈上执行 return 不产生变化。
  entry: maxStackDepth
  starter: |-
    function maxStackDepth(ops) {
      // ops 形如 ['call', 'call', 'return']
      // 返回执行过程中的最大栈深度
    }
  tests:
    - input:
        - ["call", "return"]
      expect: 1
      name: 单层调用
    - input:
        - ["call", "call", "call", "return", "return", "return"]
      expect: 3
      name: 连续嵌套调用
    - input:
        - ["return", "call", "call", "return", "call"]
      expect: 2
      name: 空栈返回与交错调用
    - input:
        - []
      expect: 0
      name: 空操作序列
  solution: |-
    function maxStackDepth(ops) {
      let depth = 0;
      let max = 0;
      for (const op of ops) {
        if (op === "call") {
          depth = depth + 1;
          if (depth > max) {
            max = depth;
          }
        } else if (op === "return") {
          if (depth > 0) {
            depth = depth - 1;
          }
        }
      }
      return max;
    }
  hint: 只需要两个计数器，一个记当前深度，一个记历史峰值。
```
