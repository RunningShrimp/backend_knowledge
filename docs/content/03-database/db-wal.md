---
id: db-wal
title: WAL 与崩溃恢复
module: 03-数据库与存储
level: L2
hot2026: false
oneLiner: 先把变更追加到日志再改数据，崩溃后靠重放日志恢复
prerequisites: [db-txn]
links:
  - id: db-txn
    reason: WAL 是事务原子性与持久性的实现基础
  - id: db-replication
    reason: 主从复制依赖的 binlog 让日志有了第二个用途
interview:
  q: 为什么先写 redo log 再改数据页？redo log 与 binlog 有什么区别？
  points: 顺序追加日志远快于随机改写数据页，还能把脏页刷新推迟合并；redo log 是 InnoDB 引擎层物理日志保证崩溃恢复，binlog 是服务层逻辑日志用于复制与归档；两者以两阶段提交保持一致
sources:
  - name: 小林coding：图解MySQL
    url: https://www.xiaolincoding.com/mysql/
  - name: JavaGuide 面试突击版：MySQL 面试题总结
    url: https://interview.javaguide.cn/database/mysql.html
---

## 生活类比

**WAL 就像便利店的流水小票**。店员先在小票机上把"卖出可乐一瓶"打出来，再去仓库搬货补位；就算搬货时突然停电，下一班照着小票就知道哪笔还没落实、哪笔已完成。

类比成立的地方：小票是按时间顺序一卷一卷往外出的（顺序追加），写小票比跑仓库快得多；出事后**凭小票重演**，而不是靠记忆（内存）。

类比失效的地方：小票记录的是"既成事实"，而 WAL 里未提交事务的记录最终要被忽略甚至撤销；另外数据库在恢复时要做的是"重放已提交、跳过未提交"，小票可没有"这一单最后作废"的事务边界概念，事务语义是 WAL 之上的管理逻辑。

## 动画分镜

动画先演示直接改数据页的两种死法：改一半断电、页写坏；然后转入 WAL 视角：变更以箭头形式连续追加进右侧的日志带，日志带落盘后内存页才被涂改；提交时刻一枚绿色印章盖在日志带上；断电重启后印章逆时针回放，已提交的变更被重演，未提交的涂鸦被擦除。

