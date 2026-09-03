---
id: mq-kraft
title: KRaft：Kafka 去 ZooKeeper 时代
module: 05-消息队列
level: L2
hot2026: true
oneLiner: 元数据本身也是日志，ZooKeeper 退役了
prerequisites: [mq-storage]
links:
  - id: dist-raft
    reason: KRaft 的共识内核就是 Raft
interview:
  q: Kafka 为什么能去掉 ZooKeeper？
  points: 元数据即日志（__cluster_metadata）；Quorum Controller 替代 ZK 选举；部署与运维简化；4.0 起仅支持 KRaft
sources:
  - name: Apache Kafka 官方博客
    url: https://kafka.apache.org/blog/2025/03/18/apache-kafka-4.0.0-release-announcement/
  - name: Apache Kafka 官方文档
    url: https://kafka.apache.org/documentation/
  - name: JavaGuide
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: 李锋镝的博客
    url: https://www.lifengdi.com/zhong-jian-jian/4548
---

## 生活类比

**村庄的族谱**：过去村子的规矩由祠堂里一位老族长（ZooKeeper）独家保管，谁接任村干部（Controller）也得族长敲锣认证；族长病了，全村大事小事都办不成。KRaft 的做法是：把规矩直接写成一本**只往后补页的族谱**（元数据日志），每家都留一份抄本，新规矩要写进去必须**过半户人家签字**（多数派确认）；「执笔人」也不再是外请的族长，而是从村民里选出的几位（Quorum Controller），随时可以重新选。

- 类比成立之处：规矩即日志、多数派签字才生效、执笔人可改选，分别对应元数据即日志、Quorum 提交与控制器选举；少养一位「外请族长」就是少运维一个组件。
- 类比失效之处：各家手抄族谱可能抄错漏页，Raft 的日志复制靠共识协议保证各副本严格一致，不会各错各的；族谱也没有「任期、投票、日志匹配」这些严格规则，而 Raft 恰恰靠它们保证正确性。

## 动画分镜

分镜从「旧世界」切入：上方 ZooKeeper 方块俯视下方一排 Broker，元数据与选举箭头都指向 ZK。随后切换：一条名为 __cluster_metadata 的日志带出现，元数据记录像普通消息一样被追加进去；三台 Quorum Controller 各持一份副本，两台亮绿灯即达成多数派提交。第三幕日历翻到 2025 年 3 月，ZooKeeper 方块淡出并打上「已移除」印章。最后两组画面分别展示「新 Leader 重放日志快速就位」与「消费组再平衡按增量协同推进」。

