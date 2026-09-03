---
id: net-overview
title: 从输入 URL 到页面显示
module: 01-计算机网络
level: L1
hot2026: false
oneLiner: 沿一次网页访问的完整旅程，串起 DNS、TCP 与 HTTP 三大主角
prerequisites: []
links:
  - id: net-dns
    reason: 旅程第一站，域名解析的完整机制
  - id: net-tcp-handshake
    reason: 旅程中建立可靠通道的三次握手
  - id: net-http-basics
    reason: 旅程中真正承载页面数据的协议
interview:
  q: 浏览器输入 URL 之后发生了什么？
  points: URL 解析与缓存检查；DNS 解析得到 IP；TCP 三次握手建立连接；发送 HTTP 请求；服务器处理并返回响应；浏览器解析渲染页面
sources:
  - name: 稀土掘金·计算机网络精选50道面试题
    url: https://juejin.cn/post/7005108837489311758
  - name: JavaGuide·计算机网络常见面试题总结
    url: https://javaguide.cn/cs-basics/network/other-network-questions.html
  - name: 牛客网·计算机网络真实面试题八股速成
    url: https://www.nowcoder.com/discuss/738503619544170496
---

## 生活类比

把访问网页想象成**去陌生城市找朋友取一份文件**。URL 是朋友的名字与所在城市；DNS 是查号台，负责把名字翻译成详细地址（IP）；先打电话确认对方在家、双方听得清（TCP 三次握手），才能说「请把文件给我」（HTTP 请求），对方递来文件（响应），你回家把内容整理成自己的笔记（浏览器渲染）。

类比成立之处：整个流程**顺序严格**——没地址打不了电话，没打通说不上话，没拿到文件整理不了笔记，这正对应各环节的依赖关系。类比失效之处：现实中你可以「人到了再问路」，面对面一次能办多件事；而网络里每个环节都是独立的报文往返，且真实网络还有分层封装、丢包重传等快递类比完全体现不出的细节。

## 动画分镜

画面左侧是浏览器小人，右侧是服务器小屋，中间依次点亮三块路牌：查号台（DNS）、对讲机（TCP）、信使（HTTP）。每个分步高亮当前环节、其余元素变暗；最后浏览器小人接过文件，白色画布上逐块填出色块，对应「渲染」。

```steps
- title: 解析 URL
  desc: 浏览器拆出协议、域名与路径，并检查本地是否有可用缓存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="30" font-size="12">地址栏输入的完整 URL</text><rect x="20" y="45" width="280" height="34" rx="6" fill="#eef2ff" stroke="#3b82f6"/><text x="32" y="67" font-size="12">https://example.com/index.html</text><rect x="20" y="105" width="85" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="38" y="127" font-size="12">协议 https</text><rect x="117" y="105" width="105" height="34" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="127" y="127" font-size="12">域名 example.com</text><rect x="234" y="105" width="66" height="34" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="242" y="127" font-size="12">路径</text></svg>
- title: DNS 查询
  desc: 把域名交给查号台逐级询问，换回服务器的 IP 地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#f59e0b"/></marker></defs><rect x="10" y="60" width="84" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="24" y="85" font-size="12">浏览器</text><ellipse cx="255" cy="80" rx="55" ry="26" fill="#fef3c7" stroke="#f59e0b"/><text x="220" y="85" font-size="12">DNS 服务器</text><line x1="94" y1="72" x2="194" y2="72" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="100" y="64" font-size="12">example.com 是谁</text><line x1="198" y1="92" x2="96" y2="92" stroke="#f59e0b" stroke-width="2" marker-end="url(#b)"/><text x="106" y="114" font-size="12">IP 是 93.184.216.34</text></svg>
- title: TCP 握手
  desc: 与服务器三次报文往来，确认彼此收发能力后通道就绪
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="255" y="25" font-size="12">服务器</text><line x1="60" y1="35" x2="60" y2="170" stroke="#888"/><line x1="270" y1="35" x2="270" y2="170" stroke="#888"/><line x1="60" y1="55" x2="270" y2="55" stroke="#3b82f6" stroke-width="2"/><text x="140" y="48" font-size="12">SYN</text><line x1="270" y1="95" x2="60" y2="95" stroke="#10b981" stroke-width="2"/><text x="115" y="88" font-size="12">SYN+ACK</text><line x1="60" y1="135" x2="270" y2="135" stroke="#3b82f6" stroke-width="2"/><text x="150" y="128" font-size="12">ACK</text></svg>
- title: 发送请求
  desc: 浏览器把 HTTP 请求报文交给 TCP 通道发往服务器
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="10" y="70" width="76" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="24" y="95" font-size="12">浏览器</text><rect x="240" y="70" width="70" height="40" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="254" y="95" font-size="12">服务器</text><rect x="112" y="74" width="102" height="32" rx="4" fill="#fff" stroke="#3b82f6"/><text x="120" y="95" font-size="12">GET /index.html</text><line x1="86" y1="90" x2="112" y2="90" stroke="#3b82f6" stroke-width="2"/><line x1="214" y1="90" x2="236" y2="90" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="20" y="40" font-size="12">HTTP 请求报文出发</text></svg>
- title: 服务器响应
  desc: 服务器处理请求，组装状态码与页面数据返回给浏览器
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><rect x="10" y="70" width="76" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="24" y="95" font-size="12">浏览器</text><rect x="240" y="70" width="70" height="40" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="254" y="95" font-size="12">服务器</text><circle cx="275" cy="55" r="9" fill="none" stroke="#6b7280"/><circle cx="275" cy="125" r="9" fill="none" stroke="#6b7280"/><text x="228" y="42" font-size="12">处理请求</text><rect x="106" y="74" width="110" height="32" rx="4" fill="#fff" stroke="#10b981"/><text x="126" y="95" font-size="12">200 OK + HTML</text><line x1="240" y1="90" x2="216" y2="90" stroke="#10b981" stroke-width="2"/><line x1="106" y1="90" x2="88" y2="90" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="20" y="40" font-size="12">响应报文返回</text></svg>
- title: 渲染页面
  desc: 解析 HTML 与 CSS，构建页面结构并逐块绘制到屏幕
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="26" width="200" height="118" rx="8" fill="#fff" stroke="#3b82f6" stroke-width="2"/><rect x="60" y="26" width="200" height="24" rx="8" fill="#dbeafe"/><circle cx="76" cy="38" r="5" fill="#ef4444"/><circle cx="92" cy="38" r="5" fill="#f59e0b"/><circle cx="108" cy="38" r="5" fill="#10b981"/><rect x="76" y="66" width="120" height="14" fill="#3b82f6" opacity="0.7"/><rect x="76" y="90" width="168" height="8" fill="#cbd5e1"/><rect x="76" y="106" width="168" height="8" fill="#cbd5e1"/><rect x="76" y="122" width="110" height="8" fill="#cbd5e1"/><text x="110" y="166" font-size="12">逐块绘制，页面出现</text></svg>
```

