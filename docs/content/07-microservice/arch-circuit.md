---
id: arch-circuit
title: 熔断、降级与舱壁隔离
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 依赖持续失败时快速失败并降级，防止故障拖垮自身
prerequisites: ["dist-retry"]
links:
  - id: arch-ratelimit
    reason: 限流是主动拒绝超额请求，熔断是依赖故障后的被动止血
  - id: dist-retry
    reason: 重试会放大故障流量，熔断器负责掐断重试风暴
  - id: dist-idempotent
    reason: 降级与重试并存时操作必须可幂等
interview:
  q: 熔断、降级、舱壁隔离分别是什么？
  points: 熔断器三态 closed、open、half-open，失败率超阈值后快速失败；降级返回兜底结果保住主流程；舱壁用线程池或信号量隔离不同依赖，防止一个依赖耗尽全部资源
sources:
  - name: 腾讯云开发者社区
    url: https://cloud.tencent.com/developer/article/2442037
  - name: Sentinel 官方文档
    url: https://sentinelguard.io/zh-cn/docs/introduction.html
  - name: 美团技术团队（服务容错模式）
    url: https://tech.meituan.com/2016/11/11/service-fault-tolerant-pattern.html
---

## 生活类比

家里的空气开关（保险丝）。电器短路电流暴涨，空气开关自动跳闸（熔断打开），全屋断电避免线路起火；跳闸后你不会一直反复合闸，而是先排查故障，过一会儿轻推一下试试（半开探测），能合上就恢复供电（闭合），合不上再次跳闸。

- 类比成立之处：超载自动断开、冷却后再试探、成功才恢复，这正是熔断器三态转换的完整逻辑；快速断开保护的是整条线路（调用方自身资源）不被烧毁。
- 类比失效之处：空气开关保护的是「自家的电线」，而熔断器保护的是「调用方自己不被下游拖垮」，方向上更像「发现常叫的那家外卖总不接单，今晚就改吃泡面（降级）」，而非切断电源。

## 动画分镜

镜头跟随一笔下单请求冲向推荐服务，请求箭头在半路越积越红；一个标着 OPEN 的红色开关「啪」地弹开，后续箭头被挡下并掉头变成「兜底数据」绿色包裹；冷却后开关弹到半开，一支黄色小箭头试探穿过，绿灯亮起开关闭合。

```steps
- title: 依赖持续超时
  desc: 下游推荐服务变慢，上游线程池被等待拖垮
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="86" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="28" y="95" font-size="12">下单服务</text><line x1="106" y1="90" x2="196" y2="90" stroke="#ef4444" stroke-width="2"/><text x="110" y="80" font-size="12" fill="#ef4444">超时超时</text><rect x="196" y="66" width="100" height="48" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="202" y="95" font-size="12">推荐服务</text><text x="52" y="150" font-size="12" fill="#ef4444">线程池被等待拖垮</text></svg>
- title: 触发熔断
  desc: 失败率超过阈值，熔断器跳闸进入 open 状态
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="86" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="28" y="95" font-size="12">下单服务</text><rect x="150" y="56" width="70" height="68" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="160" y="95" font-size="14" fill="#b91c1c">OPEN</text><line x1="106" y1="90" x2="150" y2="90" stroke="#ef4444" stroke-width="2"/><line x1="220" y1="90" x2="244" y2="90" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/><text x="212" y="74" font-size="12" fill="#ef4444">阻断</text></svg>
- title: 降级兜底
  desc: 被拒请求不再空等，返回默认值或缓存数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="86" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="28" y="95" font-size="12">下单服务</text><path d="M 106 90 L 150 90 L 150 60 L 210 60" fill="none" stroke="#16a34a" stroke-width="2"/><text x="140" y="50" font-size="12" fill="#16a34a">返回热门商品兜底</text><rect x="210" y="40" width="80" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="218" y="65" font-size="12">降级数据</text><text x="52" y="140" font-size="12" fill="#6b7280">快速失败不空等</text></svg>
- title: 半开探测
  desc: 冷却结束后放行少量试探请求验证下游
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="86" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="28" y="95" font-size="12">下单服务</text><rect x="150" y="56" width="70" height="68" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/><text x="156" y="85" font-size="13">HALF</text><text x="156" y="105" font-size="13">OPEN</text><line x1="106" y1="90" x2="150" y2="90" stroke="#eab308" stroke-width="2"/><line x1="220" y1="90" x2="262" y2="90" stroke="#16a34a" stroke-width="2"/><text x="222" y="80" font-size="12" fill="#16a34a">试探</text></svg>
- title: 恢复闭合
  desc: 探测成功回到 closed 状态，流量恢复正常
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="86" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="28" y="95" font-size="12">下单服务</text><rect x="150" y="56" width="70" height="68" rx="8" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="154" y="95" font-size="13" fill="#166534">CLOSED</text><line x1="106" y1="90" x2="150" y2="90" stroke="#16a34a" stroke-width="2"/><line x1="220" y1="90" x2="262" y2="90" stroke="#16a34a" stroke-width="2"/><text x="108" y="150" font-size="12" fill="#16a34a">探测成功恢复正常</text></svg>
- title: 舱壁隔离
  desc: 每个依赖独立线程池配额，故障只烧光自己的隔舱
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="60" width="86" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="28" y="95" font-size="12">调用方</text><line x1="102" y1="75" x2="180" y2="50" stroke="#16a34a" stroke-width="2"/><line x1="102" y1="105" x2="180" y2="130" stroke="#ef4444" stroke-width="2"/><rect x="180" y="32" width="116" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="188" y="54" font-size="12">商品线程池 正常</text><rect x="180" y="114" width="116" height="34" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="188" y="136" font-size="12">推荐线程池 烧光</text></svg>
```

