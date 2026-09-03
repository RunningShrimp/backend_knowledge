---
id: net-ip-basics
title: IP 地址与子网
module: 01-计算机网络
level: L1
hot2026: false
oneLiner: IP 地址由网络号与主机号组成，子网掩码划定同网段的边界
prerequisites: []
links:
  - id: net-nat
    reason: 私有地址出公网依赖 NAT 改写
  - id: net-routing
    reason: 路由正是按网络号查表转发
interview:
  q: 10.0.0.0/8 表示什么？如何判断两个 IP 是否同网段？
  points: 点分十进制表示 32 位地址；斜线后的数字是网络号位数；掩码按位与后比较网络号；常见私有段有 10/8、172.16/12、192.168/16
sources:
  - name: GitHub·CyC2018/CS-Notes
    url: https://github.com/CyC2018/CS-Notes
  - name: JavaGuide·计算机网络常见面试题总结
    url: https://javaguide.cn/cs-basics/network/other-network-questions.html
  - name: 牛客网·计算机网络基础常考面试题题库
    url: https://www.nowcoder.com/ta/review-network
---

## 生活类比

IP 地址像**收货地址**：「北京市海淀区（网络号）+ 幸福小区 3 号楼 2 单元（主机号）」。同一区内的包裹由本地站点直接派送（同网段主机直接通信），跨区的包裹要经过分拨中心中转（路由器转发）。

类比成立之处：先比对「区」再决定本地送还是中转，正对应「先比网络号再决定是否走路由」。失效之处：城市的边界是行政划定、固定不变，而 IP 的边界由**子网掩码**灵活划定——同一个 IP，在 /24 和 /16 两种掩码下会划进不同的网段；这一点是类比完全带不出来的、最容易出错的地方。

## 动画分镜

画面以一根 32 格的地址条为主角：先按点分十进制切成四段，再被掩码「涂色」分成蓝色网络号与绿色主机号；随后斜线记法 /24 的标签盖上来；两个地址条并排做按位与比对，网络号相同时中间亮起绿灯「同网段」；最后一格铺开三块私有地址段的牌子。

```steps
- title: IPv4 长相
  desc: 32 位二进制按 8 位一组写成四段十进制，每段 0 到 255
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="60" height="34" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="36" y="72" font-size="12">192</text><rect x="86" y="50" width="60" height="34" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="102" y="72" font-size="12">168</text><rect x="152" y="50" width="60" height="34" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="168" y="72" font-size="12">1</text><rect x="218" y="50" width="60" height="34" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="234" y="72" font-size="12">100</text><text x="70" y="120" font-size="12">每段 8 位二进制，共 32 位</text><text x="70" y="145" font-size="12">写成点分十进制便于人读</text></svg>
- title: 子网掩码
  desc: 连续的 1 表示网络号，连续的 0 表示主机号
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="190" height="28" fill="#3b82f6"/><rect x="220" y="45" width="70" height="28" fill="#10b981"/><text x="100" y="64" font-size="12">网络号，全是 1</text><text x="224" y="90" font-size="12">主机号 0</text><text x="30" y="130" font-size="12">掩码 255.255.255.0</text><text x="30" y="152" font-size="12">前 24 位为 1，后 8 位为 0</text></svg>
- title: CIDR 记法
  desc: 斜线后的数字表示网络号位数，/24 即前 24 位
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="200" height="34" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="72" font-size="12">192.168.1.0</text><rect x="232" y="50" width="58" height="34" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="248" y="72" font-size="12">/24</text><text x="30" y="120" font-size="12">/24 表示前 24 位是网络号</text><text x="30" y="145" font-size="12">主机号 8 位，一个网段 254 个可用主机</text></svg>
- title: 同网段判断
  desc: 各自 IP 与掩码按位与，结果相同即同网段
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="35" font-size="12">192.168.1.10 AND 255.255.255.0</text><rect x="20" y="45" width="280" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="40" y="63" font-size="12">192.168.1.0</text><text x="20" y="95" font-size="12">192.168.1.200 AND 255.255.255.0</text><rect x="20" y="105" width="280" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="40" y="123" font-size="12">192.168.1.0</text><text x="80" y="160" font-size="12">网络号相同，判定同网段</text></svg>
- title: 公网与私有
  desc: 私有段只在内部使用，出公网必须经过 NAT 转换
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="28" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="34" y="59" font-size="12">10.0.0.0/8</text><rect x="20" y="78" width="130" height="28" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="34" y="97" font-size="12">172.16.0.0/12</text><rect x="20" y="116" width="130" height="28" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="34" y="135" font-size="12">192.168.0.0/16</text><rect x="190" y="70" width="110" height="40" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="204" y="95" font-size="12">公网地址唯一</text><text x="60" y="165" font-size="12">私有段可任意内网复用</text></svg>
```

