---
id: net-http-versions
title: HTTP/1.1、HTTP/2 与 HTTP/3 演进
module: 01-计算机网络
level: L2
hot2026: false
oneLiner: 从串行短连接到多路复用与 QUIC，每次演进都在消灭等待
prerequisites: [net-http-basics]
links:
  - id: net-http-basics
    reason: 版本演进建立在与报文与方法的基础上
  - id: net-udp-quic
    reason: HTTP/3 依赖的 QUIC 协议深入讲解
interview:
  q: HTTP/1.1、HTTP/2、HTTP/3 各自解决了什么问题？
  points: 1.1 长连接复用通道但应用层队头阻塞仍在；2 用二进制分帧与多路复用并行传输并压缩头部，TCP 层队头阻塞仍在；3 基于 QUIC 与 UDP，流间独立并支持 0-RTT 与连接迁移
sources:
  - name: RFC 9113：HTTP/2
    url: https://www.rfc-editor.org/rfc/rfc9113.html
  - name: Cloudflare Blog·HTTP/3 使用统计
    url: https://blog.cloudflare.com/http3-usage-one-year-on/
  - name: 稀土掘金·2026 年最新计算机面试题八股清单
    url: https://juejin.cn/post/7613420190982914100
---

## 生活类比

把网页加载想象成**食堂窗口打饭**的三个时代。HTTP/1.0：打一份饭要重新排队、重新登记（每次请求都重建连接）。HTTP/1.1：登记一次可以连打多份（长连接），但窗口一次只能伺候你一个人，前面的菜没打好，后面的菜和你后面的人都得干等（队头阻塞）。HTTP/2：多个菜可以在同一条传送带上交错打包（多路复用），可传送带本身是共享的——一格卡住全卡（TCP 层队头阻塞）。HTTP/3：每人一条独立小传送带（QUIC 流），互不影响。

类比成立之处：三代改进的目标都是「减少排队与重复开销」。失效之处：食堂不会把传送带建在别人的地基（TCP）上，而 HTTP/2 正是受制于底层 TCP，才催生了 HTTP/3 换地基的思路。

## 动画分镜

画面用一条时间轴贯穿：左侧两个小人（客户端与服务器）之间先出现反复断开又握手的虚线，再变为一条长通道上排队的小包裹，然后包裹变成蓝绿交错的小方块在一条通道上穿插飞行，最后通道整体换成一条 UDP 波浪底座，多个彩色小流并列滑过。

