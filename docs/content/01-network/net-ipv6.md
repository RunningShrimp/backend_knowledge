---
id: net-ipv6
title: IPv6 过半时代与双栈改造
module: 01-计算机网络
level: L2
hot2026: true
oneLiner: 全球一半流量已走 IPv6，后端要做双栈准备
prerequisites: [net-ip-basics]
links:
  - id: net-nat
    reason: IPv6 缓解了 NAT 的必要性
interview:
  q: IPv6 过半对后端服务意味着什么？
  points: 双栈监听与灰度；日志与风控要处理新地址格式；安全组与防火墙规则补齐
sources:
  - name: APNIC 博客
    url: https://blog.apnic.net/2026/04/28/google-hits-50-ipv6/
  - name: Apple Developer
    url: https://developer.apple.com/news/?id=05042016a
  - name: Internet Society Pulse
    url: https://pulse.internetsociety.org/en/blog/2026/04/18-years-later-ipv6-reaches-majority/
---

## 生活类比

IPv4 像**老城区的门牌号**：当年规划时觉得四段数字足够，如今人口膨胀，只能多家合租一个大院、共用一个大门对外收发（NAT）。IPv6 是**新区规划**：门牌号长到 128 位，每户都有独立产权与自己的大门，不再需要挤在别人屋檐下。

类比成立之处：地址从稀缺到富余，正对应 NAT 从必需品变成可选项。失效之处：搬进新区不代表老城区立刻拆除——过渡期长达数十年，新旧城区必须**道路互通**，这正是「双栈」与 NAT64 这类过渡技术存在的意义；而且新门牌太长，人念不全、系统比对也不能直接按字符串来，得先有统一的展开规则。

## 动画分镜

画面左侧是拥挤的 IPv4 老城：小房子密密麻麻，所有住户共用一扇大门；右侧是宽敞的 IPv6 新区，每栋楼有独立大门。中间一条双车道大桥逐渐点亮，上半车道标着 IPv4、下半车道标着 IPv6，车辆各选其道；最后一格，一辆纯 v6 的车驶入「NAT64 翻译站」后继续驶向对面的 v4 老楼。

```steps
- title: 地址枯竭
  desc: IPv4 约 43 亿个地址早已分配殆尽，靠 NAT 共用出口续命
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="70" height="80" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="28" y="85" font-size="12">43 亿地址</text><text x="28" y="105" font-size="12">已用尽</text><rect x="120" y="55" width="80" height="50" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="132" y="85" font-size="12">NAT 出口</text><rect x="230" y="55" width="70" height="50" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="238" y="85" font-size="12">多设备合用</text><line x1="90" y1="80" x2="118" y2="80" stroke="#6b7280" stroke-width="2"/><line x1="200" y1="80" x2="228" y2="80" stroke="#6b7280" stroke-width="2"/></svg>
- title: 128 位富余
  desc: IPv6 地址 128 位，每台设备都能拥有全球唯一的公网地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="80" height="26" rx="4" fill="#fee2e2" stroke="#ef4444"/><text x="40" y="73" font-size="12">IPv4 32 位</text><rect x="30" y="100" width="270" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="80" y="118" font-size="12">IPv6 128 位</text><text x="30" y="155" font-size="12">地址空间大到给每台设备独立门牌</text></svg>
- title: 过半里程碑
  desc: 2026-03-28 Google 统计 IPv6 用户占比首破 50%，达 50.10%
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="40" y1="140" x2="290" y2="140" stroke="#888"/><rect x="80" y="60" width="70" height="80" fill="#93c5fd"/><text x="92" y="52" font-size="12">IPv6 50.10%</text><rect x="180" y="60" width="70" height="80" fill="#d1d5db"/><text x="188" y="52" font-size="12">IPv4 其余</text><text x="70" y="165" font-size="12">2026-03-28 首次过半</text></svg>
- title: 双栈共存
  desc: 服务同时监听 v4 与 v6，按对端能力选择协议栈
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="20" y="70" width="70" height="40" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="30" y="95" font-size="12">双栈服务</text><rect x="250" y="35" width="60" height="28" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="256" y="53" font-size="12">v6 用户</text><rect x="250" y="115" width="60" height="28" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="256" y="133" font-size="12">v4 用户</text><line x1="90" y1="82" x2="248" y2="50" stroke="#10b981" stroke-width="2" marker-end="url(#a)"/><line x1="90" y1="98" x2="248" y2="128" stroke="#f59e0b" stroke-width="2" marker-end="url(#a)"/><text x="110" y="45" font-size="12">两条栈都监听</text></svg>
- title: NAT64 互通
  desc: 纯 v6 网络访问仅有 v4 的旧站点，靠 NAT64 与 DNS64 翻译
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="15" y="70" width="70" height="40" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="24" y="95" font-size="12">纯 v6 手机</text><rect x="125" y="66" width="76" height="46" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="138" y="85" font-size="12">NAT64</text><text x="140" y="103" font-size="12">翻译站</text><rect x="240" y="70" width="70" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="248" y="95" font-size="12">v4 旧站点</text><line x1="85" y1="90" x2="123" y2="90" stroke="#3b82f6" stroke-width="2"/><line x1="201" y1="90" x2="238" y2="90" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="90" y="45" font-size="12">DNS64 合成 v6 记录</text></svg>
- title: 后端改造
  desc: 双栈监听灰度、日志装得下新地址、X-Forwarded 兼容、安全组补 v6
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="30" width="260" height="26" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="42" y="48" font-size="12">监听双栈，AAAA 记录灰度放量</text><rect x="30" y="66" width="260" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="42" y="84" font-size="12">日志风控支持 IPv6 地址格式</text><rect x="30" y="102" width="260" height="26" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="42" y="120" font-size="12">安全组防火墙补齐 v6 规则</text><text x="60" y="160" font-size="12">少配一条，v6 就是绕过口</text></svg>
```

