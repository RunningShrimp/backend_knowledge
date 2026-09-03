---
id: py-gil
title: GIL 与多线程限制
module: 11-Python与Node
level: L2
hot2026: false
sources:
  - name: Python面经 - 牛客网
    url: https://www.nowcoder.com/feed/main/detail/38645c0fc0644293b888b7befb422311
  - name: Python 高频面试题之进程篇 - 掘金
    url: https://juejin.cn/post/7158642917828427807
  - name: What's New in Python 3.13 — Python 官方文档
    url: https://docs.python.org/3/whatsnew/3.13.html
oneLiner: CPython 的一把全局锁让同一时刻只有一个线程执行字节码
prerequisites: [os-process-thread]
links:
  - id: os-process-thread
    reason: 区分进程与线程是理解 GIL 影响范围的前提
  - id: os-lock
    reason: GIL 本质上就是一把保护解释器内部状态的互斥锁
  - id: py-asyncio
    reason: IO 密集任务绕开线程限制的另一条主流路线是协程
interview:
  q: 有了 GIL，Python 多线程还有用吗？
  points: 有用。阻塞 IO 期间会释放 GIL，多线程仍能并发等待；CPU 密集则无法并行，应改用多进程或能释放锁的 C 扩展
---

## 生活类比

一间只配了一支话筒的会议室（GIL）：五个部门代表（线程）都能进会议室，但同一时刻只有拿到话筒的人在发言（执行 Python 字节码）。

类比成立的地方：发言者讲一小段就得把话筒交出来轮流（时间片轮转）；有人要出门接电话（阻塞 IO）时会主动放下话筒，别人立刻能用。失效的地方：真实会议可以加租几支话筒，而 CPython 一个进程内默认只有一支——想多支话筒只能再开几间会议室（多进程），每间各有一支。

## 动画分镜

两列线程在抢一把金色钥匙（GIL）。钥匙持有者跑一小段时间片后被强制收走轮转；其中一个线程要等网络包，它把钥匙挂回墙上挂钩（释放 GIL），另一个线程立刻取走继续跑。

```steps
- title: 线程就绪
  desc: threading 创建的多个线程在进程内排队等待 GIL 这张执行门票
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="80" height="36" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="34" y="64" font-size="13">线程 A</text><rect x="20" y="92" width="80" height="36" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="34" y="116" font-size="13">线程 B</text><rect x="20" y="144" width="80" height="28" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="34" y="163" font-size="13">线程 C</text><rect x="200" y="70" width="90" height="44" rx="22" fill="#fde68a" stroke="#d97706"/><text x="214" y="98" font-size="13">GIL 锁</text></svg>
- title: 持锁执行
  desc: 拿到 GIL 的线程执行字节码，默认约 5 毫秒的切换间隔后轮换
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="84" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="86" font-size="13">线程 A</text><text x="30" y="102" font-size="12">持锁执行</text><rect x="150" y="66" width="70" height="44" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="160" y="86" font-size="13">线程 B</text><text x="160" y="102" font-size="12">等待中</text><rect x="252" y="66" width="56" height="44" rx="8" fill="#fde68a" stroke="#d97706"/><text x="260" y="86" font-size="12">GIL</text><text x="260" y="102" font-size="12">在 A 手</text><line x1="104" y1="88" x2="146" y2="88" stroke="#94a3b8" stroke-dasharray="4 4"/></svg>
- title: 遇 IO 放锁
  desc: 线程发起阻塞 IO 前主动释放 GIL，等待数据期间让其他线程执行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="gil3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#16a34a"/></marker></defs><rect x="16" y="60" width="84" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="80" font-size="13">线程 A</text><text x="26" y="96" font-size="12">发起网络请求</text><rect x="146" y="60" width="70" height="44" rx="8" fill="#fde68a" stroke="#d97706"/><text x="156" y="80" font-size="12">GIL</text><text x="156" y="96" font-size="12">挂回墙上</text><rect x="252" y="60" width="56" height="44" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="260" y="86" font-size="13">线程 B</text><line x1="100" y1="82" x2="142" y2="82" stroke="#16a34a" marker-end="url(#gil3)"/><line x1="216" y1="82" x2="248" y2="82" stroke="#16a34a" marker-end="url(#gil3)"/><text x="80" y="140" font-size="12">等待期间锁被释放，B 立刻取锁</text></svg>
- title: 计算不并行
  desc: 纯计算线程永远轮流持锁，8 核机器也只有 1 个核在忙
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="60" height="60" rx="8" fill="#fecaca" stroke="#dc2626"/><text x="30" y="76" font-size="12">核心 1</text><text x="30" y="94" font-size="12">忙碌</text><rect x="100" y="50" width="60" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="110" y="76" font-size="12">核心 2</text><text x="110" y="94" font-size="12">空闲</text><rect x="180" y="50" width="60" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="190" y="76" font-size="12">核心 3</text><text x="190" y="94" font-size="12">空闲</text><rect x="260" y="50" width="48" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="266" y="76" font-size="12">核心</text><text x="266" y="94" font-size="12">空闲</text><text x="58" y="150" font-size="12">八线程轮流使用一张执行门票</text></svg>
- title: 多进程绕开
  desc: 每个进程有独立解释器与独立 GIL，多进程可实现真正并行计算
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="14" y="56" width="88" height="60" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="24" y="80" font-size="12">进程 1</text><text x="24" y="98" font-size="12">独立 GIL</text><rect x="116" y="56" width="88" height="60" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="126" y="80" font-size="12">进程 2</text><text x="126" y="98" font-size="12">独立 GIL</text><rect x="218" y="56" width="88" height="60" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="228" y="80" font-size="12">进程 3</text><text x="228" y="98" font-size="12">独立 GIL</text><text x="52" y="150" font-size="12">每进程各占一核，真正并行计算</text></svg>
```

