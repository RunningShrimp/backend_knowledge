---
id: cache-redis8
title: Redis 8 与内置查询引擎
module: 04-缓存
level: L2
hot2026: true
oneLiner: Stack 组件收编进内核，向量集合开进缓存，多数场景少装一套模块
prerequisites: [cache-redis-data]
links:
  - id: cache-redis-data
    reason: 经典五种结构是理解新内置结构的起点
  - id: ai-vector-db
    reason: Vector set 与向量数据库的相似检索命题相通
interview:
  q: Redis 8 带来了哪些变化？对技术选型有什么影响？
  points: Redis 8.0（2025-05 GA）把原 Stack 收编进内核：查询引擎、JSON、时序与概率结构随发行版内置，新增 Vector set（beta）面向相似检索，并包含 I/O threading 等 30 多项性能改进；选型上多数场景无需再单独安装模块，开箱即用，但要评估许可证条款与 beta 特性的成熟度
sources:
  - name: redis.io：What's New in Redis 8.0
    url: https://redis.io/docs/latest/develop/whats-new/8-0/
  - name: GitHub：redis/redis 8.0.0 Release
    url: https://github.com/redis/redis/releases/tag/8.0.0
  - name: redis.io：Vector Sets 数据类型文档
    url: https://redis.io/docs/latest/develop/data-types/vector-sets/
---

## 生活类比

过去的 Redis 像一台「裸主机」：想要搜索、文档、时序这些能力，得自己买外设（Stack 模块）一个一个插上，还要核对接口版本。Redis 8 相当于「全家桶一体机」——外设全部内置，开箱即用，还新配了一块面向 AI 的「图形加速卡」（Vector set）。

- 类比成立的地方：内置与外接的区别对应「随发行版分发」与「单独安装模块」；一体机省去兼容性调试，对应省去模块与核心版本的匹配与运维成本。
- 类比失效的地方：一体机坏了只能整机返修，而 Redis 8 的内置组件仍可按 ACL 权限类别与配置按需启用，并非绑死；加速卡（Vector set）目前还是 beta，能力与稳定性都不能按成品预期。

## 动画分镜

分镜先回顾「核心加模块」时代的装配画面，再展示 8.0 把各组件收编进发行版的动作；随后给新成员 Vector set 与性能改进各一个特写；最后落在选型视角——一套发行版承接缓存与检索，同时保持对许可证与 beta 特性的清醒。

