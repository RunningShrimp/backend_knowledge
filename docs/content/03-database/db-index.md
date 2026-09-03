---
id: db-index
title: 索引与 B+ 树
module: 03-数据库与存储
level: L1
hot2026: false
oneLiner: 索引是排好序的目录，让查询从全表扫描变成定点查找
prerequisites: [db-rdbms]
links:
  - id: db-sql-opt
    reason: 有了索引还要会看执行计划才能真优化
  - id: db-btree-lsm
    reason: B+ 树与 LSM 树是两大主流索引结构的对手戏
interview:
  q: 为什么用 B+ 树而不是 B 树或哈希表？
  points: 叶子节点链表利于范围查询；树高更低减少磁盘 IO；哈希不支持范围与排序
sources:
  - name: 美团技术团队：MySQL索引原理及慢查询优化
    url: https://tech.meituan.com/2014/06/30/mysql-index.html
  - name: 小林coding：MySQL索引面试题
    url: https://www.xiaolincoding.com/mysql/index/index_interview.html
  - name: JavaGuide：MySQL常见面试题总结
    url: https://javaguide.cn/database/mysql/mysql-questions-01.html
---

## 生活类比

**B+ 树就像新华字典的部首目录**。查"铱"字不必从第一页翻到最后一页，而是先在目录里按部首缩小范围，再按笔画定位到页码——每一步都排除掉大半可能性。

类比成立的地方：目录本身就是"排好序的额外结构"，牺牲一点空间和维护成本，换取查找时跳过大片无关内容。

类比失效的地方：字典目录帮你定位"一个字"，而 B+ 树的叶子节点还用链表串起来，能顺着扫出"一个范围"（比如所有价格在 100 到 200 之间的商品），这是普通目录没有的能力；另外字典不会因为多收录一个字就重排整本目录，而数据库每次插入数据都要同步维护索引，**写操作会因此变慢**——天下没有免费的目录。

## 动画分镜

动画对比两种查找：先是 800 页的书逐页翻找关键词（全表扫描），然后切换到带目录的版本，一个光标从目录顶层出发逐层下降，每层用颜色标出"被排除的区域"，最终落在叶子页并高亮目标行。最后沿叶子链表横向滑动，演示范围查询。

```steps
- title: 全表扫描
  desc: 没有索引时逐行比对，一亿行就是一亿次判断，越慢越不可接受
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="160" y="24" text-anchor="middle" font-size="14" fill="#374151">一亿行逐行比对</text><rect x="20" y="60" width="40" height="30" fill="#fde68a"/><rect x="70" y="60" width="40" height="30" fill="#fde68a"/><rect x="120" y="60" width="40" height="30" fill="#fca5a5"/><rect x="170" y="60" width="40" height="30" fill="#fde68a"/><rect x="220" y="60" width="40" height="30" fill="#fde68a"/><rect x="270" y="60" width="30" height="30" fill="#fde68a"/><text x="160" y="130" text-anchor="middle" font-size="12" fill="#b91c1c">逐行扫描……直到命中为止</text></svg>
- title: 建立索引
  desc: 把索引列的值排序后另存成一棵树，数据照旧、目录新增
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="90" height="90" fill="#fde68a"/><text x="65" y="120" text-anchor="middle" font-size="12">原数据</text><rect x="180" y="40" width="60" height="22" fill="#f59e0b"/><rect x="150" y="100" width="50" height="22" fill="#f59e0b"/><rect x="220" y="100" width="50" height="22" fill="#f59e0b"/><line x1="205" y1="62" x2="178" y2="98" stroke="#374151" stroke-width="2"/><line x1="215" y1="62" x2="242" y2="98" stroke="#374151" stroke-width="2"/><text x="245" y="150" text-anchor="middle" font-size="12" fill="#6b7280">额外一棵有序的树</text></svg>
- title: 从根出发
  desc: 根节点保存各范围的分界键，比较后选一个子树入口
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="40" width="100" height="30" fill="#f59e0b"/><text x="160" y="60" text-anchor="middle" font-size="13" fill="#ffffff">键 10 | 30</text><rect x="40" y="110" width="90" height="28" fill="#fde68a"/><rect x="190" y="110" width="90" height="28" fill="#fde68a"/><line x1="130" y1="70" x2="90" y2="108" stroke="#374151" stroke-width="2"/><line x1="190" y1="70" x2="230" y2="108" stroke="#374151" stroke-width="2"/><text x="160" y="165" text-anchor="middle" font-size="12" fill="#6b7280">与分界键比较后二选一</text></svg>
- title: 逐层下降
  desc: 每层都排除大部分数据，候选范围迅速收窄到个位数页
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="130" y="20" width="60" height="20" fill="#86efac"/><rect x="30" y="70" width="60" height="20" fill="#e5e7eb"/><rect x="230" y="70" width="60" height="20" fill="#e5e7eb"/><rect x="130" y="70" width="60" height="20" fill="#86efac"/><rect x="60" y="130" width="60" height="20" fill="#e5e7eb"/><rect x="140" y="130" width="60" height="20" fill="#86efac"/><line x1="160" y1="40" x2="160" y2="68" stroke="#16a34a" stroke-width="2"/><line x1="160" y1="90" x2="170" y2="128" stroke="#16a34a" stroke-width="2"/><text x="160" y="170" text-anchor="middle" font-size="12" fill="#16a34a">绿色为候选路径，灰色被排除</text></svg>
- title: 叶子命中
  desc: 叶子节点存放键值与数据位置，查找在这里结束
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="60" height="34" fill="#fde68a"/><rect x="95" y="70" width="60" height="34" fill="#fde68a"/><rect x="170" y="70" width="60" height="34" fill="#86efac"/><rect x="245" y="70" width="55" height="34" fill="#fde68a"/><text x="200" y="92" text-anchor="middle" font-size="13" fill="#166534">目标键</text><text x="160" y="140" text-anchor="middle" font-size="12" fill="#6b7280">三层结构定位千万级数据</text></svg>
- title: 范围扫描
  desc: 叶子节点用链表相连，找到起点后顺序后移即可扫出范围
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="60" height="34" fill="#fde68a"/><rect x="95" y="70" width="60" height="34" fill="#86efac"/><rect x="170" y="70" width="60" height="34" fill="#86efac"/><rect x="245" y="70" width="55" height="34" fill="#86efac"/><line x1="80" y1="87" x2="95" y2="87" stroke="#374151" stroke-width="2"/><line x1="155" y1="87" x2="170" y2="87" stroke="#374151" stroke-width="2"/><line x1="230" y1="87" x2="245" y2="87" stroke="#374151" stroke-width="2"/><text x="160" y="140" text-anchor="middle" font-size="12" fill="#6b7280">绿色区间即范围查询结果</text></svg>
- title: 回表取行
  desc: 二级索引叶子只存键与主键，还须回主键树取整行（以 InnoDB 为例）
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="110" height="40" fill="#93c5fd"/><text x="75" y="95" text-anchor="middle" font-size="12">二级索引树叶子</text><rect x="190" y="70" width="110" height="40" fill="#fde68a"/><text x="245" y="95" text-anchor="middle" font-size="12">主键树中的整行</text><line x1="132" y1="90" x2="186" y2="90" stroke="#f59e0b" stroke-width="3"/><polygon points="186,84 198,90 186,96" fill="#f59e0b"/><text x="160" y="145" text-anchor="middle" font-size="12" fill="#6b7280">凭主键再查一次称为回表</text></svg>
```

