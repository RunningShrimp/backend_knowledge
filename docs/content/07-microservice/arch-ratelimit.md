---
id: arch-ratelimit
title: 限流算法
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 用计数器或令牌桶控制单位时间请求量，保护系统不被压垮
prerequisites: []
links:
  - id: arch-circuit
    reason: 限流是主动拒绝，熔断是依赖故障后的被动止血
  - id: arch-gateway
    reason: 全局限流通常配置在网关这一层
interview:
  q: 令牌桶和漏桶的区别？
  points: 漏桶恒定速率流出、削峰填谷；令牌桶允许突发（桶内积攒的令牌）；限流维度有 IP、用户、接口等
sources:
  - name: 腾讯云开发者社区
    url: https://cloud.tencent.com/developer/article/2442037
  - name: Sentinel 官方文档
    url: https://sentinelguard.io/zh-cn/docs/introduction.html
  - name: 美团技术团队（孵化业务快速落地与优化）
    url: https://tech.meituan.com/2017/06/29/fuhua-haiwai.html
---

## 生活类比

景区的限流三件套。门票每天限售 5 万张，售完即止（固定窗口计数）；索道口每小时放 2000 人，队伍再长也匀速放行（漏桶）；快速通行证按小时发放，攒了几张可以一口气连玩三个项目（令牌桶）。

- 类比成立之处：无论哪种方式，「进入量被硬性控制」这一点成立，超出的请求被拒之门外，系统内部得以维持可承受的处理节奏。
- 类比失效之处：被拒的游客可以明天再来，而线上被限流的请求通常直接失败，用户可能就此流失，所以工程上还要配合排队、异步化、友好提示等手段；另外景区检票有人工余量，系统里的计数必须原子准确，并发下差一次都可能超卖。

## 动画分镜

开抢瞬间，无数红色请求圆点涌向入口漏斗；画面切成两格对比：左格计数器在分钟边界瞬间清零引来洪峰，右格窗口贴着时间线滑动、曲线变平；随后一只水桶被猛灌却只从桶底小孔匀速滴水；最后一把金色令牌落入桶中，请求掏走令牌鱼贯而入。

