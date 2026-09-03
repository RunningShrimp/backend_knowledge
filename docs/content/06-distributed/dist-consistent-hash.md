---
id: dist-consistent-hash
title: 一致性哈希
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 节点与键落在同一哈希环上顺时针归属,扩缩容只需迁移相邻一小段数据
prerequisites: [dist-why]
links:
  - id: net-lb
    reason: 负载均衡决定请求发给哪台机器,一致性哈希是其中一类关键算法
  - id: cache-multilevel
    reason: 多级缓存里的分布式缓存层常用一致性哈希组织分片
interview:
  q: 一致性哈希解决了普通取模分片的什么问题?
  points: 取模在节点数变化时几乎全部键换归属、缓存大面积失效;哈希环让增删节点只影响相邻弧段,配合虚拟节点解决数据倾斜
sources:
  - name: 掘金：【微服务&分布式】八股总结
    url: https://juejin.cn/post/7399985797539758090
  - name: JavaGuide 面试突击版：分布式系统常见面试题总结
    url: https://interview.javaguide.cn/distributed-system/distributed-system.html
---

## 生活类比

把一条环形跑道想象成一座城市的快递分配环:十几家快递驿站均匀地站在跑道各处,每个包裹按「它落在跑道的哪个位置」交给顺时针方向遇到的第一个驿站。

类比成立的地方:新开一家驿站,只有「它到上一家驿站之间」这一小段的包裹需要换主,其余包裹的归属纹丝不动——这正是哈希环「增删节点只迁移一小部分数据」的核心性质。

类比失效的地方:驿站是规划师精心均匀分布的,而哈希环上节点位置由随机哈希决定,可能五家节点挤在环的一小段里,导致某台机器分到几乎全部数据(数据倾斜)——所以要靠虚拟节点,把一台物理机拆成上百个随机点撒到环上模拟均匀。另外包裹不挑剔换谁管,而数据迁移有带宽成本和一致性风险,真实系统还要在迁移期间处理「新旧节点都在写」的过渡问题。

## 动画分镜

先展示取模分片在扩容时键大面积换主的混乱;镜头把直线坐标卷成一个圆环,节点和键散落环上,键顺时针找最近节点;新节点插入,高亮只被夺走的那一小段弧;最后大量小圆点(虚拟节点)均匀撒开,压平负载。

