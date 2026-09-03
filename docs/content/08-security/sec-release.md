---
id: sec-release
title: 灰度发布与回滚
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: 小流量验证再逐步放大，异常一键回滚把损失锁在灰度内
prerequisites: ["sec-graceful"]
links:
  - id: sec-graceful
    reason: 切流前提是新实例能无感接流、旧实例能无损退场
  - id: arch-observability
    reason: 灰度效果必须靠监控指标客观判定
  - id: sec-oncall
    reason: 灰度失败升级为事故时需要应急流程衔接
interview:
  q: 灰度发布怎么做？与蓝绿发布有什么区别？
  points: 按用户或比例逐步放量并观察核心指标；蓝绿是双环境整批切换、回滚快但成本翻倍；金丝雀小流量先行，配合指标门禁与一键回滚
sources:
  - name: 阿里云开发者：分布式全链路灰度发布的探索与实践
    url: https://developer.aliyun.com/article/781121
  - name: 阿里云：企业级高可用架构解决方案
    url: https://developer.aliyun.com/solution/ehasl/index
---

## 生活类比

餐厅上新菜不会一次性换掉全部菜单，而是先请几桌熟客**试吃**（灰度小流量），收集「咸淡」反馈（监控指标）；没问题再写给所有客人（全量发布）；发现难吃立刻撤下（**回滚**），受影响的只有那几桌。

类比成立之处：都遵循「小范围验证、逐步放大、随时撤回」的渐进逻辑，把不确定性限制在小爆炸半径内。类比失效之处：软件灰度可以按用户标识**精确圈人**（如仅内部员工、仅新用户），并且错误率、延迟等指标自动实时判定，比试吃的口碑反馈精准且客观得多。

## 动画分镜

画面中央是流量分配器，左右两个色块分别是旧版本（蓝）与新版本（绿）。第一幕绿灯只有极窄的一条缝（1% 流量）；第二幕监控面板上错误率、延迟曲线平稳，缝隙慢慢加宽到 10%、50%；第三幕某次放大后错误率曲线陡然抬头，警报闪烁，缝隙瞬间归零——流量全部弹回蓝色，服务恢复平静。

```steps
- title: 部署灰度实例
  desc: 新版本先部署到小规模实例并就绪
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="110" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="62" y="65" font-size="12">旧版本 集群</text><rect x="40" y="100" width="110" height="40" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="62" y="125" font-size="12">新版本 小集群</text><rect x="200" y="65" width="90" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="216" y="92" font-size="12">健康检查</text><line x1="150" y1="120" x2="200" y2="100" stroke="#64748b"/><line x1="150" y1="60" x2="200" y2="80" stroke="#64748b"/></svg>
- title: 圈定小流量
  desc: 按比例或指定用户切出百分之一流量
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="150" height="70" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="76" y="95" font-size="12">旧版本 99%</text><rect x="190" y="55" width="26" height="70" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="222" y="95" font-size="12">1%</text><text x="52" y="150" font-size="12">按用户标识或比例切流</text><line x1="190" y1="90" x2="190" y2="125" stroke="#22c55e"/></svg>
- title: 观察核心指标
  desc: 盯错误率、延迟、业务转化是否达标
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="240" height="100" rx="8" fill="#f8fafc" stroke="#64748b"/><polyline points="60,110 100,104 140,108 180,100 220,104 260,98" fill="none" stroke="#22c55e"/><text x="60" y="62" font-size="12">错误率与延迟平稳</text><text x="60" y="132" font-size="12">指标未超阈值</text></svg>
- title: 逐步放量
  desc: 指标正常则按 1% 到 10% 到全量推进
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="26" height="60" rx="6" fill="#dcfce7" stroke="#22c55e"/><text x="30" y="130" font-size="12">1%</text><rect x="80" y="50" width="70" height="60" rx="6" fill="#dcfce7" stroke="#22c55e"/><text x="98" y="130" font-size="12">10%</text><rect x="170" y="50" width="120" height="60" rx="6" fill="#dcfce7" stroke="#22c55e"/><text x="214" y="130" font-size="12">50% 到全量</text><line x1="60" y1="42" x2="76" y2="42" stroke="#64748b"/><polygon points="76,42 66,37 66,47" fill="#64748b"/><line x1="152" y1="42" x2="168" y2="42" stroke="#64748b"/><polygon points="168,42 158,37 158,47" fill="#64748b"/></svg>
- title: 异常即回滚
  desc: 指标劣化立即切回旧版本止损
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="60,120 100,116 140,122 160,60" fill="none" stroke="#ef4444"/><circle cx="160" cy="60" r="6" fill="#ef4444"/><text x="176" y="58" font-size="12">错误率抬头</text><rect x="200" y="100" width="90" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="212" y="125" font-size="12">一键切回旧版</text><line x1="166" y1="66" x2="200" y2="112" stroke="#64748b"/></svg>
- title: 全量收尾
  desc: 新版本转正后下线旧实例并归档结论
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="55" width="140" height="60" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="84" y="90" font-size="12">新版本 100%</text><rect x="220" y="60" width="70" height="46" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="232" y="80" font-size="12">旧版下线</text><text x="232" y="98" font-size="12">归档记录</text><line x1="190" y1="85" x2="220" y2="85" stroke="#64748b"/></svg>
```

