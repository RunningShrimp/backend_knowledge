---
id: net-cdn
title: CDN 内容分发网络
module: 01-计算机网络
level: L2
hot2026: false
oneLiner: 把内容提前铺到离用户最近的边缘节点，命中就近返回，未命中回源
prerequisites: [net-dns, net-http-basics]
links:
  - id: net-dns
    reason: CDN 的就近调度依赖智能 DNS 解析
  - id: net-http-basics
    reason: 边缘节点本质是带缓存的 HTTP 服务
  - id: cache-why
    reason: CDN 就是缓存思想在内容分发上的落地
interview:
  q: CDN 的加速原理是什么？缓存未命中怎么办？
  points: 静态资源复制到各地边缘节点；智能 DNS 把用户解析到就近节点；命中直接返回，未命中回源站取回并缓存；靠 TTL 与主动刷新控制新鲜度；预热可提前铺热资源
sources:
  - name: 稀土掘金·CDN 的实现原理
    url: https://juejin.cn/post/7332836966353092623
  - name: JavaGuide 面试突击版·高性能系统面试题总结
    url: https://interview.javaguide.cn/high-performance/high-performance-system-interview-questions.html
  - name: 稀土掘金·正向代理、反向代理和 CDN 的区别
    url: https://juejin.cn/post/6844903800365383687
---

## 生活类比

CDN 像**总仓与连锁便利店**体系。源站是总仓，边缘节点是开到你小区门口的便利店。热销商品（热门静态资源）提前铺货到各门店（缓存分发），顾客下楼就能买（就近命中）；门店缺货时向总仓调一件回来上架，顺便留给下一个顾客（回源并缓存）。

类比成立之处：就近取货省时间、总仓压力被分摊，正对应 CDN 降低延迟、保护源站。失效之处：便利店各店定价可能不同，而 CDN 各节点的内容**必须与源站一致**——靠 TTL 过期与主动刷新保证新鲜；而且 CDN 不铺「动态计算的结果」，实时生成的个性化内容通常还是要回源。

## 动画分镜

画面是一张简化地图：左侧源站大楼，右侧散布三个边缘节点小屋与一个用户小人。分步依次演示：用户直连源站的长箭头被划掉；资源小方块铺进各节点；智能 DNS 站牌把用户指向最近节点；绿色短箭头秒回；未命中时节点向源站发虚线补给；最后「刷新」刷子扫过节点旧资源。

