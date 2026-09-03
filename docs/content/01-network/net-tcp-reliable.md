---
id: net-tcp-reliable
title: 重传、滑动窗口与拥塞控制
module: 01-计算机网络
level: L2
hot2026: false
oneLiner: 序号确认保可靠，滑动窗口提效率，拥塞控制护网络
prerequisites: [net-tcp-handshake]
links:
  - id: net-tcp-handshake
    reason: 握手同步的序列号是一切可靠机制的起点
  - id: net-tcp-wave
    reason: 丢包超时也是连接释放异常的诱因之一
  - id: arch-ratelimit
    reason: 拥塞控制与限流同为控制发送速率，但目标不同
interview:
  q: TCP 是如何保证可靠传输的？
  points: 序号与确认应答实现按序去重；超时重传与快速重传兜底丢包；滑动窗口做流量控制；慢启动、拥塞避免、快重传快恢复防止压垮网络
sources:
  - name: 美团技术团队·移动网络优化实践 Shark
    url: https://tech.meituan.com/2017/03/17/shark-sdk.html
  - name: 牛客网·计算机网络常见面试题总结
    url: https://www.nowcoder.com/discuss/386115313589383168
  - name: JavaGuide·计算机网络常见面试题总结
    url: https://javaguide.cn/cs-basics/network/other-network-questions.html
---

## 生活类比

像**批量寄快递并要求签收回执**。每件包裹有单号（序列号），收件人按单号签收（ACK）；某个单号迟迟没回执就补寄一件（超时重传）；收件人反复说「我还在等 5 号件」，等于明确告诉你 5 号丢了，直接补寄（快速重传）；一次最多在途 20 件，签回多少才能再寄多少（滑动窗口）；若发现丢件率突然升高，就主动减少在途件数，别把物流压垮（拥塞控制）。

类比成立之处：单号对应序号、回执对应 ACK、补寄对应重传、限流在途件数对应窗口，都是「控制已发出但未确认的数量」。失效之处：快递丢件由物流自己知道，而 TCP 的网络**不会通知丢包**，只能靠超时和重复 ACK 间接推断——这是 TCP 一切机制的出发点。

## 动画分镜

画面是一台自动发件机与收件台：先看到编号包裹逐个飞出与回执折返；随后一只包裹半路变红掉落，计时沙漏转完触发补发；接着三个相同回执连续亮起直接触发补发；然后一条高亮窗口框在编号方块带上向右滑动；最后一张曲线图从陡峭爬升转入平缓，遇丢包时猛地跌落再缓升。