## 正文讲解

「输入网址到页面出现」是网络世界的第一课，因为它把本域几乎所有主角都串在了一条线上。整个过程可以拆成六步。

第一步，浏览器**解析 URL**，拆出协议、域名和路径，并先检查缓存里有没有现成结果。第二步，**DNS 解析**：机器之间认 IP 不认名字，所以要像查号台一样把域名翻译成 IP 地址，期间有浏览器缓存、系统缓存、运营商缓存等多级加速。第三步，**建立 TCP 连接**：HTTP 报文需要可靠通道承载，双方用三次握手确认「我能发你能收、你能发我能收」。若是 HTTPS 网站，这里还要再做一次 TLS 握手协商加密密钥。第四步，浏览器把请求封装成 **HTTP 请求报文**发出去，报文里有方法（如 GET）、路径和首部信息。第五步，服务器处理请求，返回带**状态码**的响应报文：200 表示成功，404 表示找不到资源，500 一族表示服务器出错。第六步，浏览器拿到 HTML 后**解析渲染**：解析出页面结构，再加载其中引用的 CSS、JS 和图片——这些子资源又会各自触发一次「请求旅程」，只是通常复用已建立的连接。

背下这条主线还不够，更要体会**分层协作**的思想：DNS 只管名字到地址，TCP 只管可靠传输，HTTP 只管内容语义。每层只做好一件事，再通过明确的接口叠加起来。后面每一课，都是在把这条旅程中的某一站放大细看。

截至 2026-09，这条旅程的地基也在换代：IPv6 流量占比已于 2026 年 3 月首次越过 50%，协议栈与部署形态随之演进，详见「IPv6 过半时代与双栈改造」一课。

```quiz
- type: sort
  question: 浏览器输入网址后，下列步骤按实际发生顺序排列应为哪一种？
  options:
    - 浏览器解析 HTML 并渲染页面
    - DNS 把域名解析为 IP 地址
    - 建立 TCP 连接
    - 发送 HTTP 请求
    - 服务器处理请求并返回响应
  answer: [1, 2, 3, 4, 0]
  explain: |-
    正确顺序是 DNS 解析、TCP 建连、发送请求、服务器响应、渲染页面，即 1→2→3→4→0。
    选项 1（DNS 解析）排第一，因为 TCP 连接需要目标 IP，没有 IP 就不知道把连接请求发给谁。
    选项 2（TCP 建连）必须在拿到 IP 之后、发送 HTTP 之前，因为 HTTP 报文需要可靠通道承载。
    选项 3（发送请求）依赖已建立的 TCP 连接。
    选项 4（服务器响应）要等请求到达后才会发生。
    选项 0（渲染）必须等响应数据到达后才可能进行，所以排最后。
- type: single
  question: 在「输入 URL 到页面显示」的流程中，TCP 连接建立完成后的下一步通常是什么？
  options:
    - 浏览器立即开始渲染页面
    - 发送 HTTP 请求报文
    - 重新执行完整的 DNS 解析
    - 服务器主动把页面数据推给浏览器
  answer: 1
  explain: |-
    选项 1 正确：TCP 通道就绪后，浏览器随即把 HTTP 请求报文发送出去。
    选项 0 错误：渲染需要先拿到服务器返回的 HTML 等数据，此时数据还没请求到。
    选项 2 错误：DNS 解析在握手之前已完成且结果可缓存，连接建立后一般无需重复解析。
    选项 3 错误：传统 HTTP 是请求响应模型，浏览器先发请求、服务器才回应；服务器主动推送是 WebSocket 等机制的能力。
- type: judge
  question: 对于普通 HTTPS 网页访问，浏览器必须先拿到域名对应的 IP，才能发起 TCP 三次握手。
  answer: true
  explain: |-
    正确。TCP 连接建立在「IP 地址加端口」之间，浏览器必须先通过 DNS 得到 IP，才知道握手报文该发给谁。
    补充：若浏览器缓存中已有该域名的有效 IP，DNS 环节可以瞬间完成，但「先有 IP 再握手」的先后顺序不会变。
```
