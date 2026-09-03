---
id: cache-hot-big-key
title: 热点 Key 与大 Key 治理
module: 04-缓存
level: L2
hot2026: false
oneLiner: 热点 key 挤爆单分片、大 key 拖慢全实例，两类问题 key 要分开治理
prerequisites: [cache-redis-data]
links:
  - id: cache-redis-cluster
    reason: 集群分片下热点 key 单分片打满的问题更突出
  - id: cache-multilevel
    reason: 本地缓存扛热点读是多级架构的典型应用
interview:
  q: 什么是热点 Key 和大 Key？分别如何治理？
  points: 热点 Key 是访问集中于单个 key，把所在分片打满，治理靠本地缓存扛读、key 加随机后缀拆分与热点探测（如京东 JD-hotkey 毫秒级探测加多级缓存）；大 Key 是单个 value 过大，导致慢查询、阻塞与主从延迟，治理靠拆分、UNLINK 异步删除与 SCAN 排查；两者常同框出现但成因不同，面试要求分清
sources:
  - name: 京东云开发者《毫秒级热 key 探测框架设计与实践》
    url: https://developer.jdcloud.com/article/2855
  - name: 牛客网：热 key 探测设计与实践
    url: https://www.nowcoder.com/discuss/699031985506836480
  - name: SegmentFault：美团大规模 KV 存储挑战与架构实践
    url: https://segmentfault.com/a/1190000044714888
  - name: 牛客网：Redis 十大高频面试题详解
    url: https://www.nowcoder.com/discuss/775780163052236800
---

## 生活类比

两类问题用两个类比记住。热点 Key 像景区里唯一的小卖部：所有游客挤向同一家（访问集中），货架再大也扛不住——多开几家分店（拆分 key）或把热卖货铺到各个摊位（本地缓存）才是正解。大 Key 像一个一百公斤的巨型包裹：分拣传送带被它卡住（阻塞）、搬上搬下极慢（慢查询），拆成一堆小包裹（拆分）才顺畅。

- 类比成立的地方：前者的问题是「人太多」，后者的问题是「件太大」，症状与药方完全不同——分流与瘦身，正好对应两套治理手段。
- 类比失效的地方：现实中大包裹不会自己越变越大，而缓存里的大 key 常随业务累积悄悄膨胀，所以线上要定期排查，而不是出事才想起来。

## 动画分镜

分镜先呈现爆款流量涌向单个 key、所在分片被打满的画面，再依次演示本地缓存扛读与热点探测推送两个对策；随后镜头切换到大 key 的连锁危害，最后以「拆分、异步删除、渐进排查」的治理组合收尾。

