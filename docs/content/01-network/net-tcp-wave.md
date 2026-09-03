---
id: net-tcp-wave
title: TCP 四次挥手与 TIME_WAIT
module: 01-计算机网络
level: L2
hot2026: false
oneLiner: 四次报文各自确认关闭方向，TIME_WAIT 等迷路报文消亡
prerequisites: [net-tcp-handshake]
links:
  - id: net-tcp-handshake
    reason: 挥手与握手互为镜像，先懂握手再学挥手
  - id: net-tcp-reliable
    reason: TIME_WAIT 与重传机制同源于可靠传输设计
interview:
  q: 为什么挥手要四次？TIME_WAIT 为什么要等待 2MSL？
  points: 关闭是双向独立的，各需 FIN 与 ACK 一对；被动方可能还有数据要发，ACK 与 FIN 常分开发送；TIME_WAIT 保证最后的 ACK 丢失时可重传，并让旧报文在网络中自然消亡
sources:
  - name: 牛客网·TCP 三次握手四次挥手详解
    url: https://www.nowcoder.com/discuss/353149856103473152
  - name: 稀土掘金·计算机网络精选50道面试题
    url: https://juejin.cn/post/7005108837489311758
  - name: GitHub·CyC2018/CS-Notes
    url: https://github.com/CyC2018/CS-Notes
---

## 生活类比

四次挥手像**通话双方互道再见**。你说「我说完了」（FIN），对方回「好的」（ACK）——但注意，对方可能还有话没说完，于是继续讲，讲完才说「我也说完了」（FIN），你回「好的」（ACK）。你挂电话前**再等一小会儿**（TIME_WAIT），以防自己最后那声「好的」对方没听清需要重说，也等信道里残留的杂音散尽。

类比成立之处：关闭是**两个方向独立**的，每个方向都要「我说完了 + 好的」一对报文，所以是四次。失效之处：现实中你可以立刻挂断，协议却要求主动方在 TIME_WAIT 停留 2MSL（报文最大存活时间的两倍）；且电话没有序号，旧杂音不会冒充新语句，TCP 必须靠等待来让带旧序列号的报文彻底消亡。

## 动画分镜

沿用握手的双生命线时序图，箭头改为四条：红 FIN、灰 ACK、红 FIN、灰 ACK，每步只新增一条并在发送端旁标注当前状态（FIN_WAIT_1、FIN_WAIT_2、CLOSE_WAIT、LAST_ACK、TIME_WAIT）。第 5 步出现一个倒计时圆圈标着 2MSL，最后一步画面归于两端 CLOSED 的灰字。

