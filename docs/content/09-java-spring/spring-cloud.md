---
id: spring-cloud
title: Spring Cloud 微服务落地
module: 09-Java与Spring
level: L3
hot2026: false
sources:
  - name: Spring 官方博客：Spring Boot 4.0.0 available now（2025-11-20）
    url: https://spring.io/blog/2025/11/20/spring-boot-4-0-0-available-now
  - name: spring.io：Spring Boot 项目页（官方项目矩阵）
    url: https://spring.io/projects/spring-boot
oneLiner: 注册、网关、熔断、配置全家桶拼装微服务地基
prerequisites: [spring-ioc, arch-registry]
links:
  - id: arch-registry
    reason: 服务注册与发现是 Spring Cloud 组件地图的地基
  - id: arch-circuit
    reason: 熔断降级思想由 Spring Cloud 的熔断器组件落地
  - id: arch-observability
    reason: 微服务排障依赖链路追踪与可观测三支柱
interview:
  q: Spring Cloud 各核心组件分别解决什么问题？
  points: 注册中心管服务地址；配置中心管配置下发；网关统一入口与鉴权限流；负载均衡在客户端选实例；熔断器防雪崩；链路追踪串起全链路
---

## 生活类比

连锁加盟总部的一站式开店包。加盟商（微服务）开业先去总部登记门牌（注册中心），总部提供统一订货热线与配送调度（网关与负载均衡），供应商断货自动启用备选并暂停接单（熔断降级），促销价格由总部统一推送（配置中心），每笔订单都有小票可追（链路追踪）。**类比成立点**：标准化组件让门店间协作变成可靠拼装。**类比失效点**：总部保不了「两家门店库存账本一致」——数据一致性问题不因连锁化消失，反而更突出。

## 动画分镜

开场一台单体大机器被拆成五栋服务小楼；每栋楼派代表走向总部大楼完成登记；订单请求从统一大门（网关）进入，沿链路在楼间穿梭，途中一栋楼冒烟，熔断闸门落下并挂出降级告示牌；镜头切到配置中心向各楼推送新价格；最后一条 trace 光带把完整调用链点亮成时间轴。

