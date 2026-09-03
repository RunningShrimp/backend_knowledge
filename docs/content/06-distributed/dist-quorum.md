---
id: dist-quorum
title: Quorum 过半机制
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 读写都用过半节点,就能容忍少数节点故障且不读到旧数据
prerequisites: [dist-consistency-model]
links:
  - id: dist-raft
    reason: Raft 选举与日志提交都建立在过半票的基础上
interview:
  q: 5 节点集群最多容忍几台故障?
  points: 写入需 3 台确认,因此最多挂 2 台;推而广之 N 台容忍 (N-1)/2 台
sources:
  - name: GitHub：etcd-io/etcd
    url: https://github.com/etcd-io/etcd
  - name: PingCAP 官方文档：TiDB 最佳实践
    url: https://docs.pingcap.com/zh/best-practices/tidb-best-practices/
---

## 生活类比

一家公司有 5 位合伙人,每人都持一枚公司私章。规矩定为:任何合同必须集齐 **3 枚章(过半)**才算生效;要核实一份合同真伪,你去**随机问其中 3 位**。

类比成立的地方:生效的合同盖了 3 枚章,你询问的又是 3 个人,两拨「过半」至少有一人重叠——这个人既盖过章又能作证。任何两批过半集合必然相交,这正是 Quorum(W+R>N)的全部数学基础:有了交集,新数据不会被旧数据冒充。

类比失效的地方:合伙人不宕机、不丢消息、撒谎有限期,而节点会假死、会磁盘损坏、回复会迟到;另外盖章是无状态的,节点却有「谁的数据更新」问题,所以真实系统还得给数据标版本号,取交集后比较版本取最新,而不能只靠「见过就算数」。

## 动画分镜

三个副本摆出两难:只写一台则读到旧值,写三台则太慢怕故障;镜头转向五节点集群,写请求需 3 台确认才算提交;读请求也问 3 台,取版本最新者;高亮两批过半的交集节点;最后换算出容忍上限,并解释为何集群偏爱奇数。

