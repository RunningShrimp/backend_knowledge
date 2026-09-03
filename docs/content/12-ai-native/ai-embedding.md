---
id: ai-embedding
title: Embedding 与向量相似度
module: 12-AI原生后端与2026趋势
level: L1
hot2026: true
oneLiner: 把文字变成高维坐标，意思越近的点距离越近
prerequisites: []
links:
  - id: ai-vector-db
    reason: 向量存起来之后如何高效检索，是向量数据库的课题
  - id: db-vector-search
    reason: 向量能力也进入了 MySQL 与 PostgreSQL 等传统数据库
interview:
  q: Embedding 是什么？为什么语义搜索常用余弦相似度？
  points: Embedding 把文本映射为高维向量，语义相近的文本在向量空间中距离更近；余弦相似度只看方向不看模长，对文本长短不敏感，因此成为默认选择；维度从几百到几千不等，归一化后点积与余弦等价；只有同一个模型产生的向量才在同一空间内可比较；换 embedding 模型必须全量重算向量
sources:
  - name: Milvus 官方文档·如何提高 RAG 管道性能
    url: https://milvus.io/docs/zh/how_to_enhance_your_rag.md
  - name: 掘金·RAG 检索优化实战从 67% 到 92%
    url: https://juejin.cn/post/7674794074012893238
  - name: 牛客网·大模型应用开发面经（5 年经验）
    url: https://www.nowcoder.com/feed/main/detail/129eaa1c20444651ac3b932e200d3da4
---

## 生活类比

一面巨大的「意思墙」。每篇文章写好后，管理员按内容含义把它钉到墙上某个位置：讲减肥的都钉在东边一片，讲理财的钉在西边一片，讲「健康瘦下来」和讲「科学燃脂」的钉得非常近，尽管用词完全不同。来提问时，先把问题也算出坐标，看墙上离它最近的几张卡片，就是最相关的材料。

- 类比成立的地方：位置只由「意思」决定，换一种说法仍会钉在附近，这正是语义检索能匹配同义表达的原因；「离得越近越相关」对应向量相似度。
- 类比失效的地方：真实向量空间是几百到几千维的，人眼无法想象；而且钉的位置由某个具体模型决定，换一个模型等于换一套钉法，所有卡片必须重新钉——两个模型给的向量不能混着比距离。

## 动画分镜

分镜先展示文本被模型转换成向量坐标的过程，再演示问题同样向量化后，在空间中计算与各文本向量的相似度、取最近 K 条的过程，最后提醒换模型等于换坐标系。

```steps
- title: 文本转向量
  desc: 模型把每段文本编码成一串数字坐标
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="100" height="40" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="75" y="85" font-size="12" text-anchor="middle">「怎么减肥」</text><rect x="185" y="60" width="110" height="40" rx="8" fill="#ede9fe" stroke="#7c3aed" stroke-width="2"/><text x="240" y="78" font-size="12" text-anchor="middle">[0.21, -0.7,</text><text x="240" y="95" font-size="12" text-anchor="middle">0.05, ...]</text><line x1="125" y1="80" x2="185" y2="80" stroke="#7c3aed" stroke-width="2"/><polygon points="185,80 177,76 177,84" fill="#7c3aed"/><text x="160" y="140" font-size="12" text-anchor="middle">Embedding 模型编码</text></svg>
- title: 问题也转向量
  desc: 用户问题用同一模型编码到同一空间
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="120" height="40" rx="8" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/><text x="85" y="80" font-size="12" text-anchor="middle">「如何健康瘦」</text><rect x="205" y="55" width="90" height="40" rx="8" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="250" y="73" font-size="12" text-anchor="middle">问题向量</text><text x="250" y="90" font-size="12" text-anchor="middle">[0.23, ...]</text><line x1="145" y1="75" x2="205" y2="75" stroke="#2563eb" stroke-width="2"/><polygon points="205,75 197,71 197,79" fill="#2563eb"/><text x="160" y="140" font-size="12" text-anchor="middle">必须用同一个模型</text></svg>
- title: 算相似度
  desc: 逐对计算余弦相似度，方向越接近分越高
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="40" y1="140" x2="300" y2="140" stroke="#94a3b8" stroke-width="2"/><line x1="40" y1="140" x2="40" y2="30" stroke="#94a3b8" stroke-width="2"/><line x1="40" y1="140" x2="180" y2="55" stroke="#2563eb" stroke-width="2"/><text x="185" y="52" font-size="12" fill="#2563eb">问题</text><line x1="40" y1="140" x2="205" y2="70" stroke="#22c55e" stroke-width="2"/><text x="210" y="68" font-size="12" fill="#16a34a">燃脂</text><line x1="40" y1="140" x2="120" y2="45" stroke="#f59e0b" stroke-width="2"/><text x="125" y="42" font-size="12" fill="#b45309">理财</text><text x="180" y="165" font-size="12" text-anchor="middle">夹角小＝相似度高</text></svg>
- title: 取最近 K 条
  desc: 按相似度排序，取出最相关的 K 条候选
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="240" height="28" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="60" y="59" font-size="12">1. 燃脂指南　0.93</text><rect x="40" y="80" width="240" height="28" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="60" y="99" font-size="12">2. 减肥食谱　0.91</text><rect x="40" y="120" width="240" height="28" rx="6" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><text x="60" y="139" font-size="12">3. 基金入门　0.31</text></svg>
- title: 换模型重算
  desc: 换 Embedding 模型等于换坐标系，须全量重建
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="120" height="44" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="85" y="74" font-size="12" text-anchor="middle">模型 A 的向量</text><text x="85" y="92" font-size="12" text-anchor="middle">×模型 B 查询</text><rect x="185" y="55" width="110" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="240" y="74" font-size="12" text-anchor="middle">同一模型</text><text x="240" y="92" font-size="12" text-anchor="middle">才能比较</text><text x="160" y="140" font-size="12" text-anchor="middle">换模型＝全量重新编码</text></svg>
```

