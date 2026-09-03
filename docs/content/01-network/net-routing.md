---
id: net-routing
title: 路由与转发
module: 01-计算机网络
level: L2
hot2026: false
oneLiner: 路由器按最长前缀匹配查表逐跳转发，TTL 递减防止数据包绕圈
prerequisites: [net-ip-basics]
links:
  - id: net-ip-basics
    reason: 网络号与 CIDR 是读懂路由表的前提
  - id: net-lb
    reason: 负载均衡也是一种按策略选路的转发设备
interview:
  q: 路由器是如何决定把数据包转发到哪里的？
  points: 路由表记录目的网段与下一跳；多条命中时按最长前缀匹配选最具体的；无匹配走默认路由 0.0.0.0/0；路由可静态配置或由 RIP、OSPF、BGP 动态学习；转发时 TTL 减一并改写链路层地址
sources:
  - name: GitHub·CyC2018/CS-Notes
    url: https://github.com/CyC2018/CS-Notes
  - name: 牛客网·计算机网络基础常考面试题题库
    url: https://www.nowcoder.com/ta/review-network
  - name: 稀土掘金·一文带你掌握计算机网络常见面试题
    url: https://juejin.cn/post/7644781814766927923
---

## 生活类比

路由像**高速公路的指示牌**。在每个立交桥（路由器）上，你不需要一份全程导航，只需要看到「北京方向，下一出口」这样的提示，就能一段一段挪到目的地。每个牌子的「北京方向」对应路由表里的目的网段，「下一出口」对应下一跳。

类比成立之处：逐跳决策、每跳只看当下这块牌子，正对应路由器只依据目的网段选下一跳。失效之处：高速指示牌是人工固定死的，而互联网的路由会**自动学习与更新**——动态路由协议让相邻路由器互相通报路况，链路断了自动改道；此外路由器看的是目的 IP 网段，不看「车牌」，也不保证两台路由器对「路况」的认知永远一致。

## 动画分镜

画面中央立着一台路由器（大方盒），左右各一串接口。第一步一个带目的地标签的数据包从左侧滚入；第二步路由器头顶展开一张路由表；第三步表中两行同时高亮、最长的那行胜出；第四步仅剩默认路由一行亮起兜底；第五步包从右侧接口弹出，头顶的 TTL 数字从 64 翻成 63。

```steps
- title: 包到达路由器
  desc: 路由器取出目的 IP，准备查表决定下一跳
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="110" y="70" width="100" height="50" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="126" y="100" font-size="12">路由器</text><rect x="10" y="78" width="70" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="20" y="100" font-size="12">数据包</text><line x1="80" y1="95" x2="108" y2="95" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="60" y="50" font-size="12">目的 IP 192.168.1.5</text></svg>
- title: 查路由表
  desc: 表中每行是目的网段与下一跳的对应关系
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="30" y="28" font-size="12">路由表</text><rect x="30" y="40" width="260" height="26" fill="#dbeafe" stroke="#3b82f6"/><text x="42" y="58" font-size="12">目的网段 对应 下一跳</text><rect x="30" y="66" width="260" height="24" fill="#f9fafb" stroke="#9ca3af"/><text x="42" y="83" font-size="12">192.168.1.0/24 下一跳 直连</text><rect x="30" y="90" width="260" height="24" fill="#f9fafb" stroke="#9ca3af"/><text x="42" y="107" font-size="12">192.168.0.0/16 下一跳 R1</text><rect x="30" y="114" width="260" height="24" fill="#f9fafb" stroke="#9ca3af"/><text x="42" y="131" font-size="12">0.0.0.0/0 下一跳 网关 G</text></svg>
- title: 最长前缀匹配
  desc: 多条路由都命中时，选掩码最长最具体的那条
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="30" font-size="12">目的 192.168.1.5 同时命中两行</text><rect x="20" y="44" width="280" height="26" fill="#dcfce7" stroke="#10b981"/><text x="32" y="62" font-size="12">192.168.1.0/24 直连，更具体，胜出</text><rect x="20" y="76" width="280" height="26" fill="#f3f4f6" stroke="#9ca3af"/><text x="32" y="94" font-size="12">192.168.0.0/16 R1，较笼统，落选</text><text x="20" y="130" font-size="12">掩码越长越具体，优先级越高</text></svg>
- title: 默认路由兜底
  desc: 谁都不匹配时交给 0.0.0.0/0，即默认网关
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="110" y="70" width="100" height="46" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="126" y="90" font-size="12">路由器</text><rect x="118" y="96" width="84" height="18" fill="#fef3c7" stroke="#f59e0b"/><text x="120" y="110" font-size="12">命中 0.0.0.0/0</text><rect x="240" y="74" width="70" height="38" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="248" y="98" font-size="12">默认网关</text><line x1="212" y1="93" x2="238" y2="93" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="30" y="150" font-size="12">家里的流量最终都走运营商网关</text></svg>
- title: 转发与 TTL
  desc: TTL 减一防环，链路层地址改写为下一跳的 MAC
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="20" y="70" width="80" height="40" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="34" y="95" font-size="12">路由器 A</text><rect x="220" y="70" width="80" height="40" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="234" y="95" font-size="12">路由器 B</text><circle cx="130" cy="55" r="16" fill="#dbeafe" stroke="#3b82f6"/><text x="118" y="60" font-size="12">64</text><circle cx="190" cy="55" r="16" fill="#dcfce7" stroke="#10b981"/><text x="178" y="60" font-size="12">63</text><line x1="100" y1="90" x2="218" y2="90" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="86" y="140" font-size="12">TTL 每过一台路由器减一，到 0 丢弃</text></svg>
```

