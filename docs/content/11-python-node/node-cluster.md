---
id: node-cluster
title: cluster 与 worker_threads
module: 11-Python与Node
level: L2
hot2026: false
sources:
  - name: cluster — Node.js 官方文档
    url: https://nodejs.org/api/cluster.html
  - name: worker_threads — Node.js 官方文档
    url: https://nodejs.org/api/worker_threads.html
oneLiner: cluster 起多进程吃满多核，worker_threads 用线程分摊计算
prerequisites: [node-loop, os-process-thread]
links:
  - id: node-loop
    reason: 单个事件循环用不满多核是 cluster 存在的根本原因
  - id: os-process-thread
    reason: cluster 的 worker 是独立进程，worker_threads 的 Worker 是同进程线程
interview:
  q: cluster 的多个 worker 之间能共享内存变量吗？
  points: 不能。各 worker 是独立进程，各有独立 V8 堆；共享状态要放 Redis 等外部存储；worker_threads 才在同一进程内共享内存
---

## 生活类比

一家只有一个收银员的奶茶店（单线程事件循环），生意好时队伍排到门口。解法不是让收银员长出三头六臂，而是再开 3 个收银台（cluster 多进程）：共用同一块招牌和同一个取餐口（端口），客人从同一个门进来被分到不同收银台。如果某个收银员还要顺手帮客人砸核桃（CPU 计算）导致点单变慢，就请专门的核桃师傅在后台砸（worker_threads），前台节奏不受影响。

类比失效的地方很关键：多个收银台各记各的账本（独立进程内存），A 台收的钱 B 台看不见——共享状态必须放外部保险柜（Redis 等）。

## 动画分镜

主进程画成「店长」，先挂出端口招牌，再 fork 出四个 worker 卡片围在招牌四周；请求箭头从招牌分发到各卡片。随后一块写着「重计算」的红色砖块从某个 worker 移交给旁边虚线框内的线程池，主循环恢复轻盈。

```steps
- title: 单进程瓶颈
  desc: 一个事件循环是一个线程，最多吃满一核，多核机器其余闲置
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="60" height="60" rx="8" fill="#fecaca" stroke="#dc2626"/><text x="30" y="76" font-size="12">核心 1</text><text x="30" y="94" font-size="12">100%</text><rect x="100" y="50" width="60" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="110" y="76" font-size="12">核心 2</text><text x="110" y="94" font-size="12">0%</text><rect x="180" y="50" width="60" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="190" y="76" font-size="12">核心 3</text><text x="190" y="94" font-size="12">0%</text><rect x="260" y="50" width="48" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="264" y="76" font-size="12">核心 4</text><text x="264" y="94" font-size="12">0%</text><text x="66" y="150" font-size="12">单事件循环最多吃满一核</text></svg>
- title: 主进程监听
  desc: master 创建监听 socket，worker 由它 fork 而来并受它看护
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="100" height="56" rx="8" fill="#fde68a" stroke="#d97706"/><text x="34" y="84" font-size="13">master</text><text x="34" y="102" font-size="12">监听端口</text><rect x="190" y="24" width="110" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="204" y="46" font-size="12">worker 1</text><rect x="190" y="72" width="110" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="204" y="94" font-size="12">worker 2</text><rect x="190" y="120" width="110" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="204" y="142" font-size="12">worker 3</text><line x1="120" y1="80" x2="186" y2="44" stroke="#64748b"/><line x1="120" y1="88" x2="186" y2="89" stroke="#64748b"/><line x1="120" y1="96" x2="186" y2="134" stroke="#64748b"/></svg>
- title: 端口共享
  desc: 请求被分发到各 worker，多进程共享同一监听端口无需重复绑定
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="nc3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#3b82f6"/></marker></defs><ellipse cx="60" cy="90" rx="44" ry="26" fill="#dbeafe" stroke="#3b82f6"/><text x="32" y="86" font-size="12">端口</text><text x="32" y="102" font-size="12">3000</text><rect x="200" y="30" width="100" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="216" y="52" font-size="12">worker 1</text><rect x="200" y="106" width="100" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="216" y="128" font-size="12">worker 2</text><line x1="100" y1="78" x2="196" y2="50" stroke="#3b82f6" marker-end="url(#nc3)"/><line x1="100" y1="102" x2="196" y2="120" stroke="#3b82f6" marker-end="url(#nc3)"/></svg>
- title: 线程分摊计算
  desc: worker_threads 在同进程内开线程，把重计算移出主循环
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="24" width="288" height="132" rx="10" fill="#f8fafc" stroke="#94a3b8" stroke-dasharray="6 4"/><text x="28" y="48" font-size="12">同一进程</text><rect x="32" y="64" width="110" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="42" y="88" font-size="12">主线程循环</text><rect x="180" y="64" width="110" height="36" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="190" y="82" font-size="12">工作线程</text><text x="190" y="96" font-size="12">跑重计算</text><text x="66" y="140" font-size="12">线程间共享进程内存</text></svg>
- title: 选型判断
  desc: IO 密集吞吐不足加进程，单请求内重计算移线程或子进程
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="40" width="130" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="60" font-size="12">IO 密集吞吐不足</text><text x="26" y="76" font-size="12">加进程 cluster</text><rect x="170" y="40" width="134" height="44" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="180" y="60" font-size="12">单请求重计算</text><text x="180" y="76" font-size="12">移线程 threads</text><rect x="80" y="116" width="160" height="36" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="92" y="140" font-size="12">两者常在同一服务并存</text></svg>
```