```steps
- title: 直接改页的风险
  desc: 数据页散落磁盘，改到一半断电，页数据直接损坏
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="110" height="50" fill="#fca5a5"/><text x="95" y="82" text-anchor="middle" font-size="12" fill="#b91c1c">改了一半</text><text x="95" y="100" text-anchor="middle" font-size="12">断电！</text><rect x="180" y="60" width="110" height="50" fill="#fde68a"/><text x="235" y="90" text-anchor="middle" font-size="12">旧数据页</text><text x="160" y="150" text-anchor="middle" font-size="12" fill="#b91c1c">页写坏，无凭据可恢复</text></svg>
- title: 先追加日志
  desc: 任何修改先以追加方式写入 redo log，记录改了什么
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="70" width="120" height="40" fill="#fde68a"/><text x="90" y="95" text-anchor="middle" font-size="12">待修改的数据</text><line x1="155" y1="90" x2="195" y2="90" stroke="#f59e0b" stroke-width="3"/><polygon points="195,84 207,90 195,96" fill="#f59e0b"/><rect x="212" y="60" width="26" height="60" fill="#86efac"/><rect x="240" y="60" width="26" height="60" fill="#86efac"/><rect x="268" y="60" width="26" height="60" fill="#86efac"/><text x="160" y="150" text-anchor="middle" font-size="12" fill="#166534">日志带顺序追加</text></svg>
- title: 日志顺序落盘
  desc: 顺序追加写盘代价小，日志先于数据页持久化
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="80" height="60" fill="#93c5fd"/><text x="70" y="85" text-anchor="middle" font-size="12" fill="#ffffff">内存</text><text x="70" y="105" text-anchor="middle" font-size="12" fill="#ffffff">日志缓冲</text><line x1="115" y1="90" x2="165" y2="90" stroke="#f59e0b" stroke-width="3"/><polygon points="165,84 177,90 165,96" fill="#f59e0b"/><rect x="185" y="55" width="110" height="70" fill="#86efac"/><text x="240" y="85" text-anchor="middle" font-size="12" fill="#166534">磁盘 redo log</text><text x="240" y="105" text-anchor="middle" font-size="12" fill="#166534">已持久化</text></svg>
- title: 再改内存页
  desc: 之后才修改内存中的页，脏页可以延迟批量刷盘
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="110" height="50" fill="#fde68a"/><text x="95" y="90" text-anchor="middle" font-size="12">内存页已更新</text><line x1="155" y1="85" x2="185" y2="85" stroke="#9ca3af" stroke-width="2" stroke-dasharray="5,4"/><rect x="190" y="60" width="110" height="50" fill="#e5e7eb"/><text x="245" y="82" text-anchor="middle" font-size="12">磁盘数据页</text><text x="245" y="100" text-anchor="middle" font-size="12" fill="#6b7280">可稍后慢慢刷</text></svg>
- title: 提交打标记
  desc: COMMIT 对应的记录写入日志，它之前的内容就此生效
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="75" width="260" height="30" fill="#fde68a"/><rect x="230" y="75" width="60" height="30" fill="#16a34a"/><text x="260" y="95" text-anchor="middle" font-size="12" fill="#ffffff">commit</text><text x="110" y="95" text-anchor="middle" font-size="12">变更记录</text><text x="160" y="145" text-anchor="middle" font-size="12" fill="#166534">看到 commit 才算事务生效</text></svg>
- title: 崩溃重放
  desc: 重启后重放已提交事务、跳过未提交，数据页恢复如初
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="75" width="260" height="30" fill="#fde68a"/><rect x="150" y="75" width="60" height="30" fill="#16a34a"/><text x="180" y="95" text-anchor="middle" font-size="12" fill="#ffffff">已提交</text><rect x="230" y="75" width="60" height="30" fill="#e5e7eb"/><text x="260" y="95" text-anchor="middle" font-size="12">未提交</text><line x1="145" y1="120" x2="175" y2="120" stroke="#86efac" stroke-width="3"/><polygon points="175,114 187,120 175,126" fill="#86efac"/><text x="60" y="125" text-anchor="middle" font-size="12" fill="#166534">重放</text><text x="160" y="160" text-anchor="middle" font-size="12" fill="#6b7280">未提交部分按 undo 回滚</text></svg>
```

## 正文讲解

假设没有 WAL，数据库每次提交都要把被改的数据页直接刷回磁盘。页大小 16KB，而你可能只改了其中一个字段的几个字节；页又散落在磁盘各处，机械盘上每次都要寻道。更要命的是"改到一半断电"：这一页既不是旧值也不是新值，谁也说不清该恢复成什么。

WAL（Write-Ahead Logging，预写日志）用两条纪律解决这一切：**先写日志，后写数据**。任何修改先以追加方式写入 redo log 并落盘——顺序追加是磁盘最擅长的事；然后才修改内存中的页，脏页可以攒着延迟批量刷回。如此一来，"已经持久化"的凭据从数据页转移到了日志上：提交时只要日志落盘成功，事务就算 durable，数据页哪怕还没来得及写也无妨。

崩溃恢复时的规则很简单：从日志里找到所有打了 commit 标记的事务，把它们记录的变更**重放**到数据页上（redo）；没有 commit 标记的事务，其修改按 undo 信息回滚，就像从未发生。这就是持久性与原子性在工程上的共同实现。顺带一提，MySQL 服务层的 binlog 也是追加写的日志，但它服务于复制与归档而非崩溃恢复——一条修改要同时写两种日志，两者用"两阶段提交"保证彼此一致，这个细节会到主从复制一节再展开。

