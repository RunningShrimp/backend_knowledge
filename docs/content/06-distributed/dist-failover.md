---
id: dist-failover
title: 故障检测与主从切换
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 心跳超时判生死,过半投票选新主,租约与令牌防旧主还魂
prerequisites: [dist-quorum]
links:
  - id: dist-quorum
    reason: 新主的合法性来自过半投票而非任何单点钦定
  - id: db-replication
    reason: 数据库主从复制是主从切换最常发生的现场
  - id: dist-split-brain
    reason: 检测误判叠加网络分区就升级为脑裂问题
interview:
  q: 为什么不能凭一次心跳丢失就判定节点死亡?切换时如何防止旧主继续写?
  points: 丢一次心跳可能只是网络抖动,误判会引发无谓切换;主流做法是连续多次超时或按心跳间隔估算怀疑度再判死。防旧主靠租约到期失效与单调递增 fencing 令牌,存储层拒收旧令牌的写入
sources:
  - name: MIT 6.824/6.5840 Lab：Raft
    url: https://pdos.csail.mit.edu/6.824/labs/lab-raft1.html
  - name: GitHub：etcd-io/etcd
    url: https://github.com/etcd-io/etcd
---

## 生活类比

一档直播节目里,主持人突然没了声音。导播不会立刻换人——可能只是他耳麦没电。导播连拨三次电话都无人接听(连续心跳超时),才宣布「主持失联」,由备场主持顶上;同时把新的节目台本编号(递增令牌)发给备场主持,并通知提词器:**凡报不出最新台本编号的人,一律拒收其指令**。

类比成立的地方:判定失联只能基于「一段时间没消息」的概率推断,永远存在误判;而「最新编号才能发令」的规矩,保证了即便旧主持事后复活,也插不进话。

类比失效的地方:导播可以打到「人工确认」这一步,分布式节点之间没有可靠的最后一问——**异步网络里不存在「他肯定死了」的确定答案**,这是故障检测的根本局限(主流说法:异步系统中最完美的故障检测器在理论上不可实现,工程上只能用超时近似)。另外提词器是单一设备,而「资源方」在分布式里本身也是一组节点,令牌校验要落在数据真正存放的地方。

## 动画分镜

主节点的心跳一格格点亮时间轴;某格开始连续空缺,怀疑度仪表指针爬升越线;从节点发起拉票,过半选出新主;镜头一转,旧主网络恢复重新发声,带着旧令牌的写请求撞上资源方的校验墙被弹回;收尾是切换后的补数据与流量重定向。

