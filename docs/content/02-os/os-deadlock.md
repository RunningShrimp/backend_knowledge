---
id: os-deadlock
title: 死锁：条件与避免
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: 牛客网：操作系统面试高频（死锁）
    url: https://www.nowcoder.com/discuss/733251014760964096
  - name: JavaGuide：操作系统常见面试题
    url: https://javaguide.cn/cs-basics/operating-system/operating-system-basic-questions-01.html
  - name: 掘金：2.5w 字操作系统面试题
    url: https://juejin.cn/post/6934500044057870350
oneLiner: 多个执行流互相持有并等待对方资源导致永久卡死的僵局
prerequisites: [os-lock]
links:
  - id: os-lock
    reason: 死锁是锁竞争失控后的极端形态
  - id: os-concurrency-model
    reason: 线程池饥饿死锁是并发模型选型时要预防的问题
interview:
  q: 死锁的四个必要条件是什么？工程上如何预防与排查？
  points: 互斥持有并等待不可剥夺循环等待；破坏任一条件即可预防；固定加锁顺序最常用；trylock 超时放弃；等待图找环检测
---

## 生活类比

**窄巷里两辆顶牛的车**。单行窄巷（互斥资源）一次只能过一辆车，A 车开进巷子占着前半段（持有），却因为 B 车堵着出口过不去（等待）；B 车占着后半段不肯倒车（不可剥夺），两车各执一段、互相等对方让路（循环等待），谁也不动，巷子永久堵死。

类比成立之处：堵死的成立需要「巷子一次只许一辆车」「没人愿意退出去」「都没法被强制挪走」这几个条件同时满足，恰似死锁四条件缺一不可。

类比失效之处：现实中总有交警强行拖车或司机认怂倒车，而程序世界里没有交警，除非你显式实现抢占或超时机制，死锁会永久持续下去。

## 动画分镜

分镜设计：先画线程 1 持锁 A 等锁 B、线程 2 持锁 B 等锁 A 的交叉等待图，两条箭头首尾相接成环；接着四张卡片依次亮出死锁四条件，强调缺一不可；然后演示三个预防招式——一次性申请全部资源、全局固定加锁顺序、trylock 超时放弃回滚；最后画等待图检测器在图中找到环并选中一个线程回滚。

