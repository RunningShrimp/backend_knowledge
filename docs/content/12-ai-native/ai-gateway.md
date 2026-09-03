---
id: ai-gateway
title: AI 网关与多模型路由
module: 12-AI原生后端与2026趋势
level: L3
hot2026: true
oneLiner: 大模型流量的统一入口：协议转换、路由降级、计费与安全
prerequisites: [arch-gateway, ai-llm-stream]
links:
  - id: arch-gateway
    reason: 传统 API 网关的鉴权限流是 AI 网关的能力底座
  - id: ai-token-quota
    reason: 按 Token 的计费与限流由网关统一落地
  - id: ai-semantic-cache
    reason: 语义缓存常作为网关的内置降本层
interview:
  q: 设计一个支持多模型的 AI 网关，你会考虑哪些能力？
  points: 统一协议转换屏蔽各家厂商 API 差异，流式 SSE 必须逐块透传不缓冲；模型级 Fallback 按能力档次分级降级；路由按成本、延迟、负载与灰度规则决策；Token 维度限流与租户配额、usage 对账计费；语义缓存与内容安全过滤下沉到网关；全链路可观测与成本归因；网关自身无状态水平扩展避免成为瓶颈。截至 2026-09 Higress 等开源 AI 网关已支持上百个模型的统一接入
sources:
  - name: Higress 官方文档·多模型代理
    url: https://higress.ai/docs/ai/scene-guide/multi-proxy/
  - name: Higress 博客·AI Gateway 分析 OpenRouter 对比
    url: https://higress.ai/blog/higress-gvr7dx_awbbpb_hi9x7swfqgq1nqn2/
  - name: 支流科技·AI 网关能力对比
    url: https://www.apiseven.com/ai-gateway-comparison
  - name: InfoQ·中国软件技术发展洞察和趋势预测研究报告 2026
    url: https://www.infoq.cn/minibook/p1vg8jZCDe63u4WFq9NL
---

## 生活类比

机场的联合值机岛。旅客（业务方）只说「我要飞」（要调大模型），不关心执飞的是哪家航司（哪家模型供应商）；值机岛统一办票选座（协议转换），航班取消自动帮你改签同档其他航班（Fallback 降级），常旅客按飞行里程累计积分（Token 计费配额），超重行李收费、违禁品过不了安检（限流与内容安全）。

- 类比成立的地方：统一入口屏蔽供应商差异、故障自动切换、计费安全集中治理——这三件事正是 AI 网关存在的理由。
- 类比失效的地方：改签航班体验是等价的，而不同模型的回答质量与风格不同，Fallback「不等价」，必须按能力档次分级并告知业务方；另外值机岛慢一点只是排队，网关若是缓冲整个流式响应再转发，产品的「逐字输出」体验就毁了——网关必须把自己做「透明」。

## 动画分镜

分镜展示一个请求穿过 AI 网关的全过程：业务方以统一协议接入，网关完成鉴权与 Token 配额检查，协议转换成目标厂商格式，路由器按成本与负载选定模型；主模型故障时 Fallback 到同档替补；最后 usage 统计回传进入计费与可观测。

