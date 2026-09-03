---
id: db-isolation
title: 隔离级别与并发异常
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 隔离级别决定并发事务之间能互相看见多少数据
prerequisites: [db-txn]
links:
  - id: db-mvcc
    reason: InnoDB 实现隔离的主力手段是多版本并发控制
  - id: db-locks
    reason: 隔离的另一面是加锁，锁等待与死锁都源于此
  - id: os-lock
    reason: 锁与临界区是操作系统层面的通用概念
interview:
  q: 脏读、不可重复读、幻读分别是什么？InnoDB 默认什么隔离级别？
  points: 脏读是读到他人未提交的数据；不可重复读是同一行两次读值不同；幻读是同一条件两次读行数不同；InnoDB 默认 REPEATABLE READ，靠 MVCC 与间隙锁基本避免幻读
sources:
  - name: JavaGuide：MySQL常见面试题总结
    url: https://javaguide.cn/database/mysql/mysql-questions-01.html
  - name: 沉默王二：60 道 MySQL 精选面试题
    url: https://javabetter.cn/interview/mysql-60.html
  - name: 牛客：全牛客史上最全MySQL大厂常问面试题合集
    url: https://www.nowcoder.com/discuss/353150719765192704
---

## 生活类比

**隔离级别就像在线文档的"草稿与发布"机制**。同事正在改一份合同：你能不能看到他改了但还没保存发布的内容？你打印合同时他中途又改了一版，你前后两页会不会对不上？

类比成立的地方：隔离级别的本质就是"别人未完成的修改，我什么时候能看见"——看到未发布的草稿，就是脏读（Dirty Read）。

类比失效的地方：文档没有"打印时锁定版本"的硬保证，人眼也分不清哪句是谁改的；数据库则给每个级别定了精确的可观测行为，且同一个数据库里不同事务可以并发进行，不是"一个人编辑其他人干等"。

## 动画分镜

动画用左右两条时间线并排演示事务 T1、T2 的交错执行：T1 的每次读取用放大镜标出"读到了什么"，T2 的写入与提交用色块标注；分别在脏读、不可重复读、幻读三个场景各演一遍，最后拉出一张四级阶梯图，异常逐级消失、并发性能逐级下降。

```steps
- title: 两个事务并发
  desc: T1 与 T2 同时读写同一批行，冲突与异常由此产生
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="130" height="90" fill="#fde68a"/><rect x="170" y="50" width="130" height="90" fill="#93c5fd"/><text x="85" y="85" text-anchor="middle" font-size="14">T1</text><text x="235" y="85" text-anchor="middle" font-size="14">T2</text><text x="85" y="115" text-anchor="middle" font-size="12">读 / 写</text><text x="235" y="115" text-anchor="middle" font-size="12">写 / 提交</text><text x="160" y="30" text-anchor="middle" font-size="13" fill="#374151">时间线上交错执行</text></svg>
- title: 脏读发生
  desc: T1 读到 T2 尚未提交、随后又被回滚的值，依据假数据做了决定
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="120" height="26" fill="#fca5a5"/><text x="80" y="58" text-anchor="middle" font-size="12">T2 改为 800 未提交</text><rect x="180" y="40" width="120" height="26" fill="#fde68a"/><text x="240" y="58" text-anchor="middle" font-size="12">T1 读到 800（脏读）</text><rect x="20" y="100" width="120" height="26" fill="#fca5a5"/><text x="80" y="118" text-anchor="middle" font-size="12">T2 回滚恢复 1000</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#b91c1c">800 从未真正存在过</text></svg>
- title: 不可重复读
  desc: T1 两次读同一行，中间 T2 提交了修改，两次结果不同
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="110" height="26" fill="#fde68a"/><text x="85" y="63" text-anchor="middle" font-size="12">T1 读余额 1000</text><rect x="180" y="45" width="110" height="26" fill="#93c5fd"/><text x="235" y="63" text-anchor="middle" font-size="12">T2 改 800 并提交</text><rect x="30" y="105" width="110" height="26" fill="#fde68a"/><text x="85" y="123" text-anchor="middle" font-size="12">T1 再读得 800</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#b91c1c">同一个事务内对不上账</text></svg>
- title: 幻读出现
  desc: 同一条件两次统计，行数因他人插入新行而变化，像出现幻影
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="110" height="26" fill="#fde68a"/><text x="85" y="63" text-anchor="middle" font-size="12">T1 统计 10 条</text><rect x="180" y="45" width="110" height="26" fill="#93c5fd"/><text x="235" y="63" text-anchor="middle" font-size="12">T2 插入 1 条提交</text><rect x="30" y="105" width="110" height="26" fill="#fde68a"/><text x="85" y="123" text-anchor="middle" font-size="12">T1 再统计 11 条</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#b91c1c">多出的行像幻影</text></svg>
- title: 隔离级别阶梯
  desc: 读未提交、读已提交、可重复读、串行化，隔离越强并发越差
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="120" width="130" height="26" fill="#fca5a5"/><text x="85" y="138" text-anchor="middle" font-size="12" fill="#ffffff">读未提交 全有异常</text><rect x="60" y="86" width="130" height="26" fill="#fde68a"/><text x="125" y="104" text-anchor="middle" font-size="12">读已提交 防脏读</text><rect x="100" y="52" width="130" height="26" fill="#86efac"/><text x="165" y="70" text-anchor="middle" font-size="12" fill="#166534">可重复读 防不可重复读</text><rect x="140" y="18" width="130" height="26" fill="#16a34a"/><text x="205" y="36" text-anchor="middle" font-size="12" fill="#ffffff">串行化 最强最慢</text></svg>
- title: 默认可重复读
  desc: 以 MySQL/InnoDB 为例默认 REPEATABLE READ，配合 MVCC 使用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="60" width="200" height="44" rx="4" fill="#16a34a"/><text x="160" y="88" text-anchor="middle" font-size="14" fill="#ffffff">InnoDB 默认 RR</text><text x="160" y="140" text-anchor="middle" font-size="12" fill="#6b7280">靠 MVCC 快照读与锁分工实现</text></svg>
```

