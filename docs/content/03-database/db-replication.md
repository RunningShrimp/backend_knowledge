---
id: db-replication
title: 主从复制与读写分离
module: 03-数据库与存储
level: L1
hot2026: false
oneLiner: 主库写 binlog、从库重放，用读写分离分担读压力
prerequisites: [db-txn]
links:
  - id: db-txn
    reason: binlog 记录的是已提交事务，复制以事务为单位
  - id: db-cap
    reason: 主从延迟本质上是一致性与可用性的取舍
interview:
  q: 主从延迟是怎么产生的？怎么应对？
  points: 从库重放通常是单线程或受大事务拖慢，主库批量提交时从库追不上；应对有写后短时间读主、等待复制位点、半同步复制、监控 Seconds_Behind_Master；复制本身基于 binlog 异步传输
sources:
  - name: 小林coding：MySQL面试题
    url: https://www.xiaolincoding.com/interview/mysql.html
  - name: JavaGuide：MySQL常见面试题总结
    url: https://javaguide.cn/database/mysql/mysql-questions-01.html
---

## 生活类比

**主从复制像总店给分店抄配方**。总店是唯一能"研发新菜"的地方（主库写），每推出一道新菜就往配方本上记一笔（写 binlog），分店定时来抄录并照着做（拉取重放），客人日常买餐可以就近去分店（读走从库）。

类比成立的地方：分店永远比总店慢半拍——刚上架的新品，分店可能还没有，这就是主从延迟；配方本按时间顺序记录，分店抄到哪一本哪一页都有精确记录（复制位点）。

类比失效的地方：配方抄错或抄漏可以事后修正，数据库的复制重放错了却是真实的数据错误，所以日志格式与顺序都有严格保证；另外总店与分店是"一写多读"的从属关系，不是两个对等店铺。

## 动画分镜

动画主体是一根从左到右的时间带：主库一侧事务提交后蓝色方块（binlog 事件）被推上时间带，飞向从库；从库上方 IO 线程接住方块落进 relay log 托盘，下方 SQL 线程按顺序把方块重放成数据变化；读请求的绿色箭头分流向从库，写请求的红色箭头始终指向主库；最后画面上两库之间出现一段"延迟距离"，配文解释刚写完读不到的现象。

```steps
- title: 主库提交
  desc: 事务在主库提交，变更事件写入 binlog
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="110" height="60" fill="#86efac"/><text x="85" y="80" text-anchor="middle" font-size="13" fill="#166534">主库</text><text x="85" y="100" text-anchor="middle" font-size="12">事务提交</text><rect x="160" y="70" width="24" height="30" fill="#93c5fd"/><rect x="188" y="70" width="24" height="30" fill="#93c5fd"/><rect x="216" y="70" width="24" height="30" fill="#93c5fd"/><text x="200" y="130" text-anchor="middle" font-size="12" fill="#6b7280">binlog 追加记录</text></svg>
- title: 日志推送
  desc: 主库 dump 线程把 binlog 事件持续发给各从库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="90" height="55" fill="#86efac"/><text x="65" y="92" text-anchor="middle" font-size="12" fill="#166534">主库 dump</text><line x1="115" y1="87" x2="200" y2="87" stroke="#f59e0b" stroke-width="3"/><polygon points="200,81 212,87 200,93" fill="#f59e0b"/><rect x="215" y="60" width="90" height="55" fill="#fde68a"/><text x="260" y="92" text-anchor="middle" font-size="12">从库接收</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">异步推送，不阻塞主库</text></svg>
- title: 从库接收
  desc: 从库 IO 线程把收到的 binlog 写入本地 relay log
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="90" height="55" fill="#93c5fd"/><text x="75" y="92" text-anchor="middle" font-size="12" fill="#ffffff">IO 线程</text><line x1="125" y1="87" x2="160" y2="87" stroke="#f59e0b" stroke-width="3"/><polygon points="160,81 172,87 160,93" fill="#f59e0b"/><rect x="180" y="60" width="120" height="55" fill="#fde68a"/><text x="240" y="85" text-anchor="middle" font-size="12">relay log</text><text x="240" y="105" text-anchor="middle" font-size="12">本地中转日志</text></svg>
- title: 重放日志
  desc: SQL 线程按顺序重放 relay log，从库数据逐步追平
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="55" fill="#fde68a"/><text x="85" y="92" text-anchor="middle" font-size="12">relay log</text><line x1="145" y1="87" x2="180" y2="87" stroke="#16a34a" stroke-width="3"/><polygon points="180,81 192,87 180,93" fill="#16a34a"/><rect x="200" y="60" width="100" height="55" fill="#86efac"/><text x="250" y="85" text-anchor="middle" font-size="12" fill="#166534">SQL 线程重放</text><text x="250" y="105" text-anchor="middle" font-size="12" fill="#166534">数据更新</text></svg>
- title: 读写分离
  desc: 写请求只走主库，读请求分流到从库分担压力
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="70" width="70" height="40" fill="#93c5fd"/><text x="60" y="95" text-anchor="middle" font-size="12" fill="#ffffff">应用</text><rect x="150" y="30" width="90" height="36" fill="#86efac"/><text x="195" y="53" text-anchor="middle" font-size="12" fill="#166534">主库（写）</text><rect x="150" y="110" width="90" height="36" fill="#fde68a"/><text x="195" y="133" text-anchor="middle" font-size="12">从库（读）</text><line x1="97" y1="82" x2="146" y2="55" stroke="#16a34a" stroke-width="2"/><line x1="97" y1="98" x2="146" y2="122" stroke="#f59e0b" stroke-width="2"/><text x="280" y="95" text-anchor="middle" font-size="12" fill="#6b7280">一写多读</text></svg>
- title: 延迟存在
  desc: 异步复制下从库短暂落后，刚写完立刻读可能读不到
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="65" width="100" height="50" fill="#86efac"/><text x="80" y="95" text-anchor="middle" font-size="12" fill="#166534">主库 新数据</text><rect x="190" y="65" width="100" height="50" fill="#fde68a"/><text x="240" y="90" text-anchor="middle" font-size="12">从库 略旧</text><line x1="130" y1="90" x2="186" y2="90" stroke="#fca5a5" stroke-width="3" stroke-dasharray="6,4"/><text x="158" y="80" text-anchor="middle" font-size="12" fill="#b91c1c">延迟</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">写后立即读从库可能落空</text></svg>
```

