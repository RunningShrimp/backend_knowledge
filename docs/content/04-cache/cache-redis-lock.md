---
id: cache-redis-lock
title: 分布式锁与 Redlock 争议
module: 04-缓存
level: L3
hot2026: false
oneLiner: 以 Redis 为例：原子加锁防死锁，释放须校验持有者
prerequisites: [cache-redis-data]
links:
  - id: os-lock
    reason: 分布式锁把单机临界区思想推广到多进程多机器
  - id: cache-breakdown
    reason: 互斥重建正是分布式锁的典型应用场景
  - id: dist-idempotent
    reason: 锁不能完全兜底时需幂等设计防重复执行
interview:
  q: 用 Redis 实现分布式锁要注意哪些细节？Redlock 的争议是什么？
  points: 加锁要原子（以 Redis 为例 SET key 唯一值 NX PX 过期）；锁值用唯一标识防止误删他人锁，释放用 Lua 原子校验再删；业务超时要考虑看门狗续期；Redlock 多节点多数派方案在时钟假设与 fencing token 上存在学术争议，强正确场景改用共识系统或以幂等兜底
sources:
  - name: redis.io：Distributed Locks with Redis
    url: https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/
  - name: Martin Kleppmann：How to do distributed locking
    url: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
  - name: antirez：Is Redlock safe?
    url: https://antirez.com/news/101
  - name: 牛客网：Redis 十大高频面试题详解
    url: https://www.nowcoder.com/discuss/775780163052236800
---

## 生活类比

手术室的「手术中」指示牌。上台前挂上牌子（加锁），牌子上写着主刀医生的名字（唯一标识），下台时必须核对名字才能摘牌（校验后删除），别人不能替摘。

- 类比成立的地方：一块牌子对应同一时刻只允许一个执行者的互斥语义；写名字再核对，对应「锁值校验防误删」。
- 类比失效的地方：现实中的牌子不会自动过期，而分布式锁必须设 TTL 防止持锁者崩溃后死锁——于是出现「手术还没做完，牌子先自动掉了」的新问题，这才需要看门狗续期。

## 动画分镜

分镜先呈现两台机器竞争同一任务的画面；演示一条原子命令加锁成功的瞬间；对比「直接 DEL」与「Lua 校验后删除」在锁过期场景下的不同结局；最后抛出主从切换丢锁的极端画面，引出 Redlock 争议与幂等兜底的结论。

```steps
- title: 竞争同一资源
  desc: 多台机器同时要执行同一份只能一人做的任务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="80" height="50" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="45" y="90" font-size="13">机器A</text><rect x="30" y="120" width="80" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="45" y="145" font-size="13">机器B</text><rect x="210" y="80" width="85" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="222" y="110" font-size="13">共享任务</text><line x1="110" y1="85" x2="210" y2="100" stroke="#ef4444" stroke-width="2"/><line x1="110" y1="140" x2="210" y2="120" stroke="#ef4444" stroke-width="2"/></svg>
- title: 原子加锁
  desc: SET 加 NX 加 PX 一条命令抢占，NX 防重复 PX 防死锁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="270" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="45" y="72" font-size="13">SET lock 唯一值 NX PX 30000</text><rect x="25" y="110" width="270" height="36" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="40" y="133" font-size="13">SETNX 后再 EXPIRE 两步有死锁风险</text></svg>
- title: 执行临界区
  desc: 持锁期间安全操作共享资源或执行互斥重建
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="55" width="200" height="70" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="105" y="85" font-size="14">临界区执行中</text><text x="88" y="110" font-size="13">其他竞争者等待或失败</text><circle cx="35" cy="90" r="18" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="22" y="96" font-size="14">锁</text></svg>
- title: 校验后释放
  desc: 用 Lua 脚本核对锁值再删除，避免误删他人的锁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="270" height="44" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="52" y="72" font-size="13">Lua：值相等才 DEL（原子）</text><rect x="25" y="110" width="270" height="36" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="45" y="133" font-size="13">先 GET 再 DEL 两步之间锁可能易主</text></svg>
- title: 过期与续期
  desc: 业务超时超过 TTL 时锁提前失效，需看门狗自动续期
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="240" height="20" rx="10" fill="#f1f5f9" stroke="#94a3b8"/><rect x="40" y="60" width="190" height="20" rx="10" fill="#f59e0b"/><text x="55" y="75" font-size="13" fill="#ffffff">TTL 快用完</text><rect x="40" y="105" width="240" height="30" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="75" y="125" font-size="13">看门狗续期保住锁</text></svg>
- title: 争议与兜底
  desc: 主从切换可能丢锁，Redlock 有争议，幂等做最后防线
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="130" height="42" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="40" y="58" font-size="13">主从切换锁丢失</text><text x="40" y="75" font-size="13">Redlock 有争议</text><rect x="170" y="40" width="125" height="42" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="185" y="58" font-size="13">强正确用共识系统</text><text x="185" y="75" font-size="13">如 etcd 类</text><rect x="60" y="105" width="200" height="34" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="95" y="127" font-size="13">业务幂等是最后防线</text></svg>
```

