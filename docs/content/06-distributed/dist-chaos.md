---
id: dist-chaos
title: 混沌工程与容灾演练
module: 06-分布式系统
level: L2
hot2026: true
oneLiner: 主动制造故障，把容灾从纸面假设变成验证过的事实
prerequisites: [dist-split-brain]
links:
  - id: dist-failover
    reason: 演练验证的正是主从切换是否真的无感
  - id: dist-cell
    reason: 多活切流这类昂贵设计，只有靠定期演练才能证明它真的可用
interview:
  q: 你们怎么做容灾演练？
  points: 稳态假设先行；爆炸半径控制（灰度+熔断兜底）；实例/机房/地域分级注入；复盘沉淀预案
sources:
  - name: 阿里云故障演练方案
    url: https://help.aliyun.com/zh/document_detail/2929421.html
  - name: CSDN 云原生混沌工程
    url: https://blog.csdn.net/2501_92431275/article/details/148657826
---

## 生活类比

一栋写字楼里人人都「假设」火灾时自己会按疏散图撤离，但从没验证过。消防演习的做法是：**定期拉响警报**（主动注入故障）、**只封锁一层楼**（控制爆炸半径）、**对照预案计时**（稳态假设与指标）、**演完开总结会**（复盘沉淀）。

类比成立的地方：不等真灾难来验证，主动小规模制造可控故障，让「假设」暴露成「事实」。

类比失效的地方：演习的火是假的，而混沌工程注入的故障对系统来说是**真的**——真的杀进程、真的断网络，否则验证不了任何东西；另外疏散演完就结束，生产的「火灾」却永远可能比演练更怪异，演练只能逼近、不能穷尽所有故障。

## 动画分镜

架构图上「主挂备顶」的标注先被放大，下面压着一行小字「从未验证」；接着稳态仪表盘亮出错误率与延迟基线；故障注入器依次杀实例、加网络延迟、断依赖；代表爆炸半径的圆圈从单实例慢慢扩到机房；最后日历翻页，演练变成每季度一次的固定日程，每次复盘都往预案库里添一页。

```steps
- title: 纸面容灾
  desc: 文档写着「主挂备顶、多活可切」，却从没真的演练过
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="36" width="130" height="60" rx="8" fill="#f8fafc" stroke="#64748b"/><text x="32" y="60" font-size="12">容灾预案文档</text><text x="32" y="80" font-size="12">「主挂 备自动顶上」</text><rect x="180" y="36" width="120" height="60" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="192" y="60" font-size="12">实际状态</text><text x="192" y="80" font-size="12">从未验证过</text><rect x="60" y="120" width="200" height="34" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="76" y="142" font-size="12">真故障那天的切换 = 第一次彩排</text></svg>
- title: 稳态假设
  desc: 注入前先定义「什么叫正常」：错误率、延迟等指标基线
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="40" width="120" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="36" y="62" font-size="12">错误率 低于 0.1%</text><rect x="24" y="90" width="120" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="36" y="112" font-size="12">P99 低于 200ms</text><rect x="180" y="56" width="120" height="56" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="192" y="80" font-size="12">稳态仪表盘</text><text x="192" y="100" font-size="11">越线即中止演练</text><text x="40" y="160" font-size="12">没有基线 演练只是看热闹</text></svg>
- title: 注入故障
  desc: 杀实例、加网络延迟、断依赖，从最小粒度开始
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="86" height="34" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="34" y="52" font-size="12">杀实例</text><rect x="20" y="76" width="86" height="34" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="34" y="98" font-size="12">延迟 500ms</text><rect x="20" y="122" width="86" height="34" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="144" font-size="12">断依赖</text><rect x="160" y="66" width="130" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="176" y="86" font-size="12">故障注入平台</text><text x="176" y="104" font-size="11">注入的故障是真实的</text></svg>
- title: 控制爆炸半径
  desc: 灰度小流量加熔断兜底，预设一键中止条件
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="90" cy="90" r="46" fill="#dcfce7" stroke="#16a34a"/><text x="62" y="86" font-size="12">灰度 5% 实例</text><text x="62" y="104" font-size="11">低峰期执行</text><rect x="180" y="40" width="120" height="38" rx="6" fill="#cffafe" stroke="#06b6d4"/><text x="192" y="64" font-size="12">熔断降级兜底</text><rect x="180" y="96" width="120" height="38" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="192" y="120" font-size="12">一键中止按钮</text><text x="66" y="164" font-size="12">炸不出去才叫演练</text></svg>
- title: 分级加码
  desc: 实例级到机房级再到地域级，逐级验证容灾假设
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="84" height="36" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="34" y="63" font-size="12">实例级</text><rect x="118" y="40" width="84" height="36" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="132" y="63" font-size="12">机房级</text><rect x="216" y="40" width="84" height="36" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="230" y="63" font-size="12">地域级</text><line x1="104" y1="58" x2="116" y2="58" stroke="#94a3b8"/><polygon points="112,54 122,58 112,62" fill="#94a3b8"/><line x1="202" y1="58" x2="214" y2="58" stroke="#94a3b8"/><polygon points="210,54 220,58 210,62" fill="#94a3b8"/><rect x="40" y="104" width="240" height="40" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="52" y="122" font-size="12">演练方案：模拟单机宕机到整个机房下线</text><text x="52" y="138" font-size="11">验证同城双活与切流预案</text></svg>
- title: 常态化复盘
  desc: 演练进入制度日程，弱点沉淀为预案与自动巡检
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="44" width="110" height="76" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="40" y="70" font-size="13">演练日历</text><text x="40" y="92" font-size="12">每季度固定</text><line x1="134" y1="82" x2="180" y2="82" stroke="#06b6d4"/><polygon points="176,78 186,82 176,86" fill="#06b6d4"/><rect x="188" y="44" width="110" height="76" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="200" y="70" font-size="12">预案库</text><text x="200" y="92" font-size="11">每次复盘 增一页</text><text x="60" y="156" font-size="12">一次性演练证明不了下个季度</text></svg>
```

