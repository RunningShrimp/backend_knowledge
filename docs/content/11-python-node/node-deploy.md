---
id: node-deploy
title: Node 部署与优雅退出
module: 11-Python与Node
level: L2
hot2026: false
sources:
  - name: cluster — Node.js 官方文档
    url: https://nodejs.org/api/cluster.html
  - name: Node.js 版本生命周期（endoflife.date API）
    url: https://endoflife.date/api/nodejs.json
oneLiner: 收到 SIGTERM 先停止接新请求，排空存量后再退出
prerequisites: [node-cluster, sec-graceful]
links:
  - id: sec-graceful
    reason: 优雅退出的通用方法论在 Node 进程中的具体落地
  - id: node-cluster
    reason: cluster 模式下逐个重启 worker 依赖每个进程的优雅退出
interview:
  q: Node 服务收到 SIGTERM 后直接 process.exit 会怎样？
  points: 在途请求被硬切断、客户端收到连接错误；正确做法是停止接新、等待存量完成或超时、清理连接与定时器后再退出
---

## 生活类比

餐厅打烊。粗暴做法是拉闸断电（SIGKILL 或直接 process.exit）：客人筷子还在手上，菜上了一半，全被赶出门。体面做法是：先挂出「今日已打烊」的牌子（停止接新单），把已下单的菜全部做完端上桌（在途请求排空），再关灯锁门（释放连接、退出进程）。而且不能无限等——最后一位客人磨蹭到凌晨也不打烊不成，必须设一个最晚清场时间（超时兜底）。

类比成立的地方：关门牌、做完存量、限时清场三个环节与信号处理的流程一一对应。失效的地方：真实客人可以沟通，服务器与客户端之间没有商量，超时一到只能强制断开。

## 动画分镜

SIGTERM 信号图标飞入进程窗口；进程门口「接单中」的灯变红，新请求箭头被挡在门外；在途请求的计时条依次走完变绿；一条红色超时线到点后，剩余请求被强制置灰，进程灯灭退出。

```steps
- title: 信号到达
  desc: K8s 或 PM2 停服务时先发 SIGTERM，给进程清理的机会
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polygon points="30,70 120,70 120,96 150,96 110,130 110,106 30,106" fill="#fde68a" stroke="#d97706"/><text x="40" y="94" font-size="12">SIGTERM</text><rect x="190" y="66" width="110" height="48" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="202" y="86" font-size="12">Node 进程</text><text x="202" y="104" font-size="12">监听到信号</text><line x1="152" y1="90" x2="186" y2="90" stroke="#d97706"/></svg>
- title: 停止接新
  desc: 调用 server.close 让端口不再接受新连接，配合摘除流量
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="90" height="52" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="30" y="82" font-size="12">新请求</text><text x="30" y="100" font-size="12">被拒绝</text><rect x="176" y="60" width="124" height="52" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="188" y="82" font-size="12">server.close</text><text x="188" y="100" font-size="12">停止监听</text><line x1="110" y1="86" x2="172" y2="86" stroke="#dc2626"/><text x="120" y="46" font-size="12">大门关闭</text></svg>
- title: 排空存量
  desc: 已在处理中的请求继续执行到完成，在途连接逐个归零
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="46" width="130" height="30" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="66" font-size="12">请求 1 处理中</text><rect x="20" y="90" width="90" height="30" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="110" font-size="12">请求 2 完成</text><rect x="170" y="46" width="130" height="30" rx="6" fill="#f1f5f9" stroke="#94a3b8"/><text x="180" y="66" font-size="12">请求 3 等待中</text><text x="80" y="150" font-size="12">在途请求逐个完成归零</text></svg>
- title: 超时兜底
  desc: 设略小于宽限期的排空上限，到点强制退出避免无限等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="120" x2="290" y2="120" stroke="#64748b"/><rect x="30" y="104" width="200" height="14" fill="#93c5fd"/><rect x="230" y="104" width="60" height="14" fill="#fecaca"/><text x="34" y="98" font-size="12">排空中</text><text x="230" y="98" font-size="12">强杀线</text><circle cx="230" cy="111" r="6" fill="#dc2626"/><text x="86" y="150" font-size="12">宽限期内未排空则强制退出</text></svg>
- title: 资源清理
  desc: 关闭数据库与队列连接、停定时器、上报埋点后主动退出
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="50" width="86" height="36" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="30" y="74" font-size="12">关数据库连接</text><rect x="126" y="50" width="80" height="36" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="136" y="74" font-size="12">停定时器</text><rect x="222" y="50" width="80" height="36" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="230" y="74" font-size="12">上报埋点</text><rect x="104" y="116" width="120" height="36" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="124" y="140" font-size="12">exit(0) 退出</text></svg>
```

## 正文讲解

