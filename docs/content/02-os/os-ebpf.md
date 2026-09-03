---
id: os-ebpf
title: eBPF：内核可编程与可观测
module: 02-操作系统
level: L2
hot2026: true
oneLiner: 在内核里安全运行经校验的字节码，实现无侵入的观测与控制
prerequisites: [os-file-io]
links:
  - id: os-file-io
    reason: eBPF 的挂接点与观测对象正是文件描述符背后的系统调用与网络 I/O
interview:
  q: eBPF 是什么？它与传统内核模块有什么区别？
  points: 验证器保证安全、JIT 编译原生执行；挂接点覆盖追踪、网络、安全；加载卸载即时生效无需改内核；Cilium 等云原生项目规模化落地
sources:
  - name: eBPF 官网（中文）
    url: https://ebpf.io/zh-hans/
  - name: eBPF Foundation 生产环境报告
    url: https://ebpf.foundation/new-ebpf-in-production-report-showcases-production-enterprise-outcomes-across-networking-security-and-observability/
  - name: CSDN：Linux 内核 6.x 关键特性回顾
    url: https://blog.csdn.net/jiang_style/article/details/163282864
---

## 生活类比

**设备间的持证巡检员**。大楼（内核）的设备间（内核态）平时任何住户（用户程序）都进不去。想深度检查水电，传统内核模块相当于雇一个「编外维修工」直接住进设备间——本领大，却无人监督，接错一根线整栋楼停电甚至起火（内核崩溃），上岗离职都要整楼停电配合（加载卸载常需重启内核）。eBPF 则是物业聘请的「持证巡检员」：上岗前要通过极端严格的资格审查（验证器），合格后动作被翻译成标准操作卡（JIT 编译），随身带记录本（BPF map）定时把读数递到前台（用户态程序），撤场即生效，大楼全程不停电。

类比成立之处：安全靠「事前审查」而非「事后信任」；观测数据经结构化通道上报，住户在前台就能看报表。

类比失效之处：巡检员只能看，而 eBPF 在 XDP 等挂接点还能直接改写与转发数据包，兼具控制能力。

## 动画分镜

分镜设计：先画用户态与内核态之间的高墙，用户程序只能隔墙问询、看不到内部细节；接着一段 eBPF 字节码走向内核大门，被验证器逐条安检，不合格者被拒之门外；然后合格的字节码经 JIT 编译成本地指令，挂上 kprobe、tracepoint 等挂接点开始工作；随后采集结果写入 BPF map，用户态工具读取形成闭环；最后画面展开网络、可观测、安全三块落地场景。

