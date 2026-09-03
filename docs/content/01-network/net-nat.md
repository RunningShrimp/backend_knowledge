---
id: net-nat
title: NAT：内网如何访问公网
module: 01-计算机网络
level: L1
hot2026: false
oneLiner: 出口设备改写地址与端口并记账，让内网多设备共享一个公网 IP
prerequisites: [net-ip-basics]
links:
  - id: net-ip-basics
    reason: 私有地址与公网地址的划分是 NAT 存在的前提
  - id: net-lb
    reason: NAT 与负载均衡都在改写地址，方向与目的不同
interview:
  q: NAT 的工作原理是什么？有什么局限？
  points: 出方向改写源 IP 与端口并记录映射；回程按表还原；节省 IPv4 公网地址并隐藏内网结构；默认外网无法主动访问内网设备，需端口映射；对 P2P 穿透不友好
sources:
  - name: 稀土掘金·一文带你掌握计算机网络常见面试题
    url: https://juejin.cn/post/7644781814766927923
  - name: GitHub·CyC2018/CS-Notes
    url: https://github.com/CyC2018/CS-Notes
  - name: 牛客网·计算机网络基础常考面试题题库
    url: https://www.nowcoder.com/ta/review-network
---

## 生活类比

NAT 像**公司前台代收发快递**。全公司寄件时，包裹上都写「XX 大厦前台收（唯一的公网地址）+ 各自的分机号（端口）」；前台有一本登记簿，记着每个分机号对应哪个工位（NAT 映射表）；回件到了，前台按登记簿分发给对应工位。

类比成立之处：全公司共用一个对外地址，靠分机号区分内部不同的人，正对应多台设备共享一个公网 IP、靠端口区分会话；登记簿对应 NAT 映射表。失效之处：前台可以**主动**给任何人寄件，而 NAT 默认是「只能内网先发起」——外面的人不知道分机号就寄不进来，除非提前做过「端口映射」登记。

## 动画分镜

画面为一张内网（三个小设备）到公网（云朵与目标服务器）的拓扑图：第一步内网设备依次亮起；第二步报文流到出口路由器，源地址标签被替换为公网 IP 与新端口；第三步路由器旁展开一张映射表；第四步绿色回程箭头按表还原地址；第五步一个从公网直接指向内网设备的红色箭头被门挡住。

```steps
- title: 内网设备们
  desc: 多台设备使用私有地址，无法直接被公网寻址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="35" width="90" height="30" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="55" font-size="12">192.168.1.10</text><rect x="20" y="78" width="90" height="30" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="98" font-size="12">192.168.1.11</text><rect x="20" y="121" width="90" height="30" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="141" font-size="12">192.168.1.12</text><text x="130" y="95" font-size="12">私有地址内网随便用</text><text x="130" y="120" font-size="12">公网不认识这些地址</text></svg>
- title: 出口改写
  desc: 路由器把源地址换成本机公网 IP 并分配新端口
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="10" y="70" width="76" height="36" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="20" y="93" font-size="12">内网设备</text><rect x="120" y="66" width="80" height="44" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="128" y="85" font-size="12">NAT 路由器</text><text x="124" y="102" font-size="12">改写地址</text><rect x="234" y="70" width="76" height="36" rx="18" fill="#fef3c7" stroke="#f59e0b"/><text x="244" y="93" font-size="12">公网目标</text><line x1="86" y1="88" x2="118" y2="88" stroke="#3b82f6" stroke-width="2"/><line x1="200" y1="88" x2="232" y2="88" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="96" y="45" font-size="12">源变为 203.0.113.7 的 40001 端口</text></svg>
- title: 记录映射
  desc: 映射表记下内网地址端口与外部端口的对应关系
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="40" y="30" font-size="12">NAT 映射表</text><rect x="40" y="42" width="240" height="26" fill="#dbeafe" stroke="#3b82f6"/><text x="52" y="60" font-size="12">内网地址 对应 外部端口</text><rect x="40" y="68" width="240" height="26" fill="#f9fafb" stroke="#9ca3af"/><text x="52" y="86" font-size="12">192.168.1.10 的 5555 对应 40001</text><rect x="40" y="94" width="240" height="26" fill="#f9fafb" stroke="#9ca3af"/><text x="52" y="112" font-size="12">192.168.1.11 的 5555 对应 40002</text><text x="40" y="150" font-size="12">同一内网端口靠不同外部端口区分</text></svg>
- title: 回程还原
  desc: 响应按映射表把目的地址改回内网设备的地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><rect x="10" y="70" width="76" height="36" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="20" y="93" font-size="12">内网设备</text><rect x="120" y="66" width="80" height="44" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="130" y="93" font-size="12">NAT 查表</text><rect x="234" y="70" width="76" height="36" rx="18" fill="#fef3c7" stroke="#f59e0b"/><text x="244" y="93" font-size="12">公网来源</text><line x1="232" y1="88" x2="202" y2="88" stroke="#10b981" stroke-width="2"/><line x1="118" y1="88" x2="88" y2="88" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="90" y="140" font-size="12">目的地 40001 还原为 192.168.1.10</text></svg>
- title: 反向不通
  desc: 表中没有对应记录时，外网无法主动访问内网设备
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="76" height="36" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="30" y="93" font-size="12">内网设备</text><rect x="122" y="66" width="76" height="44" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="132" y="93" font-size="12">NAT 路由器</text><rect x="234" y="70" width="76" height="36" rx="18" fill="#fef3c7" stroke="#f59e0b"/><text x="246" y="93" font-size="12">外网主机</text><line x1="232" y1="88" x2="200" y2="88" stroke="#ef4444" stroke-width="2"/><text x="150" y="140" font-size="12">无映射记录，直接拒绝</text><text x="110" y="45" font-size="12">想被访问需端口映射</text></svg>
```

