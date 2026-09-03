---
id: dist-2pc
title: 两阶段提交与 TCC
module: 06-分布式系统
level: L3
hot2026: false
oneLiner: 先全员预写再统一提交的原子提交协议,及用业务冻结与补偿的 TCC
prerequisites: [dist-consistency-model]
links:
  - id: dist-consistency-model
    reason: 原子提交是实现跨节点强一致写的直接手段
  - id: db-txn
    reason: 两阶段提交是把单机事务原子性扩展到多机的尝试
  - id: mq-duplicate
    reason: TCC 的 Confirm 与 Cancel 都可能被重复触发,必须幂等
interview:
  q: 2PC 的最大缺陷是什么,TCC 如何规避?
  points: 2PC 在参与者投完 Yes 后被协调者单点阻塞,锁与资源长期占用;TCC 把预留、确认、取消放进业务层,任一步失败都可补偿,不再长时间持有底层锁,但业务侵入大且要防空回滚与悬挂
sources:
  - name: 腾讯云开发者社区：分布式系统面试全集通
    url: https://cloud.tencent.com/developer/article/2587580
  - name: 掘金：【微服务&分布式】八股总结
    url: https://juejin.cn/post/7399985797539758090
---

## 生活类比

组织 10 人旅行团订机票,只有所有人都能成行才统一出票,否则行程取消。流程分两步:**第一步**逐个问「我先帮你占座,出票前取消不收钱,你确定来吗?」——10 人都答「确定」才进入第二步;**第二步**统一出票;只要有 1 人犹豫,立刻通知占座处全员放掉。

类比成立的地方:占座(Prepare)是对资源的**预留**而非实际消耗,出票(Commit)才是;全员点头才推进、一人摇头即回滚,这就是原子提交(Atomic Commit)的语义。

类比失效的地方:旅行社若在「大家都答了确定」之后、出票之前突然失联,占座会一直冻结着,大家不知道该等还是该走——这正是 2PC 的阻塞缺陷,而现实旅行团可以自己解散,协议里的参与者**无权自行决定**,只能干等协调者。TCC 的思路则是把「占座」变成显式业务动作:冻结账户额度(Try)、确认扣款(Confirm)、解冻退回(Cancel),每一步都有对冲动作,不再依赖底层全局锁。

## 动画分镜

一笔跨两个数据库的转账卡在「只完成一半」的画面上;协调者登场,先向两个参与者发 Prepare 并收到锁定回执,再发 Commit;镜头一转,协调者在 Commit 前宕机,两个参与者抱着锁干等,时钟空转;最后切到 TCC 三步舞:冻结、扣减、解冻,并标注空回滚与悬挂两个坑位。