## 正文讲解

计算机没法直接理解文字的「意思」，但擅长算数字。Embedding（向量化）就是用模型把一段文本编码成一个高维向量（比如 1024 个小数组成的坐标），并且保证训练目标让「意思相近的文本，向量在空间里也离得近」。「怎么减肥」和「如何健康瘦下来」用词不同，向量却几乎同向；「基金入门」则指向完全不同的方向。语义检索的全部魔法都建立在这条性质上。

有了向量，怎么量化「近」？常用的有三种：欧氏距离（两点直线距离）、点积、余弦相似度（Cosine Similarity）。语义搜索默认用余弦相似度，因为它只比较两个向量的「方向」、不看「模长」——一篇 500 字的长文和一句 20 字的提问，向量模长天然不同，但只要指向的意思一致，余弦相似度照样接近 1，文本长短不会干扰判断。取值范围是 [-1, 1]：1 表示方向完全相同，0 表示正交（无关），-1 表示相反。工程细节：向量归一化（缩放到单位长度）之后，点积与余弦相似度数值等价，所以很多向量数据库默认用内积（IP）度量就是走的这条捷径。

两条新手必踩的坑。第一，向量只有在同一个模型产生的「同一空间」内才可以比较，换 Embedding 模型（哪怕只是换版本）意味着库里全部向量都要重新编码，这在大规模数据下是一次昂贵的迁移，选型时要慎重。第二，向量算出来只是第一步，几十万条向量逐对算相似度（暴力检索）扛不住线上延迟，需要 HNSW、IVF 这类索引加速——这就是下一篇向量数据库选型要解决的问题。RAG 的整体检索质量也高度依赖这颗向量地基，官方方法论（如 Milvus 的 RAG 性能指南）把「更好的 Embedding」列为检索增强的第一优先级。

```quiz
- type: single
  question: 两个文本向量的余弦相似度为 1，下列说法一定成立的是？
  options:
    - 两个向量方向相同（同向共线）
    - 两个文本的语义完全相同
    - 两个向量的模长相等
    - 两个向量的每个坐标都相等
  answer: 0
  explain: |-
    选项 A 对：余弦相似度为 1 在数学上就等价于两向量夹角为 0，即方向相同，模长可以不同。
    选项 B 错：方向相同只代表模型认为语义非常接近，「完全相同」无法保证；相似度是连续值，1 只是上界。
    选项 C 错：余弦相似度与模长无关，[1,0] 与 [100,0] 的相似度也是 1，模长可以差很多。
    选项 D 错：每个坐标都相等是向量完全相同，是「相似度为 1」的充分条件而非必要条件。
- type: multi
  question: 关于 Embedding 与相似度计算，下列说法正确的有哪些？
  options:
    - 只有同一个模型产生的向量才在同一空间内，可以直接比较相似度
    - 向量的模长代表文本的重要程度，模长越大越重要
    - 余弦相似度不受向量整体缩放的影响
    - 向量归一化后，点积与余弦相似度数值等价
  answer: [0, 2, 3]
  explain: |-
    选项 A 对：不同模型的向量空间互不相通，混用会让距离失去意义，换模型须全量重算。
    选项 B 错：模长受文本长度、词频等因素影响，与「重要性」没有对应关系，这正是语义检索偏爱余弦（忽略模长）的原因。
    选项 C 对：余弦相似度只看夹角，向量整体放大缩小不改变方向，相似度不变。
    选项 D 对：归一化后模长为 1，点积恰好等于夹角余弦，所以支持内积度量的索引可以直接服务余弦场景。
- type: single
  question: '某玩具搜索引擎把文本含义压缩成二维向量（示意）：查询「宠物用品」＝[1, 1]；候选 A「宠物食品」＝[1, 0]；候选 B「股票理财」＝[-1, 0]；候选 C「宠物用品大全」＝[2, 2]。检索时对每个候选计算与查询的余弦相似度，取最高者返回。问：与查询余弦相似度最高的候选是哪个？'
  options:
    - A：[1, 0]，与查询方向部分一致
    - B：[-1, 0]，横轴方向完全相反
    - C：[2, 2]，与查询同方向，模长更大
    - 三者相似度相同，无法区分
  answer: 2
  explain: |-
    选项 A 错：cos ＝ (1×1＋1×0) ÷ (√2×1) ≈ 0.71，方向部分一致，但不是最高。
    选项 B 错：cos ＝ (1×(-1)＋1×0) ÷ (√2×1) ≈ -0.71，方向相反，相似度最低。
    选项 C 对：cos ＝ (1×2＋1×2) ÷ (√2×√8) ＝ 4÷4 ＝ 1，C 与查询方向完全相同即得满分；虽然 [2,2] 比 [1,1] 模长更长，但余弦相似度只看方向不看模长，这正是语义检索偏爱余弦的原因。
    选项 D 错：三个候选与查询的夹角各不相同（0.71、-0.71、1），余弦相似度完全可以区分高下。
```