```steps
- title: 1.0 短连接
  desc: 每个请求都要重新握手建连，开销随请求数线性增长
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="255" y="25" font-size="12">服务器</text><line x1="60" y1="35" x2="60" y2="170" stroke="#888"/><line x1="270" y1="35" x2="270" y2="170" stroke="#888"/><line x1="60" y1="55" x2="270" y2="55" stroke="#9ca3af" stroke-width="2"/><text x="100" y="50" font-size="12">握手+请求+响应，断开</text><line x1="60" y1="100" x2="270" y2="100" stroke="#9ca3af" stroke-width="2"/><text x="100" y="95" font-size="12">又要握手+请求+响应</text><text x="70" y="145" font-size="12">每次连接都要付一次握手成本</text></svg>
- title: 1.1 长连接
  desc: keep-alive 复用一条 TCP 连接连续发送多个请求
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="255" y="25" font-size="12">服务器</text><line x1="60" y1="35" x2="60" y2="170" stroke="#888"/><line x1="270" y1="35" x2="270" y2="170" stroke="#888"/><line x1="60" y1="52" x2="270" y2="52" stroke="#3b82f6" stroke-width="2"/><text x="140" y="45" font-size="12">握手一次</text><line x1="60" y1="85" x2="270" y2="85" stroke="#3b82f6" stroke-width="2"/><text x="126" y="78" font-size="12">请求1</text><line x1="270" y1="112" x2="60" y2="112" stroke="#10b981" stroke-width="2"/><text x="126" y="105" font-size="12">响应1</text><line x1="60" y1="145" x2="270" y2="145" stroke="#3b82f6" stroke-width="2"/><text x="126" y="138" font-size="12">请求2</text></svg>
- title: 队头阻塞
  desc: 同一连接上前一响应未完成，后一请求只能排队等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="30" font-size="12">一条连接上的等待队列</text><rect x="40" y="60" width="70" height="34" rx="4" fill="#fecaca" stroke="#ef4444"/><text x="50" y="82" font-size="12">响应1 很慢</text><rect x="120" y="60" width="70" height="34" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="130" y="82" font-size="12">请求2 等</text><rect x="200" y="60" width="70" height="34" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="210" y="82" font-size="12">请求3 等</text><text x="40" y="130" font-size="12">前面堵住，后面再小也要排队</text></svg>
- title: 2 多路复用
  desc: 二进制帧交错传输，一条连接并行跑多个流互不等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="255" y="25" font-size="12">服务器</text><line x1="60" y1="35" x2="60" y2="150" stroke="#888"/><line x1="270" y1="35" x2="270" y2="150" stroke="#888"/><rect x="70" y="55" width="26" height="14" fill="#3b82f6"/><rect x="100" y="55" width="26" height="14" fill="#10b981"/><rect x="130" y="55" width="26" height="14" fill="#3b82f6"/><rect x="160" y="55" width="26" height="14" fill="#f59e0b"/><rect x="190" y="55" width="26" height="14" fill="#10b981"/><rect x="220" y="55" width="26" height="14" fill="#3b82f6"/><text x="70" y="95" font-size="12">流A 蓝，流B 绿，流C 黄</text><text x="70" y="120" font-size="12">帧交错传输，谁先到谁先走</text></svg>
- title: 2 头部压缩
  desc: HPACK 建索引表，重复的首部字段只传编号
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="30" font-size="12">HTTP/1.1 每次都发完整首部</text><rect x="20" y="42" width="280" height="26" rx="4" fill="#fee2e2" stroke="#ef4444"/><text x="32" y="60" font-size="12">Host、UA、Cookie、Accept 长长一串</text><text x="20" y="98" font-size="12">HTTP/2 传索引号</text><rect x="20" y="110" width="90" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="34" y="128" font-size="12">只传 62 号</text><text x="124" y="128" font-size="12">两端查同一张表还原</text></svg>
- title: 3 换 QUIC
  desc: 跑在 UDP 上，流独立免队头阻塞，握手更快可迁移
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><path d="M10,140 Q40,120 70,140 T130,140 T190,140 T250,140 T310,140" fill="none" stroke="#3b82f6" stroke-width="2"/><text x="120" y="166" font-size="12">UDP 地基</text><rect x="40" y="90" width="60" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="50" y="108" font-size="12">流A 正常</text><rect x="130" y="90" width="60" height="26" rx="4" fill="#fecaca" stroke="#ef4444"/><text x="140" y="108" font-size="12">流B 丢包</text><rect x="220" y="90" width="60" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="230" y="108" font-size="12">流C 正常</text><text x="80" y="50" font-size="12">HTTP/3，流之间互不拖累</text></svg>
```

## 正文讲解

HTTP 的三次大版本演进，本质上是在回答同一个问题：**怎么让页面更快**。

**HTTP/1.0** 每个请求都要走一遍「DNS、握手、请求、响应、断开」，页面引用几十个资源就要付几十次握手成本。**HTTP/1.1** 用 keep-alive 长连接解决重复握手：一条 TCP 连接建一次，可以连续发多个请求。但它有个硬伤——同一连接上请求必须排队，前一个响应没回来，后一个只能等，这叫**队头阻塞**（Head-of-Line Blocking）。浏览器只能靠同时开 6 到 8 条连接绕行，甚至催生了「域名分片」这类把资源拆到多个域名强行并行的偏方。HTTP/1.1 时代尝试过管线化（Pipeline），但要求响应严格按序返回，反而加重阻塞，主流浏览器默认禁用。

**HTTP/2** 用**二进制分帧**改了玩法：报文切成小帧，多个流（Stream）的帧在同一条连接上交错传输，接收端按流号重组，于是「排队」变成了「并行」，这就是**多路复用**；配合 HPACK **头部压缩**（重复首部只传索引）与服务器推送，效率大幅提升。但 HTTP/2 仍跑在 TCP 上，只要底层丢了一个包，TCP 要保证字节流有序，所有流都得等重传——**TCP 层队头阻塞**依然存在。

