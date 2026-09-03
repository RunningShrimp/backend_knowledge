---
id: dist-raft
title: Raft 共识算法
module: 06-分布式系统
level: L3
hot2026: false
oneLiner: 选主、复制日志、过半提交三步走,让多数派对操作顺序达成一致
prerequisites: [dist-quorum]
links:
  - id: dist-quorum
    reason: Raft 的选举与提交都以过半票为安全底线
  - id: dist-failover
    reason: Leader 宕机后的快速重选是主从切换的工业级实现
  - id: dist-split-brain
    reason: 任期号与过半约束共同防止分区下出现双主
interview:
  q: Raft 如何保证已提交的日志在新主上任后不丢?
  points: 选举限制要求候选人日志不比投票者旧才能获票,因此新主必然包含全部已提交条目;旧任期条目不能靠计数直接提交,须由当前任期条目间接带提交
sources:
  - name: Raft 官网
    url: https://raft.github.io/
  - name: MIT 6.824/6.5840 Lab：Raft
    url: https://pdos.csail.mit.edu/6.824/labs/lab-raft1.html
---

## 生活类比

一个 5 人学习小组要共同维护一份「已完成的作业清单」。大家推举一名课代表(Leader):所有作业先交给课代表登记,他抄送给每位组员(复制日志),**收到至少 3 人的「收到」回执(过半)后,这条作业才算正式入册(提交)**。

类比成立的地方:清单的权威来自课代表,但课代表的合法性来自大家投票;过半回执保证任何两条「已入册」记录之间不会互相矛盾——这正是共识的本质:对一串操作的顺序达成多数派一致。

类比失效的地方:课代表请假时,小组必须立刻补选,而选课代表可以商量「你资历最深你来」;分布式选举没有班主任拍板,靠随机超时抢跑。更重要的是一条微妙规则:新课代表上任后,前任遗留、还没凑齐回执的作业**不能直接算完成**,必须以自己的名义重新登记一遍才稳妥——这条「旧任期日志需当前任期重提交」的约束是 Raft 安全性的精髓,生活类比里没有对应物。

## 动画分镜

先呈现三角色状态图,Follower 长时间收不到心跳转变为 Candidate 发起拉票;展示投票约束(一任一票、日志不落后);新 Leader 上任后接收客户端请求,把日志并行转发,过半确认后提交并广播;最后演一遍 Leader 宕机、新主选出、旧主回归降级的完整闭环。

