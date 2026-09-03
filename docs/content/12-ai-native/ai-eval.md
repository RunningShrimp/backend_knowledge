---
id: ai-eval
title: LLM 评估与可观测
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 输出不确定更要量化：检索生成两阶段指标加全链路追踪
prerequisites: [arch-observability]
links:
  - id: arch-observability
    reason: 指标、日志、追踪三支柱是线上可观测的底座
  - id: ai-rag-pipeline
    reason: 评估的对象正是 RAG 管道的检索与生成两阶段
  - id: ai-safety
    reason: 安全面（注入与敏感输出）也是评估维度之一
interview:
  q: RAG 与 LLM 应用效果怎么量化？LLM-as-Judge 有什么坑？
  points: 检索阶段用命中率、召回率、精确率等指标衡量「找得全不全、排得靠前不靠前」；生成阶段用忠实度 Faithfulness、答案相关性等指标衡量「答得准不准」；RAGAS 是常用评估框架；LLM 当裁判便宜 scalable 但存在偏长答案、位置偏差、偏自己风格等偏差，需要人工抽检与多裁判交叉校准；线上要建 trace、成本、延迟、质量多维监控，坏例回流评测集形成闭环
sources:
  - name: golangstar·RAGAS 评估面试题
    url: https://golangstar.cn/backend_series/llm_interview/ragas.html
  - name: 小林面试笔记·怎么量化 RAG 效果
    url: https://xiaolinnote.com/ai/rag/18_evaluation.html
  - name: InfoQ·AI 可观测助力 Agentic 时代确定性工程
    url: https://www.infoq.cn/video/jzSzcszN0dLwv57hvaxk
---

## 生活类比

批改一场「开卷考试」。不能只看最终答案对不对（端到端拍脑袋），要按步骤给分：先看「翻书翻对了没」——引用的资料是否相关、该找的找齐没有（检索评估）；再看「照书答题答得实不实」——有没有写出书里没有的内容（生成评估，忠实度）。可以请 AI 助教（LLM-as-Judge）批量批卷：又快又便宜，但助教偏爱长答案、偏爱和自己文风像的学生，所以老教授（人工）要定期抽查校准。

- 类比成立的地方：分阶段评分能定位问题出在检索还是生成，这正是两阶段指标的意义；AI 助教的系统性偏好对应裁判模型的已知偏差。
- 类比失效的地方：考试有标准答案可对，而很多开放性问题没有唯一正确答案，评估只能逼近「好」而不是判定「对」；且考试卷是固定的，线上问题分布每天在变，评测集必须持续回流更新。

## 动画分镜

分镜展示评估闭环：先构建评测集；对每次问答拆成两阶段打分——检索阶段算命中率与排序质量，生成阶段由 LLM 裁判评忠实度与相关性；裁判结果抽样与人工标注对比校准；线上指标与坏例回流评测集，驱动管道迭代。