```steps
- title: 拆分与登记
  desc: 服务启动向注册中心上报地址，消费方拉取健康实例列表。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="25" width="100" height="40" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="128" y="50" font-size="12">注册中心</text><rect x="25" y="115" width="80" height="40" fill="#dbeafe" stroke="#2563eb"/><text x="40" y="140" font-size="12">服务A</text><rect x="215" y="115" width="80" height="40" fill="#fef9c3" stroke="#ca8a04"/><text x="230" y="140" font-size="12">服务B</text><line x1="75" y1="113" x2="130" y2="67" stroke="#2563eb" stroke-width="2"/><polygon points="126,72 132,64 136,73" fill="#2563eb"/><line x1="245" y1="113" x2="190" y2="67" stroke="#ca8a04" stroke-width="2"/><polygon points="184,73 188,64 194,72" fill="#ca8a04"/><text x="60" y="80" font-size="11">上报地址</text><text x="205" y="80" font-size="11">拉取列表</text></svg>
- title: 声明式调用
  desc: OpenFeign 把远程调用封装成接口方法，屏蔽 HTTP 细节。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="120" height="60" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="46" y="80" font-size="12">PayClient 接口</text><text x="48" y="100" font-size="11">像调本地方法一样</text><line x1="150" y1="85" x2="190" y2="85" stroke="#64748b" stroke-width="2"/><polygon points="190,81 198,85 190,89" fill="#64748b"/><rect x="202" y="55" width="90" height="60" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="214" y="80" font-size="12">HTTP 请求</text><text x="218" y="100" font-size="11">Feign 代为发送</text></svg>
- title: 客户端负载均衡
  desc: LoadBalancer 在实例列表中按策略挑选一个实例发起调用。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="70" height="45" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="36" y="97" font-size="12">调用方</text><circle cx="160" cy="55" r="12" fill="#fef9c3" stroke="#ca8a04"/><text x="150" y="35" font-size="11">实例1</text><circle cx="200" cy="95" r="12" fill="#16a34a" stroke="#0d9488" stroke-width="2"/><text x="218" y="88" font-size="11">实例2 选中</text><circle cx="160" cy="140" r="12" fill="#fef9c3" stroke="#ca8a04"/><text x="150" y="170" font-size="11">实例3</text><line x1="90" y1="85" x2="146" y2="58" stroke="#94a3b8"/><line x1="90" y1="92" x2="186" y2="95" stroke="#16a34a" stroke-width="2"/><line x1="90" y1="100" x2="146" y2="136" stroke="#94a3b8"/></svg>
- title: 熔断与降级
  desc: CircuitBreaker 统计失败率，超过阈值快速失败并走降级逻辑。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="70" height="60" fill="#dbeafe" stroke="#2563eb"/><text x="46" y="95" font-size="12">调用方</text><rect x="150" y="70" width="60" height="45" fill="#f3e8ff" stroke="#9333ea" stroke-width="2"/><text x="152" y="95" font-size="11">熔断器</text><line x1="100" y1="90" x2="146" y2="90" stroke="#ef4444" stroke-width="3"/><line x1="166" y1="70" x2="166" y2="58" stroke="#ef4444" stroke-width="3"/><text x="156" y="48" font-size="11" fill="#ef4444">断开</text><rect x="235" y="70" width="60" height="45" fill="#fef9c3" stroke="#ca8a04" stroke-dasharray="4 3"/><text x="240" y="95" font-size="11">降级兜底</text></svg>
- title: 网关统一入口
  desc: 网关集中做路由、鉴权与限流，内部服务不直接对外暴露。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="45" cy="90" r="14" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="28" y="125" font-size="12">外部流量</text><line x1="59" y1="90" x2="94" y2="90" stroke="#64748b" stroke-width="2"/><polygon points="94,86 102,90 94,94" fill="#64748b"/><rect x="106" y="55" width="90" height="70" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="126" y="85" font-size="12">API 网关</text><text x="122" y="105" font-size="11">路由 鉴权 限流</text><line x1="196" y1="75" x2="236" y2="55" stroke="#64748b"/><line x1="196" y1="105" x2="236" y2="125" stroke="#64748b"/><rect x="240" y="40" width="60" height="30" fill="#dbeafe" stroke="#2563eb"/><text x="252" y="60" font-size="11">服务A</text><rect x="240" y="112" width="60" height="30" fill="#fef9c3" stroke="#ca8a04"/><text x="252" y="132" font-size="11">服务B</text></svg>
- title: 配置中心
  desc: 配置集中管理与动态刷新，避免改一个地址就发一次版。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="25" width="100" height="40" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="128" y="50" font-size="12">配置中心</text><rect x="25" y="115" width="80" height="40" fill="#dbeafe" stroke="#2563eb"/><text x="45" y="140" font-size="12">服务A</text><rect x="215" y="115" width="80" height="40" fill="#fef9c3" stroke="#ca8a04"/><text x="235" y="140" font-size="12">服务B</text><line x1="140" y1="65" x2="70" y2="113" stroke="#16a34a" stroke-width="2" stroke-dasharray="4 3"/><polygon points="76,106 66,115 78,117" fill="#16a34a"/><line x1="180" y1="65" x2="250" y2="113" stroke="#16a34a" stroke-width="2" stroke-dasharray="4 3"/><polygon points="244,117 256,115 246,106" fill="#16a34a"/><text x="100" y="170" font-size="11">推送新配置并动态刷新</text></svg>
- title: 链路可观测
  desc: traceId 贯穿跨服务调用，指标与日志聚合定位慢点与故障。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="140" x2="300" y2="140" stroke="#334155" stroke-width="2"/><rect x="40" y="60" width="30" height="80" fill="#dbeafe" stroke="#2563eb"/><text x="40" y="52" font-size="11">网关</text><rect x="85" y="85" width="30" height="55" fill="#ffedd5" stroke="#f97316"/><text x="85" y="77" font-size="11">订单</text><rect x="130" y="105" width="30" height="35" fill="#fef9c3" stroke="#ca8a04"/><text x="130" y="97" font-size="11">库存</text><rect x="175" y="95" width="30" height="45" fill="#f3e8ff" stroke="#9333ea"/><text x="175" y="87" font-size="11">支付</text><text x="215" y="80" font-size="12" fill="#64748b">同一 traceId</text><text x="215" y="100" font-size="12" fill="#64748b">串起整条链路</text></svg>
```

