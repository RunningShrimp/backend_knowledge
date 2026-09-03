---
id: arch-registry
title: 服务注册与发现
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 服务上线登记、故障摘除，调用方动态获取可用实例
prerequisites: ["arch-microservice"]
links:
  - id: arch-lb-client
    reason: 拿到实例列表后由客户端负载均衡挑选节点
  - id: dist-why
    reason: 实例地址动态变化是分布式环境的基本特征
  - id: net-tcp-handshake
    reason: 心跳与调用都建立在可靠的 TCP 连接之上
interview:
  q: 服务注册与发现的原理是什么？
  points: 服务启动时向注册中心登记地址与元数据，靠心跳维持在线状态；调用方订阅或拉取实例列表并本地缓存；注册中心宕机时靠本地缓存兜底，不把系统可用性强耦合到注册中心
sources:
  - name: 腾讯云开发者社区
    url: https://cloud.tencent.com/developer/article/2442037
  - name: CSDN
    url: https://blog.csdn.net/huzhangka7378/article/details/161360707
  - name: OSCHINA
    url: https://my.oschina.net/emacs_7988370/blog/19671927
---

## 生活类比

公司通讯录与门禁打卡。新员工入职先到 HR 登记工位与分机号（注册），此后每天打卡证明自己在岗（心跳）；连续多天没打卡，行政就把他从通讯录的「在岗名单」里移除（摘除）；你找同事协作前先查一下在岗名单（服务发现）。

- 类比成立之处：登记、保活、摘除、查询四个动作一一对应注册中心的核心机制，谁在岗谁离岗是动态变化的，名单必须跟着变。
- 类比失效之处：纸质通讯录不会主动通知你名单变了，而注册中心（以 Nacos、Consul、Eureka 为例）会把变更推送订阅者；另外通讯录坏了你手里还有复印件照样能打通老电话，系统里调用方也靠本地缓存的实例列表兜底——这一点反而是类比说保守了。

## 动画分镜

一个新服务实例从画面下方走进「注册中心」大厅，柜台递给它一块写着 IP 的名牌；此后每隔几秒它向柜台挥一次手（心跳）；某天一个实例不再挥手，名牌被收走，旁边等待的调用方列表同步刷新。

```steps
- title: 服务上线注册
  desc: 实例启动后把地址与端口登记到注册中心
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="96" height="48" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="32" y="95" font-size="12">库存服务</text><line x1="116" y1="90" x2="196" y2="90" stroke="#6b7280" stroke-width="2"/><text x="116" y="80" font-size="12" fill="#374151">登记地址</text><rect x="196" y="60" width="104" height="60" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="206" y="85" font-size="12">注册中心</text><text x="210" y="106" font-size="12">10.0.0.5</text></svg>
- title: 心跳保活
  desc: 实例定期上报心跳证明自己仍然存活
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="96" height="48" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="32" y="95" font-size="12">库存服务</text><line x1="116" y1="90" x2="196" y2="90" stroke="#16a34a" stroke-width="2" stroke-dasharray="6 4"/><text x="128" y="80" font-size="12" fill="#16a34a">心跳</text><rect x="196" y="60" width="104" height="60" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="206" y="95" font-size="12">注册中心</text><text x="52" y="150" font-size="12" fill="#6b7280">每隔几秒上报一次存活</text></svg>
- title: 调用方拉列表
  desc: 消费者按服务名查询实例列表并在本地缓存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="96" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="32" y="95" font-size="12">订单服务</text><line x1="116" y1="90" x2="196" y2="90" stroke="#6b7280" stroke-width="2"/><text x="106" y="80" font-size="12" fill="#374151">查列表</text><rect x="196" y="60" width="104" height="60" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="206" y="85" font-size="12">注册中心</text><text x="202" y="106" font-size="12">[.5, .6, .7]</text></svg>
- title: 宕机自动摘除
  desc: 心跳超时判定实例下线并通知订阅方
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="90" height="34" rx="8" fill="#e5e7eb" stroke="#9ca3af" stroke-dasharray="5 3"/><text x="32" y="52" font-size="12">实例 A</text><rect x="20" y="100" width="90" height="34" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="32" y="122" font-size="12">实例 B</text><rect x="200" y="60" width="104" height="60" rx="8" fill="#ede9fe" stroke="#8b5cf6"/><text x="210" y="85" font-size="12">注册中心</text><text x="214" y="106" font-size="12" fill="#ef4444">摘除 A</text><line x1="110" y1="47" x2="200" y2="80" stroke="#9ca3af" stroke-dasharray="5 3"/><line x1="110" y1="117" x2="200" y2="105" stroke="#16a34a" stroke-width="2"/></svg>
- title: 扩容即时感知
  desc: 新实例注册后流量自动到达新节点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="80" height="48" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="32" y="95" font-size="12">订单</text><line x1="100" y1="75" x2="170" y2="45" stroke="#6b7280" stroke-width="2"/><line x1="100" y1="90" x2="170" y2="90" stroke="#6b7280" stroke-width="2"/><line x1="100" y1="105" x2="170" y2="135" stroke="#6b7280" stroke-width="2" stroke-dasharray="5 3"/><rect x="170" y="30" width="70" height="30" rx="6" fill="#dcfce7"/><text x="178" y="50" font-size="12">实例 1</text><rect x="170" y="75" width="70" height="30" rx="6" fill="#dcfce7"/><text x="178" y="95" font-size="12">实例 2</text><rect x="170" y="120" width="70" height="30" rx="6" fill="#fef9c3" stroke="#eab308"/><text x="178" y="140" font-size="12">新实例</text></svg>
```