## 正文讲解

一个网站从日活千到日活百万，最先倒下的往往不是写，而是读：商品详情、用户主页、列表页全是读请求，单库再强也扛不住。加从库（Slave）是最直接的扩读方案：主库（Master）负责所有写，从库通过**复制**保持数据一致，读流量分给一台或多台从库——这就是读写分离（Read-Write Splitting）。

复制的原理一句话就能说完：**主库把每个已提交事务记进 binlog，从库拿去重放一遍**。具体分工是三个线程：主库的 dump 线程负责推送 binlog；从库的 IO 线程接收后写入本地中转日志 relay log；从库的 SQL 线程再按顺序重放 relay log 改数据。因为传输与重放都是异步的，从库永远慢主库半拍——你刚下单成功，立刻刷新"我的订单"却查不到，数据还在路上，这就是主从延迟（Replication Lag），监控上常用 Seconds_Behind_Master 度量。

工程上有三条标准应对：**关键读走主库**（写后立即读的场景，比如支付结果页）；读从库前**等待复制位点追平**（半同步或 GTID 等待）；以及架构上接受"最终一致"并管理用户预期。主从复制还是高可用的基石——主库宕机时提升一台从库接替，这套机制背后的取舍会在 CAP 一节展开。理解了复制的异步本质，你就理解了分布式数据库一半的脾气。

```quiz
- type: single
  question: 用户修改头像成功后立刻刷新页面，偶尔看到的仍是旧头像。这个现象最可能的根本原因是什么？
  options:
    - 主从异步复制存在延迟，读请求分流到了尚未重放该变更的从库
    - 从库磁盘损坏导致数据丢失
    - 主库的事务一直没有提交成功
    - 用户的浏览器没有联网
  answer: 0
  explain: |-
    选项 A 正确：写发生在主库，读被分流到从库，而复制是异步的，SQL 线程还没重放到这条变更，于是读到旧值；"写后立即读"撞上复制窗口是读写分离最经典的问题。
    选项 B 错误：磁盘损坏是故障态，会导致报错或数据不一致的持续告警，不会表现为"偶尔看到旧数据"的规律现象。
    选项 C 错误：题目明确"修改头像成功"，意味着主库事务已提交并写入了 binlog。
    选项 D 错误：离线时页面根本无法发起请求返回新数据，与"时而新时而旧"的表现不符。
- type: sort
  question: 将 MySQL 主从复制中一条变更的传递步骤按先后顺序排列。
  options:
    - 从库 SQL 线程重放 relay log 中的变更
    - 主库提交事务并将变更写入 binlog
    - 从库数据更新完成，可对外提供该新数据
    - 从库 IO 线程拉取 binlog 写入本地 relay log
  answer: [1, 3, 0, 2]
  explain: |-
    正确顺序：主库提交事务并写 binlog（选项 1）是一切的起点；随后从库 IO 线程把 binlog 拉取或接收下来写入 relay log（选项 3）；再由 SQL 线程重放 relay log 应用变更（选项 0）；重放完成后从库数据对外可见（选项 2）。
    打乱后的原顺序 0、1、2、3 中：0 发生在第三步而非第一步；1 是第一步；2 是最后一步而非第三步；3 是第二步。
```