## 正文讲解

IP 地址（IPv4）是互联网上的门牌号：32 位二进制数，写成四段 0 到 255 的十进制，比如 192.168.1.100。它不只是「一个号」，而是由两部分组成：**网络号**标识你属于哪个网段，**主机号**标识网段内的具体设备。分界线由**子网掩码**划定——掩码中连续的 1 对应网络号，连续的 0 对应主机号。

为了书写方便，业内用 CIDR 记法把掩码缩成一个斜线数：192.168.1.0/**24** 表示前 24 位是网络号（等价于掩码 255.255.255.0），剩下 8 位是主机号，去掉全 0 的网络地址和全 1 的广播地址，这个网段可容纳 254 台主机。

判断两台设备是否同网段，办法是：**各自把 IP 与掩码做按位与运算，比较结果**。例如掩码 255.255.255.0 时，192.168.1.10 和 192.168.1.200 的网络号都是 192.168.1.0，同网段，可以直接通信；换成掩码 255.255.255.**128**（/25）时，10 落在前半个网段、200 落在后半个网段，就不同网段了——**同一个 IP 在不同掩码下属于不同网段**，这是初学最容易踩的坑。同网段直连，不同网段则要把包交给网关（路由器）转发。

地址还分**公网**与**私有**。三段私有地址（10.0.0.0/8、172.16.0.0/12、192.168.0.0/16）只允许在内部网络使用，任何公司的内网都可以重复用，它们不能直接出现在公网上，出网必须经 NAT 转换；公网地址则由运营商统一分配、全球唯一。IPv4 只有约 43 亿个地址，早就不够用，私有地址加 NAT 正是缓解手段，IPv6 则用 128 位地址从根本上解决。

```quiz
- type: single
  question: 在 /25 掩码（255.255.255.128）下，下列哪一对 IP 属于同一网段？
  options:
    - 192.168.1.100 与 192.168.1.10
    - 192.168.1.100 与 192.168.1.200
    - 192.168.1.1 与 192.168.2.1
    - 10.0.0.1 与 10.0.0.250
  answer: 0
  explain: |-
    /25 表示第 4 段的前 1 位是网络号，主机号 7 位，第 4 段被切成两个网段：0 到 127 与 128 到 255。
    选项 0 正确：100 与 10 都落在 0 到 127 区间，网络号相同，同网段。
    选项 1 错误：100 在前半网段，200 在后半网段，网络号不同。
    选项 2 错误：第三段 1 与 2 已经不同，网络号必然不同。
    选项 3 错误：虽然同为 /25 时 10.0.0.1 在前半、10.0.0.250 在后半，仍属不同网段，这是干扰同结构判断的陷阱。
- type: multi
  question: 下列地址中，属于私有 IPv4 地址段的有哪几个？
  options:
    - 10.1.2.3
    - 172.32.1.1
    - 192.168.50.5
    - 8.8.8.8
  answer: [0, 2]
  explain: |-
    私有地址段共三段：10.0.0.0/8、172.16.0.0/12（即 172.16.0.0 到 172.31.255.255）、192.168.0.0/16。
    选项 0 正确：10 开头整段都是私有地址。
    选项 1 错误：172.32 超出了 172.16 到 172.31 的范围，属于公网地址，这是最典型的边界陷阱。
    选项 2 正确：192.168 开头的整个 /16 都是私有地址。
    选项 3 错误：8.8.8.8 是 Google 的公共 DNS 服务器，公网地址。
```