## 正文讲解

上线没多久的下单服务突然全线超时，排查发现根因在推荐服务数据库慢查询——推荐服务慢了，下单服务的线程却都堵在等推荐接口返回，线程池耗尽，连不依赖推荐的健康检查都响应不了。一个下游故障，拖死了整个上游。这就是级联故障（Cascading Failure），熔断、降级与舱壁隔离是对付它的三件套。

熔断器（Circuit Breaker）的灵感来自电路保险丝。它有三种状态：关闭（closed）时请求正常通过，同时统计失败率；失败率超过阈值就跳闸进入打开（open）状态，之后一段时间内所有请求直接快速失败，不再真的调用下游——下游得到喘息，上游也不再浪费线程等待；打开状态持续一段冷却时间后进入半开（half-open），放行少量探测请求，成功则回到关闭，失败则再次打开。以 Resilience4j、Sentinel 为例都实现了这套状态机。

光快速失败还不够，用户体验不能是一句报错。降级（Degradation）就是「退而求其次」：推荐挂了就返回热门商品兜底，评论挂了就隐藏评论区，主流程保住，次要能力牺牲。

舱壁隔离（Bulkhead）则来自轮船的防水隔舱：给每个下游依赖分配独立的线程池或信号量配额。推荐服务再慢，也只烧光自己那 10 个线程，商品主数据的 90 个线程安然无恙。三者合起来，把「一个依赖拖垮全站」变成「一个依赖降级运行」。

```quiz
- type: multi
  question: 关于熔断器（以 Resilience4j、Sentinel 为例）的状态机，下列说法正确的有？
  options:
    - closed 状态下请求正常放行，同时统计失败率
    - open 状态下请求被快速失败，不会真正调用下游
    - half-open 状态放行试探请求，成功则回到 closed
    - 熔断后流量会被均匀分发到所有实例继续重试
  answer: [0, 1, 2]
  explain: |-
    选项一正确：closed 是常态，放行请求并依据滑动窗口统计失败率或慢调用比例。
    选项二正确：open 的意义就在于停止调用下游，让故障方喘息并避免上游资源被无效等待耗尽。
    选项三正确：half-open 用小流量探测，下游恢复则闭合熔断器，仍故障则重新打开。
    选项四错误：熔断是直接拒绝并走降级逻辑，不是把流量均匀重试到其他实例；继续重试反而会放大故障（重试风暴）。

- type: scenario
  scenario: |-
    大促期间推荐服务数据库故障，商品详情页调用推荐接口一直超时。
    越来越多的详情页请求线程卡在等待推荐返回，整个详情页逐渐不可用，连商品基础信息都加载不出来。
  question: 下列处置组合中最合理的是？
  options:
    - 对推荐接口无限重试，直到它恢复为止
    - 熔断推荐接口，降级返回热门商品兜底，并为推荐调用配置独立线程池
    - 把推荐接口的客户端超时时间调大到 60 秒，等它慢慢恢复
    - 立即重启推荐服务的所有实例，其他一切不动
  answer: 1
  explain: |-
    选项一错误：下游已故障时重试只会放大流量（重试风暴），让上游线程更快耗尽。
    选项二正确：熔断停止无效等待，降级保住详情页主体验，舱壁隔离保证推荐故障烧不掉其他依赖的线程，是标准组合拳。
    选项三错误：超时调大让每个请求占用线程更久，资源耗尽更快，方向完全相反；超时应小于上游能容忍的等待上限。
    选项四错误：根因在数据库且重启不能解决，盲目重启还会让其他依赖它的调用同时抖动，应先熔断止血再排查根因。

- type: code
  question: 模拟熔断器状态机。实现 breaker(results, failThreshold, probeGap)：results 为按顺序的调用结果数组（true 成功，false 失败）。规则：closed 下连续失败达到 failThreshold 次进入 open；open 下每次调用被拒绝（结果值不生效），每被拒绝一次冷却计数加 1，计数达到 probeGap 后下一次调用转为半开探测，探测这次使用当前结果——成功则回到 closed 并清零连击，失败则回到 open 并重置冷却；closed 下任何成功都会清零连击。函数返回最终状态字符串，取值 closed、open、half-open 之一。
  entry: breaker
  starter: |-
    function breaker(results, failThreshold, probeGap) {
      // results 形如 [true, false, false]
      // 返回 "closed" / "open" / "half-open"
    }
  tests:
    - input: [[true, true, false, false], 2, 2]
      expect: "open"
      name: 连续失败触发熔断
    - input: [[false, false, true, false, true, true], 2, 1]
      expect: "closed"
      name: 半开探测成功恢复
    - input: [[true, true, true], 5, 1]
      expect: "closed"
      name: 未达阈值保持闭合
    - input: [[false, true, false, false, true, false, false], 2, 2]
      expect: "open"
      name: 探测失败重回熔断
  solution: |-
    function breaker(results, failThreshold, probeGap) {
      let state = "closed";
      let streak = 0;
      let cooldown = 0;
      for (const ok of results) {
        if (state === "closed") {
          if (ok) {
            streak = 0;
          } else {
            streak++;
            if (streak >= failThreshold) {
              state = "open";
              cooldown = 0;
            }
          }
        } else if (state === "open") {
          cooldown++;
          if (cooldown >= probeGap) {
            state = "half-open";
          }
        } else {
          if (ok) {
            state = "closed";
            streak = 0;
          } else {
            state = "open";
            cooldown = 0;
          }
        }
      }
      return state;
    }
  hint: 用三个变量记录状态、连续失败次数与冷却计数，按状态机逐个处理结果。
```
