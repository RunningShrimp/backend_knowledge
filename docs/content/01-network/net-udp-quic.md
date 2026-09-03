---
id: net-udp-quic
title: UDP 与 QUIC
module: 01-计算机网络
level: L2
hot2026: true
oneLiner: UDP 只管快，QUIC 在 UDP 上重建可靠与安全并消除队头阻塞
prerequisites: [net-tcp-handshake, net-http-versions]
links:
  - id: net-tcp-handshake
    reason: 对比对象，UDP 与 TCP 特性互补
  - id: net-http-versions
    reason: HTTP/3 正是跑在 QUIC 上的 HTTP
  - id: net-tls
    reason: QUIC 内置了 TLS 的加密与身份验证
interview:
  q: UDP 和 TCP 的区别是什么？QUIC 为什么选择基于 UDP？
  points: UDP 无连接、不可靠、面向报文、首部仅 8 字节；QUIC 在用户态于 UDP 之上实现可靠传输、多路复用与内置加密；避免 TCP 内核与中间设备的束缚，获得流级独立、0-RTT 与连接迁移
sources:
  - name: Cloudflare Blog·HTTP/3 使用统计
    url: https://blog.cloudflare.com/http3-usage-one-year-on/
  - name: RFC 9000：QUIC v1 传输协议
    url: https://www.rfc-editor.org/rfc/rfc9000.html
  - name: 稀土掘金·2026 年最新计算机面试题八股清单
    url: https://juejin.cn/post/7613420190982914100
  - name: dev.to·HTTP/3 与 QUIC 生产部署指南（2026）
    url: https://dev.to/linou518/http3-and-quic-in-production-a-practical-deployment-guide-for-2026-3n8e
---

## 生活类比

UDP 像**寄明信片**：写好地址就投筒，不签收、不补寄、不排序，丢了一张也只能这样了；好处是便宜、快、随到随读。TCP 像**挂号信**：有回执、丢了补寄、按序送达，代价是每件都慢一点、贵一点。

类比成立之处：明信片不承诺送达，正是 UDP 无连接、不保证可靠的特性；挂号信的签收链路正对应 TCP 的确认重传。失效之处：现实中你无法在明信片体系上自建一套挂号流程，而 **QUIC 恰恰做到了**——它在 UDP 这叠「明信片」之上，用软件重建了可靠、有序、加密的整套挂号服务，还顺手修掉了 TCP 的队头阻塞，代价是实现复杂度从内核搬到了应用层。

## 动画分镜

画面左侧一叠明信片（UDP 首部展开为四个小格）飞向右侧，其中一张中途变红坠落；随后镜头一转，一整列彩色小流在一条波浪形 UDP 底座上并行滑行，一个流卡住时其余照常前进；最后一格画面里小人从 WiFi 走向 4G，身上的连接编号牌不变。

