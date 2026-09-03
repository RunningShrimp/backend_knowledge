---
id: db-column
title: 列式存储与 OLAP
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 按列存储让分析查询只读需要的列，压缩率也更高
prerequisites: [db-rdbms]
links:
  - id: db-nosql
    reason: 宽列存储是 NoSQL 家族的重要分支
  - id: db-btree-lsm
    reason: 存储格式决定读写特性，两者是同一问题的不同答案
interview:
  q: 列式存储为什么适合 OLAP？行式存储为什么适合 OLTP？
  points: 分析查询常只聚合少数列，列存只扫所需列且同列类型一致压缩率高；OLTP 高频按行取整行并增删改，行存一次读出整行、原地更新更划算
sources:
  - name: 阿里云 PolarDB 数据库内核月报
    url: http://mysql.taobao.org/monthly/
  - name: 小林coding：图解MySQL
    url: https://www.xiaolincoding.com/mysql/
---

## 生活类比

**行存像每个学生一张的成绩条，列存像按科目誊写的分科名册**。全班的成绩条订成一摞，要打印某个学生的完整成绩单，抽一张就齐了；但老师想算全班的数学平均分，就得把几百张成绩条挨张翻看，只为读出其中一个小小的数字。

类比成立的地方：把数学成绩单独抄在一张名册上后，算平均分只需要看这一页，其他科目的数据完全不碰——这正是列存（Columnar Storage）对分析查询的加速原理。

类比失效的地方：要还原某个学生的完整成绩，列存反而要跑四个科目页面把数据拼起来；数据库的增删改还要求"改一行不能拖累所有列文件"，所以列存并不适合高频的单行修改。

## 动画分镜

动画先演示行存数据库执行"算平均分"时的窘态：每一行整块被读入内存，绝大多数字节被丢弃，仅取一个小数字；随后镜头切换，同一张表被竖向切成四条彩色列带，查询只拖出蓝色那条进行聚合；最后展示压缩画面——相同类型的数值挨个排列，重复模式被折叠成很短的编码。

```steps
- title: 行存的读法
  desc: 整行连续存放，按行取全字段最高效，适合点查与交易
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="260" height="28" fill="#fde68a"/><text x="160" y="69" text-anchor="middle" font-size="12">一行，姓名 年龄 城市 订单额</text><rect x="30" y="90" width="260" height="28" fill="#fde68a"/><text x="160" y="109" text-anchor="middle" font-size="12">一行，姓名 年龄 城市 订单额</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">取整行只需读一处</text></svg>
- title: 分析的痛点
  desc: 报表只用 3 列却要把 50 列全部读进内存再丢弃
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="200" height="60" fill="#fca5a5"/><text x="130" y="82" text-anchor="middle" font-size="12" fill="#b91c1c">50 列全部读入</text><text x="130" y="102" text-anchor="middle" font-size="12" fill="#b91c1c">只用到 3 列</text><line x1="235" y1="85" x2="262" y2="85" stroke="#f59e0b" stroke-width="3"/><polygon points="262,79 274,85 262,91" fill="#f59e0b"/><rect x="278" y="60" width="30" height="50" fill="#86efac"/><text x="293" y="90" text-anchor="middle" font-size="12" fill="#166534">3 列</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">绝大多数 IO 被浪费</text></svg>
- title: 按列切开
  desc: 每列单独成段连续存储，列与列之间互不依赖
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="55" height="110" fill="#fde68a"/><rect x="95" y="40" width="55" height="110" fill="#93c5fd"/><rect x="160" y="40" width="55" height="110" fill="#86efac"/><rect x="225" y="40" width="55" height="110" fill="#fca5a5"/><text x="57" y="100" text-anchor="middle" font-size="12">姓名列</text><text x="122" y="100" text-anchor="middle" font-size="12">年龄列</text><text x="187" y="100" text-anchor="middle" font-size="12">城市列</text><text x="252" y="100" text-anchor="middle" font-size="12">金额列</text></svg>
- title: 只扫目标列
  desc: 聚合只读参与计算的那几列，扫描量骤降几个数量级
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="55" height="110" fill="#e5e7eb"/><rect x="95" y="40" width="55" height="110" fill="#86efac"/><rect x="160" y="40" width="55" height="110" fill="#e5e7eb"/><rect x="225" y="40" width="55" height="110" fill="#e5e7eb"/><text x="122" y="100" text-anchor="middle" font-size="12" fill="#166534">仅读此列</text><text x="160" y="170" text-anchor="middle" font-size="12" fill="#6b7280">灰色列完全不产生 IO</text></svg>
- title: 同列压缩好
  desc: 一列类型一致、重复度高，排序编码后压缩比极高
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="100" height="70" fill="#93c5fd"/><text x="90" y="85" text-anchor="middle" font-size="12" fill="#ffffff">城市列原值</text><text x="90" y="105" text-anchor="middle" font-size="12" fill="#ffffff">大量重复</text><line x1="150" y1="90" x2="185" y2="90" stroke="#f59e0b" stroke-width="3"/><polygon points="185,84 197,90 185,96" fill="#f59e0b"/><rect x="205" y="65" width="80" height="50" fill="#86efac"/><text x="245" y="95" text-anchor="middle" font-size="12" fill="#166534">极小体积</text></svg>
- title: 走向 OLAP
  desc: 列存成为分析型数据库与数仓的主流格式，如 ClickHouse
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="55" fill="#fde68a"/><text x="90" y="85" text-anchor="middle" font-size="12">OLTP 行存</text><text x="90" y="103" text-anchor="middle" font-size="12">交易高频改行</text><rect x="180" y="60" width="100" height="55" fill="#86efac"/><text x="230" y="85" text-anchor="middle" font-size="12" fill="#166534">OLAP 列存</text><text x="230" y="103" text-anchor="middle" font-size="12" fill="#166534">报表批量聚合</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">两种格式服务两种负载</text></svg>
```