```steps
- title: 序号与确认
  desc: 每字节有编号，ACK 告知已连续收到的位置
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><text x="20" y="25" font-size="12">发送方</text><text x="250" y="25" font-size="12">接收方</text><line x1="70" y1="35" x2="70" y2="150" stroke="#888"/><line x1="260" y1="35" x2="260" y2="150" stroke="#888"/><rect x="86" y="50" width="24" height="16" fill="#3b82f6"/><rect x="116" y="50" width="24" height="16" fill="#3b82f6"/><text x="86" y="80" font-size="12">包1 包2</text><line x1="70" y1="60" x2="256" y2="60" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="260" y1="100" x2="74" y2="100" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="130" y="94" font-size="12">ACK 3，前三字节都到了</text></svg>
- title: 超时重传
  desc: 计时器到期仍未确认就重发，超时阈值随网络动态调整
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#ef4444"/></marker></defs><text x="20" y="25" font-size="12">发送方</text><text x="250" y="25" font-size="12">接收方</text><line x1="70" y1="35" x2="70" y2="150" stroke="#888"/><line x1="260" y1="35" x2="260" y2="150" stroke="#888"/><circle cx="165" cy="55" r="10" fill="none" stroke="#f59e0b" stroke-width="2"/><text x="152" y="80" font-size="12">RTO 到期</text><line x1="70" y1="105" x2="256" y2="105" stroke="#ef4444" stroke-width="2" marker-end="url(#a)"/><text x="110" y="125" font-size="12">重发未确认的包</text></svg>
- title: 快速重传
  desc: 收到 3 个重复 ACK 立即重发，不必苦等超时
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#ef4444"/></marker><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><text x="20" y="25" font-size="12">发送方</text><text x="250" y="25" font-size="12">接收方</text><line x1="70" y1="35" x2="70" y2="165" stroke="#888"/><line x1="260" y1="35" x2="260" y2="165" stroke="#888"/><line x1="260" y1="52" x2="74" y2="52" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><line x1="260" y1="70" x2="74" y2="70" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><line x1="260" y1="88" x2="74" y2="88" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="96" y="112" font-size="12">三个重复 ACK，快重传</text><line x1="70" y1="132" x2="256" y2="132" stroke="#ef4444" stroke-width="2" marker-end="url(#a)"/></svg>
- title: 滑动窗口
  desc: 接收方通告窗口大小，限制在途未确认的数据量
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="30" font-size="12">序列号方块带与发送窗口</text><rect x="30" y="60" width="34" height="26" fill="#e5e7eb"/><rect x="64" y="60" width="34" height="26" fill="#e5e7eb"/><rect x="98" y="55" width="130" height="36" fill="none" stroke="#3b82f6" stroke-width="2"/><rect x="100" y="60" width="30" height="26" fill="#93c5fd"/><rect x="132" y="60" width="30" height="26" fill="#93c5fd"/><rect x="164" y="60" width="30" height="26" fill="#93c5fd"/><rect x="196" y="60" width="30" height="26" fill="#93c5fd"/><rect x="230" y="60" width="34" height="26" fill="#f3f4f6"/><rect x="264" y="60" width="34" height="26" fill="#f3f4f6"/><text x="30" y="120" font-size="12">灰已确认，蓝窗口内在途，白未发送</text><text x="30" y="145" font-size="12">确认陆续返回，窗口整体右滑</text></svg>
- title: 慢启动与拥塞避免
  desc: 拥塞窗口从 1 指数翻倍，到阈值后改线性加一
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="40" y1="150" x2="300" y2="150" stroke="#888"/><line x1="40" y1="150" x2="40" y2="20" stroke="#888"/><path d="M40,150 L80,110 L120,70 L160,40" fill="none" stroke="#3b82f6" stroke-width="2"/><path d="M160,40 L220,34 L280,28" fill="none" stroke="#10b981" stroke-width="2"/><text x="60" y="170" font-size="12">慢启动翻倍</text><text x="200" y="170" font-size="12">拥塞避免加一</text><text x="170" y="30" font-size="12">阈值 ssthresh</text></svg>
- title: 丢包降窗
  desc: 发生拥塞丢包时窗口乘法减小，再缓慢恢复
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="40" y1="150" x2="300" y2="150" stroke="#888"/><line x1="40" y1="150" x2="40" y2="20" stroke="#888"/><path d="M40,150 L90,90 L130,55 L132,55" fill="none" stroke="#3b82f6" stroke-width="2"/><line x1="132" y1="55" x2="132" y2="118" stroke="#ef4444" stroke-width="2"/><text x="140" y="70" font-size="12">丢包，减半</text><path d="M132,118 L180,110 L230,100 L290,88" fill="none" stroke="#10b981" stroke-width="2"/><text x="60" y="170" font-size="12">缓慢爬升恢复</text></svg>
```

## 正文讲解

IP 层只会尽力投递，丢包、乱序、重复都可能发生。TCP 的可靠传输，就是在这个不可靠的地基上盖出「不丢、不重、不乱」的一栋楼，盖楼靠三套配合的机制。

第一套是**确认与重传**。每个字节都有序列号，接收方用 ACK 告诉对方「前面到第 N 字节都连续收到了」。发送方为每个报文计时，超过 RTO（重传超时时间，随往返时延动态估算）没等到确认就重发；更快的方式是**快速重传**——收到 3 个重复 ACK，说明后面的包先到了、中间某个丢了，立即补发，不必傻等超时。

第二套是**滑动窗口**。若每发一个包都停下来等确认，效率低到不可用。滑动窗口允许一次把一整窗数据都发出去，确认陆续返回、窗口整体前滑。窗口大小受接收方通告限制，这叫**流量控制**——防止压垮接收方的缓冲区。

