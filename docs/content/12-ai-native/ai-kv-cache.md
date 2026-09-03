---
id: ai-kv-cache
title: KV Cache 与 Prefix Caching
module: 12-AI原生后端与2026趋势
level: L3
hot2026: true
oneLiner: 前缀算过的 KV 结果存下来复用，命中即省时间省算力
prerequisites: [ai-inference-serving, cache-why]
links:
  - id: ai-inference-serving
    reason: 分页式 KV Cache 管理是 Prefix Caching 的物理基础
  - id: cache-why
    reason: 用空间换时间的缓存思维在推理层再度上演
interview:
  q: Prefix Caching 命中的条件是什么？多轮对话怎么最大化吃到缓存？
  points: 命中要求前缀 token 序列逐个完全一致且按缓存块对齐；稳定的 system prompt 放在最前收益最大；多轮对话历史必须按原始顺序只追加不改写；工具清单等模板内容也要前置且版本稳定；命中可跳过预填充阶段，降低 TTFT 并节省算力；缓存受显存容量约束，需要淘汰策略与请求路由亲和配合
sources:
  - name: vLLM 官方文档·Automatic Prefix Caching
    url: https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/
  - name: vLLM 官方设计文档·V1 Prefix Caching
    url: https://docs.vllm.ai/en/v0.24.0/design/v1/prefix_caching.html
  - name: CSDN·大模型应用开发面试题（2025 整理）
    url: https://blog.csdn.net/weixin_53697800/article/details/150583886
---

## 生活类比

追剧看前情。每集新剧情（新请求）开头都有一段前情提要：剧名片头（system prompt）加已看过的旧集（对话历史）。聪明的播放器（推理引擎）发现「前 20 集你已看过且一集没跳」，就从第 21 集直接播（复用已算好的 KV），不用重新放一遍给你「补课」（重新预填充）。

- 类比成立的地方：「前面完全一致才能跳过」正是前缀匹配的苛刻条件——第 7 集哪怕换一句台词，后面的都得重看；补课时间省下来，新剧情立刻开播（TTFT 下降）。
- 类比失效的地方：播放记录永久保存，而 KV 缓存受显存容量限制，放不下会按策略淘汰（LRU）；而且缓存以「块」为单位对齐，不是逐字符匹配——差一个 token 的是从所在块起失效，同类比「整集重看」粒度不同。

## 动画分镜

分镜先解释 KV Cache 为什么存在（解码每一步都要回看全部历史），再展示两次请求的对比：请求二的前缀与请求一逐块哈希相同，命中的块直接复用、只对新增 token 做预填充；随后演示新 KV 写回与显存不足时的淘汰。