```steps
- title: 交叉等锁
  desc: 线程 1 持 A 等 B，线程 2 持 B 等 A，谁都无法前进
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <circle cx="60" cy="50" r="16" fill="#3b82f6"/>
      <text x="52" y="55" font-size="12" fill="#ffffff">线程1</text>
      <circle cx="260" cy="130" r="16" fill="#f59e0b"/>
      <text x="252" y="135" font-size="12" fill="#ffffff">线程2</text>
      <rect x="30" y="120" width="40" height="26" rx="5" fill="#fecaca" stroke="#ef4444" stroke-width="2"/>
      <text x="38" y="138" font-size="12" fill="#991b1b">锁A</text>
      <rect x="250" y="30" width="40" height="26" rx="5" fill="#fecaca" stroke="#ef4444" stroke-width="2"/>
      <text x="258" y="48" font-size="12" fill="#991b1b">锁B</text>
      <line x1="78" y1="62" x2="248" y2="44" stroke="#ef4444" stroke-width="2" marker-end="url(#dlA)"/>
      <text x="132" y="42" font-size="12" fill="#ef4444">想拿 B</text>
      <line x1="242" y1="122" x2="72" y2="140" stroke="#ef4444" stroke-width="2" marker-end="url(#dlA)"/>
      <text x="130" y="120" font-size="12" fill="#ef4444">想拿 A</text>
      <text x="102" y="168" font-size="12" fill="#334155">两条等待线首尾相接成环</text>
      <defs>
        <marker id="dlA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444"/>
        </marker>
      </defs>
    </svg>
- title: 四条件缺一不可
  desc: 互斥、持有并等待、不可剥夺、循环等待，全部满足才死锁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="30" width="120" height="50" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="42" y="52" font-size="12" fill="#3730a3">1 互斥</text>
      <text x="40" y="70" font-size="12" fill="#3730a3">资源独占使用</text>
      <rect x="170" y="30" width="120" height="50" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="182" y="52" font-size="12" fill="#3730a3">2 持有并等待</text>
      <text x="184" y="70" font-size="12" fill="#3730a3">抓着旧的要新的</text>
      <rect x="30" y="95" width="120" height="50" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="42" y="117" font-size="12" fill="#3730a3">3 不可剥夺</text>
      <text x="40" y="135" font-size="12" fill="#3730a3">不能强行抢走</text>
      <rect x="170" y="95" width="120" height="50" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <text x="182" y="117" font-size="12" fill="#3730a3">4 循环等待</text>
      <text x="184" y="135" font-size="12" fill="#3730a3">等待关系成环</text>
    </svg>
- title: 一次全要齐
  desc: 破坏持有并等待，开局一次性申请所有需要的资源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="95" y="40" width="130" height="44" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="112" y="60" font-size="12" fill="#065f46">一次性申请</text>
      <text x="112" y="76" font-size="12" fill="#065f46">锁A 与锁B</text>
      <text x="76" y="120" font-size="12" fill="#334155">要么全拿到再干活</text>
      <text x="86" y="142" font-size="12" fill="#334155">要么一把都不占着等</text>
    </svg>
- title: 全局排顺序
  desc: 所有线程按统一编号顺序加锁，等待链无法成环
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="30" y="60" width="120" height="55" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="44" y="82" font-size="12" fill="#1e3a8a">线程1</text>
      <text x="42" y="102" font-size="12" fill="#1e3a8a">先 A 后 B</text>
      <rect x="170" y="60" width="120" height="55" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="184" y="82" font-size="12" fill="#92400e">线程2</text>
      <text x="180" y="102" font-size="12" fill="#92400e">也先 A 后 B</text>
      <text x="92" y="148" font-size="12" fill="#065f46">顺序一致，环无从形成</text>
    </svg>
- title: 超时就放弃
  desc: trylock 超时拿不到就释放已有锁稍后重试，破坏僵持
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="95" y="40" width="130" height="50" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="112" y="62" font-size="12" fill="#854d0e">trylock 超时</text>
      <text x="106" y="80" font-size="12" fill="#854d0e">先放手再重试</text>
      <text x="88" y="125" font-size="12" fill="#334155">不再死等，僵持被打破</text>
      <text x="70" y="148" font-size="12" fill="#64748b">注意重试要加随机退避</text>
    </svg>
- title: 检测与恢复
  desc: 等待图找环发现死锁，牺牲并回滚一个线程解除僵局
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <circle cx="70" cy="60" r="15" fill="#3b82f6"/>
      <text x="62" y="65" font-size="12" fill="#ffffff">线程1</text>
      <circle cx="250" cy="120" r="15" fill="#f59e0b"/>
      <text x="242" y="125" font-size="12" fill="#ffffff">线程2</text>
      <path d="M86,70 C 150,110 190,110 234,118" fill="none" stroke="#ef4444" stroke-width="2" marker-end="url(#dlB)"/>
      <path d="M236,106 C 170,60 130,56 87,58" fill="none" stroke="#ef4444" stroke-width="2" marker-end="url(#dlB)"/>
      <rect x="115" y="95" width="90" height="30" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="124" y="115" font-size="12" fill="#991b1b">发现环 回滚</text>
      <defs>
        <marker id="dlB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

死锁（Deadlock）是并发编程里最阴险的故障：它不报错、不崩溃，只是所有相关线程悄无声息地永远停在那里，日志不再滚动，连接全部超时。

教科书把死锁的成因归纳为四个必要条件：一是互斥，资源同一时刻只能被一方占有；二是持有并等待，抓着手里的资源不放，同时伸手要别人的；三是不可剥夺，资源不能被第三方强行抢走，只能等占有者自愿释放；四是循环等待，等待关系绕成一个环——1 等 2，2 等 3，3 又等 1。四个条件同时成立才会死锁，这既是诊断框架也是预防纲领：破坏任何一条，死锁就不可能发生。

工程上最常用的是破坏「循环等待」：给全系统所有锁编号，规定所有线程必须按编号递增的顺序加锁。转账场景是标准案例——账户 A 向 B 转账要锁 A 再锁 B，同时另一笔 B 向 A 的转账要锁 B 再锁 A，两笔并发就是交叉等锁。修复方式是统一「先锁编号小的账户」，环就永远成不了。其次是破坏「持有并等待」：一次性申请全部所需资源，拿不齐就全放掉重来。第三是超时放弃：用 trylock 带超时，拿不到就释放已有锁、稍后重试，重试时间要加随机抖动，否则两个线程会以完全相同的节奏互相撞车（活锁）。

数据库等成熟系统还会主动检测：维护一张「谁在等谁」的等待图，发现环就选一个代价最小的事务回滚，把它占的资源让出去。应用层排查死锁则靠工具看线程栈——多个线程停在获取锁的位置、且互相持有的锁构成环，即可定罪。预防写进编码规范、检测做进运行时，双保险才是完整答案。

```quiz
- type: single
  question: 关于死锁四个必要条件的说法，正确的是哪一项？
  options:
    - 互斥、持有并等待、不可剥夺、循环等待四个条件同时满足才可能发生死锁，破坏任意一个即可预防
    - 只要系统中存在两把以上的锁，就必然会发生死锁
    - 死锁只需要满足循环等待一个条件，其余条件可有可无
    - 四个条件满足任意两个就必然发生死锁
  answer: 0
  explain: |-
    选项 0 正确：这是死锁理论的核心，四个条件是「必要条件」，同时成立死锁才可能发生；它们合起来也是预防清单，工程上破坏任何一条（如按序加锁破坏循环等待）即可杜绝死锁。
    选项 1 错误：多把锁只是提供了可能性，只要加锁顺序一致或一次申请全部，多锁系统同样不会死锁。
    选项 2 错误：四条件缺一不可，只有循环等待而没有持有并等待与不可剥夺时，线程会因对方释放而前进，不会永久阻塞。
    选项 3 错误：必要条件的含义就是全部满足才成立，任意两个的满足推不出死锁必然发生。
