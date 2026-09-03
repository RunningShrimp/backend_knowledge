---
id: cache-valkey
title: Valkey 与 Dragonfly：缓存替代品浪潮
module: 04-缓存
level: L2
hot2026: true
oneLiner: 许可证风波后，缓存引擎多了开源新选择
prerequisites: [cache-redis-data]
links:
  - id: cache-redis-cluster
    reason: 分片与高可用语义在替代品上同样适用
  - id: cache-redis-data
    reason: 数据结构与命令的兼容性是替换评估的基准
interview:
  q: Redis 换成 Valkey 对业务代码有影响吗？
  points: 协议兼容迁移成本低；托管服务默认引擎变化；关注许可证与生态工具链差异
sources:
  - name: Linux Foundation 博客：A Year of Valkey
    url: https://www.linuxfoundation.org/blog/a-year-of-valkey
  - name: Valkey 官网
    url: https://valkey.io/
  - name: GitHub：dragonflydb/dragonfly
    url: https://github.com/dragonflydb/dragonfly
  - name: The Register：A year on, Valkey charts path to v9
    url: https://www.theregister.com/software/2025/05/15/a-year-on-valkey-charts-path-to-v9-after-break-from-redis/852499
---

## 生活类比

一家知名连锁餐厅（Redis）突然修改了加盟条款，部分配方不再开放。行业协会（Linux Foundation）随即组织原班厨师另立门户，开出一家配方几乎一模一样的新店（Valkey）——菜单不变，老顾客无缝换店；同一条街上还有一家重新设计了厨房的新店（Dragonfly），一个厨师守一个灶台（thread-per-core），同时出餐量高出许多。

- 类比成立的地方：配方与菜单不变对应协议与命令兼容、迁移成本低；行业协会背书对应中立基金会治理与 BSD 许可；新厨房对应重写架构换来的高吞吐。
- 类比失效的地方：换餐厅只要换张门卡，换缓存引擎却要回归测试主从、持久化、监控与客户端行为——「协议兼容」不等于「零迁移成本」。

## 动画分镜

分镜从 2024 年 Redis 修改许可证的风波讲起，展示社区在 Linux Foundation 下分叉出 Valkey、云厂商把托管默认引擎切到 Valkey 的连锁反应；再引入以多线程架构重写的新玩家 Dragonfly；最后落到选型视角——协议兼容、默认引擎与许可证三条线索。

```steps
- title: 许可证风波
  desc: 2024 年 Redis 改用非 OSI 开源许可证，引发社区与厂商震动
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="105" y="55" width="110" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="130" y="82" font-size="13">Redis</text><text x="118" y="102" font-size="12">修改许可证</text><text x="48" y="150" font-size="13">2024 年起不再被认定为开源</text></svg>
- title: 社区分叉
  desc: Linux Foundation 主导诞生 Valkey，BSD 协议、近 50 家公司参与
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="90" height="55" rx="8" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="46" y="92" font-size="13">社区分叉</text><rect x="185" y="55" width="110" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="212" y="80" font-size="13">Valkey</text><text x="202" y="102" font-size="11">BSD 协议</text><line x1="120" y1="85" x2="185" y2="85" stroke="#22c55e" stroke-width="3"/><text x="112" y="74" font-size="11">Linux Foundation</text></svg>
- title: 云厂商转向
  desc: AWS、GCP 等托管服务新建实例的默认引擎改为 Valkey
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="270" height="30" rx="6" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="68" y="60" font-size="12">托管服务新实例默认引擎改为 Valkey</text><rect x="25" y="90" width="130" height="34" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="46" y="112" font-size="12">AWS ElastiCache</text><rect x="165" y="90" width="130" height="34" rx="6" fill="#f1f5f9" stroke="#94a3b8" stroke-width="2"/><text x="193" y="112" font-size="12">Google Cloud</text><text x="62" y="155" font-size="12">默认选项变化要写进选型认知</text></svg>
- title: 独立演进
  desc: 2025-10 发布 Valkey 9.0，原子 slot 迁移等集群能力落地
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="55" width="200" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="88" y="82" font-size="13">Valkey 9.0（2025-10）</text><text x="86" y="103" font-size="12">原子 slot 迁移等集群能力</text><text x="70" y="150" font-size="12">独立演进节奏与长期支持承诺</text></svg>
- title: 架构新玩家
  desc: Dragonfly 以 thread-per-core 多线程架构兼容 Redis API
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="260" height="90" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="95" y="70" font-size="13">Dragonfly 多线程架构</text><rect x="45" y="85" width="70" height="34" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="60" y="106" font-size="11">核1线程</text><rect x="125" y="85" width="70" height="34" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="140" y="106" font-size="11">核2线程</text><rect x="205" y="85" width="70" height="34" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="220" y="106" font-size="11">核3线程</text><text x="42" y="158" font-size="12">兼容 Redis API 宣称最高约25倍吞吐</text></svg>
- title: 选型新常态
  desc: 协议兼容降低迁移成本，许可证与生态工具链进入选型清单
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="130" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="45" y="58" font-size="12">协议兼容</text><text x="45" y="74" font-size="12">迁移成本低</text><rect x="170" y="40" width="125" height="40" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="185" y="58" font-size="12">许可证入清单</text><text x="190" y="74" font-size="12">BSD 三许可 BSL</text><rect x="25" y="95" width="270" height="34" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/><text x="42" y="117" font-size="12">评估生态工具链：客户端 持久化 监控 配套</text><rect x="60" y="142" width="200" height="26" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="72" y="160" font-size="12">先确认托管实例的默认引擎是什么</text></svg>
```

