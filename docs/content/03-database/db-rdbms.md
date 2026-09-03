---
id: db-rdbms
title: 关系模型与 SQL 入门
module: 03-数据库与存储
level: L1
hot2026: false
oneLiner: 数据组织成行列分明的表，用 SQL 声明你要什么而不是怎么取
prerequisites: []
links:
  - id: db-txn
    reason: 多条 SQL 需要打包成败都时就引出了事务
  - id: db-nosql
    reason: 先懂关系模型才能理解 NoSQL 放弃了什么
interview:
  q: 主键和唯一索引有什么区别？外键为什么在生产中常被禁用？
  points: 主键唯一且非空，一张表只能有一个；唯一索引允许 NULL 且可建多个；外键带来锁开销与级联风险，互联网公司多在应用层保证引用关系
sources:
  - name: 小林coding：图解MySQL
    url: https://www.xiaolincoding.com/mysql/
  - name: JavaGuide：MySQL常见面试题总结
    url: https://javaguide.cn/database/mysql/mysql-questions-01.html
  - name: MySQL 8.4 Reference Manual（官方）
    url: https://dev.mysql.com/doc/refman/8.4/en/
  - name: PostgreSQL 18 官方新闻稿（中文）
    url: https://www.postgresql.org/about/press/presskit18/zh/
---

## 生活类比

**关系数据库就像一张管理得极其严格的 Excel 表格**。表（Table）是工作表，行（Row）是一条完整记录，列（Column）是字段，主键（Primary Key）就是每行贴的唯一编号。

类比成立的地方：行列结构、按编号定位某条记录、按条件筛选一批行，这些直觉完全通用。

类比失效的地方：Excel 不限制某列必须是什么类型，同一个"年龄"列里可以既有数字又有文字，数据库则会直接拒绝；Excel 也没有主键约束和并发控制，两个人同时改同一格会互相覆盖，而数据库能保证多人同时读写不出乱子。**记住这一点：关系数据库的全部能力，本质上都来自"严格"二字。**

## 动画分镜

动画以"给班级建一个学生花名册"为线索：先设计表头，再逐行录入，然后按条件查询、修改，最后演示两张表如何通过学号连接起来。每一步都用高亮色标出当前正在操作的行与列，让观众看清 SQL 语句和数据变化之间的对应关系。

```steps
- title: 建表定结构
  desc: 先定义列名与类型，好比设计花名册的表头，类型不对的数据会被拒绝
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="160" y="24" text-anchor="middle" font-size="14" fill="#374151">CREATE TABLE 学生表</text><rect x="40" y="46" width="240" height="30" fill="#f59e0b"/><rect x="40" y="76" width="240" height="26" fill="#fde68a"/><text x="95" y="66" text-anchor="middle" font-size="12" fill="#ffffff">学号（主键）</text><text x="185" y="66" text-anchor="middle" font-size="12" fill="#ffffff">姓名</text><text x="255" y="66" text-anchor="middle" font-size="12" fill="#ffffff">年龄 int</text><text x="95" y="94" text-anchor="middle" font-size="12">1</text><text x="185" y="94" text-anchor="middle" font-size="12">小明</text><text x="255" y="94" text-anchor="middle" font-size="12">17</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">列有名字、有类型，结构先行</text></svg>
- title: 插入数据行
  desc: INSERT 一行就是一条完整记录，主键不允许重复插入
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="160" y="24" text-anchor="middle" font-size="14" fill="#374151">INSERT 一行</text><rect x="50" y="50" width="220" height="26" fill="#fde68a"/><rect x="50" y="84" width="220" height="26" fill="#fde68a"/><rect x="50" y="118" width="220" height="26" fill="#86efac"/><text x="160" y="68" text-anchor="middle" font-size="12">学号 1 小明</text><text x="160" y="102" text-anchor="middle" font-size="12">学号 2 小红</text><text x="160" y="136" text-anchor="middle" font-size="12" fill="#166534">新行插入成功</text><text x="160" y="168" text-anchor="middle" font-size="12" fill="#6b7280">学号 2 再插一次会被拒绝</text></svg>
- title: 条件查询
  desc: WHERE 负责筛行，SELECT 负责挑列，只取需要的数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="160" y="24" text-anchor="middle" font-size="14" fill="#374151">SELECT 姓名 WHERE 年龄 大于 18</text><rect x="40" y="50" width="110" height="24" fill="#fde68a"/><rect x="40" y="80" width="110" height="24" fill="#86efac"/><rect x="40" y="110" width="110" height="24" fill="#86efac"/><text x="95" y="66" text-anchor="middle" font-size="12">小明 17</text><text x="95" y="96" text-anchor="middle" font-size="12">小红 19</text><text x="95" y="126" text-anchor="middle" font-size="12">小刚 20</text><line x1="170" y1="95" x2="215" y2="95" stroke="#f59e0b" stroke-width="3"/><polygon points="215,89 227,95 215,101" fill="#f59e0b"/><rect x="232" y="72" width="70" height="46" fill="#86efac"/><text x="267" y="100" text-anchor="middle" font-size="12" fill="#166534">命中的行</text></svg>
- title: 更新与删除
  desc: UPDATE 和 DELETE 必须带 WHERE 定位，否则会波及整张表
- title: 表连接 JOIN
  desc: 通过学号等键把成绩表和学生表按行拼起来一起查
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="110" height="60" fill="#fde68a"/><rect x="190" y="60" width="110" height="60" fill="#93c5fd"/><text x="75" y="85" text-anchor="middle" font-size="12">学生表</text><text x="75" y="105" text-anchor="middle" font-size="12">学号 姓名</text><text x="245" y="85" text-anchor="middle" font-size="12">成绩表</text><text x="245" y="105" text-anchor="middle" font-size="12">学号 分数</text><line x1="130" y1="90" x2="186" y2="90" stroke="#f59e0b" stroke-width="3"/><polygon points="186,84 198,90 186,96" fill="#f59e0b"/><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">按相同的键（学号）连接两表</text></svg>
- title: 主键唯一
  desc: 主键标识唯一一行，是查找、去重与表间关联的基础
```

