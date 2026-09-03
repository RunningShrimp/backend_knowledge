---
id: ai-token-quota
title: Token 计费与限流配额
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 按 Token 计费限流：输入输出分开计价，预算比次数更贴近成本
prerequisites: [arch-ratelimit]
links:
  - id: arch-ratelimit
    reason: QPS 限流算法是按 Token 限流的实现基础
  - id: ai-llm-stream
    reason: 流式响应的 usage 要在尾包或对账中统计
  - id: ai-semantic-cache
    reason: 语义缓存是配额之外最大的降本手段
interview:
  q: Token 计费和 QPS 限流有什么不同？流式请求的 usage 怎么统计？
  points: 大模型成本与输入输出 Token 数线性相关，按 Token 维度做限流配额比 QPS 更贴近真实成本；输入与输出单价不同必须分开计价；流式请求的 usage 可由服务端自行计数并在结束事件或尾包返回，也可以异步对账；配额扣减要防并发超卖，通常用原子扣减；免费与付费用户分层配额
sources:
  - name: JavaGuide·大模型 API 调用工程实践
    url: https://javaguide.cn/ai/llm-basis/llm-api-engineering.html
  - name: 支流科技·AI 网关能力对比
    url: https://www.apiseven.com/ai-gateway-comparison
  - name: InfoQ·AI 可观测助力 Agentic 时代确定性工程
    url: https://www.infoq.cn/video/jzSzcszN0dLwv57hvaxk
---

## 生活类比

公交车刷卡与出租车计价器。QPS 限流像公交：上车刷一次卡，不论坐一站还是坐到底，都算「一次」；Token 计费像出租车：里程费（输入 Token）与低速等候费（输出 Token）分开计算，跑了多远付多少钱。

- 类比成立的地方：大模型的成本与「跑多远」成正比，一次请求可能只花十个 Token，也可能吞掉上万 Token，按「次数」限流会让轻请求与重请求付出同样的配额，成本核算失真；计价器（usage 统计）必须由服务端掌握，不能只信乘客口报。
- 类比失效的地方：出租车里程是仪表客观测量的，而 Token 数由模型的分词器（Tokenizer）决定，同一句话中英文、不同模型的 Token 数都不一样；流式场景下输出长度要到生成结束才知道，「打表」必须边跑边记。

## 动画分镜

分镜展示一次请求的计费全链路：请求先过配额闸门，输入被分词计数；流式输出阶段逐段计数，结束时尾包携带 usage 汇总；后台异步对账防漏账，最后展示超额后的降级路径。

