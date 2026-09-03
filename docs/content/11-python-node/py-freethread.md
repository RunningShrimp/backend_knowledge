---
id: py-freethread
title: free-threading：无 GIL 的 Python
module: 11-Python与Node
level: L2
hot2026: true
oneLiner: 不依赖 GIL 的多线程构建已获官方正式支持
prerequisites: [py-gil]
links:
  - id: py-gil
    reason: 先懂 GIL 才懂 free-threading 解决了什么
  - id: py-asyncio
    reason: IO 密集场景的协程路线不受 free-threading 影响，选型要对照着看
interview:
  q: free-threading 转正后，多线程选型要变吗？
  points: 3.14 起官方支持但非默认；CPU 密集多线程成为可行选项；C 扩展与生态兼容需评估；IO 密集仍是协程主场
sources:
  - name: Python 官方 What's New 3.14
    url: https://docs.python.org/3/whatsnew/3.14.html
  - name: Python 官方 What's New 3.13
    url: https://docs.python.org/3/whatsnew/3.13.html
  - name: PEP 779 – Free-threaded CPython 官方支持标准
    url: https://peps.python.org/pep-0779/
---

## 生活类比

那间只有一支话筒的会议室（py-gil 的类比）重新装修了：新装修的房间（free-threading 构建）每个座位都配了话筒，五个代表可以同时发言——多核终于被用上了。但有两笔账：新话筒要付租金（单线程场景有可感知的额外开销），而且老部门的设备（C 扩展）插头未必适配新插座（未必声明兼容）；旧房间（默认构建）照常营业，多数会议依旧在旧房间开。

类比成立的地方：两种构建并存、按负载选房间，正是 2026 年的现状。失效的地方：话筒数量可以随便加，而 free-threading 构建的并行度仍受 CPU 核数与线程调度约束，不是无限并行。

## 动画分镜

画面左侧是熟悉的「一支金色 GIL 钥匙」旧构建；镜头右移出现一扇标着「free-threading 构建」的新门，门上从 3.13 的「实验」贴纸换成 3.14 的「官方支持」印章，但门框上仍挂着「非默认」的牌子；门内四条线程在四个核心上同时奔跑，旁边一块小表盘显示单线程速度略有下降；最后摊开一张迁移检查单。