```steps
- title: 曾经的模块化
  desc: 搜索、JSON、时序等能力要以 Stack 模块形式单独安装并对版本
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="65" width="90" height="55" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="48" y="88" font-size="13">Redis 核心</text><rect x="165" y="25" width="120" height="28" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="197" y="44" font-size="12">搜索模块</text><rect x="165" y="65" width="120" height="28" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="200" y="84" font-size="12">JSON 模块</text><rect x="165" y="105" width="120" height="28" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="197" y="124" font-size="12">时序模块</text><line x1="120" y1="92" x2="165" y2="40" stroke="#94a3b8" stroke-width="2"/><line x1="120" y1="92" x2="165" y2="80" stroke="#94a3b8" stroke-width="2"/><line x1="120" y1="92" x2="165" y2="118" stroke="#94a3b8" stroke-width="2"/><text x="45" y="155" font-size="12">模块与核心版本要单独匹配</text></svg>
- title: 8.0 收编内核
  desc: 2025-05 GA 起查询引擎、JSON、时序、概率结构随发行版内置
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="260" height="90" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="92" y="70" font-size="13">Redis 8.0（2025-05 GA）</text><rect x="45" y="85" width="110" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="58" y="106" font-size="12">查询引擎内置</text><rect x="165" y="85" width="110" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="176" y="106" font-size="12">JSON 时序 概率</text><text x="60" y="160" font-size="12">随发行版分发 开箱即用</text></svg>
- title: 新增 Vector set
  desc: beta 状态的向量集合，面向语义搜索与推荐的相似检索
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="110" height="60" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="45" y="85" font-size="12">Vector set</text><text x="42" y="105" font-size="11">beta 相似检索</text><rect x="190" y="40" width="105" height="30" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="212" y="60" font-size="12">语义搜索</text><rect x="190" y="80" width="105" height="30" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="217" y="100" font-size="12">推荐召回</text><rect x="190" y="120" width="105" height="30" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="222" y="140" font-size="12">RAG 场景</text><line x1="135" y1="90" x2="190" y2="95" stroke="#6366f1" stroke-width="2"/></svg>
- title: 性能全面提速
  desc: I/O threading 等 30 多项改进让吞吐明显提升
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="30,140 80,130 130,105 180,75 230,50 290,35" fill="none" stroke="#22c55e" stroke-width="3"/><text x="45" y="162" font-size="13">吞吐提升</text><rect x="40" y="40" width="150" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="58" y="60" font-size="12">I/O threading</text><text x="200" y="60" font-size="12">30 多项性能改进</text></svg>
- title: 选型链路变短
  desc: 核心加模块的两条运维链路合并成一条发行版链路
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="50" width="125" height="70" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="58" y="78" font-size="12">过去</text><text x="42" y="100" font-size="12">核心加模块</text><text x="38" y="118" font-size="11">两套版本要匹配</text><rect x="170" y="50" width="125" height="70" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="208" y="78" font-size="12">现在</text><text x="196" y="100" font-size="12">一套发行版</text><text x="184" y="118" font-size="11">多数场景免装模块</text><line x1="150" y1="85" x2="170" y2="85" stroke="#94a3b8" stroke-width="2"/></svg>
- title: 保持清醒
  desc: beta 特性要评估成熟度，许可证条款纳入选型
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="130" height="42" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="38" y="63" font-size="12">Vector set 仍 beta</text><text x="45" y="80" font-size="12">评估成熟度</text><rect x="170" y="45" width="125" height="42" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="185" y="63" font-size="12">三许可证并行</text><text x="192" y="80" font-size="12">纳入选型评估</text><rect x="60" y="110" width="200" height="30" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="76" y="130" font-size="12">缓存与检索可由一套 Redis 承接</text></svg>
```

## 正文讲解

2025 年 5 月，Redis 8.0 正式 GA，这是近年最大的一次版本跃迁，核心动作是「收编」：过去要以 Redis Stack 名义单独安装的模块，如今随发行版内置——查询引擎（Query Engine）提供属性过滤、全文与聚合检索；JSON 提供文档模型；TimeSeries 提供时序结构；布隆过滤器等 5 种概率结构也一并在列，并新增了对应的 ACL 权限类别。

面向 AI 场景，这一版引入了全新的 Vector set（beta）：把向量与元素关联存储，按相似度检索，定位是语义搜索、推荐与 RAG 的相似召回，与内置查询引擎的向量搜索能力互补。性能上，8.0 包含 I/O threading 在内的 30 多项改进，多核机器上的吞吐明显提升。

对选型的影响很直接：过去「核心加模块」的两套版本匹配、两条运维链路，合并成一条发行版链路；搜索、过滤、向量这些需求在多数场景不再需要额外安装组件，一套 Redis 可同时承接缓存与检索，中小团队的架构显著变薄。

但有两点保持清醒：其一，Vector set 仍是 beta，生产使用要评估成熟度并准备备选方案；其二，Redis 8.0 起采用三许可证并行发行，许可证条款要与替代品一起纳入选型评估——这正是下一节 Valkey 故事的延续。