## 正文讲解

想象你用记事本记了三年的订单：想统计"上个月成交超过一万元的用户"，只能逐行翻找；两个人同时改这个文件，后保存的会把先保存的覆盖掉。**文本文件存数据的问题不是存不下，而是查不动、改不安全。** 关系数据库（Relational Database）正是为解决这两件事而生。

它把数据放进一张张二维表：列定义字段名和类型（比如金额必须是数字，填汉字直接报错），行是一条条记录，主键保证每行能被唯一标识、不会出现两条一模一样的记录。SQL（Structured Query Language，结构化查询语言）是操作这些表的标准语言，它最特别的地方在于**声明式**——你只说"我要什么"（给我年龄大于 18 的学生的姓名），而"怎么一步步取"由数据库的优化器决定。这与普通编程语言"一步一步教机器做"的思路完全不同，也是为什么后面要专门学执行计划：优化器偶尔会"想错"。

以 MySQL/InnoDB 为例，表数据本身就按主键组织成一棵 B+ 树，按主键查找天然高效——这正是下一节索引话题的入口。而当多条 SQL 需要"要么全成功、要么全失败"时，就轮到事务登场了。

截至 2026-09，版本选型本身成了面试的新问法：MySQL 已进入 8.4 LTS 时代（8.0 已于 2026-04 结束标准维护），PostgreSQL 18 也已发布，带来异步 I/O、UUIDv7 等新能力——回答"你们项目用什么版本、为什么"时，要能跟上这个节奏。

```quiz
- type: single
  question: 想查出 users 表中所有年龄大于 18 岁的用户的姓名，正确的 SQL 是哪一条？
  options:
    - SELECT name FROM users WHERE age > 18
    - UPDATE users SET name WHERE age > 18
    - INSERT INTO users (name) VALUES (age > 18)
    - DELETE FROM users WHERE age > 18
  answer: 0
  explain: |-
    选项 A 正确：SELECT 挑列（name），FROM 指定表，WHERE 筛选满足 age 大于 18 的行，正是"查询姓名"的语义。
    选项 B 错误：UPDATE 是修改数据的语句，执行后会把满足条件的行的 name 字段改写，不是查询。
    选项 C 错误：INSERT 用于插入新行，VALUES 后应接要插入的具体值，这里语法与语义都不成立。
    选项 D 错误：DELETE 会删除满足条件的整行，是破坏性操作，与"查询"背道而驰。
- type: multi
  question: 关于主键（Primary Key），下列说法正确的有哪些？
  options:
    - 主键列的值不能重复，也不能为 NULL
    - 一张表最多只能定义一个主键，但主键可以由多列共同组成
    - 定义了主键后，按主键查找通常会比按无索引的普通列查找快
    - 主键的值必须是连续递增的整数
  answer: [0, 1, 2]
  explain: |-
    选项 A 正确：主键约束要求唯一且非空，这是 SQL 的标准行为。
    选项 B 正确：一张表只能有一个主键约束，但可以是"联合主键"，即多列组合起来共同保证唯一。
    选项 C 正确：以 MySQL/InnoDB 为例，表数据按主键组织成 B+ 树（聚簇索引），按主键查找是树上的定点查找；按无索引的普通列则只能全表扫描。
    选项 D 错误：主键只要求唯一且非空，不要求连续或递增；自增（AUTO_INCREMENT）只是常见的生成策略，业务编号、UUID 等同样可以充当主键。
```