```steps
- title: 主动方发 FIN
  desc: 我的数据发完了，进入 FIN_WAIT_1，等待确认
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">主动方</text><text x="250" y="25" font-size="12">被动方</text><line x1="70" y1="35" x2="70" y2="170" stroke="#888"/><line x1="260" y1="35" x2="260" y2="170" stroke="#888"/><line x1="70" y1="70" x2="260" y2="70" stroke="#ef4444" stroke-width="2"/><text x="120" y="62" font-size="12">FIN seq=u</text><text x="10" y="100" font-size="12">FIN_WAIT_1</text></svg>
- title: 被动方回 ACK
  desc: 知道了，但我可能还有数据要发；两端状态各自变化
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">主动方</text><text x="250" y="25" font-size="12">被动方</text><line x1="70" y1="35" x2="70" y2="170" stroke="#888"/><line x1="260" y1="35" x2="260" y2="170" stroke="#888"/><line x1="70" y1="55" x2="260" y2="55" stroke="#d1d5db" stroke-width="2"/><text x="140" y="48" font-size="12">FIN</text><line x1="260" y1="85" x2="70" y2="85" stroke="#6b7280" stroke-width="2"/><text x="140" y="78" font-size="12">ACK</text><text x="8" y="112" font-size="12">FIN_WAIT_2</text><text x="266" y="112" font-size="12">CLOSE_WAIT</text></svg>
- title: 被动方发完数据
  desc: CLOSE_WAIT 期间应用继续把剩余数据发送完毕
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">主动方</text><text x="250" y="25" font-size="12">被动方</text><line x1="70" y1="35" x2="70" y2="170" stroke="#888"/><line x1="260" y1="35" x2="260" y2="170" stroke="#888"/><line x1="260" y1="70" x2="70" y2="70" stroke="#f59e0b" stroke-width="2"/><text x="120" y="62" font-size="12">剩余数据继续发</text><text x="266" y="112" font-size="12">CLOSE_WAIT</text><text x="8" y="112" font-size="12">FIN_WAIT_2</text></svg>
- title: 被动方发 FIN
  desc: 数据也发完了，发 FIN 进入 LAST_ACK，等最后一次确认
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">主动方</text><text x="250" y="25" font-size="12">被动方</text><line x1="70" y1="35" x2="70" y2="170" stroke="#888"/><line x1="260" y1="35" x2="260" y2="170" stroke="#888"/><line x1="260" y1="70" x2="70" y2="70" stroke="#ef4444" stroke-width="2"/><text x="130" y="62" font-size="12">FIN seq=w</text><text x="266" y="100" font-size="12">LAST_ACK</text></svg>
- title: 回 ACK 并等待
  desc: 主动方确认后进入 TIME_WAIT，等待 2MSL 才真正关闭
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">主动方</text><text x="250" y="25" font-size="12">被动方</text><line x1="70" y1="35" x2="70" y2="170" stroke="#888"/><line x1="260" y1="35" x2="260" y2="170" stroke="#888"/><line x1="70" y1="70" x2="260" y2="70" stroke="#d1d5db" stroke-width="2"/><text x="150" y="62" font-size="12">ACK</text><circle cx="70" cy="115" r="20" fill="none" stroke="#f59e0b" stroke-width="2"/><text x="46" y="120" font-size="12">2MSL</text><text x="8" y="160" font-size="12">TIME_WAIT</text></svg>
- title: 双方 CLOSED
  desc: 计时结束连接释放；若最后 ACK 丢失，被动方重发 FIN 可补救
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="280" height="36" rx="8" fill="#dcfce7" stroke="#10b981"/><text x="86" y="83" font-size="12">双方 CLOSED，端口与内存释放</text><text x="30" y="125" font-size="12">TIME_WAIT 属主动关闭方，等待期可重传 ACK</text><text x="30" y="148" font-size="12">高并发短连接服务常见大量 TIME_WAIT</text></svg>
```

## 正文讲解

握手要三次，挥手却要四次，多出来的一次从哪来？关键是**关闭是两个独立的方向**。握手时服务端可以把 SYN 和 ACK 塞进同一个报文；挥手时，被动方收到 FIN 只能先回 ACK 表示「知道了」，但它**可能还有数据没发完**，要等应用把剩余数据发完，才能发自己的 FIN。于是 ACK 与 FIN 通常分成两个报文，2+2 就是四次。若被动方恰好也无数据可发，ACK 与 FIN 有可能合并，退化成三次，但状态机仍按四次设计。

主动方发出最后的 ACK 后，并不立刻关闭，而是进入 **TIME_WAIT** 状态，停留 **2MSL**（MSL 是报文最大存活时间，Linux 中通常 30 秒，故 2MSL 为 60 秒）。等这么久有两个原因。其一，**保证最后的 ACK 不丢**：如果这个 ACK 在路上丢了，被动方会超时重发 FIN，处于 TIME_WAIT 的主动方还能重传 ACK；若直接关闭，被动方会卡在 LAST_ACK 无法释放。其二，**让旧报文自然消亡**：经过 2MSL，本次连接中所有迷路报文都会在网络中过期，不会窜进之后复用同一四元组的新连接里造成数据错乱。

TIME_WAIT 出现在**主动关闭方**。高并发短连接服务（如压测机、反向代理）主动关闭大量连接时，会出现成千上万个 TIME_WAIT，它们各自占用少量内存与端口资源。它通常是正常现象而非故障，优化方向是改用长连接复用、让对端先关闭，或调整端口范围等内核参数，而不是粗暴地禁用它——禁用就丢掉了上面两条保护。