```steps
- title: 建评测集
  desc: 收集典型问题与标注答案，分层覆盖
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="260" height="80" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="48" y="75" font-size="12">事实问答 100 条</text><text x="48" y="98" font-size="12">推理与摘要 60 条</text><rect x="200" y="62" width="70" height="22" rx="11" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="235" y="78" font-size="12" text-anchor="middle">线上坏例</text><rect x="200" y="94" width="70" height="22" rx="11" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="235" y="110" font-size="12" text-anchor="middle">边界样本</text><text x="160" y="160" font-size="12" text-anchor="middle">没有评测集就没有优化方向盘</text></svg>
- title: 检索打分
  desc: 对齐标注相关文档，算命中与排序指标
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="120" height="90" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="85" y="62" font-size="12" text-anchor="middle">检索结果</text><text x="85" y="84" font-size="12" text-anchor="middle">1.docB ✓</text><text x="85" y="106" font-size="12" text-anchor="middle">2.docD ✗</text><rect x="205" y="55" width="90" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="250" y="78" font-size="12" text-anchor="middle">标注相关集</text><text x="250" y="100" font-size="12" text-anchor="middle">docB docE</text><line x1="145" y1="85" x2="205" y2="85" stroke="#94a3b8" stroke-width="2"/><text x="160" y="160" font-size="12" text-anchor="middle">算命中率与排序位次</text></svg>
- title: 生成打分
  desc: 裁判模型评忠实度与答案相关性
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="44" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="60" y="78" font-size="12" text-anchor="middle">答案</text><text x="60" y="96" font-size="12" text-anchor="middle">＋引用</text><rect x="160" y="60" width="70" height="44" rx="8" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="195" y="78" font-size="12" text-anchor="middle">LLM</text><text x="195" y="96" font-size="12" text-anchor="middle">裁判</text><rect x="260" y="60" width="40" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="280" y="78" font-size="12" text-anchor="middle">忠实</text><text x="280" y="96" font-size="12" text-anchor="middle">0.87</text><line x1="100" y1="82" x2="160" y2="82" stroke="#ca8a04" stroke-width="2"/><line x1="230" y1="82" x2="260" y2="82" stroke="#22c55e" stroke-width="2"/><polygon points="260,82 252,78 252,86" fill="#22c55e"/><text x="160" y="140" font-size="12" text-anchor="middle">逐条声明比对材料</text></svg>
- title: 人工校准
  desc: 抽样对比裁判与人工标注的一致率
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="120" height="60" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="85" y="78" font-size="12" text-anchor="middle">裁判打分</text><text x="85" y="100" font-size="12" text-anchor="middle">500 条</text><rect x="185" y="55" width="110" height="60" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="240" y="78" font-size="12" text-anchor="middle">人工抽检 50 条</text><text x="240" y="100" font-size="12" text-anchor="middle">一致率 88%</text><line x1="145" y1="85" x2="185" y2="85" stroke="#0284c7" stroke-width="2"/><polygon points="185,85 177,81 177,89" fill="#0284c7"/><text x="160" y="150" font-size="12" text-anchor="middle">偏差大就换裁判或改评分细则</text></svg>
- title: 线上观测
  desc: trace 贯穿检索与生成，指标看板监控
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="70" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="55" y="90" font-size="12" text-anchor="middle">入口</text><rect x="120" y="65" width="70" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="155" y="90" font-size="12" text-anchor="middle">检索</text><rect x="220" y="65" width="80" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="260" y="90" font-size="12" text-anchor="middle">生成</text><line x1="90" y1="85" x2="120" y2="85" stroke="#94a3b8" stroke-width="2"/><line x1="190" y1="85" x2="220" y2="85" stroke="#94a3b8" stroke-width="2"/><text x="160" y="45" font-size="12" text-anchor="middle">trace 串起每跳延迟与成本</text><text x="160" y="140" font-size="12" text-anchor="middle">坏例一键回流评测集</text></svg>
```

## 正文讲解

传统接口的质量是确定的（对就是对、错就是错），大模型输出是概率的，同样的输入每次可能不同。所以 LLM 应用的质量必须「量化着管」：离线有评测集与指标，线上有全链路可观测，两者合成迭代闭环。InfoQ 圆桌把这件事概括为「Agentic 时代的确定性工程」——输出越不确定，越要用工程手段找出确定性。

离线评估按 RAG 管道分两阶段打分。检索阶段回答「材料找得对不对」：把检索结果与标注的相关文档集合对比，计算命中率（相关文档有没有进 topK）、精确率（找回来的有多少是真相关）、召回率（该找的找齐了没）以及排序位次（MRR 等）。生成阶段回答「答案写得实不实」：忠实度（Faithfulness，答案的每个声明能否被检索材料支撑，衡量「编不编造」）、答案相关性（是否切题）、上下文精确率（塞进提示词的材料有多少真有用）。RAGAS 是这一体系的代表框架（截至 2026-09 面试高频），核心思想是把答案拆成原子声明逐条对照材料验证。

LLM-as-Judge（让模型当裁判）解决了「人工标注贵且慢」，但有已知的坑，面试必问：偏长答案（写得多的得分高）、位置偏差（候选顺序影响判断）、自我偏好（偏爱自己模型的输出风格）、对专业领域判别力弱。校准手段：定期抽样让人工标注与裁判打分对比一致率，偏差大就换裁判模型或细化评分细则；重要结论用两个不同家族的裁判模型交叉。记住原则：裁判用于规模化初筛，关键决策留给人。

线上可观测沿用指标、日志、追踪三支柱，但新增大模型特有维度：每跳延迟（检索耗时与 TTFT 分开看）、每次调用成本（Token 数与模型档位）、缓存命中率、以及质量信号——用户点踩率、答案与引用的比对抽样。最有价值的是坏例回流：线上发现答错的样本，脱敏后进评测集，下一次优化的收益就能被量化验证。评估不是一次性考试，而是管道迭代的方向盘。

