---
id: net-tcp-handshake
title: TCP 三次握手
module: 01-计算机网络
level: L1
hot2026: false
oneLiner: 三次报文往来让双方确认彼此收发能力并同步初始序列号
prerequisites: [net-overview]
links:
  - id: net-overview
    reason: 握手是输入 URL 旅程中建立通道的一步
  - id: net-tcp-wave
    reason: 握手的镜像流程，断开连接时的四次挥手
  - id: net-tcp-reliable
    reason: 握手同步的序列号是可靠传输的地基
interview:
  q: 为什么握手是三次而不是两次？
  points: 避免历史连接误建；确认双方收发能力；同步初始序列号
sources:
  - name: 牛客网·计算机网络面经话题专区
    url: https://www.nowcoder.com/creation/subject/c14c7c0c5e1d447a97dca1c9469cec2c
  - name: 稀土掘金·一文带你掌握计算机网络常见面试题
    url: https://juejin.cn/post/7644781814766927923
  - name: GitHub·CyC2018/CS-Notes
    url: https://github.com/CyC2018/CS-Notes
---

## 生活类比

三次握手像**对讲机试音**。你按下通话键：「喂，听得到吗？」（SYN）。对方回：「听得到，那你听得到我吗？」（SYN+ACK）。你再说：「听得到！」（ACK）。到这里，双方都确认了两件事：我说的话你能收到，你说的话我也能收到。

类比成立之处：三次恰好是「验证双向通路」的最少次数——只有两次时，对方无法确认「他说的话我能收到」。类比失效之处：对讲机里不会冒出「三天前的旧声音」，而网络中存在**迟到的历史连接请求**，服务端必须靠第三次报文与序列号甄别这是新请求还是旧请求的回声；握手还顺便同步了初始序列号，这是对讲机没有的概念。

## 动画分镜

标准时序图：左右两条生命线代表客户端与服务器，四步依次点亮三条箭头（蓝 SYN、绿 SYN+ACK、蓝 ACK），每条箭头出现时对应端旁弹出当前状态标签（SYN_SENT、SYN_RCVD、ESTABLISHED）；最后一步底部亮起绿色横幅「连接就绪，可以传数据」。

```steps
- title: 客户端发 SYN
  desc: 携带初始序列号 seq=x 的连接请求出发，客户端进入 SYN_SENT
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="255" y="25" font-size="12">服务端</text><line x1="60" y1="35" x2="60" y2="170" stroke="#888"/><line x1="270" y1="35" x2="270" y2="170" stroke="#888"/><line x1="60" y1="65" x2="270" y2="65" stroke="#3b82f6" stroke-width="2"/><text x="110" y="58" font-size="12">SYN seq=x</text><text x="14" y="95" font-size="12">SYN_SENT</text><text x="200" y="120" font-size="12">等待确认</text></svg>
- title: 服务端回 SYN+ACK
  desc: 确认收到 x，同时带上自己的序列号 y，进入 SYN_RCVD
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="255" y="25" font-size="12">服务端</text><line x1="60" y1="35" x2="60" y2="170" stroke="#888"/><line x1="270" y1="35" x2="270" y2="170" stroke="#888"/><line x1="60" y1="60" x2="270" y2="60" stroke="#9ca3af" stroke-width="2"/><text x="110" y="53" font-size="12">SYN seq=x</text><line x1="270" y1="100" x2="60" y2="100" stroke="#10b981" stroke-width="2"/><text x="86" y="93" font-size="12">SYN+ACK seq=y ack=x+1</text><text x="274" y="130" font-size="12">SYN_RCVD</text></svg>
- title: 客户端回 ACK
  desc: 确认服务端的 y，客户端进入 ESTABLISHED 并可携带数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="255" y="25" font-size="12">服务端</text><line x1="60" y1="35" x2="60" y2="170" stroke="#888"/><line x1="270" y1="35" x2="270" y2="170" stroke="#888"/><line x1="60" y1="55" x2="270" y2="55" stroke="#9ca3af" stroke-width="2"/><text x="110" y="48" font-size="12">SYN seq=x</text><line x1="270" y1="85" x2="60" y2="85" stroke="#9ca3af" stroke-width="2"/><text x="86" y="78" font-size="12">SYN+ACK seq=y ack=x+1</text><line x1="60" y1="120" x2="270" y2="120" stroke="#3b82f6" stroke-width="2"/><text x="128" y="113" font-size="12">ACK ack=y+1</text><text x="14" y="145" font-size="12">ESTABLISHED</text></svg>
- title: 连接就绪
  desc: 服务端收到 ACK 也进入 ESTABLISHED，可开始传输数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="280" height="40" rx="8" fill="#dcfce7" stroke="#10b981"/><text x="86" y="95" font-size="12">双方 ESTABLISHED，通道就绪</text><text x="40" y="140" font-size="12">半连接队列的请求转入全连接队列</text><text x="40" y="160" font-size="12">第三次握手报文可顺路携带数据</text></svg>
```