```steps
- title: UDP 报文
  desc: 首部仅 8 字节，源端口、目的端口、长度、校验和
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="65" height="30" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="28" y="60" font-size="12">源端口</text><rect x="90" y="40" width="65" height="30" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="96" y="60" font-size="12">目的端口</text><rect x="160" y="40" width="65" height="30" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="172" y="60" font-size="12">长度</text><rect x="230" y="40" width="70" height="30" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="238" y="60" font-size="12">校验和</text><rect x="20" y="80" width="280" height="44" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="60" y="106" font-size="12">数据，一包一发不拆分</text><text x="60" y="150" font-size="12">首部合计 8 字节，比 TCP 轻得多</text></svg>
- title: 发出不确认
  desc: 无连接无握手，发出即不管，丢包乱序都不补救
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">发送端</text><text x="250" y="25" font-size="12">接收端</text><line x1="70" y1="40" x2="70" y2="150" stroke="#888"/><line x1="260" y1="40" x2="260" y2="150" stroke="#888"/><line x1="70" y1="60" x2="256" y2="60" stroke="#3b82f6" stroke-width="2"/><line x1="70" y1="85" x2="256" y2="85" stroke="#3b82f6" stroke-width="2"/><text x="140" y="80" font-size="12">此包丢失</text><line x1="70" y1="110" x2="256" y2="110" stroke="#3b82f6" stroke-width="2"/><text x="86" y="140" font-size="12">没有 ACK，没有重传</text></svg>
- title: 适用场景
  desc: 直播、语音、游戏、DNS，宁可偶尔丢也不愿等
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="45" width="85" height="40" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="32" y="70" font-size="12">直播连麦</text><rect x="118" y="45" width="85" height="40" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="128" y="70" font-size="12">实时游戏</text><rect x="216" y="45" width="85" height="40" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="234" y="70" font-size="12">DNS 查询</text><text x="40" y="130" font-size="12">共同点，要实时性，能容忍少量丢包</text><text x="70" y="155" font-size="12">等一帧重传不如丢掉这一帧</text></svg>
- title: QUIC 登场
  desc: 在 UDP 之上用软件实现可靠传输、多流复用与内置加密
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="34" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="42" y="62" font-size="12">可靠与有序</text><rect x="170" y="40" width="120" height="34" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="186" y="62" font-size="12">内置 TLS 加密</text><rect x="30" y="84" width="260" height="30" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="70" y="104" font-size="12">QUIC 层（用户态实现）</text><rect x="30" y="124" width="260" height="30" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="90" y="144" font-size="12">UDP 地基</text></svg>
- title: 0-RTT 建连
  desc: 复用此前会话参数，首个包即可携带业务数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="160" stroke="#888"/><line x1="260" y1="35" x2="260" y2="160" stroke="#888"/><line x1="70" y1="60" x2="260" y2="60" stroke="#d1d5db" stroke-width="2"/><text x="100" y="53" font-size="12">TCP 握手</text><line x1="70" y1="90" x2="260" y2="90" stroke="#d1d5db" stroke-width="2"/><text x="104" y="83" font-size="12">TLS 往返</text><line x1="70" y1="128" x2="260" y2="128" stroke="#10b981" stroke-width="2"/><text x="96" y="121" font-size="12">QUIC 首包即带数据</text></svg>
- title: 连接迁移
  desc: 用连接 ID 标识连接，换网重连不再依赖四元组
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="80" height="40" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="34" y="65" font-size="12">手机用户</text><rect x="20" y="110" width="80" height="30" rx="15" fill="#dcfce7" stroke="#10b981"/><text x="38" y="130" font-size="12">WiFi</text><rect x="140" y="110" width="80" height="30" rx="15" fill="#fef3c7" stroke="#f59e0b"/><text x="158" y="130" font-size="12">4G</text><rect x="240" y="45" width="70" height="36" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="252" y="68" font-size="12">服务器</text><text x="120" y="70" font-size="12">连接 ID 不变</text><path d="M60,110 C90,90 110,90 140,110" fill="none" stroke="#3b82f6" stroke-width="2"/></svg>
```

## 正文讲解

UDP（User Datagram Protocol，用户数据报协议）是传输层里的「极简主义者」：无连接——不用握手，想发就发；不可靠——不确认、不重传、不排序；面向报文——应用给多大就发多大；首部只有 8 个字节。这些「缺点」换个角度全是优点：没有协议开销和等待，延迟最低、实现最简单。直播、语音通话、实时对战游戏、DNS 查询都选它，因为这些场景**丢一两帧无所谓，但等不起**。丢包错乱的应用层补救（如果需要）由应用自己做，比如视频编码自带的容错。

但 UDP 解决不了「既要快又要可靠」的场景，TCP 又有两大顽疾：内核实现难以演进、队头阻塞与握手往返拖慢连接。QUIC（Quick UDP Internet Connections）的思路是**用 UDP 做地基，在用户态自建一栋楼**：可靠传输、按流复用、TLS 1.3 级别的内置加密，全部用软件实现，绕开内核与中间网络设备对 TCP 的束缚。

它带来三个直观收益。其一，**流之间独立**，一个流丢包只影响自己，其他流照常前进，消除了 HTTP/2 在 TCP 上的队头阻塞；其二，**握手快**，复用历史会话参数时 0-RTT 就能发业务数据，而 TCP 加 TLS 1.2 要三次往返才能发出第一个请求；其三，**连接迁移**，连接由连接 ID 标识而非「源 IP、源端口、目的 IP、目的端口」四元组，手机从 WiFi 切到 4G 不必重建连接。代价是所有本可由内核统一完成的工作都要在应用层做，CPU 消耗与实现复杂度上升。

