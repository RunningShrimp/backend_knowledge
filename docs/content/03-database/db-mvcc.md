---
id: db-mvcc
title: MVCC 多版本并发控制
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 每行保留多个历史版本，读不加锁、读写互不阻塞
prerequisites: [db-isolation]
links:
  - id: db-isolation
    reason: 隔离级别定义了 MVCC 快照的可见性规则
  - id: db-locks
    reason: MVCC 解决读的阻塞，写与写之间仍要靠锁
interview:
  q: MVCC 如何做到读写不阻塞？快照从哪里来？
  points: 每行有隐藏的事务 id 与回滚指针构成版本链；事务一致性读基于 ReadView 判断版本可见性；不可见就沿回滚指针到 undo log 取旧版本；旧版本无人引用后由 purge 回收
sources:
  - name: JavaGuide 面试突击版：MySQL 面试题总结
    url: https://interview.javaguide.cn/database/mysql.html
  - name: 阿里云开发者社区：MySQL MVCC 实现原理分析
    url: https://developer.aliyun.com/article/1699448
  - name: 牛客：MySQL面试八股文背诵版
    url: https://www.nowcoder.com/discuss/353158449435451392
---

## 生活类比

**MVCC 就像在线文档的"版本历史"**。你正在编辑新草稿时，老板打开文档看到的仍然是上一个正式发布版——他不必等你写完，你也不必锁住文档不让别人看。

类比成立的地方：修改不覆盖旧内容，而是生成新版本；不同的人在不同时刻进入，看到的是各自进入时点的"快照"，互不干扰。

类比失效的地方：文档版本历史需要用户手动恢复，而 MVCC 对读请求是全自动的，事务自己就知道该看哪个版本；另外文档没有"提交"的原子边界，MVCC 的可见性严格以事务提交为准，草稿没保存（未提交）对任何人都不可见。

## 动画分镜

动画先演"全场一把读锁"的排队惨状，然后镜头拉近到一行数据：行尾拖着一条版本链，链上每个节点标着"哪个事务写入、何时失效"。一个读事务带着快照进来，沿链逐节点做可见性判断，命中后取值离开；结尾后台动画把无人引用的旧版本扫地出门。

