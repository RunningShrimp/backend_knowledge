---
id: db-sql-opt
title: 执行计划与慢查询优化
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 看懂执行计划，才知道 SQL 慢在哪、索引为何没生效
prerequisites: [db-index]
links:
  - id: db-index
    reason: 执行计划的核心内容就是评估索引的使用
  - id: db-locks
    reason: 慢 SQL 会长时间持锁，把单点问题放大成全局故障
interview:
  q: 线上一条 SQL 突然变慢，你怎么排查？
  points: 先用 EXPLAIN 看访问类型与扫描行数；确认索引是否失效（对列用函数、隐式类型转换、违背最左前缀）；对比扫描行数与返回行数的比例；再考虑改写 SQL、建覆盖索引或补统计信息，最后回归验证
sources:
  - name: 美团技术团队：MySQL索引原理及慢查询优化
    url: https://tech.meituan.com/2014/06/30/mysql-index.html
  - name: 美团技术团队：数据库全量SQL分析与审计系统性能优化之旅
    url: https://tech.meituan.com/2022/06/09/the-route-of-database-get-audit-sql-optimize.html
  - name: pdai.tech：美团基于代价的慢查询优化建议
    url: https://pdai.tech/md/db/sql-mysql/sql-mysql-sql-costmodel-mt.html
  - name: JavaGuide：MySQL常见面试题总结
    url: https://javaguide.cn/database/mysql/mysql-questions-01.html
---

## 生活类比

**执行计划就像导航软件给出的路线**。你输入目的地（SQL），导航先根据路况数据（统计信息）规划一条路线（执行计划），然后照着开。堵车数据过期了，导航可能让你绕进一条正在施工的路——统计信息不准时，优化器同样会选错索引。

类比成立的地方：出发前能"预览路线"，多数问题在规划阶段就能看出来；换一条路线（加索引、改写 SQL）后也要重新规划验证。

类比失效的地方：导航会实时重算路线，而**一条 SQL 的执行计划在开始执行时就基本定死**，跑一半发现不对也不会中途换方案；数据库也不会自动学习你的偏好，需要人工干预优化。

## 动画分镜

动画以一条 8 秒的慢 SQL 为主角：第一步监控告警红色脉冲；第二步打开 EXPLAIN 面板，逐行点亮 type、rows 两列；第三步红色标记 ALL 与百万行扫描；第四步演示在 WHERE 列上套函数导致索引"熄火"的小动画；第五步去掉函数加对索引，执行计划变成绿色 ref，扫描行数骤减，耗时条从 8 秒缩到 20 毫秒。

```steps
- title: 慢查询告警
  desc: 监控发现一条 SQL 执行时间超过阈值，先拿到慢日志
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="55" width="160" height="50" rx="4" fill="#fca5a5"/><text x="160" y="78" text-anchor="middle" font-size="13" fill="#b91c1c">慢查询告警</text><text x="160" y="96" text-anchor="middle" font-size="12" fill="#b91c1c">耗时 8 秒</text><text x="160" y="145" text-anchor="middle" font-size="12" fill="#6b7280">第一步是复现并拿到 SQL 文本</text></svg>
- title: 看执行计划
  desc: 在语句前加 EXPLAIN，数据库给出预计的执行方案
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="270" height="30" fill="#fde68a"/><text x="160" y="60" text-anchor="middle" font-size="12">EXPLAIN SELECT ……</text><rect x="25" y="85" width="85" height="26" fill="#93c5fd"/><text x="67" y="103" text-anchor="middle" font-size="12" fill="#ffffff">type 访问类型</text><rect x="120" y="85" width="80" height="26" fill="#93c5fd"/><text x="160" y="103" text-anchor="middle" font-size="12" fill="#ffffff">key 用了哪个索引</text><rect x="210" y="85" width="85" height="26" fill="#93c5fd"/><text x="252" y="103" text-anchor="middle" font-size="12" fill="#ffffff">rows 预估行数</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">计划是优化器基于统计信息算的</text></svg>
- title: 发现全表扫
  desc: type 为 ALL 表示逐行全表扫描，rows 高得离谱即元凶
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="120" height="30" fill="#fca5a5"/><text x="90" y="75" text-anchor="middle" font-size="13" fill="#b91c1c">type 为 ALL</text><rect x="170" y="55" width="120" height="30" fill="#fca5a5"/><text x="230" y="75" text-anchor="middle" font-size="13" fill="#b91c1c">rows 约 800 万</text><text x="160" y="130" text-anchor="middle" font-size="12" fill="#b91c1c">明明有索引列却没走索引</text></svg>
- title: 排查索引失效
  desc: 对列套函数、隐式类型转换、违背最左前缀都会让索引失灵
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="150" height="30" fill="#fca5a5"/><text x="105" y="70" text-anchor="middle" font-size="12" fill="#b91c1c">WHERE DATE(创建时间) 熄火</text><rect x="30" y="95" width="150" height="30" fill="#fca5a5"/><text x="105" y="115" text-anchor="middle" font-size="12" fill="#b91c1c">字符串列传了数字 熄火</text><rect x="200" y="60" width="100" height="60" fill="#e5e7eb"/><text x="250" y="95" text-anchor="middle" font-size="12">索引树无法使用</text></svg>
- title: 优化并验证
  desc: 改写 SQL 或补建覆盖索引，再跑 EXPLAIN 对比扫描行数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="120" height="30" fill="#fca5a5"/><text x="90" y="75" text-anchor="middle" font-size="12" fill="#b91c1c">优化前 800 万行</text><rect x="170" y="55" width="120" height="30" fill="#86efac"/><text x="230" y="75" text-anchor="middle" font-size="12" fill="#166534">优化后 3 行</text><line x1="155" y1="70" x2="166" y2="70" stroke="#f59e0b" stroke-width="3"/><polygon points="166,64 178,70 166,76" fill="#f59e0b"/><text x="160" y="130" text-anchor="middle" font-size="12" fill="#166534">耗时 8 秒缩短到 20 毫秒</text></svg>
```