**HTTP/3** 干脆换地基：基于 QUIC 协议（跑在 UDP 上）实现流间独立、内置加密、0-RTT 快速建连与连接迁移。演进链条可以一句话记住：**1.1 解决重复握手，2 解决应用层排队，3 连 TCP 的账一起算**。

```quiz
- type: single
  question: HTTP/2 多路复用主要解决了哪个问题？
  options:
    - 同一条连接上多个请求交错传输，消除应用层队头阻塞
    - 彻底解决了 TCP 丢包导致的阻塞
    - 让页面不再需要任何缓存
    - 自动加密了所有传输内容
  answer: 0
  explain: |-
    选项 0 正确：HTTP/2 把报文切帧、按流交错传输，一条连接可并行多个请求，应用层不再排队。
    选项 1 错误：HTTP/2 仍跑在 TCP 上，TCP 为保证字节流有序，丢一个包所有流都要等重传，TCP 层队头阻塞依旧存在，这正是 HTTP/3 出现的原因。
    选项 2 错误：缓存与传输协议版本无关，HTTP/2 并没有取消或取代缓存机制。
    选项 3 错误：加密是 TLS 的职责，HTTP/2 规范本身不等于加密，浏览器普遍要求配 TLS 但那是另一层协议的功劳。
- type: scenario
  scenario: |-
    某活动页面引用了 60 张小图片，全部来自同一个域名。
    使用 HTTP/1.1 时，即便服务器性能充足，加载也要数秒；运营以为是服务器太慢，要求扩容，但扩容后几乎无改善。
  question: 从协议原理看，下列分析与方案最合理的是哪一个？
  options:
    - 瓶颈是 1.1 的连接数上限与队头阻塞，应合并小图（雪碧图）或升级 HTTP/2 复用连接
    - 应把每张图片的请求都改成 POST 方法重发一遍
    - 应给图片响应加大 Cache-Control 后让用户重新加载一次
    - 应把 60 张图压缩成一个更大的整图以减少总字节数
  answer: 0
  explain: |-
    选项 0 正确：浏览器对同一域名只开约 6 条并行连接，60 张图必然大量排队，且慢响应会队头阻塞；合并请求数或升级 HTTP/2 多路复用都直击该瓶颈，扩容服务器自然无效。
    选项 1 错误：改 POST 不改变连接数与排队机制，反而语义错误（POST 用于提交数据），不能解决阻塞。
    选项 2 错误：Cache-Control 只影响第二次访问的缓存命中，用户首次加载依然要全部请求，救不了本次的场景。
    选项 3 错误：合成一张大图确实能减少请求数，但「更大的整图」会失去按需加载与并行加载能力，正确做法是雪碧图配合 CSS 定位或升级 HTTP/2，而不是简单把文件变大。
- type: code
  question: 请实现一个估算函数，比较 HTTP/1.1 串行加载与 HTTP/2 并行加载的总耗时。规则见注释。
  entry: totalTime
  starter: |-
    // durations 是每个请求的耗时数组（毫秒），parallel 表示是否可并行
    // 串行（parallel 为 false）：请求排队依次执行，总耗时 = 所有耗时之和
    // 并行（parallel 为 true）：请求同时发出，总耗时 = 最长的那个请求耗时
    // 空数组时返回 0
    function totalTime(durations, parallel) {
      // 在这里实现
    }
  tests:
    - input:
        - [100, 200, 300]
        - false
      expect: 600
      name: 串行求和
    - input:
        - [100, 200, 300]
        - true
      expect: 300
      name: 并行取最长
    - input:
        - []
        - true
      expect: 0
      name: 空数组
    - input:
        - [50]
        - false
      expect: 50
      name: 单请求
  solution: |-
    function totalTime(durations, parallel) {
      if (durations.length === 0) return 0;
      if (parallel) {
        return Math.max.apply(null, durations);
      }
      let sum = 0;
      for (let i = 0; i < durations.length; i++) {
        sum = sum + durations[i];
      }
      return sum;
    }
  hint: 并行时想想多路复用下大家同时出发，总时间由最慢的一个决定
```