## 正文讲解

家里三台设备同时上网，运营商却只给了你一个公网 IP，为什么大家都能刷视频？答案是 **NAT**（Network Address Translation，网络地址转换）。

回忆上一课：内网设备用的是私有地址，公网路由器根本不认识。于是当内网设备的报文到达出口路由器时，路由器把报文的**源地址改写**成自己的公网 IP，并分配一个空闲端口（比如 192.168.1.10 的 5555 端口变成 203.0.113.7 的 40001 端口），同时在**NAT 映射表**里记一笔。另一台设备 192.168.1.11 的同号端口会被分配成 40002——**靠端口号区分同一公网 IP 后面的不同设备与会话**，这种最常见的形式叫 NAPT。服务器的响应回到 40001 端口时，路由器查表把目的地址还原成 192.168.1.10 的 5555，送回原设备。整个过程对通信双方大多无感。

NAT 的价值一目了然：几百台设备共享一个公网 IPv4，极大缓解了地址枯竭；同时内网结构对外不可见，附带了一层隔离作用。代价与局限也很清楚。其一，**外网无法主动进来**——映射表由内网发起的会话创建，没有记录的入向报文会被丢弃，想对外提供服务必须手工配置端口映射（这恰是「路由器后台设置端口转发」在做的事）。其二，对 P2P 类应用不友好，两边都在 NAT 后时需要打洞等穿透技术。其三，路由器要改写每个报文并维护表项，有一定性能开销；表项有超时时间，长连接空闲过久可能被中断。

理解 NAT 还有一个好处：后续学负载均衡时会发现，四层 LB 的转发本质上也是一次「有预谋的地址改写」，只是方向和目的不同。

```quiz
- type: single
  question: 多台内网设备共享同一个公网 IP 上网时，NAT 设备靠什么区分不同设备的不同会话？
  options:
    - 端口号
    - MAC 地址
    - 报文正文内容
    - TTL 字段值
  answer: 0
  explain: |-
    选项 0 正确：NAPT 会为每个内网会话分配不同的公网端口，映射表用「内部地址加端口」对应「公网地址加端口」，端口号是区分会话的关键。
    选项 1 错误：MAC 地址只在同一链路内有效，报文一旦经过路由跳转，源 MAC 早已更换，无法用于跨公网区分。
    选项 2 错误：NAT 工作在网络层与传输层，不解析报文正文，而且加密报文的正文根本不可读。
    选项 3 错误：TTL 用于防环的逐跳递减，与区分会话无关。
- type: multi
  question: 关于 NAT，下列说法正确的有哪些？
  options:
    - 多台内网设备可以共享一个公网 IPv4 地址上网
    - 出方向的报文源 IP 会被改写为出口的公网地址
    - 默认情况下外网主机无法主动发起访问内网设备
    - NAT 会对报文内容进行加密以保护隐私
  answer: [0, 1, 2]
  explain: |-
    选项 0 正确：共享公网地址正是 NAT 最核心的价值，缓解了 IPv4 地址枯竭。
    选项 1 正确：出方向把私有源地址替换为公网地址（常连同端口一起改），回程再按映射表还原。
    选项 2 正确：映射表由内网发起的流量创建，没有记录的入向连接会被丢弃；要对外提供服务需手工端口映射。
    选项 3 错误：NAT 只改写地址与端口，不做任何加密；加密是 TLS 等安全协议的职责。
```
