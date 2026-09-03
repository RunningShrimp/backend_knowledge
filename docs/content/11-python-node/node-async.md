---
id: node-async
title: Promise 与 async-await
module: 11-Python与Node
level: L2
hot2026: false
sources:
  - name: 面试官：说说你对事件循环的理解 - febobo/web-interview Issue #73
    url: https://github.com/febobo/web-interview/issues/73
  - name: Node.js 面试题整理 - 牛客网
    url: https://www.nowcoder.com/discuss/515670730776772608
oneLiner: 回调地狱被 Promise 链与 async await 改写成同步风格
prerequisites: [node-loop]
links:
  - id: node-loop
    reason: Promise 回调属于微任务，排在每轮宏任务之后执行
interview:
  q: async 函数返回的是什么？不 await 直接调用会怎样？
  points: 一定返回 Promise；调用后函数体已执行到第一个 await，后续逻辑不阻塞调用方，但失败会变成未处理的 Promise 拒绝
---

## 生活类比

快递的三代签收方式。第一代是死等（回调）：你必须站在门口，快递员不来你什么都不能干。第二代是取件凭证（Promise）：快递员给你一张可查询的凭证，状态只会从「运输中」变成「已送达」或「已丢失」，永不变回；你可以把凭证转交给家人（then 链），丢了也有统一赔付口（catch）。第三代是留言条（async/await）：你写好「货到了放门口并短信我」，一切像没快递时一样按顺序生活。

类比成立的地方：凭证的不可逆状态与统一失败出口，正是 Promise 的核心设计。失效的地方：Promise 并不会让快递更快，只是让你「等」的方式不再难堪——性能要靠并发组织，不靠语法。

## 动画分镜

三段递进动画：先是层层右移缩进的回调金字塔，每层都拖着一个 err 判断；然后金字塔被拉平成一条 Promise 链，链尾挂上 catch；最后链条折成三行 await 语句，外面套上 try 块。

```steps
- title: 回调地狱
  desc: 嵌套缩进层层加深，错误只能在每一层手动判断传递
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="20" width="90" height="30" rx="6" fill="#e0e7ff" stroke="#6366f1"/><text x="26" y="40" font-size="12">获取用户</text><rect x="52" y="66" width="98" height="30" rx="6" fill="#e0e7ff" stroke="#6366f1"/><text x="62" y="86" font-size="12">回调里查订单</text><rect x="88" y="112" width="106" height="30" rx="6" fill="#e0e7ff" stroke="#6366f1"/><text x="98" y="132" font-size="12">再回调查优惠券</text><text x="212" y="80" font-size="12">层层嵌套</text><text x="212" y="100" font-size="12">逐层判错误</text></svg>
- title: Promise 凭证
  desc: 异步操作立刻返回统一凭证，状态落定后不可更改
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="64" width="120" height="52" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="32" y="86" font-size="12">异步操作</text><text x="32" y="104" font-size="12">立即返回凭证</text><polygon points="180,80 212,90 180,100" fill="#eab308"/><rect x="216" y="64" width="84" height="52" rx="8" fill="#f1f5f9" stroke="#94a3b8"/><text x="228" y="86" font-size="13">Promise</text><text x="228" y="104" font-size="12">可链可查</text></svg>
- title: 链式与捕获
  desc: 链上任何一环失败都会沿链条流向末尾统一的 catch
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="na3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#6366f1"/></marker></defs><rect x="14" y="60" width="66" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="22" y="85" font-size="12">then 1</text><rect x="94" y="60" width="66" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="102" y="85" font-size="12">then 2</text><rect x="174" y="60" width="66" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="182" y="85" font-size="12">then 3</text><rect x="254" y="60" width="56" height="40" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="262" y="85" font-size="12">catch</text><line x1="80" y1="80" x2="90" y2="80" stroke="#6366f1" marker-end="url(#na3)"/><line x1="160" y1="80" x2="170" y2="80" stroke="#6366f1" marker-end="url(#na3)"/><line x1="240" y1="80" x2="250" y2="80" stroke="#6366f1" marker-end="url(#na3)"/><text x="86" y="140" font-size="12">任意一步失败都流向 catch</text></svg>
- title: async await
  desc: async 函数里用 await 把链条写成顺序语句，可读性回归同步
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="36" width="220" height="26" rx="6" fill="#f0fdf4" stroke="#4ade80"/><text x="30" y="55" font-size="12">const user = await getUser( )</text><rect x="20" y="76" width="220" height="26" rx="6" fill="#f0fdf4" stroke="#4ade80"/><text x="30" y="95" font-size="12">const orders = await getOrders(u)</text><rect x="20" y="116" width="220" height="26" rx="6" fill="#f0fdf4" stroke="#4ade80"/><text x="30" y="135" font-size="12">render(user, orders)</text><text x="248" y="90" font-size="12">顺序语句</text></svg>
- title: 错误走 try
  desc: await 的拒绝会被普通 try catch 捕获，与同步错误同一套处理
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="na5" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#dc2626"/></marker></defs><rect x="20" y="40" width="120" height="100" rx="8" fill="#eff6ff" stroke="#3b82f6"/><text x="32" y="66" font-size="12">try 代码块</text><rect x="180" y="40" width="120" height="100" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="192" y="66" font-size="12">catch 捕获拒绝</text><line x1="140" y1="90" x2="176" y2="90" stroke="#dc2626" marker-end="url(#na5)"/><text x="60" y="160" font-size="12">与同步代码同一套错误处理</text></svg>
```