```steps
- title: 心跳保活
  desc: 主节点每秒广播心跳,从节点记录到达时刻
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="38" y="89" font-size="13">主节点</text><rect x="210" y="60" width="90" height="48" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="228" y="89" font-size="13">从节点</text><line x1="100" y1="84" x2="208" y2="84" stroke="#16a34a"/><text x="110" y="72" font-size="12">心跳每秒一次</text><text x="110" y="126" font-size="12">对端记录最近到达时刻</text></svg>
- title: 超时怀疑
  desc: 连续多个周期无心跳,怀疑度上升越过阈值判失联
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="120" x2="300" y2="120" stroke="#94a3b8"/><circle cx="60" cy="120" r="6" fill="#16a34a"/><circle cx="110" cy="120" r="6" fill="#16a34a"/><circle cx="170" cy="120" r="6" fill="#fef9c3" stroke="#ca8a04"/><circle cx="230" cy="120" r="6" fill="#ef4444"/><rect x="150" y="40" width="150" height="30" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="160" y="60" font-size="13">连丢三次 判定失联</text><text x="24" y="160" font-size="12">黄格仅怀疑 红格才判死</text></svg>
- title: 过半选新
  desc: 候选拉票,过半同意才上位,呼应 Quorum 规则
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="24" fill="#fef9c3" stroke="#ca8a04"/><text x="140" y="95" font-size="13">候选</text><circle cx="50" cy="40" r="18" fill="#dcfce7" stroke="#16a34a"/><text x="42" y="45" font-size="12">票1</text><circle cx="270" cy="40" r="18" fill="#dcfce7" stroke="#16a34a"/><text x="262" y="45" font-size="12">票2</text><circle cx="50" cy="146" r="18" fill="#dcfce7" stroke="#16a34a"/><text x="42" y="151" font-size="12">票3</text><circle cx="270" cy="146" r="18" fill="#e0f2fe" stroke="#64748b"/><text x="262" y="151" font-size="12">票4</text><line x1="140" y1="74" x2="66" y2="48" stroke="#94a3b8"/><line x1="180" y1="74" x2="254" y2="48" stroke="#94a3b8"/><line x1="140" y1="106" x2="66" y2="138" stroke="#94a3b8"/><text x="112" y="172" font-size="12">3/5 过半 新主合法</text></svg>
- title: 误判难免
  desc: 网络抖动不等于宕机,检测只有概率没有绝对
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="120" height="70" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="80" font-size="13">节点活着</text><text x="34" y="102" font-size="12">只是网络抖动</text><rect x="180" y="50" width="120" height="70" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="194" y="80" font-size="13">被误判死亡</text><text x="194" y="102" font-size="12">触发多余切换</text><line x1="140" y1="85" x2="178" y2="85" stroke="#ef4444" stroke-dasharray="5 4"/><text x="96" y="150" font-size="12">异步网络无确定答案</text></svg>
- title: 租约 fencing
  desc: 新主持单调递增令牌,资源方拒收旧令牌写入
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="100" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="34" y="60" font-size="12">新主 令牌7</text><text x="34" y="76" font-size="12">租约有效</text><rect x="20" y="116" width="100" height="40" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="34" y="134" font-size="12">旧主 令牌5</text><text x="34" y="150" font-size="12">租约已过期</text><rect x="200" y="66" width="100" height="52" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="210" y="88" font-size="13">存储方</text><text x="210" y="106" font-size="12">只认最大令牌</text><line x1="120" y1="62" x2="198" y2="84" stroke="#16a34a"/><polygon points="194,80 204,86 192,90" fill="#16a34a"/><line x1="120" y1="136" x2="198" y2="104" stroke="#ef4444"/><polygon points="192,98 204,104 192,110" fill="#ef4444"/><text x="216" y="150" font-size="12">旧写入被拒</text></svg>
- title: 切换收尾
  desc: 数据补齐,客户端重定向,择机回切并演练
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="80" height="44" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="93" font-size="13">客户端</text><rect x="150" y="66" width="70" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="162" y="93" font-size="13">新主</text><rect x="250" y="66" width="58" height="44" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="256" y="86" font-size="12">补数据</text><text x="256" y="102" font-size="12">追日志</text><line x1="100" y1="88" x2="148" y2="88" stroke="#94a3b8"/><line x1="220" y1="88" x2="248" y2="88" stroke="#94a3b8"/><text x="88" y="150" font-size="12">发现失败重试 完成收敛</text></svg>
```

## 正文讲解

生产集群的日常不是「永远正常」,而是「随时有机器出问题」。故障检测与主从切换(Failover)就是集群的自愈机制:发现某个节点不行了,把它承担的角色搬给别人。这套机制有两个核心难题:**怎么判定死亡,以及切换后怎么防止死者还魂**。

**判定死亡没有银弹。** 主节点周期性发心跳,从节点若在一个周期内没收到,还不足以下结论——丢一次心跳可能只是网络抖动,贸然切换的代价(中断服务、数据搬迁)远大于再等一下。工程上普遍要求**连续多个周期超时**才标记失联;更精细的 Phi Accrual 检测器按心跳历史间隔估算「当前有多可疑」,把二值的死活判断变成连续的怀疑度。但根本上,异步网络里「没收到回复」永远分不清「对方挂了」还是「路断了」,一切判定都是概率性的,调阈值就是在误判率与发现速度之间做权衡。

**切换要靠过半投票背书。** 判定主节点失联后,候选从节点发起拉票,获得过半同意才上位——这与 Quorum 一脉相承:保证任意两代主节点必然重叠过至少一个见证者,日志以新带旧,已确认数据不丢。

**最难的是防旧主还魂。** 旧主可能只是慢了一拍:新主已选出,它却还以为自己是主,继续接受写入——这就是脑裂的入口,下一节细讲。工程上有两道防线:**租约(Lease)**——主的身份带有效期,到期必须续期,网络分区时租约自然过期;**Fencing 令牌**——每次授权发放单调递增的编号,数据真正所在的存储层只接受最大令牌的写入,旧令牌一律拒绝。租约让旧主「知道自己过时」,令牌让存储「不承认它过时」,双保险缺一不可。

