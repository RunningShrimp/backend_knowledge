---
id: dist-why
title: 从单机到分布式
module: 06-分布式系统
level: L1
hot2026: false
oneLiner: 单机扛不住时把服务与数据摊到多台机器,代价是部分失败与网络复杂性
prerequisites: []
links:
  - id: arch-evolution
    reason: 从单体到微服务的架构演进正是走向分布式世界的工程写照
  - id: mq-why
    reason: 消息队列是分布式节点之间解耦协作的常用基础设施
interview:
  q: 分布式系统解决了什么问题、又引入了什么新问题?
  points: 解决单机的性能、容量与可用性天花板;引入部分失败、网络不可靠、无全局时钟与数据一致性难题
sources:
  - name: JavaGuide：2026 最新分布式系统面试题总结
    url: https://javaguide.cn/distributed-system/distributed-system-interview-questions.html
  - name: GitHub：awesome-distributed-systems
    url: https://github.com/theanalyst/awesome-distributed-systems
---

## 生活类比

想象你在市中心开了一家奶茶店。生意火爆后队伍排到马路上,你做了两件事:把店开成三家分店,并让每家店都备同样一份配方(数据副本)。

类比成立的地方:分店分摊了客流(负载均衡),某一家装修停业时顾客可以去别家(容错),整体生意不受太大影响。

类比失效的地方:三家奶茶店几乎不需要实时互通消息——今天卖多少杯彼此并不关心;但分布式节点必须持续通信、对账同步。更关键的是,奶茶店不存在「两台收银机对同一杯奶茶记了不同的账」这种问题,而多副本数据恰恰要天天面对「同一份数据在不同机器上不一样」的矛盾。分布式的难点不在「多开店」,而在「多店之间如何保持账本一致」。

## 动画分镜

从一台冒烟的服务器开始,展示请求激增;镜头拉开,服务器复制成三台,前面出现负载均衡;数据层再裂成三个分片;最后画面定格在两台机器之间一根断开的网线——点出分布式真正的新世界是「部分失败」。

```steps
- title: 单机时代
  desc: 所有用户请求都打进同一台服务器,简单直接
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="12" y="28" width="70" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="22" y="49" font-size="14">用户A</text><rect x="12" y="78" width="70" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="22" y="99" font-size="14">用户B</text><rect x="12" y="128" width="70" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="22" y="149" font-size="14">用户C</text><rect x="180" y="72" width="118" height="42" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="192" y="98" font-size="14">单台服务器</text><line x1="82" y1="44" x2="178" y2="86" stroke="#94a3b8"/><line x1="82" y1="94" x2="178" y2="93" stroke="#94a3b8"/><line x1="82" y1="144" x2="178" y2="100" stroke="#94a3b8"/></svg>
- title: 流量洪峰
  desc: CPU 打满、磁盘告警,单机性能与容量先后见顶
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="60" width="100" height="56" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="126" y="84" font-size="14">服务器</text><text x="122" y="104" font-size="12">CPU 100%</text><polyline points="20,150 60,140 100,120 140,95 180,70 220,50 260,40 300,32" fill="none" stroke="#ef4444"/><text x="20" y="172" font-size="12">请求量曲线持续攀升</text></svg>
- title: 水平扩容
  desc: 复制出多台等价实例,负载均衡把请求分摊出去
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="72" width="60" height="34" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="30" y="94" font-size="13">入口LB</text><rect x="150" y="22" width="90" height="32" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="162" y="43" font-size="13">实例1</text><rect x="150" y="74" width="90" height="32" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="162" y="95" font-size="13">实例2</text><rect x="150" y="126" width="90" height="32" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="162" y="147" font-size="13">实例3</text><line x1="80" y1="89" x2="148" y2="40" stroke="#94a3b8"/><line x1="80" y1="89" x2="148" y2="90" stroke="#94a3b8"/><line x1="80" y1="89" x2="148" y2="140" stroke="#94a3b8"/></svg>
- title: 数据也要拆
  desc: 存储成为瓶颈,数据按分片拆开并保留多副本
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="72" width="66" height="36" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="32" y="95" font-size="13">应用层</text><rect x="150" y="22" width="70" height="36" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="162" y="45" font-size="13">分片1</text><rect x="150" y="74" width="70" height="36" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="162" y="97" font-size="13">分片2</text><rect x="150" y="126" width="70" height="36" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="162" y="149" font-size="13">分片3</text><line x1="86" y1="90" x2="148" y2="42" stroke="#94a3b8"/><line x1="86" y1="90" x2="148" y2="92" stroke="#94a3b8"/><line x1="86" y1="90" x2="148" y2="142" stroke="#94a3b8"/></svg>
- title: 新的世界观
  desc: 机器之间只有网络,消息会丢会慢,故障总是局部的
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="90" height="40" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="36" y="95" font-size="14">节点A</text><rect x="210" y="70" width="90" height="40" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="226" y="95" font-size="14">节点B</text><line x1="110" y1="86" x2="146" y2="86" stroke="#06b6d4"/><polygon points="146,82 156,86 146,90" fill="#06b6d4"/><line x1="164" y1="86" x2="208" y2="86" stroke="#94a3b8" stroke-dasharray="6 6"/><text x="150" y="70" font-size="20" fill="#ef4444">?</text><text x="92" y="150" font-size="12">消息可能丢失或迟到</text></svg>
```