## 正文讲解

分布式系统最贵的幻觉，是「容灾方案写在文档里就等于有了容灾」：主从切换代码上线两年从没真切换过，多活架构花了三倍钱，切流脚本首跑就在真故障当天。混沌工程（Chaos Engineering）专门粉碎这种幻觉：**在生产或准生产环境中，主动、受控地注入真实故障，验证容错假设是否成立**。云原生社区用它验证共识实现的容错；大厂把演练做成制度——阿里云演练方案按实例级、机房级、地域级分级注入，模拟单机宕机到机房下线，验证同城双活与切流预案。

演练方法论有四个关键词。**稳态假设**：动手前先回答「什么叫正常」——错误率、P99 延迟的基线是多少；注入期间指标不越线才算「扛住了」，没有基线的演练只是看热闹。**爆炸半径控制**：第一次演练绝不能高峰期全量拔网线，要从单实例、低峰、小比例流量起步，配熔断降级兜底与一键中止。**分级注入**：实例级验证进程健壮性，机房级验证切换与多活，地域级验证异地容灾，逐级加码。**常态化与复盘**：一次演练只证明「那天没问题」，演练须进入季度或月度的制度日程，弱点沉淀为预案与自动巡检。

它与相邻体系的关系：监控告警告诉你「出事了」，预案告诉你「该做什么」，混沌工程验证「预案真的管用」。面试被问「你们怎么做容灾演练」时，按稳态假设、半径控制、分级注入、复盘沉淀四步作答，补一句「没演练过的容灾等于没有容灾」，就是一个完整回答。

```quiz
- type: single
  question: 混沌工程与传统功能测试最本质的区别是什么？
  options:
    - 混沌工程使用了更先进的自动化测试框架与用例管理
    - 混沌工程主动向系统注入真实故障，在受控条件下验证容错假设；传统测试主要验证功能在正常输入下的正确性
    - 混沌工程只能在开发环境执行，绝不允许接触生产环境
    - 混沌工程的目标是把线上故障率彻底降为零
  answer: 1
  explain: |-
    选项0错误：区别不在工具与框架，而在「验证什么」——混沌工程验证系统在故障下的行为，不是功能正确性。
    选项1正确：混沌工程的核心是主动、受控地注入真实故障，检验「主挂了备能顶上」这类容错假设是否成立；传统测试默认依赖与网络都正常，覆盖不了这条路径。
    选项2错误：混沌工程恰恰常在生产或准生产环境进行，否则验证不了真实依赖下的容错，只是必须严控爆炸半径。
    选项3错误：混沌工程不能消灭故障，它的目标是让系统在故障发生时仍然可服务，并把未知弱点提前暴露。
- type: scenario
  scenario: |-
    某团队第一次在生产环境做混沌演练，选择周五晚高峰，对订单服务全部实例同时注入「进程被杀」，没有预设中止条件，也没有准备熔断降级，结果订单服务不可用 8 分钟，酿成线上事故。
  question: 这次演练违背了混沌工程的哪些原则？正确做法是什么？
  options:
    - 没有违背，演练就应该在最恶劣的条件下进行，才能暴露最多问题
    - 违背了爆炸半径控制与稳态假设：首次演练应从单实例、低峰、小比例流量开始，先定指标基线，配熔断兜底与一键中止，再逐级加码到机房级
    - 只是选错了对象，核心服务永远不该纳入演练范围
    - 只缺一份事前审批单，补齐审批后全量注入就符合规范
  answer: 1
  explain: |-
    选项0错误：「先炸最狠」不是混沌工程，是把生产当实验室；无边界、无兜底的注入本身就是事故。
    选项1正确：演练的前提是受控——稳态指标先行、最小爆炸半径起步（单实例、低峰、灰度流量）、熔断降级兜底、预设中止条件，验证通过后再逐级加码到机房级、地域级，这是主流演练方法论的次序。
    选项2错误：核心服务恰恰是最需要演练的对象，绕开它只会把风险留给真故障那天；问题在方式方法而非对象。
    选项3错误：审批只是流程形式，缺的是技术上的边界与兜底；没有半径控制与中止手段，再多审批也挡不住 8 分钟不可用。
- type: code
  question: 模拟节点故障后多数派是否仍可用。编写 majorityAlive(nodes)：nodes 为布尔数组，true 表示节点存活；存活数达到过半（floor(总数/2)+1）返回 true，否则返回 false；空集群直接返回 false
  entry: majorityAlive
  starter: |-
    function majorityAlive(nodes) {
      // 统计 true 的个数 alive
      // 过半门槛 = Math.floor(nodes.length / 2) + 1
      // 返回 alive >= 门槛
      return false;
    }
  tests:
    - input: [[true, true, true, false, false]]
      expect: true
      name: 五节点挂两台仍过半
    - input: [[true, true, false, false, false]]
      expect: false
      name: 五节点挂三台失守
    - input: [[true, false, true]]
      expect: true
      name: 三节点挂一台可用
    - input: [[]]
      expect: false
      name: 空集群不可用
  solution: |-
    function majorityAlive(nodes) {
      const total = nodes.length;
      let alive = 0;
      for (const ok of nodes) {
        if (ok) {
          alive += 1;
        }
      }
      return alive >= Math.floor(total / 2) + 1;
    }
  hint: 空集群 total 为 0，过半门槛为 1，存活数 0 自然不满足
```
