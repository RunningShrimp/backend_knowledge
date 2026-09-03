---
id: arch-observability
title: 可观测性三支柱
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 用指标、日志、链路回答系统内部发生了什么
prerequisites: ["arch-microservice"]
links:
  - id: arch-tracing
    reason: 链路追踪是三支柱中最难落地的一环
  - id: arch-slo
    reason: 指标体系是 SLI 与 SLO 告警的数据来源
  - id: sec-release
    reason: 灰度发布的健康判断依赖可观测数据
interview:
  q: 可观测性三支柱分别解决什么问题？
  points: 指标适合看趋势与触发告警；日志信息最丰富适合查根因；链路追踪还原一次请求的跨服务路径；三者联动实现从告警发现到下钻定位
sources:
  - name: 阿里云开发者社区
    url: https://developer.aliyun.com/article/1739884
  - name: OSCHINA
    url: https://my.oschina.net/emacs_7994310/blog/19671946
  - name: InfoQ
    url: https://www.infoq.cn/article/hhcu8rmumahuw9vtukac
---

## 生活类比

照顾一位病人的三种记录。体检报告上的数值（心率、血压、体温）是指标：一眼看出「不正常」并触发复查；病人写的日记是日志：记录了每顿吃了什么、几点吃药，细节最全；一天的行动轨迹是追踪：从家门到药店到医院的完整路径与每段耗时。

- 类比成立之处：三者分工明确——数值快但粗、日记细但散、轨迹串起全程；医生总是先看体检报告（告警），再对照轨迹（链路）找到出问题的环节，最后翻日记（日志）找原因，这与工程上的下钻路径完全一致。
- 类比失效之处：体检报告异常未必能从日记找到原因，而系统里指标可以携带服务名、接口名等标签，直接过滤出对应的链路与日志——这种联动是靠统一的标签体系设计出来的，不是天然就有。

## 动画分镜

开场是一台冒烟的服务器剪影，头顶一个巨大的问号；画面切成三块屏幕依次点亮：第一块画出上扬的红色错误率折线，第二块滚动出深色日志，第三块摆出层层缩进的耗时条；最后三条光线汇聚成一条从「告警」直通「根因」的箭头。

```steps
- title: 黑盒之痛
  desc: 只看到 CPU 飙高，回答不了发生了什么
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="100" y="40" width="120" height="80" rx="10" fill="#f3f4f6" stroke="#6b7280" stroke-width="2"/><text x="146" y="96" font-size="30" fill="#ef4444">?</text><text x="82" y="155" font-size="12" fill="#374151">CPU 飙高，为什么？</text></svg>
- title: 指标告警
  desc: 数值序列体量小，适合看趋势并触发告警
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="180" height="100" rx="8" fill="#f8fafc" stroke="#94a3b8"/><polyline points="45,120 80,110 110,115 140,70 170,55 195,60" fill="none" stroke="#ef4444" stroke-width="2"/><line x1="45" y1="75" x2="195" y2="75" stroke="#f59e0b" stroke-dasharray="5 4"/><text x="220" y="60" font-size="12" fill="#ef4444">错误率</text><text x="220" y="80" font-size="12" fill="#f59e0b">阈值</text></svg>
- title: 日志查细节
  desc: 离散事件记录信息最丰富，适合定位根因
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="35" width="270" height="110" rx="8" fill="#0f172a"/><text x="40" y="60" font-size="12" fill="#94a3b8">ERROR db timeout oid=881</text><text x="40" y="82" font-size="12" fill="#94a3b8">ERROR db timeout oid=882</text><text x="40" y="104" font-size="12" fill="#f87171">ERROR pool exhausted</text><text x="40" y="126" font-size="12" fill="#94a3b8">WARN retry oid=883</text></svg>
- title: 链路还原全程
  desc: TraceID 把一次请求的跨服务耗时摆上时间轴
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="180" height="20" rx="4" fill="#dbeafe"/><text x="38" y="55" font-size="12">网关 20ms</text><rect x="70" y="70" width="140" height="20" rx="4" fill="#dcfce7"/><text x="78" y="85" font-size="12">订单 180ms</text><rect x="140" y="100" width="70" height="20" rx="4" fill="#fee2e2"/><text x="146" y="115" font-size="12">DB 150ms</text><text x="222" y="115" font-size="12" fill="#ef4444">瓶颈</text></svg>
- title: 三者联动下钻
  desc: 告警发现问题，链路定位环节，日志给出根因
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="76" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="34" y="93" font-size="12">告警</text><rect x="122" y="66" width="76" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="128" y="93" font-size="12">链路定位</text><rect x="224" y="66" width="76" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="232" y="93" font-size="12">日志定因</text><line x1="96" y1="88" x2="122" y2="88" stroke="#6b7280" stroke-width="2"/><line x1="198" y1="88" x2="224" y2="88" stroke="#6b7280" stroke-width="2"/></svg>
```

## 正文讲解

凌晨三点告警响起：下单接口错误率飙升。值班同学打开监控面板，第一反应不是改代码，而是回答三个问题——发生了什么、在哪发生、为什么发生。可观测性（Observability）就是让系统能回答这三个问题的能力，业界通常归纳为三大支柱。