## 正文讲解

TCP 是可靠传输协议，但在正式传数据之前，它需要先弄清一件事：**对面到底通不通**。这就是三次握手（Three-way Handshake）的任务。

流程很简短：客户端发 **SYN**，带上自己随机选的初始序列号 seq=x，进入 SYN_SENT；服务端回 **SYN+ACK**，既确认「你的 x 我收到了」（ack=x+1），也同步自己的初始序列号 seq=y，进入 SYN_RCVD；客户端再回 **ACK**（ack=y+1），双方进入 ESTABLISHED。

为什么恰好是三次？主流解释有三层。其一，**确认双向收发能力**：客户端发说明客户端能发，服务端回并被客户端收到说明服务端能发能收，客户端收到回执说明客户端能收——三次缺一不可。若只有两次，服务端无法确认「自己发的话客户端能收到」。其二，**防止历史连接误建**：一个在网络里迷路很久的旧 SYN 迟到了，两次握手下服务端回个 ACK 就直接把连接建起来，白白占着资源等一个根本不存在的客户端；有了第三次，客户端发现 ack 对不上自己的上下文，会回 RST 拒绝，连接建不起来。其三，**同步初始序列号**：可靠传输依赖序列号去重和排序，双方各自的初始序列号必须在开头协商好，这本身就需要「你报你的、我确认、我报我的、你确认」至少两个来回，合并到握手报文里就是三次。

服务端回应 SYN 到收到 ACK 之间，请求暂存于**半连接队列**；收到 ACK 后转入**全连接队列**等待应用取走。恶意攻击者伪造大量 SYN 不回 ACK，把半连接队列灌满，这就是 SYN 洪泛攻击，属于防御配额与 syncookie 机制要处理的问题。

```quiz
- type: single
  question: 如果 TCP 改成两次握手就建立连接，最主要的风险是什么？
  options:
    - 迟到的历史连接请求会让服务端误建连接，白白占用资源
    - 客户端将无法向服务端发送数据
    - 服务端将无法向客户端发送数据
    - 连接建立后无法传输大文件
  answer: 0
  explain: |-
    选项 0 正确：两次握手下，服务端发出 ACK 即认为连接建立。若收到的是一个在网络中迷路很久的旧 SYN，服务端会为一个早已不存在的请求单方面建立连接并分配资源，持续等待永远不会来的数据。主流解释以历史连接问题为核心原因，同时附适用条件（有旧报文迟到的场景）。
    选项 1 错误：两次握手后客户端已知服务端能收，客户端发数据不受影响。
    选项 2 错误：第二次握手中服务端已发出 SYN，具备发送能力。
    选项 3 错误：可传输的数据量由窗口与缓冲区决定，与握手次数无关。
- type: multi
  question: 下列哪些是 TCP 三次握手实际完成的事情？
  options:
    - 确认双方的发送与接收能力都正常
    - 同步双方的初始序列号
    - 甄别并拒绝迟到的历史连接请求
    - 协商出加密会话密钥
  answer: [0, 1, 2]
  explain: |-
    选项 0 正确：SYN、SYN+ACK、ACK 三个报文恰好让双方都验证了「我能发、你能收、你能发、我能收」。
    选项 1 正确：SYN 报文各自携带初始序列号 seq，ACK 完成对对方序列号的确认，这是后续可靠传输的基础。
    选项 2 正确：客户端收到 SYN+ACK 后会核对其中的确认号是否匹配本次连接的上下文，历史旧连接会被 RST 拒绝。
    选项 3 错误：协商加密密钥是 TLS 握手的工作，TCP 握手只负责建立可靠通道，不涉及任何加密。
```
