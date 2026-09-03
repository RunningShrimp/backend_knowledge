---
id: db-vector-search
title: 数据库向量检索：pgvector 与原生向量
module: 03-数据库与存储
level: L2
hot2026: true
oneLiner: 向量检索成为主流数据库的标配能力，先盘存量库内置方案再谈专用向量库
prerequisites: [db-index, ai-embedding]
links:
  - id: ai-embedding
    reason: Embedding 与向量相似度是本课的前提概念
  - id: db-index
    reason: 向量索引与 B+ 树同源，都是用额外结构换查找速度
  - id: ai-vector-db
    reason: ANN 索引原理与专用向量库选型在那一课深入展开
interview:
  q: 什么时候不需要单独的向量数据库？
  points: 数据量百万级以内、已有 PostgreSQL 或 MySQL 生态、需要向量与业务数据同库 JOIN 与事务一致时，pgvector 等内置能力大概率够用，免去双写与跨库一致性维护；MySQL 9.x 的 VECTOR 目前只做存储与距离计算、尚无原生向量索引；亿级向量、高 QPS、需要独立扩缩与深度调优时才考虑专用向量库
sources:
  - name: 阿里云：RDS PostgreSQL pgvector 使用指南
    url: https://help.aliyun.com/zh/rds/apsaradb-rds-for-postgresql/pgvector-use-guide
  - name: 阿里云：PolarDB MySQL 向量检索引擎 PolarVector
    url: https://help.aliyun.com/zh/polardb/polardb-for-mysql/polarvector-vector-search-engine
  - name: TiDB 官方文档：向量搜索概览
    url: https://docs.pingcap.com/zh/tidb/stable/vector-search-overview
  - name: MySQL 9.x 手册：The VECTOR Type（官方）
    url: https://dev.mysql.com/doc/refman/9.0/en/vector.html
  - name: GitHub：pgvector/pgvector
    url: https://github.com/pgvector/pgvector
---

## 生活类比

**向量检索进数据库，就像餐厅把"咖啡角"开进便利店**。过去想喝精品咖啡得专程去咖啡馆（专用向量数据库），设备、豆子、咖啡师一应俱全；如今便利店（你已经在用的 PostgreSQL、MySQL）腾出一角放台咖啡机（pgvector、VECTOR 类型），顺手就能来一杯。

类比成立的地方：大多数人的需求一杯普通现磨就能满足，不必为它单独跑一家店、维护一套会员卡（免双写、免跨库一致性）。类比失效的地方：便利店咖啡机出杯量有上限——数据规模与并发大到一定程度，专业咖啡馆的出品速度与花样（深度调优、独立扩缩）仍是不可替代的，这正是选型的分界线。

## 动画分镜

动画开场是一篇文档被切成片段，逐片飞进编码器，出来时变成一排带正负的柱状向量；随后这些向量作为新的一列落进熟悉的数据库表格里；接着画面分两半对比"逐行暴力比对"与"ANN 索引跳着找"的速度差；最后 MySQL、PolarDB、TiDB 三块招牌依次亮起各自的向量能力字幕，结尾停在一张"内置还是专用"的判断流程图上。