截至 2026-09：QUIC 与 HTTP/3 的生产部署持续增长，但按 Cloudflare 统计，HTTP/3 流量占比约 28%、仍未过半；招聘面试已把 HTTP/3 与 QUIC 列为加分项，掌握本课原理即可从容应对。

```quiz
- type: single
  question: QUIC 相比「TCP 加 TLS」方案的核心优势之一是什么？
  options:
    - 各流相互独立，一个流丢包不再阻塞其他流
    - 彻底杜绝了网络丢包
    - 不再需要任何加密即可保证安全
    - 发送数据不占用任何网络带宽
  answer: 0
  explain: |-
    选项 0 正确：QUIC 在协议层面把数据划分为独立流，丢包重传只作用于所在流，消除了 TCP 字节流有序带来的队头阻塞。
    选项 1 错误：QUIC 仍跑在会丢包的 IP 网络上，丢包照样发生，只是它处理丢包时影响范围更小。
    选项 2 错误：QUIC 不仅需要加密，还把 TLS 1.3 直接内置进握手，安全能力反而更强。
    选项 3 错误：任何协议传数据都要占用带宽，QUIC 首部虽小但不可能是零成本。
- type: scenario
  scenario: |-
    某直播应用在弱网环境下画面频繁卡顿，音画不同步；而同应用里的支付流程从未出现金额错误。
    团队讨论传输层改造方案，有人主张「全部流量都换成 UDP 才快」，也有人主张「全部换 TCP 保平安」。
  question: 下列评估中哪个最符合协议特性与业务需求？
  options:
    - 音视频流容忍少量丢包但要低延迟，适合走 QUIC 或 UDP；支付指令必须可靠，继续走可靠通道
    - 直播也应改用 TCP，保证每一帧画面都不丢
    - 卡顿说明发送太慢，应盲目提高发送速率猛发数据
    - 传输协议与业务体验无关，不需要任何改动
  answer: 0
  explain: |-
    选项 0 正确：音视频对实时性敏感、对少量丢包不敏感，丢一帧直接渲染下一帧比重传等待体验更好，QUIC 或 UDP 承载合适；支付指令差一个字节都是事故，必须走可靠通道。按业务特性分流才是正解。
    选项 1 错误：TCP 的重传与有序恰好是直播卡顿的来源之一，迟到的旧帧重传过来早已没有播放价值。
    选项 2 错误：弱网下猛发数据会加剧拥塞与丢包，让卡顿更严重，正确思路是降低码率、前向纠错或换用更适合的传输层。
    选项 3 错误：传输层特性直接影响延迟与完整性，对实时业务体验影响巨大。
- type: code
  question: 请实现停等式重传的模拟，判断一个数据包最终送达还是失败，规则见注释。
  entry: stopWait
  starter: |-
    // outcomes 是每次尝试发送的结果数组，true 表示该次成功送达，false 表示丢失
    // maxTry 是允许的最大尝试次数
    // 从第一次尝试开始依次检查结果，遇到成功立即返回 "delivered"
    // 若成功前的失败次数已达 maxTry 仍未成功，返回 "failed"
    // 若 outcomes 比最大尝试次数还短（次数用尽后没有更多结果），同样返回 "failed"
    function stopWait(outcomes, maxTry) {
      // 在这里实现
    }
  tests:
    - input:
        - [false, true]
        - 3
      expect: "delivered"
      name: 第二次送达
    - input:
        - [false, false]
        - 2
      expect: "failed"
      name: 两次尝试全失败
    - input:
        - [true]
        - 1
      expect: "delivered"
      name: 一次成功
    - input:
        - [false, false]
        - 3
      expect: "failed"
      name: 结果短于次数上限
    - input:
        - []
        - 3
      expect: "failed"
      name: 没有任何结果
  solution: |-
    function stopWait(outcomes, maxTry) {
      let tries = 0;
      for (let i = 0; i < outcomes.length; i++) {
        if (tries >= maxTry) {
          break;
        }
        tries = tries + 1;
        if (outcomes[i] === true) {
          return "delivered";
        }
      }
      return "failed";
    }
  hint: 维护一个已尝试次数计数，循环里先判次数是否用尽，再检查当次结果
```
