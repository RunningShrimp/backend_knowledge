---
id: arch-api-versioning
title: API 版本与兼容性
module: 07-微服务与架构设计
level: L2
hot2026: false
oneLiner: 用版本号管理 API 变更，保证老客户端不受破坏
prerequisites: ["arch-api"]
links:
  - id: arch-api
    reason: 版本管理建立在 REST API 设计之上
  - id: sec-release
    reason: 版本下线要配合灰度与流量监控
interview:
  q: API 怎么做版本管理与兼容？
  points: 常见 URI /v1 与 Header 两种版本策略；向后兼容优先（只增不改不删）；不兼容变更走新版本、双跑迁移、公告后下线旧版；内部服务间 API 同样适用
sources:
  - name: 博客园
    url: https://www.cnblogs.com/jzssuanfa/p/21513139
  - name: 夸智网
    url: https://www.kuazhi.com/post/716269030.html
---

## 生活类比

手机充电口。USB 口多年保持物理兼容，老设备插新电脑照样能用（向后兼容的日常维护）；换 Type-C 是一次「大版本升级」，厂商给出转接头（适配层）、新旧两代接口并行生产（双跑），等旧设备自然淘汰后才彻底取消旧口（下线旧版本）。

- 类比成立之处：兼容期并行、公告退役时间表、最后回收，正是 API 版本演进的标准流程；「老设备不能瞬间作废」对应「老客户端还装在用户手机上」。
- 类比失效之处：充电口是行业统一物理标准，由标准化组织定夺；API 版本策略由各团队自己定义，节奏可以更快也更灵活；转接头是一次性成本，而 API 的适配层（新老字段映射）需要长期维护。

## 动画分镜

画面左侧一排旧手机举着「v1」的牌子不肯退场；服务端的代码小人想拔掉旧插座，被一只「30% 活跃用户」的标尺拦下；于是墙面上并排装上 v1、v2 两个插座，流量曲线从旧插座缓缓流向新插座；旧插座插头归零后，墙面上它所在的位置补上一块新砖。

```steps
- title: 老版不能停
  desc: 大量客户端停留在旧版本，服务端却要天天迭代
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="55" width="120" height="70" rx="10" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="85" font-size="12">App v1.0</text><text x="40" y="108" font-size="12" fill="#ef4444">30% 活跃用户</text><rect x="185" y="55" width="110" height="70" rx="10" fill="#dcfce7" stroke="#16a34a"/><text x="206" y="85" font-size="12">服务端</text><text x="206" y="108" font-size="12">天天迭代</text><line x1="145" y1="90" x2="185" y2="90" stroke="#6b7280" stroke-width="2"/></svg>
- title: 兼容变更直接发
  desc: 新增字段与可选参数属于兼容变更，可随时发布
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="45" width="240" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="52" y="72" font-size="12">旧响应 + 新增 remark 字段</text><text x="46" y="120" font-size="12" fill="#16a34a">老客户端忽略新字段 一切照旧</text></svg>
- title: 不兼容升版本
  desc: 删改字段、变更类型语义必须以新版本承载
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="110" height="40" rx="8" fill="#e5e7eb" stroke="#9ca3af"/><text x="50" y="70" font-size="12">/v1 保持</text><rect x="175" y="45" width="110" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="192" y="70" font-size="12">/v2 新契约</text><text x="54" y="125" font-size="12" fill="#ef4444">删改字段一律升版本</text></svg>
- title: 双跑观察
  desc: 新旧版本并行，监控各自流量与健康度
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="40,60 100,58 160,55 220,52 280,50" fill="none" stroke="#9ca3af" stroke-width="2"/><polyline points="40,140 100,135 160,120 220,95 280,60" fill="none" stroke="#3b82f6" stroke-width="2"/><text x="172" y="45" font-size="12" fill="#9ca3af">v1 流量衰减</text><text x="180" y="122" font-size="12" fill="#3b82f6">v2 流量上涨</text></svg>
- title: 公告与迁移
  desc: 通知调用方迁移并给出明确的截止时间
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="260" height="34" rx="6" fill="#fffbeb" stroke="#f59e0b"/><text x="46" y="77" font-size="12">公告：v1 将于 6 月 30 日下线</text><rect x="30" y="105" width="260" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="127" font-size="12">迁移指南 + SDK 升级示例</text></svg>
- title: 回收旧版本
  desc: 旧版本流量归零后，下线旧代码与旧路由
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="50" rx="8" fill="#e5e7eb" stroke="#9ca3af" stroke-dasharray="5 3"/><text x="46" y="90" font-size="12">/v1 下线</text><rect x="180" y="60" width="110" height="50" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="200" y="90" font-size="12">仅存 /v2</text><text x="56" y="140" font-size="12" fill="#6b7280">流量归零后再回收代码</text></svg>
```

## 正文讲解

API 一旦对外发布，就不再是自己家的代码，而是对外的承诺。移动端 App 发版后，老版本会在用户手机上存活几个月甚至几年，服务端却要天天迭代——如果某天为了图方便直接改了字段含义或删了字段，老版本 App 会立刻解析失败，用户看到的是白屏与崩溃。API 版本管理（API Versioning）与兼容性设计，守的就是这条线。

