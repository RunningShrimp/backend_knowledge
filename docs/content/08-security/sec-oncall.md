---
id: sec-oncall
title: 故障应急与复盘
module: 08-安全与稳定性
level: L3
hot2026: false
oneLiner: 先止损再根因，恢复优先于定位，复盘对事不对人
prerequisites: ["sec-release"]
links:
  - id: sec-release
    reason: 回滚切流是最常用的止损手段，依赖发布体系支撑
  - id: arch-observability
    reason: 故障的发现、定位与恢复验证都依赖可观测体系
  - id: arch-circuit
    reason: 熔断降级是应急工具箱里的标准止血手段
interview:
  q: 线上故障的应急处理流程是什么？
  points: 快速发现并确认影响面；止损优先于根因定位（回滚、降级、扩容、切流）；恢复后验证业务指标；复盘输出时间线、根因与带负责人的改进项
sources:
  - name: InfoQ：美团亿级流量系统的质量风险防控和稳定性治理实践
    url: https://www.infoq.cn/article/ttxf2f9zlrkfqa8xt7nk
  - name: 阿里云：企业级高可用架构解决方案
    url: https://developer.aliyun.com/solution/ehasl/index
---

## 生活类比

厨房着火：第一反应是关火、断电、盖锅盖（**止损**），而不是站在原地研究「燃气为什么会漏」（**定位根因**）；火灭之后，再回头检查阀门、写事故报告（**复盘**）。

类比成立之处：优先级完全一致——先控制损失，再追查原因，最后沉淀改进。类比失效之处：厨房火源肉眼可见，线上故障的「火点」往往藏在几十个服务的调用链深处，所以应急动作必须**预案化**——照着预案走而不是现场推理；复盘也必须靠完整的时间线与监控数据，而不是凭记忆。

## 动画分镜

一条时间轴贯穿全场。起点是告警群里的红色消息；接着指挥者头像被点亮，群公告框显示影响面与级别；中段是几个止血按钮被依次按下——回滚、降级、扩容，错误率曲线从峰值缓缓落回地平线；最后画面切到安静的会议室，白板上贴满时间线便签，每张便签末尾写着负责人与截止日期。

```steps
- title: 告警触发
  desc: 监控指标越限，告警通知值班人员
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="50,120 110,110 160,116 200,50" fill="none" stroke="#ef4444"/><circle cx="200" cy="50" r="6" fill="#ef4444"/><text x="214" y="54" font-size="12">指标越限</text><rect x="60" y="132" width="150" height="30" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="76" y="152" font-size="12">P0 级告警通知值班</text></svg>
- title: 确认影响面
  desc: 判断故障范围、受影响业务与严重等级
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="45" width="110" height="38" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="54" y="69" font-size="12">影响哪些接口</text><rect x="40" y="97" width="110" height="38" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="54" y="121" font-size="12">多少用户受影响</text><rect x="200" y="66" width="90" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="216" y="93" font-size="12">定级 定责</text><line x1="150" y1="64" x2="200" y2="80" stroke="#64748b"/><line x1="150" y1="116" x2="200" y2="96" stroke="#64748b"/></svg>
- title: 优先止损
  desc: 回滚降级扩容切流，先恢复业务再说
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="80" height="34" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="48" y="67" font-size="12">回滚版本</text><rect x="120" y="45" width="80" height="34" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="138" y="67" font-size="12">降级非核心</text><rect x="210" y="45" width="80" height="34" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="228" y="67" font-size="12">扩容切流</text><rect x="90" y="110" width="140" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="106" y="133" font-size="12">恢复优先于定位</text><line x1="70" y1="79" x2="120" y2="110" stroke="#64748b"/><line x1="250" y1="79" x2="200" y2="110" stroke="#64748b"/></svg>
- title: 恢复验证
  desc: 确认核心业务指标全部回归正常水位
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="50,40 100,60 140,116 180,124 230,122 280,120" fill="none" stroke="#ef4444"/><polyline points="140,116 180,124 230,122 280,120" fill="none" stroke="#22c55e"/><text x="60" y="160" font-size="12">指标回归基线</text><line x1="150" y1="110" x2="150" y2="132" stroke="#64748b"/></svg>
- title: 定位根因
  desc: 依据时间线与日志链路找到真正病灶
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="90" height="50" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="54" y="82" font-size="12">时间线还原</text><text x="54" y="100" font-size="12">变更记录</text><rect x="190" y="60" width="100" height="50" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="204" y="82" font-size="12">定位根因</text><text x="204" y="100" font-size="12">而非表象</text><line x1="130" y1="85" x2="190" y2="85" stroke="#64748b"/></svg>
- title: 改进闭环
  desc: 行动项落实到人与期限并定期跟进
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="45" width="240" height="30" rx="6" fill="#f8fafc" stroke="#64748b"/><text x="54" y="65" font-size="12">改进项一 负责人甲 两周内</text><rect x="40" y="87" width="240" height="30" rx="6" fill="#f8fafc" stroke="#64748b"/><text x="54" y="107" font-size="12">改进项二 负责人乙 一个月内</text><rect x="40" y="129" width="240" height="30" rx="6" fill="#dcfce7" stroke="#22c55e"/><text x="54" y="149" font-size="12">沉淀为预案并定期演练</text></svg>
```

