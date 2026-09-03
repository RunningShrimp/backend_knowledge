---
id: cache-redis-persist
title: RDB 与 AOF 持久化
module: 04-缓存
level: L2
hot2026: false
oneLiner: 以 Redis 为例：RDB 定期快照恢复快，AOF 追加命令更少丢数据
prerequisites: [cache-redis-data]
links:
  - id: cache-redis-data
    reason: 持久化的对象就是各数据结构写入内存的数据
  - id: db-replication
    reason: 持久化防重启丢失，复制防整机故障，互为补充
interview:
  q: RDB 和 AOF 的原理与取舍是什么？
  points: RDB 是某时刻的全量二进制快照，文件小恢复快，但两次快照间的数据会丢；AOF 追加记录每条写命令，按刷盘策略最多丢约一秒，文件大恢复慢并需重写压缩；生产常见两者同开，AOF 保数据、RDB 做冷备与快速恢复（以 Redis 为例）
sources:
  - name: redis.io：持久化官方文档
    url: https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/
  - name: 小林 coding《Redis 常见面试题》
    url: https://www.xiaolincoding.com/redis/base/redis_interview.html
  - name: 牛客网：Redis 十大高频面试题详解
    url: https://www.nowcoder.com/discuss/775780163052236800
---

## 生活类比

记录超市货架的两种方式。RDB 像每天固定时刻给货架拍一张全景照，恢复时按照片把货架摆回去——快，但两次拍照之间上架的东西没被记录。AOF 像收银台的流水小票，每笔操作都记一张，恢复时从头重放——几乎不丢，但小票越攒越厚，需要定期「合并小票」。

- 类比成立的地方：快照与日志是两种通用的持久化思路，前者恢复快有丢失窗口，后者丢失少恢复慢，几乎所有存储系统都在这两端之间权衡。
- 类比失效的地方：照片不会越拍越慢，而 AOF 的重放是逐条执行、线性耗时，文件越大恢复越久——所以才需要重写机制把日志压回与数据规模相称的大小。

## 动画分镜

分镜先呈现「内存数据，进程一退就没」的危机画面；然后分两条支线：RDB 支线演示定时快照与它的丢失窗口，AOF 支线演示逐条记录、刷盘策略与日志重写；最后汇合成「生产环境两者同开」的组合画面。

```steps
- title: 数据在内存中
  desc: Redis 主要数据在内存，进程退出即丢失
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="45" width="200" height="80" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="105" y="80" font-size="14">内存数据</text><text x="90" y="105" font-size="13">进程退出即丢失</text><text x="80" y="160" font-size="13">需要持久化兜底</text></svg>
- title: RDB 定时快照
  desc: fork 子进程把某一刻的全量数据写成紧凑二进制文件
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="100" height="60" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="52" y="90" font-size="13">内存全量</text><rect x="200" y="55" width="95" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="212" y="82" font-size="13">dump.rdb</text><text x="215" y="102" font-size="13">紧凑二进制</text><line x1="130" y1="85" x2="200" y2="85" stroke="#6366f1" stroke-width="3"/><text x="132" y="72" font-size="13">定时拍照</text></svg>
- title: RDB 的代价
  desc: 两次快照之间的写入宕机会丢，恢复快但不够安全
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="100" x2="290" y2="100" stroke="#94a3b8" stroke-width="2"/><line x1="60" y1="100" x2="60" y2="60" stroke="#6366f1" stroke-width="3"/><line x1="200" y1="100" x2="200" y2="60" stroke="#6366f1" stroke-width="3"/><text x="40" y="50" font-size="13">快照1</text><text x="180" y="50" font-size="13">快照2</text><rect x="90" y="85" width="80" height="30" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="98" y="105" font-size="13">这段会丢</text></svg>
- title: AOF 记流水
  desc: 每条写命令追加到日志，按策略决定何时刷盘
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="55" height="50" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="40" y="90" font-size="13">写1</text><rect x="90" y="60" width="55" height="50" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="105" y="90" font-size="13">写2</text><rect x="155" y="60" width="55" height="50" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="170" y="90" font-size="13">写3</text><line x1="225" y1="85" x2="285" y2="85" stroke="#22c55e" stroke-width="3"/><text x="222" y="70" font-size="13">追加落盘</text><text x="60" y="145" font-size="13">everysec 约最多丢一秒</text></svg>
- title: AOF 重写瘦身
  desc: 日志变大后按当前数据状态生成等价的最小命令集
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="150" height="40" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="45" y="80" font-size="13">上万条旧命令</text><line x1="175" y1="75" x2="205" y2="75" stroke="#22c55e" stroke-width="3"/><polygon points="205,75 195,69 195,81" fill="#22c55e"/><rect x="210" y="55" width="85" height="40" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="222" y="80" font-size="13">几十条</text><text x="60" y="140" font-size="13">重写只保留最终状态</text></svg>
- title: 组合使用
  desc: AOF 保低丢失，RDB 提供快速恢复与异地冷备
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="45" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="48" y="60" font-size="13">AOF 保安全</text><text x="48" y="78" font-size="13">最多丢一秒</text><rect x="170" y="40" width="120" height="45" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="188" y="60" font-size="13">RDB 冷备</text><text x="188" y="78" font-size="13">恢复快</text><rect x="60" y="110" width="200" height="36" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="105" y="133" font-size="13">生产环境两者同开</text></svg>
```

## 正文讲解

Redis 把数据放在内存里，进程一退，数据就没了。如果它只做纯缓存，重启后大不了全量回源，可以接受；但现实中总有少量「放错地方的业务数据」也在 Redis 里，于是持久化（Persistence）成为必修课。以 Redis 为例有两种互补的方案。

