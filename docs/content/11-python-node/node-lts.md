---
id: node-lts
title: Node 24 LTS 与原生 TypeScript
module: 11-Python与Node
level: L2
hot2026: true
oneLiner: .ts 文件可直接运行，类型剥离进入 Node 本体
prerequisites: [node-typescript]
links:
  - id: node-typescript
    reason: 类型擦除的概念是理解 type stripping 的直接前置
  - id: node-deploy
    reason: 运行时升级属于部署决策，需回归优雅退出等上线实践
interview:
  q: Node 能直接跑 .ts 了，tsc 还有用吗？
  points: type stripping 已默认启用，.ts 直接运行；但它只删类型不做检查，tsc 仍负责类型检查与声明文件；枚举等不可擦除语法与打包仍归构建链
sources:
  - name: "Modules: TypeScript — Node.js 官方文档"
    url: https://nodejs.org/api/typescript.html
  - name: Node.js 24.0.0 官方 Release Notes
    url: https://nodejs.org/en/blog/release/v24.0.0
  - name: Node.js 版本生命周期（endoflife.date API）
    url: https://endoflife.date/api/nodejs.json
---

## 生活类比

跟团游的翻译服务改版了。旧流程：出发前把整本外文手册完整翻译装订成中文版（tsc 编译出 .js）再带你读。新流程：导游拿到原版手册，现场把夹在正文里的「语法批注」（类型注解）直接跳过不念，正文照讲——这就是 type stripping。但注意两件事：导游只负责「跳过批注」，从不检查批注本身写得更不对（类型错误照跑不误），校对工作仍要交给编辑（CI 里的 tsc）；个别特殊页（enum、namespace）不是批注而是正文改写，导游念不了，得先送印刷厂处理（转换模式或构建链）。

类比成立的地方：「跳过」与「校对」是两种职责，这正是 Node 与 tsc 的新边界。失效的地方：导游跳过批注没有成本，而剥离类型毕竟多了一步转换，对启动性能有轻微影响，工程上通常无感。

## 动画分镜

时间轴上依次亮起 22（LTS）、24（Active LTS）、26（Current）三个节点；随后一个 .ts 文件被「剪刀」剪掉类型注解后直接滑入 V8 引擎；旁边 CI 流水线里 tsc 的「检查」灯仍然常亮；画面右侧两块 Bun 与 Deno 的牌子各自亮出兼容性标语；最后一块「AI 应用层」的霓虹灯牌点亮。

```steps
- title: 版本时间轴
  desc: 24 于 2025 年 10 月进入 Active LTS，26 为 Current，25 奇数版已停止维护
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="24" y1="90" x2="296" y2="90" stroke="#64748b"/><circle cx="60" cy="90" r="26" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="95" font-size="13">22</text><circle cx="160" cy="90" r="30" fill="#dcfce7" stroke="#16a34a"/><text x="146" y="95" font-size="14">24</text><text x="136" y="130" font-size="12">Active LTS</text><circle cx="260" cy="90" r="26" fill="#fef9c3" stroke="#eab308"/><text x="246" y="95" font-size="13">26</text><text x="234" y="130" font-size="12">Current</text><text x="30" y="40" font-size="12">选偶数 LTS 是新项目默认答案</text></svg>
- title: .ts 直接运行
  desc: type stripping 默认启用，node app.ts 剥掉类型后交给 V8 执行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="nl2" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#16a34a"/></marker></defs><rect x="16" y="62" width="86" height="56" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="30" y="86" font-size="13">app.ts</text><text x="30" y="104" font-size="12">带类型注解</text><rect x="210" y="62" width="94" height="56" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="224" y="86" font-size="13">V8 执行</text><text x="224" y="104" font-size="12">纯 JS</text><polygon points="130,80 160,90 130,100" fill="#16a34a"/><text x="118" y="132" font-size="12">剪刀：剥离类型</text><line x1="102" y1="90" x2="126" y2="90" stroke="#16a34a" marker-end="url(#nl2)"/></svg>
- title: 只剥不查
  desc: 剥离不是检查，类型错误运行时不会报，tsc 在 CI 中仍然必留
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="56" width="120" height="64" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="32" y="82" font-size="12">类型写错</text><text x="32" y="100" font-size="12">照常运行不报错</text><rect x="180" y="56" width="120" height="64" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="192" y="82" font-size="12">CI 里 tsc</text><text x="192" y="100" font-size="12">noEmit 检查</text><line x1="140" y1="88" x2="176" y2="88" stroke="#64748b"/><text x="86" y="150" font-size="12">运行时与检查职责分离</text></svg>
- title: 不可擦除语法
  desc: enum 与 namespace 属于需要转换的语法，要走实验转换模式或构建链
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="44" width="130" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="62" font-size="12">可擦除：注解、</text><text x="30" y="78" font-size="12">interface、type</text><rect x="20" y="100" width="130" height="40" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="30" y="118" font-size="12">不可擦除：enum、</text><text x="30" y="134" font-size="12">namespace</text><rect x="180" y="66" width="120" height="52" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="192" y="88" font-size="12">转换模式或打包器</text><text x="192" y="104" font-size="12">负责改写</text></svg>
- title: 生态与新岗位
  desc: Bun 与 Deno 转向兼容竞赛，AI 应用层让 Node 的 TS 生态更吃香
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="44" width="88" height="52" rx="8" fill="#fde68a" stroke="#d97706"/><text x="30" y="66" font-size="12">Bun</text><text x="30" y="84" font-size="12">bun.lock</text><rect x="116" y="44" width="88" height="52" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="128" y="66" font-size="12">Deno 2</text><text x="128" y="84" font-size="12">兼容 npm</text><rect x="216" y="44" width="90" height="52" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="228" y="66" font-size="12">Node 24</text><text x="228" y="84" font-size="12">原生 TS</text><rect x="80" y="118" width="160" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="92" y="136" font-size="12">AI 应用层：OpenAI SDK、</text><text x="92" y="152" font-size="12">LangChain.js、MCP</text></svg>
```

