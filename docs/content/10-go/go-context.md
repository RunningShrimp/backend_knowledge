---
id: go-context
title: Context 与取消传播
module: 10-Go
level: L2
hot2026: false
sources:
  - name: Golang 社招面经集合 - 牛客网
    url: https://www.nowcoder.com/discuss/842908696819593216
  - name: Golang面试题 - 小林coding
    url: https://www.xiaolincoding.com/interview/golang.html
oneLiner: 携带取消信号与请求元数据，沿调用链向下传播超时与退出
prerequisites: [go-goroutine, dist-retry]
links:
  - id: dist-retry
    reason: 超时与重试预算正是靠 context 在调用链上传递与扣减
  - id: go-channel
    reason: Done 方法返回的只读 channel 是取消广播的载体
interview:
  q: context 如何实现取消传播，使用时有哪些约定？
  points: WithCancel 与 WithTimeout 从父 context 派生子 context，父取消则所有子一起取消；Done 返回只读 channel，取消时关闭实现广播；ctx 惯例作为函数第一个参数显式传递；context 值不可变，只适合放请求级元数据
---

## 生活类比

跟团旅游时导游的集合哨：入口处导游定下"下午四点必须上车"（超时 deadline），到点或临时改行程时吹一声长哨（cancel），全团每个人（各级下游调用）听到哨声立即收拾东西返回，不必导游挨个通知。类比成立在"信号从根单向扩散、听到的节点自行停止"这一点上。失效之处在于哨声人人自动听得见，而 context 必须作为参数显式层层传递——哪一层函数忘了接收 ctx 参数，它就与哨声彻底绝缘，这也是 Go 社区把"ctx 永远写第一个参数"定为铁律的原因。

## 动画分镜

画面从 API 网关开始，一枚绿色徽章（ctx）随请求被逐层递给订单服务、库存服务、数据库驱动，徽章背面挂着倒计时；倒计时归零瞬间徽章变红，一条红色波纹沿来路反向扩散，每个持有徽章的 goroutine 立刻收手并把包裹放下；最后一格显示函数返回值里带回 ctx.Err()，屏幕打出"超时"两个字。

```steps
- title: 入口建 ctx
  desc: 请求入口用 WithTimeout 创建带期限的 context
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="60" width="140" height="52" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="82" font-size="13" text-anchor="middle">WithTimeout</text><text x="160" y="102" font-size="13" text-anchor="middle">期限 100ms</text><circle cx="52" cy="86" r="10" fill="#14b8a6"/><text x="30" y="66" font-size="13">入口</text></svg>
- title: 第一参数传递
  desc: ctx 作为函数第一个参数逐层显式下传
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="66" width="60" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="70" y="94" font-size="13" text-anchor="middle">A 层</text><rect x="140" y="66" width="60" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="170" y="94" font-size="13" text-anchor="middle">B 层</text><rect x="240" y="66" width="60" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="270" y="94" font-size="13" text-anchor="middle">C 层</text><polygon points="104,88 116,88 116,83 128,88 116,93 116,88" fill="#0d9488"/><line x1="104" y1="88" x2="136" y2="88" stroke="#0d9488"/><polygon points="204,88 216,88 216,83 228,88 216,93 216,88" fill="#0d9488"/><line x1="204" y1="88" x2="236" y2="88" stroke="#0d9488"/></svg>
- title: 父取消子失效
  desc: 取消父 context，所有派生子 context 同时收到信号
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="34" width="80" height="36" rx="6" fill="#fecaca" stroke="#dc2626"/><text x="160" y="57" font-size="13" text-anchor="middle">父取消</text><rect x="50" y="106" width="70" height="36" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="85" y="129" font-size="13" text-anchor="middle">子 1</text><rect x="200" y="106" width="70" height="36" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="235" y="129" font-size="13" text-anchor="middle">子 2</text><line x1="140" y1="70" x2="100" y2="104" stroke="#dc2626"/><line x1="180" y1="70" x2="220" y2="104" stroke="#dc2626"/></svg>
- title: Done 通道关闭
  desc: Done 返回的只读 channel 被关闭，广播给所有监听者
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="66" width="100" height="44" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="160" y="94" font-size="13" text-anchor="middle">Done 关闭</text><line x1="70" y1="130" x2="128" y2="112" stroke="#dc2626"/><line x1="250" y1="130" x2="192" y2="112" stroke="#dc2626"/><circle cx="60" cy="136" r="9" fill="#14b8a6"/><circle cx="260" cy="136" r="9" fill="#14b8a6"/><text x="38" y="164" font-size="13">G1</text><text x="252" y="164" font-size="13">G2</text></svg>
- title: 下游急停
  desc: select 监听 Done 的 goroutine 释放资源尽快返回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="60" width="140" height="56" rx="6" fill="#f1f5f9" stroke="#64748b"/><text x="160" y="84" font-size="13" text-anchor="middle">select</text><text x="160" y="104" font-size="13" text-anchor="middle">收到 Done 即返回</text><circle cx="272" cy="88" r="10" fill="#4ade80"/><text x="252" y="66" font-size="13">G 退出</text></svg>
- title: 错误回传
  desc: ctx.Err() 区分超时 DeadlineExceeded 与手动取消
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="62" width="180" height="52" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="160" y="84" font-size="13" text-anchor="middle">返回值携带原因</text><text x="160" y="104" font-size="13" text-anchor="middle">超时或取消</text></svg>
```