```steps
- title: 洪峰到达
  desc: 秒杀开抢瞬间请求量放大几十倍涌向入口
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="30" cy="50" r="7" fill="#f87171"/><circle cx="30" cy="80" r="7" fill="#f87171"/><circle cx="30" cy="110" r="7" fill="#f87171"/><circle cx="30" cy="140" r="7" fill="#f87171"/><circle cx="60" cy="65" r="7" fill="#f87171"/><circle cx="60" cy="95" r="7" fill="#f87171"/><circle cx="60" cy="125" r="7" fill="#f87171"/><line x1="70" y1="95" x2="150" y2="95" stroke="#ef4444" stroke-width="2"/><rect x="150" y="60" width="120" height="70" rx="10" fill="#ede9fe" stroke="#8b5cf6" stroke-width="2"/><text x="164" y="100" font-size="12">秒杀入口</text><text x="156" y="40" font-size="12" fill="#ef4444">请求放大 50 倍</text></svg>
- title: 固定窗口
  desc: 按分钟计数最简单，但窗口边界处可能双倍放行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="120" height="56" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="80" font-size="12">窗口 1</text><text x="44" y="100" font-size="12">100/100</text><rect x="170" y="55" width="120" height="56" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="186" y="80" font-size="12">窗口 2</text><text x="184" y="100" font-size="12">100/100</text><text x="36" y="145" font-size="12" fill="#ef4444">边界两侧各放 100 共 200</text><text x="122" y="40" font-size="12" fill="#374151">按分钟计数</text></svg>
- title: 滑动窗口
  desc: 窗口随时间滑动统计，抹平边界，计数更精确
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="120" x2="290" y2="120" stroke="#6b7280" stroke-width="2"/><circle cx="60" cy="120" r="6" fill="#f87171"/><circle cx="110" cy="120" r="6" fill="#f87171"/><circle cx="160" cy="120" r="6" fill="#f87171"/><circle cx="230" cy="120" r="6" fill="#f87171"/><rect x="70" y="70" width="130" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="84" y="92" font-size="12">最近 1 分钟窗口</text><text x="38" y="45" font-size="12" fill="#374151">窗口随时间滑动统计</text><text x="252" y="140" font-size="12" fill="#6b7280">时间</text></svg>
- title: 漏桶匀速
  desc: 请求先进桶排队，以恒定速率流出保护下游
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><path d="M 100 50 L 100 110 Q 100 120 110 120 L 190 120 Q 200 120 200 110 L 200 50" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><line x1="150" y1="25" x2="150" y2="45" stroke="#f87171" stroke-width="3"/><text x="118" y="40" font-size="12" fill="#ef4444">猛灌</text><line x1="150" y1="125" x2="150" y2="160" stroke="#3b82f6" stroke-width="2"/><text x="162" y="150" font-size="12" fill="#3b82f6">恒速流出</text></svg>
- title: 令牌桶突发
  desc: 恒速生成令牌，积攒的令牌允许短时突发通过
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><path d="M 110 60 L 110 115 Q 110 125 120 125 L 200 125 Q 210 125 210 115 L 210 60" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><circle cx="130" cy="105" r="6" fill="#f59e0b"/><circle cx="155" cy="105" r="6" fill="#f59e0b"/><circle cx="180" cy="105" r="6" fill="#f59e0b"/><circle cx="142" cy="85" r="6" fill="#f59e0b"/><circle cx="168" cy="85" r="6" fill="#f59e0b"/><text x="218" y="70" font-size="12" fill="#f59e0b">恒速投令牌</text><line x1="160" y1="130" x2="160" y2="160" stroke="#16a34a" stroke-width="2"/><text x="116" y="152" font-size="12" fill="#16a34a">持令牌可突发通过</text></svg>
- title: 超额拒绝
  desc: 被拒请求返回 429，配合友好提示减少重试
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="80" height="48" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="34" y="95" font-size="12">限流器</text><line x1="100" y1="80" x2="180" y2="80" stroke="#16a34a" stroke-width="2"/><text x="112" y="72" font-size="12" fill="#16a34a">放行</text><line x1="100" y1="104" x2="180" y2="104" stroke="#ef4444" stroke-width="2" stroke-dasharray="5 4"/><text x="104" y="126" font-size="12" fill="#ef4444">429 拒绝</text><rect x="180" y="66" width="100" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="186" y="95" font-size="12">受保护服务</text></svg>
```

## 正文讲解

系统容量是有限的：数据库连接池就 100 个，机器就这么多核。平日 500 QPS 相安无事，可一旦活动开抢、爬虫来袭或接口被恶意刷量，请求瞬间放大几十倍——不加保护的话，最先崩溃的往往不是慢请求，而是整个进程：线程池耗尽、连接池打满、内存溢出，进而拖垮同机的其他服务。

限流（Rate Limiting）的思路是主动设一道闸门：单位时间内只放行 N 个请求，超出的直接拒绝（通常返回 429 状态码），宁可让少部分请求失败，也要保住大多数请求可用。

经典算法有四种。固定窗口计数最简单：每分钟一个计数器，超过阈值就拒绝；缺点是窗口边界处可能放过两倍流量，比如前一分钟末尾和后一分钟开头各来一批。滑动窗口在时间轴上滑动切分统计，边界问题被抹平，结果更精确。漏桶（Leaky Bucket）像底部开孔的水桶，无论倒入多猛，流出速率恒定，适合削峰填谷、保护处理能力固定的下游。令牌桶（Token Bucket）以恒定速率往桶里投令牌，请求拿到令牌才能通过，桶内积攒的令牌允许短时突发——这更贴近真实流量的形态，因此主流组件（以 Nginx 限流模块、Guava RateLimiter、Sentinel 为例）大多以令牌桶或滑动窗口为核心。

限流还要回答「限谁」：按 IP 限流防爬虫，按用户限流防单账号刷量，按接口全局总量保护下游；阈值则应来自容量规划与压测数据，而不是拍脑袋。

