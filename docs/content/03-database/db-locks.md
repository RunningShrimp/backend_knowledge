---
id: db-locks
title: 数据库锁与死锁排查
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 行锁防止并发改坏数据，死锁靠等待图检测并回滚一方
prerequisites: [db-isolation]
links:
  - id: db-isolation
    reason: 隔离级别的实现离不开锁与 MVCC 的分工
  - id: db-mvcc
    reason: MVCC 让读不加锁，锁主要约束写与写之间
  - id: os-lock
    reason: 锁与临界区是操作系统层面的同一套思想
interview:
  q: 线上出现死锁怎么排查与预防？
  points: 死锁日志能看到两个事务各自持有与等待的锁；预防靠统一加锁顺序、缩小事务粒度与持锁时长、用索引精确命中行避免锁扩大；InnoDB 默认开启死锁检测，回滚改动量较小的事务
sources:
  - name: JavaGuide：MySQL常见面试题总结
    url: https://javaguide.cn/database/mysql/mysql-questions-01.html
  - name: JavaGuide 面试突击版：MySQL 面试题总结
    url: https://interview.javaguide.cn/database/mysql.html
  - name: 沉默王二：60 道 MySQL 精选面试题
    url: https://javabetter.cn/interview/mysql-60.html
---

## 生活类比

**死锁就像独木桥两端同时上桥的两个人**：A 占住了前半段不肯退，B 占住后半段也不肯退，各自都等对方先退让，结果谁也过不去。

类比成立的地方：两人各自"持有"一段桥（锁着一行），又都在"等待"对方手里的那一段——持有并等待，正是死锁的成因。

类比失效的地方：现实中的僵持要靠交警或有人认怂才能解开，而数据库有主动的死锁检测（Deadlock Detection）：发现等待关系绕成环后立刻判一个"输家"回滚，绝不会无限僵持；另外数据库还有锁等待超时兜底，等太久的一方会主动放弃。

## 动画分镜

动画用两条泳道跟踪事务 A、B：A 先抓住行 1 的锁（绿色挂锁），B 抓住行 2 的挂锁；随后 A 的请求箭头伸向行 2 变灰进入等待队列，B 的箭头伸向行 1 也变灰——两个箭头首尾相接成环，红色警告闪现；InnoDB 检测器出场把 B 整体回滚（泳道变灰消失），A 拿到行 2 继续；结尾字幕给出三条预防口诀。