- type: judge
  question: 如果所有线程都按照相同的顺序申请多把锁，即使锁的数量再多，也不会发生死锁。
  answer: true
  explain: |-
    正确。按统一的全局顺序加锁破坏了「循环等待」条件：所有线程在任意时刻持有的锁都是编号前缀一致的，等待链只能朝编号增大的方向延伸，在有限的锁编号里不可能绕回起点成环。这是数据库和各类并发框架中最经典的死锁预防手段，成本只是给锁编号并约束代码风格。
- type: scenario
  scenario: |-
    转账系统中有两个并发请求：请求甲把账户 A 的钱转给账户 B，实现为先锁 A 再锁 B；请求乙同时把账户 B 的钱转给账户 A，实现为先锁 B 再锁 A。高峰期部分请求永久卡死，接口超时告警。
  question: 最合理的分析与修复方案是哪一项？
  options:
    - 把两个接口的锁都换成自旋锁，自旋锁不会死锁
    - 全系统约定按账户编号从小到大的顺序加锁，两笔转账都先锁编号小的账户，破坏循环等待条件
    - 给每个请求加更大的超时时间，等对方释放就能继续
    - 禁止两个账户之间互相转账，从业务上取消该功能
  answer: 1
  explain: |-
    选项 1 错误：自旋锁改变的是等待方式（空转而非睡眠），完全不能避免死锁，两个自旋锁互相等待同样是永久僵局，还额外烧 CPU。
    选项 2 正确：两笔转账的加锁顺序相反才形成了 A 等 B、B 等 A 的环；统一按账户编号升序加锁后，两笔转账都会先锁两个账户中编号较小的那个，先到者拿到小号锁后大号锁的竞争者只能排队，环无从形成。这是教科书级的修复，实现简单且全局有效。
    选项 3 错误：持有锁的线程同样卡在等对方的锁上，永远不会释放，超时再长也只是把卡死暴露得更慢，不解决任何问题。
    选项 4 错误：因噎废食，去掉业务功能不是工程解法，同样模式的交叉加锁问题会在任何「双向资源操作」中复现，正确姿势是修加锁顺序。
- type: code
  question: 请实现死锁检测：根据线程间的等待关系判断是否存在循环等待。
  entry: hasDeadlock
  starter: |-
    function hasDeadlock(waitFor) {
      // waitFor 是等待关系对象：键为线程名，值为它正在等待的线程名数组
      // 例如 { "A": ["B"], "B": ["A"] } 表示 A 等 B，B 等 A
      // 从任一线程出发沿等待关系前进，若能绕回已访问的节点则存在环
      // 存在循环等待返回 true，否则返回 false
    }
  tests:
    - input: [{ "A": ["B"], "B": ["A"] }]
      expect: true
      name: 两线程互相等待成环
    - input: [{ "A": ["B"], "B": [] }]
      expect: false
      name: 单向等待不成环
    - input: [{ "A": ["B"], "B": ["C"], "C": ["A"], "D": [] }]
      expect: true
      name: 三线程环
    - input: [{ "A": ["B"], "B": ["C"], "C": [] }]
      expect: false
      name: 链式等待无环
    - input: [{ "A": ["A"] }]
      expect: true
      name: 自等待视为环
  solution: |-
    function hasDeadlock(waitFor) {
      const state = {};
      function dfs(node) {
        if (state[node] === 1) {
          return true;
        }
        if (state[node] === 2) {
          return false;
        }
        state[node] = 1;
        const nexts = waitFor[node] || [];
        for (let i = 0; i < nexts.length; i++) {
          if (dfs(nexts[i])) {
            return true;
          }
        }
        state[node] = 2;
        return false;
      }
      const names = Object.keys(waitFor);
      for (let i = 0; i < names.length; i++) {
        if (dfs(names[i])) {
          return true;
        }
      }
      return false;
    }
  hint: 用三色标记法做图环检测，1 表示在当前路径上，2 表示已确认安全，走到标记 1 的节点说明回到路径成环。
```