```steps
- title: 内核态高墙
  desc: 用户态程序看不见内核内部，只能隔墙问询，细节大量丢失
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="55" width="90" height="60" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="42" y="82" font-size="12" fill="#1e3a8a">用户态程序</text>
      <text x="46" y="100" font-size="12" fill="#1e3a8a">strace 扒墙看</text>
      <line x1="150" y1="25" x2="150" y2="155" stroke="#ef4444" stroke-width="3" stroke-dasharray="8 5"/>
      <text x="160" y="18" font-size="12" fill="#ef4444">内核态边界</text>
      <rect x="200" y="55" width="90" height="60" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="212" y="82" font-size="12" fill="#334155">内核内部</text>
      <text x="206" y="100" font-size="12" fill="#334155">细节不可见</text>
      <text x="62" y="160" font-size="12" fill="#64748b">观测粒度粗，侵入又损耗性能</text>
    </svg>
- title: 验证器安检
  desc: 字节码加载前被逐条审查，越界访问、死循环、野指针一律拒收
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="60" width="80" height="50" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="40" y="82" font-size="12" fill="#3730a3">eBPF 字节码</text>
      <text x="44" y="100" font-size="12" fill="#3730a3">待加载</text>
      <rect x="135" y="45" width="90" height="76" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="146" y="70" font-size="12" fill="#854d0e">验证器</text>
      <text x="146" y="90" font-size="12" fill="#854d0e">逐指令检查</text>
      <text x="150" y="110" font-size="12" fill="#854d0e">安全才放行</text>
      <rect x="250" y="60" width="52" height="50" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="258" y="82" font-size="12" fill="#065f46">放行</text>
      <text x="258" y="100" font-size="12" fill="#ef4444">拒收</text>
      <line x1="107" y1="85" x2="133" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#bpA)"/>
      <line x1="227" y1="85" x2="248" y2="85" stroke="#10b981" stroke-width="2" marker-end="url(#bpA)"/>
      <defs>
        <marker id="bpA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: JIT 上岗挂接
  desc: 通过审查的字节码编译成本地指令，挂到 kprobe、tracepoint、XDP 等挂接点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="75" width="80" height="44" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="38" y="94" font-size="12" fill="#3730a3">JIT 编译</text>
      <text x="38" y="112" font-size="12" fill="#3730a3">本地指令</text>
      <rect x="150" y="30" width="150" height="30" rx="6" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="162" y="50" font-size="12" fill="#334155">kprobe 函数入口</text>
      <rect x="150" y="70" width="150" height="30" rx="6" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="162" y="90" font-size="12" fill="#334155">tracepoint 静态探针</text>
      <rect x="150" y="110" width="150" height="30" rx="6" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="170" y="130" font-size="12" fill="#334155">XDP 网卡收包路径</text>
      <line x1="107" y1="97" x2="148" y2="60" stroke="#10b981" stroke-width="2" marker-end="url(#bpB)"/>
      <line x1="107" y1="97" x2="148" y2="90" stroke="#10b981" stroke-width="2" marker-end="url(#bpB)"/>
      <line x1="107" y1="97" x2="148" y2="122" stroke="#10b981" stroke-width="2" marker-end="url(#bpB)"/>
      <defs>
        <marker id="bpB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: map 上报读数
  desc: 采集结果写入内核与用户态共享的 BPF map，用户态工具随时读取
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="60" width="90" height="56" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="40" y="84" font-size="12" fill="#334155">内核侧程序</text>
      <text x="36" y="104" font-size="12" fill="#334155">持续采集</text>
      <rect x="150" y="60" width="80" height="56" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="162" y="84" font-size="12" fill="#92400e">BPF map</text>
      <text x="158" y="104" font-size="12" fill="#92400e">共享数据区</text>
      <rect x="265" y="60" width="44" height="56" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="271" y="84" font-size="12" fill="#1e3a8a">用户态</text>
      <text x="271" y="102" font-size="12" fill="#1e3a8a">读报表</text>
      <line x1="117" y1="88" x2="148" y2="88" stroke="#10b981" stroke-width="2" marker-end="url(#bpC)"/>
      <line x1="232" y1="88" x2="263" y2="88" stroke="#10b981" stroke-width="2" marker-end="url(#bpC)"/>
      <text x="70" y="155" font-size="12" fill="#334155">内核采集、用户态分析，闭环完成</text>
      <defs>
        <marker id="bpC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: 三域规模化落地
  desc: 网络转发与策略、无侵入可观测、运行时安全检测全面开花
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <circle cx="160" cy="70" r="26" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="140" y="75" font-size="13" fill="#3730a3">eBPF</text>
      <rect x="25" y="120" width="82" height="40" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="40" y="145" font-size="12" fill="#065f46">网络 Cilium</text>
      <rect x="120" y="120" width="82" height="40" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="128" y="145" font-size="12" fill="#854d0e">可观测 追踪</text>
      <rect x="215" y="120" width="82" height="40" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="230" y="145" font-size="12" fill="#991b1b">安全 检测</text>
      <line x1="140" y1="92" x2="76" y2="118" stroke="#94a3b8" stroke-width="2"/>
      <line x1="160" y1="98" x2="160" y2="118" stroke="#94a3b8" stroke-width="2"/>
      <line x1="180" y1="92" x2="246" y2="118" stroke="#94a3b8" stroke-width="2"/>
      <text x="88" y="42" font-size="12" fill="#64748b">生产环境报告：三域企业级落地</text>
    </svg>
```

## 正文讲解

过去想看清内核里发生的事，手段很受限：strace 盯一个进程已经很重，/proc 等统计接口粒度太粗，写传统内核模块则等于把任意 C 代码塞进内核——一个野指针就能让整台机器崩溃，加载卸载还常常要重启。eBPF（extended Berkeley Packet Filter）改变了这一局面，官方定位一句话：让安全的代码在内核里跑起来，它是内核里的可编程字节码机制。

工作流程分四步。第一步，开发者用受限的 C 语言写小程序，编译成 eBPF 字节码。第二步，加载时内核的验证器（Verifier）逐指令静态检查：不允许越界访问内存、不允许无限循环、不允许解引用任意指针，通不过直接拒载。第三步，通过检查的字节码被 JIT 编译成本地机器码，挂接到内核事件上——函数入口（kprobe）、静态探针（tracepoint）、网卡收包路径（XDP）、tc、LSM 安全钩子等。第四步，程序把统计结果写进 BPF map 这块内核与用户态共享的数据区，用户态工具随时读取，形成「内核采集、用户态分析」的闭环。

与传统内核模块的区别可以浓缩为安全模型：模块是「先信任后运行」，出错即内核崩溃；eBPF 是「先验证后运行」，最坏结果只是这段程序被拒绝加载，内核毫发无伤，且加载卸载即时生效、无需重启、无需修改内核源码。

为什么 2026 年的后端面试开始问它？因为 eBPF 已从概念走向规模化生产：官方生产报告显示企业已在网络、安全、可观测三域规模化落地——网络领域 Cilium 用 eBPF 替代 iptables 做高效转发与网络策略，配套的 Hubble 提供流量可视化；可观测领域，无侵入追踪与持续性能剖析正成为标配；安全领域大量运行时检测也构建在 eBPF 之上。对后端工程师这意味着：排查线上问题多了一件不改代码、不重启服务，就能看清内核与全链路行为的武器。