```steps
- title: 三副本两难
  desc: 只写一台读别台会读到旧值,全写又慢又怕故障
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="90" r="24" fill="#dcfce7" stroke="#16a34a"/><text x="40" y="95" font-size="13">新值</text><circle cx="180" cy="40" r="24" fill="#e0f2fe" stroke="#64748b"/><text x="166" y="45" font-size="13">旧值</text><circle cx="180" cy="140" r="24" fill="#e0f2fe" stroke="#64748b"/><text x="166" y="145" font-size="13">旧值</text><text x="228" y="60" font-size="12">只写1台:</text><text x="228" y="80" font-size="12">读到旧值</text><text x="228" y="120" font-size="12">写3台:太慢</text></svg>
- title: 过半写入
  desc: 5 节点写需 3 台确认,协调者收集到 3 票才算提交
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="90" r="24" fill="#cffafe" stroke="#06b6d4"/><text x="52" y="95" font-size="14">A</text><circle cx="180" cy="40" r="24" fill="#dcfce7" stroke="#16a34a"/><text x="172" y="45" font-size="14">B</text><circle cx="260" cy="90" r="24" fill="#dcfce7" stroke="#16a34a"/><text x="252" y="95" font-size="14">C</text><circle cx="180" cy="140" r="24" fill="#e0f2fe" stroke="#64748b"/><text x="172" y="145" font-size="14">D</text><line x1="84" y1="80" x2="158" y2="48" stroke="#06b6d4"/><line x1="84" y1="100" x2="238" y2="92" stroke="#06b6d4"/><text x="96" y="160" font-size="12">B C 确认 达到3/5 提交</text></svg>
- title: 过半读取
  desc: 读也问 3 台,比较版本号取最新,避免被旧副本骗到
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="90" r="24" fill="#fef9c3" stroke="#ca8a04"/><text x="40" y="95" font-size="13">读方</text><circle cx="180" cy="40" r="24" fill="#e0f2fe" stroke="#64748b"/><text x="168" y="42" font-size="13">v3</text><circle cx="260" cy="90" r="24" fill="#dcfce7" stroke="#16a34a"/><text x="248" y="92" font-size="13">v5</text><circle cx="180" cy="140" r="24" fill="#e0f2fe" stroke="#64748b"/><text x="168" y="142" font-size="13">v4</text><line x1="84" y1="82" x2="156" y2="50" stroke="#94a3b8"/><line x1="84" y1="90" x2="236" y2="90" stroke="#94a3b8"/><line x1="84" y1="98" x2="156" y2="130" stroke="#94a3b8"/><text x="150" y="168" font-size="12">取最大版本 v5 返回</text></svg>
- title: 交集定理
  desc: 写集合与读集合都过半,W+R>N 必有公共节点
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="120" cy="90" r="52" fill="#cffafe" stroke="#06b6d4" fill-opacity="0.6"/><circle cx="200" cy="90" r="52" fill="#fef9c3" stroke="#ca8a04" fill-opacity="0.6"/><text x="70" y="60" font-size="13">写过半W</text><text x="222" y="60" font-size="13">读过半R</text><text x="146" y="96" font-size="13">交集</text><text x="90" y="164" font-size="12">交集节点保证读到已写数据</text></svg>
- title: 容忍上限
  desc: N 台写入需过半,最多容忍 (N-1)/2 台同时故障
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="80" r="22" fill="#dcfce7" stroke="#16a34a"/><text x="64" y="85" font-size="13">1</text><circle cx="140" cy="50" r="22" fill="#dcfce7" stroke="#16a34a"/><text x="134" y="55" font-size="13">2</text><circle cx="140" cy="116" r="22" fill="#dcfce7" stroke="#16a34a"/><text x="134" y="121" font-size="13">3</text><circle cx="230" cy="50" r="22" fill="#fee2e2" stroke="#ef4444"/><text x="224" y="55" font-size="13">4</text><circle cx="230" cy="116" r="22" fill="#fee2e2" stroke="#ef4444"/><text x="224" y="121" font-size="13">5</text><text x="170" y="168" font-size="12">红色2台可挂 绿色3台保活</text></svg>
- title: 奇数选型
  desc: 容忍力只看 majority,偶数台不增加容忍却多花机器钱
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="44" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="60" font-size="13">4台: 过半3</text><text x="30" y="78" font-size="13">容忍1台</text><rect x="170" y="40" width="130" height="44" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="180" y="60" font-size="13">5台: 过半3</text><text x="180" y="78" font-size="13">容忍2台</text><text x="60" y="130" font-size="12">同样3票 5台多容忍1台</text><text x="60" y="150" font-size="12">所以生产偏爱奇数</text></svg>
```

## 正文讲解

三个副本摆在你面前一个经典两难:写入只落一台,另一台挂了重启,读请求路由到它就会拿到旧值,违反一致性承诺;那就三台全写?写三台看似安全,可只要有一台响应慢,整个写入就得干等,任何一台故障都会导致**无法完成全部写入**——比单台写入更脆弱。

Quorum(N 仲裁机制)给出第三条路:**写入和读取都不必涉及全部节点,但都必须触及过半**。以 5 节点集群为例,写入需 W=3 台确认才算提交;读取时问 R=3 台,比较版本号取最新。关键在一个算式:W+R=3+3=6 > 5。写过半的 3 台与读过半的 3 台,**至少有 1 台重叠**——两批「过半」不可能毫无交集。读到的那台要么见过最新版本,要么说明最新写入还没发生过。这就是为什么「读写都用过半」既能容忍故障又不读到旧数据。

容忍能力由此可算:过半是 floor(N/2)+1,N=5 需 3 台存活,因此最多容忍 2 台同时故障;一般地 N 台容忍 (N-1)/2 台。这也解释了为什么共识集群几乎都用奇数:4 台过半是 3、只容忍 1 台;5 台过半也是 3、容忍 2 台——**同样 3 票,5 台多容忍 1 台**,偶数纯属浪费机器。

