---
id: arch-scalability
title: 无状态与水平扩展
module: 07-微服务与架构设计
level: L3
hot2026: false
oneLiner: 把状态移出服务实例，让加机器就能线性提升容量
prerequisites: ["arch-evolution", "dist-consistent-hash"]
links:
  - id: sec-authn
    reason: Session 外置常与统一认证方案一起改造
  - id: cache-multilevel
    reason: 扩缩容后缓存命中率与路由策略强相关
  - id: dist-why
    reason: 实例可增减是进入分布式世界的前提
interview:
  q: 为什么要无状态？怎么做？
  points: 无状态实例可任意增减，配合负载均衡实现水平扩展；Session、本地文件、定时任务等状态外置到 Redis、对象存储与分布式调度；数据层则靠分片与一致性哈希扩展
sources:
  - name: CSDN
    url: https://blog.csdn.net/huzhangka7378/article/details/161360707
  - name: 腾讯云开发者社区
    url: https://cloud.tencent.com/developer/article/2442037
---

## 生活类比

连锁奶茶店与老字号私房菜。私房菜只有老板一个人会做（有状态），容量被锁死在一个人身上；连锁店任何门店、任何店员照着同一本 SOP 都能做出一样的奶茶（无状态），生意好了再开一家门店就行（水平扩展）。

- 类比成立之处：实例「可复制、可替换、可增减」正是无状态的本质；SOP 相当于把状态从「人」转移到「共享规范」，对应把 Session 从实例内存移到集中存储。
- 类比失效之处：奶茶配方可以零成本复制，而服务的「状态」必须显式外移——Session、本地文件、本地缓存都要改造，外移本身还会引入网络开销与一致性问题，不是免费的。

## 动画分镜

用户登录后第三次请求被箭头引到另一台服务器，服务器头顶弹出红色感叹号「不认识你」；镜头扫过实例内部，Session、本地文件、本地缓存被逐个贴上「状态」标签拔出来，插进旁边共享的 Redis 与对象存储机柜；最后三台一模一样的服务器并排亮灯，第四台「+」号滑入。

```steps
- title: 有状态之痛
  desc: Session 存在实例内存里，扩容后用户频繁掉线
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="30" cy="90" r="12" fill="#f87171"/><text x="12" y="126" font-size="12">用户</text><line x1="42" y1="84" x2="110" y2="60" stroke="#16a34a" stroke-width="2"/><line x1="42" y1="96" x2="110" y2="120" stroke="#ef4444" stroke-width="2"/><rect x="110" y="40" width="80" height="40" rx="8" fill="#dcfce7"/><text x="120" y="65" font-size="12">实例 1</text><rect x="110" y="100" width="80" height="40" rx="8" fill="#fee2e2"/><text x="118" y="118" font-size="12">实例 2</text><text x="118" y="132" font-size="12" fill="#ef4444">无会话</text><text x="198" y="95" font-size="12" fill="#ef4444">登录态丢了</text></svg>
- title: 盘点状态
  desc: 找出内存会话、本地文件、本地锁与本地缓存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="35" width="260" height="110" rx="8" fill="#f3f4f6" stroke="#6b7280"/><text x="50" y="65" font-size="12">内存 Session</text><text x="180" y="65" font-size="12">本地文件</text><text x="50" y="95" font-size="12">本地缓存</text><text x="180" y="95" font-size="12">本地定时任务</text><text x="46" y="130" font-size="12" fill="#ef4444">这些都让实例无法复制</text></svg>
- title: 状态外置
  desc: Session 进 Redis，文件进对象存储，任务进调度
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="84" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="38" y="95" font-size="12">实例</text><line x1="104" y1="80" x2="170" y2="50" stroke="#6b7280" stroke-width="2"/><line x1="104" y1="100" x2="170" y2="125" stroke="#6b7280" stroke-width="2"/><rect x="170" y="32" width="110" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="182" y="54" font-size="12">Redis 会话</text><rect x="170" y="112" width="110" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="180" y="134" font-size="12">对象存储文件</text></svg>
- title: 实例等价化
  desc: 任意实例可处理任意请求，加机器即是扩容
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="70" height="36" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="42" y="78" font-size="12">实例 A</text><rect x="125" y="55" width="70" height="36" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="137" y="78" font-size="12">实例 B</text><rect x="220" y="55" width="70" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="232" y="78" font-size="12">新增 C</text><text x="52" y="130" font-size="12" fill="#16a34a">任意请求发给任意实例</text></svg>
- title: 数据分片
  desc: 无法外置的数据按路由规则水平拆分到多机
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="76" height="80" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="90" font-size="12">分片 0</text><rect x="122" y="45" width="76" height="80" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="138" y="90" font-size="12">分片 1</text><rect x="214" y="45" width="76" height="80" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="230" y="90" font-size="12">分片 2</text><text x="42" y="150" font-size="12" fill="#6b7280">数据按路由规则水平拆分</text></svg>
- title: 自动伸缩
  desc: 按负载自动增减实例，容量随流量波动
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="30,140 90,130 150,90 210,60 280,40" fill="none" stroke="#3b82f6" stroke-width="2"/><polyline points="30,150 90,148 150,140 210,110 280,80" fill="none" stroke="#16a34a" stroke-width="2"/><text x="180" y="45" font-size="12" fill="#3b82f6">流量</text><text x="200" y="130" font-size="12" fill="#16a34a">实例数跟随</text></svg>
```

