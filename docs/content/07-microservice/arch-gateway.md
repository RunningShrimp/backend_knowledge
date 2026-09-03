---
id: arch-gateway
title: API 网关
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 微服务对外的统一入口，集中处理路由、认证与限流
prerequisites: ["arch-api", "arch-evolution"]
links:
  - id: arch-ratelimit
    reason: 全局限流通常配置在网关层
  - id: sec-authn
    reason: 统一认证鉴权是网关的典型职责
  - id: net-lb
    reason: 网关之后通常再接负载均衡分发流量
interview:
  q: API 网关的作用是什么？要注意什么？
  points: 统一入口收敛路由、认证、限流、日志与协议适配；好处是客户端简单、横切逻辑集中；注意网关自身要高可用、低延迟，避免把业务逻辑堆进网关形成单点风险
sources:
  - name: 夸智网
    url: https://www.kuazhi.com/post/716269030.html
  - name: 博客园
    url: https://www.cnblogs.com/jzssuanfa/p/21513139
  - name: CSDN
    url: https://blog.csdn.net/huzhangka7378/article/details/161360707
---

## 生活类比

大公司的前台。访客不需要背下每个员工在几号楼几层（服务地址），只需到前台说明找谁（路由）；前台核验访客证件（认证）；高峰期访客太多，前台让访客在大厅稍等、分批放行（限流）；所有进出都登记进访客系统（日志审计）。

- 类比成立之处：前台把「进门」的公共流程集中处理，员工专心做本职工作，正如网关把横切关注点从业务服务中剥离出来统一实现。
- 类比失效之处：前台绝不替员工完成工作，网关也不应该承载业务逻辑——一旦业务规则进了网关，它就会变成人人都要改、改错就全站瘫痪的「宇宙中心」。

## 动画分镜

开场是乱糟糟的办公室前台：访客直接冲向各个工位，排队的线缠成一团；随后一面「网关」隔断立起，所有访客先过隔断，隔断上依次亮起「路由」「验签」「限流」三盏灯，工位区恢复安静。

```steps
- title: 直连之痛
  desc: 客户端直连每个服务，鉴权、日志散落各处难以维护
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="35" cy="90" r="16" fill="#f87171"/><text x="14" y="128" font-size="12">客户端</text><line x1="51" y1="80" x2="150" y2="45" stroke="#9ca3af" stroke-width="2"/><line x1="51" y1="88" x2="150" y2="85" stroke="#9ca3af" stroke-width="2"/><line x1="51" y1="96" x2="150" y2="125" stroke="#9ca3af" stroke-width="2"/><rect x="150" y="30" width="104" height="32" rx="6" fill="#dbeafe"/><text x="168" y="51" font-size="12">订单服务</text><rect x="150" y="72" width="104" height="32" rx="6" fill="#dcfce7"/><text x="168" y="93" font-size="12">用户服务</text><rect x="150" y="114" width="104" height="32" rx="6" fill="#fef3c7"/><text x="168" y="135" font-size="12">库存服务</text><text x="258" y="90" font-size="12" fill="#ef4444">各自鉴权</text></svg>
- title: 引入网关
  desc: 所有请求先到网关，客户端只需要认识一个入口地址
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="30" cy="90" r="14" fill="#f87171"/><text x="12" y="126" font-size="12">客户端</text><rect x="95" y="62" width="72" height="56" rx="8" fill="#ede9fe" stroke="#8b5cf6" stroke-width="2"/><text x="104" y="95" font-size="12">API 网关</text><line x1="44" y1="90" x2="95" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="167" y1="78" x2="235" y2="55" stroke="#6b7280" stroke-width="2"/><line x1="167" y1="90" x2="235" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="167" y1="102" x2="235" y2="125" stroke="#6b7280" stroke-width="2"/><rect x="235" y="38" width="70" height="30" rx="6" fill="#dbeafe"/><text x="248" y="58" font-size="12">订单</text><rect x="235" y="75" width="70" height="30" rx="6" fill="#dcfce7"/><text x="248" y="95" font-size="12">用户</text><rect x="235" y="112" width="70" height="30" rx="6" fill="#fef3c7"/><text x="248" y="132" font-size="12">库存</text></svg>
- title: 路由转发
  desc: 按路径规则把请求转发到对应的服务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="90" height="48" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="30" y="95" font-size="12">网关路由</text><rect x="200" y="66" width="100" height="48" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="212" y="95" font-size="12">订单服务</text><line x1="110" y1="90" x2="200" y2="90" stroke="#3b82f6" stroke-width="2"/><text x="112" y="80" font-size="12" fill="#3b82f6">/order/**</text><text x="70" y="150" font-size="12" fill="#6b7280">按路径规则转发</text></svg>
- title: 统一鉴权
  desc: 网关校验一次令牌，后端服务不再各自重复验签
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="90" height="48" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="38" y="95" font-size="12">网关</text><circle cx="160" cy="90" r="18" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="144" y="95" font-size="12">验签</text><rect x="220" y="66" width="80" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="232" y="95" font-size="12">后端服务</text><line x1="110" y1="90" x2="142" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="178" y1="90" x2="220" y2="90" stroke="#16a34a" stroke-width="2"/><text x="58" y="150" font-size="12" fill="#6b7280">令牌校验只需做一次</text></svg>
- title: 统一限流
  desc: 超量请求在网关被拒绝，保护后端不被冲垮
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="80" height="48" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="34" y="95" font-size="12">网关</text><line x1="100" y1="80" x2="200" y2="80" stroke="#16a34a" stroke-width="2"/><text x="116" y="72" font-size="12" fill="#16a34a">放行</text><line x1="100" y1="104" x2="200" y2="104" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/><text x="106" y="126" font-size="12" fill="#ef4444">429 拒绝</text><rect x="200" y="66" width="90" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="210" y="95" font-size="12">后端服务</text></svg>
```

