---
id: sec-owasp
title: OWASP Top 10 全景
module: 08-安全与稳定性
level: L1
hot2026: false
oneLiner: OWASP Top 10 是业界公认的最常见 Web 安全风险清单
prerequisites: []
links:
  - id: sec-injection
    reason: 注入类攻击是清单中最经典的风险，值得单独展开
  - id: sec-waf
    reason: WAF 是对抗清单风险的通用外围屏障
  - id: net-http-basics
    reason: 看懂 HTTP 请求结构是理解各类 Web 风险的前提
interview:
  q: 说出几类你熟悉的 OWASP Top 10 风险及对应防护？
  points: 失效的访问控制、加密失败、注入、不安全设计、安全配置错误等；防护分别对应权限校验、加密存储、参数化查询、威胁建模与基线加固
sources:
  - name: OWASP Top 10:2025 官方 Introduction
    url: https://owasp.org/Top10/2025/0x00_2025-Introduction/
  - name: OWASP Top 10:2025 主页
    url: https://owasp.org/Top10/2025/
  - name: CSDN：OWASP Top 10 2025 最新版解读
    url: https://blog.csdn.net/SwTesting/article/details/155574812
---

## 生活类比

OWASP Top 10 像医院发布的「十大常见病清单」：不是要把所有病列全，而是统计出最高发、危害最大的健康问题，提醒大家按优先级去预防——先防心脑血管，再防感冒。

类比成立之处：两者都来自大量真实案例的统计，都是「高频优先」的风险意识工具，按清单逐项预防的性价比远高于漫无目的地担心。类比失效之处：体检清单对应的病症相对稳定，而攻击手法持续演化，OWASP 清单每隔几年会大幅改版；而且通过了清单自查不代表百毒不侵，清单之外的新型风险依然存在。

## 动画分镜

镜头从海量真实漏洞样本开始，汇聚、排序成一张榜单；随后镜头切到一个开发团队，对照榜单逐行检查自家系统，命中项被标红；最后每一项旁边浮现对应的防护手段卡片，榜单从「风险」变成「行动清单」。

```steps
- title: 收集数据
  desc: 汇总业界真实漏洞报告与攻击样本数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="60" r="18" fill="#f1f5f9" stroke="#64748b"/><text x="44" y="65" font-size="12">报告A</text><circle cx="60" cy="120" r="18" fill="#f1f5f9" stroke="#64748b"/><text x="44" y="125" font-size="12">报告B</text><circle cx="150" cy="90" r="26" fill="#dbeafe" stroke="#3b82f6"/><text x="132" y="95" font-size="12">漏洞库</text><line x1="78" y1="62" x2="126" y2="80" stroke="#64748b"/><line x1="78" y1="118" x2="126" y2="100" stroke="#64748b"/></svg>
- title: 排序成榜
  desc: 按发生频率与危害程度排出十大风险
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="30" width="180" height="22" rx="4" fill="#fee2e2" stroke="#ef4444"/><text x="50" y="46" font-size="12">1 失效的访问控制</text><rect x="40" y="60" width="150" height="22" rx="4" fill="#fef9c3" stroke="#eab308"/><text x="50" y="76" font-size="12">2 加密失败</text><rect x="40" y="90" width="130" height="22" rx="4" fill="#fef9c3" stroke="#eab308"/><text x="50" y="106" font-size="12">3 注入</text><rect x="40" y="120" width="110" height="22" rx="4" fill="#f1f5f9" stroke="#64748b"/><text x="50" y="136" font-size="12">4 及其余</text></svg>
- title: 对照自查
  desc: 团队逐项检查自家系统是否命中风险
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="150" height="100" rx="8" fill="#f8fafc" stroke="#64748b"/><text x="56" y="66" font-size="12">访问控制 待查</text><text x="56" y="92" font-size="12">密码存储 待查</text><text x="56" y="118" font-size="12">SQL 拼接 待查</text><rect x="220" y="60" width="70" height="50" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="232" y="90" font-size="12">自查</text><line x1="190" y1="90" x2="220" y2="88" stroke="#64748b"/></svg>
- title: 针对加固
  desc: 每类命中风险落实对应的防护手段
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="40" width="110" height="36" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="56" y="63" font-size="12">明文存密码</text><rect x="180" y="40" width="110" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="190" y="63" font-size="12">加盐慢哈希</text><rect x="40" y="100" width="110" height="36" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="56" y="123" font-size="12">SQL 直接拼接</text><rect x="180" y="100" width="110" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="190" y="123" font-size="12">参数化查询</text></svg>
- title: 持续更新
  desc: 清单定期改版，防御体系随之重新对齐
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="60" width="90" height="50" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="66" y="90" font-size="12">旧版榜单</text><line x1="150" y1="85" x2="200" y2="85" stroke="#64748b"/><polygon points="200,85 190,80 190,90" fill="#64748b"/><rect x="200" y="60" width="90" height="50" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="216" y="90" font-size="12">新版榜单</text></svg>
```