## 正文讲解

两个客服窗口同时操作同一个账户：窗口 A 查出余额 1000 元准备放款，窗口 B 恰好把余额改成 800 并提交，窗口 A 看着屏幕上的 1000 完成了放款——账就错了。并发事务的干扰不是小概率事件，而是高并发系统的日常，于是 SQL 标准定义了四个隔离级别（Isolation Level），把"能容忍什么异常"明码标价。

从弱到强看：**读未提交**（Read Uncommitted）什么都不防，能读到别人未提交的数据，即脏读；**读已提交**（Read Committed）只允许读已提交数据，脏读消失，但同一事务内两次读同一行可能不同，即不可重复读（Non-repeatable Read）；**可重复读**（Repeatable Read）保证事务内多次读同一行结果一致；**串行化**（Serializable）让事务排队执行，一切异常消失，代价是并发能力最差。

以 MySQL/InnoDB 为例，默认级别是可重复读，并且通过下一节的 MVCC 让"读"不加锁，普通查询几乎不受并发影响；只有当前读（如带 for update 的查询）才动用锁。工程实践中的原则是：先用默认级别，确认遇到具体异常时再逐级调整，因为每升一级都在用吞吐量换正确性。

```quiz
- type: single
  question: 事务 T1 读到了事务 T2 刚修改、但尚未提交的一个值，随后 T2 回滚。这种现象叫什么？
  options:
    - 脏读（Dirty Read）
    - 不可重复读（Non-repeatable Read）
    - 幻读（Phantom Read）
    - 死锁（Deadlock）
  answer: 0
  explain: |-
    选项 A 正确：读到未提交、且最终可能回滚的数据就是脏读，"脏"意为这个值从未被正式承认过。
    选项 B 错误：不可重复读指同一事务内两次读取同一行、因他人提交了修改而结果不同，针对的是已提交数据的前后不一致。
    选项 C 错误：幻读指同一事务内按相同条件两次查询、因他人插入或删除了符合条件的行导致行数不同，重点在"行数变化"。
    选项 D 错误：死锁指两个事务互相持有对方需要的锁并互相等待，与本场景的"读到未提交值"无关。
- type: scenario
  scenario: |-
    数据库中账户余额为 1000 元。
    事务 T1 开启，第一次查询余额读到 1000；
    随后事务 T2 把余额改为 800 并提交；
    T1 再次查询同一账户的余额。
    （以 MySQL/InnoDB 为例）
  question: 在 READ COMMITTED（读已提交）与 REPEATABLE READ（可重复读）两个隔离级别下，T1 第二次读到的余额分别是多少？
  options:
    - 读已提交下读到 800，可重复读下仍读到 1000
    - 读已提交下读到 1000，可重复读下读到 800
    - 两个级别下都读到 1000
    - 两个级别下都会直接报错拒绝读取
  answer: 0
  explain: |-
    选项 A 正确：读已提交级别每次查询都基于最新已提交数据，能看到 T2 提交的 800，因此出现不可重复读；可重复读级别在事务内保持同一快照（以 InnoDB 为例基于第一次一致性读生成的 ReadView），所以仍读到事务开始时的 1000。
    选项 B 错误：把两个级别的行为正好说反了，读已提交恰恰以"能看到最新已提交值"为特征。
    选项 C 错误：读已提交并不保证可重复读，第二次读必然反映 T2 已提交的修改。
    选项 D 错误：普通查询在任何隔离级别下都不会因此报错，只是可见性规则不同；InnoDB 靠 MVCC 无锁地提供旧版本数据。
- type: code
  question: 实现一个不可重复读检测器：传入某事务对同一行的多次读取值数组 readLog，以及两次读取之间是否有其他事务提交了修改 otherCommit。若读取次数不少于两次、首末两次读到的值不同、且期间确有其他事务提交，则判定发生了不可重复读，返回 true，否则返回 false。
  entry: hasNonRepeatableRead
  starter: |-
    function hasNonRepeatableRead(readLog, otherCommit) {
      // readLog 是按时间顺序排列的读取值数组，如 [1000, 800]
      // otherCommit 为 true 表示两次读取之间有其他事务提交了修改
      // 请补全判断逻辑
    }
  tests:
    - input: [[1000, 800], true]
      expect: true
      name: 首末不一致且有他人提交，判定不可重复读
    - input: [[1000, 1000], true]
      expect: false
      name: 两次读到的值相同，不算异常
    - input: [[1000, 800], false]
      expect: false
      name: 没有其他事务提交，值差异另有原因
    - input: [[1000], true]
      expect: false
      name: 只读过一次，无从比较
  solution: |-
    function hasNonRepeatableRead(readLog, otherCommit) {
      if (readLog.length < 2) {
        return false;
      }
      var first = readLog[0];
      var last = readLog[readLog.length - 1];
      return first !== last && otherCommit === true;
    }
  hint: 需要同时满足三个条件，读取至少两次、首末值不同、期间有其他事务提交，缺一不可
```