```quiz
- type: single
  question: 采用 WAL 后，数据库在事务提交时必须保证什么已经落盘？
  options:
    - 该事务修改涉及的 redo log 记录
    - 该事务修改过的所有数据页
    - 整张表的全部数据
    - 什么都可以不落盘，交给操作系统
  answer: 0
  explain: |-
    选项 A 正确：日志是持久性的凭据，提交时 redo log 落盘即可承诺断电不丢，数据页可以延迟刷。
    选项 B 错误：脏页延迟刷盘正是 WAL 的核心收益，若每次提交都要刷页，随机写开销一分未省。
    选项 C 错误：整表落盘成本不可接受，数据库从来不做全量落盘作为提交条件。
    选项 D 错误：必须由数据库确认日志落盘成功才能返回提交成功，完全依赖操作系统的异步落盘会丢失已承诺的事务。
- type: scenario
  scenario: |-
    某事务把一行数据从 5 改成 9，执行到一半时服务器断电：
    redo log 中该事务的修改记录已成功落盘，但带 commit 标记的记录没有写入；
    内存中的脏页也没有刷回磁盘。
    服务器重启，数据库开始崩溃恢复。
  question: 恢复完成后，这一行的值是多少？为什么？
  options:
    - 是 5，因为该事务没有 commit 记录，恢复时按未提交事务回滚
    - 是 9，因为 redo log 已经落盘，恢复时必然重放它
    - 是 5 和 9 之间的随机值，取决于页损坏程度
    - 恢复失败，这一行会一直处于损坏状态需要人工修复
  answer: 0
  explain: |-
    选项 A 正确：redo log 已落盘只说明变更被记录，但缺少 commit 标记意味着事务未提交；恢复过程只重放已提交事务，未提交事务的修改按 undo 回滚，最终值回到 5。
    选项 B 错误：重放的前提是事务已提交，只记录了修改而没有 commit 标记，不会进入重放集合。
    选项 C 错误：恢复依据是日志而非损坏页面的残留内容，内存脏页未落盘时磁盘页仍是旧值 5，不存在随机中间值。
    选项 D 错误：这正是 WAL 要消灭的局面，日志完整存在时恢复是确定性的，不需要人工介入。
- type: code
  question: 模拟 WAL 崩溃恢复：entries 是按顺序排列的日志数组，set 记录形如（含 txn、op、key、value），commit 记录形如（含 txn、op）。实现 recoverKey：返回指定 key 恢复后的值——只有已提交事务对该 key 的修改生效，取最后一条生效的 set；若没有任何已提交事务修改过该 key，返回初始值 initial。
  entry: recoverKey
  starter: |-
    function recoverKey(entries, key, initial) {
      // entries 如 [{"txn": 1, "op": "set", "key": "a", "value": 1}, {"txn": 1, "op": "commit"}]
      // 先找出全部已提交事务，再按日志顺序应用其中对该 key 的修改
      // 没有生效的修改时返回 initial
    }
  tests:
    - input: [[{"txn": 1, "op": "set", "key": "a", "value": 1}, {"txn": 1, "op": "commit"}, {"txn": 2, "op": "set", "key": "a", "value": 2}], "a", 0]
      expect: 1
      name: 未提交事务的修改被回滚
    - input: [[{"txn": 1, "op": "set", "key": "a", "value": 1}, {"txn": 1, "op": "commit"}, {"txn": 2, "op": "set", "key": "a", "value": 2}, {"txn": 2, "op": "commit"}], "a", 0]
      expect: 2
      name: 两个事务都已提交，取最后一条
    - input: [[{"txn": 1, "op": "set", "key": "b", "value": 9}, {"txn": 1, "op": "commit"}], "a", 5]
      expect: 5
      name: 该键没有被修改，返回初始值
    - input: [[{"txn": 1, "op": "set", "key": "a", "value": 7}], "a", 3]
      expect: 3
      name: 唯一修改未提交，保持初始值
  solution: |-
    function recoverKey(entries, key, initial) {
      var committed = {};
      var i;
      for (i = 0; i < entries.length; i++) {
        if (entries[i].op === "commit") {
          committed[entries[i].txn] = true;
        }
      }
      var value = initial;
      for (i = 0; i < entries.length; i++) {
        var e = entries[i];
        if (e.op === "set" && e.key === key && committed[e.txn] === true) {
          value = e.value;
        }
      }
      return value;
    }
  hint: 两趟扫描，第一趟收集 commit 标记得到已提交事务集合，第二趟按顺序只应用属于这些事务的 set
```