```steps
- title: 回顾默认构建
  desc: 默认解释器仍带 GIL，同一时刻只有一个线程执行字节码
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="44" width="130" height="96" rx="10" fill="#f1f5f9" stroke="#94a3b8"/><text x="30" y="68" font-size="12">默认构建</text><rect x="56" y="84" width="52" height="30" rx="15" fill="#fde68a" stroke="#d97706"/><text x="64" y="104" font-size="12">GIL</text><rect x="186" y="52" width="60" height="30" rx="6" fill="#e0e7ff" stroke="#6366f1"/><text x="194" y="72" font-size="12">线程 A</text><rect x="186" y="100" width="60" height="30" rx="6" fill="#e0e7ff" stroke="#6366f1"/><text x="194" y="120" font-size="12">线程 B</text><text x="70" y="160" font-size="12">轮流持锁，串行执行</text></svg>
- title: 实验阶段
  desc: 3.13 依 PEP 703 提供实验性 free-threading 构建，仅供试水
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="52" width="120" height="76" rx="10" fill="#fef9c3" stroke="#eab308"/><text x="38" y="78" font-size="12">3.13 实验构建</text><text x="38" y="98" font-size="12">PEP 703</text><text x="38" y="116" font-size="12">不保证生态兼容</text><rect x="180" y="66" width="116" height="44" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="192" y="86" font-size="12">实验标签</text><text x="192" y="102" font-size="12">不建议生产</text></svg>
- title: 正式转正
  desc: 3.14 依 PEP 779 进入官方支持阶段，但仍非默认构建
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="48" width="150" height="84" rx="10" fill="#dcfce7" stroke="#16a34a"/><text x="34" y="74" font-size="12">3.14 官方支持</text><text x="34" y="94" font-size="12">PEP 779</text><text x="34" y="114" font-size="12">officially supported</text><rect x="196" y="60" width="100" height="56" rx="8" fill="#fff7ed" stroke="#f97316"/><text x="208" y="84" font-size="12">非默认构建</text><text x="208" y="102" font-size="12">需主动选择</text><line x1="170" y1="90" x2="192" y2="90" stroke="#64748b"/></svg>
- title: 收益与代价
  desc: 多线程真并行吃满多核，但单线程场景有可感知的额外开销
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="18" y="40" width="130" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="28" y="58" font-size="12">CPU 密集多线程</text><text x="28" y="74" font-size="12">真并行，接近线性</text><rect x="18" y="100" width="130" height="40" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="28" y="118" font-size="12">单线程场景</text><text x="28" y="134" font-size="12">有额外开销变慢</text><rect x="176" y="56" width="52" height="90" rx="6" fill="#f1f5f9" stroke="#94a3b8"/><rect x="180" y="96" width="44" height="46" fill="#16a34a"/><text x="182" y="160" font-size="12">4 核占用</text><rect x="244" y="56" width="52" height="90" rx="6" fill="#f1f5f9" stroke="#94a3b8"/><rect x="248" y="116" width="44" height="26" fill="#b91c1c"/><text x="250" y="160" font-size="12">单线程损耗</text></svg>
- title: 迁移检查单
  desc: C 扩展兼容声明、共享状态加锁、压测验证收益，缺一不可
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="28" width="200" height="124" rx="10" fill="#f8fafc" stroke="#64748b"/><text x="46" y="52" font-size="12">迁移检查单</text><text x="46" y="76" font-size="12">✓ C 扩展声明兼容</text><text x="46" y="98" font-size="12">✓ 共享状态补加锁</text><text x="46" y="120" font-size="12">✓ 压测对比多进程基线</text><circle cx="258" cy="90" r="30" fill="#e0e7ff" stroke="#6366f1"/><text x="238" y="86" font-size="12">选型</text><text x="238" y="102" font-size="12">再决定</text></svg>
```

## 正文讲解

Python 3.13 把 free-threading 作为实验性构建发布时，面试的标准答案还是「Python 多线程无法并行」。截至 2026-09，这道题要改答案了：Python 3.14 起，free-threading（无 GIL 构建）依据 PEP 779 正式进入官方支持（officially supported）阶段——但注意，它仍然不是默认构建，你下载的默认解释器依旧带 GIL。

free-threading 构建移除了全局解释器锁，改用更细粒度的内部同步保护对象状态，同一进程内的多个线程可以真正并行执行字节码，多核 CPU 密集的纯 Python 代码终于能靠 threading 提速。代价是单线程场景变慢：去掉 GIL 后引用计数等操作更昂贵，官方承认单线程性能有可感知的损耗。于是「如何选构建」成为新面试题：CPU 密集且能吃满多核的负载值得评估 free-threading；单线程或 IO 密集负载留在默认构建即可。

迁移有两道坎。一是 C 扩展兼容：大量扩展隐式依赖 GIL 保护内部状态，必须确认其声明支持 free-threading；二是线程安全：过去「有 GIL 兜底、不加锁也凑合」的代码，在真并行下会暴露数据竞争，共享状态该加锁还得加锁。

顺带一句 JIT：PEP 744 的 JIT 编译器在 3.13 实验引入，3.14 新增 sys._jit 提供自省能力，它与 free-threading 是两条独立的性能路线。

于是「多线程 vs 多进程 vs 协程」的选型答案更新为：IO 密集仍是协程主场；CPU 密集在默认构建用多进程，在 free-threading 构建多线程成为可行新选项；回答前先确认解释器构建与依赖兼容性，这才是 2026 年的加分项。