```steps
- title: 锁方案的瓶颈
  desc: 读写互斥时一人写全表读排队，并发能力急剧下降
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="40" width="100" height="30" fill="#fca5a5"/><text x="160" y="60" text-anchor="middle" font-size="12" fill="#b91c1c">写入中（持锁）</text><rect x="20" y="110" width="70" height="28" fill="#e5e7eb"/><rect x="105" y="110" width="70" height="28" fill="#e5e7eb"/><rect x="190" y="110" width="70" height="28" fill="#e5e7eb"/><text x="55" y="129" text-anchor="middle" font-size="12">读排队</text><text x="140" y="129" text-anchor="middle" font-size="12">读排队</text><text x="225" y="129" text-anchor="middle" font-size="12">读排队</text><text x="160" y="165" text-anchor="middle" font-size="12" fill="#b91c1c">读写互斥，一写全堵</text></svg>
- title: 行里藏版本
  desc: 每行额外记录最后修改的事务 id 与回滚指针两个隐藏列
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="120" height="40" fill="#fde68a"/><text x="90" y="85" text-anchor="middle" font-size="12">业务列 价格 100</text><rect x="160" y="60" width="60" height="40" fill="#93c5fd"/><text x="190" y="78" text-anchor="middle" font-size="12" fill="#ffffff">事务 id</text><rect x="228" y="60" width="70" height="40" fill="#93c5fd"/><text x="263" y="78" text-anchor="middle" font-size="12" fill="#ffffff">回滚指针</text><text x="160" y="140" text-anchor="middle" font-size="12" fill="#6b7280">两个隐藏列构成版本线索</text></svg>
- title: 修改成版本链
  desc: 更新把旧值推入 undo log，新值带着指针指向旧版本
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="40" width="90" height="34" fill="#86efac"/><text x="105" y="62" text-anchor="middle" font-size="12" fill="#166534">新版本 80</text><rect x="60" y="110" width="90" height="34" fill="#fde68a"/><text x="105" y="132" text-anchor="middle" font-size="12">旧版本 100</text><line x1="105" y1="76" x2="105" y2="106" stroke="#374151" stroke-width="2"/><polygon points="99,104 105,116 111,104" fill="#374151"/><text x="220" y="100" text-anchor="middle" font-size="12" fill="#6b7280">undo log 保存旧值</text></svg>
- title: 读拿快照
  desc: 事务的一致性读基于 ReadView 记录当时活跃事务集合
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="110" height="50" fill="#86efac"/><text x="95" y="78" text-anchor="middle" font-size="12" fill="#166534">读事务</text><text x="95" y="96" text-anchor="middle" font-size="12">持有 ReadView</text><rect x="180" y="55" width="110" height="50" fill="#93c5fd"/><text x="235" y="78" text-anchor="middle" font-size="12" fill="#ffffff">ReadView</text><text x="235" y="96" text-anchor="middle" font-size="12" fill="#ffffff">活跃事务清单</text></svg>
- title: 沿链回溯
  desc: 当前版本不可见就顺回滚指针找旧版本，直到可见为止
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="100" y="35" width="120" height="30" fill="#fca5a5"/><text x="160" y="55" text-anchor="middle" font-size="12" fill="#b91c1c">新版本 80（不可见）</text><rect x="100" y="115" width="120" height="30" fill="#86efac"/><text x="160" y="135" text-anchor="middle" font-size="12" fill="#166534">旧版本 100（命中）</text><line x1="160" y1="67" x2="160" y2="111" stroke="#f59e0b" stroke-width="3"/><polygon points="154,109 160,121 166,109" fill="#f59e0b"/><text x="160" y="168" text-anchor="middle" font-size="12" fill="#6b7280">读到的永远是某个历史版本</text></svg>
- title: 旧版回收
  desc: 不再被任何活跃事务需要的旧版本由后台 purge 线程清理
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="45" width="120" height="30" fill="#86efac"/><text x="120" y="65" text-anchor="middle" font-size="12" fill="#166534">仍在用的版本</text><rect x="60" y="105" width="120" height="30" fill="#e5e7eb"/><text x="120" y="125" text-anchor="middle" font-size="12">过期旧版本</text><line x1="185" y1="120" x2="240" y2="120" stroke="#9ca3af" stroke-width="2" stroke-dasharray="5,4"/><text x="262" y="125" text-anchor="middle" font-size="12" fill="#9ca3af">purge</text></svg>
```

## 正文讲解

上一节留下一个悬念：InnoDB 默认的可重复读级别下，并发事务读同一行互不影响，难道不靠加锁吗？大部分读操作确实不锁——靠的是 MVCC（Multi-Version Concurrency Control，多版本并发控制）。

核心思路是"改而不毁"。以 MySQL/InnoDB 为例，每行数据都带两个隐藏列：最后修改它的事务 id，以及一个回滚指针。每次更新并不覆盖旧值，而是把旧值存进 undo log，新值通过回滚指针与旧值连成一条**版本链**。事务执行普通查询（一致性读）时先拿到一个 ReadView——记录"我启动时哪些事务还在活跃"的名单，然后从最新版本开始沿链回溯，按名单判断每个版本"我该不该看见"，第一个可见的版本就是答案。于是读不需要等写释放锁，写也不阻塞读，大家各看各的版本。

这套机制有两个工程上值得记住的推论：其一，可重复读与读已提交的差异，只是 ReadView 的生成时机不同（事务首次读时生成一次 versus 每次查询都生成）；其二，版本链要靠 undo log 支撑，长事务会让旧版本长期无法回收，undo 膨胀、查询变慢，**线上一定要警惕长事务**。旧版本何时删除由后台 purge 线程决定，当没有任何活跃事务再需要它时才真正清理。