## 正文讲解

一次大促，商品详情页接口抖动，上游网关 100 毫秒就放弃等待返回兜底数据，但订单服务的机器 CPU 依旧飙升——因为网关放弃后，订单服务还在傻算：已经没人要的结果被完整算完，数据库连接被无意义的请求占满，最终雪崩。缺的就是取消传播：上游退出时必须通知所有下游"不用干了"。Go 把这件事标准化成 context（上下文）包。入口处用 `context.WithTimeout(ctx, 100*time.Millisecond)` 造出带期限的子 context，然后按惯例把它作为函数第一个参数一路下传。它是树状的：从父 ctx 派生出的所有子 ctx，只要父级取消（超时到期或手动 cancel），整棵子树的 Done channel 全部关闭。下游的标准姿势是 select 双路监听：一路等业务结果，一路等 `ctx.Done()`，谁先到走谁，退出时还能用 `ctx.Err()` 区分到底是超时还是被主动取消。这与超时、重试预算的配合（见分布式域超时重试知识点）构成调用链治理的底座。两个易错点要记牢：ctx 应作为参数传递而不是塞进结构体长期持有；往 ctx 里放值只适合请求级元数据如 trace id，它不可变，不要当配置存储用。

```quiz
- type: single
  question: 关于 context 的特性，下列说法正确的是？
  options:
    - context 是可变对象，下游可以随时修改其中的超时时间
    - context 不可变，取消信号只能从父 context 单向传向子 context
    - context 会自动传递给进程内所有 goroutine，无需显式传参
    - 子 context 取消会导致其父 context 一起取消
  answer: 1
  explain: |-
    选项 0 错误：context 的值与期限一经创建不可修改，要改只能派生新的子 context。
    选项 1 正确：context 的取消是单向树状传播，父取消所有子孙，子取消不影响父。
    选项 2 错误：context 必须作为函数参数显式传递，不会隐式扩散到新启动的 goroutine。
    选项 3 错误：方向反了，父取消会连带子取消，子取消无法影响父。
- type: scenario
  scenario: |-
    网关对详情页请求设置 100 毫秒总超时，链路为网关调用订单服务，订单服务串行调用库存服务与价格服务。
    第 80 毫秒时网关因超时取消了请求。
    团队争论下游各层应当如何反应。
  question: 此时订单服务与其下游的正确行为是？
  options:
    - 只有订单服务感知取消，库存与价格服务继续把请求算完
    - 订单服务与库存、价格服务共享同一取消链，全部尽快中止并释放连接
    - 各服务自行判断，网关超时不影响下游任何行为
    - 库存服务完成后，价格服务仍需继续执行以保证数据一致
  answer: 1
  explain: |-
    选项 0 错误：取消只传到直接持有 ctx 的第一层没有意义，下游不知情就会继续浪费资源，正是雪崩根源。
    选项 1 正确：ctx 沿调用链下传后，超时取消会让整条链上的 Done 同时关闭，各层立刻收手释放数据库与下游连接。
    选项 2 错误：不传递 ctx 就退回到无取消传播的老问题，正是场景中要避免的行为。
    选项 3 错误：数据一致性靠业务设计保证，与请求已被放弃无关，继续执行只会白白消耗资源。
- type: code
  question: 用 JS 模拟取消传播。tree 是对象，键为节点名，值为子节点数组。调用 propagateCancel(tree, target) 返回被取消的节点数组，顺序为从 target 开始逐层扩散（广度优先，子节点按声明顺序）。
  entry: propagateCancel
  starter: |-
    function propagateCancel(tree, target) {
      // 请实现
    }
  tests:
    - input: [{"api":["order","pay"],"order":["db","cache"],"pay":["bank"],"db":[],"cache":[],"bank":[]}, "api"]
      expect: ["api","order","pay","db","cache","bank"]
      name: 从根取消波及整棵树
    - input: [{"api":["order","pay"],"order":["db","cache"],"pay":["bank"],"db":[],"cache":[],"bank":[]}, "pay"]
      expect: ["pay","bank"]
      name: 从中间节点取消只波及子树
    - input: [{}, "x"]
      expect: ["x"]
      name: 叶子节点取消只有自身
  solution: |-
    function propagateCancel(tree, target) {
      const out = [];
      const queue = [target];
      while (queue.length > 0) {
        const node = queue.shift();
        out.push(node);
        const children = tree[node] || [];
        for (const child of children) {
          queue.push(child);
        }
      }
      return out;
    }
  hint: 用一个队列做广度优先遍历，弹出一个节点就把它的子节点入队
```