## 正文讲解

单体拆成五个服务后，工程师小王在配置文件里写满了兄弟服务的 IP 地址。某天某服务扩容，五份配置改了四处，还是漏了一处引发故障。微服务的通信、容错、配置问题需要一整套基础设施——Spring Cloud 把这些做成开箱即用的组件（版本语境：Spring Cloud 2023.x 配 Spring Boot 3.x；Netflix 系的 Hystrix、Ribbon 已进入维护模式，由 Resilience4j 与 Spring Cloud LoadBalancer 接棒）。

组件地图按一次请求的旅程走一遍：服务启动时向**注册中心**（Nacos、Consul、Eureka）上报地址，消费方拉取实例列表——注册发现的通用原理见 arch 域「服务注册与发现」，此处不展开；调用侧用 **OpenFeign** 把远程调用写成接口方法，**LoadBalancer** 在实例列表里挑一个；为防雪崩配置**熔断降级**（Resilience4j CircuitBreaker，思想见 arch 域「熔断、降级与舱壁隔离」）；外部流量统一走**网关**做路由、鉴权与限流；**配置中心**动态下发配置；最后用 Micrometer Tracing 与 Zipkin 把一次请求的跨服务轨迹串起来（可观测三支柱见 arch 域）。

要清醒的是：全家桶解决的是「工程效率」，不解决「分布式复杂性」。网络分区、最终一致性、幂等该自己想的还得自己想——**用组件不等于用对了架构**。

截至 2026-09：Spring Boot 4.0 已于 2025-11-20 GA（基于 Spring Framework 7、全量模块化、Jackson 3），2026 年演进到 4.1/4.2，配套的 Spring Cloud 版本列车同步切换，「Boot 3→4 迁移与模块化 starter 拆分」正在成为微服务面试的新问法。

