---
id: arch-lb-client
title: 客户端负载均衡
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 调用方从实例列表中自选节点，省去中间转发一跳
prerequisites: ["arch-registry"]
links:
  - id: arch-registry
    reason: 客户端负载均衡依赖注册中心提供的实例列表
  - id: net-lb
    reason: 与集中式四层七层负载均衡互为对照
  - id: arch-gateway
    reason: 网关是集中式负载均衡在微服务里的常见形态
interview:
  q: 客户端负载均衡与服务端负载均衡的区别？
  points: 服务端 LB 有独立节点（Nginx、LVS）统一转发；客户端 LB 由调用方持有列表自己选节点（以 Ribbon、gRPC 为例）；客户端方案少一跳、去中心化，代价是 SDK 与语言绑定、策略升级困难
sources:
  - name: 牛客网
    url: https://www.nowcoder.com/discuss/353159408542752768
  - name: 腾讯云开发者社区
    url: https://cloud.tencent.com/developer/article/2442037
  - name: OSCHINA
    url: https://my.oschina.net/emacs_7988370/blog/19671927
---

## 生活类比

单位班车与打车软件。集中式负载均衡像单位班车：所有人在固定站点排队，调度员决定谁上哪辆车（Nginx 统一转发）；客户端负载均衡像每人手机里装着打车软件，看着附近的车辆列表自己选一辆（调用方自选实例直连）。

- 类比成立之处：自己选车省去了「先到调度站再分配」的中间环节，正如客户端直连目标实例少一跳转发；车坏了你换个目标再叫，对应剔除故障实例。
- 失效之处：打车软件背后仍有平台统一调度，而真正的客户端 LB 是每个调用方独立决策、没有全局调度者，因此各调用方的选择可能「撞车」，需要靠轮询、加权等策略逼近全局均衡。

## 动画分镜

画面左侧是传统班车路线：人、调度站、车排成一条折线；镜头一转，每人手心浮现一份车辆列表，请求箭头直接从人射向车辆；随后箭头按 1、2、3 的顺序循环点亮，一辆灰色故障车被划掉。

```steps
- title: 集中式转发
  desc: 请求先到 Nginx 等中心节点，再转发给后端实例
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="28" cy="90" r="12" fill="#f87171"/><text x="12" y="126" font-size="12">客户端</text><rect x="100" y="66" width="70" height="48" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="110" y="95" font-size="12">Nginx</text><line x1="40" y1="90" x2="100" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="170" y1="78" x2="235" y2="55" stroke="#6b7280" stroke-width="2"/><line x1="170" y1="102" x2="235" y2="120" stroke="#6b7280" stroke-width="2"/><rect x="235" y="40" width="66" height="30" rx="6" fill="#dcfce7"/><text x="243" y="60" font-size="12">实例 1</text><rect x="235" y="105" width="66" height="30" rx="6" fill="#dcfce7"/><text x="243" y="125" font-size="12">实例 2</text></svg>
- title: 客户端自选
  desc: 调用方从注册中心拿列表，在自己进程里挑节点直连
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="110" height="80" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="30" y="75" font-size="12">调用方进程</text><text x="30" y="98" font-size="12" fill="#6b7280">列表 [.5, .6, .7]</text><text x="30" y="118" font-size="12" fill="#16a34a">本地选节点</text><line x1="130" y1="70" x2="205" y2="55" stroke="#16a34a" stroke-width="2"/><line x1="130" y1="110" x2="205" y2="125" stroke="#16a34a" stroke-width="2"/><rect x="205" y="40" width="80" height="30" rx="6" fill="#dbeafe"/><text x="215" y="60" font-size="12">实例 1</text><rect x="205" y="110" width="80" height="30" rx="6" fill="#dbeafe"/><text x="215" y="130" font-size="12">实例 2</text></svg>
- title: 轮询策略
  desc: 按顺序轮流访问各实例，最简单也最常用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="58" y="85" font-size="12">节点 1</text><rect x="190" y="60" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="208" y="85" font-size="12">节点 2</text><rect x="115" y="115" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="133" y="140" font-size="12">节点 3</text><path d="M 110 70 Q 160 40 190 70" fill="none" stroke="#6b7280" stroke-width="2"/><path d="M 195 100 Q 175 135 185 133" fill="none" stroke="#6b7280" stroke-width="2"/><path d="M 115 135 Q 45 130 52 100" fill="none" stroke="#6b7280" stroke-width="2"/><text x="112" y="35" font-size="12" fill="#374151">轮流分发请求</text></svg>
- title: 权重与健康
  desc: 按权重分流，不健康节点先从列表剔除
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="80" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6" stroke-width="3"/><text x="44" y="87" font-size="12">权重 5</text><rect x="130" y="60" width="80" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="144" y="87" font-size="12">权重 1</text><rect x="230" y="60" width="80" height="44" rx="8" fill="#e5e7eb" stroke="#9ca3af" stroke-dasharray="5 3"/><text x="242" y="87" font-size="12">已剔除</text><text x="48" y="140" font-size="12" fill="#6b7280">按权重分流，坏节点移出列表</text></svg>
- title: 少一跳的收益
  desc: 直连省去中间转发，但没有中心节点统一管控
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="30" font-size="12" fill="#374151">集中式：多一跳转发</text><circle cx="35" cy="55" r="8" fill="#f87171"/><rect x="105" y="45" width="46" height="20" rx="5" fill="#ede9fe"/><rect x="205" y="45" width="60" height="20" rx="5" fill="#dcfce7"/><line x1="43" y1="55" x2="105" y2="55" stroke="#6b7280" stroke-width="2"/><line x1="151" y1="55" x2="205" y2="55" stroke="#6b7280" stroke-width="2"/><text x="20" y="105" font-size="12" fill="#374151">客户端：直连少一跳</text><circle cx="35" cy="135" r="8" fill="#f87171"/><rect x="205" y="125" width="60" height="20" rx="5" fill="#dcfce7"/><line x1="43" y1="135" x2="205" y2="135" stroke="#16a34a" stroke-width="2"/></svg>
```