## 正文讲解

单体时代不需要注册中心：所有代码在一个进程里，函数调用直接写。拆成微服务后，订单服务要调库存服务，可库存服务有 8 个实例，IP 随时因为扩容、缩容、故障而变化——调用方不可能把 IP 写死在配置里。

服务注册与发现（Service Registry and Discovery）就是解决「谁在线、怎么找到」的机制，由三个动作组成。注册：每个服务实例启动时，把自己的服务名、IP、端口、元数据登记到注册中心（以 Nacos、Consul、Eureka 为例）；保活：实例周期性上报心跳，证明自己还活着；发现：调用方按服务名查询实例列表，通常还订阅变更，列表变化时注册中心推送更新，调用方在本地缓存列表并配合客户端负载均衡挑选一个实例发起调用。

这套机制真正精妙的地方在于「容错」。注册中心自己也可能宕机，所以主流设计都不把系统可用性押在它身上：调用方本地始终留有最近一次的实例列表快照，注册中心短时间不可用时，已有调用照常进行，只是无法感知上下线变化。这也解释了为什么注册中心普遍选择高可用优先（AP）或最终一致的折中——「拿到大致正确的列表」远比「保证列表强一致但可能完全不可用」更重要。

心跳摘除还有一个经典权衡：检测太快会把网络抖动的健康实例误杀，太慢又会让流量持续打向死实例，主流产品把这个间隔做成秒级可配置的参数。

```quiz
- type: single
  question: 某服务实例被运维 kill -9 强杀，没来得及向注册中心注销。注册中心主要靠什么机制发现它已下线？
  options:
    - 等待运维在控制台手动下线
    - 心跳超时检测，连续多个周期收不到心跳则标记不健康并摘除
    - 调用方发现报错后把地址写死到配置文件里
    - 等该实例重启后会自动恢复注册
  answer: 1
  explain: |-
    选项一错误：人工操作慢且容易遗漏，高可用体系不能依赖人肉兜底。
    选项二正确：实例定期上报心跳，注册中心在连续超时后将其标记为下线并推送变更，这是主流注册中心的通用做法，只是超时阈值各有不同。
    选项三错误：写死配置放弃了动态发现，其他调用方也感知不到，属于错误操作。
    选项四错误：实例可能永远不重启，期间调用方会持续打到已死实例，必须靠自动摘除止损。

- type: scenario
  scenario: |-
    周末注册中心集群整个宕机了。
    此时线上服务 A 正常调用服务 B，另有服务 C 正准备扩容 5 个新实例。
  question: 注册中心不可用期间，系统的实际表现最接近哪种？
  options:
    - 所有服务间调用立刻全部失败
    - 已有调用通常不受影响，调用方用本地缓存的实例列表继续工作，但新实例上下线无法被发现
    - 注册中心宕机导致所有实例被自动注销，流量全部清零
    - 只影响新注册的服务，老服务完全不受任何影响
  answer: 1
  explain: |-
    选项一错误：主流注册中心客户端都会在本地缓存实例列表，注册中心短暂不可用不会立刻切断已有调用。
    选项二正确：调用方拿缓存列表继续调用（B 仍在缓存里），但发现能力退化——C 的新实例没人知道，宕机实例也没人摘除，因此注册中心要尽快恢复，本地缓存只是缓冲手段。
    选项三错误：注销动作由实例主动发起或心跳超时触发，注册中心自己挂了反而无法执行注销。
    选项四错误：受影响的是「发现能力」整体，与新旧服务无关，「完全不受影响」的说法也不成立，因为无法感知任何变更。

- type: code
  question: 模拟注册中心的健康检查摘除。实现 healthCheck(nodes, checks)：nodes 为服务实例名数组，初始全部在线；checks 为按时间顺序的健康检查结果，元素形如 {node, ok}。规则：某实例连续 2 次检查失败则下线；已下线的实例收到 1 次成功检查立即重新上线；在线实例的成功检查无额外效果。返回最终在线实例数组，保持 nodes 中的原始顺序。
  entry: healthCheck
  starter: |-
    function healthCheck(nodes, checks) {
      // nodes 形如 ["a","b"]，checks 形如 [{node:"a", ok:false}]
      // 返回最终在线的实例名数组
    }
  tests:
    - input: [["a","b"], [{node:"a", ok:false},{node:"a", ok:false},{node:"b", ok:true}]]
      expect: ["b"]
      name: 连续两次失败摘除
    - input: [["a"], [{node:"a", ok:false},{node:"a", ok:false},{node:"a", ok:true}]]
      expect: ["a"]
      name: 摘除后成功恢复
    - input: [["a","b"], [{node:"a", ok:false},{node:"b", ok:false},{node:"a", ok:false},{node:"b", ok:false}]]
      expect: []
      name: 全部下线
    - input: [["a","b"], []]
      expect: ["a","b"]
      name: 无检查保持在线
  solution: |-
    function healthCheck(nodes, checks) {
      const alive = new Set(nodes);
      const failStreak = {};
      for (const c of checks) {
        if (c.ok) {
          failStreak[c.node] = 0;
          alive.add(c.node);
        } else {
          if (!alive.has(c.node)) continue;
          failStreak[c.node] = (failStreak[c.node] || 0) + 1;
          if (failStreak[c.node] >= 2) {
            alive.delete(c.node);
            failStreak[c.node] = 0;
          }
        }
      }
      return nodes.filter(n => alive.has(n));
    }
  hint: 用集合记录在线实例，用对象记录每个实例的连续失败次数，成功时清零。
```
