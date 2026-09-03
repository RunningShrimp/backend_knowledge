---
id: sec-zero-trust
title: 零信任架构
module: 08-安全与稳定性
level: L3
hot2026: true
oneLiner: 永不信任、持续验证，内外网不再有默认可信区
prerequisites: ["sec-authn", "sec-authz"]
links:
  - id: sec-authn
    reason: 每次访问都要强认证是零信任的基石
  - id: sec-authz
    reason: 细粒度动态授权是零信任的核心引擎
  - id: net-tls
    reason: 全链路加密是零信任通信的承载前提
interview:
  q: 零信任与传统边界安全的区别是什么？
  points: 传统模式内网默认可信、外网不可信；零信任对任何访问持续验证身份、设备与上下文，按最小权限动态授权；落地靠统一身份、设备管理、策略引擎与全链路加密
sources:
  - name: NIST SP 800-207：Zero Trust Architecture
    url: https://csrc.nist.gov/pubs/sp/800/207/final
  - name: 安全客：零信任安全架构——从理论到实践
    url: https://www.anquanke.com/post/id/305716
---

## 生活类比

传统安全像老式小区：门口保安查一次出入证，进了小区，哪栋楼哪个房间都随便走。零信任像银行金库区：进了大门不等于通行，每一道门都要重新刷脸刷卡，不同房间按你**此刻**的身份与任务临时授权，行为一异常立刻锁定。

类比成立之处：从「一次检查、域内畅行」变成「处处检查、动态授权」，正是零信任「永不信任、始终验证」的精髓。类比失效之处：金库靠保安人肉判断、规则固定，零信任依赖策略引擎对身份、设备、环境、行为做**实时计算**，授权粒度和响应速度远超人肉模式，且验证对用户应尽量无感。

## 动画分镜

前半段演示旧世界：一枚红色病毒图标突破边界防火墙后，在内网拓扑图上横向游走，一台台服务器依次亮红。后半段切到新世界：同一个红点再次出现，却在每次访问节点时被策略引擎拦下盘问——身份、设备、上下文三项图标逐一核验，任一不达标连接即断，红点始终无法扩散。

```steps
- title: 边界之殇
  desc: 内网默认可信，一点失守即可横向畅行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="30" width="260" height="120" rx="10" fill="#f8fafc" stroke="#64748b"/><text x="44" y="52" font-size="12">边界内默认可信</text><circle cx="90" cy="100" r="12" fill="#fee2e2" stroke="#ef4444"/><rect x="150" y="60" width="60" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><rect x="150" y="110" width="60" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><rect x="240" y="85" width="40" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><line x1="102" y1="100" x2="150" y2="80" stroke="#ef4444"/><line x1="210" y1="80" x2="240" y2="100" stroke="#ef4444"/><line x1="210" y1="124" x2="240" y2="106" stroke="#ef4444"/><text x="96" y="166" font-size="12">一点失守横向移动</text></svg>
- title: 永不信任
  desc: 任何访问请求默认都不可信
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="65" width="90" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="44" y="92" font-size="12">访问请求</text><rect x="190" y="65" width="100" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="206" y="92" font-size="12">默认不信任</text><line x1="120" y1="87" x2="190" y2="87" stroke="#64748b"/><polygon points="190,87 180,82 180,92" fill="#64748b"/></svg>
- title: 持续验证
  desc: 身份设备上下文全程反复校验
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="80" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="44" y="62" font-size="12">身份核验</text><rect x="30" y="88" width="80" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="44" y="110" font-size="12">设备合规</text><rect x="30" y="136" width="80" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="44" y="158" font-size="12">上下文风险</text><rect x="190" y="80" width="100" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="202" y="107" font-size="12">策略引擎评估</text><line x1="110" y1="57" x2="190" y2="94" stroke="#64748b"/><line x1="110" y1="105" x2="190" y2="103" stroke="#64748b"/><line x1="110" y1="153" x2="190" y2="112" stroke="#64748b"/></svg>
- title: 动态授权
  desc: 按风险与需要授予最小权限并随会话调整
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="50" width="110" height="40" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="54" y="75" font-size="12">低风险 放行</text><rect x="40" y="105" width="110" height="40" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="54" y="130" font-size="12">高风险 拒绝</text><rect x="200" y="72" width="90" height="46" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="216" y="100" font-size="12">动态决策</text><line x1="150" y1="70" x2="200" y2="88" stroke="#64748b"/><line x1="150" y1="125" x2="200" y2="104" stroke="#64748b"/></svg>
- title: 全链路加密
  desc: 内外通信一律 TLS 不再有明文区
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="80" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="36" y="92" font-size="12">服务A</text><rect x="220" y="65" width="80" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="236" y="92" font-size="12">服务B</text><line x1="100" y1="87" x2="220" y2="87" stroke="#16a34a"/><text x="112" y="76" font-size="12">mTLS 双向认证</text></svg>
- title: 异常响应
  desc: 风险升高即时降权断连并触发复核
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="90" r="28" fill="#fee2e2" stroke="#ef4444"/><text x="60" y="95" font-size="12">行为异常</text><rect x="190" y="45" width="100" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="206" y="68" font-size="12">会话降权</text><rect x="190" y="99" width="100" height="36" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="206" y="122" font-size="12">断连复核</text><line x1="108" y1="82" x2="190" y2="66" stroke="#ef4444"/><line x1="108" y1="98" x2="190" y2="114" stroke="#ef4444"/></svg>
```