## 正文讲解

先把版本线捋清楚：Node 偶数版本走 LTS 路线，24 已于 2025 年 10 月进入 Active LTS，26 是当前 Current 线，25 奇数版已停止维护。截至 2026-09，新项目选 24 LTS 是默认答案。

更大的变化在语言层面：原生 TypeScript 支持自 22.18 与 23.6 起默认启用（type stripping），Node 24 将其推进到稳定候选。也就是说，node app.ts 可以直接运行——Node 加载时把源码里的类型注解、interface、type alias 这类「可擦除语法」剥掉，剩下的 JS 交给 V8 执行，不再需要先跑一遍编译。

但「能直接跑」不等于「不需要 tsc」。type stripping 只做删除、不做检查：类型写错运行时照常执行，没人报错。工程边界因此重新划分：运行时交给 Node；类型检查交给 CI 里的 tsc --noEmit；对外发布的 .d.ts 声明文件仍由 tsc 生成；打包、路径别名，以及 enum、namespace 这类需要改写输出的不可擦除语法，依旧归构建链或官方的实验转换模式管。

生态侧，Bun 与 Deno 的竞争已转向兼容竞赛：Bun 1.2 带来文本锁文件 bun.lock，Deno 2 直接兼容 npm 包与 node_modules，面试开始要求对比三大运行时。另一层新机会在 AI 应用层：OpenAI 官方 SDK、LangChain.js 与 MCP 的 TypeScript SDK 都把 Node 当一等公民，「会用 Node 调 LLM、做流式输出与 Agent 编排」正成为 Node 岗的新问法。

```quiz
- type: single
  question: 关于 Node 原生 TypeScript 支持（type stripping 默认启用后直接运行 .ts），下列说法正确的是？
  options:
    - Node 会在运行前完成与 tsc 等价的完整类型检查
    - 类型注解在加载时被剥除后按 JS 执行，类型错误不会被检查出来
    - .ts 文件仍必须先手动编译为 .js 才能被 Node 加载
    - enum 与 namespace 可以在任何模式下直接使用
  answer: 1
  explain: |-
    A 错：type stripping 只删除类型、不做校验，这是它与 tsc 的本质区别。
    B 对：剥离发生在加载阶段，产物按普通 JS 运行；类型正确性仍要靠 CI 中的 tsc。
    C 错：默认启用后 node app.ts 可直接运行，不再强制预编译。
    D 错：enum、namespace 属于不可擦除语法，需要实验转换模式或构建链处理。
- type: scenario
  scenario: |-
    团队把服务升级到 Node 24，有人提议「Node 能直接跑 TS 了，把 CI 里的 tsc 步骤和构建脚本全删掉」。但项目里还在用 enum 定义订单状态机，并用路径别名 @/utils 组织代码。
  question: 对这个提议的评价最准确的是？
  options:
    - 可以全删，Node 已完全替代 tsc 的全部能力
    - 不能全删：type stripping 不做类型检查，enum 与路径别名也需要构建链或转换模式支持，应保留 tsc 检查并保留必要的构建步骤
    - 只删构建脚本、保留 tsc，其余不用管
    - 应整体迁回 JavaScript，等生态成熟再迁回
  answer: 1
  explain: |-
    A 错：直接运行不等于类型安全，删掉检查会让类型错误重新流到线上。
    B 对：运行（Node）与检查（tsc）职责分离；enum、namespace 与别名仍需转换或打包，构建链不能一刀切。
    C 错：enum 与别名恰恰依赖构建步骤，只删脚本会直接跑不起来。
    D 错：方向倒退，问题只在于保留正确的构建边界，与语言选择无关。
- type: code
  question: 模拟 type stripping 的适用判断。snippets 是若干 TypeScript 声明字符串。规则：包含「enum 」或「namespace 」的声明属于不可擦除语法，仅靠类型剥离无法直接运行，记为 false；其余（类型注解、interface、type alias 等）均可擦除，记为 true。返回与输入等长的布尔数组。
  entry: canTypeStrip
  starter: |-
    function canTypeStrip(snippets) {
      // snippets 形如 ["const n: number = 1", "enum Color { Red }"]
      // 返回 [true, false] 形式的数组
    }
  tests:
    - input: [["const n: number = 1", "interface User { name: string }", "type ID = string"]]
      expect: [true, true, true]
      name: 常见可擦除语法全部通过
    - input: [["enum Color { Red }"]]
      expect: [false]
      name: 枚举需要转换
    - input: [["namespace Util { }", "let s: string = 'x'"]]
      expect: [false, true]
      name: 命名空间不可擦除注解可擦除
    - input: [[]]
      expect: []
      name: 空输入返回空数组
  solution: |-
    function canTypeStrip(snippets) {
      const out = [];
      for (let i = 0; i < snippets.length; i++) {
        const s = snippets[i];
        if (s.indexOf("enum ") !== -1 || s.indexOf("namespace ") !== -1) {
          out.push(false);
        } else {
          out.push(true);
        }
      }
      return out;
    }
  hint: 逐条检查字符串里是否包含 enum 或 namespace 关键字，注意关键字后带一个空格。
```