```steps
- title: A 锁住行 1
  desc: 事务 A 更新行 1 成功，行级排他锁归 A 所有
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="100" height="40" fill="#86efac"/><text x="90" y="80" text-anchor="middle" font-size="12" fill="#166534">行 1 被 A 锁定</text><circle cx="170" cy="75" r="12" fill="#16a34a"/><text x="170" y="80" text-anchor="middle" font-size="12" fill="#ffffff">锁</text><text x="160" y="145" text-anchor="middle" font-size="12" fill="#6b7280">排他锁（Exclusive Lock）独占写权</text></svg>
- title: B 锁住行 2
  desc: 同一时刻事务 B 更新行 2，两者互不冲突相安无事
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="100" height="40" fill="#86efac"/><text x="90" y="80" text-anchor="middle" font-size="12" fill="#166534">行 1 归 A</text><rect x="180" y="55" width="100" height="40" fill="#93c5fd"/><text x="230" y="80" text-anchor="middle" font-size="12" fill="#1e40af">行 2 归 B</text><text x="160" y="145" text-anchor="middle" font-size="12" fill="#6b7280">锁的粒度是行，互不妨碍</text></svg>
- title: A 转去改行 2
  desc: A 的下一条语句要更新行 2，发现锁在 B 手里进入等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="100" height="40" fill="#86efac"/><text x="90" y="80" text-anchor="middle" font-size="12" fill="#166534">行 1 归 A</text><rect x="180" y="55" width="100" height="40" fill="#93c5fd"/><text x="230" y="80" text-anchor="middle" font-size="12" fill="#1e40af">行 2 归 B</text><line x1="95" y1="105" x2="215" y2="105" stroke="#fca5a5" stroke-width="3" stroke-dasharray="6,4"/><text x="155" y="125" text-anchor="middle" font-size="12" fill="#b91c1c">A 等待行 2 的锁</text></svg>
- title: B 转去改行 1
  desc: B 的下一条语句要更新行 1，同样排队等待 A 释放
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="100" height="40" fill="#86efac"/><text x="90" y="80" text-anchor="middle" font-size="12" fill="#166534">行 1 归 A</text><rect x="180" y="55" width="100" height="40" fill="#93c5fd"/><text x="230" y="80" text-anchor="middle" font-size="12" fill="#1e40af">行 2 归 B</text><line x1="95" y1="105" x2="215" y2="105" stroke="#fca5a5" stroke-width="3" stroke-dasharray="6,4"/><line x1="225" y1="30" x2="105" y2="30" stroke="#fca5a5" stroke-width="3" stroke-dasharray="6,4"/><text x="160" y="140" text-anchor="middle" font-size="12" fill="#b91c1c">B 也在等行 1，双向等待</text></svg>
- title: 等待图成环
  desc: A 等 B、B 等 A 构成环，谁也不放手死锁形成
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="30" width="100" height="34" fill="#fca5a5"/><text x="160" y="52" text-anchor="middle" font-size="12" fill="#b91c1c">事务 A</text><rect x="110" y="115" width="100" height="34" fill="#fca5a5"/><text x="160" y="137" text-anchor="middle" font-size="12" fill="#b91c1c">事务 B</text><line x1="215" y1="45" x2="215" y2="118" stroke="#ef4444" stroke-width="3"/><polygon points="209,112 215,126 221,112" fill="#ef4444"/><line x1="105" y1="118" x2="105" y2="45" stroke="#ef4444" stroke-width="3"/><polygon points="99,51 105,37 111,51" fill="#ef4444"/><text x="160" y="90" text-anchor="middle" font-size="12" fill="#b91c1c">等待环</text></svg>
- title: 检测并回滚
  desc: InnoDB 死锁检测发现环，回滚代价小的事务，另一方继续
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="30" width="100" height="34" fill="#86efac"/><text x="160" y="52" text-anchor="middle" font-size="12" fill="#166534">A 继续执行</text><rect x="110" y="115" width="100" height="34" fill="#e5e7eb"/><text x="160" y="137" text-anchor="middle" font-size="12">B 被回滚</text><text x="160" y="90" text-anchor="middle" font-size="12" fill="#6b7280">报 Deadlock found 错误给 B</text></svg>
```

## 正文讲解

秒杀开始的瞬间，十万个请求同时更新同一行库存。数据库必须保证"检查再扣减"不互相踩踏——这就是锁（Lock）的职责。以 MySQL/InnoDB 为例，修改某行前要先拿这行的**排他锁**（Exclusive Lock，X 锁），写写互斥：第二个事务拿不到锁就进入等待队列，直到对方提交或超时。配合 MVCC，普通读不加锁，所以数据库的并发模型可以概括为"读用版本、写用锁"。

锁等待本身不是故障，真正的炸弹是**死锁（Deadlock）**：事务 A 锁了行 1 又想要行 2，事务 B 锁了行 2 又想要行 1，互相等待成环。InnoDB 默认开启死锁检测，周期性检查等待关系图，发现环就选择回滚改动量较小的事务，另一个事务随之畅通；若未开启检测，还有锁等待超时（innodb_lock_wait_timeout）兜底。排查时用 `SHOW ENGINE INNODB STATUS` 看最近死锁日志，里面清楚列着两个事务各持有哪把锁、在等哪把锁，多数死锁都能定位到具体两条 SQL。

