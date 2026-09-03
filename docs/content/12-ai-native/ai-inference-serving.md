---
id: ai-inference-serving
title: 推理服务与 vLLM
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 自建推理服务：分页显存与连续批处理把吞吐拉满
prerequisites: [ai-llm-stream]
links:
  - id: ai-llm-stream
    reason: 推理服务是流式输出的上游生产者
  - id: ai-kv-cache
    reason: Prefix Caching 是推理显存优化的深入话题
  - id: ai-gateway
    reason: 推理集群上游由 AI 网关承接流量治理
interview:
  q: vLLM 为什么吞吐高？PagedAttention 解决了什么问题？
  points: 传统做法按最大输出长度为每个请求预留显存，内部碎片严重；PagedAttention 把 KV Cache 切成固定大小的块按需分配，用块表管理，思想类似操作系统虚拟内存分页；Continuous Batching 在每步解码后动态插入新请求，不必等整批结束；吞吐量与首 Token 延迟 TTFT 存在权衡；截至 2026-09 vLLM 已迭代至 v0.28.0（2026-08-26 发布），SGLang 等引擎也是常见选型讨论对象
sources:
  - name: GitHub·vllm-project/vllm Releases
    url: https://github.com/vllm-project/vllm/releases
  - name: CSDN·大模型应用开发面试题（2025 整理）
    url: https://blog.csdn.net/weixin_53697800/article/details/150583886
  - name: InfoQ·中国软件技术发展洞察和趋势预测研究报告 2026
    url: https://www.infoq.cn/minibook/p1vg8jZCDe63u4WFq9NL
---

## 生活类比

餐厅的座位管理。老式批处理（Static Batching）像旅游团包桌：必须凑满一桌、统一开席、全部吃完才翻台——先到的客人要等没点单的凑齐，饭量小的占着大桌浪费座位。vLLM 的 Continuous Batching 像火锅店的流水位：谁吃完谁走，空位立刻安排排队的下一位入座。

- 类比成立的地方：「座位＝显存，翻台率＝吞吐」。旅游团模式下单桌必须等最慢的人吃完（等最长序列生成完），火锅模式让 GPU 几乎没有空转，这正是 vLLM 吞吐优势的来源。
- 类比失效的地方：火锅座位本来就一张一张卖；而传统推理服务是「给每位客人按他可能的饭量上限包下整桌」，哪怕他只吃一碗——这就是显存碎片。PagedAttention 才是把整桌拆成可拼装的小凳按需加座，这个细节类比里没有，需要单独理解。

## 动画分镜

分镜展示推理服务的核心机制：请求到达后 Prompt 预填充生成 KV；批内请求逐 token 解码；某请求完成后显存块立即释放，新请求在下一步解码时动态加入批次；最后对比静态批处理的等待与浪费。

