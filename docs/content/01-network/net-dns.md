---
id: net-dns
title: DNS：域名如何变成 IP
module: 01-计算机网络
level: L1
hot2026: false
oneLiner: 通过多级缓存与逐级查询，把域名翻译成机器通信所需的 IP 地址
prerequisites: [net-overview]
links:
  - id: net-overview
    reason: DNS 是输入 URL 旅程的第一站
  - id: net-cdn
    reason: CDN 依赖 DNS 智能解析实现就近调度
interview:
  q: 一次完整的 DNS 解析会经历哪些环节？
  points: 浏览器与操作系统缓存；hosts 文件静态解析；本地 DNS 服务器递归查询；根、顶级域、权威服务器逐级应答；结果按 TTL 缓存
sources:
  - name: 稀土掘金·一文带你掌握计算机网络常见面试题
    url: https://juejin.cn/post/7644781814766927923
  - name: JavaGuide·计算机网络常见面试题总结
    url: https://javaguide.cn/cs-basics/network/other-network-questions.html
  - name: 牛客网·计算机网络基础常考面试题题库
    url: https://www.nowcoder.com/ta/review-network
---

## 生活类比

DNS 就像**查号台逐级转接**。你只知道公司名（域名），不知道电话（IP）。先问片区的查号热线（本地 DNS 服务器，运营商或 114.114.114.114、8.8.8.8 这类公共 DNS），它若没登记过，就去问市总机（根域名服务器），市总机说「这是 .com 的业务，去区号台」（顶级域服务器），区号台再指到该公司自己的前台（权威域名服务器），前台报出最终号码。

类比成立之处：逐级询问、每级只知道自己辖区该往哪转，对应 DNS 层级委派的结构。类比失效之处：查号台每次都要重新问；而 DNS 沿途每一级都**有缓存**，且缓存答案带保质期（TTL），第二次查询往往一步就出结果。另外查号台不核实号码真伪，而 DNS 的记录由权威服务器统一维护，来源可控。

## 动画分镜

画面从左到右固定三个角色：浏览器、本地 DNS 服务器（椭圆）、右侧竖排三个小盒子（根、.com 顶级域、权威服务器）。每个分步只点亮当前正在发生的一跳箭头，其余元素保持灰色；最后一步绿色箭头从本地 DNS 折返浏览器，标签是带 TTL 的 IP 结果。

```steps
- title: 查本机缓存
  desc: 先看浏览器缓存、系统缓存与 hosts 文件，命中就直接用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="120" height="36" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="36" y="63" font-size="12">浏览器缓存</text><rect x="20" y="90" width="120" height="36" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="36" y="113" font-size="12">操作系统缓存</text><rect x="170" y="65" width="130" height="36" rx="8" fill="#dcfce7" stroke="#10b981"/><text x="180" y="88" font-size="12">hosts 静态映射</text><text x="60" y="150" font-size="12">命中则一步结束，未命中进入下一站</text></svg>
- title: 询问本地 DNS
  desc: 主机把域名交给运营商或公共 DNS，由它代为完成后续查询
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="10" y="70" width="80" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="95" font-size="12">你的电脑</text><ellipse cx="200" cy="90" rx="62" ry="28" fill="#fef3c7" stroke="#f59e0b"/><text x="162" y="95" font-size="12">本地 DNS 服务器</text><line x1="90" y1="90" x2="132" y2="90" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="70" y="60" font-size="12">递归查询，请你帮我问到底</text></svg>
- title: 问根服务器
  desc: 本地 DNS 问根，根回复负责 .com 的顶级域服务器地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><ellipse cx="60" cy="95" rx="46" ry="24" fill="#fef3c7" stroke="#f59e0b"/><text x="36" y="100" font-size="12">本地 DNS</text><rect x="210" y="45" width="90" height="30" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="236" y="65" font-size="12">根服务器</text><rect x="210" y="85" width="90" height="26" rx="6" fill="#f3f4f6" stroke="#9ca3af"/><text x="222" y="103" font-size="12">.com 顶级域</text><rect x="210" y="121" width="90" height="26" rx="6" fill="#f3f4f6" stroke="#9ca3af"/><text x="228" y="139" font-size="12">权威服务器</text><line x1="106" y1="70" x2="208" y2="55" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="110" y="42" font-size="12">example.com 谁管</text></svg>
- title: 问顶级域
  desc: 本地 DNS 再问 .com 顶级域，拿到权威服务器地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><ellipse cx="60" cy="95" rx="46" ry="24" fill="#fef3c7" stroke="#f59e0b"/><text x="36" y="100" font-size="12">本地 DNS</text><rect x="210" y="45" width="90" height="26" rx="6" fill="#f3f4f6" stroke="#9ca3af"/><text x="236" y="63" font-size="12">根服务器</text><rect x="210" y="85" width="90" height="30" rx="6" fill="#fde68a" stroke="#f59e0b"/><text x="222" y="105" font-size="12">.com 顶级域</text><rect x="210" y="125" width="90" height="26" rx="6" fill="#f3f4f6" stroke="#9ca3af"/><text x="228" y="143" font-size="12">权威服务器</text><line x1="106" y1="95" x2="208" y2="98" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="104" y="80" font-size="12">example.com 的权威在哪</text></svg>
- title: 问权威服务器
  desc: 权威服务器保存最终记录，给出 example.com 的 IP
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><ellipse cx="60" cy="95" rx="46" ry="24" fill="#fef3c7" stroke="#f59e0b"/><text x="36" y="100" font-size="12">本地 DNS</text><rect x="210" y="45" width="90" height="26" rx="6" fill="#f3f4f6" stroke="#9ca3af"/><text x="236" y="63" font-size="12">根服务器</text><rect x="210" y="81" width="90" height="26" rx="6" fill="#f3f4f6" stroke="#9ca3af"/><text x="222" y="99" font-size="12">.com 顶级域</text><rect x="210" y="117" width="90" height="30" rx="6" fill="#bbf7d0" stroke="#10b981"/><text x="228" y="137" font-size="12">权威服务器</text><line x1="106" y1="115" x2="208" y2="132" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="92" y="152" font-size="12">回答，IP 是 93.184.216.34</text></svg>
- title: 返回并缓存
  desc: 结果沿原路返回，沿途各级按 TTL 缓存，下次查询更快
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><rect x="10" y="70" width="80" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="95" font-size="12">你的电脑</text><ellipse cx="200" cy="90" rx="62" ry="28" fill="#fef3c7" stroke="#f59e0b"/><text x="162" y="95" font-size="12">本地 DNS 服务器</text><line x1="140" y1="90" x2="92" y2="90" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="96" y="70" font-size="12">93.184.216.34（缓存 300 秒）</text><text x="60" y="150" font-size="12">TTL 到期后缓存失效，需重新查询</text></svg>
```