```steps
- title: 取模的烦恼
  desc: 3 台变 4 台,几乎所有键的归属都变了
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="20" width="130" height="56" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="26" y="42" font-size="13">取模3台</text><text x="26" y="62" font-size="13">键99% 换归属</text><rect x="16" y="100" width="130" height="56" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="26" y="122" font-size="13">扩为4台后</text><text x="26" y="142" font-size="13">缓存集体失效</text><rect x="180" y="56" width="120" height="64" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="192" y="82" font-size="13">数据库瞬间</text><text x="192" y="102" font-size="13">被回源打爆</text><line x1="146" y1="88" x2="178" y2="86" stroke="#ef4444"/><polygon points="178,82 188,86 178,90" fill="#ef4444"/></svg>
- title: 哈希环登场
  desc: 把 0 到最大哈希值首尾相接卷成一个圆环
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="62" fill="none" stroke="#94a3b8"/><circle cx="160" cy="28" r="16" fill="#cffafe" stroke="#06b6d4"/><text x="152" y="33" font-size="13">A</text><circle cx="216" cy="128" r="16" fill="#e0f2fe" stroke="#64748b"/><text x="208" y="133" font-size="13">B</text><circle cx="104" cy="128" r="16" fill="#e0f2fe" stroke="#64748b"/><text x="196" y="33" font-size="12" fill="none">.</text><text x="96" y="133" font-size="13">C</text><polygon points="160,44 160,56 154,50" fill="#06b6d4"/><text x="112" y="170" font-size="12">顺时针为正方向</text></svg>
- title: 顺时针找主
  desc: 每个键也哈希到环上,归顺时针遇到的第一个节点管
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="62" fill="none" stroke="#94a3b8"/><circle cx="160" cy="28" r="16" fill="#cffafe" stroke="#06b6d4"/><text x="152" y="33" font-size="13">A</text><circle cx="216" cy="128" r="16" fill="#e0f2fe" stroke="#64748b"/><text x="208" y="133" font-size="13">B</text><circle cx="104" cy="128" r="16" fill="#e0f2fe" stroke="#64748b"/><text x="96" y="133" font-size="13">C</text><circle cx="214" cy="52" r="8" fill="#fef9c3" stroke="#ca8a04"/><text x="224" y="48" font-size="12">键x</text><path d="M 214 52 A 56 56 0 0 1 168 28" fill="none" stroke="#f59e0b" stroke-dasharray="4 3"/><polygon points="170,26 160,27 166,35" fill="#f59e0b"/><text x="18" y="170" font-size="12">x 顺时针先遇到 A</text></svg>
- title: 增删只动一段
  desc: 新节点 D 插入,只接管 D 与上一节点之间的弧段
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="62" fill="none" stroke="#94a3b8"/><circle cx="160" cy="28" r="16" fill="#cffafe" stroke="#06b6d4"/><text x="152" y="33" font-size="13">A</text><circle cx="216" cy="128" r="16" fill="#e0f2fe" stroke="#64748b"/><text x="208" y="133" font-size="13">B</text><circle cx="104" cy="128" r="16" fill="#e0f2fe" stroke="#64748b"/><text x="96" y="133" font-size="13">C</text><circle cx="230" cy="60" r="16" fill="#dcfce7" stroke="#16a34a"/><text x="222" y="65" font-size="13">D</text><path d="M 176 31 A 58 58 0 0 1 226 45" fill="none" stroke="#16a34a"/><text x="180" y="170" font-size="12">绿色弧段从 A 移交给 D</text></svg>
- title: 数据倾斜
  desc: 节点少时随机落点挤成一团,某台分到绝大部分键
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="62" fill="none" stroke="#94a3b8"/><circle cx="150" cy="32" r="12" fill="#cffafe" stroke="#06b6d4"/><text x="130" y="20" font-size="12">A</text><circle cx="168" cy="36" r="12" fill="#e0f2fe" stroke="#64748b"/><text x="184" y="26" font-size="12">B</text><circle cx="182" cy="42" r="12" fill="#e0f2fe" stroke="#64748b"/><text x="198" y="46" font-size="12">C</text><path d="M 186 34 A 62 62 0 0 1 120 152" fill="none" stroke="#ef4444"/><text x="196" y="150" font-size="12">红色弧全归 C,严重倾斜</text></svg>
- title: 虚拟节点摊平
  desc: 每台物理机映射成上百个环上小点,均匀分摊负载
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="62" fill="none" stroke="#94a3b8"/><circle cx="160" cy="30" r="6" fill="#cffafe" stroke="#06b6d4"/><circle cx="112" cy="48" r="6" fill="#cffafe" stroke="#06b6d4"/><circle cx="208" cy="46" r="6" fill="#e0f2fe" stroke="#64748b"/><circle cx="216" cy="130" r="6" fill="#e0f2fe" stroke="#64748b"/><circle cx="112" cy="132" r="6" fill="#fef3c7" stroke="#f59e0b"/><circle cx="160" cy="148" r="6" fill="#fef3c7" stroke="#f59e0b"/><circle cx="104" cy="90" r="6" fill="#dcfce7" stroke="#16a34a"/><circle cx="222" cy="88" r="6" fill="#dcfce7" stroke="#16a34a"/><text x="86" y="172" font-size="12">同一颜色同属一台物理机</text></svg>
```

## 正文讲解

缓存集群有 3 台机器,最初用最朴素的分片规则:`hash(key) % 3`,除以 3 的余数是几就存哪台。业务扩张要加到 4 台,规则改成 `% 4`——灾难来了:一个键原来余 1,现在大概率余到完全不同的数,也就是说**几乎所有键的归属都变了**。缓存里原本热的数据一瞬间全部「查不到」,海量请求直接砸向数据库,这就是扩容引发的缓存集体失效。

一致性哈希(Consistent Hashing)把坐标从「一条直线」换成「一个圆环」。把哈希空间首尾相接,机器节点按其哈希值放到环上;每个键也哈希到环上,然后沿顺时针走,遇到的第一个节点就是它的归属。妙处在于:节点数量变化不再改变「取模的除数」,只改变环上的点分布。加入新节点 D,它只接管「D 到顺时针方向上一个节点之间」那一段弧上的键,其余键完全不动;摘掉一台节点同理,只有它的弧段顺延给下一家。理论上,每次增删只影响约 1/N 的键。

工程上还有两块补丁。其一是**虚拟节点(Virtual Node)**:随机哈希可能让节点在环上扎堆,某台机器分到过大的弧段,负载严重倾斜。把每台物理机映射成上百个虚拟节点撒到环上,统计意义上就均匀了。其二是**路由感知**:客户端或代理需要知道环的当前视图,节点增删要广播给所有使用方,这也是为什么很多系统把一致性哈希和成员管理协议(如 Gossip)搭配使用。

主流落地:Dynamo、Cassandra 的数据分片,以及各类分布式缓存中间件,都用的是这套环加虚拟节点的变体。

