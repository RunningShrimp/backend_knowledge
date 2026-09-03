---
id: go-gc
title: Go GC 与三色标记
module: 10-Go
level: L2
hot2026: false
sources:
  - name: Golang 大厂面试真题 - 稀土掘金
    url: https://juejin.cn/post/7417846306976874507
  - name: GO常见面试题汇总 - 阿里云开发者社区
    url: https://developer.aliyun.com/article/1413572
oneLiner: 并发三色标记清除，靠写屏障把 STW 压到亚毫秒级
prerequisites: [java-gc]
links:
  - id: go-memory
    reason: 逃逸到堆的对象越少，GC 需要标记扫描的对象就越少
  - id: os-oom
    reason: 被根持续持有的无用引用无法回收，堆积后走向 OOM
interview:
  q: 三色标记的原理是什么，Go 如何解决并发标记期间的漏标问题？
  points: 白色表示未访问、灰色表示已入队未扫完、黑色表示已扫完；从根对象出发把可达对象逐步染黑；标记与用户代码并发时靠混合写屏障保证不漏标；全程只有极短 STW，GOGC 控制触发堆增长比例
---

## 生活类比

图书馆闭馆前盘点藏书：图书管理员从借阅台（根对象，栈与全局变量）出发，凡是书架上还能顺着借书链找到的书都算"在用"。三色对应三种状态——白色是还没查过的书，灰色是拿到了清单待核对的批次，黑色是核对完毕确认在架的书。类比成立在"从根出发按引用链判定存活"。失效之处在于真实盘点要闭馆（完全 STW），而 Go 边营业边盘点：标记期间你还在借书还书（用户代码改指针），一旦有黑书新增指向白书的引用而没人记录，白书就会被误判丢弃，写屏障（write barrier）就是专门盯着"盘点期间的每一次借还登记"的哨兵。

## 动画分镜

画面里一间巨大的图书馆，管理员推着灰色推车从借阅台出发，取出一批书核对后盖上黑章，同时把新发现的关联书目放进推车；期间顾客（用户 goroutine）不停借书还书，一位穿反光背心的哨兵（写屏障）在登记台记录每一笔变更引用；标记结束时推车空了，一道扫描光扫过全馆，仍是白色的书被装箱运走（回收），开头结尾各有一瞬全馆静止（STW）。

```steps
- title: STW 开启标记
  desc: 极短暂停全程序，把栈与全局变量等根对象染灰
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="60" width="160" height="48" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="160" y="90" font-size="13" text-anchor="middle">短暂 STW</text><circle cx="270" cy="84" r="9" fill="#a3e635"/><text x="248" y="66" font-size="13">根染灰</text><circle cx="40" cy="84" r="9" fill="#a3e635"/><text x="20" y="120" font-size="13">根</text></svg>
- title: 灰色出队
  desc: 从灰色工作队列取出对象，准备扫描其所有引用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="66" width="160" height="44" rx="6" fill="#d9f99d" stroke="#65a30d"/><text x="160" y="94" font-size="13" text-anchor="middle">灰色队列</text><circle cx="110" cy="88" r="8" fill="#84cc16"/><circle cx="150" cy="88" r="8" fill="#84cc16"/><line x1="242" y1="88" x2="258" y2="88" stroke="#0d9488"/><polygon points="258,83 270,88 258,93" fill="#0d9488"/><text x="248" y="66" font-size="13">出队</text></svg>
- title: 引用染灰
  desc: 它引用的白色对象染灰入队，自己则染黑完结
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="88" r="13" fill="#334155"/><text x="58" y="126" font-size="13">黑</text><circle cx="200" cy="60" r="12" fill="#84cc16"/><circle cx="220" cy="118" r="12" fill="#f1f5f9" stroke="#94a3b8"/><line x1="92" y1="82" x2="186" y2="64" stroke="#64748b"/><line x1="92" y1="96" x2="206" y2="112" stroke="#64748b"/><text x="246" y="122" font-size="13">待染灰</text></svg>
- title: 写屏障护漏
  desc: 标记期间指针变更被屏障记录，新引用不漏标
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="90" r="13" fill="#334155"/><circle cx="220" cy="90" r="12" fill="#f1f5f9" stroke="#94a3b8"/><line x1="94" y1="90" x2="204" y2="90" stroke="#dc2626"/><rect x="130" y="112" width="60" height="26" rx="4" fill="#fee2e2" stroke="#dc2626"/><text x="160" y="131" font-size="13" text-anchor="middle">屏障拦截</text><text x="46" y="126" font-size="13">黑</text></svg>
- title: 清除白色
  desc: 标记结束，仍为白色的对象按清除阶段回收内存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="88" r="12" fill="#334155"/><circle cx="130" cy="60" r="12" fill="#334155"/><circle cx="200" cy="110" r="12" fill="#f1f5f9" stroke="#94a3b8"/><rect x="240" y="70" width="60" height="52" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="270" y="100" font-size="13" text-anchor="middle">回收</text><line x1="214" y1="106" x2="238" y2="98" stroke="#dc2626"/></svg>
- title: 并发与助力
  desc: 标记与业务并发执行，分配过快时触发标记辅助
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="66" width="110" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="95" y="94" font-size="13" text-anchor="middle">业务运行中</text><rect x="180" y="66" width="100" height="44" rx="6" fill="#d9f99d" stroke="#65a30d"/><text x="230" y="94" font-size="13" text-anchor="middle">标记并发</text><text x="96" y="150" font-size="13">分配太快则被抽调帮忙标记</text></svg>
```

