---
id: db-txn
title: 事务与 ACID
module: 03-数据库与存储
level: L1
hot2026: false
oneLiner: 事务把多条 SQL 打包成要么全成、要么全不成的原子单元
prerequisites: [db-rdbms]
links:
  - id: db-isolation
    reason: 多个事务并发执行时互相干扰引出隔离级别
  - id: db-wal
    reason: 持久性与原子性在工程上靠先写日志来保证
interview:
  q: ACID 分别靠什么机制实现？
  points: 原子性靠 undo log 回滚未完成的修改；持久性靠 redo log 先写日志再刷数据页；隔离性靠锁与 MVCC；一致性是前三者共同达成的结果而非独立机制
sources:
  - name: JavaGuide 面试突击版：MySQL 面试题总结
    url: https://interview.javaguide.cn/database/mysql.html
  - name: 小林coding：图解MySQL
    url: https://www.xiaolincoding.com/mysql/
  - name: 牛客：MySQL高频面试题
    url: https://www.nowcoder.com/discuss/353159643520245760
---

## 生活类比

**事务就像网购的"下单"动作**：扣减库存、冻结余额、生成订单记录，三件事必须同时成功；任何一步失败，前面已做的都要原样撤销，否则你会遇到"钱扣了没订单"或"订单有了货却没扣"的荒唐局面。

类比成立的地方：一揽子操作要么全部生效、要么全部不生效，不存在中间状态——这正是原子性（Atomicity）。

类比失效的地方：网购页面有"支付中"的中间页，用户能看到过渡状态；而事务对外承诺的是提交前的世界完全没变、提交后的修改永久生效，中间态对外不可见（这由隔离性保证，是下一节的内容）。

## 动画分镜

动画跟着一笔转账走：从 BEGIN 开始，两个账户一减一加，最后 COMMIT，账本同时翻页生效；随后重播一遍，在"已扣款、未到账"的瞬间拔掉电源，重启后展示回滚——两个账户回到转账前。两个分支对照呈现，突出"没有中间状态"。

```steps
- title: 开始事务
  desc: BEGIN 划出一条边界，边界内的操作将被统一对待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="260" height="80" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><rect x="50" y="70" width="90" height="30" fill="#fde68a"/><rect x="180" y="70" width="90" height="30" fill="#fde68a"/><text x="95" y="90" text-anchor="middle" font-size="12">操作一</text><text x="225" y="90" text-anchor="middle" font-size="12">操作二</text><text x="160" y="35" text-anchor="middle" font-size="14" fill="#374151">BEGIN 开启事务边界</text></svg>
- title: 扣减转出账户
  desc: 第一条 UPDATE 把 A 的余额减去 100，此时尚未对外生效
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="50" fill="#fca5a5"/><text x="90" y="82" text-anchor="middle" font-size="12">账户 A</text><text x="90" y="100" text-anchor="middle" font-size="13">1000 减 100</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">只在事务内部可见</text></svg>
- title: 增加转入账户
  desc: 第二条 UPDATE 把 B 的余额加 100，两步打包在同一事务里
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="50" fill="#fde68a"/><text x="90" y="90" text-anchor="middle" font-size="12">A 已减 100</text><rect x="180" y="60" width="100" height="50" fill="#86efac"/><text x="230" y="82" text-anchor="middle" font-size="12">账户 B</text><text x="230" y="100" text-anchor="middle" font-size="13">500 加 100</text><line x1="145" y1="85" x2="176" y2="85" stroke="#f59e0b" stroke-width="3"/><polygon points="176,79 188,85 176,91" fill="#f59e0b"/></svg>
- title: 提交生效
  desc: COMMIT 之后修改永久落盘，其他事务才能看到新余额
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="55" width="100" height="36" rx="4" fill="#16a34a"/><text x="160" y="78" text-anchor="middle" font-size="14" fill="#ffffff">COMMIT</text><text x="160" y="130" text-anchor="middle" font-size="12" fill="#166534">修改永久生效，不再撤销</text></svg>
- title: 中途断电
  desc: 已扣款、未到账的瞬间宕机，账面处于被禁止的中间态
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="50" fill="#fca5a5"/><text x="90" y="90" text-anchor="middle" font-size="12">A 已减 100</text><rect x="180" y="60" width="100" height="50" fill="#e5e7eb"/><text x="230" y="90" text-anchor="middle" font-size="12">B 未加</text><text x="160" y="35" text-anchor="middle" font-size="14" fill="#b91c1c">此刻断电！</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#6b7280">数据库重启后必须修复这里</text></svg>
- title: 回滚恢复
  desc: 重启后依据日志撤销未提交的修改，两账户回到转账前
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="50" fill="#86efac"/><text x="90" y="82" text-anchor="middle" font-size="12">A 恢复 1000</text><rect x="180" y="60" width="100" height="50" fill="#86efac"/><text x="230" y="82" text-anchor="middle" font-size="12">B 保持 500</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#166534">回滚（Rollback）完成，仿佛没发生过</text></svg>
```