## 正文讲解

拆分成微服务后，第一个尴尬的问题来了：客户端怎么访问这些服务？如果 App 直连每个服务，会面对一串麻烦——每个服务各自做一遍登录校验、限流、日志；客户端要维护所有服务的地址；跨端差异（移动端要小数据、Web 端要全量数据）没有地方安放。

API 网关（API Gateway）就是解决这一揽子问题的统一入口。所有外部请求先到达网关，由它完成三件典型的事：一是路由转发，按路径或头部规则把请求送到对应服务，客户端只需要认识网关一个地址；二是横切治理，认证、限流、熔断、灰度分流、日志埋点这些「每个服务都需要但没人想重复写」的逻辑集中在网关做一次，以 Spring Cloud Gateway、Nginx、Istio 网关为例都内建了这些能力；三是协议与聚合适配，对内可以把 HTTP 转成内部 RPC，对外可以为移动端提供聚合接口（BFF，Backend for Frontend 模式）。

网关的收益来自「集中」，风险也来自「集中」。它挡在全部流量面前，自己必须是高可用的——通常部署多实例挂在负载均衡后面；它还必须保持轻——一旦业务逻辑涌进网关，网关就会变成变更最频繁、故障影响最大的模块。主流实践给网关的定位是：管「进门」的事，不管「干活」的事。

截至 2026-09：网关的职责清单正在被大模型流量改写。AI 网关把 LLM 流量治理产品化——Higress 于 2026-03 入驻 CNCF，Envoy AI Gateway 发布 1.0 稳定版，Kong AI Gateway 也已成熟，它们在传统路由与鉴权之外新增了 Token 维度限流、多模型路由与 Fallback 降级等新职责，详见本模块新章节「AI 网关：大模型流量基础设施」。

```quiz
- type: single
  question: 下列哪项职责最不应该放在 API 网关中实现？
  options:
    - 依据路径把请求转发到对应的服务
    - 校验请求携带的登录令牌
    - 计算订单优惠后的应付金额
    - 对全站接口做统一限流
  answer: 2
  explain: |-
    选项一是网关的本职：路由是网关存在的核心理由，集中配置便于统一管理。
    选项二合理：认证属于横切逻辑，放在网关统一校验一次，后端服务不必各自重复实现，细粒度授权可再下沉到服务内部。
    选项三错误：优惠金额计算是核心业务规则，变更频繁且需要交易域知识；放进网关会导致网关频繁发布、职责混乱，还会形成全站单点风险，业务逻辑应留在订单服务。
    选项四合理：网关是全部流量的必经之路，全局限流在网关执行才能真正保护后端。

- type: scenario
  scenario: |-
    商品详情页需要聚合三个服务的数据：商品基础信息、价格、库存。
    移动端网络差，客户端依次请求三个接口要 800ms；Web 端则希望一次拿到完整数据。团队在讨论聚合逻辑放在哪里。
  question: 关于聚合方案，下列哪种最合理？
  options:
    - 让移动端依次调用三个服务，客户端自己拼装数据
    - 由网关或独立的聚合层（BFF 思路）提供聚合接口，客户端一次调用
    - 把三个服务合并成一个商品大服务，彻底消除聚合问题
    - 在数据库层做跨库联表查询，结果直接暴露给前端
  answer: 1
  explain: |-
    选项一错误：弱网下三次串行往返延迟高，且聚合逻辑散落在每个客户端里，多端要重复实现、改一处要发多个版本。
    选项二正确：聚合放在网关或面向特定前端的聚合层（BFF 模式），客户端一次请求拿全数据；聚合层在内网并行调用三个服务，远快于公网串行，多端差异也被隔离在各自的聚合层。
    选项三错误：合并服务退化了微服务的独立演进能力，价格与库存的高频变化会拖着商品信息一起发布。
    选项四错误：跨库联表破坏了服务的数据私有边界，还把存储细节暴露给前端，存在安全与强耦合问题。

- type: code
  question: 网关按「最长前缀匹配」路由请求。实现 route(path, routes)：routes 为形如 {prefix, service} 的数组，返回前缀能匹配 path 的最长前缀对应的 service 名，没有任何前缀匹配时返回空字符串。匹配指 path 以 prefix 开头。
  entry: route
  starter: |-
    function route(path, routes) {
      // routes 形如 [{prefix: "/api", service: "core"}]
      // 返回最长匹配前缀对应的 service 名，无匹配返回 ""
    }
  tests:
    - input: ["/api/order/create", [{prefix: "/api", service: "core"}, {prefix: "/api/order", service: "order"}, {prefix: "/api/user", service: "user"}]]
      expect: "order"
      name: 最长前缀胜出
    - input: ["/api/user/info", [{prefix: "/api", service: "core"}, {prefix: "/api/order", service: "order"}, {prefix: "/api/user", service: "user"}]]
      expect: "user"
      name: 命中用户路由
    - input: ["/health", [{prefix: "/api", service: "core"}, {prefix: "/api/order", service: "order"}]]
      expect: ""
      name: 无匹配返回空串
    - input: ["/api", [{prefix: "/api/order", service: "order"}, {prefix: "/api", service: "core"}]]
      expect: "core"
      name: 等于前缀也算匹配
  solution: |-
    function route(path, routes) {
      let best = "";
      let bestLen = -1;
      for (const r of routes) {
        if (path.startsWith(r.prefix) && r.prefix.length > bestLen) {
          bestLen = r.prefix.length;
          best = r.service;
        }
      }
      return best;
    }
  hint: 遍历所有前缀，用 startsWith 判断，记录长度最长且匹配的那一个。
```
