---
id: dist-cloud-native
title: 云原生一致性：etcd 与 Kubernetes
module: 06-分布式系统
level: L2
hot2026: true
oneLiner: Kubernetes 把集群状态存进 etcd，一致性考题的默认载体从抽象节点变成了云原生组件
prerequisites: [dist-raft]
links:
  - id: dist-raft
    reason: etcd 的一致性正是 Raft 的工业级实现，先懂选主与过半提交再读本篇
  - id: dist-split-brain
    reason: etcd 的 quorum 模型是「过半机制防脑裂」在云原生世界的落地样本
interview:
  q: etcd 和 Kubernetes 是什么关系？etcd 提供了哪些分布式原语？
  points: K8s 官方文档明确 API 服务器把集群状态存储在 etcd；etcd 是强一致 KV 存储，提供 lease 租约、watch 监听、选举与分布式锁等原语；Raft 在 etcd 里工程化为线性一致读与串行读两档；2026 面试一致性题的默认载体已从抽象节点变成 etcd/K8s
sources:
  - name: Kubernetes 官方文档：操作 Kubernetes 中的 etcd 集群
    url: https://kubernetes.io/zh-cn/docs/tasks/administer-cluster/configure-upgrade-etcd/
  - name: etcd docs：API guarantees
    url: https://etcd.io/docs/v3.5/learning/api_guarantees/
  - name: GitHub：etcd-io/raft
    url: https://github.com/etcd-io/raft
---

## 生活类比

一个剧团有一块「总谱台」：今天谁到场、谁演主角、下一场怎么换景，全部只以谱台上的登记为准。指挥、演员、后台都来查这一处，谁也不凭各自记忆行事——谱台不是发号施令的人，而是**全团状态的唯一权威记录**。Kubernetes 里这块谱台就是 etcd：调度器、控制器、节点代理都经由 API Server 读写它，集群「现在是什么样」由它说了算。

类比成立的地方：单一权威、人人可查、改动留痕，任何组件都不私藏一份「自己认为的现状」。

类比失效的地方：谱台是纸做的、不会宕机，而 etcd 是多副本强一致集群，写入要过半确认；更重要的是 etcd 的 **lease 租约**能让登记自动失效——演员停止报到，登记到点自动除名，不需要人来撕掉那一页。这种「不续约即消失」的自动过期，是纸面谱台完全没有的能力。

## 动画分镜

先看 K8s 集群全景，各组件的箭头都汇聚到 etcd；拆开 etcd 展示 Raft 复制与过半确认；随后依次点亮三件原语：lease 租约随 TTL 熄灭、watch 把变更即时推送出去、选举与分布式锁靠竞争创建同一个 key 完成；结尾切到面试现场，题面从「5 台抽象节点」换成「etcd 与 K8s」。