## 正文讲解

接手老项目时你看到一段代码：获取用户后在其回调里获取订单，订单回调里再获取优惠券，三层嵌套，每层还要手写 if (err)。这就是回调地狱（callback hell）：异步的顺序逻辑被写得像爬楼梯，错误处理还必须在每一层重复。

Promise 把「等待」变成一张凭证。异步函数立刻返回一个 Promise 对象，它有 pending、fulfilled、rejected 三种状态，且状态一旦落定不可更改。后续逻辑通过 then 挂在凭证后面，任何一环出错都会沿链条流向统一的 catch——错误处理从每层手写变成一条链尾兜底。

async/await 则是 Promise 的语法糖：在 async 函数里，await 表达式会暂停本函数，直到凭证落定并取出结果，于是「先查用户、再查订单」可以写成两行顺序语句，错误用普通的 try/catch 捕获。注意语义：await 只是让出执行权，主线程并不阻塞，其他请求照常被事件循环处理。

两个工程要点。其一，串行与并行要分清：有依赖的调用必须 await 串联；互相独立的调用应该用 Promise.all 并发，把无依赖的请求写成串行是最常见的性能事故。其二，async 函数调用后若不用 await 接住，函数体仍会执行到第一个 await，但它的失败会变成未处理的 Promise 拒绝，可能静默吞错或触发进程级告警，评审时要专门盯这种「悬浮调用」。

```quiz
- type: single
  question: 在 async 函数中执行 const x = await 42，x 的值是什么？
  options:
    - 抛出 TypeError，await 只能接 Promise
    - x 是一个 Promise 对象
    - x 是 42，非 Promise 值会被包装成已完成的 Promise
    - x 是 undefined，必须写成 await Promise.resolve(42)
  answer: 2
  explain: |-
    A 错：await 对非 thenable 值是合法的，语言规范会自动包装。
    B 错：await 的语义是取出落定后的值，表达式结果不是 Promise 本身。
    C 对：await 会把普通值包装为立即完成的 Promise 再取值，得到 42，常用于统一代码路径。
    D 错：手写 Promise.resolve(42) 效果相同但并非必需。
- type: scenario
  scenario: |-
    页面初始化要拿三份数据：用户信息、该用户的订单列表、站点公告。订单接口必须拿到用户 id 后才能调用，公告接口与两者无关。初版代码把三个请求顺序 await，页面 900 毫秒才可交互。
  question: 怎样组织这些 await 最合理？
  options:
    - 三个请求保持顺序 await，稳定优先
    - 三个请求全部用 Promise.all 并发，无视依赖关系
    - 用户与订单保持串行，公告请求与它们并发执行
    - 把公告请求放进 setTimeout 里延迟执行以加速页面
  answer: 2
  explain: |-
    A 错：公告与用户无依赖，串行白等一个往返，是典型的性能浪费。
    B 错：订单依赖用户的 id，提前并发拿不到参数，会直接失败。
    C 对：有依赖的链条必须串行，独立请求与之并发，总耗时约为「用户加订单」与公告中的较长者而非三者之和。
    D 错：setTimeout 与并发无关，反而把公告推迟到定时器队列末尾，页面更慢。
- type: code
  question: 模拟 async 串行链的短路行为。steps 是步骤数组，每项有 name 与 fail。按顺序执行：遇到 fail 为 true 的步骤就记录它，并跳过其后所有步骤；否则记入已完成。返回一个对象，包含 done（已完成名称数组）、failed（失败的名称，无失败为 null）、skipped（被跳过的步骤数）。
  entry: runChain
  starter: |-
    function runChain(steps) {
      // steps 形如 [{ name: "a", fail: false }, { name: "b", fail: true }]
      // 返回 { done: [], failed: null, skipped: 0 }
    }
  tests:
    - input: [[{"name": "connect", "fail": false}, {"name": "query", "fail": false}, {"name": "close", "fail": false}]]
      expect: {"done": ["connect", "query", "close"], "failed": null, "skipped": 0}
      name: 全部成功无跳过
    - input: [[{"name": "a", "fail": false}, {"name": "b", "fail": true}, {"name": "c", "fail": false}]]
      expect: {"done": ["a"], "failed": "b", "skipped": 1}
      name: 中途失败短路
    - input: [[{"name": "x", "fail": true}, {"name": "y", "fail": false}]]
      expect: {"done": [], "failed": "x", "skipped": 1}
      name: 首步失败全部跳过
    - input: [[]]
      expect: {"done": [], "failed": null, "skipped": 0}
      name: 空链直接返回
  solution: |-
    function runChain(steps) {
      const done = [];
      let failed = null;
      let skipped = 0;
      for (let i = 0; i < steps.length; i++) {
        if (failed !== null) {
          skipped++;
          continue;
        }
        if (steps[i].fail) {
          failed = steps[i].name;
        } else {
          done.push(steps[i].name);
        }
      }
      return { done: done, failed: failed, skipped: skipped };
    }
  hint: 用一个变量记录是否已失败；已失败后只数 skipped 不再执行。
```