```steps
- title: 半笔转账
  desc: 扣款在库A 库B,单库事务管不住另一头
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="90" height="52" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="34" y="82" font-size="13">库A扣款</text><text x="34" y="100" font-size="12">已成功</text><rect x="210" y="60" width="90" height="52" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="224" y="82" font-size="13">库B入账</text><text x="230" y="100" font-size="12">没执行</text><text x="80" y="150" font-size="12">钱少了账没到 跨库不一致</text><line x1="110" y1="86" x2="208" y2="86" stroke="#ef4444" stroke-dasharray="5 4"/></svg>
- title: 阶段一询问
  desc: 协调者向全体参与者发 Prepare,各自锁定资源
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="90" r="26" fill="#fef9c3" stroke="#ca8a04"/><text x="132" y="95" font-size="13">协调者</text><rect x="20" y="30" width="76" height="36" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="30" y="53" font-size="13">参与者A</text><rect x="224" y="30" width="76" height="36" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="234" y="53" font-size="13">参与者B</text><rect x="20" y="120" width="76" height="36" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="30" y="143" font-size="13">参与者C</text><line x1="136" y1="74" x2="64" y2="52" stroke="#ca8a04"/><line x1="184" y1="74" x2="256" y2="52" stroke="#ca8a04"/><line x1="136" y1="106" x2="64" y2="128" stroke="#ca8a04"/><text x="120" y="170" font-size="12">Prepare 锁定 待命</text></svg>
- title: 阶段二裁决
  desc: 全员 Yes 则广播 Commit,任一 No 或超时则 Rollback
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="60" r="24" fill="#fef9c3" stroke="#ca8a04"/><text x="136" y="65" font-size="13">协调者</text><rect x="30" y="110" width="110" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="40" y="132" font-size="13">全Yes 提交</text><rect x="180" y="110" width="110" height="34" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="190" y="132" font-size="13">有No 回滚</text><line x1="146" y1="82" x2="96" y2="108" stroke="#16a34a"/><line x1="174" y1="82" x2="224" y2="108" stroke="#ef4444"/><text x="96" y="166" font-size="12">二选一 必须给全体统一答复</text></svg>
- title: 协调者单点
  desc: Prepare 后协调者宕机,参与者抱着锁无限等待
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="30" width="80" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="136" y="55" font-size="13">协调者</text><polygon points="150,74 170,74 160,86 170,98 150,98 160,86" fill="#ef4444"/><text x="178" y="92" font-size="14">宕机</text><rect x="20" y="110" width="86" height="40" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="30" y="128" font-size="12">A 已锁资源</text><text x="30" y="144" font-size="12">干等裁决</text><rect x="214" y="110" width="86" height="40" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="224" y="128" font-size="12">B 已锁资源</text><text x="224" y="144" font-size="12">干等裁决</text><text x="104" y="170" font-size="12">锁不放 吞吐被拖垮</text></svg>
- title: TCC 三步
  desc: Try 冻结额度,Confirm 真扣,Cancel 解冻回退
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="60" width="84" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="40" y="80" font-size="14">Try</text><text x="26" y="98" font-size="12">冻结100元</text><rect x="118" y="60" width="84" height="48" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="132" y="80" font-size="14">Confirm</text><text x="128" y="98" font-size="12">确认 扣减</text><rect x="220" y="60" width="84" height="48" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="238" y="80" font-size="14">Cancel</text><text x="230" y="98" font-size="12">解冻 退回</text><line x1="100" y1="84" x2="116" y2="84" stroke="#16a34a"/><polygon points="112,80 122,84 112,88" fill="#16a34a"/><line x1="202" y1="84" x2="218" y2="84" stroke="#ef4444"/><polygon points="214,80 224,84 214,88" fill="#ef4444"/></svg>
- title: 防坑补丁
  desc: 空回滚要允许,悬挂 Try 要拒绝,Confirm 幂等
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="26" width="130" height="36" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="30" y="42" font-size="12">空回滚</text><text x="30" y="56" font-size="12">Try 没到 Cancel 先到</text><rect x="170" y="26" width="130" height="36" rx="6" fill="#e0e7ff" stroke="#6366f1"/><text x="180" y="42" font-size="12">悬挂</text><text x="180" y="56" font-size="12">迟到的 Try 被拒收</text><rect x="20" y="80" width="130" height="36" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="96" font-size="12">Confirm 幂等</text><text x="30" y="110" font-size="12">重复调用只扣一次</text><rect x="170" y="80" width="130" height="36" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="180" y="96" font-size="12">事务表记录状态</text><text x="180" y="110" font-size="12">每步可查可续</text><text x="60" y="150" font-size="12">三步都要能重入</text></svg>
```

## 正文讲解

需求很朴素:账户扣款在数据库 A,商家入账在数据库 B,两者必须同生共死。单机事务的 ACID 在这里失效了——没有任何一个数据库能替另一台机器做决定。两阶段提交(Two-Phase Commit,2PC)是最直接的答案,它引入一个协调者,把「要么都做、要么都不做」拆成两问一答。

**阶段一(Prepare)**:协调者问所有参与者「能否提交」,参与者在本地预写 redo/undo 日志并**锁定**涉及的数据行,答复 Yes 或 No。**阶段二(Commit/Rollback)**:全员 Yes 则广播提交,任一 No 或超时则广播回滚。看起来天衣无缝,但两个致命缺陷藏在细节里。

**缺陷一:阻塞**。参与者答了 Yes 之后就进入「不确定状态」——它既不能提交也不能回滚,只能等协调者的最终裁决。若此刻协调者宕机,所有参与者抱着锁无限等待,整条业务线的写操作全部卡死。现实中只能靠协调者日志恢复或人工介入,生产系统很难接受。**缺陷二:数据可能在提交瞬间分叉**,协调者发出部分 Commit 后崩溃,出现「一半提交一半未决」的悬案。