```steps
- title: 配额闸门
  desc: 请求进入前检查用户剩余 Token 预算
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="44" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="60" y="92" font-size="12" text-anchor="middle">请求</text><rect x="140" y="55" width="90" height="64" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="185" y="80" font-size="12" text-anchor="middle">配额检查</text><text x="185" y="102" font-size="12" text-anchor="middle">余额 5000</text><rect x="250" y="65" width="50" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="275" y="92" font-size="12" text-anchor="middle">放行</text><line x1="100" y1="87" x2="140" y2="87" stroke="#0284c7" stroke-width="2"/><line x1="230" y1="87" x2="250" y2="87" stroke="#22c55e" stroke-width="2"/></svg>
- title: 输入计 Token
  desc: 提示词经分词器计数，按输入单价记账
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="150" height="36" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="105" y="73" font-size="12" text-anchor="middle">提示词 1200 字符</text><rect x="220" y="50" width="70" height="36" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="255" y="73" font-size="12" text-anchor="middle">800 tok</text><line x1="180" y1="68" x2="220" y2="68" stroke="#7c3aed" stroke-width="2"/><polygon points="220,68 212,64 212,72" fill="#7c3aed"/><rect x="80" y="115" width="160" height="34" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="160" y="137" font-size="12" text-anchor="middle">输入单价 × 输入 Token 数</text></svg>
- title: 输出边跑边记
  desc: 流式生成逐段计数，服务端自行打表
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="60" height="36" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="55" y="83" font-size="12" text-anchor="middle">模型</text><rect x="120" y="60" width="40" height="26" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="140" y="78" font-size="12" text-anchor="middle">+12</text><rect x="175" y="60" width="40" height="26" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="195" y="78" font-size="12" text-anchor="middle">+9</text><rect x="230" y="60" width="40" height="26" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="250" y="78" font-size="12" text-anchor="middle">+15</text><line x1="85" y1="78" x2="120" y2="78" stroke="#22c55e" stroke-width="2"/><line x1="160" y1="78" x2="175" y2="78" stroke="#22c55e" stroke-width="2"/><line x1="215" y1="78" x2="230" y2="78" stroke="#22c55e" stroke-width="2"/><text x="160" y="130" font-size="12" text-anchor="middle">计数器随流式输出累加</text></svg>
- title: 尾包结算
  desc: usage 随结束事件返回，冻结并扣减配额
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="260" height="46" rx="8" fill="#0f172a"/><text x="45" y="68" font-size="12" fill="#e2e8f0">data: {"usage": {"input": 800, "output": 36}}</text><rect x="60" y="110" width="200" height="40" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="160" y="128" font-size="12" text-anchor="middle">账单＝800×输入价＋36×输出价</text><text x="160" y="144" font-size="12" text-anchor="middle">原子扣减用户配额</text></svg>
- title: 异步对账
  desc: 断连与中断的请求靠对账任务补记防漏
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="110" height="50" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="85" y="77" font-size="12" text-anchor="middle">调用流水</text><text x="85" y="95" font-size="12" text-anchor="middle">含中断请求</text><rect x="190" y="55" width="100" height="50" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="240" y="77" font-size="12" text-anchor="middle">对账任务</text><text x="240" y="95" font-size="12" text-anchor="middle">定时核对</text><line x1="140" y1="80" x2="190" y2="80" stroke="#7c3aed" stroke-width="2"/><polygon points="190,80 182,76 182,84" fill="#7c3aed"/><text x="160" y="140" font-size="12" text-anchor="middle">漏记的账按流水补齐</text></svg>
- title: 超额降级
  desc: 余额不足时降级到小模型或引导充值
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="55" cy="90" r="18" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="55" y="95" font-size="12" text-anchor="middle">余额 0</text><rect x="140" y="40" width="140" height="34" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="210" y="62" font-size="12" text-anchor="middle">切到低价小模型</text><rect x="140" y="100" width="140" height="34" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="210" y="122" font-size="12" text-anchor="middle">或返回配额不足</text><line x1="73" y1="82" x2="140" y2="57" stroke="#ca8a04" stroke-width="2"/><line x1="73" y1="98" x2="140" y2="117" stroke="#94a3b8" stroke-width="2"/></svg>
```

## 正文讲解

大模型的成本模型与普通接口完全不同：一次调用的开销取决于输入与输出的 Token 数，而不是调用次数。两个 Token 数差异巨大——同一句话中英文的 Token 数不同（中文通常一字一到两个 Token），不同模型分词器也不同。因此配额体系必须回答三个问题：怎么计价、怎么限流、流式场景怎么统计。

计价上，输入与输出单价不同（输出通常更贵），要分开计数、分开计价，成本公式是「输入 Token×输入单价＋输出 Token×输出单价」。工程实现建议用整数运算或定点小数，避免浮点误差在亿级请求下累积成对不上账。

限流上，QPS 只能防「次数」，防不了「单次超大请求」：攻击者一个请求塞进十万 Token 的输入，QPS 限流形同虚设。按 Token 维度做令牌桶（预算按 Token 充值、请求按消耗扣减）才与成本对齐；实践中常两者叠加——QPS 挡洪水，Token 预算挡大账单。配额扣减必须原子化（如 Redis 的原子扣减或数据库行锁），否则并发请求会把 1000 Token 余额扣出 1500 的账，这就是超卖。成熟 AI 网关已把 Token 预算、按租户配额做成标准能力（截至 2026-09）。