## 正文讲解

学过 Java GC（分代、收集器演进见 Java 域知识点）再回头看 Go，最大的差异是 Go 不分代。原因是编译器的逃逸分析已经把大量短命对象留在了栈上，栈帧随函数返回整体作废、零 GC 成本，剩下进堆的对象分代收益有限，于是 Go 选择了并发标记清除。核心抽象是三色：白色未访问、灰色已发现待扫描、黑色扫描完毕确认存活。GC 从根集合（各 goroutine 栈上的变量与全局变量）出发，反复取灰扫灰，灰变黑、其引用的白变灰，直到灰色队列清空——此时仍白的对象就是不可达垃圾，随清除阶段回收。难点在标记与用户代码并发执行：黑色对象新增了对白色对象的引用、而原灰白路径又被删除时，若毫无防护就会漏标，把活对象当垃圾回收，这是致命错误。Go 的解法是混合写屏障：标记期间任何指针写入都会被运行时拦截并确保相关对象不漏标，配合标记开始与结束各一次极短的 STW，把整个 GC 的停顿压到亚毫秒级（以 Go 1.21 为语境）。触发与节奏由 pacer 控制，GOGC 默认 100 表示堆较上次翻倍时触发下一轮；对内存敏感的服务，Go 1.19 起还提供 GOMEMLIMIT 设定堆软上限，逼近时加速回收，避免失控 OOM。

```quiz
- type: single
  question: 三色标记中，灰色对象的确切含义是？
  options:
    - 已确认不可达、等待回收的对象
    - 已被发现但其引用的对象尚未扫描完的对象
    - 同时被多个 goroutine 持有的共享对象
    - 标记期间新分配出来的对象
  answer: 1
  explain: |-
    选项 0 错误：不可达待回收的是标记结束后仍为白色的对象。
    选项 1 正确：灰色是中间状态，表示对象本身已被根或上游引用发现，进入工作队列，但它指向的下游引用还没扫描完。
    选项 2 错误：三色描述的是标记进度，与是否被共享无关。
    选项 3 错误：新分配对象的处理由分配策略与屏障规则保证，不是灰色的定义。
- type: scenario
  scenario: |-
    并发标记进行到一半，用户 goroutine 执行了两次指针操作。
    第一次把某黑色对象的一个字段改为指向一个白色对象。
    第二次删除了该白色对象原本唯一的灰色来源引用。
  question: 如果没有任何屏障机制，接下来会发生什么，正确结论是？
  options:
    - 白色对象会被误判为垃圾回收，程序随后访问它时出现严重错误
    - 白色对象会在下一轮 GC 被重新标记，无需担心
    - 灰色对象会自动检测到引用变化并改回黑色
    - 运行时立即触发一次完整 STW 重新标记全部对象
  answer: 0
  explain: |-
    选项 0 正确：该对象活着的唯一路径被改到黑色对象之下又斩断了灰色来源，常规三色算法会漏标，回收后用户再访问就是访问已释放内存，属于致命错误，写屏障正是为此而生。
    选项 1 错误：经典三色标记不会回头重扫黑色对象的下游，下一轮也救不回来。
    选项 2 错误：对象没有感知引用变化的能力，检查点只在指针写入处，即写屏障。
    选项 3 错误：Go 的设计目标恰恰是避免重新全量标记，用屏障在增量过程中保证正确性。
- type: code
  question: 用 JS 模拟三色标记的可达性判定。roots 为根对象 id 数组，edges 为对象图（键为 id，值为它引用的 id 数组）。模拟从根出发的标记过程，返回最终存活（黑色）对象的 id 数组，按字典序升序排列。
  entry: simulateMark
  starter: |-
    function simulateMark(roots, edges) {
      // 请实现
    }
  tests:
    - input: [["a","d"], {"a":["b"],"b":["c"],"d":["e"],"x":["y"]}]
      expect: ["a","b","c","d","e"]
      name: 不可达对象不在存活集合
    - input: [["a"], {"a":["b"],"b":["a"]}]
      expect: ["a","b"]
      name: 循环引用彼此可达都存活
    - input: [[], {"a":["b"]}]
      expect: []
      name: 无根则全部回收
  solution: |-
    function simulateMark(roots, edges) {
      const black = new Set();
      const queue = [];
      for (const r of roots) {
        queue.push(r);
      }
      while (queue.length > 0) {
        const id = queue.shift();
        if (black.has(id)) {
          continue;
        }
        black.add(id);
        const refs = edges[id] || [];
        for (const next of refs) {
          if (!black.has(next)) {
            queue.push(next);
          }
        }
      }
      return Array.from(black).sort();
    }
  hint: 用集合记录已染色对象，队列里放待扫描的灰色 id，处理时跳过已黑对象即可容忍循环引用
```
