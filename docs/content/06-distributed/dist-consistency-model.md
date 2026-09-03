---
id: dist-consistency-model
title: 一致性模型
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 强一致、因果一致、最终一致：多副本读写可见性的不同约定
prerequisites: [dist-why]
links:
  - id: dist-quorum
    reason: Quorum 用读写副本数的搭配来逼近更强的读语义
  - id: db-cap
    reason: CAP 权衡的本质就是选择放弃哪一级一致性
  - id: db-isolation
    reason: 单机隔离级别与分布式一致性模型是同一问题在不同层面的表现
interview:
  q: 线性一致和最终一致的区别是什么?各举一个适用场景
  points: 线性一致让多副本表现得像只有一份副本,所有操作有全局唯一顺序,适合账户余额;最终一致允许短暂读到旧值但保证终将一致,适合点赞数、评论等容忍延迟的场景
sources:
  - name: 博客园转载美团技术团队：Replication（下）——事务、一致性与共识
    url: https://www.cnblogs.com/papering/p/16625600.html
  - name: 小林coding：分布式面试题
    url: https://www.xiaolincoding.com/interview/cap.html
---

## 生活类比

集团总部要向全国三百家分公司传达一条新政策。有三种「下发方式」:

**方式一(最终一致)**:政策以邮件发出,各家陆续收到、陆续张贴,几分钟内先后生效——期间你去不同分公司可能听到新旧两种口径,但最终全网口径一致。

**方式二(读己之写)**:你本人刚提交的报销单,你自己必须立刻在系统里查到,哪怕别的同事晚几分钟才看到。自己做的事自己看不见,是用户最不能容忍的 bug。

**方式三(线性一致)**:政策宣布的瞬间,三百家公司口径同时切换,仿佛全国只有一份文件。这最省心也最贵——意味着每次决策都要等全网确认。

类比成立的地方:副本数量越多、距离越远,「立刻全部一致」的代价越大,一致性模型就是在「多快看到新值」与「付出多少代价」之间划档位。失效的地方:政策下发是单向广播,没有并发修改;而真实系统里多个客户端同时写同一份数据,还需要仲裁谁先谁后,这正是线性一致要给出「全局唯一顺序」的原因。

## 动画分镜

一份数据复制成三份;写请求落在副本一,另外两份还是旧值;依次演示不同模型下「读请求能看到什么」:最终一致读到旧值、读己之写保证写者看到新值、线性一致让所有读都看到新值;结尾用一张档位表收束。