流式场景的 usage 统计是面试高频追问。难点是输出 Token 数在生成结束前不可知，且客户端可能中途断开。常用方案有两种：一是在最后一个事件（尾包）携带 usage 汇总，前端正常结束就用它结算；二是服务端对输出自行「打表」计数并落调用流水，客户端断开、超时、服务端异常的场景靠异步对账任务按流水补记——大模型应用按 Token 计费加输出不确定的特性，使这条账务链路成为可观测与对账的必答题。省钱的另一面是少调模型，语义缓存（见语义缓存与成本优化）与配额体系互为补充。

```quiz
- type: single
  question: 大模型开放平台要设计「按成本公平」的限流，下列方案最合理的是？
  options:
    - 对所有用户统一 10 QPS 限流
    - 按 Token 维度做令牌桶，请求按输入输出消耗扣减预算，可叠加 QPS 防洪水
    - 按并发连接数限流即可覆盖一切
    - 按客户端 IP 限流，每个 IP 每天 100 次
  answer: 1
  explain: |-
    选项 A 错：QPS 只计次数，一次 10 Token 的请求与一次 10 万 Token 的请求被等同对待，成本约束失真。
    选项 B 对：Token 预算与真实成本线性对齐；叠加 QPS 层可以挡住高频小请求的洪水，两层各管一件事。
    选项 C 错：并发数限制吞吐，不约束单次请求的体积，超长输入仍可绕过。
    选项 D 错：IP 可伪造可共享（同一出口 NAT 后大量真实用户），且同样不反映成本。
- type: scenario
  scenario: |-
    某平台按「客户端上报的 usage」计费。上线后财务发现账目偏低：一部分用户反馈「答到一半页面关了」，这些请求的客户端没有上报任何 usage；还有少量恶意客户端被发现篡改上报数据少报输出 Token。
  question: 计费链路最应该补上的机制是？
  options:
    - 让前端在页面关闭前弹窗提醒用户等待上报完成
    - 服务端自行统计输入输出 Token 并落调用流水，尾包返回 usage，异常中断靠异步对账补记，客户端上报只做参考
    - 把所有回答改成一次性非流式返回，避免中断
    - 对篡改数据的用户提高单价惩罚
  answer: 1
  explain: |-
    选项 A 错：页面关闭、断网、杀进程都无法保证前端执行任何代码，靠客户端自觉天然不可靠。
    选项 B 对：计费依据必须在服务端闭环：输入侧请求进来即计数，输出侧边流式边计数落流水，正常结束用尾包 usage，中断与异常由对账任务按流水补记；客户端上报只能用于展示。
    选项 C 错：放弃流式牺牲了核心体验，且服务端仍要解决「生成到一半连接失败」的计数问题，治标不治本。
    选项 D 错：惩罚不解决漏计与篡改的根因，账务正确性要靠服务端计量与对账保证。
- type: code
  question: 实现一个简化的 Token 计费函数 calcBill(promptTokens, completionTokens)。计价规则：输入 2 厘/千 Token，输出 6 厘/千 Token（1 厘＝0.001 元）；每部分费用向上取整到整数厘。返回对象 {input, output, total}，total 为两部分之和。
  entry: calcBill
  starter: |-
    function calcBill(promptTokens, completionTokens) {
      // 输入 2 厘/千 Token，输出 6 厘/千 Token
      // 分别向上取整到整数厘，返回 {input, output, total}
    }
  tests:
    - input: [1000, 1000]
      expect: {"input": 2, "output": 6, "total": 8}
      name: 整千 Token 精确计价
    - input: [1, 1]
      expect: {"input": 1, "output": 1, "total": 2}
      name: 不足千 Token 向上取整
    - input: [0, 1500]
      expect: {"input": 0, "output": 9, "total": 9}
      name: 零输入不计费
    - input: [2500, 700]
      expect: {"input": 5, "output": 5, "total": 10}
      name: 混合数量取整正确
  solution: |-
    function calcBill(promptTokens, completionTokens) {
      const input = Math.ceil((promptTokens * 2) / 1000);
      const output = Math.ceil((completionTokens * 6) / 1000);
      return { input: input, output: output, total: input + output };
    }
  hint: 单价与 Token 数相乘后除以 1000，用 Math.ceil 向上取整，注意零输入的边界。
```
