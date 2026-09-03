---
id: ai-vector-db
title: 向量数据库选型
module: 12-AI原生后端与2026趋势
level: L2
hot2026: true
oneLiner: 按「相似」而不是「相等」查数据，选型看规模过滤与生态
prerequisites: [ai-embedding, db-index]
links:
  - id: ai-embedding
    reason: 向量数据库存的数据由 Embedding 模型产生
  - id: db-index
    reason: HNSW 与 B+ 树一样都是用索引空间换查询时间
  - id: ai-rag-pipeline
    reason: 选型最终服务于 RAG 管道的召回质量与成本
interview:
  q: pgvector、Milvus、Qdrant 怎么选？
  points: 已有 PG 生态优先 pgvector；十亿级与分布式选 Milvus；性能与易用平衡看 Qdrant；关注过滤、topK 与并发
sources:
  - name: javaup·向量数据库选型实战指南
    url: https://javaup.chat/ai-interview/rag/vector-database/
  - name: GitHub·pgvector 官方仓库
    url: https://github.com/pgvector/pgvector
  - name: Qdrant 官方文档
    url: https://qdrant.tech/documentation/
  - name: Milvus 官方文档·如何提高 RAG 管道性能
    url: https://milvus.io/docs/zh/how_to_enhance_your_rag.md
---

## 生活类比

在图书馆里「按情节找书」。精确查询像按书号找书——编号对得上才命中（SQL 的 WHERE 等值匹配）；向量检索是拿一段情节问管理员「有没有写得像这样的书」。管理员可以是一个书架角落的小卡片盒（pgvector，嵌在现有图书馆里顺手就能用）、一个设备专业的主题馆（Qdrant），或全国联网随时调书的分布式图书馆集团（Milvus）。

- 类比成立的地方：卡片盒够用就不必建集团——按数据规模与运维能力选「馆」，正是选型的核心逻辑；「找相似」与「找相同」是两种查询范式。
- 类比失效的地方：真实向量检索靠 HNSW 图索引、量化压缩这些内部机制支撑，类比体现不了「召回率与延迟的权衡」；另外真实查询常常还要「只在新书区里找」（元数据过滤），过滤怎么做会显著影响性能。

## 动画分镜

分镜先展示文档向量化入库并建立 HNSW 索引，然后演示查询向量在图上逐层导航找近邻、带标签过滤后返回 topK 的过程，最后给出数据规模增长时的选型演进路线。