## 正文讲解

IPv4 只有 32 位、约 43 亿个地址，早已分配殆尽，NAT 是「多设备合用一个门牌」的续命手段。IPv6 把地址扩到 **128 位**，大到能给地球上每台设备分配全球唯一的公网地址，地址稀缺带来的 NAT、端口争用等问题从根上失去必要性。

这个替代进程在 2026 年迎来标志点：**2026-03-28，按 Google 统计，IPv6 用户占比首次越过 50%（50.10%）**，APNIC 与 Internet Society Pulse 先后确认；移动网络中占比更高，IPv6-only 的部署讨论随之升温——Apple 早在 2016 年就要求 App 兼容 IPv6-only 网络。对后端来说，这意味着三件实事。其一，**双栈监听与灰度**：服务要在 IPv4 与 IPv6 上同时提供服务，先配好 AAAA 解析记录，再按比例放量验证。其二，**地址格式渗透进代码**：日志、风控、限流与数据库里存 IP 的字段都要装得下 IPv6——它有压缩写法（`::` 代表连续的 0），做比较前要先展开成规范形式；从 X-Forwarded-For 等请求头取真实客户端 IP 的逻辑也要兼容新格式。其三，**网络策略补齐**：安全组、防火墙、ACL 原来只写了 v4 规则，开启 v6 等于多开一扇门，必须同步配置，否则会出现「v4 拦得住、v6 拦不住」的绕过。

过渡期还要听过一个概念：IPv6-only 网络访问仅有 v4 的旧站点时，靠 **NAT64** 做地址翻译、**DNS64** 合成 AAAA 记录实现互通——理解它，就能看懂移动端「有 v6 却连不上老接口」的一类故障。