## 正文讲解

一家创业公司最初把网站、数据库全塞进一台服务器,便宜又省心。直到某天促销,并发请求把 CPU 打满,网站瘫了。运维说「加机器吧」,可代码写死了监听一台数据库,加机器没那么简单——这就是走向分布式的起点。

**为什么必须分布式?** 三个天花板:一是性能,单机 CPU 和磁盘速度有物理上限;二是容量,数据涨到几百 TB 一块机器装不下;三是可用性,单机一挂全站就挂。把服务复制到多台机器、把数据拆到多个存储上,才能同时突破三个天花板。

**但分布式不是免费的午餐。** 单机世界里程序要么崩了要么活着,而分布式里出现了全新的状态——部分失败(Partial Failure):一半节点挂了,另一半还正常服务,你甚至说不清「系统现在到底算正常还是故障」。其次是网络不可靠:你给另一台机器发消息,它可能没收到、迟到,也可能收到了但回信丢了。你永远无法只通过「没收到回复」区分「对方挂了」还是「网断了」。第三是没有全局时钟:两台机器的表总是差着几毫秒,不能靠「谁的时间戳大」简单判定先后。

后面的知识点——一致性哈希、Quorum、Raft、脑裂——本质上都在回答同一个问题:**在一群随时可能失联的机器上,如何让它们看起来像一个可靠的整体**。

```quiz
- type: single
  question: 下列哪句话最准确地概括了分布式系统区别于单机的核心难题?
  options:
    - 单机的 CPU 主频不够高,算力不足
    - 网络不可靠且节点可能部分失效,系统要在这种不确定环境下仍然正确工作
    - 代码规模变大后可读性下降,难以维护
    - 磁盘容量不足,存不下全部数据
  answer: 1
  explain: |-
    选项A错误:CPU 主频不足是单机的性能瓶颈,通过升级硬件即可缓解,并不是分布式特有的难题。
    选项B正确:部分失败与网络不可靠是分布式独有的环境假设,单机程序要么整体活着要么整体崩溃,不存在「一半正常一半失联」,如何在不确定环境下保证正确性是分布式系统的核心难题。
    选项C错误:代码复杂度是软件工程问题,与是否分布式无必然关系,单体大型系统同样难维护。
    选项D错误:磁盘容量不足加一块硬盘就能解决,属于资源问题;分布式要解决的远不止容量,更重要的是不确定环境下的协同与一致性。
- type: multi
  question: 以下哪些问题是「进入分布式之后才新出现的」?(多选)
  options:
    - 部分失败:一半节点宕机,另一半还在正常提供服务
    - 同一线程内两个变量先后读写导致结果错乱
    - 请求在网络传输中可能丢失、延迟或乱序到达
    - 没有任何一台机器能知道全局统一的「现在几点」
  answer: [0, 2, 3]
  explain: |-
    选项0正确:部分失败是分布式特有的状态,单机程序不存在「挂一半」。
    选项1错误:同一线程内的变量读写冲突是单机程序逻辑问题,顺序执行天然可控,与分布式无关。
    选项2正确:跨机器通信必须经过网络,丢包、延迟、乱序是分布式环境的基本假设。
    选项3正确:各机器时钟独立走动且有误差,分布式系统不存在全局统一时钟,排序事件需要逻辑时钟等机制。
- type: sort
  question: 请把一个互联网系统走向分布式的典型演进阶段按先后顺序排序
  options:
    - 引入缓存与消息队列,缓解读写压力并解耦模块
    - 单体应用连同数据库部署在一台服务器上
    - 应用层复制为多实例并挂上负载均衡
    - 数据层分库分表并维护多副本
  answer: [1, 2, 0, 3]
  explain: |-
    正确顺序是单体单机 → 应用层水平扩容 → 引入缓存与消息队列 → 数据层分库分表。
    选项1(单体单机)是最早阶段,一切都简单;选项2(应用层多实例)是第一波扩容,无状态服务最容易复制;选项0(缓存与消息队列)通常在流量继续上涨后引入,为数据库降压、为模块解耦;选项3(数据层拆分)难度最大、牵扯一致性,往往最后才动,所以排在末位。
```