```steps
- title: 向量化入库
  desc: 文本块经 Embedding 模型变成向量写入库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="40" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="60" y="78" font-size="12" text-anchor="middle">文本块</text><text x="60" y="94" font-size="12" text-anchor="middle">＋标签</text><rect x="210" y="60" width="90" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="255" y="78" font-size="12" text-anchor="middle">向量库</text><text x="255" y="94" font-size="12" text-anchor="middle">vector+meta</text><line x1="100" y1="80" x2="210" y2="80" stroke="#7c3aed" stroke-width="2"/><polygon points="210,80 202,76 202,84" fill="#7c3aed"/><text x="160" y="50" font-size="12" text-anchor="middle">Embedding 后入库</text></svg>
- title: 建图索引
  desc: HNSW 把向量组织成分层可导航的图
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="55" r="14" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><circle cx="160" cy="40" r="14" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><circle cx="250" cy="55" r="14" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><circle cx="110" cy="115" r="14" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><circle cx="200" cy="120" r="14" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><line x1="83" y1="62" x2="97" y2="104" stroke="#22c55e" stroke-width="2"/><line x1="84" y1="52" x2="146" y2="44" stroke="#22c55e" stroke-width="2"/><line x1="173" y1="46" x2="237" y2="52" stroke="#22c55e" stroke-width="2"/><line x1="123" y1="112" x2="186" y2="118" stroke="#22c55e" stroke-width="2"/><line x1="168" y1="52" x2="192" y2="106" stroke="#22c55e" stroke-width="2"/><text x="160" y="165" font-size="12" text-anchor="middle">近似最近邻：走几步就到近邻</text></svg>
- title: 查询找近邻
  desc: 查询向量从入口层逐层导航到最近区域
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="90" r="15" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="60" y="95" font-size="12" text-anchor="middle">查询</text><circle cx="150" cy="70" r="13" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><circle cx="200" cy="95" r="13" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><circle cx="260" cy="80" r="13" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><line x1="75" y1="86" x2="137" y2="73" stroke="#2563eb" stroke-width="2"/><polygon points="143,72 135,68 135,76" fill="#2563eb"/><line x1="163" y1="72" x2="187" y2="90" stroke="#2563eb" stroke-width="2"/><polygon points="193,94 186,84 181,93" fill="#2563eb"/><line x1="213" y1="91" x2="247" y2="83" stroke="#2563eb" stroke-width="2"/><polygon points="253,82 245,78 245,86" fill="#2563eb"/><text x="160" y="145" font-size="12" text-anchor="middle">牺牲一点召回率换低延迟</text></svg>
- title: 带过滤检索
  desc: 只在满足标签条件的结果里找最近邻
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="130" height="100" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="90" y="66" font-size="12" text-anchor="middle">全部向量</text><circle cx="65" cy="100" r="10" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><circle cx="100" cy="125" r="10" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/><circle cx="130" cy="95" r="10" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><rect x="185" y="60" width="110" height="70" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="86" font-size="12" text-anchor="middle">dept=hr</text><text x="240" y="108" font-size="12" text-anchor="middle">先过滤再搜索</text><line x1="155" y1="95" x2="185" y2="95" stroke="#22c55e" stroke-width="2"/><polygon points="185,95 177,91 177,99" fill="#22c55e"/><text x="160" y="165" font-size="12" text-anchor="middle">过滤时机影响性能与召回</text></svg>
- title: 返回 topK
  desc: 按相似度排序返回 K 条及距离分数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="35" width="240" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="58" y="55" font-size="12">id=17　score 0.93</text><rect x="40" y="75" width="240" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="58" y="95" font-size="12">id=42　score 0.90</text><rect x="40" y="115" width="240" height="30" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="58" y="135" font-size="12">id=88　score 0.86</text><text x="160" y="165" font-size="12" text-anchor="middle">topK 是 RAG 召回量的关键参数</text></svg>
- title: 规模选型
  desc: 数据量与并发升级时，选型跟着演进
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="45" width="88" height="60" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="64" y="70" font-size="12" text-anchor="middle">pgvector</text><text x="64" y="90" font-size="12" text-anchor="middle">百万级单机</text><rect x="116" y="45" width="88" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="160" y="70" font-size="12" text-anchor="middle">Qdrant</text><text x="160" y="90" font-size="12" text-anchor="middle">千万级性能</text><rect x="212" y="45" width="88" height="60" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="256" y="70" font-size="12" text-anchor="middle">Milvus</text><text x="256" y="90" font-size="12" text-anchor="middle">十亿级分布</text><line x1="108" y1="75" x2="116" y2="75" stroke="#94a3b8" stroke-width="2"/><line x1="204" y1="75" x2="212" y2="75" stroke="#94a3b8" stroke-width="2"/><text x="160" y="140" font-size="12" text-anchor="middle">规模、过滤、并发决定选型</text></svg>
```

## 正文讲解

传统数据库回答「相等」：WHERE id = 42，B+ 树把等值与范围查询做到极致。但语义检索问的是「谁和它最像」，相等判断完全失效，必须对库里的向量逐个或按索引计算相似度。向量数据库（Vector Database）就是为「相似查询」设计的专用存储：存向量与元数据、建近似最近邻（ANN，Approximate Nearest Neighbor）索引、支持带过滤的 topK 检索。

理解选型的关键是知道索引在换什么。暴力比对精度最高但延迟不可接受；HNSW 这类图索引把向量组织成分层图，查询时从入口逐层跳到目标区域，只算少量距离就能拿到「近似」的最近邻——用一点召回率（Recall，找没找全）换几十倍的延迟收益，这与 B+ 树「用索引空间换查询时间」是同一种工程思想。另一个必考机制是元数据过滤：比如「只在部门＝HR 的文档里找相似」。预过滤（先缩小集合再搜）与后过滤（搜完再筛）在不同数据分布下性能差异巨大，选型时要验证目标场景的过滤性能。

三条主流路线的定位（截至 2026-09）：pgvector 是 PostgreSQL 扩展，向量与业务表同库、事务与 SQL 关联能力现成，百万到千万级、已有 PG 生态的团队首选；Qdrant 以 Rust 实现，性能与易用性平衡好，过滤能力强，适合中等规模、追求检索延迟的独立向量服务；Milvus 面向亿级以上向量与分布式部署，存算分离、可水平扩展，是大规模企业级场景的选择。同时要注意趋势：向量能力正快速进入传统数据库与缓存（PG、Redis 等），不一定需要独立组件。选型没有满分答案，按「数据规模、过滤需求、并发与延迟目标、团队运维能力」四个维度打分，是面试里展示权衡能力的标准答法。