```steps
- title: 文本变向量
  desc: 文档切片后编码成高维向量，语义越相近向量越接近
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="45" width="80" height="60" fill="#fde68a"/><text x="60" y="70" text-anchor="middle" font-size="12">文档</text><text x="60" y="90" text-anchor="middle" font-size="12">切片</text><line x1="105" y1="75" x2="140" y2="75" stroke="#f59e0b" stroke-width="3"/><polygon points="140,69 152,75 140,81" fill="#f59e0b"/><rect x="158" y="45" width="24" height="30" fill="#93c5fd"/><rect x="186" y="35" width="24" height="40" fill="#93c5fd"/><rect x="214" y="55" width="24" height="20" fill="#fca5a5"/><rect x="242" y="42" width="24" height="33" fill="#93c5fd"/><text x="200" y="130" text-anchor="middle" font-size="12" fill="#6b7280">高维向量，正负值都有</text></svg>
- title: 向量进表
  desc: pgvector 给表加一列向量字段，与业务字段同表同库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="28" fill="#fde68a"/><text x="90" y="59" text-anchor="middle" font-size="12">标题 内容 部门</text><rect x="160" y="40" width="130" height="28" fill="#93c5fd"/><text x="225" y="59" text-anchor="middle" font-size="12" fill="#ffffff">向量列 vector</text><rect x="30" y="78" width="120" height="28" fill="#fef3c7"/><rect x="160" y="78" width="130" height="28" fill="#dbeafe"/><rect x="30" y="116" width="120" height="28" fill="#fef3c7"/><rect x="160" y="116" width="130" height="28" fill="#dbeafe"/><text x="160" y="168" text-anchor="middle" font-size="12" fill="#6b7280">同库 JOIN 与事务都是现成的</text></svg>
- title: ANN 索引
  desc: 逐行暴力比对扛不住规模，HNSW、IVFFlat 用近似换速度
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="55" fill="#fca5a5"/><text x="85" y="63" text-anchor="middle" font-size="12" fill="#b91c1c">暴力比对</text><text x="85" y="83" text-anchor="middle" font-size="12" fill="#b91c1c">每行都算一遍距离</text><rect x="170" y="40" width="130" height="55" fill="#86efac"/><text x="235" y="63" text-anchor="middle" font-size="12" fill="#166534">ANN 索引</text><text x="235" y="83" text-anchor="middle" font-size="12" fill="#166534">HNSW / IVFFlat</text><text x="160" y="135" text-anchor="middle" font-size="12" fill="#6b7280">允许极小误差，换来数量级提速</text></svg>
- title: 原生 VECTOR
  desc: MySQL 9.x 提供原生 VECTOR 类型与距离计算，暂无原生向量索引
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="35" width="200" height="40" rx="6" fill="#f59e0b"/><text x="160" y="60" text-anchor="middle" font-size="13" fill="#ffffff">MySQL 9.x VECTOR(N)</text><rect x="45" y="95" width="110" height="36" fill="#86efac"/><text x="100" y="118" text-anchor="middle" font-size="12" fill="#166534">存储与距离计算</text><rect x="170" y="95" width="110" height="36" fill="#fca5a5"/><text x="225" y="118" text-anchor="middle" font-size="12" fill="#b91c1c">尚无原生向量索引</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">检索目前仍需逐行扫描</text></svg>
- title: 云厂商跟进
  desc: PolarDB 推出内核级 PolarVector，TiDB 提供原生向量搜索
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="50" width="125" height="70" fill="#fde68a"/><text x="87" y="78" text-anchor="middle" font-size="12">PolarDB</text><text x="87" y="100" text-anchor="middle" font-size="12">PolarVector 内核级</text><rect x="170" y="50" width="125" height="70" fill="#93c5fd"/><text x="232" y="78" text-anchor="middle" font-size="12" fill="#ffffff">TiDB</text><text x="232" y="100" text-anchor="middle" font-size="12" fill="#ffffff">原生 Vector Search</text><text x="160" y="155" text-anchor="middle" font-size="12" fill="#6b7280">向量能力成为数据库标配</text></svg>
- title: 内置还是专用
  desc: 百万级以内内置能力够用，亿级高并发再考虑专用向量库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="30" width="200" height="34" rx="6" fill="#f59e0b"/><text x="160" y="52" text-anchor="middle" font-size="12" fill="#ffffff">规模、并发、调优需求？</text><rect x="20" y="100" width="130" height="46" fill="#86efac"/><text x="85" y="120" text-anchor="middle" font-size="12" fill="#166534">中小规模</text><text x="85" y="138" text-anchor="middle" font-size="12" fill="#166534">内置向量能力</text><rect x="170" y="100" width="130" height="46" fill="#93c5fd"/><text x="235" y="120" text-anchor="middle" font-size="12" fill="#ffffff">亿级高 QPS</text><text x="235" y="138" text-anchor="middle" font-size="12" fill="#ffffff">专用向量库</text></svg>
```

## 正文讲解

向量检索原本是专用向量数据库（Milvus、Qdrant 一类）的专属领地，但截至 2026-09，它已全面进入主流数据库。PostgreSQL 生态的 pgvector 扩展最为成熟：给表加一列向量类型，就能获得 HNSW 与 IVFFlat 两种近似最近邻（ANN）索引——原理在「向量数据库选型」一课展开，这里记住"用极小误差换数量级提速"即可。MySQL 9.x 也引入了原生 VECTOR 类型（官方手册定义为最多 16383 维的浮点向量），但目前只解决存储与距离计算，尚无原生向量索引，检索仍要逐行扫描。云厂商走得更前：阿里云 PolarDB 推出内核级向量引擎 PolarVector，TiDB 提供原生向量搜索，与分布式与 HTAP 能力结合。

这对选型的直接影响是：向量能力正在变成数据库的"标配列类型"，而不必条件反射式地引入新组件。判断口诀有三条：数据量在百万级以内；需要向量与业务数据同库 JOIN、同事务更新，保证"新文档写进去立刻可检索"；团队本来就运维着 PG 或 MySQL。三条都命中，内置能力大概率够用；到了亿级向量、高 QPS、需要独立扩缩与深度调优时，再考虑专用向量库。所以"什么时候不需要单独的向量数据库"的诚实回答是：多数业务的中小规模场景都不需要。