```quiz
- type: single
  question: 以 MySQL/InnoDB 为例，事务执行普通 SELECT 时发现自己的 ReadView 判定最新版本不可见，接下来会怎么做？
  options:
    - 沿回滚指针到 undo log 中逐个检查旧版本，直到找到可见版本
    - 阻塞等待最新版本的事务提交后再读
    - 自动把隔离级别降低为读未提交
    - 返回空结果表示该行不存在
  answer: 0
  explain: |-
    选项 A 正确：版本链从新到旧排列，ReadView 判定当前版本不可见就顺回滚指针回溯，第一个通过可见性判断的版本即为读到的数据，全程无锁。
    选项 B 错误：MVCC 的意义正是读不等待、不加锁；阻塞等待是当前读加锁场景的行为，不是普通一致性读。
    选项 C 错误：隔离级别由事务显式设定，数据库不会为单条查询自动降级。
    选项 D 错误：除非该行从未存在或已被删除且对所有版本都不可见，否则沿链总能找到可见版本，不会因此返回空。
- type: scenario
  scenario: |-
    商品表某行价格为 100，InnoDB 隔离级别为可重复读。
    事务 T1 开启并第一次执行 SELECT，读到价格 100，同时生成 ReadView；
    随后事务 T2 把价格更新为 80 并提交；
    T1 再次执行同样的 SELECT。
  question: T1 第二次 SELECT 读到的价格是多少？读取过程是否需要对这行加锁？
  options:
    - 读到 100，一致性读沿版本链取旧版本，全程不加锁
    - 读到 80，因为 T2 已经提交，提交后的数据必须可见
    - 读到 100，且必须等 T2 提交后才能返回
    - 读到 80，并且要对该行加共享锁防止再次修改
  answer: 0
  explain: |-
    选项 A 正确：可重复读级别下 ReadView 在事务第一次一致性读时生成且全程复用，T2 的修改对 T1 不可见，读请求沿版本链在 undo log 中取到 100 的旧版本，整个过程不加任何锁。
    选项 B 错误："已提交即可见"是读已提交级别的规则；可重复读以 ReadView 为准，后提交的事务不改变本事务的可见范围。
    选项 C 错误：T1 读的是自己快照中的旧版本，与 T2 是否提交无关，不存在等待。
    选项 D 错误：一致性读无锁；只有 SELECT 加 FOR UPDATE 等当前读语法才会加锁。
- type: code
  question: 模拟 MVCC 可见性判断：版本按从新到旧排列，每个版本是对象（含 value、begin、end 三个字段，begin 为写入它的事务 id，end 为覆盖它的事务 id，null 表示尚未被覆盖）。可见规则是 begin 小于等于 snapshotId 且（end 为 null 或 end 大于 snapshotId）。实现 readVisible，返回第一个可见版本的 value；没有可见版本返回 null。
  entry: readVisible
  starter: |-
    function readVisible(versions, snapshotId) {
      // versions 从新到旧排列，如
      // [{"value": 20, "begin": 3, "end": null}, {"value": 10, "begin": 1, "end": 3}]
      // snapshotId 是读事务的快照 id
      // 返回第一个满足可见规则的版本的 value，找不到返回 null
    }
  tests:
    - input: [[{"value": 20, "begin": 3, "end": null}, {"value": 10, "begin": 1, "end": 3}], 2]
      expect: 10
      name: 新版本尚未开始，回溯读到旧版本
    - input: [[{"value": 20, "begin": 3, "end": null}, {"value": 10, "begin": 1, "end": 3}], 5]
      expect: 20
      name: 快照在新事务之后，直接读最新版本
    - input: [[{"value": 20, "begin": 3, "end": null}, {"value": 10, "begin": 1, "end": 3}], 0]
      expect: null
      name: 快照早于所有事务，无可见版本
    - input: [[{"value": 7, "begin": 2, "end": 9}], 8]
      expect: 7
      name: 已被更大事务覆盖但快照在覆盖之前，仍可见
  solution: |-
    function readVisible(versions, snapshotId) {
      for (var i = 0; i < versions.length; i++) {
        var v = versions[i];
        var notYetOverwritten = v.end === null || v.end > snapshotId;
        if (v.begin <= snapshotId && notYetOverwritten) {
          return v.value;
        }
      }
      return null;
    }
  hint: 从数组头部（最新）向后遍历，同时满足开始不晚于快照、覆盖晚于快照两个条件即返回
```