```quiz
- type: single
  question: 用户的反馈是「回答里有一半内容书里根本没有」。最适合定位该问题的指标是？
  options:
    - 检索召回率（Recall@K）
    - 忠实度（Faithfulness）：答案的声明能否被检索材料支撑
    - 首字延迟（TTFT）
    - 语义缓存命中率
  answer: 1
  explain: |-
    选项 A 错：召回率衡量「该找的找齐没有」，材料找齐了模型照样可能瞎编，两者是不同阶段的问题。
    选项 B 对：「内容材料里没有」正是忠实度低的表现——把答案拆成原子声明逐条对照检索材料验证，无法支撑的比例就是编造程度。
    选项 C 错：TTFT 是延迟指标，与内容真实无关。
    选项 D 错：缓存命中率是成本指标，与回答是否有依据无关。
- type: scenario
  scenario: |-
    团队用 GPT 级模型当裁判给客服 RAG 的答案打分（1 到 5 分）。运行一个月后发现：裁判给长答案的平均分系统性高出 0.8 分；对自己同源模型的输出打分偏高；运营据此把「答案写长」当成了优化方向。
  question: 下列整改组合最有效的是？
  options:
    - 裁判分数直接采信，把「写长」纳入优化指南
    - 抽样人工标注与裁判对齐算一致率；细化评分细则明确「长度不计入质量」；换用不同家族的裁判模型交叉验证；结论以人工复核为准
    - 把裁判换成更大的模型就一定没有偏差了
    - 停止一切自动评估，全部改人工逐条审
  answer: 1
  explain: |-
    选项 A 错：系统性偏差下继续采信，会把优化方向带偏——本例已经把「长」误当成「好」，正是裁判长度偏好的危害。
    选项 B 对：一致率测量是发现偏差的前提；评分细则与提示词修正「长度偏好」；不同家族裁判交叉降低自我偏好；关键决策保留人工，是 LLM-as-Judge 的标准治理组合。
    选项 C 错：更大的模型偏差更小但仍存在，自我偏好与位置偏差是结构性问题，不能默认归零。
    选项 D 错：全人工不可扩展，放弃自动评估等于放弃迭代速度；正确姿势是「裁判初筛＋人工校准」分层。
- type: code
  question: 实现检索评估指标 evaluate(retrieved, relevant, k)：retrieved 是按序返回的文档 id 数组，relevant 是标注的相关文档 id 数组，k 为截断位置。取 retrieved 的前 k 个（不足 k 则按实际数量），precision＝前缀中相关文档数 ÷ k，recall＝前缀中相关文档数 ÷ relevant.length。两者都保留两位小数（Math.round(x*100)/100），返回 {precision, recall}。relevant 非空。
  entry: evaluate
  starter: |-
    function evaluate(retrieved, relevant, k) {
      // 截取前 k 个，数出其中命中的相关文档数
      // precision = 命中数 / k，recall = 命中数 / relevant.length
      // 各保留两位小数
    }
  tests:
    - input: [["d1", "d2", "d3"], ["d2", "d4"], 3]
      expect: {"precision": 0.33, "recall": 0.5}
      name: 基本命中计算
    - input: [["d2", "d1"], ["d1", "d2"], 2]
      expect: {"precision": 1, "recall": 1}
      name: 全命中得满分
    - input: [["d5", "d6", "d7"], ["d1"], 2]
      expect: {"precision": 0, "recall": 0}
      name: 全未命中归零
    - input: [["a", "b"], ["a", "b", "c"], 1]
      expect: {"precision": 1, "recall": 0.33}
      name: 截断位置影响两指标
  solution: |-
    function evaluate(retrieved, relevant, k) {
      const rel = new Set(relevant);
      const topk = retrieved.slice(0, k);
      let hit = 0;
      topk.forEach(function (id) {
        if (rel.has(id)) {
          hit++;
        }
      });
      return {
        precision: Math.round((hit / k) * 100) / 100,
        recall: Math.round((hit / relevant.length) * 100) / 100
      };
    }
  hint: 用 Set 存相关文档做 O(1) 判断；分母固定为 k 与 relevant.length，与命中数无关，最后统一保留两位小数。
```