```steps
- title: 源站太远
  desc: 所有用户直连中心源站，远距离往返延迟高且易打挂
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#ef4444"/></marker></defs><circle cx="40" cy="90" r="14" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="120" font-size="12">南方用户</text><rect x="240" y="70" width="70" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="252" y="95" font-size="12">源站</text><line x1="54" y1="90" x2="236" y2="90" stroke="#ef4444" stroke-width="2" marker-end="url(#a)"/><text x="90" y="70" font-size="12">跨省往返，慢且挤</text></svg>
- title: 铺货边缘
  desc: 静态资源复制到分布各地的边缘节点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="240" y="70" width="66" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="252" y="95" font-size="12">源站</text><rect x="30" y="40" width="70" height="30" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="40" y="60" font-size="12">华北节点</text><rect x="30" y="130" width="70" height="30" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="40" y="150" font-size="12">华南节点</text><rect x="140" y="85" width="70" height="30" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="150" y="105" font-size="12">华东节点</text><line x1="238" y1="90" x2="86" y2="55" stroke="#9ca3af" stroke-width="2" stroke-dasharray="4,3"/><line x1="238" y1="90" x2="102" y2="145" stroke="#9ca3af" stroke-width="2" stroke-dasharray="4,3"/><line x1="238" y1="90" x2="212" y2="100" stroke="#9ca3af" stroke-width="2" stroke-dasharray="4,3"/><text x="70" y="30" font-size="12">提前复制副本</text></svg>
- title: DNS 调度
  desc: 智能 DNS 按用户来源返回就近节点的 IP
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><circle cx="40" cy="90" r="14" fill="#dbeafe" stroke="#3b82f6"/><text x="20" y="120" font-size="12">南方用户</text><ellipse cx="160" cy="90" rx="52" ry="26" fill="#fef3c7" stroke="#f59e0b"/><text x="128" y="95" font-size="12">智能 DNS</text><rect x="240" y="70" width="70" height="40" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="248" y="95" font-size="12">华南节点</text><line x1="54" y1="82" x2="106" y2="82" stroke="#3b82f6" stroke-width="2"/><text x="46" y="60" font-size="12">cdn.com 在哪</text><line x1="212" y1="98" x2="54" y2="98" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="60" y="140" font-size="12">回答，华南节点 IP</text></svg>
- title: 命中返回
  desc: 节点已有副本，就近直接交付，延迟大幅降低
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><circle cx="50" cy="90" r="14" fill="#dbeafe" stroke="#3b82f6"/><text x="30" y="120" font-size="12">用户</text><rect x="190" y="65" width="80" height="44" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="200" y="85" font-size="12">边缘节点</text><rect x="206" y="92" width="48" height="12" fill="#86efac"/><text x="200" y="122" font-size="12">已有副本</text><line x1="188" y1="88" x2="66" y2="88" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="86" y="70" font-size="12">就近秒回</text></svg>
- title: 未命中回源
  desc: 节点没有时向源站取一份，交付用户并留在本地缓存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#f59e0b"/></marker></defs><rect x="20" y="70" width="76" height="40" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="30" y="95" font-size="12">边缘节点</text><rect x="230" y="70" width="76" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="250" y="95" font-size="12">源站</text><line x1="96" y1="90" x2="228" y2="90" stroke="#f59e0b" stroke-width="2" marker-end="url(#a)"/><text x="110" y="70" font-size="12">本地没有，回源取</text><text x="50" y="140" font-size="12">取回后缓存，下一个用户即命中</text></svg>
- title: 刷新与 TTL
  desc: 副本按 TTL 过期，更新内容可主动刷新或预热
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="110" height="60" rx="8" fill="#dcfce7" stroke="#10b981"/><text x="46" y="82" font-size="12">边缘节点缓存</text><text x="46" y="102" font-size="12">旧版本 v1</text><rect x="200" y="70" width="46" height="30" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="206" y="90" font-size="12">刷子</text><line x1="198" y1="85" x2="144" y2="85" stroke="#f59e0b" stroke-width="2"/><text x="30" y="145" font-size="12">TTL 到期自动回源，也可手动刷新</text><text x="30" y="165" font-size="12">大促前常预热热门资源</text></svg>
```

## 正文讲解

一个中心机房的源站服务全国用户，必然面临两个问题：**远**（跨省甚至跨国的往返延迟）与**挤**（所有请求压到一个出口）。CDN（Content Delivery Network，内容分发网络）的解法是把「内容」搬到用户身边：把图片、视频、JS、CSS 这类静态资源复制到分布各地的**边缘节点**，用户从最近的节点拿数据。

用户是怎么被送到最近节点的？靠上一课的 DNS。网站把域名 CNAME 到 CDN 的调度域名，用户解析时，**智能 DNS** 根据来源 IP 判断地理位置与运营商，返回就近节点的 IP。此后每个请求都由边缘节点处理：**命中**（节点已有副本）就直接返回，速度接近本地访问；**未命中**则由节点向源站取一份，边返回边缓存，让后来的用户命中。源站从此只需面对少量回源请求，压力被几百个节点分摊。

缓存带来的新问题是**新鲜度**：节点上的副本怎么知道源站更新了？两个机制配合。一是资源带 Cache-Control 或 Expires，**TTL 到期自动回源**重新校验；二是**主动刷新**（Purge），发布新版后立刻删除指定 URL 的缓存。工程上更稳的做法是**给文件名加内容哈希**（如 app.a3f9.js），内容一变 URL 就变，天然避开旧缓存，再把不变的部分设超长 TTL。