## 正文讲解

后端工程师迟早会遇到这一幕：压测时一切正常，上线三个月后某条查询突然飙到 8 秒，数据库 CPU 被打满。数据量涨了十倍，但真正的问题往往是——**优化器选了一条糟糕的路线，而你从没看过它的路线图**。

看路线图的工具是 EXPLAIN。在 SQL 前加上这两个字母，数据库不执行语句，而是输出它打算怎么执行：type 列告诉你访问方式，从按主键或索引的定点查找（const、ref）到全表扫描（ALL）有清晰的优劣阶梯；key 列显示实际选用的索引；rows 列是预估扫描行数。**优化 slow SQL 的第一性原理就一句话：让扫描行数尽量接近返回行数**——扫了八百万行只返回三条，无论怎么调参数都救不回来。

实践中索引失效是重灾区，常见坑有三个：对索引列套函数或运算（如对日期列用函数后再比较），索引存的是原始值，算完就无法在树上定位；隐式类型转换（字符串列传了数字），同理无法匹配；联合索引违背最左前缀，查询条件跳过了第一列。此外统计信息过期也会让优化器误判。修复路径依次是改写 SQL 绕开陷阱、补建覆盖索引（把 SELECT 的列都放进索引免去回表）、必要时更新统计信息——每一步都要重新 EXPLAIN 验证，用数据说话。

```quiz
- type: single
  question: 用 EXPLAIN 分析一条慢 SQL，发现 type 为 ALL，这代表什么？
  options:
    - 优化器选择全表扫描，将逐行读取整张表
    - 该 SQL 存在语法错误，无法执行
    - 查询结果为空，数据库提前返回
    - 表上不存在任何主键，必须先建主键
  answer: 0
  explain: |-
    选项 A 正确：ALL 是最差的访问类型，表示不做任何索引定位、逐行扫描整表，通常意味着索引缺失或失效。
    选项 B 错误：语法错误的 SQL 不会产出执行计划，EXPLAIN 会直接报错而不是给出 type 值。
    选项 C 错误：结果为空与访问类型无关，空结果也可能走索引定位，type 描述的是取数方式。
    选项 D 错误：表可以没有主键（以 InnoDB 为例会生成隐藏行 id），type 为 ALL 与主键存在与否没有必然关系。
- type: scenario
  scenario: |-
    订单表 orders 有 800 万行，字段 created_at 是 datetime 类型并有索引。
    这条查询很慢：SELECT * FROM orders WHERE DATE(created_at) = '2026-08-01'。
    改写为 SELECT * FROM orders WHERE created_at 大于等于 '2026-08-01 00:00:00' AND created_at 小于 '2026-08-02 00:00:00' 后，
    EXPLAIN 显示 type 从 ALL 变为 range，扫描行数从 800 万降到 2 万。
  question: 改写为什么能让索引重新生效？
  options:
    - 原写法对列套了函数，索引树里存的是原始值无法定位；改写后条件直接与列的原值做范围比较，可以使用索引
    - 原写法返回的列太多，改写后减少返回列从而使索引生效
    - 原写法的数据类型不匹配，改写后 created_at 从 datetime 变成了 int
    - 改写让优化器更新了统计信息，全表扫描因此变快
  answer: 0
  explain: |-
    选项 A 正确：对索引列使用函数后，优化器无法拿"函数结果"在有序的索引树上做查找，只能全表扫描逐行计算；改写成对原始列的区间比较后，B+ 树可以直接按范围定位（type 为 range），扫描行数随之骤降。
    选项 B 错误：SELECT 的列多少影响是否覆盖索引与回表，但本例索引失效的根因是列上的函数，与返回列无关。
    选项 C 错误：created_at 的类型不会因写法改变，此处也不存在隐式转换问题。
    选项 D 错误：改写语句不会触发统计信息更新；全表扫描变快也不是目标，实际是换成了索引范围扫描。
- type: code
  question: 实现覆盖索引判断器：indexCols 是某索引包含的列名数组，selectCols 是查询需要读取的列名数组。若查询所需列全部包含在该索引中，则无需回表，返回 true；只要有任何一列缺失，返回 false。
  entry: isCovering
  starter: |-
    function isCovering(indexCols, selectCols) {
      // indexCols 如 ["id", "name"]，selectCols 如 ["id"]
      // 查询所需列都在索引里则返回 true，否则 false
    }
  tests:
    - input: [["id", "name"], ["id"]]
      expect: true
      name: 所需列是索引子集，覆盖成立
    - input: [["id"], ["id", "age"]]
      expect: false
      name: 缺少 age 列，需要回表
    - input: [["a", "b"], []]
      expect: true
      name: 不需要任何业务列，视为覆盖
    - input: [[], ["a"]]
      expect: false
      name: 空索引无法覆盖任何列
  solution: |-
    function isCovering(indexCols, selectCols) {
      for (var i = 0; i < selectCols.length; i++) {
        if (indexCols.indexOf(selectCols[i]) === -1) {
          return false;
        }
      }
      return true;
    }
  hint: 遍历查询需要的每一列，只要有一列不在索引列数组里就立即返回 false
```
