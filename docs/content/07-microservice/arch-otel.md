---
id: arch-otel
title: OpenTelemetry 统一可观测
module: 07-微服务与架构设计
level: L2
hot2026: true
oneLiner: 用一套供应商中立标准统一埋点 Trace、Metrics、Logs 三大信号
prerequisites: [arch-observability]
links:
  - id: arch-observability
    reason: 三支柱是 OpenTelemetry 统一的对象
  - id: arch-tracing
    reason: Trace、Span 模型与采样策略是 OTel 的重要组成部分
interview:
  q: OpenTelemetry 是什么？为什么 2026 年成了可观测事实标准？
  points: 把 Trace、Metrics、Logs 三大信号统一为一套 API、SDK 与数据模型，供应商中立；SDK 产出数据经 OTLP 协议交给 Collector 再转发后端；Spring Cloud 弃用 Sleuth 转向 OTel 是标志性生态信号；埋点标准化后，SkyWalking、Jaeger 等后端存储仍可自由选择
sources:
  - name: OpenTelemetry 官方文档
    url: https://opentelemetry.io/docs/
  - name: 阿里云开发者社区
    url: https://developer.aliyun.com/article/1739884
  - name: InfoQ
    url: https://www.infoq.cn/article/hhcu8rmumahuw9vtukac
---

## 生活类比

通用充电接口。早些年每个品牌手机一根专用充电线（每家 APM 一套私有 SDK 与协议），换手机就得换一堆线；统一接口标准出现后，一根线（OTel SDK 与 OTLP 协议）能给所有品牌充电，你换哪个牌子的充电头（后端存储）都不用再改手机的口。

- 类比成立之处：标准化只统一「插口」这一层——数据怎么产生、怎么传输；至于电用来照明还是充电（存到哪个后端、怎么分析）依然自由选择，这正是 OTel「供应商中立」的定位。
- 类比失效之处：充电线只传输能量，OTel 还定义了数据模型与采样等语义；且三信号在 OTel 中可以借同一个 TraceId 关联，这是普通「统一接口」做不到的联动。

## 动画分镜

开场是三个平行世界：同一批服务里插着三家 APM 的探针，报表互相对不上；一面写有「OpenTelemetry」的标准化站台立起，三种颜色的数据流（链路、指标、日志）汇入同一条 OTLP 管道，经 Collector 分拣后流向多家后端的大门，大门上的品牌可以随意更换而管道不变。

```steps
- title: 埋点碎片化之痛
  desc: 每家 APM 一套私有 SDK 与协议，换后端等于全量改代码
- title: 三信号统一
  desc: Trace、Metrics、Logs 收进一套 API、SDK 与数据模型
- title: OTLP 与 Collector
  desc: SDK 产出数据经 OTLP 协议发给 Collector，集中加工后转发
- title: 采样控制成本
  desc: 头部采样简单可预测，尾部采样优先保留慢请求与错误请求
- title: 后端依然多样
  desc: SkyWalking、Jaeger 等存储自由选型，埋点标准只剩一套
```

## 正文讲解

在 OTel 出现之前，可观测是「一家 APM 一个世界」：接哪家后端就要装哪家的探针，换供应商等于全量重写埋点。OpenTelemetry（OTel）的定位就是终结这件事——它把 Trace、Metrics、Logs 三大信号统一为一套 API、SDK 与数据模型，并且供应商中立：它只负责「怎么埋点、怎么传输」，不绑定任何存储与分析后端。架构上一句话概括：应用内的 SDK 产出遥测数据，通过 OTLP 协议发给 Collector，由 Collector 统一接收、加工（过滤、加属性、采样）再转发到任意后端。

生态信号已经非常明确：截至 2026-09，Spring Cloud 已弃用 Sleuth、全面转向 OTel，各大 APM 厂商 native 接收 OTLP 也成为标配。落地时最关键的取舍是采样：头部采样在请求入口就决定是否采集，实现简单、成本可预测，但可能丢掉后来变慢或出错的请求；尾部采样等整条链路走完再决策，优先保留慢请求与错误请求，代价是 Collector 要缓存完整链路、成本更高。

要厘清 OTel 与既有栈的关系：它不是 SkyWalking、Jaeger 的替代品，而是它们上游的埋点标准——OTel 负责统一产生与传输数据，SkyWalking、Jaeger、Prometheus 等作为后端负责存储、查询与告警，两者是「标准与实现」的分工而非对决。

