---
id: ai-rag-pipeline
title: RAG 管道：分块、召回与重排
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 先检索再生成：分块、混合召回、融合重排决定回答质量
prerequisites: [ai-vector-db]
links:
  - id: ai-vector-db
    reason: 管道的召回阶段跑在向量数据库之上
  - id: ai-embedding
    reason: 召回质量的地基是文本向量化
  - id: ai-eval
    reason: 管道每一步优化都要靠评估指标验证收益
interview:
  q: RAG 检索质量怎么优化？分块怎么设计？
  points: 分块被面经称为 RAG 最难的一环，固定长度简单但会切断语义，语义分块与父子分块更稳，块间留重叠；纯向量检索不擅长精确匹配，BM25 加向量混合检索互补；多路召回用 RRF 倒数排名融合；Rerank 模型对候选精排提升最终质量；幻觉靠引用溯源与检索不到时拒答兜底
sources:
  - name: 掘金·RAG 检索优化三件套（混合检索+RRF+Rerank）
    url: https://juejin.cn/post/7677785361450516531
  - name: 腾讯云开发者·混合检索 RAG（多路召回+Reranker）
    url: https://developer.cloud.tencent.com/article/2710906
  - name: Milvus 官方文档·如何提高 RAG 管道性能
    url: https://milvus.io/docs/zh/how_to_enhance_your_rag.md
  - name: 牛客网·大模型应用开发面经（5 年经验）
    url: https://www.nowcoder.com/feed/main/detail/129eaa1c20444651ac3b932e200d3da4
---

## 生活类比

一场开卷考试。大模型是个博览群书但偶尔记错事实的学生（模型参数里的知识可能过时或缺失，答题时会「编」），RAG（Retrieval-Augmented Generation，检索增强生成）的做法是：允许他先翻资料再作答，并且要求标清「答案权出自哪份资料哪一段」（引用溯源）。

- 类比成立的地方：照着找到的资料说，比凭记忆硬编可靠得多，这正是 RAG 缓解幻觉、补充私有知识的原理；「翻书翻得准不准」独立于「学生聪不聪明」，所以检索质量被称为 RAG 的天花板。
- 类比失效的地方：翻书远比看起来讲究——资料撕得太碎（分块差）、只会用一种方式找（纯向量或纯关键词）都会找错材料；而且找回来的资料堆太多，学生反而被干扰，所以要挑出最相关的几段（重排）再给他。

## 动画分镜

分镜沿一条完整 RAG 管道推进：文档离线分块并向量化入库；用户问题在线上走混合召回（向量一路、关键词一路）；两路结果用 RRF 融合成统一排序；重排模型精挑细选出最相关的几段，连同引用来源注入提示词交给模型生成答案。