```steps
- title: 一份变三份
  desc: 数据复制到三个副本,写入与读取可以落在不同副本
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="90" r="24" fill="#cffafe" stroke="#06b6d4"/><text x="46" y="95" font-size="13">副本1</text><circle cx="180" cy="40" r="24" fill="#e0f2fe" stroke="#64748b"/><text x="166" y="45" font-size="13">副本2</text><circle cx="180" cy="140" r="24" fill="#e0f2fe" stroke="#64748b"/><text x="166" y="145" font-size="13">副本3</text><line x1="84" y1="78" x2="158" y2="48" stroke="#94a3b8"/><line x1="84" y1="102" x2="158" y2="132" stroke="#94a3b8"/><text x="238" y="94" font-size="12">读任意副本</text></svg>
- title: 最终一致
  desc: 写完立刻读别的副本可能拿到旧值,但终将一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="60" r="22" fill="#dcfce7" stroke="#16a34a"/><text x="38" y="65" font-size="13">新值v2</text><circle cx="60" cy="130" r="22" fill="#e0f2fe" stroke="#64748b"/><text x="38" y="135" font-size="13">旧值v1</text><line x1="84" y1="56" x2="150" y2="122" stroke="#16a34a" stroke-dasharray="4 3"/><polygon points="146,118 156,126 146,130" fill="#16a34a"/><text x="168" y="90" font-size="12">同步在途</text><text x="168" y="112" font-size="12">读到v1不违规</text><text x="168" y="134" font-size="12">最终追平为v2</text></svg>
- title: 读己之写
  desc: 写者本人必须立刻读到自己的写入,他人可以稍晚
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="76" height="40" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="30" y="91" font-size="13">写者A</text><rect x="140" y="66" width="70" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="150" y="91" font-size="13">v2副本</text><rect x="246" y="66" width="60" height="40" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="258" y="91" font-size="13">v1副本</text><line x1="96" y1="80" x2="138" y2="84" stroke="#06b6d4"/><text x="88" y="66" font-size="12">A读必须中</text><line x1="96" y1="100" x2="244" y2="98" stroke="#94a3b8" stroke-dasharray="4 3"/><text x="150" y="136" font-size="12">他人读到v1可容忍</text></svg>
- title: 因果一致
  desc: 有因果的读写所有人按同序看到,无关事件可各异
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="88" height="34" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="30" y="62" font-size="13">原帖P</text><rect x="150" y="40" width="88" height="34" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="160" y="62" font-size="13">回复R</text><line x1="108" y1="57" x2="148" y2="57" stroke="#64748b"/><polygon points="144,53 154,57 144,61" fill="#64748b"/><rect x="20" y="110" width="280" height="40" rx="6" fill="#f8fafc" stroke="#64748b"/><text x="32" y="128" font-size="12">任何人看到R时必须已能看到P</text><text x="32" y="144" font-size="12">不会出现只见回复不见原帖</text></svg>
- title: 线性一致
  desc: 像只有一份副本,所有操作存在全局唯一顺序
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="130" y="66" width="60" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="140" y="95" font-size="13">唯一副本</text><circle cx="40" cy="50" r="18" fill="#cffafe" stroke="#06b6d4"/><text x="30" y="55" font-size="12">写x=1</text><circle cx="40" cy="130" r="18" fill="#e0f2fe" stroke="#64748b"/><text x="30" y="135" font-size="12">读x=1</text><line x1="58" y1="50" x2="128" y2="76" stroke="#94a3b8"/><line x1="58" y1="130" x2="128" y2="104" stroke="#94a3b8"/><text x="206" y="80" font-size="12">写后所有读</text><text x="206" y="100" font-size="12">必得新值</text></svg>
- title: 按场景选型
  desc: 余额强一致,点赞计数最终一致,个人资料读己之写
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="24" width="130" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="46" font-size="13">账户余额 线性一致</text><rect x="20" y="72" width="130" height="34" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="30" y="94" font-size="13">个人资料 读己之写</text><rect x="20" y="120" width="130" height="34" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="30" y="142" font-size="13">点赞数 最终一致</text><text x="170" y="46" font-size="12">越往上越强</text><text x="170" y="66" font-size="12">也越慢越贵</text></svg>
```

## 正文讲解

数据只有一份时,不存在一致性问题;一旦为了可靠和性能复制出多份,「读到哪一份的值」就成了问题。一致性模型(Consistency Model)就是对**并发读写可见性**的一组约定:系统承诺,在什么条件下你能读到什么值。它不是单一标准,而是一条从弱到强的档位链。

**最终一致性(Final Consistency)**是最宽松的一档:写入先落到某个副本,随后异步扩散;期间读到旧值不算违约,只要保证「停止更新后,所有副本终将达到同一值」。适合点赞数、浏览量这类短暂不准无伤大雅的数据。**读己之写(Read Your Writes)**是第一块补丁:你自己的写入必须立刻被你自己看见——用户改完头像刷新却看到旧头像,是最典型的投诉来源。**因果一致性(Causal Consistency)**再进一步:有因果关系的操作,所有观察者按相同顺序看到——不能出现「看到了回复却看不到被回复的原帖」。**线性一致性(Linearizability)**是最强档:整个系统表现得像只有一份副本,每个操作仿佛发生在写操作与读操作之间的某个瞬间,存在全局唯一顺序;代价是每次写入通常要等多数副本确认,延迟高、可用性敏感。

选型的原则是**按业务容忍度花钱**:账户余额、库存扣减用线性一致,出错就是真金白银;个人资料用读己之写;社交计数用最终一致。一致性模型是后续所有内容的坐标系——Quorum 是用副本数搭配逼近线性读的机制,Raft 是实现线性一致写的主流协议,CAP 讲的正是网络分区时这些档位不能全要。