```steps
- title: 为何要缓存
  desc: 解码每步都要回看全部历史 token
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="12" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><circle cx="90" cy="90" r="12" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><circle cx="140" cy="90" r="12" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><circle cx="190" cy="90" r="12" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="190" y="95" font-size="12" text-anchor="middle">新</text><line x1="190" y1="78" x2="52" y2="78" stroke="#ca8a04" stroke-width="2" stroke-dasharray="4 3"/><line x1="190" y1="78" x2="102" y2="78" stroke="#ca8a04" stroke-width="2" stroke-dasharray="4 3"/><line x1="190" y1="78" x2="152" y2="78" stroke="#ca8a04" stroke-width="2" stroke-dasharray="4 3"/><text x="160" y="140" font-size="12" text-anchor="middle">新 token 的注意力要看所有历史</text></svg>
- title: KV 存下来
  desc: 历史 token 的 KV 缓存避免逐步重算
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="120" height="50" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="85" y="82" font-size="12" text-anchor="middle">KV Cache</text><text x="85" y="100" font-size="12" text-anchor="middle">历史算过的 K、V</text><rect x="205" y="60" width="90" height="50" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="250" y="82" font-size="12" text-anchor="middle">只算新 token</text><text x="250" y="100" font-size="12" text-anchor="middle">增量解码</text><line x1="145" y1="85" x2="205" y2="85" stroke="#22c55e" stroke-width="2"/><polygon points="205,85 197,81 197,89" fill="#22c55e"/><text x="160" y="140" font-size="12" text-anchor="middle">显存换时间的基本盘</text></svg>
- title: 前缀分块哈希
  desc: 请求前缀按块切分并计算块哈希
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="60" height="36" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="55" y="78" font-size="12" text-anchor="middle">sys</text><rect x="85" y="55" width="60" height="36" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="115" y="78" font-size="12" text-anchor="middle">历史1</text><rect x="145" y="55" width="60" height="36" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="175" y="78" font-size="12" text-anchor="middle">历史2</text><rect x="205" y="55" width="90" height="36" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="250" y="78" font-size="12" text-anchor="middle">新问题</text><text x="115" y="120" font-size="12" text-anchor="middle" fill="#0284c7">h1</text><text x="175" y="120" font-size="12" text-anchor="middle" fill="#0284c7">h2</text><text x="250" y="120" font-size="12" text-anchor="middle" fill="#b45309">h3 新</text></svg>
- title: 命中复用
  desc: 哈希相同的块直接复用已有 KV
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="60" height="36" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="55" y="78" font-size="12" text-anchor="middle">命中</text><rect x="85" y="55" width="60" height="36" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="115" y="78" font-size="12" text-anchor="middle">命中</text><rect x="145" y="55" width="60" height="36" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="175" y="78" font-size="12" text-anchor="middle">重算</text><line x1="115" y1="105" x2="115" y2="130" stroke="#22c55e" stroke-width="2"/><text x="160" y="155" font-size="12" text-anchor="middle">只对新问题部分做预填充</text><text x="55" y="130" font-size="12" text-anchor="middle" fill="#16a34a">跳过预填充</text></svg>
- title: 写回与淘汰
  desc: 新 KV 写入缓存，显存不足按 LRU 淘汰
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="130" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="90" y="78" font-size="12" text-anchor="middle">缓存池</text><text x="90" y="100" font-size="12" text-anchor="middle">新块写入</text><rect x="205" y="55" width="90" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="250" y="78" font-size="12" text-anchor="middle">显存不足</text><text x="250" y="100" font-size="12" text-anchor="middle">LRU 淘汰</text><line x1="155" y1="85" x2="205" y2="85" stroke="#94a3b8" stroke-width="2"/><text x="160" y="150" font-size="12" text-anchor="middle">长期不用的前缀会被挤出</text></svg>
- title: 收益结算
  desc: 命中降低 TTFT 与算力，命中数进监控
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="120" height="70" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="90" y="75" font-size="12" text-anchor="middle">TTFT 3.2s → 0.4s</text><text x="90" y="100" font-size="12" text-anchor="middle">预填充 token −80%</text><rect x="190" y="50" width="100" height="70" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="240" y="75" font-size="12" text-anchor="middle">命中率 72%</text><text x="240" y="100" font-size="12" text-anchor="middle">进监控看板</text><line x1="150" y1="85" x2="190" y2="85" stroke="#7c3aed" stroke-width="2"/><polygon points="190,85 182,81 182,89" fill="#7c3aed"/><text x="160" y="155" font-size="12" text-anchor="middle">多轮对话与固定 system prompt 收益最大</text></svg>
```

## 正文讲解

KV Cache 是一切推理优化的地基。Transformer 自回归解码有个昂贵的性质：每生成一个新 token，都要让它与「全部历史 token」做注意力运算。如果每步都重算历史的 Key、Value，成本随序列长度平方级膨胀；把历史的 K、V 缓存在显存里、每步只算增量，就是 KV Cache——典型的显存换时间。代价是显存占用随并发与序列长度快速上涨，这也是上一篇 PagedAttention 要解决的问题。

Prefix Caching（前缀缓存）则是「缓存复用的复用」：不同请求的前缀往往大量重复——所有用户共享同一段 system prompt，多轮对话的第 N 轮完整包含前 N-1 轮。既然前缀相同，算出来的 KV 就相同，何必每次重算？实现上按 PagedAttention 的块粒度做：每块内容算哈希，请求到来时从头部逐块匹配，哈希链一致的块直接复用已缓存的 KV，只对分叉之后的新 token 做预填充。vLLM 中对应 enable_prefix_caching 配置（截至 2026-09，V1 引擎下自动前缀缓存默认开启），官方文档明确其收益是降低 TTFT 与节省算力。

对后端工程师，真正值钱的是「怎么设计请求结构让命中率最大化」，这也是 L3 级别的系统设计考点。第一，稳定内容放最前：system prompt、工具清单、few-shot 示例全部前置且保持字节级稳定——在 system prompt 里插入当前时间戳或用户名，等于每轮都换前缀，命中归零。第二，追加式历史：多轮对话严格按原始顺序追加消息，不要重排、不要在中间改写，格式序列化要确定（同一对话每次拼出的 token 序列必须完全相同）。第三，运维配套：缓存受显存容量约束、按 LRU 淘汰，相同前缀的请求最好路由到同一实例（路由亲和）提升命中；命中率、命中 token 数要进监控看板。