```steps
- title: 文档分块
  desc: 长文档切成语义完整的块，块间留重叠
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="270" height="30" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="160" y="65" font-size="12" text-anchor="middle">一整篇长文档</text><rect x="25" y="100" width="80" height="34" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><rect x="97" y="100" width="20" height="34" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><rect x="117" y="100" width="80" height="34" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><rect x="189" y="100" width="20" height="34" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><rect x="209" y="100" width="86" height="34" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="160" y="160" font-size="12" text-anchor="middle">黄色为块间重叠区</text></svg>
- title: 向量化入库
  desc: 每个块编码成向量连同元数据写入向量库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="60" y="90" font-size="12" text-anchor="middle">文本块</text><rect x="200" y="65" width="100" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="250" y="82" font-size="12" text-anchor="middle">向量库</text><text x="250" y="98" font-size="12" text-anchor="middle">向量＋章节号</text><line x1="100" y1="85" x2="200" y2="85" stroke="#7c3aed" stroke-width="2"/><polygon points="200,85 192,81 192,89" fill="#7c3aed"/><text x="160" y="45" font-size="12" text-anchor="middle">离线阶段一次性完成</text></svg>
- title: 混合召回
  desc: 向量找语义相似，BM25 找关键词精确命中
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="70" width="80" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="65" y="86" font-size="12" text-anchor="middle">用户问题</text><text x="65" y="102" font-size="12" text-anchor="middle">「A301 报错」</text><rect x="185" y="35" width="110" height="34" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="240" y="57" font-size="12" text-anchor="middle">向量召回 top20</text><rect x="185" y="110" width="110" height="34" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="240" y="132" font-size="12" text-anchor="middle">BM25 召回 top20</text><line x1="105" y1="82" x2="185" y2="52" stroke="#7c3aed" stroke-width="2"/><line x1="105" y1="98" x2="185" y2="127" stroke="#f59e0b" stroke-width="2"/></svg>
- title: RRF 融合
  desc: 两路排名用倒数排名融合成一个列表
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="110" height="90" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="80" y="62" font-size="12" text-anchor="middle">向量榜</text><text x="80" y="84" font-size="12" text-anchor="middle">1.docB</text><text x="80" y="106" font-size="12" text-anchor="middle">2.docA</text><rect x="185" y="40" width="110" height="90" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="240" y="62" font-size="12" text-anchor="middle">BM25 榜</text><text x="240" y="84" font-size="12" text-anchor="middle">1.docA</text><text x="240" y="106" font-size="12" text-anchor="middle">2.docB</text><rect x="105" y="145" width="110" height="26" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="160" y="163" font-size="12" text-anchor="middle">RRF：B 优于 A</text></svg>
- title: Rerank 精排
  desc: 重排模型逐对精算相关度，选出最相关的几段
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="270" height="34" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="160" y="67" font-size="12" text-anchor="middle">粗排候选 20 条</text><rect x="25" y="100" width="270" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="160" y="120" font-size="12" text-anchor="middle">问题＋候选 逐对打分</text><rect x="75" y="145" width="170" height="26" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="160" y="163" font-size="12" text-anchor="middle">输出最相关 top3</text><line x1="160" y1="79" x2="160" y2="100" stroke="#22c55e" stroke-width="2"/><line x1="160" y1="130" x2="160" y2="145" stroke="#22c55e" stroke-width="2"/></svg>
- title: 生成带引用
  desc: 选中片段拼入提示词，模型照材料作答并标注来源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="260" height="100" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="45" y="63" font-size="12">参考资料：[1][2][3]</text><text x="45" y="85" font-size="12">问题：A301 报错怎么处理？</text><text x="45" y="112" font-size="12" fill="#16a34a">回答：按手册第 3 节重启服务 [2]</text><text x="160" y="160" font-size="12" text-anchor="middle">检索不到时应拒答而不是硬编</text></svg>
```

## 正文讲解

大模型的参数知识有两个硬伤：训练截止后的事情不知道（时效性），企业内部文档没见过（私有性）。RAG 的思路是把「记住所有知识」改成「需要时去查」：先从知识库检索相关内容，再把检索结果作为参考资料交给模型作答。这条管道里，模型只负责「照材料说话」，材料质量才是天花板——这就是面试里「RAG 中最难的是什么」的真题指向：不是模型，是检索。

第一环是分块（Chunking）。向量库检索的基本单位是块而不是整篇文档：块太大，一篇里混着多个主题，检索命中后塞进上下文的是大量无关内容，还会挤占 Token 预算；块太小，语义被切断，一句话没了上下文谁都看不懂。常见策略有三种：固定长度分块（简单粗暴，通常按 300 到 500 Token 并设置 10% 到 20% 的块间重叠缓解切断）、按标题或句子边界的语义分块、以及父子分块（用小块做检索保精度，命中后返回其父块保上下文）。分块策略要结合文档结构与评测集调整，没有万能参数。

第二环是召回。纯向量检索擅长「意思相近」，却不擅长精确匹配——查「错误码 A301」，向量可能被「A302」带偏，因为两个码的语义向量几乎一样。BM25 这类关键词检索恰好相反。混合检索（Hybrid Search）两路并行、各取 topN，互补短板，这是 2025 到 2026 年 RAG 落地收敛出的默认架构（社区共识，掘金实战系列与腾讯云文章均有可复用实现）。两路榜单分数体系不同不能直接相加，用 RRF（Reciprocal Rank Fusion，倒数排名融合）按「排名的倒数」计分融合，doc 在越多榜单、越靠前，分数越高。

第三环是重排（Rerank）。向量检索为了快用的是「双塔」式粗排，Rerank 模型则把「问题＋候选」逐对联合打分，精度高但算得慢，所以只对粗排的前几十条做精排，选出最终进入提示词的 top3 到 top5。工程上，每一步优化的收益都要用评估指标验证（召回命中率、忠实度等，见 LLM 评估与可观测），渐进式落地而不是一步堆满。