工程界于是发展出两条改良路线。其一是用 **Paxos/Raft 等共识协议实现协调者高可用**,2PC 退化成性能问题而非正确性问题(如 Spanner 的做法)。其二是把控制权搬进业务层的 **TCC(Try-Confirm-Cancel)**:Try 阶段做资源预留(冻结额度而非直接扣款),Confirm 做最终扣减,Cancel 释放预留;任何一步失败都有对冲动作,不依赖底层全局锁。代价是业务侵入极大:Confirm 与 Cancel 必须幂等(可能被重试多次),还要处理「Cancel 先于 Try 到达」的**空回滚**与「超时后 Try 才姗姗来迟」的**悬挂**——主流框架都用事务状态表逐条防。

**一句话:2PC 用阻塞换原子性,TCC 用业务复杂度换可用性,没有免费方案。**

```quiz
- type: design
  question: 为电商下单设计「扣库存与扣余额必须同生共死」的跨服务事务方案,可选用 TCC 或基于消息的补偿,要求说明每一步失败时的走向
  background: |-
    库存服务与账户服务分属两个数据库。下单时需同时扣减商品库存与用户余额;任何一侧失败,另一侧必须回到下单前的状态。峰值下单量较大,不能接受长时间行锁互斥。
  rubric:
    - 正确性:明确资源预留语义,Try 阶段冻结库存与额度而非直接扣减,数据可逆
    - 正确性:Confirm 与 Cancel 都必须幂等,可安全重试而不产生重复扣减或重复解冻
    - 异常处理:处理空回滚,即 Cancel 先于 Try 到达时返回成功且记录回滚标记
    - 异常处理:处理悬挂,即回滚后迟到的 Try 被事务表状态拒绝
    - 异常处理:协调失败有兜底,如事务状态表加定时任务扫描超时事务做 Cancel
    - 权衡:对比 2PC 指出 TCC 无长锁但业务侵入大,说明选型理由
    - 权衡:说明隔离性缺失时的应对,如预留资源带过期时间与对账补偿
  reference: |-
    参考思路:采用 TCC。Try 阶段库存服务冻结一件库存、账户服务冻结相应金额,写入各自的事务状态表;两处 Try 都成功后进入 Confirm,真正扣减并推进状态;任一 Try 失败或超时则触发 Cancel,解冻归还。Confirm 与 Cancel 依据事务 ID 做幂等,重复调用返回既有结果。Cancel 先到则记空回滚标记,后续迟到的 Try 被标记拒绝,消除悬挂。增加定时任务扫描长时间停在中间状态的事务,超时统一 Cancel;每日对账兜底。相较 2PC,TCC 不依赖协调者长期持锁,单点阻塞消失,但每个参与方都要实现三个接口并维护状态,复杂度转嫁到业务层。
- type: scenario
  scenario: |-
    某系统用经典 2PC 完成跨库转账。协调者已收到两个参与者的 Yes,正要发出 Commit 消息时进程崩溃且短时间无法恢复。两个参与者各自持有本地锁,处于「已投 Yes、未获裁决」状态;此时大量其他交易在排队等待这两行数据。
  question: 参与者此刻能否自行决定提交或回滚?系统的合理处置是什么?
  options:
    - 参与者可自行回滚,反正事务没提交,释放锁即可,无任何副作用
    - 参与者不能单方面决定,只能等协调者恢复;期间锁被占住,应尽快通过协调者日志或人工恢复裁决
    - 参与者可自行提交,因为已经投过 Yes 说明本地准备必然成功
    - 让排队交易直接改读未提交数据绕开锁,业务先跑起来
  answer: 1
  explain: |-
    选项0错误:投出 Yes 后,其他参与者可能已被通知提交,本方擅自回滚会与已提交方分叉,破坏原子性;这正是参与者被禁止自作主张的原因。
    选项1正确:2PC 的核心约束是最终裁决权归协调者,参与者悬置等待;阻塞是 2PC 的固有缺陷,现实做法是尽快用协调者的持久化日志恢复裁决,或人工介入,同时考虑改用高可用协调者或 TCC 等方案根治。
    选项2错误:Yes 只代表「本地可以提交」,不等于全局可提交;若另一参与者实际投了 No 或协调者裁决为回滚,擅自提交就与全局决定冲突。
    选项3错误:绕开锁读到未提交数据会产生脏读,且排队交易的后续写仍会被锁阻塞,问题不会消失,只会把不一致扩散出去。
```