```quiz
- type: single
  question: eBPF 与传统内核模块（如 LKM）最本质的区别是哪一项？
  options:
    - eBPF 程序加载前要经内核验证器静态审查安全性，最坏只是拒载，不会让内核崩溃；内核模块则可能因任意代码缺陷直接击穿内核
    - eBPF 用 C 语言编写，内核模块只能用汇编编写
    - eBPF 运行在用户态，内核模块运行在内核态
    - eBPF 只能观测网络包，内核模块可以观测一切系统行为
  answer: 0
  explain: |-
    选项 1 正确：两者最本质的差异是安全模型——eBPF 是「先验证后运行」，验证器禁止越界、死循环与野指针，程序出错最多被拒绝加载；内核模块是「先信任后运行」，任意缺陷都可能直接崩溃内核，且加载卸载常需重启。
    选项 2 错误：内核模块同样主要用 C 语言编写，差异不在语言。
    选项 3 错误：eBPF 恰恰运行在内核态执行，这正是它能无侵入观测内核的原因。
    选项 4 错误：eBPF 挂接点覆盖追踪、网络、安全等大量内核事件，能力远不止网络包观测。
- type: judge
  question: 一段 eBPF 程序在加载时被验证器拒绝，说明该内核可能已经被这段程序破坏，需要重启才能恢复。
  answer: false
  explain: |-
    错误。验证器的职责正是在程序进入内核之前拦截风险：静态检查发现越界访问、无法证明终止的循环、不安全的指针解引用等问题时直接拒绝加载，程序根本没有执行过，内核不会受到任何影响。这正是 eBPF 与传统内核模块在安全模型上的分水岭——模块出了 bug 内核可能当场崩溃，eBPF 最坏的结局只是「这段程序上不了岗」。
- type: scenario
  scenario: |-
    某在线服务偶发 P99 尾延迟抖动，团队怀疑问题出在内核侧（系统调用耗时异常或网络收发路径抖动）。约束条件：生产环境不允许修改业务代码、不允许重启服务、也难以承受 strace 全量跟踪带来的性能损耗。
  question: 最符合约束的排查手段是哪一项？
  options:
    - 给业务代码所有函数加上耗时打点，重新发版后观察曲线
    - 使用基于 eBPF 的追踪或持续剖析工具，将探针挂接到系统调用与网络收发的内核挂接点上，无侵入采集耗时分布
    - 重启服务并升级内核版本，看问题是否消失
    - 在宿主机上全量抓包保存磁盘，事后人工分析 pcap 文件
  answer: 1
  explain: |-
    选项 1 错误：修改代码再发版违反「不改代码」的约束，且应用层打点看不到内核侧的真实耗时。
    选项 2 正确：eBPF 探针挂接在内核事件上，不改一行业务代码、加载即生效、卸载即撤除，开销远低于逐系统调用的 strace，能直接给出系统调用与网络路径的耗时分布，是三域（网络、可观测、安全）规模化落地的典型用法。
    选项 3 错误：重启与升级既违反约束，也丢失问题现场，属于赌博式止损而非定位。
    选项 4 错误：全量抓包开销大且只能看到网络视角，覆盖不了系统调用耗时，事后人工分析效率极低。
- type: code
  question: 请模拟 eBPF 的包字节聚合：程序从网卡路径采样到一系列数据包记录，按流标识累加字节数，返回按流标识首次出现顺序排列的统计结果。
  entry: aggregateFlows
  starter: |-
    function aggregateFlows(packets) {
      // packets 是 eBPF 采样到的包记录数组，每项为 [流标识, 字节数]
      // 用一个对象模拟 BPF map，把同一流标识的字节数累加
      // 返回按流标识首次出现顺序排列的 [流标识, 总字节数] 二维数组
      // 示例：aggregateFlows([["a", 100], ["b", 50], ["a", 30]]) 返回 [["a", 130], ["b", 50]]
    }
  tests:
    - input: [[["a", 100], ["b", 50], ["a", 30]]]
      expect: [["a", 130], ["b", 50]]
      name: 同一流字节数累加
    - input: [[]]
      expect: []
      name: 空采样返回空结果
    - input: [[["x", 1]]]
      expect: [["x", 1]]
      name: 单包单流
    - input: [[["k", 10], ["k", 15], ["k", 0]]]
      expect: [["k", 25]]
      name: 三包同流含零字节包
  solution: |-
    function aggregateFlows(packets) {
      const totals = {};
      const order = [];
      for (let i = 0; i < packets.length; i++) {
        const flow = packets[i][0];
        const bytes = packets[i][1];
        if (totals[flow] === undefined) {
          totals[flow] = 0;
          order.push(flow);
        }
        totals[flow] = totals[flow] + bytes;
      }
      const result = [];
      for (let i = 0; i < order.length; i++) {
        result.push([order[i], totals[order[i]]]);
      }
      return result;
    }
  hint: 用对象做计数表记录每个流的累计字节数，另用一个数组记住流首次出现的顺序，最后按顺序组装结果。
```
