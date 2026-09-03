---
id: cache-multilevel
title: 多级缓存架构
module: 04-缓存
level: L3
hot2026: false
oneLiner: 本地、分布式到源站的多层缓存逐层拦截读请求
prerequisites: [cache-local, cache-eviction]
links:
  - id: cache-local
    reason: 本地缓存是多级架构中离应用最近的一层
  - id: cache-breakdown
    reason: 多级化后热点失效问题仍在，需配合互斥与预热
  - id: arch-ratelimit
    reason: 穿透到源站的剩余流量需要限流兜底
interview:
  q: 为什么要做多级缓存？会引入哪些新问题？
  points: 逐层拦截让越靠近用户的层响应越快，源站压力越小；代价是层级越多一致性与失效越复杂，本地缓存实例间不一致需要短 TTL 或广播失效，还要处理热点同步、容量与回源风暴
sources:
  - name: 美团技术团队《缓存那些事》
    url: https://tech.meituan.com/2017/03/17/cache-about.html
  - name: 京东云开发者《毫秒级热 key 探测框架设计与实践》
    url: https://developer.jdcloud.com/article/2855
  - name: GitHub：facebook/CacheLib
    url: https://github.com/facebook/CacheLib
---

## 生活类比

机场的多级补给：飞机上的迷你吧（本地缓存）→ 登机口便利店（分布式缓存）→ 机场大仓库（数据库源站）。渴了先问迷你吧，空了去便利店，再空了才去仓库。

- 类比成立的地方：越近越快、逐层拦截，每一层只服务上一层取空后的流量；仓库永远是最全但最慢的源头。
- 类比失效的地方：每架飞机的迷你吧各有一份，价格与库存可能都不同（实例不一致），现实里没人会为绝对一致强迫所有飞机实时同步；而多级缓存必须用短 TTL、广播失效等手段认真管理这种不一致。

## 动画分镜

分镜从「只有一层 Redis 为什么不够」的痛点讲起，逐层叠加本地缓存与 CDN 形成完整链路图；再用一次读请求演示四层逐级查找与回填；最后镜头切到失效管理，展示写路径广播删除各层缓存的画面。

```steps
- title: 单层的瓶颈
  desc: 每次读都要一跳网络，Redis 自身容量与吞吐也开始吃紧
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="100" height="55" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="48" y="92" font-size="13">应用集群</text><rect x="200" y="60" width="95" height="55" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="220" y="92" font-size="13">Redis 单层</text><line x1="125" y1="88" x2="200" y2="88" stroke="#ef4444" stroke-width="3"/><text x="122" y="75" font-size="13">全部读走网络</text></svg>
- title: 叠加本地层
  desc: 进程内缓存承接最热读，微秒级返回不经网络
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="130" height="34" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="40" y="52" font-size="13">本地缓存层</text><rect x="185" y="30" width="110" height="34" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="215" y="52" font-size="13">Redis 层</text><rect x="185" y="100" width="110" height="34" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="205" y="122" font-size="13">数据库源站</text><line x1="150" y1="47" x2="185" y2="47" stroke="#94a3b8" stroke-width="2"/><line x1="240" y1="64" x2="240" y2="100" stroke="#94a3b8" stroke-width="2"/><text x="20" y="150" font-size="13">热点读留在进程内</text></svg>
- title: 前端再加一层
  desc: CDN 与网关拦截静态资源，读链路延长到用户附近
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="20" width="270" height="28" rx="6" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="90" y="39" font-size="13">CDN 与网关层</text><rect x="25" y="60" width="270" height="28" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="90" y="79" font-size="13">本地缓存层</text><rect x="25" y="100" width="270" height="28" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="105" y="119" font-size="13">Redis 层</text><rect x="25" y="140" width="270" height="28" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="118" y="159" font-size="13">数据库</text></svg>
- title: 读请求逐层走
  desc: 先本地、再 Redis、仍未命中才互斥回源并逐层回填
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="30" cy="90" r="14" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="22" y="95" font-size="12">读</text><rect x="75" y="60" width="70" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="88" y="95" font-size="12">本地</text><rect x="170" y="60" width="65" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="185" y="95" font-size="12">Redis</text><rect x="255" y="60" width="55" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="262" y="95" font-size="12">源站</text><line x1="44" y1="90" x2="75" y2="90" stroke="#22c55e" stroke-width="2"/><line x1="145" y1="90" x2="170" y2="90" stroke="#f59e0b" stroke-width="2"/></svg>
- title: 写路径清各层
  desc: 更新后删 Redis，再经广播删除各实例本地缓存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="70" width="90" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="42" y="95" font-size="13">更新库</text><circle cx="175" cy="90" r="26" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="152" y="86" font-size="12">广播删除</text><text x="158" y="102" font-size="12">各实例</text><rect x="240" y="35" width="60" height="30" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="252" y="55" font-size="12">本地A</text><rect x="240" y="75" width="60" height="30" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="252" y="95" font-size="12">本地B</text><rect x="240" y="115" width="60" height="30" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="252" y="135" font-size="12">本地C</text><line x1="201" y1="90" x2="240" y2="52" stroke="#ef4444" stroke-width="2"/><line x1="201" y1="90" x2="240" y2="90" stroke="#ef4444" stroke-width="2"/><line x1="201" y1="90" x2="240" y2="128" stroke="#ef4444" stroke-width="2"/></svg>
- title: 一致与兜底
  desc: 短 TTL 控不一致窗口，限流熔断防回源风暴打垮源站
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="130" height="42" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="40" y="65" font-size="13">短TTL与广播失效</text><rect x="170" y="40" width="125" height="42" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="190" y="65" font-size="13">限流熔断兜底</text><rect x="25" y="105" width="270" height="36" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="60" y="128" font-size="13">监控各层命中率与回源QPS</text></svg>
```