```quiz
- type: single
  question: 某平台要存十亿级向量、多节点分布式部署、高并发检索，且团队有专职运维，最合适的选型是？
  options:
    - pgvector
    - Milvus
    - SQLite 加内存暴力检索
    - 把向量存成 JSON 文本用 LIKE 查询
  answer: 1
  explain: |-
    选项 A 错：pgvector 定位是 PostgreSQL 内的向量扩展，单机为主，十亿级与水平扩展不是它的主场。
    选项 B 对：Milvus 面向亿级以上向量，原生分布式架构与存算分离设计正是为这种规模与并发准备的。
    选项 C 错：暴力检索在十亿级下单次查询要计算十亿次相似度，延迟完全不可接受。
    选项 D 错：LIKE 是字符串匹配，无法计算向量相似度，属于范畴错误。
- type: scenario
  scenario: |-
    你的团队已有成熟的 PostgreSQL 集群与运维体系，业务要在 300 万条商品文案上做语义搜索，且搜索结果必须与商品表做多条件 SQL 关联。有同事提议「直接上 Milvus，新技术更先进」，另一同事提议 pgvector。
  question: 你会怎么权衡并给出结论？
  options:
    - 选 Milvus，新技术一定比旧技术好
    - 选 pgvector：规模量级合适，向量与商品表同库可直接 join、事务一致，运维复用现有体系；并约定向量量级涨到亿级再评估迁移
    - 放弃语义搜索，继续用 LIKE 关键词匹配
    - 自研一个向量检索引擎
  answer: 1
  explain: |-
    选项 A 错：「先进」不等于合适，脱离规模与团队现状谈技术选型是面试大忌。
    选项 B 对：300 万级在 pgvector 能力范围内；同库带来的 join、事务一致性与运维复用是实打实的收益，同时给出了演进触发条件，这是完整的权衡表达。
    选项 C 错：关键词匹配无法理解同义表达，语义检索的需求真实存在，因噎废食。
    选项 D 错：自研向量索引的投入产出比极低，成熟开源方案已充分验证。
- type: code
  question: 实现带过滤的 topK 检索 topK(query, docs, k, tag)：query 是查询向量，docs 每项为 {id, vec, tag}。当 tag 为 null 时不过滤；否则只考虑 tag 字段等于该值的文档。对候选集计算与 query 的余弦相似度，按分数降序取前 k 个，返回 id 数组。分数相同的按 docs 原始顺序排（starter 已提供 cosine 函数）。
  entry: topK
  starter: |-
    function cosine(a, b) {
      let dot = 0;
      let na = 0;
      let nb = 0;
      for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        na += a[i] * a[i];
        nb += b[i] * b[i];
      }
      return dot / (Math.sqrt(na) * Math.sqrt(nb));
    }
    function topK(query, docs, k, tag) {
      // tag 为 null 时不过滤，否则只留 tag 匹配的文档
      // 按余弦相似度降序取前 k 个，返回 id 数组
      // 分数相同按原始顺序
    }
  tests:
    - input: [[1, 0], [{"id": "a", "vec": [1, 0], "tag": "x"}, {"id": "b", "vec": [0.9, 0.1], "tag": "y"}, {"id": "c", "vec": [0.8, 0.6], "tag": "x"}], 2, "x"]
      expect: ["a", "c"]
      name: 标签过滤后取前二
    - input: [[1, 0], [{"id": "a", "vec": [1, 0], "tag": "x"}, {"id": "b", "vec": [0.9, 0.1], "tag": "y"}, {"id": "c", "vec": [0.8, 0.6], "tag": "x"}], 2, null]
      expect: ["a", "b"]
      name: 不过滤时全局排序
    - input: [[1, 0], [{"id": "a", "vec": [1, 0], "tag": "x"}, {"id": "b", "vec": [0.9, 0.1], "tag": "y"}], 1, "y"]
      expect: ["b"]
      name: 过滤后候选不足 k 个
  solution: |-
    function topK(query, docs, k, tag) {
      function cosine(a, b) {
        let dot = 0;
        let na = 0;
        let nb = 0;
        for (let i = 0; i < a.length; i++) {
          dot += a[i] * b[i];
          na += a[i] * a[i];
          nb += b[i] * b[i];
        }
        return dot / (Math.sqrt(na) * Math.sqrt(nb));
      }
      const scored = [];
      docs.forEach(function (d, i) {
        if (tag === null || d.tag === tag) {
          scored.push({ id: d.id, sim: cosine(query, d.vec), i: i });
        }
      });
      scored.sort(function (a, b) {
        return b.sim - a.sim || a.i - b.i;
      });
      return scored.slice(0, k).map(function (s) {
        return s.id;
      });
    }
  hint: 内置或复用余弦函数；先按 tag 条件收集候选并算分，排序时用「分数降序、下标升序」的复合比较，最后截取前 k 个。
```