```quiz
- type: single
  question: 主动关闭方在 TIME_WAIT 状态等待 2MSL 的最主要目的是什么？
  options:
    - 保证最后的 ACK 丢失时可补救，并让旧报文在网络中消亡
    - 节省服务器的内存占用
    - 等待对方再发一些数据过来
    - 让下一次 TCP 握手速度更快
  answer: 0
  explain: |-
    选项 0 正确：若最后的 ACK 丢失，被动方会重发 FIN，处于 TIME_WAIT 的主动方可以重传 ACK；同时 2MSL 后旧连接的所有报文都已过期，不会污染复用同四元组的新连接。
    选项 1 错误：TIME_WAIT 反而要占用内存与端口资源，等待是在花成本换可靠，不是为了省内存。
    选项 2 错误：主动方发 FIN 就表示数据已发完，等待期间也不接收新业务数据，被动方此时只剩重传 FIN 的可能。
    选项 3 错误：握手速度取决于网络往返与队列，与 TIME_WAIT 无关；恰恰相反，TIME_WAIT 堆积会导致端口不足。
- type: scenario
  scenario: |-
    某压测机对目标服务发起海量短连接压测，几分钟后运行 netstat 发现本机积累了上万条 TIME_WAIT 状态的连接。
    有同事主张「连接数爆了，赶紧重启压测机」，也有人认为这是故障。
  question: 对这一现象的判断与处理，下列哪个最合理？
  options:
    - 属主动关闭方的正常状态，可通过连接复用改长连接、让对端先关闭等方式缓解
    - 属于异常故障，必须立刻重启机器清理
    - 说明遭遇了 SYN 洪泛攻击，应加固半连接队列
    - 说明网络已经断路，连接永远无法建立
  answer: 0
  explain: |-
    选项 0 正确：压测机作为客户端不断主动关闭连接，产生大量 TIME_WAIT 是协议设计内的正常状态；治本方案是使用连接池或长连接减少建断次数，也可调整端口范围等参数缓解端口压力。
    选项 1 错误：TIME_WAIT 有固定时长（通常 60 秒）会自动消退，不是需要重启的故障。
    选项 2 错误：SYN 洪泛攻击堆积的是半连接（SYN_RCVD），出现在服务端，与本例中客户端侧的 TIME_WAIT 是两回事。
    选项 3 错误：恰恰相反，能产生海量 TIME_WAIT 说明建连与断开都在正常进行，网络并未断路。
- type: code
  question: 请根据 starter 注释中的迁移规则，实现主动关闭方的简化 TCP 状态机。
  entry: activeCloseNext
  starter: |-
    // 主动关闭方的简化状态机
    // 状态取值，ESTABLISHED、FIN_WAIT_1、FIN_WAIT_2、TIME_WAIT、CLOSED
    // 迁移规则（其余任何组合都返回 "ERROR"）
    // ESTABLISHED 收到 sendFin 时，进入 FIN_WAIT_1
    // FIN_WAIT_1 收到 recvAck 时，进入 FIN_WAIT_2
    // FIN_WAIT_2 收到 recvFin 时，进入 TIME_WAIT
    // TIME_WAIT 收到 sendAck 时，进入 CLOSED
    function activeCloseNext(state, event) {
      // 在这里实现
    }
  tests:
    - input: ["ESTABLISHED", "sendFin"]
      expect: "FIN_WAIT_1"
      name: 主动发出 FIN
    - input: ["FIN_WAIT_1", "recvAck"]
      expect: "FIN_WAIT_2"
      name: 收到对 ACK
    - input: ["FIN_WAIT_2", "recvFin"]
      expect: "TIME_WAIT"
      name: 收到对方 FIN
    - input: ["TIME_WAIT", "sendAck"]
      expect: "CLOSED"
      name: 发出最后 ACK
    - input: ["ESTABLISHED", "recvFin"]
      expect: "ERROR"
      name: 非法迁移
  solution: |-
    function activeCloseNext(state, event) {
      if (state === "ESTABLISHED" && event === "sendFin") return "FIN_WAIT_1";
      if (state === "FIN_WAIT_1" && event === "recvAck") return "FIN_WAIT_2";
      if (state === "FIN_WAIT_2" && event === "recvFin") return "TIME_WAIT";
      if (state === "TIME_WAIT" && event === "sendAck") return "CLOSED";
      return "ERROR";
    }
  hint: 把四条迁移规则翻译成四个条件判断，最后兜底返回 ERROR
```