第三套是**拥塞控制**，防止压垮网络本身。发送方维护一个拥塞窗口 cwnd：开始**慢启动**，每轮往返翻倍地指数增长；到达阈值 ssthresh 后进入**拥塞避免**，每轮只加 1，谨慎试探；一旦检测到丢包，就把窗口**乘法减小**（通常减半），再缓慢恢复；配合快重传的**快速恢复**可以避免窗口推倒重来。慢启动名字有迷惑性——起点低但增速极快，这正是新连接起初慢、随后迅速提速的原因。

三套机制一句话串起来：**序号确认管对不对，滑动窗口管发多快而不压垮对端，拥塞控制管发多快而不压垮网络**。

```quiz
- type: single
  question: TCP 快速重传的触发条件是什么？
  options:
    - 收到 3 个重复的 ACK
    - 重传计时器 RTO 超时
    - 收到对方的 RST 报文
    - 接收窗口降为 0
  answer: 0
  explain: |-
    选项 0 正确：发送方连续收到 3 个同样的重复 ACK，说明对应序号之后的包已到达、中间那个大概率丢了，于是不等超时直接重传，这就是快速重传。
    选项 1 错误：RTO 超时触发的是超时重传，是更慢的兜底路径，不是快速重传。
    选项 2 错误：RST 表示要求终止连接，收到它连接会被重置，谈不上重传。
    选项 3 错误：窗口为 0 是流量控制中的暂停发送信号，与丢包重传的判定无关。
- type: scenario
  scenario: |-
    某服务需要从海外机房向国内传输大文件。链路往返时延很高（约 300 毫秒），且偶发丢包。
    实测吞吐量远低于带宽上限，加带宽也几乎没有改善，团队怀疑是「服务器性能不足」。
  question: 从 TCP 机制看，下列解释与优化方向哪个最合理？
  options:
    - 丢包触发拥塞控制降窗、高 RTT 又放大每次恢复的时间，可考虑就近接入或 BBR 类拥塞算法
    - 瓶颈在服务器 CPU，扩容机器即可解决
    - 瓶颈在客户端浏览器渲染太慢
    - 瓶颈是 DNS 解析太慢，更换 DNS 即可
  answer: 0
  explain: |-
    选项 0 正确：传统基于丢包的拥塞控制一旦丢包就大幅降窗，而窗口恢复一步只有一个 RTT，高 RTT 让每次降窗的代价被放大，吞吐自然远低于带宽；就近接入缩短 RTT，或采用 BBR 这类不单纯依赖丢包的算法，都是对症的方向。
    选项 1 错误：传输大文件的瓶颈在链路与协议行为，大文件传输对 CPU 消耗很低，扩容无效。
    选项 2 错误：浏览器渲染影响的是页面呈现，不是机器间文件传输的吞吐。
    选项 3 错误：DNS 只在建立连接时解析一次，几十毫秒的开销与持续数分钟的大文件传输吞吐无关。
- type: code
  question: 请模拟慢启动到拥塞避免的窗口增长过程，规则见注释。
  entry: cwndAfter
  starter: |-
    // 拥塞窗口 cwnd 从 1 开始
    // 每一轮检查，若本轮开始时 cwnd 小于 ssthresh，则本轮结束后 cwnd 翻倍
    // 否则本轮结束后 cwnd 加 1
    // 返回经过 rounds 轮之后的 cwnd 值，rounds 为 0 时返回 1
    function cwndAfter(rounds, ssthresh) {
      // 在这里实现
    }
  tests:
    - input: [1, 8]
      expect: 2
      name: 第 1 轮翻倍
    - input: [3, 8]
      expect: 8
      name: 三轮到达阈值
    - input: [4, 8]
      expect: 9
      name: 到阈值后线性加一
    - input: [0, 8]
      expect: 1
      name: 零轮初始值
    - input: [5, 4]
      expect: 7
      name: 先翻倍后加一
  solution: |-
    function cwndAfter(rounds, ssthresh) {
      let cwnd = 1;
      for (let i = 0; i < rounds; i++) {
        if (cwnd < ssthresh) {
          cwnd = cwnd * 2;
        } else {
          cwnd = cwnd + 1;
        }
      }
      return cwnd;
    }
  hint: 用一个循环逐轮更新，判断条件放在每轮开始时，注意第 5 组测试里阈值是 4
```