```quiz
- type: single
  question: 截至 2026-09，关于 IPv6 的现状，下列说法正确的是？
  options:
    - IPv6 地址 128 位，全球用户占比已于 2026 年 3 月首次过半
    - IPv6 地址 64 位，占比仍不足一成
    - IPv6 已完全取代 IPv4，双栈与过渡技术可以立即淘汰
    - IPv6 只是地址变长，转发与地址规划方式和 v4 完全一样
  answer: 0
  explain: |-
    选项 0 正确：IPv6 地址长度 128 位；2026-03-28 Google 统计的用户占比达 50.10%，首次越过一半，APNIC 等独立渠道亦确认。
    选项 1 错误：IPv6 地址是 128 位而非 64 位，且占比已经过半。
    选项 2 错误：过渡期长达数十年，双栈与 NAT64、DNS64 等过渡技术仍是主流形态。
    选项 3 错误：地址变长带来报文格式、编址规划、地址压缩写法与网络策略的一系列变化，并非只是「长一点的 v4」。
- type: scenario
  scenario: |-
    某服务接入 IPv6：域名新增 AAAA 记录并灰度放量，随后部分移动用户反馈「时通时断」。
    排查发现：网关已开启双栈监听，但服务器安全组规则仍只配置了 IPv4 网段；
    同时风控系统的日志解析脚本遇到新地址格式直接报错，X-Forwarded-For 提取真实 IP 的正则也只认 IPv4。
  question: 下列整改方案哪个最完整？
  options:
    - 补齐 v6 安全组与防火墙规则，升级日志风控与取 IP 逻辑对 IPv6 的兼容，再继续灰度放量
    - 立即删除 AAAA 记录，今后永不启用 IPv6
    - 只给反馈问题的用户发新版客户端，服务端保持不变
    - 把 IPv6 流量按 IPv4 字符串格式直接匹配现有防火墙规则
  answer: 0
  explain: |-
    选项 0 正确：开 v6 却只配 v4 安全组，等于新开一扇没装门的墙；日志风控与新地址格式不兼容会放大故障面。先把双栈相关配置与代码补齐，再灰度放量，是标准路径。
    选项 1 错误：IPv6 占比已过半且持续增长，回避只会把问题留给下一次。
    选项 2 错误：问题出在服务端策略与解析逻辑，客户端更新解决不了安全组缺规则。
    选项 3 错误：IPv6 与 IPv4 地址格式不同，按 v4 格式匹配 v6 流量无法命中，反而造成规则失效。
- type: code
  question: 请实现 IPv6 压缩地址的展开函数，规则见注释。
  entry: expandIPv6
  starter: |-
    // addr 是不含内嵌 IPv4 写法的 IPv6 地址字符串
    // 它可能使用 :: 表示一段或多段连续的 0（最多出现一次），也可能根本不出现
    // 返回完整形式：8 组、每组 4 位十六进制、小写、用冒号分隔
    // 例如 "::1" 展开为 "0000:0000:0000:0000:0000:0000:0000:0001"
    function expandIPv6(addr) {
      // 在这里实现
    }
  tests:
    - input: ["2001:db8::8a2e:370:7334"]
      expect: "2001:0db8:0000:0000:0000:8a2e:0370:7334"
      name: 展开双冒号
    - input: ["::1"]
      expect: "0000:0000:0000:0000:0000:0000:0000:0001"
      name: 环回地址
    - input: ["fe80::1"]
      expect: "fe80:0000:0000:0000:0000:0000:0000:0001"
      name: 链路本地地址
    - input: ["2001:db8:0:0:0:0:2:1"]
      expect: "2001:0db8:0000:0000:0000:0000:0002:0001"
      name: 无双冒号补零
    - input: ["::"]
      expect: "0000:0000:0000:0000:0000:0000:0000:0000"
      name: 全零地址
  solution: |-
    function expandIPv6(addr) {
      const parts = addr.split("::");
      const head = parts[0] === "" ? [] : parts[0].split(":");
      const tail = parts.length > 1 ? (parts[1] === "" ? [] : parts[1].split(":")) : [];
      const missing = 8 - head.length - tail.length;
      const groups = [];
      for (let i = 0; i < head.length; i++) groups.push(head[i]);
      for (let i = 0; i < missing; i++) groups.push("0");
      for (let i = 0; i < tail.length; i++) groups.push(tail[i]);
      let out = "";
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i].padStart(4, "0");
        out = i === 0 ? g : out + ":" + g;
      }
      return out;
    }
  hint: 先按双冒号切成前后两段算出缺几组 0，再逐组 padStart 补齐 4 位后用冒号拼接
```