```quiz
- type: single
  question: 截至 2026-09，关于 Python free-threading 构建的状态，下列说法正确的是？
  options:
    - 已成为全平台默认构建，安装 Python 即是无 GIL 版本
    - 自 3.14 起获官方正式支持，但仍需主动选择专门的 free-threaded 构建
    - PEP 703 已被官方撤销，free-threading 计划终止
    - 仅在 Windows 平台可用
  answer: 1
  explain: |-
    A 错：free-threading 仍非默认构建，默认解释器依旧带 GIL，两种构建长期并存。
    B 对：PEP 779 让 free-threaded 构建进入 officially supported 阶段，但使用它需要安装或启用专门构建。
    C 错：恰恰相反，PEP 779 标志着从实验阶段「转正」，计划在推进而非终止。
    D 错：free-threading 构建面向主流平台提供，与操作系统无关。
- type: scenario
  scenario: |-
    团队有一个纯 Python 的 CPU 密集校验服务，跑在默认构建上用 multiprocessing 开八进程，运维抱怨内存翻倍、进程间通信麻烦。团队考虑切换到 free-threading 构建改用多线程，但依赖中的一个老 C 扩展从未声明支持 free-threading。
  question: 最稳妥的决策路径是？
  options:
    - 立即切换，多线程天然优于多进程
    - 先确认该 C 扩展是否声明兼容 free-threading，再压测对比并行收益与单线程开销，最后决定是否切换
    - 切换的同时删掉代码里的锁，GIL 没了就不需要锁了
    - 在 free-threading 成为默认构建之前什么都不用做，也无法尝试
  answer: 1
  explain: |-
    A 错：切换收益取决于负载与兼容性，老 C 扩展可能在无 GIL 环境下崩溃或产生数据竞争。
    B 对：兼容评估、压测对比是切换前的标准动作；不满足条件就留在默认构建加多进程。
    C 错：无 GIL 不等于不需要锁，共享可变状态在真并行下竞争更激烈，锁反而更重要。
    D 错：构建已官方支持，可在测试环境试点；「等默认」会错过评估窗口。
- type: judge
  question: free-threading 转正意味着 GIL 已从 CPython 中彻底删除，所有 Python 程序从此不再受 GIL 影响。
  answer: false
  explain: 转正指的是 free-threaded 构建进入官方支持阶段；默认构建仍带 GIL。判断题的关键在「所有程序」——选哪种构建由部署方决定，未切换的程序行为完全不变。
- type: code
  question: 模拟两种构建下多线程计算任务的耗时并给出选型。threads 为线程数，perThread 为单线程纯计算耗时，cores 为 CPU 核数，overhead 为 free 构建下每线程的额外单线程开销。规则：gil 构建全部串行，总耗时为 threads × perThread；free 构建按核数分批并行，每批并行线程数为 min(threads, cores)，批数为 threads 除以批大小的向上取整，每线程耗时为 perThread + overhead，总耗时为批数 ×（perThread + overhead）。返回总耗时更小的构建名（"gil" 或 "free"），相等返回 "tie"。
  entry: fasterBuild
  starter: |-
    function fasterBuild(threads, perThread, cores, overhead) {
      // threads=4, perThread=100, cores=4, overhead=20 时
      // gil 耗时 400，free 耗时 120，返回 "free"
    }
  tests:
    - input: [4, 100, 4, 20]
      expect: "free"
      name: 多核下并行收益碾压开销
    - input: [2, 100, 1, 20]
      expect: "gil"
      name: 单核无并行优势开销反噬
    - input: [2, 100, 4, 100]
      expect: "tie"
      name: 开销吃掉收益打平
    - input: [8, 50, 4, 10]
      expect: "free"
      name: 两批并行仍大幅领先
  solution: |-
    function fasterBuild(threads, perThread, cores, overhead) {
      if (threads <= 0) return "tie";
      const gil = threads * perThread;
      const perWave = Math.min(threads, cores);
      const waves = Math.ceil(threads / perWave);
      const free = waves * (perThread + overhead);
      if (gil < free) return "gil";
      if (free < gil) return "free";
      return "tie";
    }
  hint: 先分别算两种构建的总耗时；free 构建的批数用 Math.ceil(threads / min(threads, cores))。
```