RDB 是快照式持久化：按策略定时（或手动触发）把某一时刻的全量数据写成紧凑的二进制文件，实现上通常 fork 子进程落地，不阻塞主流程。优点是文件小、恢复快——重启时直接加载二进制即可；缺点是两次快照之间的写入在宕机时会丢失，丢多少取决于快照间隔。

AOF 是日志式持久化：每条写命令追加到日志文件，按 appendfsync 策略决定何时刷盘，主流配置 everysec 约最多丢一秒数据。代价是文件持续增长、恢复要逐条重放，所以引入重写（Rewrite）：后台按当前数据状态生成一份等价的最小命令集替换旧日志，如同把一年的流水账合并成一期末余额。

两者的取舍本质是「恢复速度与丢失窗口」的权衡。生产环境常见做法是两者同开：AOF 保住尽量少的丢失，RDB 提供快速恢复与异地冷备。还要保持一个清醒的认识：持久化解决的是「进程重启不丢」，解决不了「机器烧了不丢」——后者要靠主从复制与多机房部署。

```quiz
- type: single
  question: 关于 RDB 与 AOF 的对比，下列说法正确的是？
  options:
    - RDB 文件大且恢复慢，AOF 文件小且恢复快
    - RDB 恢复快但两次快照间的数据可能丢失，AOF 丢失窗口更小但文件大、恢复慢
    - AOF 记录的是某一时刻的全量数据，RDB 记录写命令流水
    - 两者只能二选一，不能同时开启
  answer: 1
  explain: |-
    选项 A 错：特征说反了。RDB 是紧凑的二进制快照，文件小恢复快；AOF 存命令流水，文件大恢复慢。
    选项 B 对：这正是两者的核心取舍——快照换恢复速度，日志换更小的丢失窗口，主流配置 everysec 下 AOF 最多丢约一秒。
    选项 C 错：两者的机制说反了，RDB 是定时全量快照，AOF 才是追加写命令。
    选项 D 错：两者可以同时开启，生产常见组合正是 AOF 保数据安全、RDB 做快速恢复与冷备。
- type: scenario
  scenario: |-
    某系统在 Redis 中除缓存外还保存了用户未读消息计数，业务要求宕机恢复后计数最多丢 1 秒。当前只开启了 RDB，快照间隔 5 分钟。一次宕机后，大量用户的未读计数回退到 5 分钟前，客诉激增。
  question: 下列整改方案最合理的是？
  options:
    - 把 RDB 快照间隔改成 1 秒，问题解决
    - 开启 AOF 并配置 everysec 刷盘以满足 1 秒丢失要求，同时评估未读计数这类业务数据是否更适合放数据库
    - 关闭所有持久化，靠应用层重新计算计数
    - 把 Redis 换成内存更大的机器，避免宕机
  answer: 1
  explain: |-
    选项 A 错：秒级全量快照的 fork 与磁盘 I/O 开销会严重拖垮主流程，实际不可行。
    选项 B 对：AOF 的 everysec 策略以约 1 秒的丢失窗口精确匹配业务要求；同时应当审视——未读计数这种易变业务数据本就值得评估是否放在缓存层，能放数据库或由消息推导的不应依赖缓存持久化。
    选项 C 错：关闭持久化后宕机全丢；若计数无法从其他系统精确重建，客诉会更严重。
    选项 D 错：内存大小与宕机丢数据无关，属于方向性错误。
- type: judge
  question: 判断：AOF 日志文件越大，Redis 重启时的数据恢复速度越快。
  answer: false
  explain: 错。AOF 恢复需要从头重放写命令，文件越大重放耗时越长，恢复越慢。这正是需要 AOF 重写的原因：按当前数据状态生成等价的最小命令集，把日志压回与数据规模相称的大小。恢复快是 RDB 的优势。
- type: code
  question: 实现 AOF 重写的模拟器：给定按时间顺序的写命令日志，返回只保留最终存活键的等价最小命令集。
  entry: aofRewrite
  starter: |-
    function aofRewrite(log) {
      // log 为按时间顺序的写命令数组，元素形如 ["set", key, value] 或 ["del", key]
      // 重写后返回等价的最小命令集，只保留最终存活的键
      // 返回按 key 字典序升序排列的 [["set", key, value], ...]
    }
  tests:
    - input: [[["set", "a", 1], ["set", "a", 2], ["set", "b", 3]]]
      expect: [["set", "a", 2], ["set", "b", 3]]
      name: 同key只留最后值
    - input: [[["set", "b", 1], ["set", "a", 5], ["del", "b"]]]
      expect: [["set", "a", 5]]
      name: 被删除的键不再出现
    - input: [[["set", "x", 9]]]
      expect: [["set", "x", 9]]
      name: 单条日志原样保留
    - input: [[]]
      expect: []
      name: 空日志重写为空
    - input: [[["set", "c", 1], ["set", "b", 2], ["set", "a", 3], ["del", "c"]]]
      expect: [["set", "a", 3], ["set", "b", 2]]
      name: 结果按键字典序排列
  solution: |-
    function aofRewrite(log) {
      const state = new Map();
      for (const cmd of log) {
        if (cmd[0] === "set") {
          state.set(cmd[1], cmd[2]);
        } else if (cmd[0] === "del") {
          state.delete(cmd[1]);
        }
      }
      return [...state.keys()].sort().map((k) => ["set", k, state.get(k)]);
    }
  hint: 用 Map 回放整条日志得到最终状态，删除即移除键，最后按键排序生成 set 命令数组。
```