## 正文讲解

一个真实问题：订单表刚上线时查询飞快，涨到几千万行后，一条按用户手机号查订单的接口突然要 8 秒。原因很简单——手机号这一列没有索引，数据库只能把几千万行全部读一遍逐个比对，这就是全表扫描（Full Table Scan）。

解决办法是给这一列建索引（Index）。主流关系数据库（以 MySQL/InnoDB 为例）选择的数据结构是 **B+ 树**：它是一棵多叉的、矮胖的排序树，非叶子节点只存放"路标"（分界键），真正的数据都在叶子节点，且叶子之间用链表串起来。这样设计的收益有三个：树的层数很低，三到四层就能支撑千万级数据，意味着一次查找只要 3 到 4 次节点读取；每层都是定点比较，不必逐行扫描；叶子链表让"大于 100 且小于 200"这类范围查询只需定位起点后顺序后移。

哈希表（Hash Table）虽然等值查找是 O(1)，但数据无序，无法支持范围查询和排序，所以只能当配角（MySQL 的自适应哈希）。代价也要清楚：索引本身占磁盘空间，且每次写入都要同步维护树结构，**索引不是越多越好**，只为高频查询的列建索引才是工程做法。

```quiz
- type: single
  question: B+ 树的叶子节点之间用链表相连，主要为了解决什么问题？
  options:
    - 让范围查询能从命中点开始顺序扫描，不必回到根节点重新查找
    - 让插入数据时不需要维护树的有序性
    - 让每个节点能存放更多的行数据
    - 让删除数据时自动清空整张表
  answer: 0
  explain: |-
    选项 A 正确：范围查询先按树定位到范围起点，再沿叶子链表顺序后移即可取完整个区间，这是 B+ 树相对 B 树的关键优势。
    选项 B 错误：插入时维护有序性靠的是节点分裂等机制，与叶子链表无关，链表只是节点间的横向连接。
    选项 C 错误：节点能存多少数据取决于页大小与行宽，链表指针不增加存储容量。
    选项 D 错误：删除数据只会整理对应的节点与链表指针，不存在"清空整表"的行为。
- type: sort
  question: 将一次 B+ 树等值查找（非覆盖索引场景，以 InnoDB 二级索引为例）的步骤按执行顺序排列。
  options:
    - 回到主键树中取出整行数据
    - 在根节点中将目标键与分界键比较
    - 在叶子节点中定位到目标键
    - 沿选中的指针进入下一层节点
  answer: [1, 3, 2, 0]
  explain: |-
    正确顺序是：先在根节点比较（选项 1），决定走哪棵子树；再沿指针下降（选项 3），重复比较下降直到叶子层；在叶子中定位目标键（选项 2）；由于二级索引叶子只存键值与主键，最后需要回主键树取整行数据（选项 0），这一步俗称回表。
    打乱后的原顺序 0、1、2、3 中：0 是最后一步而非第一步；1 是第一步；2 发生在下降结束之后；3 是从根到叶子的中间过程。
- type: judge
  question: 为了让查询更快，应该尽可能地给一张表的所有列都建上索引。
  answer: false
  explain: |-
    错误。索引要占额外的磁盘空间，并且每次 INSERT、UPDATE、DELETE 都要同步维护所有相关索引，写越多索引越慢；此外优化器在大量索引中做选择也会增加开销。正确做法是分析高频查询的过滤列与排序列，为它们建立少量、有针对性的索引，并定期清理无人使用的索引。
```