预防的口诀有三条：**让所有事务按相同顺序访问资源**（比如都先更新行 1 再行 2），环就构不成；**事务要短**，别在持锁期间做 RPC 调用或大量计算；**SQL 走索引精确命中行**，否则可能锁住扫描过的大量行，把行锁问题放大成近似表锁。

```quiz
- type: single
  question: 事务 A 持有行 1 的锁并等待行 2 的锁，事务 B 持有行 2 的锁并等待行 1 的锁。以 InnoDB 为例，数据库接下来的行为是？
  options:
    - 死锁检测发现等待成环，回滚其中一个事务使另一个继续
    - 两个事务永远互相等待，直到人工重启数据库
    - 数据库自动合并两个事务的修改，让它们同时成功
    - 数据库把行 1 和行 2 的数据删除以解除冲突
  answer: 0
  explain: |-
    选项 A 正确：InnoDB 默认开启死锁检测，通过等待图发现环路后，选择回滚改动量较小的事务并返回死锁错误，另一个事务获得锁继续执行。
    选项 B 错误：即使关闭死锁检测，也有锁等待超时机制兜底，超时事务会主动放弃，不存在永久僵持。
    选项 C 错误：数据库没有任何"自动合并事务"的机制，死锁方的处理就是回滚一方。
    选项 D 错误：删除数据破坏一致性，数据库绝不会用破坏数据的方式解除锁冲突。
- type: scenario
  scenario: |-
    秒杀活动中，热点商品库存集中在同一行。大促压测时出现大量锁等待，TPS 上不去，偶发死锁告警。
    团队提出了四个改进方向。
  question: 下列哪个方向对缓解"单行热点写冲突"最对症？
  options:
    - 缩短事务、把扣减外的逻辑移出事务，并在应用层把同商品请求合并或排队后再提交
    - 把隔离级别调到串行化，彻底消除锁冲突
    - 给库存行加更多索引，索引越多锁冲突越小
    - 把所有请求的更新顺序改成随机，让等待分散开
  answer: 0
  explain: |-
    选项 A 正确：热点行的核心矛盾是持锁时间与竞争频率的乘积过大；缩短事务减少持锁时长，应用层合并（比如每 10 毫秒把同一商品的多次扣减合并成一次）降低竞争次数，两者都直接命中要害，也是大厂热点账户、秒杀扣减的通行做法。
    选项 B 错误：串行化让读写全部串行执行，并发能力断崖式下降，热点问题只会更严重。
    选项 C 错误：索引数量与行锁冲突无关，反而无关索引会拖慢写入。
    选项 D 错误：争抢的始终是同一行，随机顺序不能减少竞争；相反统一顺序才是防死锁的正解。
- type: code
  question: 实现死锁检测器：waits 是等待数组，waits[i] 表示事务 i 正在等待的事务编号，-1 表示不在等待。若存在任意一对事务互相等待（即 i 等 j 且 j 等 i，也覆盖三个及以上的环），返回 true；否则返回 false。
  entry: hasDeadlock
  starter: |-
    function hasDeadlock(waits) {
      // waits 如 [1, 0] 表示事务 0 等事务 1，事务 1 等事务 0
      // waits[i] 为 -1 表示事务 i 不在等待
      // 存在等待环则返回 true
    }
  tests:
    - input: [[1, 0]]
      expect: true
      name: 两个事务互相等待成环
    - input: [[1, -1]]
      expect: false
      name: 只有单向等待，无环
    - input: [[-1, -1, -1]]
      expect: false
      name: 谁都不等谁
    - input: [[1, 2, 0]]
      expect: true
      name: 三事务循环等待同样判死锁
  solution: |-
    function hasDeadlock(waits) {
      var n = waits.length;
      for (var i = 0; i < n; i++) {
        var cur = waits[i];
        var steps = 0;
        while (cur >= 0 && cur < n && steps < n) {
          if (cur === i) {
            return true;
          }
          cur = waits[cur];
          steps++;
        }
      }
      return false;
    }
  hint: 对每个事务沿等待链最多走 n 步，若能绕回自身则存在等待环
```