## 正文讲解

新接手一个系统的后端同学最怕被问「我们安全上还有哪些坑」。凭感觉排查像大海捞针，而 OWASP（Open Worldwide Application Security Project，开放全球应用安全项目）Top 10 提供了一张业界公认的「高频风险地图」：它每隔几年基于大量真实漏洞数据更新一次，列出当前最常见、危害最大的十类 Web 应用安全风险。

理解榜单只需抓住几类代表。**失效的访问控制**常年排第一：没校验权限就放行操作，比如把订单号改一下就能看到别人的订单（越权）。**加密失败**：该加密的数据没加密，如明文存密码、明文传敏感信息。**注入**：用户输入被当成代码执行，如 SQL 注入。**安全配置错误**：默认口令没改、调试接口暴露在公网。**使用含已知漏洞的组件**：引的开源库有洞却长期不升级。

Top 10 的正确用法不是背下来，而是当作**自查清单与防御优先级**：上线前逐项对照——权限有没有集中校验？密码怎么存的？查询是不是参数化的？配置有没有收敛？依赖有没有扫描？它不能覆盖全部风险，但能以极低成本挡住绝大多数常见攻击，这也是它成为行业标准参考的原因。

**截至 2026-09**，标准答案需要按新版清单更新：OWASP Top 10:2025 已于 2025 年 11 月正式发布，重要变化有三处——新增 **A03「软件供应链失效」（Software Supply Chain Failures）**并直接升至第 3 位，对应 npm 投毒等依赖攻击的高发；新增 **A10「异常条件处理不当」（Mishandling of Exceptional Conditions）**，提醒开发者认真处理报错与异常路径；**SSRF（服务端请求伪造）不再单列，并入 A01「失效的访问控制」**。面试中引用 Top 10 时，应先说明自己依据的是 2025 版清单。

```quiz
- type: multi
  question: 下列哪些属于 OWASP Top 10 关注的风险类别？
  options:
    - 注入类风险，如用户输入被拼进 SQL 执行
    - 加密失败，如密码明文存储、敏感数据未加密传输
    - 代码注释写得不够规范，影响可读性
    - 失效的访问控制，如修改订单号即可查看他人订单
  answer: [0, 1, 3]
  explain: |-
    选项 0 正确：注入长期位居榜单前列，指数据与指令混淆导致恶意输入被执行。
    选项 1 正确：加密失败关注该保护的数据没被保护，密码明文存储是典型例子。
    选项 2 错误：注释规范属于代码质量问题，不构成安全风险类别，与 Top 10 无关。
    选项 3 正确：失效的访问控制近年常年排名第一，横向越权查看他人数据是其典型形态。
- type: single
  question: 关于 OWASP Top 10 的定位，理解正确的是？
  options:
    - 它是各国强制执行的法律标准，违反即违法
    - 它按发生频率与危害整理常见 Web 安全风险，用于指导防御优先级
    - 通过 Top 10 自查后，就不再需要渗透测试与代码审计
    - 它只针对某一种编程语言或框架有效
  answer: 1
  explain: |-
    选项 1 正确：Top 10 是行业参考清单，核心价值是按统计数据给出「先防什么」的优先级。
    选项 0 错误：它是行业自律组织发布的参考文档，不是法规；不过等保等合规体系常参考它。
    选项 2 错误：清单覆盖不了全部风险，渗透测试、代码审计、依赖扫描等仍是必要补充。
    选项 3 错误：榜单描述的是与语言无关的风险类别，任何技术栈的 Web 应用都适用。
```