## 正文讲解

有了注册中心，调用方拿到了一份实例列表，接下来必须回答：这批实例，请求到底发给谁？这就是负载均衡（Load Balancing）要解决的问题，而它有两种截然不同的部署形态。

第一种是集中式（服务端负载均衡）：独立的负载均衡节点（如 Nginx、LVS，或云上的 SLB）站在流量必经之路上，所有请求先到它，由它转发到后端实例。优点是策略集中、语言无关，缺点是那一跳增加了延迟，且中心节点自身要防止成为单点与瓶颈。

第二种是客户端负载均衡：调用方从注册中心获取实例列表后，在自己的进程里用某种策略选一个实例直连（以 Spring Cloud Ribbon、gRPC 的服务发现与负载均衡机制为例）。它少了中间一跳，没有中心瓶颈，但负载均衡逻辑住在客户端 SDK 里——多语言团队要为每种语言维护或接入一套实现，策略升级也要推动所有调用方更新。服务网格（以 Istio 为例）正是为了解决这个矛盾，把负载均衡下沉到与业务进程同生的 Sidecar 代理中，做到语言无关。

策略选择上，轮询（Round Robin）最常用：按顺序平均分配；加权轮询给性能强的实例更多流量；一致性哈希让同一 key 的请求落在同一实例，适合有本地缓存或会话亲和的场景。先想清楚目标——要均匀、要稳定还是要最快，再选策略。

```quiz
- type: multi
  question: 相比 Nginx 这类集中式负载均衡，客户端负载均衡（以 Spring Cloud Ribbon、gRPC 为例）有哪些特点？
  options:
    - 调用方直连目标实例，少了中间转发的一跳，延迟更低
    - 每个调用方独立选节点，没有中心转发节点，天然少一个单点
    - 负载均衡逻辑内嵌在客户端 SDK 里，多语言团队需要各自接入或维护
    - 采用了客户端负载均衡后，实例永远不会过载，无需任何保护机制
  answer: [0, 1, 2]
  explain: |-
    选项一正确：请求不再绕道中心代理，网络路径更短，内网场景收益明显。
    选项二正确：没有统一的转发瓶颈节点，中心故障导致全站不可用的风险被消除，故障影响分散到各调用方。
    选项三正确：策略实现在 SDK 中，Java、Go、Python 各自要维护一套；多语言场景常用服务网格（以 Istio 为例）把 LB 下沉到 Sidecar 来解耦。
    选项四错误：负载均衡只负责分发，实例过载与下游故障仍需限流、熔断等机制保护，两者解决的是不同层面的问题。

- type: scenario
  scenario: |-
    团队的服务横跨 Java、Go、Python 三种语言，都希望使用客户端负载均衡。
    如果每种语言各自实现一遍轮询、加权、剔除逻辑，很快发现三套实现行为不一致、升级困难、排错时无法复现彼此的调度结果。
  question: 下列应对方案中最主流的是？
  options:
    - 接受不一致，各语言维护各语言的那套实现
    - 把负载均衡下沉到统一的基础设施层，如服务网格 Sidecar（以 Istio 为例）
    - 放弃客户端负载均衡，所有调用方硬编码一个固定 IP
    - 只给 Java 服务做负载均衡，其他语言直连列表里的第一个地址
  answer: 1
  explain: |-
    选项一错误：三套实现漂移会让排错与容量评估变得不可信，维护成本持续增长。
    选项二正确：把策略从语言 SDK 中抽出来下沉到基础设施，语言无关、统一升级，这正是服务网格解决多语言治理问题的思路；短期保留各语言 SDK 也可行，但长期主流方向是下沉。
    选项三错误：硬编码单点既没有扩展性也没有可用性，还放弃了负载均衡本身。
    选项四错误：永远打第一个地址会让该实例过载、其余实例闲置，与负载均衡的目标背道而驰。

- type: code
  question: 实现客户端轮询选择健康实例。函数 nextAlive(alive, startIndex)：alive 为布尔数组，表示每个实例是否健康；从下标 startIndex 开始（含）按环形顺序寻找第一个健康的实例，返回其下标；若没有任何健康实例返回 -1。
  entry: nextAlive
  starter: |-
    function nextAlive(alive, startIndex) {
      // alive 形如 [true, false, true]，startIndex 为起始下标
      // 环形顺序寻找第一个健康实例，返回下标；全不健康返回 -1
    }
  tests:
    - input: [[true, false, true], 0]
      expect: 0
      name: 起点即健康
    - input: [[false, true, false], 2]
      expect: 1
      name: 环形绕回命中
    - input: [[false, false], 1]
      expect: -1
      name: 全部不健康
    - input: [[true, true, true], 2]
      expect: 2
      name: 起点本身健康
  solution: |-
    function nextAlive(alive, startIndex) {
      const n = alive.length;
      for (let i = 0; i < n; i++) {
        const idx = (startIndex + i) % n;
        if (alive[idx]) {
          return idx;
        }
      }
      return -1;
    }
  hint: 最多检查 n 个位置，用取模运算实现环形回绕。
```