## 正文讲解

运营提了个需求：统计过去一年所有订单里，每个城市的成交总额。表有一百列、十亿行，但这条 SQL 只用到两列。如果数据库按行存储（Row-oriented），磁盘上每一行都是"姓名+年龄+城市+金额+……"连在一起的一整块，读两列就得把一百列全部读进内存再扔掉九十八列——98% 的 IO 纯属浪费。这就是行存数据库跑不动大报表的根本原因。

列式存储（Columnar Storage）把方向转了九十度：每一列单独连续存放。上面的查询只需要读"城市"和"金额"两个列文件，扫描量直接降一两个数量级。更妙的是同一列里数据类型完全一致、取值高度重复（比如"城市"列大量重复的"杭州"），配合排序和编码，压缩比能到 10 倍以上——磁盘体积小了，IO 反而更少。ClickHouse、Doris、Parquet 文件格式都是这一思路的产物，它们服务的负载统称 OLAP（Online Analytical Processing，联机分析处理），与之相对的交易型负载叫 OLTP（Online Transaction Processing）。

代价同样明确：取"某一行"要跨多个列文件拼接，单行点查和增删改都变慢。所以工程上的分工是，**交易库用行存保证高频小事务，分析库用列存承接报表与统计，两者之间靠数据同步衔接**，而不是让一个数据库硬扛两种负载。

```quiz
- type: single
  question: 列式存储执行"统计某列平均值"这类查询时，相比行式存储最大的优势是什么？
  options:
    - 只需读取参与计算的那几列，其余列完全不产生 IO
    - 可以省去维护任何索引的开销
    - 单行数据的增删改比行存更快
    - 能够自动把分析结果写入缓存永久保存
  answer: 0
  explain: |-
    选项 A 正确：列存把每列单独存放，聚合查询按需扫描对应列文件，未涉及的列零 IO，这是分析场景数量级提速的根源。
    选项 B 错误：列存同样有索引与元数据（如稀疏索引、分区裁剪），只是形态不同，并不存在零索引。
    选项 C 错误：恰好相反，取整行要跨多个列文件拼接，单行点查与增删改是列存的短板。
    选项 D 错误：数据库不会把结果"永久缓存"，缓存策略与存储格式无关。
- type: scenario
  scenario: |-
    一张十亿行的用户行为表：风控系统要求按用户 id 毫秒级查回某个用户最近的一条记录；数据团队每天要按城市、渠道做几十个维度的全量聚合报表；两者共用同一个库导致互相拖慢。
  question: 更合理的架构是哪一项？
  options:
    - 交易查询留在行存 OLTP 库，全量报表迁到列存 OLAP 库，两库之间同步数据
    - 全部搬到列存库，因为列存压缩后体积更小
    - 全部留在行存库，给常用维度加索引即可解决
    - 报表继续用行存库，只是把表再复制一份增加副本
  answer: 0
  explain: |-
    选项 A 正确：毫秒级单行点查是行存 OLTP 的主场，全量多维聚合是列存 OLAP 的主场，HTAP 式的两库分工加数据同步是业界标准做法（如同步到 ClickHouse、Doris 或 Parquet 数仓）。
    选项 B 错误：列存取整行要拼多个列文件，毫秒级点查反而会退化，风控查询无法达标。
    选项 C 错误：加索引能加速点查，但改变不了"读两列必须读整行"的物理格局，十亿行全量聚合仍会拖垮交易库。
    选项 D 错误：副本只是复制品，存储格式不变，聚合 IO 问题原样复制了一份，还增加同步成本。
- type: code
  question: 对比行存与列存的扫描字节量：widths 是各列每行的字节宽度数组，needCols 是查询实际需要的列下标数组，rows 是扫描行数。实现 columnVsRow，返回对象：col 为列存需要读的字节数（只累加需要的列），row 为行存需要读的字节数（每行必须读全部列）。
  entry: columnVsRow
  starter: |-
    function columnVsRow(widths, needCols, rows) {
      // widths 如 [8, 4, 100, 50]，needCols 如 [1]，rows 如 1000
      // 列存字节 = 所需列宽度之和 乘 行数
      // 行存字节 = 全部列宽度之和 乘 行数
      // 返回 {"col": 列存字节, "row": 行存字节}
    }
  tests:
    - input: [[8, 4, 100, 50], [1], 1000]
      expect: {"col": 4000, "row": 162000}
      name: 只取一列时列存字节量骤降
    - input: [[10, 10], [0, 1], 5]
      expect: {"col": 100, "row": 100}
      name: 需要全部列时两者相等
    - input: [[8], [0], 0]
      expect: {"col": 0, "row": 0}
      name: 零行则字节量为 0
  solution: |-
    function columnVsRow(widths, needCols, rows) {
      var needBytes = 0;
      for (var i = 0; i < needCols.length; i++) {
        needBytes = needBytes + widths[needCols[i]];
      }
      var allBytes = 0;
      for (var j = 0; j < widths.length; j++) {
        allBytes = allBytes + widths[j];
      }
      return {"col": needBytes * rows, "row": allBytes * rows};
    }
  hint: 列存的每行只读所需列的宽度之和，行存的每行必须读全部列宽，最后统一乘上行数
```
