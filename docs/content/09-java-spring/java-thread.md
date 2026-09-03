---
id: java-thread
title: 线程与线程池
module: 09-Java与Spring
level: L1
hot2026: false
sources:
  - name: 美团技术团队：Java 线程池实现原理及其在美团业务中的实践
    url: https://tech.meituan.com/2020/04/02/java-pooling-pratice-in-meituan.html
  - name: 牛客网：美团 9 大高频问题和答案【后端】
    url: https://www.nowcoder.com/discuss/353159038143766528
oneLiner: 线程昂贵需复用，线程池用队列削峰并设上限
prerequisites: [os-process-thread]
links:
  - id: os-process-thread
    reason: 进程与线程的通用概念在骨架域已讲，本篇只讲 Java 视角
  - id: java-jmm
    reason: 多线程共享堆内存引出可见性问题，是下一篇的主题
interview:
  q: 线程池的核心参数有哪些？任务提交后如何流转？
  points: 核心线程数、最大线程数、空闲存活时间、工作队列、线程工厂、拒绝策略；流转顺序是核心线程、入队、非核心线程、拒绝策略
---

## 生活类比

餐厅后厨。固定几位厨师（核心线程）常驻，订单打到叫号架（工作队列）上；爆单时临时借调帮厨（非核心线程），帮厨闲太久就送回（keepAliveTime）；后厨与叫号架全满，前台只能拒单（拒绝策略）。**类比成立点**：复用人力、队列削峰、容量上限与超载处理一一对应。**类比失效点**：厨师切换菜谱没有成本，而线程上下文切换真实昂贵；「叫号架」是内存里的队列，无限长的订单架真会把餐厅撑爆——所以才强调必须有界队列。

## 动画分镜

左侧订单不断飞入叫号架；中央线程池里核心厨师方块被依次点亮接单；叫号架摆满后，帮厨方块（虚线边框）逐个亮起；全满后新订单飞向右侧红色拒绝桶并弹出提示气泡；镜头最后定格在参数面板，七个旋钮依次标注名称。

```steps
- title: 提交任务
  desc: execute 把任务交给线程池，流转从判断当前线程数是否小于核心数开始。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="14" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="22" y="120" font-size="12">新任务</text><line x1="54" y1="90" x2="90" y2="90" stroke="#64748b" stroke-width="2"/><polygon points="90,86 98,90 90,94" fill="#64748b"/><rect x="105" y="45" width="120" height="95" fill="#eff6ff" stroke="#2563eb"/><text x="140" y="65" font-size="12">线程池</text><rect x="245" y="60" width="60" height="70" fill="#fee2e2" stroke="#ef4444" stroke-dasharray="4 3"/><text x="255" y="100" font-size="12">拒绝</text></svg>
- title: 核心线程接单
  desc: 线程数未达 corePoolSize 时新建核心线程直接执行任务，不入队。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="60" width="70" height="70" fill="#fef9c3" stroke="#ca8a04"/><text x="26" y="100" font-size="12">队列</text><rect x="105" y="45" width="120" height="95" fill="#eff6ff" stroke="#2563eb"/><text x="140" y="65" font-size="12">线程池</text><rect x="118" y="78" width="28" height="28" fill="#93c5fd" stroke="#2563eb" stroke-width="2"/><rect x="156" y="78" width="28" height="28" fill="#bfdbfe" stroke="#2563eb"/><rect x="194" y="78" width="28" height="28" fill="#f1f5f9" stroke="#94a3b8" stroke-dasharray="3 2"/><text x="116" y="126" font-size="11">核心线程依次点亮</text></svg>
- title: 入队等待
  desc: 核心线程全忙时任务进入有界工作队列排队削峰，等待被认领。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="60" width="70" height="70" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="26" y="80" font-size="12">队列</text><rect x="25" y="95" width="20" height="20" fill="#fde68a" stroke="#d97706"/><rect x="50" y="95" width="20" height="20" fill="#fde68a" stroke="#d97706"/><rect x="25" y="120" width="20" height="20" fill="#fde68a" stroke="#d97706"/><rect x="105" y="45" width="120" height="95" fill="#eff6ff" stroke="#2563eb"/><text x="135" y="100" font-size="12">核心线程全忙</text><line x1="85" y1="105" x2="100" y2="105" stroke="#64748b" stroke-width="2"/><polygon points="100,101 108,105 100,109" fill="#64748b"/></svg>
- title: 扩容非核心
  desc: 队列满才创建非核心线程，总数不超过 maximumPoolSize 上限。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="60" width="70" height="70" fill="#f1f5f9" stroke="#94a3b8"/><text x="26" y="100" font-size="12" fill="#94a3b8">队列已满</text><rect x="105" y="45" width="120" height="95" fill="#eff6ff" stroke="#2563eb"/><text x="140" y="65" font-size="12">线程池</text><rect x="118" y="78" width="28" height="28" fill="#93c5fd" stroke="#2563eb"/><rect x="156" y="78" width="28" height="28" fill="#93c5fd" stroke="#2563eb"/><rect x="194" y="78" width="28" height="28" fill="#fde68a" stroke="#d97706" stroke-width="2"/><text x="116" y="126" font-size="11">黄色为非核心线程</text></svg>
- title: 触发拒绝
  desc: 线程与队列全满执行拒绝策略，如抛异常或让提交者自己执行。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="60" width="70" height="70" fill="#f1f5f9" stroke="#94a3b8"/><text x="26" y="100" font-size="12" fill="#94a3b8">队列已满</text><rect x="105" y="45" width="120" height="95" fill="#eff6ff" stroke="#2563eb"/><text x="130" y="100" font-size="12" fill="#94a3b8">线程已达上限</text><line x1="225" y1="95" x2="245" y2="95" stroke="#ef4444" stroke-width="2"/><polygon points="245,91 253,95 245,99" fill="#ef4444"/><rect x="255" y="60" width="50" height="70" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="266" y="100" font-size="12">拒绝</text></svg>
- title: 空闲回收
  desc: 非核心线程闲置超过 keepAliveTime 被回收，池子缩回核心规模。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="105" y="45" width="120" height="95" fill="#eff6ff" stroke="#2563eb"/><text x="140" y="65" font-size="12">线程池</text><rect x="118" y="78" width="28" height="28" fill="#93c5fd" stroke="#2563eb"/><rect x="156" y="78" width="28" height="28" fill="#93c5fd" stroke="#2563eb"/><rect x="194" y="78" width="28" height="28" fill="#f1f5f9" stroke="#94a3b8" stroke-dasharray="3 2"/><line x1="208" y1="72" x2="248" y2="40" stroke="#94a3b8" stroke-dasharray="4 3"/><polygon points="240,42 250,36 244,47" fill="#94a3b8"/><text x="222" y="126" font-size="11">闲久即退场</text></svg>
```