```quiz
- type: single
  question: 一致性哈希相比 hash 取模分片,最核心的优势是什么?
  options:
    - 单个键的读写速度更快
    - 哈希计算更简单,节省 CPU
    - 节点增删时只需迁移相邻弧段的数据,键归属变化最小
    - 彻底消除了数据倾斜,各节点负载绝对均衡
  answer: 2
  explain: |-
    选项0错误:一致性哈希不改变单键读写路径的复杂度,定位方式仍是算哈希再查环,速度并无优势。
    选项1错误:它反而多了环查找与虚拟节点维护的开销,计算并不比一次取模更简单。
    选项2正确:普通取模在节点数变化时几乎全部键换归属;哈希环把影响限制在新增节点的相邻弧段,约 1/N 的键需要迁移,这是它被发明的根本目的。
    选项3错误:裸的哈希环因节点随机落点存在倾斜,需要虚拟节点缓解,也只是统计意义上的均衡,不是绝对均衡。
- type: scenario
  scenario: |-
    某图片缓存集群用 hash(文件名) % 4 定位缓存机器。某天凌晨扩容到 5 台,几秒后数据库 CPU 飙到 100%,大量图片请求回源,页面打开缓慢;约半小时后逐步恢复。团队决定改造为一致性哈希环加虚拟节点,并要求扩容期间数据库不被打爆。
  question: 请解释事故成因,并说明改造后扩容瞬间与迁移完成前系统的行为
  options:
    - 取模规则随节点数变化导致几乎所有缓存键换归属,全部请求回源;一致性哈希下仅新节点相邻弧段的键迁移,其余命中不变
    - 扩容导致网络带宽不足,请求排队超时;改用一致性哈希可以提升带宽利用率
    - 数据库连接池被扩容新机器耗尽;一致性哈希能减少连接数
    - 缓存机器之间数据本来就该全量互拷,事故是拷贝太慢;一致性哈希能加速全量拷贝
  answer: 0
  explain: |-
    选项0正确:除数从 4 变 5,绝大多数键的余数改变,缓存命中率瞬间归零,回源洪峰打爆数据库,半小时后靠缓存重新预热恢复;一致性哈希只让新节点顺时针相邻弧段的键换主,其余键照常命中,回源量从「全部」降到「约 1/N」。
    选项1错误:事故根因是缓存命中率崩塌导致的回源洪峰,不是带宽本身不足;一致性哈希也不改变带宽。
    选项2错误:连接池耗尽是数据库高负载的表现而非根因,减少回源才是关键,一致性哈希的作用点是键归属而非连接数。
    选项3错误:缓存分片不需要全量互拷;一致性哈希恰恰是为了避免全量搬迁,它只迁移相邻弧段,与「加速全量拷贝」相反。
- type: code
  question: 模拟一个简化一致性哈希环。哈希值 = 字符串各字符编码之和。编写 pickNode(nodes, key)：计算 key 的哈希,在 nodes 中找哈希值大于等于该值的最小哈希节点;若不存在则绕环取哈希最小的节点,返回该节点名
  entry: pickNode
  starter: |-
    function pickNode(nodes, key) {
      // 1. 计算 keyHash = key 各字符编码之和
      // 2. 对每个节点求 nodeHash,挑 nodeHash >= keyHash 中最小的那个节点
      // 3. 一个都挑不出时,绕环返回 nodeHash 最小的节点
      // 返回节点名字符串
      return "";
    }
  tests:
    - input: [["a", "m", "z"], "b"]
      expect: "m"
      name: 顺时针找最近节点
    - input: [["a", "m", "z"], "aa"]
      expect: "a"
      name: 超过最大节点时绕环
    - input: [["a", "m", "z"], "a"]
      expect: "a"
      name: 恰好等于节点哈希归自己
    - input: [["a", "m", "z"], "n"]
      expect: "z"
      name: 落在区间内归下一节点
  solution: |-
    function pickNode(nodes, key) {
      function sum(s) {
        let h = 0;
        for (const ch of s) h += ch.charCodeAt(0);
        return h;
      }
      const kh = sum(key);
      let best = null;
      let wrap = null;
      for (const n of nodes) {
        const nh = sum(n);
        if (wrap === null || nh < wrap) wrap = nh;
        if (nh >= kh && (best === null || nh < best)) best = nh;
      }
      const target = best !== null ? best : wrap;
      for (const n of nodes) {
        if (sum(n) === target) return n;
      }
      return "";
    }
  hint: 本例节点哈希 a=97 m=109 z=122,键 b=98 顺时针最近的节点是 m
```