## 正文讲解

业务量涨了怎么办？两条路：垂直扩展（Scale Up）买更强的机器——32 核不够上 64 核，但单机性能有天花板且价格陡增；水平扩展（Scale Out）加更多普通机器——10 台不够上 100 台，便宜且几乎没有上限。可水平扩展有一个前提，很多团队第一次扩容时才痛苦地发现：应用必须无状态（Stateless）。

什么叫状态？任何「只存在于这台机器内存或磁盘上、换个实例就找不到」的数据。登录 Session 存在实例内存里，负载均衡把第二次请求分到别的实例，用户就被登出了；用户上传的头像写在本机磁盘，其他实例读不到；本地缓存在实例间不一致；写在本地文件里的定时任务进度，扩容后没人认领。这些状态让实例变成了「不可复制的孤岛」，加机器无法线性增加容量。

无状态化的改造套路很固定：Session 外置到 Redis 等集中存储（这也常与统一认证方案配合，见第 08 域）；文件上对象存储或共享存储；本地缓存改为可容忍失效的策略或直接使用分布式缓存；定时任务交给分布式调度框架统一分配。改造后任何实例等价，负载均衡可以把任意请求发给任意实例，扩缩容变成简单的加减小机器——这也是容器与自动伸缩（以 Kubernetes HPA 为例）能自动运转的前提。

数据层的状态没法简单外置，要用分片（Sharding）与一致性哈希把数据切到多台机器，那是另一门权衡的学问，本域前置知识点与第 06 域都有展开。

```quiz
- type: single
  question: 下列哪个设计最有利于服务的水平扩展？
  options:
    - 用户上传的附件保存到各实例的本地磁盘，就近读写最快
    - 登录 Session 存在各实例内存中，访问零网络延迟
    - 会话状态集中存 Redis，实例本身不保存任何请求间状态
    - 给每台实例分配固定的用户名单，用户只允许访问指定实例
  answer: 2
  explain: |-
    选项一错误：本地磁盘文件让实例间数据不可见，扩缩容或宕机即丢数据，是典型的有状态反模式。
    选项二错误：内存 Session 迫使负载均衡绑定会话（会话粘滞），实例宕机或扩容时用户集中掉线，弹性能力被锁死。
    选项三正确：状态外置后所有实例完全等价，可以任意增减并配合任意负载均衡策略，这正是水平扩展的前提。
    选项四错误：静态绑定放弃了负载均衡的调度能力，实例故障时其固定用户全部不可用，扩容还要重新分配名单。

- type: design
  question: 一个「单机登录服务」把 Session 存在进程内存、用户头像保存在本地磁盘、每分钟在本机跑一个清理临时账号的定时任务。请给出把它改造成可水平扩展服务的完整方案。
  rubric:
    - 指出内存 Session 与负载均衡的冲突：实例间会话不互通，会话粘滞阻碍弹性
    - Session 外置到 Redis 或等效集中存储，并说明过期策略与容量估算
    - 头像等本地文件迁移到对象存储或共享存储，访问路径改为 URL 或统一接口
    - 处理定时任务：改分布式调度（分片领取或选主执行），避免多实例重复执行
    - 指出本地缓存等隐式状态并给出处置：容忍不一致、缩短 TTL 或改集中缓存
    - 描述改造后的部署形态：实例等价，配合负载均衡与自动伸缩按负载增减
    - 异常处理：集中存储 Redis 故障时的降级策略（如强制重新登录的体验底线）
    - 权衡说明：外置状态引入网络往返与集中存储单点依赖，用延迟数据与高可用部署缓解
  reference: |-
    按「先识别、再外置、后验证」推进。
    第一步盘点全部状态来源：内存 Session、本地文件、本地定时任务、本地缓存，逐项列清单。
    第二步逐项外置：Session 迁移 Redis 并设置与原会话一致的过期时间，容量按在线用户数与会话大小估算；头像改存对象存储，数据库只存 URL；定时任务迁移到分布式调度框架，按分片领取任务或多实例选主执行，保证任一时刻一份工作只被一个实例持有；本地缓存要么容忍短暂不一致并缩短 TTL，要么改为集中缓存。
    第三步验证等价性：压测中随机摘除任一实例，用户无感知、任务无重复执行，即视为改造完成。
    权衡：Redis 引入一次内网往返（通常亚毫秒级）且成为新的关键依赖，需为其配置主从与哨兵等高可用，Redis 不可用时退回「强制重新登录」的体验底线并告警。
```