```quiz
- type: single
  question: 从节点发现主节点连续多个心跳周期未响应,先不切换而选择继续观察一小段时间。这主要是在权衡什么?
  options:
    - 观察越久,节省的网络带宽越多
    - 误判(仅网络抖动却切换)与发现延迟(真宕机却迟迟不切)之间的权衡
    - 观察期是为了让主节点有时间清理磁盘缓存
    - 观察期是为了等待全部从节点同时确认,缺一不可
  answer: 1
  explain: |-
    选项0错误:心跳流量本身极小,带宽不是故障检测考虑的成本项。
    选项1正确:阈值定得短,网络抖动就被误判成宕机,触发代价高昂且完全不必要的切换;阈值定得长,真宕机时要干等很久才切换,服务不可用窗口拉长。观察时长正是在这两种代价之间找平衡。
    选项2错误:磁盘缓存与心跳判活无关,主节点死亡与否和缓存清理没有因果关系。
    选项3错误:切换合法性来自过半投票,不要求全部从节点确认;等全票反而让个别慢节点拖死整个切换流程。
- type: scenario
  scenario: |-
    5 节点集群:主节点 M 与从节点 F1 被一台故障交换机隔离在少数侧,F2、F3、F4 在多数侧。F2 观察到 M 心跳中断,超时后发起选举,拉到 F3、F4 的票凑齐过半当选新主并开始服务。随后交换机恢复,M 带着一条刚写入本地、未获过半确认的数据回来了。
  question: 描述 M 恢复后这条未确认数据的命运,以及系统靠什么保证它不会污染新数据
  options:
    - M 恢复后继续当主,把本地数据同步给 F2 与 B,集群以 M 为准
    - M 发现更高任期的主后退位为从,本地那条未过半确认的数据被新主的日志覆盖,不会污染集群;同时其旧令牌写入会被存储层 fencing 校验拒绝
    - 未确认数据会被正式提交,因为写已落盘就应当生效
    - 系统会回滚新主已提交的数据,以 M 的数据为准重新对齐
  answer: 1
  explain: |-
    选项0错误:M 分区期间无法凑齐过半确认,不满足继续当主的合法性;若允许它以本地数据为准,等于承认少数派可以推翻多数派,过半机制失效。
    选项1正确:过半机制保证新旧主必然有共同见证者,M 恢复后收到更高任期信息即退位;未过半确认的写不构成提交,按日志一致性规则被新主覆盖;若它绕过协议直写外部存储,fencing 令牌校验是最后一道墙。两道机制共同保证旧数据不入册。
    选项2错误:落盘只说明写入到达了那一台机器,提交的判据是过半确认并向客户端应答;未确认即未提交,不因落盘而生效。
    选项3错误:方向完全反了。多数派新主的数据才是权威,M 的本地未确认数据是应被清除的一方,绝无以少数侧数据回滚多数派提交数据的道理。
- type: code
  question: 实现心跳失联检测。编写 deadNodes(nodes, now, timeout)：nodes 为二元组数组,元素形如 [id, lastBeat] 表示该节点最近一次心跳时刻;返回所有满足 now - lastBeat 大于 timeout 的节点 id 按输入顺序组成的数组
  entry: deadNodes
  starter: |-
    function deadNodes(nodes, now, timeout) {
      // 对每个节点判断 now - lastBeat > timeout 是否成立
      // 收集失联节点的 id,保持输入顺序
      return [];
    }
  tests:
    - input: [[["a", 160], ["b", 140]], 200, 50]
      expect: ["b"]
      name: 只有超时节点失联
    - input: [[["a", 1]], 100, 99]
      expect: []
      name: 恰好等于阈值不算失联
    - input: [[["x", 0], ["y", 0], ["z", 10]], 100, 90]
      expect: ["x", "y"]
      name: 多节点按序输出
    - input: [[], 1000, 10]
      expect: []
      name: 空列表返回空
  solution: |-
    function deadNodes(nodes, now, timeout) {
      const res = [];
      for (const item of nodes) {
        const id = item[0];
        const lastBeat = item[1];
        if (now - lastBeat > timeout) {
          res.push(id);
        }
      }
      return res;
    }
  hint: 判定条件是严格大于,等于 timeout 仍视为存活
```