```quiz
- type: single
  question: 用户查询「错误码 A301 的处理办法」，纯向量检索却召回了大量讲「A302」「A310」的内容。最适合的改进是？
  options:
    - 把向量维度加大一倍重新入库
    - 引入 BM25 关键词检索组成混合召回，两路结果用 RRF 融合
    - 让模型自己忽略错误的内容直接作答
    - 把所有文档切块切得更碎
  answer: 1
  explain: |-
    选项 A 错：维度影响表达能力，但错误码这类精确符号本来就不是语义向量的强项，加维度治不了本。
    选项 B 对：错误码是精确匹配场景，BM25 按词命中恰好补上向量检索的短板；RRF 解决两路分数不可直接比较的问题。
    选项 C 错：召回归召回、生成归生成，检索材料错了模型要么被误导要么被迫瞎编，问题没有解决。
    选项 D 错：切块更碎反而加剧语义丢失，与错误码混淆毫无关系。
- type: scenario
  scenario: |-
    某客服 RAG 上线后用户抱怨：「答案总是答非所问，有时还张冠李戴」。排查发现：文档是按每 1000 字固定长度切的，一条售后政策常被拦腰切断；线上只用了向量单路召回；检索回来的 20 段全部塞进提示词。
  question: 按投入产出比排序，最合理的优化路径是？
  options:
    - 先换更大的生成模型，再优化检索
    - 先改分块策略（语义/父子分块＋块间重叠），再上混合检索＋RRF，最后加 Rerank 精排并减少进提示词的段数
    - 把 topK 从 20 加大到 50，让模型看得更多
    - 放弃 RAG，全部语料拿去微调模型
  answer: 1
  explain: |-
    选项 A 错：材料错了换更强的模型只会「更流畅地编」，检索是天花板，先修管道上游。
    选项 B 对：分块是面经公认最难也最上游的一环，先止血；混合检索补精确匹配短板；Rerank 与控制上下文段数解决「材料多而杂」的干扰，顺序符合「从上游到下游、从 cheap 到 expensive」。
    选项 C 错：加大 topK 会引入更多无关内容，挤占 Token 预算并加剧干扰，方向反了。
    选项 D 错：微调适合固化风格与能力，不适合频繁更新的知识；成本高且无法给出来源引用。
- type: code
  question: 实现 RRF 融合函数 rrf(rankLists, k)：rankLists 是多个榜单，每个榜单是文档 id 的有序数组（第 0 个元素排名 1）。文档得分＝它在各榜单中的 1/(k+排名) 之和。返回按得分降序排列的 id 数组；得分相同按「首次出现的先后」排序。starter 中 k=60 是常用起步值。
  entry: rrf
  starter: |-
    function rrf(rankLists, k) {
      // 每个榜单中排名 r（从 1 起）的文档加 1/(k+r) 分
      // 返回按总分降序的 id 数组，平分时按首次出现顺序
    }
  tests:
    - input: [[["a", "b"], ["b", "c"]], 60]
      expect: ["b", "a", "c"]
      name: 两榜都靠前总分最高
    - input: [[["x"], ["x"]], 60]
      expect: ["x"]
      name: 单文档两榜累加
    - input: [[["a", "b"], ["a", "b"]], 60]
      expect: ["a", "b"]
      name: 同榜名次决定分差
    - input: [[["a"], ["b"]], 60]
      expect: ["a", "b"]
      name: 平分按首次出现顺序
  solution: |-
    function rrf(rankLists, k) {
      const score = new Map();
      const firstSeen = new Map();
      rankLists.forEach(function (list) {
        list.forEach(function (id, idx) {
          if (!firstSeen.has(id)) {
            firstSeen.set(id, firstSeen.size);
          }
          score.set(id, (score.get(id) || 0) + 1 / (k + idx + 1));
        });
      });
      return Array.from(score.keys()).sort(function (a, b) {
        return score.get(b) - score.get(a) || firstSeen.get(a) - firstSeen.get(b);
      });
    }
  hint: 注意排名从 1 开始而数组下标从 0 开始，分母是 k＋排名；用一个 Map 记分数、一个 Map 记首现顺序做平局裁决。
```