先分清两类变更。向后兼容（Backward Compatible）的变更可以随时发布：响应里新增字段、新增可选参数、新增接口、错误码细分——老客户端不认识新字段会直接忽略，一切照旧。不兼容变更则必须谨慎：删除或重命名字段、修改字段类型或语义（比如金额从「分」改成「元」）、把可选参数改成必填、改变接口行为的默认值。这些变更都会让按旧契约工作的客户端出问题。

不兼容变更的标准做法是出新版本。常见策略有两种：在 URI 中带版本号（/v1/orders、/v2/orders），简单直观、调试方便；或用请求头携带版本，URI 更干净但排查不便。新版本上线后进入双跑期：/v1 与 /v2 并行，监控各自流量与健康度，推动客户端迁移；等旧版本流量衰减到阈值并公告后，才回收下线。整个周期可能长达数个季度，但这正是「对外的承诺」要付的成本。内部服务间的 API 同样适用这套原则——删一个同事还在调用的字段，和删一个用户还在调用的字段，破坏力只差一个工单的距离。

```quiz
- type: single
  question: 下列哪项属于向后兼容的 API 变更？
  options:
    - 删除响应中的 status 字段
    - 在响应中新增可选字段 remark
    - 把请求参数 limit 的默认行为从「每页 10 条」改成「每页 100 条」
    - 把接口的请求方法从 POST 改成 PUT
  answer: 1
  explain: |-
    选项一错误：删除字段会让按旧契约解析的老客户端取不到数据，属于典型的破坏性变更。
    选项二正确：新增可选字段时，老客户端不认识就直接忽略，行为完全不变，是标准的兼容变更。
    选项三错误：默认值变化改变了接口行为的语义，未显式传参的老客户端拿到结果集突然变大，可能引发分页错乱甚至性能问题。
    选项四错误：方法变更对按 POST 发请求的老客户端直接意味着请求失败，属于接口契约的破坏性修改。
    补充一条实用口诀：必填改可选是兼容的，可选改必填是不兼容的。

- type: scenario
  scenario: |-
    App v1.0 仍安装在 30% 活跃用户的手机上。
    服务端计划重构用户接口：/v1/user 响应中的 nickname 字段要改名为 displayName，同时新增 vipLevel 字段。产品要求「这个月必须上线」。
  question: 后端最稳妥的处理方式是？
  options:
    - 直接在 /v1/user 上改名并上线，敦促老用户尽快升级 App
    - 新增 /v2/user 承载新结构；/v1/user 保持 nickname 不变并叠加 vipLevel 字段，公告 v1 下线时间表，监控迁移进度后回收
    - 在 /v1/user 上加开关，按用户随机返回新旧两种结构
    - 强制下线 /v1/user，未升级的用户暂时无法使用
  answer: 1
  explain: |-
    选项一错误：老版本 App 解析不到 nickname 会展示异常甚至崩溃，破坏面覆盖三成活跃用户，不可接受。
    选项二正确：改名属于不兼容变更，必须新版本承载；v1 保持原契约（叠加新增字段属于兼容变更，可以发），双跑迁移、公告时间表、监控流量衰减后回收，是版本管理的标准流程，既满足上线时间又不伤害存量用户。
    选项三错误：同一接口对不同用户返回不同契约，客户端无法预测响应结构，是比不兼容变更更隐蔽的破坏，排查成本极高。
    选项四错误：把升级成本强行转嫁给用户，造成大量用户不可用，通常同时违反产品与合规要求。

- type: code
  question: 实现响应结构的兼容性检查。函数 isCompatible(oldSpec, newSpec)：两个入参均为对象，键为字段名，值为该字段的类型名（例如 id 字段对应 number）。规则：oldSpec 中的每个字段都必须在 newSpec 中存在且类型完全一致，否则不兼容返回 false；newSpec 新增字段不影响兼容性；oldSpec 为空对象时恒返回 true。
  entry: isCompatible
  starter: |-
    function isCompatible(oldSpec, newSpec) {
      // oldSpec 形如 {"id": "number", "name": "string"}
      // oldSpec 每个字段在 newSpec 中存在且类型一致才兼容
    }
  tests:
    - input: [{"id": "number", "name": "string"}, {"id": "number", "name": "string", "age": "number"}]
      expect: true
      name: 新增字段仍兼容
    - input: [{"id": "number", "name": "string"}, {"id": "string", "name": "string"}]
      expect: false
      name: 类型变化不兼容
    - input: [{"id": "number", "name": "string"}, {"id": "number"}]
      expect: false
      name: 删除字段不兼容
    - input: [{}, {"a": "boolean"}]
      expect: true
      name: 空旧契约恒兼容
  solution: |-
    function isCompatible(oldSpec, newSpec) {
      for (const key in oldSpec) {
        if (!(key in newSpec)) {
          return false;
        }
        if (oldSpec[key] !== newSpec[key]) {
          return false;
        }
      }
      return true;
    }
  hint: 遍历旧契约的每个字段，检查新契约中是否存在且类型全等。
```