```quiz
- type: design
  question: 为一个电商下单链路设计 Spring Cloud 落地方案，覆盖订单、库存、支付三个服务从接入到治理的关键决策。
  background: 系统日订单百万级，大促时流量放大十倍；三个服务独立部署、独立数据库；历史故障多为下游抖动引发的连锁雪崩与重试风暴。
  rubric:
    - 服务边界清晰，订单、库存、支付各自独立部署且数据库不跨服务直连
    - 统一接入设计，网关承担路由、鉴权与限流，内部服务不直接对外暴露
    - 服务间调用采用 OpenFeign 声明式接口，并为每个下游配置合理超时
    - 关键链路配置熔断与降级预案，防止单个下游抖动引发雪崩
    - 重试仅针对幂等操作，且必须带退避与重试预算防止流量放大
    - 注册中心选型说明健康检查与故障摘除机制
    - 全链路 traceId 贯通，指标与日志可按请求聚合排障
    - 说明权衡，分布式事务引入的复杂度对比最终一致方案的取舍
  reference: |-
    方案按「接入层 → 调用层 → 治理层 → 可观测层」组织。
    接入层：外部流量全部经 API 网关，网关做认证、全局限流与路由；内部服务只注册到注册中心（如 Nacos），依靠心跳与健康检查摘除故障实例。
    调用层：服务间用 OpenFeign 声明客户端，连接超时与读超时按下游 P99 定，绝不使用无限等待；LoadBalancer 提供客户端负载均衡。
    治理层：对库存、支付等关键下游配置 Resilience4j CircuitBreaker，失败率超阈值熔断并返回降级响应（如排队中稍后通知）；重试仅对幂等读开放，带指数退避与重试预算；下单主链路用本地消息表或事务消息达成最终一致，避免强一致的复杂度。
    可观测层：网关生成 traceId 全链路透传，指标、日志、追踪三支柱聚合，按请求串起跨服务轨迹。
    权衡说明：大促容量靠无状态扩容加网关限流兜底；熔断阈值与降级文案是产品体验的一部分，需要与业务方共同评审。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="25" width="280" height="34" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="128" y="47" font-size="12">网关 鉴权 限流</text><line x1="70" y1="59" x2="70" y2="82" stroke="#64748b"/><line x1="160" y1="59" x2="160" y2="82" stroke="#64748b"/><line x1="250" y1="59" x2="250" y2="82" stroke="#64748b"/><rect x="30" y="86" width="80" height="34" fill="#dbeafe" stroke="#2563eb"/><text x="50" y="108" font-size="12">订单服务</text><rect x="120" y="86" width="80" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="140" y="108" font-size="12">库存服务</text><rect x="210" y="86" width="80" height="34" fill="#ffedd5" stroke="#f97316"/><text x="230" y="108" font-size="12">支付服务</text><line x1="110" y1="120" x2="130" y2="120" stroke="#9333ea" stroke-width="2" stroke-dasharray="4 3"/><text x="96" y="142" font-size="11" fill="#9333ea">熔断加重试预算</text><rect x="20" y="150" width="280" height="20" fill="#f1f5f9" stroke="#94a3b8"/><text x="40" y="165" font-size="11">注册中心与配置中心提供地址与配置，traceId 贯穿全链</text></svg>
- type: scenario
  scenario: |-
    服务 A 通过 OpenFeign 调用服务 B，某日 B 因 GC 停顿出现超时抖动。A 的 Feign 配置了重试 3 次且无退避，结果 B 的流量瞬间被放大数倍彻底打垮，故障升级为全链路雪崩。
  question: 问题根因与正确做法是什么？
  options:
    - 把重试次数加大到 5 次，覆盖更多瞬时抖动就更可靠
    - 对非幂等或高负载下游盲目重试放大了流量，且缺少熔断；应先加熔断降级，重试只用于幂等操作并配置退避与重试预算
    - 把 Feign 的读超时调大到 30 秒，让请求慢慢等
    - 放弃 OpenFeign 改用裸 HTTP 客户端就没有这个问题
  answer: 1
  explain: |-
    A 错误：重试次数越多流量放大越凶，B 已经过载时继续重试等于补刀，可靠性更差。
    B 正确：超时抖动场景下无退避的重试形成重试风暴，是压垮下游的直接推手；正确组合是熔断快速失败加降级兜底，重试仅限幂等操作且带指数退避与重试预算。
    C 错误：调大超时让 A 的线程更长时间挂在慢请求上，线程池更快被打满，反而加速雪崩。
    D 错误：换调用框架不改变重试与熔断的治理缺失，问题在策略不在工具。
- type: reading
  question: 阅读下面这个订单服务的 Spring Cloud 配置片段，逐块说明它为服务治理做了什么。
  code: |-
    spring:
      application:
        name: order-service
      cloud:
        nacos:
          discovery:
            server-addr: nacos:8848
        openfeign:
          client:
            config:
              default:
                connectTimeout: 1000
                readTimeout: 2000
    resilience4j:
      circuitbreaker:
        instances:
          payService:
            slidingWindowSize: 20
            failureRateThreshold: 50
            waitDurationInOpenState: 10s
  annotation: |-
    application.name：服务名 order-service，是它在注册中心的身份标识，其他服务按这个名字发现它。
    nacos.discovery.server-addr：启动时向该地址的 Nacos 注册自身实例，并定期心跳保活；调用方从 Nacos 拉取 order-service 的实例列表。
    openfeign 配置：所有 Feign 客户端默认连接超时 1 秒、读超时 2 秒，避免下游抖动时调用线程无限等待，这是防雪崩的第一道闸。
    resilience4j 实例 payService：针对支付服务的熔断器，滑动窗口统计最近 20 次调用，失败率超过 50% 时熔断器断开，请求快速失败走降级。
    waitDurationInOpenState 10s：断开状态保持 10 秒后进入半开，放少量请求探测下游是否恢复，恢复则闭合，否则继续熔断。
    组合含义：超时控制住单次调用的最坏耗时，熔断器控制住持续故障的累积影响，两者配合才能把下游抖动隔离在局部。
```