```quiz
- type: single
  question: 关于 OpenTelemetry 的定位，下列说法正确的是？
  options:
    - 它是一款新的时序数据库，用来替代 Prometheus 存储指标
    - 它统一了 Trace、Metrics、Logs 的埋点与传输标准，但本身不提供存储与查询后端
    - 它只能采集链路数据，指标与日志仍需使用各家私有 SDK
    - 它是某家 APM 厂商的私有协议，接入后无法更换供应商
  answer: 1
  explain: |-
    选项一错误：OTel 不做存储，指标照样可以发给 Prometheus 等后端。
    选项二正确：OTel 的价值恰恰是「埋点标准化、后端可替换」——三信号一套 API 与 OTLP 协议，存储与查询由所选后端承担。
    选项三错误：三信号统一正是 OTel 的核心卖点，日志与指标同样在一套体系内。
    选项四错误：供应商中立是它的立身之本，接入后更换后端不需要重写埋点。

- type: scenario
  scenario: |-
    某团队三年前接入了一家商业 APM，代码里布满该厂商的私有探针。
    现在因为成本原因要换另一家后端，团队既不想重写埋点，又希望保留「慢请求与错误请求优先保留」的采集策略。
  question: 最合理的迁移方案是？
  options:
    - 把私有探针再换成新厂商的探针，接受下一次更换时重写
    - 改用 OTel SDK 埋点，数据经 OTLP 发给 Collector，由 Collector 配置尾部采样后转发到新后端
    - 自研一套埋点协议，彻底摆脱所有第三方
    - 放弃链路追踪，只保留日志排查问题
  answer: 1
  explain: |-
    选项一错误：这只是把供应商锁定从一个换到另一个，问题会在下次更换时原样重演。
    选项二正确：OTel 埋点与 OTLP 传输实现供应商解耦，换后端只需改 Collector 的转发目标；「优先保留慢与错」正是尾部采样的定义，在 Collector 层配置即可。
    选项三错误：自研协议重复造轮子，还失去了整个 OTel 生态的自动埋点与社区支持。
    选项四错误：丢掉链路追踪会让跨服务排障能力倒退，属于因噎废食。

- type: code
  question: 实现 parseTraceparent(tp)：解析 W3C Trace Context 格式的 traceparent 字符串，格式为「版本-32 位 traceId-16 位 spanId-2 位 flags」（各段以短横线连接）。解析成功返回 {traceId, spanId, sampled}，其中 sampled 为 flags 是否等于「01」；段数不对、长度不对或含非十六进制字符时返回 null。
  entry: parseTraceparent
  starter: |-
    function parseTraceparent(tp) {
      // 例如 "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
      // 解析成功返回 {traceId, spanId, sampled}，非法返回 null
    }
  tests:
    - input: ["00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"]
      expect: {"traceId": "4bf92f3577b34da6a3ce929d0e0e4736", "spanId": "00f067aa0ba902b7", "sampled": true}
      name: 标准采样头解析
    - input: ["00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00"]
      expect: {"traceId": "4bf92f3577b34da6a3ce929d0e0e4736", "spanId": "00f067aa0ba902b7", "sampled": false}
      name: 未采样标记
    - input: ["00-abc123-00f067aa0ba902b7-01"]
      expect: null
      name: traceId 长度非法
    - input: ["4bf92f3577b34da6a3ce929d0e0e4736"]
      expect: null
      name: 段数不足返回 null
  solution: |-
    function parseTraceparent(tp) {
      if (typeof tp !== "string") return null;
      const parts = tp.split("-");
      if (parts.length !== 4) return null;
      const version = parts[0], traceId = parts[1], spanId = parts[2], flags = parts[3];
      if (version.length !== 2 || traceId.length !== 32 || spanId.length !== 16 || flags.length !== 2) return null;
      const hex = /^[0-9a-f]+$/;
      if (!hex.test(traceId) || !hex.test(spanId) || !hex.test(flags)) return null;
      return { traceId: traceId, spanId: spanId, sampled: flags === "01" };
    }
  hint: 按短横线切分后逐段校验长度与十六进制字符，flags 等于「01」即为采样。
```
