---
id: cache-avalanche
title: 缓存雪崩
module: 04-缓存
level: L2
hot2026: false
oneLiner: 大量 key 同时失效或缓存整体宕机，洪峰压垮数据库
prerequisites: [cache-pattern]
links:
  - id: cache-breakdown
    reason: 与击穿按失效范围区分，一个是大量 key 一个是单热点
  - id: cache-penetration
    reason: 与穿透按数据是否存在区分
  - id: arch-circuit
    reason: 雪崩发生后的止损手段是限流与熔断
interview:
  q: 缓存雪崩和击穿有什么区别？如何预防雪崩？
  points: 雪崩是大面积 key 同时失效或缓存实例整体不可用，影响大量 key；击穿只是单个热点 key 过期瞬间的并发回源；预防手段有过期时间加随机抖动、多级缓存、缓存集群高可用与预热，以及限流熔断兜底
sources:
  - name: 牛客网：腾讯面试缓存穿透、击穿和雪崩
    url: https://www.nowcoder.com/discuss/757655282469134336
  - name: 阿里云开发者社区《Redis 缓存穿透和雪崩相关概念》
    url: https://developer.aliyun.com/article/1098715
  - name: CSDN《Redis 面试题——缓存雪崩、穿透、击穿问题》
    url: https://blog.csdn.net/m0_74007708/article/details/137069055
---

## 生活类比

高速公路收费站。缓存像一排 ETC 通道，日常分流走绝大部分车流；某天所有通道同时瘫痪（大量 key 集中过期，或缓存集群整体宕机），全部车流涌向唯一的人工窗口（数据库），立即堵死。

- 类比成立的地方：失效范围是「整排通道」而非「一条车道」，对应雪崩的大面积特征；后果是后方道路（上游服务）连带拥堵，对应级联过载。
- 类比失效的地方：单个 ETC 车道坏了只是那条道要绕行，对应的是击穿（单个热点），别把两者混为一谈；现实中收费站瘫痪是意外，缓存雪崩往往源于自己把过期时间设成了同一个值。

## 动画分镜

分镜先呈现批量任务给所有 key 设置同一过期时间的画面；时钟转到失效时刻，大量 key 同时消失，流量洪峰冲向数据库，数据库曲线垂直拉升；随后展示随机抖动把失效点在时间轴上摊开的对比图；最后定格在集群高可用与限流熔断的双保险画面。

```steps
- title: 集中设置过期
  desc: 批量导入的数据被统一设了相同的过期时间
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="60" height="40" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="45" y="70" font-size="12">key1</text><rect x="110" y="45" width="60" height="40" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="125" y="70" font-size="12">key2</text><rect x="190" y="45" width="60" height="40" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="205" y="70" font-size="12">key3</text><text x="60" y="130" font-size="13">TTL 全部等于 86400 秒</text></svg>
- title: 整点集体失效
  desc: 到点后大量 key 在同一时刻从缓存消失
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="60" r="26" fill="#ffffff" stroke="#ef4444" stroke-width="3"/><line x1="60" y1="60" x2="60" y2="42" stroke="#ef4444" stroke-width="3"/><line x1="60" y1="60" x2="74" y2="66" stroke="#ef4444" stroke-width="2"/><text x="105" y="55" font-size="13">零点整</text><rect x="105" y="70" width="170" height="34" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="118" y="92" font-size="13">缓存大面积清空</text></svg>
- title: 洪峰涌向数据库
  desc: 原本被缓存挡住的读请求全部落到数据库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="60" rx="8" fill="#ffffff" stroke="#ef4444" stroke-width="2"/><text x="32" y="95" font-size="13">缓存失效</text><rect x="215" y="60" width="85" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="232" y="95" font-size="13">数据库</text><line x1="100" y1="75" x2="215" y2="75" stroke="#ef4444" stroke-width="3"/><line x1="100" y1="90" x2="215" y2="90" stroke="#ef4444" stroke-width="3"/><line x1="100" y1="105" x2="215" y2="105" stroke="#ef4444" stroke-width="3"/><text x="105" y="65" font-size="13">全部读流量</text></svg>
- title: 数据库被打垮
  desc: 连接池耗尽、响应超时，故障沿调用链向上蔓延
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="30,130 80,125 130,115 180,90 230,50 290,30" fill="none" stroke="#ef4444" stroke-width="3"/><text x="40" y="160" font-size="13">数据库负载曲线</text><text x="150" y="40" font-size="13">垂直飙升</text></svg>
- title: 抖动打散过期
  desc: 给过期时间叠加随机偏移，让失效点在时间轴上摊开
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="120" x2="300" y2="120" stroke="#94a3b8" stroke-width="2"/><line x1="60" y1="120" x2="60" y2="80" stroke="#22c55e" stroke-width="3"/><line x1="130" y1="120" x2="130" y2="90" stroke="#22c55e" stroke-width="3"/><line x1="200" y1="120" x2="200" y2="85" stroke="#22c55e" stroke-width="3"/><line x1="265" y1="120" x2="265" y2="95" stroke="#22c55e" stroke-width="3"/><text x="40" y="70" font-size="13">失效点分散</text><text x="20" y="150" font-size="13">TTL 加随机抖动</text></svg>
- title: 高可用与兜底
  desc: 缓存集群多副本防整体宕机，限流熔断保数据库不挂
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="35" width="120" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="42" y="57" font-size="13">集群主从高可用</text><rect x="170" y="35" width="120" height="34" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="190" y="57" font-size="13">限流熔断兜底</text><rect x="30" y="90" width="260" height="40" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="105" y="115" font-size="13">数据库收到的是涓流</text></svg>
```