```steps
- title: 状态的归宿
  desc: K8s 的 Pod、Node、配置等集群状态由 API Server 写入 etcd
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="20" width="88" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="26" y="41" font-size="12">调度器</text><rect x="16" y="128" width="88" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="26" y="149" font-size="12">控制器</text><rect x="120" y="72" width="86" height="36" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="130" y="95" font-size="13">API Server</text><rect x="238" y="66" width="66" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="250" y="86" font-size="13">etcd</text><text x="248" y="104" font-size="11">集群状态</text><line x1="104" y1="40" x2="126" y2="80" stroke="#94a3b8"/><line x1="104" y1="140" x2="126" y2="100" stroke="#94a3b8"/><line x1="206" y1="90" x2="236" y2="90" stroke="#06b6d4"/><polygon points="232,86 242,90 232,94" fill="#06b6d4"/><text x="60" y="90" font-size="11">kubectl 亦经 API Server</text></svg>
- title: 强一致底座
  desc: etcd 是强一致 KV 存储，写请求经 Raft 过半确认才生效
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="90" r="22" fill="#dcfce7" stroke="#16a34a"/><text x="54" y="86" font-size="12">etcd</text><text x="54" y="100" font-size="12">主</text><circle cx="200" cy="44" r="18" fill="#e0f2fe" stroke="#64748b"/><text x="192" y="49" font-size="12">副本</text><circle cx="200" cy="136" r="18" fill="#e0f2fe" stroke="#64748b"/><text x="192" y="141" font-size="12">副本</text><line x1="92" y1="80" x2="180" y2="50" stroke="#16a34a"/><line x1="92" y1="100" x2="180" y2="130" stroke="#16a34a"/><rect x="232" y="80" width="72" height="30" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="240" y="100" font-size="12">过半才提交</text></svg>
- title: lease 租约
  desc: key 挂在带 TTL 的租约上，持续续约保活，断约到期自动删除
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="90" height="52" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="34" y="82" font-size="12">服务实例</text><text x="34" y="100" font-size="11">每5秒续约</text><rect x="200" y="30" width="100" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="212" y="48" font-size="12">租约 TTL 10s</text><text x="212" y="66" font-size="12">key s1 在册</text><rect x="200" y="100" width="100" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="212" y="118" font-size="12">停止续约</text><text x="212" y="136" font-size="12">到期 key 删除</text><line x1="110" y1="80" x2="198" y2="56" stroke="#16a34a"/><line x1="110" y1="96" x2="198" y2="118" stroke="#ef4444" stroke-dasharray="5 4"/></svg>
- title: watch 监听
  desc: 客户端监听 key 或前缀，变更事件即时推送
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="80" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="40" y="95" font-size="13">etcd</text><rect x="210" y="30" width="90" height="36" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="226" y="53" font-size="12">控制器</text><rect x="210" y="120" width="90" height="36" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="238" y="143" font-size="12">服务发现</text><line x1="100" y1="80" x2="208" y2="52" stroke="#06b6d4"/><polygon points="204,48 214,52 204,57" fill="#06b6d4"/><line x1="100" y1="100" x2="208" y2="134" stroke="#06b6d4"/><polygon points="204,130 214,134 204,139" fill="#06b6d4"/><text x="116" y="166" font-size="12">变更事件推送 而非轮询</text></svg>
- title: 选举与分布式锁
  desc: 竞争创建同一个 key，创建成功者当选或持锁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="80" height="36" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="34" y="63" font-size="12">实例A</text><rect x="20" y="104" width="80" height="36" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="127" font-size="12">实例B</text><rect x="200" y="70" width="100" height="40" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="212" y="88" font-size="12">key my-lock</text><text x="212" y="104" font-size="11">先创建成功者得</text><line x1="100" y1="58" x2="198" y2="82" stroke="#16a34a"/><line x1="100" y1="122" x2="198" y2="98" stroke="#94a3b8" stroke-dasharray="5 4"/><text x="118" y="166" font-size="12">A 得锁 B 等待并 watch</text></svg>
- title: 2026 新问法
  desc: 一致性题的默认载体从「抽象节点」变成 etcd 与 K8s
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="48" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="30" y="60" font-size="12">旧问法</text><text x="30" y="78" font-size="12">5 台抽象节点选主</text><rect x="170" y="40" width="130" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="180" y="60" font-size="12">2026 新问法</text><text x="180" y="78" font-size="12">etcd、K8s 底层的 Raft</text><line x1="150" y1="64" x2="168" y2="64" stroke="#06b6d4"/><polygon points="164,60 174,64 164,68" fill="#06b6d4"/><text x="66" y="140" font-size="12">原理不变 载体落地</text></svg>
```

## 正文讲解

打开 Kubernetes 的架构图会发现，所有组件都围着一个存储转：API Server 是唯一读写入口，调度器、控制器等组件都经它读写集群「现状」。这个「现状」就存放在 etcd——Kubernetes 官方文档明确：**API 服务器将集群状态存储在 etcd**，每个 Pod、每条节点心跳都是其中的一条键值对。etcd 是「为最关键数据打造的强一致 KV 存储」，底层正是上一节的 Raft：写入过半确认才生效。

比「能存」更有价值的是，etcd 把分布式协作机制做成了**开箱即用的原语**。**lease（租约）**：客户端申请带 TTL 的租约并挂上 key、不断续约；一旦停止续约，TTL 到期 key 被集群自动删除——服务注册与故障自动摘除的核心机制。**watch**：监听某个 key 或前缀，变更事件即时推送，K8s 控制器靠它感知变化。**选举与分布式锁**：多个客户端竞争创建同一个 key，创建成功者当选或持锁，配合 watch 监听前任退出。

Raft 在 etcd 里的工程化有一处常考细节：读请求分两档——**线性一致读**经 Raft 确认主仍合法，保证读到最新已提交值；**串行读**直接读本地副本，更快但可能读到旧值，etcd 官方文档明确给出取舍。