最后辨析一个易混点：Prefix Caching 复用的是「token 级的计算中间态」，对用户不可见、永远正确；语义缓存（下一篇）复用的是「响应级答案」，存在误命中风险需要阈值控制。两者作用在链路的不同层，常同时部署。

```quiz
- type: design
  question: 你的产品是多轮对话助手，全体用户共享一段很长的 system prompt。请设计 Prefix Caching 的最大化命中方案，并说明哪些改动会破坏命中。
  background: |-
    面试真题背景：考察是否理解前缀匹配的苛刻条件（token 逐位一致＋块对齐），以及把「缓存友好」落到请求结构设计与运维配套上的能力。
  rubric:
    - 说清命中条件：前缀 token 序列逐位完全一致且按缓存块对齐，任何一处不同即从该处起失效
    - system prompt 与工具清单前置、版本化、字节级稳定，改动走灰度并意识到会导致全量缓存失效
    - 多轮对话历史只追加不改写，消息序列化确定性（顺序、格式固定），不在中间插入时间戳、用户名等变化内容
    - 指出按块对齐的细节：少量 token 差异只使所在块及之后失效，前缀越长命中收益越大
    - 运维配套：显存容量与 LRU 淘汰策略、相同前缀请求的路由亲和、命中率与命中 token 数上报监控
    - 效果验证：对比命中前后的 TTFT、预填充 token 量与成本变化，给出量化口径
    - 说明失效场景与权衡：淘汰抖动、多实例负载均衡破坏亲和、为凑前缀把可变内容塞进 system prompt 的代价
    - 能区分 Prefix Caching（token 级、无损）与语义缓存（响应级、有误命中风险）的层次差异
  reference: |-
    参考要点：请求结构按「system prompt（版本化、稳定）→ 对话历史（只追加）→ 当前问题」组织；每次发布 system prompt 相当于缓存冷启动，应在低峰灰度；序列化用固定模板拼装避免浮动内容混入；监控按「命中 token 数/总前缀 token 数」统计命中率；多实例部署用会话粘性或前缀哈希路由；收益以 TTFT 与预填充算力节省量化；最后补充与语义缓存的分层关系，展示链路级视野。
- type: single
  question: 多轮对话场景中，下列哪个改动最可能导致 Prefix Caching 大面积失效？
  options:
    - 在已有对话末尾追加一条新的用户消息
    - 在 system prompt 开头插入当前时间戳（精确到秒）
    - 把输出 max_tokens 从 1024 调到 2048
    - 把 temperature 从 0.7 调到 0.5
  answer: 1
  explain: |-
    选项 A 错：末尾追加不改变前缀，历史部分的 KV 全部命中，这正是缓存友好的追加式设计。
    选项 B 对：时间戳位于最前缀，每次请求前缀第一个块就不同，后面全部内容都无法命中，是典型的「缓存杀手」；需要时间应放在提示词末尾或以变量注入在尾部。
    选项 C 错：max_tokens 只影响生成长度上限，不改变输入前缀的 token 序列。
    选项 D 错：temperature 影响采样随机性，与输入前缀的 KV 缓存无关。
- type: code
  question: 实现前缀命中计算 cachedTokens(cached, fresh, blockSize)：cached 是缓存中已有请求的 token 序列，fresh 是新请求的 token 序列。先计算两者的最长公共前缀长度 lcp（逐个比较 token），再按块对齐取整：命中 token 数＝floor(lcp / blockSize) × blockSize，返回该数值。
  entry: cachedTokens
  starter: |-
    function cachedTokens(cached, fresh, blockSize) {
      // 1. 逐个比较求最长公共前缀长度 lcp
      // 2. 按块对齐向下取整并返回命中 token 数
    }
  tests:
    - input: [[1, 2, 3, 4, 5, 6], [1, 2, 3, 9, 9], 4]
      expect: 0
      name: 公共前缀不满一块不命中
    - input: [[1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 9], 4]
      expect: 4
      name: 整块命中
    - input: [[1, 2, 3], [1, 2, 3], 2]
      expect: 2
      name: 末尾零头按块丢弃
    - input: [[7], [8], 4]
      expect: 0
      name: 首位不同零命中
  solution: |-
    function cachedTokens(cached, fresh, blockSize) {
      let i = 0;
      while (i < cached.length && i < fresh.length && cached[i] === fresh[i]) {
        i++;
      }
      return Math.floor(i / blockSize) * blockSize;
    }
  hint: 先双指针求 lcp，再除以 blockSize 向下取整后乘回去；注意「差一点不满一块也算不命中」。
```
