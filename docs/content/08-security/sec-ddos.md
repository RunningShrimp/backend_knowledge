---
id: sec-ddos
title: DDoS 攻击与防护
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: DDoS 用海量请求耗尽带宽或连接，防护靠分层清洗与限流
prerequisites: []
links:
  - id: net-tcp-handshake
    reason: SYN Flood 正是滥用三次握手的半连接机制
  - id: arch-ratelimit
    reason: 限流是应用层对抗请求洪水的核心手段
  - id: net-lb
    reason: 清洗与分流调度依赖负载均衡体系
interview:
  q: DDoS 攻击分哪几类？防护思路是什么？
  points: 流量型打带宽（UDP 反射放大）、协议型打连接（SYN Flood）、应用型打业务（CC 攻击）；防护靠高防清洗、SYN Cookie、限流验证码与弹性扩容，纵深结合
sources:
  - name: Microsoft Learn：Azure DDoS Protection 概述
    url: https://learn.microsoft.com/zh-cn/azure/ddos-protection/ddos-protection-overview
  - name: 阿里云：DDoS 防护
    url: https://www.aliyun.com/product/ddos
---

## 生活类比

一家餐厅遭到恶意「占座」：一群人涌进来占满所有座位却谁也不点菜（**连接耗尽**），或者雇人把大门堵得水泄不通让顾客根本进不来（**带宽耗尽**），正常生意彻底做不成。DDoS（Distributed Denial of Service，分布式拒绝服务）正是网络世界的这场「恶意占座」——注意我们讨论的是如何识别与防护，而不是如何占座。

类比成立之处：本质都是**资源被海量无效请求挤占**，正常用户被饿死，防护思路也一致——在门口提前分流、识别并请走「不点菜的人」。类比失效之处：现实占座者长得像人可以被认出劝离，网络中攻击源动辄数万台僵尸设备且源地址可伪造，只能靠自动化的统计识别与上游清洗。

## 动画分镜

开场是一家「数据餐厅」座无虚席却无人点菜；镜头拉远，看见成千上万个匿名小人从四面八方涌来；画面切到防线三件套依次亮起——上游清洗中心把「脏流量」在城外拦下，大门安装「SYN Cookie」验票机只认真票，店内限流器对频繁起身的客人限速；最后正常顾客恢复入座，营业额曲线回升。

```steps
- title: 正常服务
  desc: 有限容量本来可以稳定服务真实用户
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="100" y="45" width="120" height="70" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="128" y="85" font-size="12">服务容量</text><rect x="130" y="130" width="60" height="24" rx="6" fill="#ecfccb" stroke="#84cc16"/><text x="140" y="147" font-size="12">正常用户</text><line x1="160" y1="115" x2="160" y2="130" stroke="#64748b"/></svg>
- title: 洪水涌入
  desc: 海量伪造请求挤占带宽连接等资源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="60" width="100" height="56" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="132" y="93" font-size="12">目标服务</text><circle cx="40" cy="50" r="10" fill="#fee2e2" stroke="#ef4444"/><circle cx="40" cy="95" r="10" fill="#fee2e2" stroke="#ef4444"/><circle cx="40" cy="140" r="10" fill="#fee2e2" stroke="#ef4444"/><circle cx="280" cy="50" r="10" fill="#fee2e2" stroke="#ef4444"/><circle cx="280" cy="95" r="10" fill="#fee2e2" stroke="#ef4444"/><circle cx="280" cy="140" r="10" fill="#fee2e2" stroke="#ef4444"/><line x1="52" y1="55" x2="110" y2="80" stroke="#ef4444"/><line x1="52" y1="95" x2="110" y2="90" stroke="#ef4444"/><line x1="268" y1="55" x2="210" y2="80" stroke="#ef4444"/><line x1="268" y1="95" x2="210" y2="90" stroke="#ef4444"/><text x="104" y="150" font-size="12">多源伪造请求洪水</text></svg>
- title: 识别分类
  desc: 区分流量型协议型与应用型攻击形态
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="34" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="42" y="62" font-size="12">流量型 打带宽</text><rect x="30" y="88" width="120" height="34" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="42" y="110" font-size="12">协议型 打连接</text><rect x="30" y="136" width="120" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="42" y="158" font-size="12">应用型 打业务</text><rect x="200" y="80" width="90" height="44" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="216" y="107" font-size="12">分类研判</text><line x1="150" y1="102" x2="200" y2="102" stroke="#64748b"/></svg>
- title: 近源清洗
  desc: 上游高防节点把脏流量在城外拦截
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="40" width="100" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="128" y="67" font-size="12">清洗中心</text><circle cx="50" cy="120" r="14" fill="#fee2e2" stroke="#ef4444"/><text x="36" y="158" font-size="12">脏流量</text><rect x="200" y="98" width="90" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="216" y="125" font-size="12">源站服务</text><line x1="64" y1="116" x2="110" y2="80" stroke="#ef4444"/><line x1="160" y1="84" x2="160" y2="98" stroke="#64748b"/><polygon points="160,98 155,88 165,88" fill="#64748b"/><text x="170" y="94" font-size="12">干净流量</text><line x1="210" y1="98" x2="200" y2="90" stroke="#22c55e"/></svg>
- title: 主机加固
  desc: SYN Cookie 与连接限制保护握手资源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="50" width="110" height="40" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="52" y="75" font-size="12">SYN Cookie 验证</text><rect x="40" y="110" width="110" height="40" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="52" y="135" font-size="12">半连接队列限制</text><rect x="200" y="75" width="90" height="46" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="216" y="103" font-size="12">连接不排队</text><line x1="150" y1="70" x2="200" y2="90" stroke="#64748b"/><line x1="150" y1="130" x2="200" y2="108" stroke="#64748b"/></svg>
- title: 业务限流
  desc: 验证码与限流策略保护应用层业务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="50" width="110" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="52" y="75" font-size="12">频次限流</text><rect x="40" y="110" width="110" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="52" y="135" font-size="12">人机验证码</text><rect x="200" y="75" width="90" height="46" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="216" y="103" font-size="12">业务可用</text><line x1="150" y1="70" x2="200" y2="90" stroke="#22c55e"/><line x1="150" y1="130" x2="200" y2="108" stroke="#22c55e"/></svg>
```