## 正文讲解

凌晨的定时任务给 200 万条新数据统一设置了 86400 秒的过期时间。第二天零点刚过，这些 key 在几秒内同时消失，缓存命中率从 92% 跌到 3%，原本被挡住的读请求像决堤一样涌进数据库，CPU 与磁盘 I/O 双双打满，接口超时蔓延到整个应用。这是缓存雪崩（Cache Avalanche）的典型一幕：大量 key 在几乎同一时刻集中失效，或者缓存集群整体宕机，导致数据库在瞬间承接全部读流量。

雪崩、击穿、穿透的区分是面试高频题，判别只看两点：数据存在吗？失效范围多大？数据不存在、每次回源是穿透；一个热点 key 过期瞬间的并发回源是击穿；大面积 key 同时失效或缓存不可用是雪崩。

预防从两个方向入手。第一，别让失效同时发生：给过期时间叠加随机抖动（Jitter），例如基础值加零到五分钟的随机偏移，让 key 在时间轴上摊开失效；重要数据用多级缓存，本地层撑住分布式层失效的间隙。第二，别让缓存整体趴下：缓存集群做主从复制与自动故障转移，上线前预热避免冷启动。最后必须有兜底：对回源流量限流，数据库出现征兆时熔断降级——宁可让部分请求失败，也不能让数据库跟着陪葬，否则故障会沿着调用链升级为全局事故。

```quiz
- type: single
  question: 下列哪种情形属于缓存雪崩？
  options:
    - 单个热点 key 过期瞬间被高并发同时打向数据库
    - 批量导入的 key 设了相同的过期时间，次日同一时刻集中失效，数据库 CPU 飙升
    - 查询不存在的订单号，每次都落到数据库
    - 更新商品后，缓存里还是旧价格
  answer: 1
  explain: |-
    选项 A 错：这是缓存击穿，失效范围是单个热点 key，不是大面积。
    选项 B 对：大量 key 因相同 TTL 在同一时刻集中失效，数据库瞬间承接全部读流量，是「过期时间集中」这一最典型成因的雪崩。
    选项 C 错：这是缓存穿透，特征是数据不存在导致的必然回源，与大面积失效无关。
    选项 D 错：这是缓存一致性问题，表现是读到旧值，不会造成数据库流量洪峰。
- type: scenario
  scenario: |-
    系统有 100 万个预热 key，过期时间统一设为今天零点。零点刚过，数据库 QPS 从 2000 涨到 5 万，磁盘 I/O 打满，大量接口超时。
  question: 下列整改方案哪一组最合理？
  options:
    - 把这批 key 的过期时间统一加长到 48 小时
    - 在过期时间上叠加随机抖动，并补齐多级缓存或限流兜底
    - 把数据库换成性能更强的机器，硬扛回源洪峰
    - 手动清空剩余缓存，让系统彻底冷启动重来
  answer: 1
  explain: |-
    选项 A 错：统一加长只是把集中失效推迟到 48 小时后的同一时刻，问题原样复现且规模更大。
    选项 B 对：随机抖动让失效点在时间轴上摊开，从成因上化解「同时失效」；多级缓存与限流再提供纵深防御，是治本加兜底的组合。
    选项 C 错：升级硬件成本高且只是抬高承受上限，失效模式没变，下次洪峰照样打满。
    选项 D 错：清空缓存会让所有请求立即回源，人为制造一次更彻底的雪崩。
- type: judge
  question: 判断：缓存雪崩只可能由大量 key 同时过期引起，缓存服务整体宕机不算雪崩。
  answer: false
  explain: 错。雪崩的定义是「缓存这一层大面积失去拦截能力」，两大成因都算：一是大量 key 同时刻集中失效，二是缓存实例整体不可用（宕机、网络故障）。两者后果相同——数据库瞬间承接全部读流量，因此高可用部署与限流兜底同样是雪崩的预防手段。
- type: code
  question: 实现雪崩风险检测器：给定每个 key 的过期时间戳，返回同一时刻过期 key 数量的最大值。
  entry: peakExpiry
  starter: |-
    function peakExpiry(expiries) {
      // expiries 为每个 key 的过期时间戳数组
      // 返回同一时刻过期的 key 数量的最大值，用于评估雪崩风险
      // 例如 [100, 100, 200] 中有 2 个 key 同时在 100 过期，峰值为 2
    }
  tests:
    - input: [[100, 100, 100, 200]]
      expect: 3
      name: 三个key同刻过期
    - input: [[1, 2, 3, 4]]
      expect: 1
      name: 完全错开无风险
    - input: [[7, 7, 8, 8, 9]]
      expect: 2
      name: 两组各两个同刻
    - input: [[]]
      expect: 0
      name: 空数组峰值为零
  solution: |-
    function peakExpiry(expiries) {
      const count = new Map();
      let peak = 0;
      for (const t of expiries) {
        const c = (count.get(t) || 0) + 1;
        count.set(t, c);
        if (c > peak) {
          peak = c;
        }
      }
      return peak;
    }
  hint: 用哈希表统计每个时间戳出现的次数，遍历时维护最大值即可。
```