第一支柱是指标（Metrics）：QPS、延迟分位数（P99）、错误率、资源占用这类数值时间序列。它们体积极小、可以长期保存，适合回答「发生了什么」并驱动告警，但看不到单个请求的细节。第二支柱是日志（Logging）：服务运行中输出的离散事件记录，信息最丰富，适合回答「为什么发生」，但量大、成本高，难以直接做趋势判断，通常要配合采集与检索系统（以 ELK 为例）。第三支柱是追踪（Tracing）：给一次请求发一张「全程车票」（TraceID），记录它经过的每个服务与耗时，适合回答「慢在哪一跳、错在哪一跳」。

三者的价值在于联动：指标告警发现问题（错误率 5% 超过阈值）→ 按标签筛出异常时段与涉及服务 → 下钻到该时段的慢链路与错链路 → 再打开具体请求的日志看根因。只有日志没有指标，你无法第一时间知道出了事；只有指标没有日志和链路，你只能知道「着火了」却找不到火源。以 Prometheus、OpenTelemetry 为例的生态，正是围绕这三类数据与统一标签体系构建的。

截至 2026-09：三大支柱完成了一次标准化收口——Spring Cloud 已弃用 Sleuth，全面转向 OpenTelemetry；OTel 把 Trace、Metrics、Logs 三大信号合并为一套供应商中立的统一标准，正在成为三支柱数据的统一埋点与采集层，详见本模块新章节「OpenTelemetry 统一可观测」。

```quiz
- type: multi
  question: 关于可观测性三支柱的适用场景，下列说法正确的有？
  options:
    - 指标数据量小、可长期保存，适合看趋势与触发告警
    - 日志信息最丰富，适合排查单个请求的具体细节
    - 链路追踪能把一次请求的跨服务调用与耗时串成完整视图
    - 有了全量日志就不需要指标了，日志可以覆盖一切场景
  answer: [0, 1, 2]
  explain: |-
    选项一正确：指标是紧凑的数值序列，聚合与告警成本低，是监控大盘与 SLO 的基础。
    选项二正确：日志记录离散事件的完整上下文，是根因分析的主要材料。
    选项三正确：追踪通过 TraceID 与父子 Span 还原调用树与各环节耗时，专治跨服务排障。
    选项四错误：海量日志的存储与检索成本高、难以实时聚合，趋势观察与秒级告警离不开指标；两者互补而非替代。

- type: scenario
  scenario: |-
    线上偶发下单失败，用户反馈到达时已过去半小时。
    手上有三类数据：按分钟聚合的指标曲线、按请求组织的分布式链路、各实例打出的明细日志。
  question: 下列排查路径中最高效的是？
  options:
    - 登录每台机器全量 grep 日志，从半小时前逐行翻起
    - 先看指标锁定错误率飙升的时段与涉及服务，再取该时段的失败链路定位环节，最后打开对应请求的日志看根因
    - 直接重启所有服务，恢复后再说
    - 只盯着 CPU 曲线看，CPU 不高就认为没有问题
  answer: 1
  explain: |-
    选项一错误：海量日志没有标签过滤全靠人肉，半小时的数据量足以让人翻到天亮。
    选项二正确：这正是三支柱的标准联动路径——指标负责「何时何地出事」，链路负责「卡在哪一跳」，日志负责「为什么」，每一步都把搜索范围缩小一个量级。
    选项三错误：重启抹掉了现场，根因不明的问题大概率复发，且重启本身会放大用户影响。
    选项四错误：CPU 只是众多指标之一，错误率、延迟、依赖调用指标更能直接指向问题，「CPU 不高就没问题」是常见误判。

- type: code
  question: 监控平台要从请求事件中统计各服务的错误率。实现 errorRateByService(logs)：logs 为形如 [{svc, ok}] 的数组，ok 表示该次请求是否成功；返回一个对象，键为服务名，值为该服务错误率的百分比整数（四舍五入，即 Math.round(错误数除以总数再乘 100)）；空数组返回空对象。
  entry: errorRateByService
  starter: |-
    function errorRateByService(logs) {
      // logs 形如 [{svc:"order", ok:true}, {svc:"order", ok:false}]
      // 返回 {服务名: 错误率百分比整数}
    }
  tests:
    - input: [[{svc:"order", ok:true},{svc:"order", ok:false},{svc:"pay", ok:true}]]
      expect: {"order": 50, "pay": 0}
      name: 双服务错误率
    - input: [[{svc:"a", ok:false},{svc:"a", ok:false}]]
      expect: {"a": 100}
      name: 全部失败
    - input: [[]]
      expect: {}
      name: 空日志返回空对象
    - input: [[{svc:"s", ok:true},{svc:"s", ok:false},{svc:"s", ok:true}]]
      expect: {"s": 33}
      name: 四舍五入取整
  solution: |-
    function errorRateByService(logs) {
      const total = {};
      const err = {};
      for (const l of logs) {
        total[l.svc] = (total[l.svc] || 0) + 1;
        if (!l.ok) {
          err[l.svc] = (err[l.svc] || 0) + 1;
        }
      }
      const out = {};
      for (const k in total) {
        out[k] = Math.round((err[k] || 0) * 100 / total[k]);
      }
      return out;
    }
  hint: 先按服务名累加总数与错误数，再用 Math.round 计算百分比。
```