```steps
- title: 统一接入
  desc: 业务方用一套 API 对接全部模型
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="90" height="50" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="65" y="82" font-size="12" text-anchor="middle">业务方 A/B/C</text><text x="65" y="100" font-size="12" text-anchor="middle">同一套 API</text><rect x="180" y="60" width="120" height="50" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="240" y="82" font-size="12" text-anchor="middle">AI 网关</text><text x="240" y="100" font-size="12" text-anchor="middle">统一入口</text><line x1="110" y1="85" x2="180" y2="85" stroke="#7c3aed" stroke-width="2"/><polygon points="180,85 172,81 172,89" fill="#7c3aed"/><text x="160" y="45" font-size="12" text-anchor="middle">换模型不改业务代码</text></svg>
- title: 鉴权与限流
  desc: 租户鉴权，Token 配额原子扣减
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="110" height="50" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="80" y="82" font-size="12" text-anchor="middle">租户鉴权</text><text x="80" y="100" font-size="12" text-anchor="middle">API Key</text><rect x="195" y="55" width="100" height="60" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="245" y="78" font-size="12" text-anchor="middle">配额检查</text><text x="245" y="100" font-size="12" text-anchor="middle">Token 预算</text><line x1="135" y1="85" x2="195" y2="85" stroke="#ca8a04" stroke-width="2"/><polygon points="195,85 187,81 187,89" fill="#ca8a04"/><text x="160" y="145" font-size="12" text-anchor="middle">超额请求在此被拒</text></svg>
- title: 协议转换
  desc: 统一格式翻译成目标厂商 API 报文
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="120" height="50" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="85" y="66" font-size="12" text-anchor="middle">统一请求</text><text x="85" y="84" font-size="12" text-anchor="middle">OpenAI 风格</text><rect x="185" y="45" width="115" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="242" y="66" font-size="12" text-anchor="middle">厂商私有格式</text><text x="242" y="84" font-size="12" text-anchor="middle">逐个转换</text><line x1="145" y1="70" x2="185" y2="70" stroke="#22c55e" stroke-width="2"/><polygon points="185,70 177,66 177,74" fill="#22c55e"/><text x="160" y="135" font-size="12" text-anchor="middle">响应同样翻译回统一格式</text></svg>
- title: 模型路由
  desc: 按成本、延迟、负载与灰度规则选模型
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="44" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="60" y="84" font-size="12" text-anchor="middle">路由器</text><text x="60" y="102" font-size="12" text-anchor="middle">决策</text><rect x="180" y="25" width="120" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="45" font-size="12" text-anchor="middle">旗舰模型 5%</text><rect x="180" y="70" width="120" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="90" font-size="12" text-anchor="middle">低价模型 90%</text><rect x="180" y="115" width="120" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="135" font-size="12" text-anchor="middle">本地推理 5%</text><line x1="100" y1="87" x2="180" y2="45" stroke="#94a3b8" stroke-width="2"/><line x1="100" y1="87" x2="180" y2="85" stroke="#22c55e" stroke-width="2"/><line x1="100" y1="87" x2="180" y2="128" stroke="#94a3b8" stroke-width="2"/></svg>
- title: Fallback 降级
  desc: 主模型超时或故障切到同档替补
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="100" height="40" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="70" y="72" font-size="12" text-anchor="middle">主模型</text><text x="70" y="90" font-size="12" text-anchor="middle">超时 500</text><rect x="210" y="55" width="90" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="255" y="72" font-size="12" text-anchor="middle">同档替补</text><text x="255" y="90" font-size="12" text-anchor="middle">接棒成功</text><path d="M120 75 Q165 30 210 75" fill="none" stroke="#ca8a04" stroke-width="2"/><polygon points="210,75 205,66 200,74" fill="#ca8a04"/><text x="165" y="28" font-size="12" text-anchor="middle">按档次降级</text><text x="160" y="140" font-size="12" text-anchor="middle">重试有预算，不能无限绕圈</text></svg>
- title: 计费与观测
  desc: usage 回传统一计费，指标进全链路看板
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="50" width="120" height="60" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="85" y="74" font-size="12" text-anchor="middle">usage 统计</text><text x="85" y="96" font-size="12" text-anchor="middle">成本归因租户</text><rect x="195" y="50" width="100" height="60" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="245" y="74" font-size="12" text-anchor="middle">可观测看板</text><text x="245" y="96" font-size="12" text-anchor="middle">延迟/错误/命中率</text><line x1="145" y1="80" x2="195" y2="80" stroke="#0284c7" stroke-width="2"/><polygon points="195,80 187,76 187,84" fill="#0284c7"/><text x="160" y="145" font-size="12" text-anchor="middle">每个请求可审计可回放</text></svg>
```

## 正文讲解

多模型并存是 2026 年的常态：不同厂商各有专长、价格差数倍、可用性互相独立，业务既想要「最强的模型」又想要「最稳最省的供应」。让每个业务方自己对接 N 家厂商，等于把协议适配、故障切换、成本核算重复做 N 遍。AI 网关把这些能力收进一个统一入口，它是传统 API 网关在大模型场景的进化——鉴权、限流的老本领之上，新增了四个模型特有的核心模块。

第一是协议转换：把各家厂商差异很大的 API 统一成一套标准（通常是 OpenAI 风格），业务方换模型不改代码。流式是这里的生命线——SSE 事件必须逐块透传，任何缓冲整包再转发的实现都会毁掉逐字输出体验。第二是多模型路由与 Fallback：路由按成本（同档选便宜的）、延迟（选当前快的）、负载（选空闲的）与灰度规则（新模型先放 1% 流量）决策；Fallback 要按「能力档次」分级——旗舰挂了切旗舰档替补，而不是悄悄降级到小模型回答质量问题（Higress 的模型级 Fallback 是参考实现，截至 2026-09 其协议转换已覆盖上百个模型）。第三是计费与配额：按 Token 维度做租户限流、usage 对账，把成本精确归因到租户与业务。第四是治理下沉：语义缓存、Prompt 管理、内容安全过滤、Prompt 注入检测放在网关层，全部业务一次受益。

对比普通 API 网关，AI 网关有三个「不同」：计量单位从请求数变成 Token 数；「上游健康」不只是连通性，还包括限流被拒（429）与模型输出质量的劣化；连接模式以长连接流式为主，对网关的内存管理与连接保持是考验。设计题（如「设计支持 10 万 QPS 的 AI 网关」）的高分结构：网关自身无状态、可水平扩展；重试与 Fallback 有预算防雪崩（上游抖动时重试风暴比故障本身更致命）；限流在网关层用分布式令牌桶而不是各业务自己数；最后永远是那句——网关不能成为延迟瓶颈与单点。