## 正文讲解

一个流传很广的攻防案例：攻击者只拿到了一名员工的 VPN 账号，却最终拖走了整个公司的核心数据。路径并不神秘——进入「内网」后，防火墙以内默认全是自己人，攻击者从容扫描、提权、横向移动，如入无人之境。问题不在那一个账号，而在**边界模型**本身：它假设「门内皆可信」，而现实是门迟早会被攻破。

**零信任（Zero Trust）**把这个假设整个推翻，口号是「永不信任，始终验证（Never Trust, Always Verify）」：无论请求来自公网还是内网，无论来自员工还是服务，每次访问都要过三道盘问——**身份**对不对（强认证、多因素）、**设备**合不合规（是否受管、有无补丁）、**上下文**可不可疑（时间、地点、行为基线）。通过策略引擎实时计算后，按**最小权限**授予本次访问，并且授权随会话动态调整：风险升高就降权、断连、强制复核。

落地上有几个抓手：统一身份源与单点登录加多因素认证；设备管理平台校验合规状态；服务间通信从「信任内网」改为 mTLS 双向认证加密；策略从「允许整个网段」改为「允许访问某个应用」。它的代价同样要正视——策略引擎成为关键路径，误判会直接挡住正常工作，因此改造必须灰度迁移、保留回退路径，从最敏感的应用先行验证。

**截至 2026-09** 的进展：在 SP 800-207 架构标准之后，NIST 于 2025 年发布了 **SP 1800-35《Implementing a Zero Trust Architecture》实施指南**，给出可复现的参考部署与运营细节。零信任正从理念走向**落地运营化**：持续验证以什么频率做、信任算法如何为身份与设备打分、策略决策点（PDP）与策略执行点（PEP）怎么工程化，成为比「背口号」更受青睐的面试回答方向——这也正是本节被标记为 2026 热点的原因。

```quiz
- type: single
  question: 零信任架构的核心理念是？
  options:
    - 只要在内网中就默认信任，内网无需认证
    - 永不信任、始终验证，对每次访问持续评估身份、设备与上下文
    - 用防火墙把内外网完全断开，禁止一切远程访问
    - 部署更强的边界防火墙并定期更换密码即可实现
  answer: 1
  explain: |-
    选项 1 正确：零信任的基石假设是网络任何位置都不可信，验证从「进门一次」变为「每次访问、持续进行」，授权随之动态调整。
    选项 0 错误：内网默认可信恰是零信任要推翻的假设，横向移动事故正源于此。
    选项 2 错误：物理断网不现实也非零信任，零信任允许访问但要求持续验证与最小授权。
    选项 3 错误：加强边界设备仍是边界模型的老思路，换密码也不解决设备合规与动态授权问题。
- type: design
  question: 请设计将一个「VPN 进内网加内网互信」的传统企业系统改造为零信任访问模型的方案
  background: |-
    现状：员工通过 VPN 接入后可访问内网全部系统；
    内部服务之间互相信任，无认证；曾发生账号被盗后内网横向移动的事件。
  rubric:
    - 明确改造目标与范围，覆盖人、设备、应用三类对象
    - 建立统一身份源，落地单点登录与多因素认证
    - 引入设备状态校验（是否受管、补丁与合规基线）
    - 策略引擎按身份、设备、上下文实时决策授权
    - 授权粒度从网络层改为应用级，VPN 整网放行改为按应用放行
    - 服务间通信启用 mTLS 双向认证与加密，废除内网默认互信
    - 建立持续会话评估，风险升高时降权、断连并复核
    - 给出灰度迁移路径与回退方案，从高敏感应用先行
  reference: |-
    改造路径建议分四步。第一步立身份：统一账号源，所有系统接入单点登录，敏感系统强制多因素认证。
    第二步管设备：接入设备管理，访问前校验设备受管状态与合规基线，不合规设备只允许访问脱敏资源。
    第三步换授权：上线策略引擎，把「VPN 通了就全网可达」改为按应用逐一授权，
    策略输入包括身份、设备评分、访问时间地点与行为基线；高危操作叠加审批。
    第四步护东西向：内部服务间调用启用 mTLS 双向认证，替代内网默认互信。
    全程灰度：先选一两个高敏感应用试点，验证策略误报率与用户体验后逐步推广，
    每个阶段保留 VPN 旧链路作为回退，直至全量后再下线。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="70" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="36" y="82" font-size="12">访问者</text><rect x="120" y="45" width="90" height="64" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="132" y="66" font-size="12">策略引擎</text><text x="132" y="84" font-size="12">身份 设备</text><text x="132" y="100" font-size="12">上下文评估</text><rect x="240" y="55" width="60" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="252" y="82" font-size="12">应用</text><line x1="90" y1="77" x2="120" y2="77" stroke="#64748b"/><line x1="210" y1="77" x2="240" y2="77" stroke="#22c55e"/><text x="216" y="68" font-size="12">放行</text></svg>
```