## 正文讲解

凌晨两点告警响起：支付失败率从 0.01% 飙到 40%。这时候最容易犯的错误，是整个团队扑上去「找原因」——翻日志、看代码、争论版本，而业务正以分钟为单位流血。故障应急的第一原则是：**止损优先于定位**。

标准流程分四段。第一段**发现与确认**：告警触发后先确认是真的（排除误报）、影响面多大（哪些接口、多少用户）、定什么级（决定响应阵容与通报范围）。第二段**止损**：按预案从工具箱里选最快的手段——最近发过版就先回滚，依赖故障就熔断降级，容量不足就扩容，机房问题就切流。止损不需要知道根因，只需要知道「哪个动作能恢复」。第三段**恢复验证**：错误率、延迟、核心业务指标回归基线，才算真正恢复，防止「看起来好了」。第四段**复盘**：还原完整时间线（什么时候发生、谁做了什么操作、几点恢复），找出根因与技术、流程两层的漏洞。

复盘的生命力在于两条纪律：一是**对事不对人**（Blameless）——追责文化只会让下次故障被隐瞒得更久；二是**改进项必须闭环**——每条写明负责人与截止时间，定期检查完成情况，并沉淀为预案与演练场景。没有闭环的复盘，同样的故障一定会二刷。

```quiz
- type: design
  question: 请为「支付服务不可用」设计一份应急响应预案
  background: |-
    周五晚高峰，监控显示支付失败率从 0.01% 飙升至 40%，客服投诉开始涌入，
    当天下午业务团队曾发布过一次新版本。
  rubric:
    - 明确告警确认步骤，先排除误报并确认故障真实发生
    - 明确影响面评估维度（受影响接口、用户量级、支付金额）与故障定级
    - 止损动作优先于根因定位，体现恢复优先原则
    - 给出多个备选止损手段（回滚版本、熔断降级、切换备用链路）并说明选择依据
    - 明确沟通通报机制（同步客服、向上汇报、对外公告）
    - 恢复后有业务指标验证步骤，确认真正回归
    - 复盘包含时间线、根因分析且遵循对事不对人原则
    - 改进项有负责人与截止时间，并沉淀为预案或演练场景
  reference: |-
    预案骨架：一、确认（五分钟内）——值班核实告警非误报，评估影响面，定为 P0 级并拉起应急群。
    二、止损（十五分钟内见效）——首选回滚下午发布的新版本（最近变更是最大嫌疑且回滚最快）；
    若回滚无效，对下游弱依赖熔断降级，或切到备用支付链路。每步操作前后在群里同步。
    三、通报——客服话术同步、每十五分钟向负责人汇报一次进展、必要时对外公告。
    四、验证——失败率回落到基线并观察两个观察周期，抽样核对真实支付成功单量。
    五、复盘——四十八小时内输出时间线与根因（如新版本的依赖超时配置错误），
    改进项包括发布前检查项、依赖超时兜底、预案演练，全部落实到人与期限。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="66" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="32" y="65" font-size="12">确认定级</text><rect x="98" y="40" width="66" height="40" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="110" y="65" font-size="12">优先止损</text><rect x="176" y="40" width="66" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="188" y="65" font-size="12">恢复验证</text><rect x="254" y="40" width="52" height="40" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="262" y="65" font-size="12">复盘</text><line x1="86" y1="60" x2="98" y2="60" stroke="#64748b"/><line x1="164" y1="60" x2="176" y2="60" stroke="#64748b"/><line x1="242" y1="60" x2="254" y2="60" stroke="#64748b"/><rect x="70" y="110" width="180" height="34" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="86" y="132" font-size="12">全程同步通报 影响面可控</text></svg>
- type: scenario
  scenario: |-
    线上核心接口全面报错，团队已经排查两小时仍未定位到根因，业务持续受损，
    老板在群里连发追问。有人主张「没找到根因不能乱动，否则破坏现场」。
  question: 此刻最正确的做法是？
  options:
    - 先用已知手段止损，如回滚到上一个稳定版本或切换备用链路，恢复业务后再继续定位
    - 坚持找到根因再动手，避免破坏现场证据
    - 等老板拍板后再决定任何操作
    - 把所有服务器全部重启一遍，碰碰运气
  answer: 0
  explain: |-
    选项 0 正确：两小时业务持续流血说明排查路径失效，应立即回到「最近变更是什么」的止损手册——回滚与切流不需要根因结论，恢复后再留证排查。
    选项 1 错误：恢复优先于定位是应急第一原则，「破坏现场」可以通过保留日志与镜像解决，不能成为拖延止损的理由。
    选项 2 错误：预案存在的意义就是授权值班按手册行动，等拍板会白白浪费止损窗口。
    选项 3 错误：无依据的全量重启既可能无效，又会抹掉内存态现场，还可能引发数据一致性问题。
```