## 正文讲解

2024 年，Redis 宣布后续版本改用 RSALv2 与 SSPLv1 等非 OSI 开源许可证，把它当作基础设施分发的云厂商首当其冲，社区随即分叉：Linux Foundation 牵头成立 Valkey 项目，基于 Redis 7.2.4 的最后开源版本、采用 BSD 协议，项目一周年时已有近 50 家公司参与。云托管服务跟进迅速，AWS ElastiCache 与 Google Cloud 的新建实例默认引擎相继改为 Valkey；2025 年 10 月发布的 Valkey 9.0 继续独立演进，带来原子 slot 迁移等集群能力，并给出长期支持承诺。

另一条路线是重写而非分叉：Dragonfly 采用 thread-per-core 加 shared-nothing 的多线程架构，充分利用现代多核与大内存硬件，宣称相对 Redis 有最高约 25 倍吞吐（每秒 380 万级请求），同时兼容 Redis 与 Memcached 的 API。

截至 2026-09，这股替代品浪潮对后端工程师的影响落在三点。其一，迁移成本可控：Valkey 与 Redis 协议兼容，客户端与业务代码基本不用改，评估重点放在主从、持久化、监控等配套差异。其二，托管服务默认引擎已变化，新建实例时要先确认拿到的是 Valkey 还是 Redis。其三，许可证成为选型的正式条款：自建与二次分发场景要核对 BSD、Redis 8 的三许可证与 Dragonfly 的 BSL 之间的差异，把引擎选择与退出成本写进技术方案。