## 正文讲解

把新版本一次性推给全部用户，本质是一次赌博：代码在测试环境验证得再充分，也模拟不了真实流量里的千万种数据组合。2012 年某社交平台一次全量发布引发连锁故障，服务瘫痪数小时——从那以后，「渐进式放量」成为发布工程的共识，这就是**灰度发布（Gray Release，也叫金丝雀发布 Canary Release）**。

它的节奏是：新版本先部署到小规模实例，切出 1% 流量（可以按随机比例，也可以按用户标识精确圈定，比如先让公司内部员工用）；观察错误率、P99 延迟、核心业务指标，达标则放大到 10%、50%、100%。**放量不是匀速的**：每一档都要停留观察，且必须有明确的「指标门禁」——超出阈值就停止放量甚至自动回滚。

**回滚（Rollback）**是灰度体系的保险丝，必须满足两个条件：足够快（切流或换回旧包分钟级完成）和足够熟练（写成脚本并演练过，而不是出事时现场摸索）。另一种常见形态是**蓝绿发布**：新旧两套完整环境，流量整批切换，回滚就是把流量切回去，速度极快但要在短时间内维持双倍资源。灰度胜在精细、资源省，蓝绿胜在切换原子性，中大型系统常常两者结合。

```quiz
- type: sort
  question: 请将灰度发布的标准流程按正确顺序排列
  options:
    - 将 1% 流量切到新版本实例
    - 部署新版本到小规模灰度实例并通过健康检查
    - 确认指标正常后逐步放大流量直至全量
    - 观察灰度流量的错误率与延迟指标
    - 全量完成后下线旧版本实例并归档结论
  answer: [1, 0, 3, 2, 4]
  explain: |-
    正确顺序是部署实例、切小流量、观察指标、逐步放量、收尾下线。
    第一步必须先把新版本部署好并通过就绪检查（下标 1），实例不可用切流只会放大故障。
    第二步切出极小比例流量（下标 0），让新版本在真实环境下接受检验。
    第三步观察错误率与延迟等指标（下标 3），没有观察的放量等于盲切。
    第四步指标持续正常才逐步放大到全量（下标 2），每一档都要停留确认。
    最后全量稳定后下线旧版本并归档（下标 4），保留回滚依据与发布记录。
- type: scenario
  scenario: |-
    某服务灰度 5% 后，监控显示灰度实例错误率从 0.1% 升到 3%，而未灰度实例一切正常。
    值班同学提出三个选项：继续放量观察、直接全量覆盖、关闭告警避免打扰。
  question: 正确的处置是什么？
  options:
    - 立即把灰度流量切回旧版本止损，恢复后再排查新版本问题
    - 继续放量到 50%，看错误是不是偶发
    - 直接全量发布新版本，用更大的流量冲掉问题
    - 暂时关闭该告警，等明天白天再处理
  answer: 0
  explain: |-
    选项 0 正确：灰度体系的价值就在于爆炸半径可控，异常时第一时间回滚止损，排查放在恢复之后。
    选项 1 错误：放量等于主动扩大受影响用户面，错误率已明显异常时是反向操作。
    选项 2 错误：全量会让 100% 用户承受 3% 的错误率，把小事故做成大事故。
    选项 3 错误：关闭告警是消灭信号而不是消灭问题，且夜间恰恰应该尽快止损。
- type: code
  question: 请实现灰度命中统计函数 grayCount(userIds, percent)。规则：对每个用户 ID 求所有字符码的总和 h，当 h % 100 小于 percent 时该用户命中灰度。返回命中人数
  entry: grayCount
  starter: |-
    function grayCount(userIds, percent) {
      // 对每个 id 求字符码总和 h
      // h % 100 小于 percent 则计数加一
      // 返回命中总人数
    }
  tests:
    - input: [["alice", "bob", "carol", "dave"], 50]
      expect: 4
      name: 半量放量的命中人数
    - input: [["u1", "u2", "u3", "u4", "u5"], 50]
      expect: 0
      name: 这组用户全部未命中
    - input: [["alice"], 100]
      expect: 1
      name: 全量时必然命中
    - input: [[], 50]
      expect: 0
      name: 空列表命中为零
  solution: |-
    function grayCount(userIds, percent) {
      let count = 0;
      for (const id of userIds) {
        let h = 0;
        for (const ch of id) { h += ch.charCodeAt(0); }
        if (h % 100 < percent) { count += 1; }
      }
      return count;
    }
  hint: 先内层循环累加字符码，再对 100 取模与 percent 比较，注意严格小于
```