2026 年的新趋势是问法变了：一致性题的默认载体从「5 台抽象节点」变成 etcd 与 K8s，「etcd、K8s 底层都用 Raft」已成高频真题，作答时把原理落到 etcd 机制上即可。

```quiz
- type: single
  question: 关于 Kubernetes 与 etcd 的关系，下列说法正确的是？
  options:
    - 每个 Node 在本地各存一份全量集群状态，etcd 只是缓存
    - 集群状态存储在 etcd 中，API Server 是唯一的读写入口
    - Pod 列表存在调度器内存里，etcd 只存密钥配置
    - kubelet 直接读写 etcd，绕过 API Server 以降低延迟
  answer: 1
  explain: |-
    选项0错误：etcd 本身就是多副本强一致集群，是集群状态的权威存储而非缓存；各 Node 本地只保留自身相关信息，不存全量状态。
    选项1正确：Kubernetes 官方文档明确 API 服务器将集群状态存储在 etcd，所有组件都经由 API Server 读写，etcd 是集群状态的唯一权威记录。
    选项2错误：Pod、Node 等对象恰恰存于 etcd；说它「只存密钥配置」颠倒了主次。
    选项3错误：kubelet 也必须经 API Server 访问集群状态，直连 etcd 会绕过鉴权、准入与校验，不是 K8s 的架构设计。
- type: scenario
  scenario: |-
    三个服务实例用 etcd lease 做服务注册，租约 TTL 均为 10 秒。实例 A 每 5 秒续约一次；实例 B 在完成最后一次续约后进程宕机；实例 C 进程未挂，但遭遇网络抖动，连续 12 秒续约失败，之后网络恢复、续约重新成功。
  question: B 与 C 的注册信息分别会如何演变？
  options:
    - B 的 key 立即被删除；C 的 key 全程保留，续约可以断点续传
    - B 的 key 在最后一次续约起 10 秒后到期被自动删除；C 停止续约超过 TTL，租约已过期、key 已被删除，恢复后须申请新租约重新注册
    - etcd 会主动探测进程是否真的死亡，确认后才删除，两者 key 都保留
    - 两个 key 都永久保留，lease 过期只影响客户端读不到新值
  answer: 1
  explain: |-
    选项0错误：lease 的失效以 TTL 为准而非「立即」，B 的 key 要等最后一次续约再过 10 秒才删除；C 断续约 12 秒已超过 TTL，key 早已删除，续约没有「断点续传」。
    选项1正确：lease 只看续约是否跟上 TTL。B 停止续约，TTL 到期 key 被集群自动删除；C 断续约 12 秒大于 10 秒 TTL，租约过期、key 被删，恢复续约救不回旧租约，必须重新申请租约并注册。
    选项2错误：etcd 不做进程存活探测，租约机制的全部前提就是「不续约即视为死亡」，这正是它简单可靠的原因。
    选项3错误：过期租约上的 key 会被集群删除，注册消失后调用方发现不了该实例，「永久保留」与 lease 语义相反。
- type: code
  question: 模拟 lease TTL 过期判断。编写 expiredKeys(leases, now)：leases 为三元组数组，元素形如 [key, start, ttl]，键自 start 时刻起有效 ttl 毫秒，start + ttl 不大于 now 即视为已过期；返回已过期键的 key 按输入顺序组成的数组
  entry: expiredKeys
  starter: |-
    function expiredKeys(leases, now) {
      // 对每个 [key, start, ttl] 判断 start + ttl <= now
      // 收集已过期键的 key，保持输入顺序
      return [];
    }
  tests:
    - input: [[["s1", 0, 10], ["s2", 0, 20]], 10]
      expect: ["s1"]
      name: 恰好到期判失效
    - input: [[["a", 100, 50]], 149]
      expect: []
      name: 差一毫秒仍有效
    - input: [[["x", 5, 5], ["y", 5, 100], ["z", 40, 10]], 50]
      expect: ["x", "z"]
      name: 多租约按序筛出过期项
    - input: [[], 100]
      expect: []
      name: 空租约表返回空
  solution: |-
    function expiredKeys(leases, now) {
      const out = [];
      for (const item of leases) {
        const key = item[0];
        const start = item[1];
        const ttl = item[2];
        if (start + ttl <= now) {
          out.push(key);
        }
      }
      return out;
    }
  hint: 到期判据是 start + ttl <= now，恰好相等也算过期
```
