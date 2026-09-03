---
id: dist-split-brain
title: 脑裂与过半提交
module: 06-分布式系统
level: L3
hot2026: false
oneLiner: 分区时两拨节点各认各的主,过半票与令牌是防数据分叉的底线
prerequisites: [dist-failover, dist-quorum]
links:
  - id: dist-quorum
    reason: 任意两个过半集合必然相交,是不可能共存双主的数学根源
  - id: dist-failover
    reason: 故障误判是脑裂的直接导火索
  - id: os-lock
    reason: fencing 令牌的本质是把互斥权交给资源方校验,与锁的思想同源
interview:
  q: 过半机制为什么能防止脑裂?
  points: 集群中任意两个过半集合必然有交集,因此同一时刻不可能有两个主都获得过半支持;少数侧旧主因凑不齐过半确认无法提交写入,fencing 令牌再由存储层拒绝其外部写入
sources:
  - name: GitHub：etcd-io/etcd
    url: https://github.com/etcd-io/etcd
  - name: JavaGuide：2026 最新分布式系统面试题总结
    url: https://javaguide.cn/distributed-system/distributed-system-interview-questions.html
---

## 生活类比

一家公司总部与分部之间的专线断了。两边各自得出结论:「对方失联了」。分部推举了代理 CEO 开始签合同;总部原本的 CEO 也没闲着,继续批单子。等专线恢复,财务发现两套「合法」合同对不上账——公司瞬间有过两个决策者,这就是脑裂(Split Brain)。

类比成立的地方:分区下**两边都自认为正确**,谁也不觉得自己是叛徒;而解决思路也和工程一致——规定「**签合同必须过半董事到场**」,分部董事不够半数,签的合同一律无效;财务部(资源方)再立一条铁规:**只认编号最大的董事会决议**,旧编号的单子直接退回。

类比失效的地方:现实公司里总部和分部可以打电话给第三方仲裁确认,分布式系统在分区时**没有任何一方能联系到全体**;另外董事人数固定,而集群会扩缩容,过半的定义要跟随成员变更动态计算。还有一点失效:合同无效顶多浪费纸张,而数据库里旧主绕过协议直写本地磁盘的数据,恢复后要靠日志截断回滚才能清除,代价真实存在。

## 动画分镜

正常的 5 节点集群以 Leader 为中心运转;一条红色闪电把网络劈成 3+2 两半;多数侧选出新 Leader,少数侧旧主浑然不觉继续接写;演示旧主的写请求因凑不齐过半确认而悬置;恢复后旧主看到更高任期退位,未确认日志被覆盖;最后一幕是 fencing 令牌挡下旧主的旁路写入。