```steps
- title: 请求排队
  desc: 请求到达后进入等待队列候批
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="60" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="50" y="95" font-size="12" text-anchor="middle">请求 A</text><rect x="20" y="120" width="60" height="34" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="50" y="142" font-size="12" text-anchor="middle">请求 B</text><rect x="200" y="60" width="100" height="60" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="250" y="86" font-size="12" text-anchor="middle">推理引擎</text><text x="250" y="104" font-size="12" text-anchor="middle">GPU</text><line x1="80" y1="90" x2="200" y2="90" stroke="#7c3aed" stroke-width="2"/><polygon points="200,90 192,86 192,94" fill="#7c3aed"/><text x="160" y="45" font-size="12" text-anchor="middle">队列先到先服务</text></svg>
- title: 预填充
  desc: 一次前向算完 Prompt 的 KV Cache
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="65" width="110" height="44" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="80" y="84" font-size="12" text-anchor="middle">Prompt 500 tok</text><text x="80" y="102" font-size="12" text-anchor="middle">并行预填充</text><rect x="205" y="65" width="90" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="250" y="84" font-size="12" text-anchor="middle">KV Cache</text><text x="250" y="102" font-size="12" text-anchor="middle">就绪</text><line x1="135" y1="87" x2="205" y2="87" stroke="#22c55e" stroke-width="2"/><polygon points="205,87 197,83 197,91" fill="#22c55e"/><text x="160" y="45" font-size="12" text-anchor="middle">Prefill 决定首 Token 延迟</text></svg>
- title: 分块占显存
  desc: KV Cache 按固定块分配，用多少占多少
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="40" height="40" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><rect x="70" y="60" width="40" height="40" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><rect x="110" y="60" width="40" height="40" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><rect x="150" y="60" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="190" y="60" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="230" y="60" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="60" y="85" font-size="12" text-anchor="middle" fill="#166534">A</text><text x="130" y="85" font-size="12" text-anchor="middle" fill="#166534">A</text><text x="90" y="85" font-size="12" text-anchor="middle" fill="#166534">B</text><text x="160" y="140" font-size="12" text-anchor="middle">逻辑块表映射，碎片极小</text></svg>
- title: 逐 token 解码
  desc: 批内所有请求每步各生成一个 token
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="120" height="34" rx="6" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="85" y="62" font-size="12" text-anchor="middle">请求 A：今天…</text><rect x="25" y="100" width="120" height="34" rx="6" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="85" y="122" font-size="12" text-anchor="middle">请求 B：你好…</text><rect x="205" y="65" width="90" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="250" y="84" font-size="12" text-anchor="middle">同一步解码</text><text x="250" y="102" font-size="12" text-anchor="middle">两个新 token</text><line x1="145" y1="57" x2="205" y2="80" stroke="#7c3aed" stroke-width="2"/><line x1="145" y1="117" x2="205" y2="94" stroke="#7c3aed" stroke-width="2"/></svg>
- title: 动态入批
  desc: A 完成释放块，B 队列新请求即刻补位
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="80" height="36" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="60" y="78" font-size="12" text-anchor="middle">A 完成</text><rect x="20" y="110" width="80" height="36" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="60" y="133" font-size="12" text-anchor="middle">C 入批</text><rect x="200" y="75" width="100" height="50" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="250" y="96" font-size="12" text-anchor="middle">B、C 同批解码</text><text x="250" y="114" font-size="12" text-anchor="middle">无需等整批结束</text><line x1="100" y1="128" x2="200" y2="105" stroke="#22c55e" stroke-width="2"/><polygon points="200,105 192,102 194,110" fill="#22c55e"/><line x1="100" y1="73" x2="150" y2="60" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 3"/></svg>
- title: 吞吐对比
  desc: 静态批等待浪费，连续批近乎满载
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="270" height="26" rx="4" fill="#fecaca" stroke="#ef4444" stroke-width="2"/><text x="35" y="63" font-size="12">静态批：等最慢的＋空座浪费</text><rect x="25" y="95" width="270" height="26" rx="4" fill="#bbf7d0" stroke="#22c55e" stroke-width="2"/><text x="35" y="113" font-size="12">连续批：随完随补，GPU 近乎满载</text><text x="160" y="155" font-size="12" text-anchor="middle">吞吐翻倍量级的来源</text></svg>
```

## 正文讲解

大模型推理服务难做，根源在自回归生成：输出一个 token 接一个 token，请求占用 GPU 的时间从毫秒级拉长到秒级甚至分钟级，而且每个请求都要在显存里维护一份不断增长的 KV Cache。两条核心技术决定了服务的吞吐上限，也是面试必问的 vLLM 两大支柱。

PagedAttention 解决显存浪费。传统做法为每个请求按「最大输出长度」预留一段连续显存放 KV Cache，实际输出往往远短于上限，预留的部分就是碎片——有统计口径下浪费可达一半以上，直接限制了能并发服务的请求数。PagedAttention 借鉴操作系统虚拟内存分页：把 KV Cache 切成固定大小的块（Block），按需分配、逻辑连续物理离散，用块表（Block Table）映射。碎片没了，同卡能塞下更多并发请求；同一个 Prompt 的相同前缀还能共享物理块（这正是 Prefix Caching 的物理基础）。

Continuous Batching 解决 GPU 空转。静态批处理要凑一批请求、全部生成完才整批释放，批里最快的请求干等最慢的。连续批处理把「入批」粒度降到解码步级别：每生成一步就检查一次，有请求完成就释放显存、队列里的新请求立刻在下一步加入，GPU 的算力几乎始终有活干。两者叠加，vLLM 相对朴素实现的吞吐提升可达数倍到一个数量级（社区观察）。