代价也要认识清楚:写 3 台比写 1 台延迟高;跨机房部署时「过半」可能集中在一个机房,分区时少数派一侧会整体不可写。Quorum 提供的是**一致性下限**,不是万能可用性。选举、日志提交等更高层协议,都把这个「过半」当作地基——下一节的 Raft 就是典型。

```quiz
- type: single
  question: 一个 5 节点 Quorum 集群,写入需 3 台确认。该集群最多能容忍几台节点同时故障?
  options:
    - 1 台
    - 2 台
    - 3 台
    - 5 台
  answer: 1
  explain: |-
    选项0错误:容忍 1 台是 3 节点集群(N=3 过半 2)的上限,5 节点的上限更高。
    选项1正确:5 节点过半为 3,3 台存活即可凑齐写入确认,因此最多允许 2 台同时故障,即 (5-1)/2=2。
    选项2错误:挂 3 台只剩 2 台,凑不齐过半 3 票,写入无法完成,集群不可用。
    选项3错误:挂 5 台等于全灭,任何协议都无法在零节点上提供服务。
- type: scenario
  scenario: |-
    某团队搭建 7 节点存储集群,为了降低写入延迟,把写确认数设为 W=3,读确认数也设为 R=3。上线后偶发故障:某客户端刚完成一次写入(拿到 3 台确认),另一个客户端随后的读取恰好没看到这条数据。团队怀疑硬件有坏盘,排查半天无果。
  question: 从 Quorum 交集条件的角度解释该现象,并给出参数上的修复建议
  options:
    - W+R=6 不大于 N=7,写集合与读集合可能完全不相交,读到旧值是协议允许的结果;应调回 W=4 或 R=4 以上
    - 现象说明 7 台中确有坏盘,数据丢失,与参数无关
    - W=3 太小导致写入三台也可能失败,应把 W 调成 7 保证绝对一致
    - 应该把读取改为随机读任意一台,反正最终会一致
  answer: 0
  explain: |-
    选项0正确:Quorum 防旧读的前提是 W+R>N。W=3、R=3 时两集合各 3 台,7 台中完全可以互不重叠,交集定理失效,读到旧值在协议层面合法;把 W 或 R 任一调到 4,使 W+R≥8>7,交集恢复。
    选项1错误:这不是硬件故障,而是参数不满足交集条件导致的确定性空档,查盘查不出问题。
    选项2错误:W=7 意味着任何一台故障就写不进去,容忍度降为零,为一致性牺牲全部可用性,违背 Quorum 折中初衷。
    选项3错误:单台随机读连基本保障都没有,旧值窗口反而更大;修复方向是恢复 W+R>N,不是削弱读取。
- type: code
  question: 编写 quorumInfo(n)：返回一个对象,包含 write(写入需确认的过半节点数,即 floor(n/2)+1)与 tolerate(最多可容忍的故障台数,即 write 减一)
  entry: quorumInfo
  starter: |-
    function quorumInfo(n) {
      // write = Math.floor(n / 2) + 1
      // tolerate = write - 1
      // 返回 { write: ..., tolerate: ... }
      return null;
    }
  tests:
    - input: [5]
      expect: { "write": 3, "tolerate": 2 }
      name: 五节点容忍两台
    - input: [3]
      expect: { "write": 2, "tolerate": 1 }
      name: 三节点容忍一台
    - input: [7]
      expect: { "write": 4, "tolerate": 3 }
      name: 七节点容忍三台
    - input: [4]
      expect: { "write": 3, "tolerate": 2 }
      name: 四节点过半仍是三票
  solution: |-
    function quorumInfo(n) {
      const write = Math.floor(n / 2) + 1;
      return { write: write, tolerate: write - 1 };
    }
  hint: 注意 4 台这种偶数情况,过半同样是 3,但相对 5 台它少容忍一台
```