```quiz
- type: single
  question: 截至 2026-09，关于 MySQL 9.x 原生 VECTOR 类型的说法，正确的是哪一项？
  options:
    - 已内置 HNSW 向量索引，可以直接高效地做近似检索
    - 支持向量存储与距离计算，但尚无原生向量索引，检索仍需逐行扫描
    - 只能把向量存进去，不能计算两个向量之间的距离
    - 与 TEXT 类型等价，只是换了个名字存字符串
  answer: 1
  explain: |-
    选项 B 正确：MySQL 9.x 官方手册定义了 VECTOR(N) 类型（最多 16383 维），支持存储与距离计算函数，但截至 2026-09 尚未提供原生向量索引，向量检索仍要扫描数据逐行计算。
    选项 A 错误：原生向量索引尚未提供，HNSW、IVFFlat 目前是 pgvector 等扩展提供的 ANN 索引。
    选项 C 错误：距离计算（如欧氏距离、内积、余弦）正是 VECTOR 类型配套提供的能力。
    选项 D 错误：VECTOR 是有维度约束的专用向量类型，存的是定长浮点数组，与存字符串的 TEXT 完全不同。
- type: scenario
  scenario: |-
    团队要给内部知识库做语义搜索：文档约 50 万条，已经跑在 PostgreSQL 上；
    检索时必须同时按部门、更新时间做结构化过滤；
    要求新文档写入后立刻可被检索到，且元数据与向量绝不能出现"一边有一边没有"的状态。
  question: 最合适的方案是哪一项？
  options:
    - 用 pgvector：向量列与元数据同表，ANN 索引加速检索，过滤与事务都在库内完成
    - 新引入专用向量库，业务双写向量库与数据库，一致性靠事后对账修复
    - 把向量以 JSON 字符串存进普通文本列，查询时在应用层解析并逐条计算距离
    - 把文档全部推进 Redis，用列表结构遍历比对
  answer: 0
  explain: |-
    选项 A 正确：50 万条属于 pgvector 的舒适区；结构化过滤直接写进 SQL 的 WHERE，与向量检索同库完成；写入与向量化在同一事务里提交，天然满足"立即可检索、不出现半边状态"。这正是"不需要单独向量数据库"的典型场景。
    选项 B 错误：双写引入两套系统的一致性维护成本，对账修复无法保证实时一致，与题目的硬性要求冲突，属于为了用专用组件而用。
    选项 C 错误：文本列存向量无法建 ANN 索引，应用层逐条计算等于每次全量暴力比对，50 万条文档的延迟不可接受。
    选项 D 错误：Redis 不是向量检索引擎，遍历比对既慢又没有持久化与事务语义，检索质量与可靠性都不达标。
- type: code
  question: 模拟向量相似度排序选 Top-K：query 是查询向量，docs 是文档数组（每项含 id 与 vec 向量），k 为返回条数。实现 topKSimilar：按余弦相似度从大到小排序，返回前 k 个文档的 id 数组；相似度相同的按原顺序排列；向量长度为 0 的文档相似度记为 0；k 超过文档数则返回全部。
  entry: topKSimilar
  starter: |-
    function topKSimilar(query, docs, k) {
      // query 如 [1, 0]
      // docs 如 [{"id": "a", "vec": [1, 0]}, {"id": "b", "vec": [0, 1]}]
      // 余弦相似度 = 点积 除以 (query 的模 乘 文档向量的模)
      // 模为 0 时相似度记 0；相似度相同保持原顺序；返回前 k 个 id
    }
  tests:
    - input: [[1, 0], [{"id": "a", "vec": [1, 0]}, {"id": "b", "vec": [0, 1]}, {"id": "c", "vec": [-1, 0]}], 2]
      expect: ["a", "b"]
      name: 同向最相似，反向最不相似
    - input: [[1, 2], [{"id": "x", "vec": [3, 4]}, {"id": "y", "vec": [-3, -4]}], 1]
      expect: ["x"]
      name: 方向接近的正向量胜出
    - input: [[2, 0], [{"id": "p", "vec": [1, 0]}, {"id": "q", "vec": [5, 0]}], 5]
      expect: ["p", "q"]
      name: 相似度并列时按原顺序
    - input: [[1, 1], [{"id": "z", "vec": [0, 0]}, {"id": "w", "vec": [2, 2]}], 2]
      expect: ["w", "z"]
      name: 零向量相似度按 0 处理排在最后
  solution: |-
    function topKSimilar(query, docs, k) {
      function dot(a, b) {
        var s = 0;
        for (var i = 0; i < a.length; i++) {
          s += a[i] * b[i];
        }
        return s;
      }
      function norm(a) {
        return Math.sqrt(dot(a, a));
      }
      var qn = norm(query);
      var scored = docs.map(function (d) {
        var dn = norm(d.vec);
        var sim = qn === 0 || dn === 0 ? 0 : dot(query, d.vec) / (qn * dn);
        return { id: d.id, sim: sim };
      });
      scored.sort(function (x, y) { return y.sim - x.sim; });
      return scored.slice(0, k).map(function (s) { return s.id; });
    }
  hint: 先写点积与模两个小函数，再对每个文档算余弦相似度；排序后截取前 k 个，注意零向量特判与稳定排序
```