```quiz
- type: design
  question: 设计一个公司级 AI 网关：统一接入多家大模型供应商，服务上百个业务方，要求模型故障自动切换、成本可归因、支撑高并发流式流量。请给出整体架构与关键设计决策。
  background: |-
    面试真题背景：面试社区已出现「设计支持 10 万 QPS 的 AI 网关」类新问法，考察流量治理、成本控制与高可用的综合设计能力。
  rubric:
    - 统一协议层：一套 API 兼容主流厂商（协议转换），SSE 流式逐块透传、不缓冲整包，明确这一点
    - 路由与灰度：按成本、延迟、负载与灰度比例选模型，规则支持热更新
    - 高可用：模型级 Fallback 按能力档次分级，健康检查，超时与重试有预算上限防重试风暴
    - 流量治理：Token 维度的分布式限流与租户配额（如令牌桶），并发与排队管理
    - 计费与成本：usage 统计、异步对账、成本归因到租户与业务，支持配额预警
    - 治理下沉：语义缓存、Prompt 管理、内容安全与注入检测在网关层统一提供
    - 可观测：调用链、模型维度指标（延迟、错误率、缓存命中率、各模型成本）看板与告警
    - 网关自身的高可用与扩展性：无状态水平扩展，说明不能成为延迟瓶颈与单点
  reference: |-
    参考架构：接入层（租户鉴权、API Key 管理）→ 治理层（Token 限流、配额、语义缓存、内容安全）→ 路由层（模型选择：规则引擎按成本/延迟/负载/灰度决策，Fallback 链按能力档次配置）→ 适配层（各厂商协议转换，流式透传）→ 观测层（usage 采集、对账任务、trace 与看板）。
    关键决策：Fallback 每次重试都消耗延迟预算，需设「总重试预算」（如最多跨 2 个替补、总超时 30s）；限流用 Redis+Lua 原子扣减 Token 预算防超卖；流式透传要求适配层禁用响应缓冲与压缩；新模型灰度按流量百分比渐进放量并结合评测门禁；成本归因以租户 ID＋业务标签贯穿全链路日志。
- type: single
  question: 主力旗舰模型突发大面积故障，AI 网关的 Fallback 策略最合理的是？
  options:
    - 无条件重试旗舰模型直到成功
    - 按能力档次切换到同档替补模型，并控制重试与降级的总预算，同时给响应打降级标识
    - 立即把所有流量永久切换到最便宜的小模型
    - 直接对用户返回错误页等恢复
  answer: 1
  explain: |-
    选项 A 错：对已确认故障的上游反复重试只会堆积延迟与放大流量（重试风暴），还可能拖垮网关自身。
    选项 B 对：同档替补保证回答质量基本不降级；重试预算（次数、总超时）防止故障传导；降级标识让业务与监控知道「这次回答换了模型」，可审计可回切。
    选项 C 错：永久切到低档模型牺牲了质量且不可逆，「降级」应是临时的、可自动回切或经评估的决策。
    选项 D 错：网关的价值正是故障时业务无感，直接报错等于没有 Fallback。
- type: code
  question: 实现网关的多模型路由 route(models)：models 每项为 {name, healthy, cost, priority}。规则：priority 数字越小优先级越高；同优先级内 cost 越低越优先；只在 healthy 为 true 的模型中选择。按上述规则返回第一个可用模型的 name；全部不可用返回 "none"。
  entry: route
  starter: |-
    function route(models) {
      // priority 升序优先，同级 cost 升序
      // 跳过 unhealthy，返回第一个可用模型名
      // 全部不可用返回 "none"
    }
  tests:
    - input: [[{"name": "gpt", "healthy": true, "cost": 10, "priority": 1}, {"name": "glm", "healthy": true, "cost": 2, "priority": 1}]]
      expect: "glm"
      name: 同级选成本低的
    - input: [[{"name": "a", "healthy": false, "cost": 1, "priority": 1}, {"name": "b", "healthy": true, "cost": 9, "priority": 2}]]
      expect: "b"
      name: 高优先级不可用顺延
    - input: [[{"name": "x", "healthy": true, "cost": 1, "priority": 2}, {"name": "y", "healthy": true, "cost": 9, "priority": 1}]]
      expect: "y"
      name: 优先级压过成本
    - input: [[{"name": "a", "healthy": false, "cost": 1, "priority": 1}]]
      expect: "none"
      name: 全部不可用返回 none
  solution: |-
    function route(models) {
      const sorted = models
        .map(function (m, i) {
          return { name: m.name, healthy: m.healthy, cost: m.cost, priority: m.priority, i: i };
        })
        .sort(function (a, b) {
          return a.priority - b.priority || a.cost - b.cost || a.i - b.i;
        });
      for (const m of sorted) {
        if (m.healthy) {
          return m.name;
        }
      }
      return "none";
    }
  hint: 排序键用「优先级升序、同级成本升序、再按下标保稳定」的复合比较；排序后顺序扫描找第一个 healthy。
```