## 正文讲解

某电商大促前夜，官网突然打不开，监控显示入口带宽被完全打满，但业务订单量纹丝不动——这不是流量高峰，而是 DDoS（Distributed Denial of Service，分布式拒绝服务）：攻击者操纵分布在全球的数万台设备，同时向目标倾泻请求，**用看似合法的请求洪水淹没真实用户**。它的可怕在于防御方无法「拒绝服务请求」本身——请求看起来和真的一模一样。

按攻击层次分三类。**流量型**打带宽：UDP 反射放大等手法让出口带宽被无意义数据填满。**协议型**打连接：SYN Flood 滥用 TCP 三次握手——发来海量 SYN 却不回最后的 ACK，服务端半连接队列被占满，新连接再也建立不起来。**应用型**打业务：CC 攻击模拟正常用户高频请求昂贵接口（如搜索、下单），CPU 与数据库先倒下。

防护没有银弹，靠**纵深分层**。带宽与连接层：接入高防清洗中心，在流量到达源站前洗掉洪水；主机层开启 SYN Cookie（不占队列、把状态编进序号返回）与连接数限制。应用层：限流、人机验证码、静态资源就近分发。还有一条工程铁律——**预案前置**：接入哪家高防、切换步骤是什么，必须在平时演练过，攻击开始后再研究就晚了。

```quiz
- type: single
  question: SYN Flood 这类协议型攻击利用的机制是？
  options:
    - 三次握手中服务端等待最终 ACK，半连接队列被恶意占满
    - HTTP 长连接占用过多服务端线程
    - DNS 递归查询消耗上游解析资源
    - TCP 四次挥手中 TIME_WAIT 状态堆积
  answer: 0
  explain: |-
    选项 0 正确：攻击者发送 SYN 后不回 ACK 或伪造源地址，服务端为每个半连接保留资源直至超时，队列耗尽后无法接受新连接，SYN Cookie 正是针对这一点的防护。
    选项 1 错误：那是应用层资源占用问题，与握手机制无关，也不是 SYN Flood 的手段。
    选项 2 错误：DNS 递归查询消耗的是解析资源，反而常被用作反射放大的载体而非本题主语。
    选项 3 错误：TIME_WAIT 堆积是主动关闭方的高并发副作用，属于自身容量问题而非外部攻击机制。
- type: scenario
  scenario: |-
    大促开始前，监控显示入口带宽瞬间打满，抓包发现绝大部分是来自海量不同源 IP 的 UDP 包，
    源地址大多伪造、毫无业务语义，正常用户完全无法访问。CDN 日志里请求量并没有明显异常。
  question: 对攻击类型与处置方式的判断，正确的是？
  options:
    - 属于流量型攻击，应就近接入高防清洗并在运营商侧近源压制，业务层限流帮助有限
    - 属于应用层 CC 攻击，加验证码就能解决
    - 是机房带宽不足，扩容到攻击量级即可一劳永逸
    - 是 DNS 解析故障，更换 DNS 服务商即可恢复
  answer: 0
  explain: |-
    选项 0 正确：UDP 洪水打的是带宽且源可伪造，应用层手段（验证码、业务限流）根本碰不到这类包，必须在更靠近源头的位置清洗。
    选项 1 错误：CC 攻击发生在应用层且会体现在请求日志中，本例请求量无异常、全是无语义 UDP 包，验证码无从谈起。
    选项 2 错误：攻击带宽可轻易堆到数百 G，按攻击峰值扩容成本不可接受且治标不治本。
    选项 3 错误：DNS 解析故障表现为域名无法解析，本例能建立连接只是带宽被占满，症状不符。
- type: code
  question: 请实现固定窗口限流模拟函数 allowedCount(timestamps, limit, windowMs)。timestamps 是按时间升序的请求时间戳数组，每个请求归属窗口 Math.floor(t / windowMs)；同一窗口内只放行前 limit 个请求。返回放行的请求总数
  entry: allowedCount
  starter: |-
    function allowedCount(timestamps, limit, windowMs) {
      // 用对象按窗口号累计每个窗口已放行的请求数
      // 未超过 limit 则放行并计数
      // 返回放行总数
    }
  tests:
    - input: [[0, 100, 200, 900, 1100], 2, 1000]
      expect: 3
      name: 跨窗口各自计数
    - input: [[0, 1, 2, 3], 2, 1000]
      expect: 2
      name: 同窗口超限被拒
    - input: [[0, 1000, 2000], 1, 1000]
      expect: 3
      name: 每窗口放行一个
    - input: [[], 5, 1000]
      expect: 0
      name: 空请求放行为零
  solution: |-
    function allowedCount(timestamps, limit, windowMs) {
      const win = {};
      let allowed = 0;
      for (const t of timestamps) {
        const key = Math.floor(t / windowMs);
        if (!(key in win)) { win[key] = 0; }
        if (win[key] < limit) { win[key] += 1; allowed += 1; }
      }
      return allowed;
    }
  hint: 窗口号用 Math.floor(t / windowMs) 计算，注意第一个用例中 900 与 1100 属于不同窗口
```