工程权衡与选型：吞吐（总处理量）与 TTFT（Time To First Token，首 Token 延迟）常互相牵制——批越大吞吐越高，但每个请求分到的算力越少、首字越慢，交互式产品要压批大小、离线批处理可放开。部署参数如 gpu_memory_utilization、max_model_len 决定显存预算与单请求上限，配置过满会 OOM。截至 2026-09，vLLM 保持高频迭代（v0.28.0，2026-08-26 发布，GitHub 逾 9 万 star），SGLang 等引擎也在选型讨论范围内；对多数业务，先用托管 API 起步、量大或有私有化需求再自建推理服务，是更常见的路径。

```quiz
- type: single
  question: PagedAttention 的核心思想与收益是？
  options:
    - 把模型权重压缩量化以减少显存占用
    - 把 KV Cache 切成固定大小的块按需分配并用块表映射，消除按最大长度预留造成的显存碎片，提高并发与吞吐
    - 用更大的批尺寸一次算更多请求
    - 把计算卸载到 CPU 以腾出 GPU 显存
  answer: 1
  explain: |-
    选项 A 错：量化是另一种优化手段（牺牲精度换显存），与 PagedAttention 的「KV Cache 分页管理」无关。
    选项 B 对：思想对标操作系统分页——按需分配物理块、逻辑连续物理离散，内部碎片趋近于零，同卡并发能力显著提升。
    选项 C 错：加大批尺寸是静态批的思路，恰恰是被 PagedAttention 连续批处理改进的对象。
    选项 D 错：跨设备搬运数据的开销远大于收益，实际推理引擎不会这么做。
- type: scenario
  scenario: |-
    你的对话产品自建推理服务：静态批处理、按 max_model_len 预留显存。流量上涨后出现两个现象：高峰期排队严重但单个请求并不慢；监控显示 GPU 利用率只有 40%，显存却长期 90% 以上。
  question: 现象与最优改造方向是？
  options:
    - GPU 算力不足，应直接加机器
    - 显存被「按最大长度预留」的碎片占满导致并发上不去、GPU 空转；应迁移到 PagedAttention 加 Continuous Batching 的引擎（如 vLLM），按需分配显存并动态入批
    - 把 max_model_len 调到无限大即可
    - 关闭流式输出减少连接占用
  answer: 1
  explain: |-
    选项 A 错：GPU 利用率仅 40%，瓶颈不在算力而在显存管理把并发卡死，加机器是花钱掩盖问题。
    选项 B 对：显存高企与利用率低迷并存，正是「预留式分配」的特征——大量碎片占着显存使新请求进不来，批内请求又互相等待；分页分配加连续批处理同时解决两个症状。
    选项 C 错：调大上限只会让每个请求预留更多显存，碎片更严重，还有 OOM 风险。
    选项 D 错：连接占用与显存分配是两回事，关流式牺牲体验且不解决碎片。
- type: code
  question: '实现推理请求准入调度 admitRequests(seqLens, blockSize, freeBlocks)：seqLens 是排队请求的序列长度（token 数），blockSize 是每个显存块容纳的 token 数，freeBlocks 是当前空闲块数。按数组顺序依次尝试准入：每个请求需要 ceil(len/blockSize) 个块，空闲块够就准入并扣减，不够则跳过继续看下一个。返回 {admitted: 准入请求的下标数组, free: 剩余空闲块数}。'
  entry: admitRequests
  starter: |-
    function admitRequests(seqLens, blockSize, freeBlocks) {
      // 顺序尝试准入，块不够的跳过继续
      // 返回 { admitted: [下标], free: 剩余块数 }
    }
  tests:
    - input: [[10, 20, 5], 8, 6]
      expect: {"admitted": [0, 1, 2], "free": 0}
      name: 块充足全部准入
    - input: [[10, 20, 5], 8, 5]
      expect: {"admitted": [0, 1], "free": 0}
      name: 末尾请求块不足被跳过
    - input: [[3], 8, 1]
      expect: {"admitted": [0], "free": 0}
      name: 不足一块也占一整块
    - input: [[16, 9], 8, 3]
      expect: {"admitted": [0], "free": 1}
      name: 跳过后继续尝试后续
  solution: |-
    function admitRequests(seqLens, blockSize, freeBlocks) {
      const admitted = [];
      let free = freeBlocks;
      seqLens.forEach(function (len, i) {
        const need = Math.ceil(len / blockSize);
        if (need <= free) {
          admitted.push(i);
          free -= need;
        }
      });
      return { admitted: admitted, free: free };
    }
  hint: need 用 Math.ceil 向上取整（不足一块也占一块）；用 forEach 保序，准入与否都不影响后续请求的尝试。
```