## 正文讲解

数据包怎么从你的电脑走到大洋彼岸的服务器？答案是**逐跳路由**：没有谁掌握全程，每台路由器只做一件事——查表，决定把包交给哪个邻居。

每台路由器维护一张**路由表**，每行写着「目的网段 → 下一跳」。收到包后，取出目的 IP 逐行比对：包的网络号落在哪一行的网段里，就交给那一行指定的下一跳。麻烦在于常有**多行同时命中**——192.168.1.5 既匹配 192.168.1.0/24 也匹配 192.168.0.0/16。规则是**最长前缀匹配**：掩码越长、网段越具体，优先级越高，这保证流量优先走最精确的路径。若所有行都不匹配，则交给**默认路由**（0.0.0.0/0）——家庭路由器上「默认网关」指的正是它，所有去向不明的流量最终都涌向运营商。

路由表从哪来？两条途径：**静态路由**由管理员手工配置，简单可控但不会适应变化；**动态路由**由协议自动学习——RIP 按跳数选路、适合小网，OSPF 在一个自治域内基于链路状态快速收敛，BGP 则连接互联网上的不同自治域、是整个互联网的粘合剂。大型机房网络里，交换机间的路径几乎全靠动态协议维护。

转发时还有两个细节：**TTL**（存活时间）每经过一台路由器减 1，减到 0 就丢弃并回送超时通知，防止配置错误导致数据包在环路里永生；IP 地址端到端不变，但**链路层地址（MAC）每一跳都要改写**为下一跳的地址——所以抓包看到的源 MAC 永远是最近一跳的。「 tracert 命令」探测中间节点，利用的正是 TTL 逐跳减一的机制。

```quiz
- type: single
  question: 一个目的 IP 同时命中路由表中多条路由时，路由器按什么原则选择？
  options:
    - 选掩码最长、网段最具体的那条
    - 随机挑一条命中项
    - 选最先配置进表里的那条
    - 选剩余跳数最多的那条
  answer: 0
  explain: |-
    选项 0 正确：最长前缀匹配是路由选择的核心原则，越具体（掩码越长）的网段优先级越高，确保专网专用、细路优先。
    选项 1 错误：路由决策必须确定且可预期，随机选路会导致流量路径不可控。
    选项 2 错误：配置顺序不决定优先级，条目很宽但配得早也会让位于更具体的新条目。
    选项 3 错误：路由表条目里没有「剩余跳数最多」这个字段，跳数只出现在部分动态协议的度量计算中，且是越少越好。
- type: scenario
  scenario: |-
    用户反馈访问某外网服务超时。本机 ping 网关正常，访问其他网站正常。
    在本机执行路由追踪，发现前两跳正常显示，之后全部是星号超时。
  question: 结合转发机制判断，下列分析哪个最合理？
  options:
    - 某一跳之后的路径缺失路由或被防火墙拦下，数据包没能到达目的地
    - 一定是本机 IP 地址配置错误
    - 一定是 DNS 解析失败
    - 一定是目的服务器 CPU 过载
  answer: 0
  explain: |-
    选项 0 正确：前两跳正常说明本机与出口工作正常；中途开始全星号，常见于该跳之后无回程路由、或沿途设备丢弃探测包，数据包要么到不了终点、要么回包回不来。
    选项 1 错误：本机 IP 配错时连网关都 ping 不通，与本例「网关正常、其他网站正常」矛盾。
    选项 2 错误：DNS 失败会卡在「域名解析不出 IP」，表现为立即报错，而不是路由追踪到中途才超时；且其他网站访问正常说明 DNS 没问题。
    选项 3 错误：服务器 CPU 过载会造成响应慢，通常能通；全星号更像网络层路径问题而非负载问题。
- type: code
  question: 请实现简化版的最长前缀匹配函数，规则见注释。
  entry: longestPrefixMatch
  starter: |-
    // ip 是形如 "192.168.1.5" 的目标地址字符串
    // routes 是前缀字符串数组，如 "192.168." 或 "10."
    // 若 ip 以某个前缀开头，则该条路由命中
    // 多条命中时返回前缀最长的那条
    // 没有任何命中时返回 "default"
    function longestPrefixMatch(ip, routes) {
      // 在这里实现
    }
  tests:
    - input:
        - "192.168.1.5"
        - ["192.168.", "192.168.1.", "10."]
      expect: "192.168.1."
      name: 最具体前缀胜出
    - input:
        - "10.2.3.4"
        - ["192.168.", "192.168.1.", "10."]
      expect: "10."
      name: 唯一命中
    - input:
        - "8.8.8.8"
        - ["192.168.", "10."]
      expect: "default"
      name: 全不命中走默认
    - input:
        - "192.168.1.5"
        - ["192.168.1.", "192.168."]
      expect: "192.168.1."
      name: 与顺序无关
    - input:
        - "172.16.0.9"
        - []
      expect: "default"
      name: 空路由表
  solution: |-
    function longestPrefixMatch(ip, routes) {
      let best = "";
      for (let i = 0; i < routes.length; i++) {
        const r = routes[i];
        if (ip.startsWith(r) && r.length > best.length) {
          best = r;
        }
      }
      if (best === "") {
        return "default";
      }
      return best;
    }
  hint: 用字符串长度比较前缀长短，先设空串为最优解，最后按空串判断是否返回 default
```