```steps
- title: 平静时刻
  desc: 5 节点以 Leader 为中心,写入过半确认后生效
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="26" fill="#dcfce7" stroke="#16a34a"/><text x="140" y="95" font-size="13">Leader</text><circle cx="60" cy="34" r="20" fill="#e0f2fe" stroke="#64748b"/><text x="54" y="39" font-size="12">N1</text><circle cx="260" cy="34" r="20" fill="#e0f2fe" stroke="#64748b"/><text x="254" y="39" font-size="12">N2</text><circle cx="60" cy="146" r="20" fill="#e0f2fe" stroke="#64748b"/><text x="54" y="151" font-size="12">N3</text><circle cx="260" cy="146" r="20" fill="#e0f2fe" stroke="#64748b"/><text x="254" y="151" font-size="12">N4</text><line x1="136" y1="76" x2="76" y2="44" stroke="#94a3b8"/><line x1="184" y1="76" x2="244" y2="44" stroke="#94a3b8"/><line x1="136" y1="104" x2="76" y2="136" stroke="#94a3b8"/><line x1="184" y1="104" x2="244" y2="136" stroke="#94a3b8"/></svg>
- title: 网络被劈开
  desc: 交换机故障,集群裂成 3 台与 2 台两个孤岛
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="90" r="52" fill="none" stroke="#16a34a" stroke-dasharray="5 4"/><text x="58" y="94" font-size="13">3台侧</text><circle cx="246" cy="90" r="38" fill="none" stroke="#ef4444" stroke-dasharray="5 4"/><text x="228" y="94" font-size="13">2台侧</text><line x1="150" y1="90" x2="186" y2="90" stroke="#ef4444"/><polygon points="160,82 140,90 160,98" fill="#ef4444"/><polygon points="176,82 196,90 176,98" fill="#ef4444"/><text x="108" y="170" font-size="12">中间链路完全断开</text></svg>
- title: 双主并立
  desc: 多数侧选出新主,少数侧旧主仍自认为在岗
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="70" r="22" fill="#dcfce7" stroke="#16a34a"/><text x="58" y="75" font-size="12">新Leader</text><circle cx="246" cy="70" r="22" fill="#fef9c3" stroke="#ca8a04"/><text x="222" y="75" font-size="12">旧Leader</text><text x="212" y="120" font-size="12">不知已被替代</text><text x="212" y="138" font-size="12">继续接受写入</text><text x="46" y="130" font-size="12">凭3票合法上岗</text><line x1="170" y1="70" x2="200" y2="70" stroke="#ef4444" stroke-dasharray="6 5"/></svg>
- title: 过半拦住旧写
  desc: 旧主侧只有2台,写请求永远凑不齐3份确认
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="246" cy="60" r="20" fill="#fef9c3" stroke="#ca8a04"/><text x="226" y="65" font-size="12">旧主</text><circle cx="282" cy="120" r="16" fill="#e0f2fe" stroke="#64748b"/><text x="274" y="125" font-size="12">F</text><text x="30" y="60" font-size="13">写请求 需要3份确认</text><text x="30" y="92" font-size="13">当前只有2台在线</text><rect x="30" y="110" width="150" height="34" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="40" y="132" font-size="13">提交失败 不可用</text><line x1="180" y1="127" x2="226" y2="127" stroke="#94a3b8" stroke-dasharray="4 3"/></svg>
- title: 恢复后清账
  desc: 旧主见更高任期即退位,未确认日志被新主覆盖
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="110" height="36" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="30" y="56" font-size="12">旧主未提交条目</text><text x="30" y="70" font-size="12">term2</text><line x1="130" y1="58" x2="180" y2="58" stroke="#ca8a04"/><polygon points="176,54 186,58 176,62" fill="#ca8a04"/><rect x="184" y="40" width="116" height="36" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="194" y="56" font-size="12">新主日志 term3</text><text x="194" y="70" font-size="12">覆盖对齐</text><rect x="80" y="110" width="160" height="34" rx="6" fill="#e0f2fe" stroke="#06b6d4"/><text x="92" y="132" font-size="13">旧主降级为Follower</text></svg>
- title: 令牌堵旁路
  desc: 绕过协议直写存储的旧令牌请求被 fencing 拒收
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="56" width="96" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="32" y="74" font-size="12">旧主 直写</text><text x="32" y="90" font-size="12">令牌5</text><rect x="204" y="56" width="96" height="44" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="216" y="74" font-size="13">磁盘存储</text><text x="216" y="90" font-size="12">已见令牌7</text><line x1="116" y1="78" x2="202" y2="78" stroke="#ef4444"/><text x="128" y="66" font-size="12">被拒绝</text><text x="70" y="150" font-size="12">单调令牌小者一律拒收</text></svg>
```

## 正文讲解

主从切换有一个令人生畏的极端形态:网络分区(Network Partition)把集群劈成两半,两边**各自选出了主**,各自接受写入——这就是脑裂(Split Brain)。它危险在「悄无声息」:两个主都自认合法,客户端两边都在写,等分区恢复,数据已经分叉,轻则丢写,重则资金错账。

先看过半机制(Quorum)如何从数学上堵死「合法双主」。过半的定义是超过半数,因此**任意两个过半集合必然有交集**——5 节点里 3 台和 3 台至少重叠 1 台。若允许两个主都靠过半上位,这个交集节点就必须在同一时间给两主投票,这在 Raft 等协议的规则里被直接禁止(一个任期一票)。结论:**同一时刻至多存在一个过半背书的主**。分区时多数侧 3 台选出新主;少数侧 2 台凑不齐过半,旧主收到的每个写请求都无法完成提交,客户端得不到成功应答。数据不会分叉——这就是上一节「过半提交」的用武之地。

但协议层的保证有边界:旧主可能**绕过共识协议**,以本地磁盘的身份直接写数据(比如旁路写日志文件、直连存储),或者分区期间外部系统(如文件锁)不感知任期变化。这时需要最后一道墙——**Fencing 令牌**:每次授权主的身份时发放单调递增的编号,资源方(存储、外部服务)记录见过的最大令牌,任何携带更小令牌的写入一律拒绝。租约过期让旧主「知道自己过时」,令牌让资源「不承认它过时」,一软一硬两道锁。