## 正文讲解

人记得住名字，机器只认地址。DNS（Domain Name System，域名系统）的任务就是把域名翻译成 IP 地址，它是整个互联网的「电话簿」。

一次解析的完整路径是这样的：浏览器先查**自己的缓存**，再查**操作系统缓存**和 **hosts 文件**（一张手工维护的本地对照表），任何一级命中就直接使用。都没命中，主机把域名交给**本地 DNS 服务器**——通常是运营商自动分配的，或者是 8.8.8.8 这类公共 DNS。注意主机到本地 DNS 之间是**递归查询**：你只管提要求、等最终答案。接下来本地 DNS 代表你去问，采用**迭代查询**：先问根域名服务器「.com 由谁管」，得到顶级域服务器地址；再问 .com 顶级域「example.com 的权威服务器在哪」；最后问**权威域名服务器**，拿到真正记录的 IP。结果按 TTL（Time To Live，存活时间）沿途缓存——TTL 越短，变更生效越快，但查询压力越大；TTL 越长越省请求，可故障切换就慢。

理解 DNS 不止为了背流程。它是天然的**调度器**：同一个域名可以按用户位置返回不同 IP（CDN 就靠这个就近分发），也可以轮换返回多台服务器做流量分担。所以后文讲 CDN 和多机房接入时，DNS 还会反复登场。

```quiz
- type: single
  question: 用户主机把域名发给本地 DNS 服务器后只等待最终结果，这种查询模式叫什么？
  options:
    - 递归查询
    - 迭代查询
    - 广播查询
    - 组播查询
  answer: 0
  explain: |-
    选项 0 正确：主机到本地 DNS 之间是递归查询，主机只发一次请求，剩下的逐级询问由本地 DNS 代劳并返回最终答案。
    选项 1 错误：迭代查询是本地 DNS 向根、顶级域、权威服务器逐级发问的方式，每一级只回复「下一步去问谁」，主机并不参与这些往返。
    选项 2 错误：DNS 是定向的单播查询，不会向全网喊话。
    选项 3 错误：主机只与配置好的本地 DNS 通信，不会逐跳亲自发问。
- type: multi
  question: 关于 DNS 缓存与 TTL，下列说法正确的有哪些？
  options:
    - 浏览器、操作系统、本地 DNS 服务器都可能保存解析缓存
    - TTL 越短，域名记录变更后的生效时间越快
    - TTL 越长，命中缓存的比例越高，查询压力越小
    - 只要查询过一次，缓存就会永久保留不再失效
  answer: [0, 1, 2]
  explain: |-
    选项 0 正确：DNS 缓存存在于多级，浏览器、操作系统、本地 DNS 都可能持有副本，命中任何一级都能加速。
    选项 1 正确：TTL 决定缓存有效期，设得越短，改完记录后全网更新越快。
    选项 2 正确：TTL 长意味着更多请求直接命中缓存，权威服务器压力更小。
    选项 3 错误：缓存到期（超过 TTL）即失效，必须重新查询，否则域名换了 IP 也无法感知。
- type: judge
  question: DNS 的唯一用途是把域名翻译成 IP 地址，没有其他作用。
  answer: false
  explain: |-
    错误。域名解析只是 DNS 最基础的能力，它还是重要的调度工具。
    例如轮询返回多个 IP 实现简单负载分担；按用户来源返回就近节点 IP，这是 CDN 调度的基础；记录类型还包括 MX（邮件路由）、CNAME（别名跳转）等；反向解析还能从 IP 查域名。后文的 CDN 与多机房接入都建立在这些能力之上。
```