```steps
- title: 三种角色
  desc: Follower 被动同步,Candidate 竞选,Leader 唯一干活
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="48" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="32" y="80" font-size="13">Follower</text><text x="34" y="98" font-size="12">跟随者</text><rect x="120" y="60" width="80" height="48" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="126" y="80" font-size="13">Candidate</text><text x="136" y="98" font-size="12">竞选者</text><rect x="220" y="60" width="80" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="238" y="80" font-size="13">Leader</text><text x="240" y="98" font-size="12">主节点</text><line x1="100" y1="78" x2="118" y2="78" stroke="#94a3b8"/><polygon points="114,74 122,78 114,82" fill="#94a3b8"/><line x1="200" y1="78" x2="218" y2="78" stroke="#94a3b8"/><polygon points="214,74 222,78 214,82" fill="#94a3b8"/></svg>
- title: 心跳超时
  desc: Follower 在随机时限内没等到心跳,自增任期发起选举
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="90" x2="300" y2="90" stroke="#94a3b8"/><circle cx="90" cy="90" r="6" fill="#06b6d4"/><text x="70" y="70" font-size="12">收到心跳</text><circle cx="230" cy="90" r="6" fill="#ef4444"/><text x="196" y="70" font-size="12">心跳停了</text><rect x="176" y="104" width="120" height="30" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="184" y="124" font-size="12">超时变Candidate</text><text x="24" y="150" font-size="12">随机时限 150 到 300 毫秒 避免同时抢跑</text></svg>
- title: 拉票过半
  desc: 一任一票且候选人日志不比自己旧,过半票当选
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="26" fill="#fef9c3" stroke="#ca8a04"/><text x="144" y="95" font-size="14">Cand</text><circle cx="40" cy="40" r="20" fill="#dcfce7" stroke="#16a34a"/><text x="32" y="45" font-size="13">票1</text><circle cx="280" cy="40" r="20" fill="#dcfce7" stroke="#16a34a"/><text x="272" y="45" font-size="13">票2</text><circle cx="40" cy="140" r="20" fill="#dcfce7" stroke="#16a34a"/><text x="32" y="145" font-size="13">票3</text><circle cx="280" cy="140" r="20" fill="#e0f2fe" stroke="#64748b"/><text x="272" y="145" font-size="13">票4</text><line x1="134" y1="72" x2="56" y2="48" stroke="#94a3b8"/><line x1="186" y1="72" x2="264" y2="48" stroke="#94a3b8"/><line x1="134" y1="108" x2="56" y2="132" stroke="#94a3b8"/><text x="120" y="170" font-size="12">3/5 过半当选新Leader</text></svg>
- title: 请求走主
  desc: 客户端写请求一律先到 Leader,由它定顺序
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="66" width="70" height="40" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="30" y="91" font-size="13">客户端</text><rect x="130" y="60" width="70" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="146" y="89" font-size="13">Leader</text><rect x="250" y="24" width="58" height="36" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="256" y="40" font-size="12">F1</text><rect x="250" y="120" width="58" height="36" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="256" y="136" font-size="12">F2</text><line x1="86" y1="86" x2="128" y2="84" stroke="#94a3b8"/><line x1="200" y1="76" x2="248" y2="46" stroke="#94a3b8"/><line x1="200" y1="92" x2="248" y2="134" stroke="#94a3b8"/><text x="96" y="150" font-size="12">所有写都经主转发</text></svg>
- title: 过半提交
  desc: 日志条目获过半确认后提交,再通知各副本应用
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="130" y="66" width="60" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="140" y="93" font-size="13">Leader</text><circle cx="40" cy="40" r="18" fill="#dcfce7" stroke="#16a34a"/><text x="32" y="45" font-size="12">ack</text><circle cx="280" cy="40" r="18" fill="#dcfce7" stroke="#16a34a"/><text x="272" y="45" font-size="12">ack</text><circle cx="40" cy="140" r="18" fill="#e0f2fe" stroke="#64748b"/><text x="32" y="145" font-size="12">慢</text><text x="96" y="164" font-size="12">2+主自己=3 过半 提交</text><line x1="128" y1="78" x2="60" y2="48" stroke="#16a34a"/><line x1="192" y1="78" x2="260" y2="48" stroke="#16a34a"/><line x1="128" y1="98" x2="60" y2="132" stroke="#94a3b8" stroke-dasharray="4 3"/></svg>
- title: 换主安全
  desc: 新主必含全部已提交日志,旧任期条目须重新过半
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="120" height="26" rx="5" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="48" font-size="12">已提交日志 必在新主</text><rect x="20" y="70" width="120" height="26" rx="5" fill="#fef9c3" stroke="#ca8a04"/><text x="30" y="88" font-size="12">旧任期未提交条目</text><rect x="20" y="110" width="120" height="26" rx="5" fill="#e0f2fe" stroke="#64748b"/><text x="30" y="128" font-size="12">以新任期重新过半</text><line x1="142" y1="83" x2="196" y2="90" stroke="#ca8a04"/><polygon points="192,86 202,90 192,94" fill="#ca8a04"/><rect x="200" y="70" width="100" height="40" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="210" y="94" font-size="13">新Leader</text></svg>
```

## 正文讲解

要让 5 台机器对「客户端发来的每条命令按什么顺序执行」达成铁板一块的一致,最直觉的方案是设一个主节点说了算——可主节点会宕机,宕机后谁来接、凭什么接,又容易吵出两个主。Raft 的贡献在于把这件极难的事拆成三个好懂的子问题:**选主(Leader Election)、日志复制(Log Replication)、安全性(Safety)**。

**选主**:平时所有节点都是 Follower,Leader 周期性发心跳宣示存在。Follower 在一个随机时限(如 150 到 300 毫秒)内没等到心跳,就自增任期号(Term)、变身 Candidate 向所有人拉票。投票规则防止混乱:每个节点在一个任期内只投一票(先到先得),且**候选人的日志必须不比投票者旧**才给票。凑齐过半票即当选。随机超时让抢跑者天然错开,极少出现平票。

**日志复制**:所有写请求先到 Leader,它把命令追加为一条日志,并行转发给各 Follower;当**连同自己在内过半节点**确认写入,该条目被提交,Leader 通知大家应用到状态机,再回复客户端成功。这层过半确认正是上一节 Quorum 的直接应用。