衡量 CDN 效果的核心指标是**命中率**：命中率越高，回源越少，延迟越低、源站越安全。这也解释了为什么 CDN 最适合「读多写少」的静态内容——动态接口、实时个性化数据没法提前铺货，通常仍然回源处理。

```quiz
- type: single
  question: CDN 让用户访问变快的主要手段是什么？
  options:
    - 把资源副本放到离用户更近的边缘节点，就近返回
    - 提高源站服务器的 CPU 性能
    - 压缩用户上传到服务器的数据
    - 提醒用户升级更贵的宽带套餐
  answer: 0
  explain: |-
    选项 0 正确：CDN 的本质是内容的空间换时间，副本靠近用户后往返距离大幅缩短，延迟显著下降。
    选项 1 错误：瓶颈在传输距离与链路，不在源站算力，提高 CPU 不改变远程往返的物理延迟。
    选项 2 错误：CDN 优化的是「下行静态资源分发」，压缩用户上传内容既不是 CDN 的职责也解决不了距离问题。
    选项 3 错误：宽带提速只改善用户接入的最后一公里，跨网长途延迟依旧，与 CDN 的思路无关。
- type: scenario
  scenario: |-
    前端发布新版后，JS 文件内容已更新，但仍有部分用户反馈页面行为是旧版本。
    经排查，源站文件确实已替换，CDN 域名配置未变。
  question: 最可能的原因与稳妥的解决组合是哪一个？
  options:
    - 边缘节点旧缓存未过期，应刷新缓存，并改用带内容哈希的文件名让 URL 随版本变化
    - 说明用户浏览器彻底损坏，应建议重装系统
    - 说明源站数据库宕机，应重启数据库
    - 应把所有资源 TTL 设为 0 并永久关闭一切缓存
  answer: 0
  explain: |-
    选项 0 正确：文件 URL 未变而内容已换，节点按 TTL 继续提供旧副本是缓存的正常行为；短期用刷新清掉旧缓存，长期用哈希文件名让每次发布生成新 URL，配合超长 TTL 兼顾新鲜与命中。
    选项 1 错误：与浏览器完好与否无关，其他未受影响用户与响应头都能佐证是缓存层问题。
    选项 2 错误：静态 JS 通常不查数据库，且源站文件已确认替换成功，数据库状态与本问题无关。
    选项 3 错误：TTL 全设为 0 会让几乎每个请求都回源，命中率归零，源站压力与成本暴涨，等于放弃 CDN 的核心价值。
- type: code
  question: 请模拟边缘节点的命中与回源过程，统计回源次数，规则见注释。
  entry: originFetches
  starter: |-
    // requests 是按时间顺序到达的资源名数组，如 ["a", "b", "a"]
    // cache 是节点初始已缓存的资源名数组
    // 逐个处理请求，资源已在缓存中则命中，不产生回源
    // 未命中则回源一次，同时把该资源加入缓存（已在缓存中的不重复添加）
    // 返回总回源次数
    function originFetches(requests, cache) {
      // 在这里实现
    }
  tests:
    - input:
        - ["a", "b", "a"]
        - ["a"]
      expect: 1
      name: 仅 b 回源
    - input:
        - ["a", "b", "c"]
        - []
      expect: 3
      name: 冷缓存全回源
    - input:
        - []
        - ["a"]
      expect: 0
      name: 无请求
    - input:
        - ["x", "x", "x"]
        - []
      expect: 1
      name: 首次回源后命中
    - input:
        - ["a", "b", "a", "b"]
        - ["b"]
      expect: 1
      name: 预热发挥价值
  solution: |-
    function originFetches(requests, cache) {
      const set = new Set(cache);
      let count = 0;
      for (let i = 0; i < requests.length; i++) {
        const r = requests[i];
        if (!set.has(r)) {
          count = count + 1;
          set.add(r);
        }
      }
      return count;
    }
  hint: 用 Set 表示缓存集合，遍历请求时只在未命中时计数并加入集合
```