## 正文讲解

新人常见写法：每来一个请求就 `new Thread` 去处理。本地没问题，一上量服务就垮了。原因在于 Java 早期的线程（平台线程，Platform Thread）与内核线程是一对一关系，创建、销毁都要进内核，线程栈默认以 MB 计；线程一多，内存与上下文切换成本会先于业务把系统压垮。进程线程的通用概念见 os 域「进程与线程」，此处不展开。

解法是复用——**线程池**（Thread Pool）：启动时先造一批线程常驻，任务来了从队列取活干，干完不退场、接着等下一个。核心参数有六个：corePoolSize（核心线程数）、maximumPoolSize（最大线程数）、keepAliveTime（非核心线程闲置存活时间）、workQueue（工作队列）、threadFactory（线程工厂，起名便于排查）、rejectedExecutionHandler（拒绝策略）。

任务提交后的流转要背熟：线程数未到核心数就**新建核心线程**执行；核心满了**先进队列**排队；队列也满了才**创建非核心线程**直到最大数；线程与队列全满就**触发拒绝策略**。注意顺序是「先排队、再扩容」，这也是必须搭配有界队列并合理设置最大线程数的原因。

拒绝策略有四种：AbortPolicy 直接抛异常（默认）、CallerRunsPolicy 让提交者自己执行（天然减速）、DiscardPolicy 静默丢弃、DiscardOldestPolicy 丢掉队首最老任务。另外不建议用 Executors 的快捷工厂——newFixedThreadPool 用无界队列，任务堆积会拖垮内存。

```quiz
- type: multi
  question: 关于 ThreadPoolExecutor 的构造参数，下列说法正确的有哪些？
  options:
    - corePoolSize 表示常驻的核心线程数
    - workQueue 是存放待执行任务的工作队列
    - keepAliveTime 默认约束非核心线程的闲置存活时间
    - 线程池内置任务超时参数，超时任务会被自动取消
  answer: [0, 1, 2]
  explain: |-
    A 正确：corePoolSize 决定常驻线程规模，任务来时优先补足到这个数。
    B 正确：核心线程全忙时任务先进 workQueue 排队，队列必须是有界的。
    C 正确：默认语义下 keepAliveTime 作用于超出核心数的线程，闲置超时即回收（也可配置让核心线程同样回收）。
    D 错误：ThreadPoolExecutor 没有内置的任务超时参数，超时控制需要业务自行实现，这是常见误区。
- type: sort
  question: 将 execute 提交任务后的处理流程按正确顺序排序。
  options:
    - 队列已满时创建非核心线程执行
    - 线程数未达核心数时新建核心线程执行
    - 线程数达最大且队列已满时执行拒绝策略
    - 核心线程已满时任务进入工作队列排队
  answer: [1, 3, 0, 2]
  explain: |-
    正确顺序是核心线程、入队、非核心线程、拒绝策略。第一步判断当前线程数是否小于核心数，所以「新建核心线程」（下标 1）最先；核心满则「任务入队」（下标 3）排第二；队列满才「创建非核心线程」（下标 0）；线程与队列全满才「执行拒绝策略」（下标 2）收尾。注意是先排队再扩容，不是先扩容再排队。
- type: judge
  question: 不建议使用 Executors.newFixedThreadPool 创建线程池，因为它使用无界工作队列，任务持续堆积可能导致内存溢出。
  answer: true
  explain: |-
    正确。newFixedThreadPool 的队列是无界的（Integer 上限），下游变慢时任务无限堆积，最终堆内存被撑爆；newCachedThreadPool 则相反，允许创建近乎无限的线程，同样危险。工程实践是手动 new ThreadPoolExecutor，显式设定有界队列容量与匹配业务的拒绝策略。
```