**安全性**是 Raft 最容易被面试官追问的部分:Leader 更替时,「选举限制」保证新主拥有全部已提交日志——因为日志落后的人拉不到过半票。但有一条微妙规则:**Leader 不能仅凭过半计数去直接提交旧任期的日志条目**,必须等自己任期的条目提交时将其间接带过。经典论文用反例证明:跳过这条规则,一条已被复制到多数节点但未提交的旧条目,可能在换主后被覆盖,已回复客户端的数据就丢了。Raft 通过「当前任期条目带提交旧条目」堵死这个洞,这也是它对 Paxos 最著名的一次工程化补全。

> 截至 2026-09：2026 版面试资料已把 Raft 直接挂到 etcd 与 Kubernetes 的底层实现上提问，「etcd、K8s 底层都用 Raft 保证一致性」已成高频真题；这一云原生载体的新问法，以及 etcd 提供的 lease、watch、选举等分布式原语，见新知识点 dist-cloud-native《云原生一致性：etcd 与 Kubernetes》。

```quiz
- type: design
  question: 为一个 5 节点 Raft 集群支撑的分布式 KV 存储设计「主节点宕机后的自动切换」方案,要求不丢已确认写入、不出双主
  background: |-
    集群 5 台节点,客户端通过任意节点读写。写入语义要求线性一致:一旦客户端收到写入成功确认,无论后续谁当主,这条数据都必须可读。
  rubric:
    - 正确性:写入必须经 Leader 转发且过半节点确认后才回复客户端成功,单点确认不算提交
    - 正确性:选举限制生效,日志落后的候选人拿不到过半票,保证新主包含全部已提交条目
    - 异常处理:Follower 使用随机选举超时,避免多节点同时发起选举造成选票瓜分
    - 异常处理:分区或宕机期间旧 Leader 收不到过半确认则提交失败,不得向客户端回复成功
    - 异常处理:旧 Leader 恢复后识别到更高任期号,立刻退位为 Follower 并回滚未提交条目
    - 权衡:选举超时不能太短以免频繁误选,也不能太长以免不可用窗口过大,给出量级与理由
    - 权衡:说明读请求的处理(走 Leader 读或 ReadIndex),以及一致性强度与延迟的取舍
  reference: |-
    参考思路:常态下客户端写请求到达 Leader,Leader 追加日志并行复制,过半确认后提交并应答。Leader 宕机后,Follower 在随机超时内未收到心跳即自增任期发起选举;投票遵循一任一票与日志新旧检查,过半者当选。由于选举限制,新主必然拥有全部已提交日志,已确认写入不丢。旧主若只是分区而非死亡,它在少数侧无法凑齐过半确认,不会提交;恢复后收到更高任期的消息即降级。读路径若追求严格线性一致可走 Leader 并用 ReadIndex 确认自己仍是有效主,追求低延迟可接受从 Follower 读的旧值窗口。参数上选举超时取数百毫秒量级,是误选率与不可用窗口的折中。
- type: scenario
  scenario: |-
    5 节点 Raft 集群发生网络分区:Leader 与 1 个 Follower 被隔离在少数侧,另外 3 个 Follower 在多数侧。客户端仍然连着旧 Leader,持续发来写入请求;多数侧随后选出新 Leader 并开始服务其他客户端。
  question: 分区期间旧 Leader 收到的写入会有什么命运?分区恢复后旧 Leader 与它的日志如何处理?
  options:
    - 旧 Leader 照常提交这些写入,恢复后新 Leader 向它同步补齐
    - 旧 Leader 凑不齐过半确认,这些写入不能提交,客户端得不到成功应答;恢复后旧 Leader 发现更高任期退位,未提交条目被新主日志覆盖
    - 集群会出现两个 Leader 各自提交,数据永久分叉,只能人工修复
    - 多数侧会主动等待旧 Leader 归队再一起提交,分区期间全集群不可写
  answer: 1
  explain: |-
    选项0错误:提交需要过半确认,旧 Leader 侧只有 2 台,凑不齐 3 票,这些写入根本达不到提交条件,谈不上「照常提交」。
    选项1正确:过半机制保证少数侧无法提交;客户端得不到成功应答,符合「未确认即未提交」的契约;恢复后旧 Leader 看到更高任期号退位,其未提交条目按日志匹配规则被覆盖,集群收敛为一份日志。
    选项2错误:两个过半集合必然相交,Raft 任期与投票规则下同一任期不可能产生两个 Leader,数据不会永久分叉——这正是过半提交防脑裂的意义。
    选项3错误:Raft 的可用性设计恰恰允许多数侧继续服务,分区期间多数侧照常提交写入,不存在「等少数派归队」的机制。
```