```steps
- title: 爆款流量涌来
  desc: 秒杀爆款把全站读流量集中压到一个 key 上
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="90" r="18" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="20" y="95" font-size="13">洪峰</text><rect x="150" y="60" width="100" height="55" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="162" y="83" font-size="13">item 1001</text><text x="170" y="103" font-size="12">单个key</text><line x1="58" y1="90" x2="150" y2="90" stroke="#ef4444" stroke-width="3"/><text x="58" y="78" font-size="12">8万QPS集中</text></svg>
- title: 单分片被压垮
  desc: 集群里其余节点空闲，持有该 key 的节点 CPU 与带宽打满
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="80" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="42" y="85" font-size="12">分片A</text><text x="40" y="105" font-size="12">CPU 95%</text><rect x="135" y="60" width="55" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="145" y="95" font-size="12">分片B</text><rect x="210" y="60" width="55" height="60" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="220" y="95" font-size="12">分片C</text><text x="48" y="150" font-size="13">其余节点干瞪眼</text></svg>
- title: 本地缓存扛读
  desc: 各应用实例持有热点副本，大部分读不再落到分片
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="35" cy="60" r="13" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="24" y="65" font-size="11">读</text><rect x="75" y="35" width="95" height="42" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="88" y="52" font-size="12">本地缓存</text><text x="92" y="70" font-size="11">热点副本</text><rect x="215" y="60" width="85" height="55" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2" opacity="0.5"/><text x="230" y="92" font-size="12">分片A</text><line x1="48" y1="60" x2="75" y2="56" stroke="#22c55e" stroke-width="2"/><text x="70" y="130" font-size="12">大部分读被进程内消化</text></svg>
- title: 热点探测加速
  desc: 热点探测框架毫秒级识别热点，自动推送副本到各实例
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="70" width="85" height="45" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="38" y="90" font-size="12">热点探测</text><text x="45" y="106" font-size="11">毫秒级</text><rect x="150" y="35" width="145" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="160" y="57" font-size="12">推送副本到各实例</text><rect x="150" y="90" width="145" height="34" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="168" y="112" font-size="12">如 JD-hotkey 框架</text><line x1="110" y1="88" x2="150" y2="58" stroke="#22c55e" stroke-width="2"/><line x1="110" y1="98" x2="150" y2="105" stroke="#6366f1" stroke-width="2"/></svg>
- title: 大key连锁危害
  desc: 超大 value 造成慢查询、阻塞排队与主从延迟放大
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="95" height="70" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="42" y="85" font-size="12">大key</text><text x="36" y="105" font-size="11">数MB value</text><rect x="200" y="35" width="100" height="28" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="220" y="54" font-size="12">慢查询</text><rect x="200" y="75" width="100" height="28" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="215" y="94" font-size="12">阻塞排队</text><rect x="200" y="115" width="100" height="28" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="205" y="134" font-size="12">主从延迟放大</text><line x1="120" y1="90" x2="200" y2="50" stroke="#f59e0b" stroke-width="2"/><line x1="120" y1="90" x2="200" y2="90" stroke="#f59e0b" stroke-width="2"/><line x1="120" y1="90" x2="200" y2="128" stroke="#f59e0b" stroke-width="2"/></svg>
- title: 治理组合拳
  desc: 热点靠分流，大 key 靠瘦身，两条线各自对症
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="35" width="130" height="36" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="52" y="58" font-size="13">拆分成小key</text><rect x="170" y="35" width="125" height="36" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="185" y="58" font-size="13">UNLINK 异步删</text><rect x="25" y="85" width="130" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="45" y="108" font-size="13">SCAN 渐进排查</text><rect x="170" y="85" width="125" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="182" y="108" font-size="13">bigkeys 找大key</text><rect x="60" y="138" width="200" height="26" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="85" y="156" font-size="12">热点管分流 大key管瘦身</text></svg>
```

## 正文讲解

热点 Key 与大 Key 是最常见的两类「问题 key」，面试里经常同框出现，却必须分清：前者是访问分布问题，后者是数据体积问题。

热点 Key 指突发场景下单个 key 承接极高的 QPS，典型如秒杀爆款与热搜话题。在集群中危害被放大：无论分片多均匀，一个 key 只落在一个分片上，该节点的 CPU、带宽与连接被单独打满，其余节点干瞪眼。治理三板斧：一是本地缓存扛读，在应用进程内保存热点副本，把大部分读流量挡在网络之外；二是 key 拆分，给 key 加随机后缀（如 item#0 到 item#9）写成多份，读写随机打散到不同槽，代价是需要聚合与一致性维护；三是热点探测，如京东开源的 JD-hotkey 框架，毫秒级感知热点并自动推送到各实例的本地缓存，官方称其支撑 618 大促、本地缓存承接了一半以上的访问。

大 Key 指 value 体积过大，如数 MB 的 String 或百万成员的集合。危害是链式的：大命令执行慢形成慢查询；主流部署下单线程模型被阻塞，所有请求跟着排队；主从同步与数据迁移被放大，造成主从延迟；内存分布倾斜让部分节点先爆。治理上：业务侧拆分成多个小 key；删除不要用同步的 DEL，改用 UNLINK 交后台异步回收；排查用 SCAN 渐进遍历或 redis-cli 的 bigkeys 模式找出大 key，切忌用 KEYS 全量扫描。

一句话总结：热点 key 靠分流，大 key 靠瘦身；先分清「访问太集中」还是「value 太大」，再对症下药。