K8s 滚动更新，新 pod 逐个就绪，监控上却飘过一串 502——旧 pod 被杀的那一瞬间，正在处理的请求全被硬生生切断。问题不在 K8s，而在应用没有实现优雅退出（graceful shutdown）。

先分清两个信号。SIGTERM 是「请你体面地离开」：进程可以监听它并执行清理逻辑；SIGKILL 是「就地正法」：不可捕获、不可忽略，进程没有任何善后机会。编排系统（K8s、PM2、systemd）停止服务时先发 SIGTERM，并给一个宽限期（如 K8s 的 30 秒），超时才升级为 SIGKILL。优雅退出的全部工作，就是抢在宽限期内做完三件事。

第一步，停止接新：调用 server.close()，端口不再接受新连接，配合从负载均衡摘除流量，新请求就不会再流向这个即将死亡的进程。第二步，排空存量：已经在处理中的请求继续执行到完成，可以统计未完成连接数，归零后主动 process.exit(0)。第三步，兜底与清理：排空不能无限等，要设一个略小于宽限期的超时，到点强制退出；同时关闭数据库与消息队列连接、停掉定时器、把内存里的埋点上报出去。

在 cluster 模式下这套逻辑价值更大：主进程逐个向 worker 发 SIGTERM、等排空、再起新 worker，发布期间可以做到零请求失败。记住口令：先关门，再送客，超时兜底。

```quiz
- type: single
  question: SIGTERM 与 SIGKILL 的关键区别是什么？
  options:
    - SIGTERM 更强，收到后进程必须立即退出
    - SIGKILL 可以被进程捕获并自定义处理逻辑
    - SIGTERM 可以被监听并执行清理逻辑，SIGKILL 不可捕获不可忽略
    - 两者没有区别，只是发送者不同
  answer: 2
  explain: |-
    A 错：SIGTERM 是请求式信号，进程可以延迟甚至忽略它；SIGKILL 才是强制终止。
    B 错：恰恰相反，SIGKILL 不可被捕获、阻塞或忽略，进程没有任何善后机会。
    C 对：编排系统的宽限期正是利用这一点，先 SIGTERM 给清理机会，超时才升级 SIGKILL。
    D 错：两者语义与可处理性完全不同，决定了优雅退出是否可能。
- type: scenario
  scenario: |-
    K8s 集群滚动更新一个 Node 服务，terminationGracePeriodSeconds 设为 30。更新瞬间监控出现十几个 502。排查发现应用的入口文件没有任何信号处理代码，进程收到 SIGTERM 后走默认行为直接退出。
  question: 502 的根因与修复方向是什么？
  options:
    - K8s 宽限期 30 秒太短，应改为 300 秒
    - 应用未处理 SIGTERM，被杀时未排空在途请求；应注册信号处理，先停止接新再排空存量
    - 502 由新版本代码 bug 导致，回滚即可
    - 应该把 Service 改成 NodePort 绕过负载均衡
  answer: 1
  explain: |-
    A 错：宽限期够用与否取决于排空耗时，本例根因是进程根本没有排空逻辑，加长宽限期只是延迟错误出现。
    B 对：默认行为是进程立即终止，在途请求连接被切断；修复包括监听 SIGTERM、server.close 停止接新、等待存量完成或超时退出，并配合就绪探针摘除流量。
    C 错：现象只在更新瞬间出现且与业务逻辑无关，新版本 bug 通常持续报错而非瞬时报错。
    D 错：改流量暴露方式与排空逻辑无关，无法解决更新瞬间的连接切断。
- type: code
  question: 模拟优雅停机的排空耗时。inflight 是收到 SIGTERM 时各在途请求的剩余耗时，每一时刻所有请求同步推进 1，全部完成即排空结束。若最大剩余耗时不超过 timeout，返回排空完成时刻（即最大值）；否则返回 -1 表示超时强杀。空列表返回 0。
  entry: drainTime
  starter: |-
    function drainTime(inflight, timeout) {
      // inflight 形如 [2, 5, 1]，timeout 形如 3
      // 返回排空完成时刻或 -1
    }
  tests:
    - input: [[2, 5, 1], 3]
      expect: -1
      name: 超长请求触发强杀
    - input: [[2, 5, 1], 6]
      expect: 5
      name: 宽限足够时等于最大值
    - input: [[], 4]
      expect: 0
      name: 无在途立即完成
    - input: [[3, 3], 3]
      expect: 3
      name: 恰好卡点完成
  solution: |-
    function drainTime(inflight, timeout) {
      let max = 0;
      for (let i = 0; i < inflight.length; i++) {
        if (inflight[i] > max) max = inflight[i];
      }
      if (max <= timeout) return max;
      return -1;
    }
  hint: 所有请求并行推进，排空总时长就是最长的那个剩余耗时。
```