```quiz
- type: single
  question: 关于 Redis 8.0 的变化，下列说法正确的是？
  options:
    - 查询引擎、JSON、时序与概率结构随发行版内置，多数场景不再需要单独安装 Stack 模块
    - Redis 8 移除了 String、Hash 等经典结构，全面转向文档模型
    - Vector set 已是正式稳定特性，生产环境可以无条件依赖
    - Redis 8 放弃了内存存储，改为磁盘优先架构
  answer: 0
  explain: |-
    选项 A 对：8.0 的标志性动作是把原 Stack 组件收编进内核，查询引擎、JSON、TimeSeries 与概率结构随发行版分发，检索类需求多数场景开箱即用。
    选项 B 错：经典结构全部保留，JSON 是新增的文档模型，与 String、Hash 是并列关系而非替代关系。
    选项 C 错：Vector set 仍处于 beta，生产使用要评估成熟度并准备备选方案，不能无条件依赖。
    选项 D 错：Redis 仍是内存优先的存储，8.0 的性能改进（如 I/O threading）恰恰是围绕内存模型与多核 I/O 做的优化。
- type: scenario
  scenario: |-
    团队要在缓存层新增两类能力：商品按价格区间与类目过滤检索，以及以图搜图的相似向量召回。原方案是 Redis 7.2 加单独安装的查询模块，再外置一个向量数据库；现在考虑直接升级到 Redis 8。
  question: 关于升级后的方案，下列评价最准确的是？
  options:
    - Redis 8 无法做属性过滤，外置搜索引擎仍然不可省
    - 内置查询引擎可承接过滤检索，Vector set 可承接相似召回，多数场景一套 Redis 即可；但 Vector set 仍是 beta，需评估成熟度与备选方案
    - Redis 8 所有新结构都是 beta，不能用于任何生产环境
    - 升级后必须重写全部客户端与缓存读写代码
  answer: 1
  explain: |-
    选项 A 错：属性过滤正是内置查询引擎的核心能力，按价格区间、类目做过滤检索属于它的覆盖范围。
    选项 B 对：8.0 把查询引擎与向量能力收编进发行版，两类需求多数场景可由一套 Redis 承接，省去模块安装与外置向量库；但 Vector set 仍是 beta，核心链路上生产要评估成熟度并准备备选。
    选项 C 错：beta 的只有 Vector set 等个别新特性，查询引擎等收编组件已随 GA 稳定发布，「全部不能用于生产」以偏概全。
    选项 D 错：Redis 8 保持协议向后兼容，既有客户端与缓存读写代码不需要整体重写。
- type: code
  question: 模拟 Redis 8 内置查询引擎的简化向量检索：先按标签过滤（tag 相等才保留），再按与查询向量的欧氏距离平方升序排序，返回前 k 个元素的 id 数组；距离相同时按 id 字典序升序。
  entry: vectorSearch
  starter: |-
    function vectorSearch(items, query, k) {
      // items 元素形如 { id, tag, vec }，vec 为二维数值数组
      // query 形如 { tag, vec }，k 为返回条数
      // 先按 tag 过滤，再计算与 query.vec 的欧氏距离平方并升序排序
      // 距离相同按 id 字典序升序，返回前 k 个 id 组成的数组
    }
  tests:
    - input: [[{ id: "a", tag: "t", vec: [0, 0] }, { id: "b", tag: "t", vec: [3, 4] }, { id: "c", tag: "x", vec: [1, 1] }], { tag: "t", vec: [0, 0] }, 2]
      expect: ["a", "b"]
      name: 过滤掉不同标签按距离排序
    - input: [[{ id: "b", tag: "t", vec: [1, 1] }, { id: "a", tag: "t", vec: [1, 1] }], { tag: "t", vec: [0, 0] }, 2]
      expect: ["a", "b"]
      name: 距离相同按id字典序
    - input: [[{ id: "a", tag: "t", vec: [0, 0] }, { id: "b", tag: "t", vec: [3, 4] }], { tag: "t", vec: [0, 0] }, 1]
      expect: ["a"]
      name: 只取距离最近的前一个
    - input: [[{ id: "a", tag: "x", vec: [0, 0] }], { tag: "t", vec: [0, 0] }, 3]
      expect: []
      name: 标签全不符时返回空
    - input: [[{ id: "a", tag: "t", vec: [5, 5] }, { id: "b", tag: "t", vec: [1, 0] }], { tag: "t", vec: [0, 0] }, 5]
      expect: ["b", "a"]
      name: k大于候选数返回全部
  solution: |-
    function vectorSearch(items, query, k) {
      const d2 = (u, v) => {
        let s = 0;
        for (let i = 0; i < u.length; i++) {
          s += (u[i] - v[i]) * (u[i] - v[i]);
        }
        return s;
      };
      return items
        .filter((it) => it.tag === query.tag)
        .map((it) => ({ id: it.id, d: d2(it.vec, query.vec) }))
        .sort((x, y) => x.d - y.d || (x.id < y.id ? -1 : 1))
        .slice(0, k)
        .map((e) => e.id);
    }
  hint: 先 filter 按标签过滤，再 map 出距离平方，排序时距离相等退化为 id 比较，最后 slice 截取前 k 个取 id。
```