## 正文讲解

银行转账要执行两条 SQL：A 账户减 100 元、B 账户加 100 元。如果第一条执行成功后服务器断电，钱就凭空消失了。事务（Transaction）就是为消灭这种事故而设计的：把多条 SQL 包进 BEGIN 和 COMMIT 之间，数据库保证它们是一个不可分割的整体。

这份承诺拆开就是 ACID 四个字母。**原子性**（Atomicity）：要么全做，要么全不做，做不到一半时靠回滚（Rollback）撤销，以 MySQL/InnoDB 为例靠 undo log 记录"反操作"来实现。**一致性**（Consistency）：事务前后数据都满足业务约束，比如转账前后总额不变——它是前三个性质共同服务的目标，而非某个独立机制。**隔离性**（Isolation）：并发执行的多个事务互不干扰，具体保证到什么程度由隔离级别决定。**持久性**（Durability）：一旦 COMMIT 返回，哪怕下一秒断电，修改也不会丢——工程上靠"先写日志（redo log）再改数据"实现，因为顺序追加日志远快于随机改写磁盘。

理解 ACID 后你会发现，单机数据库最难的都不是"成功路径"，而是"失败路径"：崩溃恢复、并发冲突、部分失败。后面几节会逐一拆开这些失败路径怎么被兜住。

```quiz
- type: single
  question: 转账事务中，扣减 A 账户的 SQL 已执行成功，但执行加款 B 账户前服务器断电。数据库重启后会发生什么？
  options:
    - A 已扣款、B 未到账，账目永久不一致
    - 未提交的事务被回滚，A 和 B 都回到转账前的状态
    - B 账户自动补加 100 元，转账继续完成
    - 数据库启动失败，需要人工修表
  answer: 1
  explain: |-
    选项 B 正确：事务没有执行到 COMMIT，属于未提交事务。以 MySQL/InnoDB 为例，重启后崩溃恢复过程会依据 undo log 撤销其全部修改，两个账户都回到转账前，这正是原子性的体现。
    选项 A 错误：这正是事务机制要消灭的"部分提交"状态，恢复机制不会允许它留存。
    选项 C 错误：数据库不会"续跑"未完成的应用逻辑，加款语句从未执行成功，不存在自动补加。
    选项 D 错误：崩溃恢复是数据库的标准启动流程，正常情况下不需要人工修表。
- type: multi
  question: 关于 ACID 四个性质，下列说法正确的有哪些？
  options:
    - 原子性指事务内的操作要么全部成功、要么全部失败回滚
    - 持久性指事务一旦提交，即使随后断电修改也不会丢失
    - 隔离性指并发执行的事务之间互相不产生干扰
    - 一致性指数据必须永远保存在内存中不能落盘
  answer: [0, 1, 2]
  explain: |-
    选项 A 正确：原子性（Atomicity）强调"全或无"，靠回滚机制实现。
    选项 B 正确：持久性（Durability）承诺提交即生效且抗断电，工程上以先写 redo log 的方式保证。
    选项 C 正确：隔离性（Isolation）约束的是并发事务之间的可见性与干扰程度，具体强度由隔离级别决定。
    选项 D 错误：一致性（Consistency）指事务前后数据始终满足完整性约束与业务规则（如转账总额不变），与数据存放在内存还是磁盘毫无关系，持久化到磁盘恰恰是数据库的基本要求。
```