```quiz
- type: single
  question: 令牌桶与漏桶的核心区别是？
  options:
    - 漏桶允许突发流量，令牌桶不允许
    - 令牌桶以恒定速率生成令牌，桶内积攒的令牌允许突发通过；漏桶以恒定速率放行请求
    - 两者完全等价，只是名字不同
    - 令牌桶只能用于单机限流，无法分布式部署
  answer: 1
  explain: |-
    选项一说反了：漏桶强调恒定流出速率，不允许突发；允许突发的是令牌桶。
    选项二正确：令牌桶的突发来自空闲期积攒的令牌，一次可以消耗多枚；漏桶则把请求排成队列匀速放出，输出曲线是平的。
    选项三错误：两者对突发的处理截然不同，选型时正是按这一点区分。
    选项四错误：单机多机只是部署位置问题，令牌桶配合 Redis 等集中存储同样可以做分布式限流。

- type: multi
  question: 关于限流的维度与阈值设定，下列做法合理的有？
  options:
    - 对公开接口按 IP 限流，缓解爬虫与刷量
    - 按用户 ID 限流，防止单个账号挤占资源
    - 按接口配置全局 QPS 上限，保护下游数据库
    - 阈值由负责人拍脑袋估一个，不需要压测验证
  answer: [0, 1, 2]
  explain: |-
    选项一正确：IP 维度能有效限制单来源的请求频率，是最常见的外层防线。
    选项二正确：用户维度更公平，防止单账号大量占用共享资源，常与 IP 维度叠加使用。
    选项三正确：接口全局总量对齐下游真实容量，是保护数据库、缓存等共享资源的兜底手段。
    选项四错误：阈值应来自容量评估与全链路压测数据，拍脑袋要么形同虚设、要么误伤正常流量。

- type: scenario
  scenario: |-
    秒杀接口全链路压测的实测容量约为 800 QPS。
    运营预估活动开始时洪峰将达到 5000 QPS，产品要求「页面不能挂，宁可部分用户看到活动太火爆的提示」。
  question: 网关层的限流策略应如何配置？
  options:
    - 不配置限流，让数据库尽量扛住洪峰
    - 网关按接近 800 QPS 配置限流，超额请求快速返回友好提示，前端配合随机化与排队削峰
    - 限流阈值配 5000 QPS，与预估洪峰持平
    - 限流阈值配 100 QPS，越保守越安全
  answer: 1
  explain: |-
    选项一错误：5000 QPS 远超实测容量，不限流会让线程池与连接池耗尽，最终全接口雪崩，连 800 QPS 都保不住。
    选项二正确：阈值贴着实测容量配置，保住系统存活；超额请求快速失败并返回友好提示，配合前端排队把「硬崩」变成「可感知的等待」，符合产品诉求。
    选项三错误：把阈值配到洪峰值等于不限流，超过容量的流量会全部进入系统压垮下游。
    选项四错误：100 QPS 过度保守，白白浪费六分之四的容量，大量可正常服务的用户被误伤。

- type: code
  question: 实现滑动窗口限流判断。函数 shouldAllow(times, now, windowMs, limit)：times 为此前请求的时间戳数组（毫秒，可能乱序）；时间戳 t 属于窗口当且仅当 now - windowMs < t 且 t <= now。统计窗口内的请求数 count，若 count < limit 则放行本次请求返回 true，否则返回 false。
  entry: shouldAllow
  starter: |-
    function shouldAllow(times, now, windowMs, limit) {
      // times 形如 [1000, 1500]，now 为当前时间戳
      // 窗口内已有请求数小于 limit 时返回 true
    }
  tests:
    - input: [[1000, 1500], 2000, 1000, 3]
      expect: true
      name: 窗口内有空位
    - input: [[1000, 1500, 1800], 2000, 1000, 3]
      expect: true
      name: 恰好差一个
    - input: [[1000, 1500, 1800, 1900], 2000, 1000, 3]
      expect: false
      name: 超出限额拒绝
    - input: [[500, 600], 2000, 1000, 3]
      expect: true
      name: 旧请求滑出窗口
  solution: |-
    function shouldAllow(times, now, windowMs, limit) {
      let count = 0;
      for (const t of times) {
        if (t > now - windowMs && t <= now) {
          count++;
        }
      }
      return count < limit;
    }
  hint: 遍历时间戳，用左开右闭区间过滤统计，再与 limit 比较。
```