```quiz
- type: single
  question: 用户修改头像成功后自己刷新页面仍看到旧头像,而其他用户稍后能看到新头像。这违反了哪条一致性约定?
  options:
    - 最终一致性
    - 读己之写
    - 因果一致性
    - 线性一致性
  answer: 1
  explain: |-
    选项0错误:最终一致允许读到旧值,单凭「短暂不一致」本身并不违反最终一致;关键是写者本人看不到自己的写,这才是被违反的具体约定。
    选项1正确:读己之写要求写者对自己的写入立即可见;本人刷新读旧值,恰好击穿这条最小强度的用户预期。
    选项2错误:因果一致约束的是有因果关系的操作在不同观察者间的顺序,本例只有一次写与两次读,没有因果链被颠倒。
    选项3错误:线性一致要求所有读者立即读到新值,题目说其他用户稍后能看到,说明系统本就没承诺线性一致,谈不上违反它。
- type: scenario
  scenario: |-
    社交 App 的评论区:A 发了原帖 P,B 在 P 下回复 R。为了低延迟,评论数据采用多副本异步复制。产品要求:任何用户刷到回复 R 时,必须同时能看到原帖 P;但允许「先看到 P、几秒后才看到 R」。此外用户本人发的评论必须立刻出现在自己的列表里。
  question: 产品要求分别对应哪些一致性模型?以下判断哪组完全正确?
  options:
    - R 可见则 P 可见属于因果一致;本人立即可见属于读己之写;R 晚几秒出现属于最终一致
    - R 可见则 P 可见属于线性一致;本人立即可见属于因果一致;R 晚几秒属于读己之写
    - R 可见则 P 可见属于最终一致;本人立即可见属于线性一致;R 晚几秒属于因果一致
    - 三条要求都属于线性一致,因为都涉及「能看到什么」
  answer: 0
  explain: |-
    选项0正确:P 是 R 的因果前因,「见果必见因」正是因果一致的核心;写者本人对自己写入立即可见是读己之写;允许副本在延迟后追平对应最终一致的宽容度,三者逐条对号入座。
    选项1错误:「见果必见因」不要求全局唯一顺序,因果一致即可,不必上线性一致;本人立即可见是读己之写而非因果一致;R 的延迟出现与读己之写无关。
    选项2错误:因果前因后果的可见约束不是最终一致的定义;本人立即可见远弱于线性一致;延迟出现更不是因果一致的表述。
    选项3错误:三条要求的强度依次递减,真正需要线性一致级别的场景一条都没有;把所有可见性需求都拔高到线性一致会造成不必要的性能与可用性代价。
- type: code
  question: 实现读己之写校验。编写 checkRYW(writes, reads)：writes 与 reads 均为三元组数组,元素形如 [user, key, ver]。对每条读记录,若同一用户对同一 key 已写入的最大版本 ver 小于读请求的 ver,则返回 false;全部满足返回 true
  entry: checkRYW
  starter: |-
    function checkRYW(writes, reads) {
      // 对每条 read: 找同 user 同 key 的最大写入 ver
      // 若 read 的 ver 超过该最大值,返回 false
      return true;
    }
  tests:
    - input: [[["a", "k", 1]], [["a", "k", 1]]]
      expect: true
      name: 读到自己刚写的版本
    - input: [[["a", "k", 1]], [["a", "k", 2]]]
      expect: false
      name: 读到超过已写版本违反约定
    - input: [[["a", "k", 1], ["b", "k", 5]], [["b", "k", 5]]]
      expect: true
      name: 不同用户互不影响
    - input: [[], [["a", "k", 1]]]
      expect: false
      name: 无写入记录时读到即违约
  solution: |-
    function checkRYW(writes, reads) {
      for (const r of reads) {
        const u = r[0];
        const k = r[1];
        const v = r[2];
        let best = 0;
        for (const w of writes) {
          if (w[0] === u && w[1] === k && w[2] > best) {
            best = w[2];
          }
        }
        if (v > best) {
          return false;
        }
      }
      return true;
    }
  hint: 内层循环对每条读记录独立扫描全部写入记录,记录该用户该键的最大版本
```