## 正文讲解

单机时代用进程内的锁保护临界区；部署到 10 台机器后，各进程彼此独立，进程锁失效了。分布式锁（Distributed Lock）把「同一时刻只允许一个执行者」的约定搬到共享存储上，以 Redis 为例的实现最常用。

加锁必须原子。错误示范是先 SETNX 再 EXPIRE 两步——进程若在两步之间崩溃，锁没有过期时间，就会死锁。正确姿势是一条命令：SET lock_key 唯一值 NX PX 30000，NX 保证 key 不存在时才能写入（互斥），PX 设置过期时间（防死锁兜底）。

锁值为什么必须是唯一标识？考虑释放环节：A 拿到锁后业务执行太慢，锁到 30 秒自动过期，B 抢到锁开始干活；此时 A 执行完毕随手 DEL，删掉的是 B 的锁。所以释放前必须校验值是自己的，且校验与删除必须原子——用 Lua 脚本实现。业务可能超过 TTL 的场景，则需要看门狗（Watchdog）线程自动续期。

即便做到这里，以 Redis 为例的主从架构仍有理论缺口：锁写入主库后尚未同步到从库时主库宕机，切换后锁凭空消失。Redlock 方案试图用多个独立节点加多数派解决，但其时钟假设与防护令牌（Fencing Token）上的漏洞存在著名的学术争论。务实的结论是：强正确性场景要么改用 ZooKeeper、etcd 等共识系统，要么承认锁只是效率优化，用幂等与唯一约束兜底正确性。

```quiz
- type: design
  question: 请设计一个防止同一订单被重复发货的分布式锁方案，覆盖加锁、释放、超时与兜底。
  background: |-
    订单发货由多台实例上的定时任务与人工触发双入口驱动，曾出现同一订单发货两次的资损事故；使用 Redis 集群，允许锁服务极端情况下不可用时的最终兜底讨论。
  rubric:
    - 锁粒度绑定业务键（如订单号前缀），而不是全局一把锁
    - 加锁使用原子命令：以 Redis 为例 SET 锁名 唯一值 NX PX 过期时间，并说明 NX 与 PX 各自防什么问题
    - 锁值为唯一标识（uuid 加实例信息），删除前先校验，防止误解他人的锁
    - 释放锁用 Lua 脚本保证校验与删除原子执行，能说出 GET 后 DEL 两步的竞态风险
    - 考虑业务超时超过锁 TTL 的场景：看门狗自动续期，或把任务设计为可安全重入
    - 考虑锁服务故障：说明主从切换锁丢失的缓解手段（等待窗口、fencing token）并标注其不确定性
    - 获取失败处理合理：有限次数退避重试或快速失败返回，避免长时间自旋占用资源
    - 说明最终兜底：发货操作本身幂等（如发货记录唯一约束），并阐明锁只是效率优化而非正确性保证
  reference: |-
    以订单号为粒度加锁，锁名形如 lock_ship_12345（分隔符按团队规范），一条命令 SET 锁名 唯一值 NX PX 30000 原子完成互斥与防死锁。持锁执行发货前先查发货记录唯一约束；执行超过 10 秒由看门狗每 10 秒续期一次。完成后用 Lua 脚本比对锁值再删除，防止锁已过期易主时误删。获取失败按 200 毫秒起步的指数退避重试三次，仍失败则跳过本轮等待下轮任务。极端情况讨论：Redis 主从切换可能丢锁，可加 fencing token 单调递增校验或改用 etcd；但根本兜底是发货表对订单号建唯一索引，重复请求在数据库层被拒绝，锁退化为减少无效尝试的效率优化。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="25" width="270" height="34" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="42" y="47" font-size="13">SET 锁 唯一值 NX PX 过期</text><rect x="25" y="72" width="130" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="45" y="94" font-size="13">看门狗续期</text><rect x="165" y="72" width="130" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="180" y="94" font-size="13">Lua 校验后释放</text><rect x="25" y="120" width="270" height="34" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="60" y="142" font-size="13">兜底：发货记录唯一约束 幂等</text></svg>
- type: single
  question: 释放分布式锁前必须先校验锁值是否为自己写入的唯一标识，最主要的原因是？
  options:
    - 校验能提升删除命令的执行速度
    - 自己的业务可能执行过久导致锁已过期并被他人持有，不校验会删掉别人的锁
    - 校验是为了让这把锁永远不过期
    - 校验是为了把锁安全转移给下一个等待者
  answer: 1
  explain: |-
    选项 A 错：多一次比对不会更快，校验的目的是正确性而非性能。
    选项 B 对：锁设了过期时间就有「业务未完锁先过期」的可能，此时锁可能已易主，盲目 DEL 会破坏他人的互斥，所以必须核对唯一标识且校验与删除要原子执行。
    选项 C 错：过期时间是防死锁的必要兜底，校验与其无关，也不能让锁永不过期。
    选项 D 错：锁的转移由等待者重新竞争获取，持有者没有「转让」语义。
```