```steps
- title: 旧世界双组件
  desc: Broker 管数据，ZooKeeper 管元数据与控制器选举，运维两套系统
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="104" y="16" width="112" height="34" rx="6" fill="#f5f3ff" stroke="#8b5cf6"/><text x="118" y="38" font-size="13">ZooKeeper</text><text x="224" y="38" font-size="11" fill="#ef4444">元数据+选举</text><rect x="18" y="120" width="80" height="34" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="34" y="142" font-size="12">Broker1</text><rect x="120" y="120" width="80" height="34" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="136" y="142" font-size="12">Broker2</text><rect x="222" y="120" width="80" height="34" rx="6" fill="#ede9fe" stroke="#8b5cf6"/><text x="238" y="142" font-size="12">Broker3</text><line x1="58" y1="118" x2="130" y2="54" stroke="#8b5cf6" stroke-width="2"/><line x1="160" y1="118" x2="160" y2="54" stroke="#8b5cf6" stroke-width="2"/><line x1="262" y1="118" x2="190" y2="54" stroke="#8b5cf6" stroke-width="2"/><text x="14" y="174" font-size="12">两套系统，两份运维</text></svg>
- title: 元数据即日志
  desc: 集群元数据追加写入内部日志 __cluster_metadata
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="16" y="30" font-size="13">__cluster_metadata</text><rect x="16" y="44" width="240" height="44" rx="6" fill="#ddd6fe"/><rect x="26" y="54" width="52" height="24" rx="3" fill="#a78bfa"/><text x="32" y="71" font-size="11">主题</text><rect x="86" y="54" width="52" height="24" rx="3" fill="#a78bfa"/><text x="92" y="71" font-size="11">分区</text><rect x="146" y="54" width="52" height="24" rx="3" fill="#a78bfa"/><text x="152" y="71" font-size="11">配置</text><rect x="206" y="54" width="40" height="24" rx="3" fill="#c4b5fd"/><text x="212" y="71" font-size="11">ISR</text><line x1="260" y1="66" x2="292" y2="66" stroke="#8b5cf6" stroke-width="2"/><polygon points="296,66 286,62 286,70" fill="#8b5cf6"/><text x="16" y="120" font-size="12">元数据像普通消息一样只追加</text><text x="16" y="146" font-size="12">并被复制到多台控制器</text></svg>
- title: Quorum Controller
  desc: 控制器组成 Raft 仲裁，多数派确认元数据才提交
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="16" y="26" font-size="13">Quorum Controller 仲裁</text><rect x="16" y="44" width="86" height="40" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="28" y="60" font-size="12">Controller1</text><text x="28" y="76" font-size="12" fill="#10b981">Leader</text><rect x="117" y="44" width="86" height="40" rx="6" fill="#d1fae5" stroke="#10b981"/><text x="129" y="60" font-size="12">Controller2</text><text x="129" y="76" font-size="12" fill="#10b981">已确认</text><rect x="218" y="44" width="86" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="230" y="60" font-size="12">Controller3</text><text x="230" y="76" font-size="12" fill="#6b7280">同步中</text><rect x="16" y="104" width="288" height="30" rx="5" fill="#f5f3ff" stroke="#8b5cf6"/><text x="26" y="124" font-size="12">2/3 确认 = 多数派达成，元数据提交</text></svg>
- title: 4.0 退役 ZooKeeper
  desc: 2025-03 发布的 Kafka 4.0 移除 ZK 模式，仅支持 KRaft
- title: 恢复更快
  desc: 新 Leader 上任靠重放元数据日志，不再等会话超时
- title: KIP-848 新再平衡
  desc: 再平衡协调移到服务端、增量协同生效，不再全局停世界
```

## 正文讲解

Kafka 曾长期是「两套系统」：Broker 管消息数据，ZooKeeper 管集群元数据——主题与分区配置、Broker 存活列表、控制器（Controller）选举，全靠 ZK 的临时节点与监听实现。代价摆在明面上：要养两个组件；Controller 宕机要等 ZK 会话超时才被察觉，切换以十秒计；元数据躺在 znode 里，容量与效率都不理想。

KRaft（Kafka Raft）的回答一句话就能说完：**元数据本身也是日志**。所有集群元数据被写入内部日志 __cluster_metadata，由若干 Quorum Controller 组成 Raft 仲裁，Leader 追加记录、追随者实时同步——一条元数据记录必须被多数派确认才算提交，Leader 挂掉后剩余成员立刻选出新 Leader。

版本线值得背下来：2.8 引入 KRaft 预览，3.3 标记生产可用，**2025 年 3 月发布的 4.0 起彻底移除 ZooKeeper 模式、仅支持 KRaft**（截至 2026-09，4.x 主线上 ZooKeeper 已成历史名词）。

收益有三：少一个运维组件；控制器故障恢复从「等超时」变成「重放元数据日志」，秒级就位；元数据规模不再受 znode 限制。配套的 KIP-848 新一代消费者再平衡协议把协调挪到服务端、按增量协同生效，消费组扩缩容不再动辄全局 Stop-The-World——去 ZK 之后，Kafka 把「协调」彻底收归己有。