工程配置上还有一条朴素经验:**共识节点放奇数个,并尽量放同一故障域内**——把 5 个节点拆到两个机房各放 2 和 3,分区时只有 3 台那侧能用,这是刻意的取舍而非事故。脑裂不会消失,能做的是让「分叉」在协议层就不可能被提交。

```quiz
- type: design
  question: 为一个 5 节点 KV 集群设计防脑裂方案,要求覆盖节点数与部署、选主、旧主处置、存储层校验四个层面
  background: |-
    集群对外提供键值读写,一致性要求:已向客户端确认成功的写入不允许因分区与恢复而丢失或被未确认写入污染。网络可能在任意位置分区,节点也可能宕机后恢复。
  rubric:
    - 正确性:节点数取奇数,写提交与选主都必须过半确认,从数学上排除双主并立
    - 正确性:任一时刻集群至多一个过半背书的主,任期号单调递增并作为世代凭证
    - 异常处理:分区期间少数侧主无法凑齐过半确认,写入不得向客户端返回成功
    - 异常处理:旧主恢复后识别更高任期立即退位,未提交日志按新主日志覆盖对齐
    - 异常处理:资源方实施 fencing,只接受单调递增令牌的写入,旧令牌直接拒绝
    - 异常处理:客户端拿到明确失败后走重定向或重试,不得向旧主无限等待
    - 权衡:说明跨机房部署时过半所在侧的选择,以及可用性与一致性的取舍
    - 权衡:给出监控与告警,如任期变更频率、分区时长、令牌拒绝次数
  reference: |-
    参考思路:5 节点奇数部署,选举与写入提交均要求过半,从集合交集性质上杜绝两个过半主共存。分区时多数侧继续服务,少数侧旧主写请求无确认即不提交、不回复成功。恢复后旧主通过更高的任期号识别新主并降级,本地未提交条目按日志一致性规则被覆盖。对绕过协议的旁路写,存储层维护已见最大 fencing 令牌,旧令牌写入拒收。客户端对明确失败立即换主重试。跨机房部署时明确哪个机房拥有过半节点,并接受另一机房分区即不可写的取舍;配套任期变更、分区时长、令牌拒绝计数等监控,及时发现频繁切换与潜在脑裂征兆。
- type: scenario
  scenario: |-
    某历史系统由「主节点 + 3 个存储节点」组成,主节点通过心跳告知存储节点自己健在,存储节点被动接受写入,没有过半机制。一次网络抖动,3 个存储节点 30 秒没收到心跳,判定主死亡并推举了新主;而旧主其实活着,只是网络慢,它对自己的失职一无所知,继续向其中一个存储节点写入。
  question: 指出该系统架构缺失了哪些防脑裂要素,数据分叉会如何发生
  options:
    - 缺失过半选举与单调任期,故障判定凭单侧心跳;旧主与新主同时被部分存储节点承认,写入按各自路径落入不同节点,数据分叉且无法自动收敛
    - 只要给心跳加上加密签名,旧主就无法再写,脑裂自然消失,无需过半机制
    - 问题出在 30 秒超时太长,改成 3 秒就能避免误判,架构无需其他改动
    - 存储节点应该两边都接受写入,等旧主与新主协商好再合并,分叉会自动解决
  answer: 0
  explain: |-
    选项0正确:该系统的主合法性仅由「存储节点单方面的心跳判定」决定,没有过半投票与任期世代,新主与旧主可以同时被认为有效;写入路径各自为政就会落在不同节点上,且系统没有任何机制(交集、日志覆盖、令牌)让两边收敛,这正是脑裂的经典成因与后果。
    选项1错误:加密签名只能证明主的真实身份,防不了「身份真实但已被替代」的旧主;脑裂的关键是世代与多数派认可,不是身份伪造。
    选项2错误:缩短超时只会让误判更频繁,且无论超时多短,判定永远是概率性的;没有过半机制,误判后的双主结构照样成立。
    选项3错误:两边都写等于放弃互斥,数据分叉从可能变成必然;「事后协商合并」在没有版本与仲裁规则的情况下无法自动完成,冲突合并恰恰是最难收场的结局。
```