## 正文讲解

8 核的机器上，Node 服务 CPU 只有一条曲线在 100%，其余 7 条纹丝不动——这不是 bug，而是模型必然：一个事件循环就是一个线程，一个线程最多吃满一核。cluster 模块给出的答案朴素而有效：既然一个进程只有一个循环，那就多起几个进程。

cluster 的分工是：主进程（master）负责创建监听 socket 并 fork 出多个 worker 子进程；worker 各自运行一份完整的应用代码，请求由主进程与操作系统的分发机制送到某个 worker 手里，多个进程共享同一个监听端口而不必各自绑定。8 核就起 8 个左右 worker，吞吐接近线性提升（受调度开销影响略低）。要记住代价：worker 之间是完全独立的进程，各有各的 V8 堆，JS 变量并不共享——会话状态、限流计数都必须放到 Redis 这类外部存储，否则每个 worker 会各记一套互相矛盾的账。

那 CPU 密集任务呢？再加进程并非唯一答案。worker_threads 模块提供真正的线程：多个线程处于同一个进程内，共享同一份内存，通过结构化克隆或 SharedArrayBuffer 传递数据。它的典型用法是把哈希计算、图片处理这类重活扔进工作线程，主循环继续轻盈地调度 IO，接口不再被单个大计算卡住。

一句话选型：IO 密集吞吐不足，加进程（cluster）；单个请求里有重计算拖慢循环，移线程（worker_threads）或子进程。生产服务里两者常常并存：cluster 保证多核吞吐，线程池吸收计算毛刺。

```quiz
- type: single
  question: 8 核机器上的 Node API 服务只有一条 CPU 曲线在 100%，其余核心空闲，最直接的扩容方式是什么？
  options:
    - 把 setTimeout 的延迟调小，让循环转得更快
    - 使用 cluster 模块 fork 多个 worker 进程共享监听端口
    - 把所有回调改成同步写法，减少切换开销
    - 升级到更新版本的 Node，即可自动使用多核
  answer: 1
  explain: |-
    A 错：定时器精度与循环速度无关，事件循环再快也只能用一个核。
    B 对：cluster 由主进程 fork 多个 worker，各自跑一份事件循环并共享端口，是 Node 用满多核的标准做法。
    C 错：同步写法会让阻塞更严重，与扩容背道而驰。
    D 错：Node 版本升级不改变单进程单循环的模型，多核利用始终需要多进程或线程。
- type: scenario
  scenario: |-
    线上 cluster 服务共 4 个 worker。某个 worker 因未捕获异常退出，网关随即报出一小撮 502，十几分钟后才被值班同学手动重启恢复。
  question: 从 cluster 层面看，正确的兜底做法是什么？
  options:
    - 在 master 中监听 worker 的 exit 事件并自动重新 fork，配合重启次数上限防止风暴
    - 让每个 worker 捕获自己的退出并重启自己，进程死了也能复活
    - 把 worker 数量加到 64 个，坏一个也感觉不到
    - 放弃 cluster，改用单进程加定时器轮询健康状态
  answer: 0
  explain: |-
    A 对：worker 崩溃只能由还活着的 master 拉起，这是 cluster 的标准看护模式；加指数退避与重启上限可以避免故障时的反复重启风暴。
    B 错：进程退出后自身代码不再运行，「自己重启自己」在单个进程内不可能实现。
    C 错：多起 worker 只能稀释影响，不能替代崩溃自愈，还会挤占内存。
    D 错：单进程失去多核利用，且进程整体挂掉后没有任何兜底。
- type: code
  question: 模拟 cluster 把任务轮询分发给 worker。tasks 是各任务的耗时数组，workers 是 worker 数量。按顺序把任务依次分给编号 0、1、直到 workers-1 再回到 0。返回每个 worker 分到的任务耗时总和数组。
  entry: distribute
  starter: |-
    function distribute(tasks, workers) {
      // tasks 形如 [1, 2, 3, 4, 5]，workers 形如 2
      // 返回每个 worker 的负载总和数组
    }
  tests:
    - input: [[1, 2, 3, 4, 5], 2]
      expect: [9, 6]
      name: 五任务两进程轮询
    - input: [[], 3]
      expect: [0, 0, 0]
      name: 无任务全为零
    - input: [[5], 2]
      expect: [5, 0]
      name: 单任务单进程承担
    - input: [[2, 2, 2, 2], 4]
      expect: [2, 2, 2, 2]
      name: 恰好均匀分配
  solution: |-
    function distribute(tasks, workers) {
      const loads = [];
      for (let i = 0; i < workers; i++) loads.push(0);
      for (let i = 0; i < tasks.length; i++) {
        loads[i % workers] += tasks[i];
      }
      return loads;
    }
  hint: 任务下标对 worker 数取模，就是要分给的编号。
```