```quiz
- type: single
  question: 截至 2026-09，关于 ZooKeeper 在 Kafka 中的地位，下列说法正确的是？
  options:
    - ZooKeeper 仍是 Kafka 的必需组件，负责控制器选举
    - Kafka 4.0（2025-03 发布）起已移除 ZooKeeper 模式、仅支持 KRaft，元数据与控制器选举由 Quorum Controller 承担
    - ZooKeeper 只在集群规模超过百台时才需要部署
    - KRaft 是把 ZooKeeper 内嵌进 Kafka 进程的过渡方案
  answer: 1
  explain: |-
    选项一错误：这是旧版答案，Kafka 4.0 起 ZooKeeper 模式已被移除。
    选项二正确：4.0 是首个完全无 ZooKeeper 的主要版本，元数据即日志，由 Quorum Controller 仲裁维护。
    选项三错误：ZooKeeper 的取舍与版本线有关，与集群规模阈值无关。
    选项四错误：KRaft 是 Kafka 自研内置的 Raft 共识实现，不是打包 ZooKeeper，二者协议完全不同。
- type: judge
  question: KRaft 模式下，一条元数据记录要被提交，必须获得仲裁成员中过半数（多数派）的确认。
  answer: true
  explain: |-
    正确。Quorum Controller 内部运行 Raft 共识：Leader 把元数据记录追加进 __cluster_metadata，只有多数派（如 3 台中的 2 台）持久化确认后记录才提交；多数派不可用时元数据写入暂停，防止脑裂产生两份冲突的集群状态。
- type: scenario
  scenario: |-
    某集群以 KRaft 模式运行，仲裁由 3 台 Quorum Controller 组成。运维窗口里，其中 2 台 Controller 所在主机被同时重启，集群只剩 1 台 Controller 存活。此时业务方尝试新建一个主题。
  question: 新建主题（一次元数据写入）的结果是？
  options:
    - 成功，只要还有 1 台 Controller 存活就能继续提交元数据
    - 失败，3 台仲裁需要至少 2 台构成多数派，无法提交新的元数据写入；已落盘的数据面读写基本不受影响
    - 失败，任何一台 Controller 故障都会让整个集群停止消息读写
    - 成功，元数据写入只由 Leader 单点确认，无需多数派
  answer: 1
  explain: |-
    选项一错误：单台不构成 3 台仲裁的多数派，无法安全提交新元数据。
    选项二正确：过半不可用则元数据写入冻结，这正是共识协议宁可不可用也不脑裂的取舍；消息数据面的生产消费依赖 Broker 而非元数据持续写入，基本不受影响。
    选项三错误：夸大了影响面，数据面读写不会被单次元数据写入冻结拖停。
    选项四错误：违背 Raft 多数派提交原则，单点确认无法防止 Leader 假死与脑裂。
- type: code
  question: 模拟 Quorum 多数派判题：实现 isCommitted(votes, voterCount)。votes 是各仲裁成员对某条元数据写入的应答布尔数组（true 表示确认）；仅当确认数量严格过半（即不小于 voterCount 的一半再加一）时返回 true，否则返回 false。
  entry: isCommitted
  starter: |-
    function isCommitted(votes, voterCount) {
      // votes 形如 [true, false, true]
      // 严格过半确认返回 true，否则返回 false
    }
  tests:
    - input: [[true, true, false], 3]
      expect: true
      name: 三台中两台确认过半提交
    - input: [[true, false, false], 3]
      expect: false
      name: 仅一票未过半不提交
    - input: [[true, true], 5]
      expect: false
      name: 应答虽全确认但不足五台多数派
    - input: [[true, true, true, false, false], 5]
      expect: true
      name: 五台中三台确认恰好过半
    - input: [[], 1]
      expect: false
      name: 无人应答不提交
  solution: |-
    function isCommitted(votes, voterCount) {
      let acks = 0;
      for (let i = 0; i < votes.length; i++) {
        if (votes[i] === true) {
          acks += 1;
        }
      }
      return acks * 2 > voterCount;
    }
  hint: 不必算 floor，用「确认数乘二是否严格大于总成员数」判定过半
```