```quiz
- type: single
  question: 关于 Valkey 与 Dragonfly，下列说法正确的是？
  options:
    - Valkey 由 Linux Foundation 治理、采用 BSD 协议，与 Redis 协议兼容，迁移成本较低
    - Valkey 要求业务代码大幅修改才能替换 Redis
    - Dragonfly 采用单线程模型处理所有请求，与早期 Redis 一样
    - 各云厂商的托管缓存服务只能运行 Redis 官方版本
  answer: 0
  explain: |-
    选项 A 对：Valkey 是 Linux Foundation 下的 BSD 项目，基于 Redis 7.2.4 分叉、协议兼容，客户端与业务代码基本无需改动，这是它成为托管默认引擎的基础。
    选项 B 错：协议兼容是 Valkey 的核心卖点，替换的重点工作在主从、持久化、监控等配套验证，而不是改业务代码。
    选项 C 错：Dragonfly 的定位恰恰相反，它以 thread-per-core 的多线程架构榨取多核性能，宣称相对 Redis 有数十倍吞吐。
    选项 D 错：主流云厂商托管服务已把新建实例的默认引擎改为 Valkey，Redis 官方版与 Valkey 通常都可选。
- type: scenario
  scenario: |-
    某公司自建 Redis 7.2 集群。法务要求核心组件必须使用 OSI 认可的开源协议；运维希望尽量少改动；业务方担心换引擎影响线上。团队正在评估是否迁移到 Valkey。
  question: 下列评估结论最合理的是？
  options:
    - 继续升级到最新版 Redis，许可证问题留给法务事后处理
    - Valkey 基于 Redis 7.2.4 分叉、BSD 协议满足合规，协议兼容使客户端与业务代码基本无需改动，重点回归主从、持久化与监控等配套差异
    - 直接重写业务接入 Dragonfly 的私有协议，彻底摆脱兼容问题
    - 去掉缓存层，全部请求直读数据库，一劳永逸
  answer: 1
  explain: |-
    选项 A 错：新版 Redis 的许可证正是合规风险本身，事后处理可能意味着大规模返工，法务要求应前置到选型。
    选项 B 对：三个约束逐条满足——BSD 是 OSI 认可协议满足合规；协议兼容让改动集中在运维配套而非业务代码；迁移风险通过主从、持久化、监控的回归测试控制。
    选项 C 错：Dragonfly 兼容 Redis 与 Memcached API，并无「必须接私有协议」的重写要求；而且换引擎的第一目标是最小改动，全面重写方向就错了。
    选项 D 错：去掉缓存会让数据库直面全部读流量，性能与成本双双恶化，属于因噎废食。
- type: code
  question: 模拟按许可证与吞吐约束选择缓存引擎：osiOnly 为 true 时只保留许可证为 BSD 或 AGPL 的引擎（二者视为 OSI 认可开源协议）；在合格引擎中优先选择吞吐 qps（单位：万每秒）不低于 needQps 的，取其中 qps 最高者；若没有达标者，返回合格引擎中 qps 最高者；无合格引擎返回 "none"。
  entry: pickEngine
  starter: |-
    function pickEngine(engines, needQps, osiOnly) {
      // engines 元素形如 { name, license, qps }，license 取 "BSD"、"AGPL"、"BSL" 之一
      // 第一步过滤：osiOnly 为 true 时只保留 license 为 "BSD" 或 "AGPL" 的引擎
      // 第二步选择：优先在 qps >= needQps 的合格引擎中取 qps 最高者
      // 若没有达标者，返回合格引擎中 qps 最高者；无合格引擎返回 "none"
    }
  tests:
    - input: [[{ name: "valkey", license: "BSD", qps: 80 }, { name: "redis8", license: "AGPL", qps: 100 }, { name: "dragonfly", license: "BSL", qps: 380 }], 50, true]
      expect: "redis8"
      name: 合规约束下选达标吞吐最高者
    - input: [[{ name: "valkey", license: "BSD", qps: 80 }, { name: "dragonfly", license: "BSL", qps: 380 }], 50, true]
      expect: "valkey"
      name: 非开源许可被过滤掉
    - input: [[{ name: "valkey", license: "BSD", qps: 80 }, { name: "dragonfly", license: "BSL", qps: 380 }], 50, false]
      expect: "dragonfly"
      name: 无合规约束时吞吐优先
    - input: [[{ name: "dragonfly", license: "BSL", qps: 380 }], 50, true]
      expect: "none"
      name: 全被过滤时返回none
    - input: [[{ name: "valkey", license: "BSD", qps: 30 }], 50, true]
      expect: "valkey"
      name: 无达标者时返回合格中最高
  solution: |-
    function pickEngine(engines, needQps, osiOnly) {
      const ok = engines.filter((e) => !osiOnly || e.license === "BSD" || e.license === "AGPL");
      if (ok.length === 0) {
        return "none";
      }
      const qualified = ok.filter((e) => e.qps >= needQps);
      const pool = qualified.length > 0 ? qualified : ok;
      let best = pool[0];
      for (const e of pool) {
        if (e.qps > best.qps) {
          best = e;
        }
      }
      return best.name;
    }
  hint: 先按许可证过滤出合格集合，再按是否达标分成两个候选池，最后线性扫描取 qps 最大的名字。
```