## 正文讲解

只有一层 Redis 为什么还不够？一次 Redis 读要走一次网络往返，约零点几到一毫秒；当单集群 QPS 上到几十万，这部分网络开销与 Redis 自身的容量都会成为瓶颈。多级缓存（Multi-level Cache）的思路是：把缓存分层部署，越靠近调用方越快、越小、越容忍不一致，越靠近源站越完整。

一个典型的电商读链路有四层：客户端与 CDN 拦截静态资源；应用进程内的本地缓存承接最热的读，微秒级返回；本地未命中查 Redis，毫秒级返回；最后才回源数据库，并逐层回填。理想情况下，九成以上的读流量被前两层消化，数据库只见到零星回源。

层级越多，新的问题也越多。第一是实例不一致：本地缓存每个进程一份，更新后必须广播失效或依赖短 TTL 自然过期，否则不同用户在不同机器上看到不同的值。第二是失效复杂度：写路径要同时清理本地层与分布式层，任何一层漏删都会留下顽固旧值，常用方案是消息广播删除加订阅 binlog 兜底。第三是热点与回源风暴：某一层集中失效时回源仍可能击穿，需要互斥重建；穿透到源站的流量还要有限流兜底。

多级缓存的本质是分层的取舍：用更多的层换更低的平均延迟与更高的整体吞吐，用更复杂的一致性管理换取数据库的安全。是否值得加一层，永远取决于业务能容忍多陈旧的数据、愿意维护多少失效逻辑。

```quiz
- type: design
  question: 请为电商商品详情页设计一套多级缓存方案，覆盖分层、读写路径、失效策略与异常处理。
  background: |-
    日活千万，商品详情读 QPS 峰值约 20 万，读多写少；价格与库存展示允许秒级陈旧，下单扣减必须强一致；Redis 集群偶发抖动。
  rubric:
    - 能划分至少三层并说明各自职责与典型命中顺序：本地缓存、分布式缓存、数据库源站
    - 读路径正确：先本地、未命中查 Redis、仍未命中互斥回源数据库并逐层回填
    - 本地缓存设置了较短 TTL 或容量上限，并能解释这是为控制实例间不一致窗口
    - 写路径有完整失效方案：更新后删除 Redis 缓存，并经广播或消息删除各实例本地缓存
    - 考虑热点场景：大促前依据运营数据预热热点商品到本地与 Redis
    - 异常处理完备：Redis 不可用时本地缓存兜底加接口限流降级，回源用互斥防击穿
    - 给出可观测指标：各层命中率、回源 QPS、缓存与库的不一致时长
    - 说明权衡：展示字段接受秒级陈旧换性能，下单扣减绕过缓存直读数据库保强一致
  reference: |-
    链路设计为四层：CDN 拦截静态资源，应用进程内本地缓存（容量受控、TTL 数秒）承接热点读，Redis 集群（TTL 分钟级加随机抖动）做主缓存，数据库为源站。读路径逐层查找、逐层回填，回源用互斥锁防击穿。写路径先更新数据库，再删 Redis，并通过消息广播让全部实例删除对应本地缓存，同时订阅 binlog 做二次删除兜底。大促前依据运营榜单预热热点商品。监控各层命中率与回源 QPS，命中率骤降自动告警。价格展示走缓存、容忍秒级陈旧；下单扣库存绕过缓存直写数据库，保证资金安全。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="15" width="280" height="24" rx="6" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="98" y="32" font-size="13">客户端与 CDN 层</text><rect x="20" y="53" width="86" height="24" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="30" y="70" font-size="13">本地缓存A</text><rect x="117" y="53" width="86" height="24" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="127" y="70" font-size="13">本地缓存B</text><rect x="214" y="53" width="86" height="24" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="224" y="70" font-size="13">本地缓存C</text><rect x="20" y="95" width="280" height="24" rx="6" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="110" y="112" font-size="13">Redis 集群主缓存</text><rect x="20" y="137" width="280" height="24" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="125" y="154" font-size="13">MySQL 源站</text></svg>
- type: single
  question: 引入进程内本地缓存作为多级缓存的第一层后，最需要警惕的新问题是？
  options:
    - 本地缓存读取延迟反而高于远程缓存
    - 多个应用实例的本地副本可能不一致，不同用户看到不同的值
    - 本地缓存会直接打垮数据库
    - 本地缓存无法设置过期时间
  answer: 1
  explain: |-
    选项 A 错：本地缓存读进程内存，没有网络往返，延迟必然低于远程缓存。
    选项 B 对：每个实例各持一份副本，无法在同一瞬间全部更新，短 TTL 或广播失效正是为了压缩这个不一致窗口。
    选项 C 错：方向相反，本地缓存是在替数据库挡流量；它带来的风险是失效与不一致，而不是压垮数据库。
    选项 D 错：主流本地缓存组件都支持 TTL 与容量上限，这恰恰是控制不一致的标配手段。
```