```quiz
- type: multi
  question: 关于热点 Key 与大 Key，下列说法正确的有哪些？
  options:
    - 热点 Key 的根源是访问集中于单个 key，在集群中会把持有它的分片单独打满
    - 大 Key 指 value 体积过大，可能造成慢查询、主线程阻塞与主从同步延迟
    - 给大 Key 设置更长的过期时间即可消除它的危害
    - 删除大 Key 应优先用 UNLINK 异步删除，而不是 DEL 同步删除
  answer: [0, 1, 3]
  explain: |-
    选项 A 对：热点 Key 的本质是访问集中，分片只解决数据分布、解决不了单个 key 的集中访问，其所在节点会被单独过载。
    选项 B 对：大 Key 的定义就是单个 value 过大，大命令读写耗时、阻塞主线程、放大主从同步开销，是它危害的三个典型表现。
    选项 C 错：过期时间只控制 key 何时失效，与它存在期间的体积无关；大 Key 存续期间照样拖慢读写与同步，正确做法是拆分与异步删除。
    选项 D 对：DEL 对大 Key 是同步逐个回收，会长时间阻塞主线程；UNLINK 把回收交给后台线程异步完成，是大 Key 删除的标准做法。
- type: scenario
  scenario: |-
    大促零点，某爆款商品详情 key 瞬时 8 万 QPS。集群共 6 个分片，监控显示持有该 key 的节点 CPU 95%、带宽打满，其余 5 个分片负载不足 15%，大量请求超时。
  question: 最对症的处置组合是？
  options:
    - 把该节点的内存与 CPU 配置提升一倍，硬扛流量
    - 应用进程内用本地缓存承接该 key 的读，并接入热点探测把热点副本推送各实例；写场景再考虑加随机后缀打散
    - 给该 key 设置更长的过期时间，避免失效回源
    - 把集群扩容到 60 个分片，让数据更分散
  answer: 1
  explain: |-
    选项 A 错：单 key 的请求量不变，升配只是推迟打满的时刻，8 万 QPS 持续涌向一个节点迟早还会过载，治标不治本。
    选项 B 对：热点问题的根因是访问集中于单 key，本地缓存把读挡在进程内、热点探测毫秒级感知并推送副本（JD-hotkey 的核心思路），必要时随机后缀把读写打散到多个槽，三招正面化解单点压力。
    选项 C 错：这是过载而非失效问题，key 一直存在并被命中，延长过期时间与单分片打满毫无关系。
    选项 D 错：一个 key 只会落在一个分片上，分片再多也改变不了它被单独打满的命运，扩分片解决的是数据量问题。
- type: code
  question: 模拟热点 key 加随机后缀分片后的负载分布：热点 key "hot" 加后缀 i（0 到 n-1）拆成多个 key，每个请求按所选后缀路由到分片（"hot" 的字符编码之和与后缀号相加后对分片数 m 取模），返回长度为 m 的数组，元素为各分片承接的请求数。
  entry: shardLoad
  starter: |-
    function shardLoad(n, m, requests) {
      // n 为随机后缀数量，后缀为 0 到 n-1
      // m 为集群分片数
      // requests 为每个请求选择的后缀编号数组（模拟随机打散的结果）
      // 先计算 "hot" 的字符编码之和 base，后缀 i 的分片号为 (base + i) % m
      // 返回长度为 m 的数组，元素为各分片承接的请求数
    }
  tests:
    - input: [3, 3, [0, 1, 2, 0, 1, 2]]
      expect: [2, 2, 2]
      name: 三后缀轮转时各分片均衡
    - input: [1, 3, [0, 0, 0, 0]]
      expect: [0, 4, 0]
      name: 不拆分时全部压到单分片
    - input: [2, 4, [0, 1, 0, 1, 1]]
      expect: [3, 0, 0, 2]
      name: 两后缀分散到不同分片
    - input: [3, 2, [0, 1, 2, 2, 1, 0]]
      expect: [2, 4]
      name: 分片少于后缀时按模路由
    - input: [3, 3, []]
      expect: [0, 0, 0]
      name: 无请求时各分片为零
  solution: |-
    function shardLoad(n, m, requests) {
      let base = 0;
      for (const ch of "hot") {
        base += ch.charCodeAt(0);
      }
      const dist = new Array(m).fill(0);
      for (const s of requests) {
        dist[(base + s) % m]++;
      }
      return dist;
    }
  hint: 先累加 "hot" 的字符编码得到 base，再遍历请求把 (base 加后缀号) 对 m 取模的位置计数加一。
```