## 正文讲解

同事把一个批量压缩图片的脚本改成 8 线程，想榨干 8 核 CPU，结果耗时几乎没变；另一个爬虫项目同样开 8 线程，速度却真的快了近 7 倍。差别不在代码风格，而在一把锁：GIL（全局解释器锁，Global Interpreter Lock）。

GIL 是 CPython 解释器里的一把互斥锁，它保证同一时刻同一个进程内只有一个线程在执行 Python 字节码。它存在的原因是保护解释器内部状态（比如对象的引用计数）不被并发修改——没有它，多线程同时改计数会把内存管理搞乱。代价是：CPU 密集任务上多线程无法并行，8 个线程在 8 核机器上轮流使用唯一的一张执行门票，还额外付出线程切换的开销。

那爬虫为什么快了？因为线程发起网络请求后会进入阻塞等待，等待期间 GIL 会被主动释放，别的线程立刻拿锁继续跑。也就是说，IO 密集任务的多线程本质是「并发等待」——等待时间可以互相重叠，而计算时间不能。

版本语境要记住：CPython 3.12 仍然默认带 GIL；3.13 起提供了实验性的自由线程（free-threading）构建，但尚未成为生产主流。因此在当下，CPU 密集任务的主流解法依旧是多进程（multiprocessing），或把热点计算交给会在 C 层释放 GIL 的扩展（如 NumPy 的向量化运算）。

截至 2026-09：Python 3.14 起 free-threading（无 GIL 构建）经 PEP 779 正式进入官方支持阶段，但仍非默认构建，本节结论对默认构建依旧成立。「GIL 什么时候消失、生产环境如何选构建」已成为新面试题，详见本章新知识点 py-freethread。

```quiz
- type: single
  question: 在 8 核机器上，用 threading 开 8 个线程跑纯 Python 计算，相比单线程的加速比最接近多少？
  options:
    - 接近 8 倍，因为 8 个核都能被利用
    - 接近 1 倍，甚至可能更慢
    - 接近 2 倍，因为 GIL 允许两个线程并行
    - 接近 0.5 倍，因为线程无法被创建
  answer: 1
  explain: |-
    A 错：GIL 保证同一时刻只有一个线程执行 Python 字节码，8 个核用不上，这是多进程才能做到的。
    B 对：CPU 密集任务被 GIL 串行化，还要付出线程切换开销，实测往往比单线程略慢。
    C 错：CPython 中 GIL 是同一进程内唯一的执行门票，不存在允许两个线程同时跑字节码的情况。
    D 错：线程可以正常创建并轮流执行，只是无法并行，速度不会腰斩。
- type: scenario
  scenario: |-
    团队要写一个抓取 10 万个网页的程序。每个请求平均等待网络 200 毫秒，拿到响应后用纯 Python 解析约 2 毫秒。机器是 8 核。组长要求选一个并发方案。
  question: 下列哪个方案最合理？
  options:
    - 用 threading 开几十个线程，让等待时间互相重叠即可大幅提速
    - 必须用 multiprocessing 开 8 个进程，否则程序无法正常工作
    - 只能单线程顺序执行，Python 没有任何并发能力
    - 用 8 个线程各自压缩一张大图来提速
  answer: 0
  explain: |-
    A 对：任务以 IO 等待为主，线程发起请求进入阻塞时会释放 GIL，几十个线程的等待时间互相重叠，吞吐显著提升，且线程开销远小于进程。
    B 错：多进程对 CPU 密集才有决定性收益；本任务计算占比极低，多进程的内存与调度成本高、收益不成比例，且单进程照样能跑，只是并发少。
    C 错：Python 具备多线程、多进程、协程等多种并发手段，只是 CPU 并行受 GIL 限制。
    D 错：图片压缩是 CPU 密集任务，多线程被 GIL 串行化几乎不会提速，应使用多进程或 C 扩展。
- type: code
  question: 模拟 GIL 时间片轮转。threads 是各线程的剩余工作量（非负整数），slice 是每次轮到某线程时最多执行的工作量。按编号 0 到 n-1 无限轮转，剩余量为 0 的线程跳过，直到全部完成。返回每个线程实际执行的总工作量数组。
  entry: gilRoundRobin
  starter: |-
    function gilRoundRobin(threads, slice) {
      // threads 形如 [3, 5, 2]，slice 形如 2
      // 返回每个线程累计执行量的数组
    }
  tests:
    - input: [[3, 5, 2], 2]
      expect: [3, 5, 2]
      name: 三线程轮转总量守恒
    - input: [[4, 4], 3]
      expect: [4, 4]
      name: 两线程尾部收尾
    - input: [[0, 2], 1]
      expect: [0, 2]
      name: 零工作量线程被跳过
    - input: [[], 2]
      expect: []
      name: 空线程列表直接返回
  solution: |-
    function gilRoundRobin(threads, slice) {
      const counts = [];
      const remaining = [];
      for (let i = 0; i < threads.length; i++) {
        counts.push(0);
        remaining.push(threads[i]);
      }
      let i = 0;
      let guard = 0;
      const limit = 100000;
      while (guard < limit) {
        let allDone = true;
        for (let k = 0; k < remaining.length; k++) {
          if (remaining[k] > 0) { allDone = false; break; }
        }
        if (allDone) break;
        if (remaining[i] > 0) {
          const run = Math.min(slice, remaining[i]);
          remaining[i] -= run;
          counts[i] += run;
        }
        i = (i + 1) % remaining.length;
        guard++;
      }
      return counts;
    }
  hint: 维护剩余量副本与累计数组，指针取模轮转，注意跳过已完成的线程。
```
