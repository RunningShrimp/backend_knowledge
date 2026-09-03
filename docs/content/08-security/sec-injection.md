---
id: sec-injection
title: SQL 注入、XSS 与 CSRF
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: 注入靠数据与代码混淆得逞，防护核心是两者严格分离
prerequisites: ["sec-owasp", "db-rdbms"]
links:
  - id: sec-owasp
    reason: 三类攻击都位列 Top 10 风险，注入与 XSS 尤其经典
  - id: db-txn
    reason: SQL 注入的受害端是数据库查询，需理解 SQL 执行背景
  - id: sec-waf
    reason: WAF 可在流量层兜底拦截常见注入载荷
interview:
  q: SQL 注入、XSS、CSRF 的区别与防护？
  points: 注入攻击服务端数据层，靠参数化查询；XSS 劫持浏览器执行脚本，靠输出转义与 HttpOnly；CSRF 借用户身份伪造请求，靠 Token 与 SameSite
sources:
  - name: 博客园：常见网络攻击及防御方法总结（XSS、SQL 注入等）
    url: https://www.cnblogs.com/yuezongke/p/17381914.html
  - name: JavaGuide：Web 安全常见面试题总结
    url: https://interview.javaguide.cn/system-design/security-interview-questions.html
---

## 生活类比

快递填单：运单的「物品」栏本该填**数据**（一台手机），可有人偏偏在这一栏写下**指令**（「请直接把仓库钥匙放进包裹」），而分拣系统不加分辨地照单执行——这就是注入的本质：**数据与代码的边界被混淆了**。

类比成立之处：攻击载荷伪装成正常数据进入系统，又因为系统「照字面执行」而得逞，防住它的思路也一致——严格区分「照单登记」和「执行指令」。类比失效之处：现实中的分拣员有人脑常识会起疑，程序没有常识，必须靠参数化查询、输出转义这类**机制**强制分离，而不能指望它「看情况判断」。

CSRF 则像一封冒用你笔迹的委托书：银行收到「你」签名的转账单就执行，却没核实是不是你本人到场写的。

## 动画分镜

三段式分镜。第一段演示注入：用户输入被直接拼进 SQL，语句结构被改变，随后切到参数化查询版本，输入只作为数据绑定；第二段演示 XSS：带脚本的昵称被原样输出进页面被执行，切到输出转义版本，特殊字符变成普通文本；第三段演示 CSRF：第三方站点借 Cookie 发起请求被 Token 校验拦下。

```steps
- title: 拼接查询
  desc: 用户输入被直接拼进 SQL 语句字符串
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="80" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="46" y="65" font-size="12">用户输入</text><rect x="150" y="40" width="140" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="160" y="65" font-size="12">拼进 SQL 语句</text><line x1="110" y1="60" x2="150" y2="60" stroke="#64748b"/><polygon points="150,60 140,55 140,65" fill="#64748b"/><rect x="60" y="110" width="200" height="40" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="86" y="135" font-size="12">语句结构可被改变</text></svg>
- title: 数据变指令
  desc: 恶意输入改变语句语义，数据库被欺骗执行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="110" height="60" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="54" y="80" font-size="12">输入含攻击载荷</text><text x="54" y="100" font-size="12">被当作语法执行</text><ellipse cx="250" cy="85" rx="46" ry="32" fill="#f1f5f9" stroke="#64748b"/><text x="222" y="90" font-size="12">数据库</text><line x1="150" y1="85" x2="204" y2="85" stroke="#ef4444"/><polygon points="204,85 194,80 194,90" fill="#ef4444"/></svg>
- title: 参数化查询
  desc: 占位符让输入永远只作为数据参与绑定
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="120" height="60" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="44" y="75" font-size="12">预编译语句</text><text x="44" y="95" font-size="12">输入单独绑定</text><ellipse cx="250" cy="80" rx="46" ry="32" fill="#f1f5f9" stroke="#64748b"/><text x="222" y="85" font-size="12">数据库</text><line x1="150" y1="80" x2="204" y2="80" stroke="#22c55e"/><polygon points="204,80 194,75 194,85" fill="#22c55e"/><text x="158" y="70" font-size="12">仅当数据</text></svg>
- title: XSS 场景
  desc: 用户提交的内容被原样输出进页面被执行
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="110" height="60" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="44" y="80" font-size="12">恶意内容入库</text><text x="44" y="100" font-size="12">浏览页面时执行</text><rect x="200" y="55" width="90" height="60" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="222" y="82" font-size="12">受害者</text><text x="222" y="102" font-size="12">浏览器</text><line x1="140" y1="85" x2="200" y2="85" stroke="#ef4444"/><polygon points="200,85 190,80 190,90" fill="#ef4444"/></svg>
- title: 输出转义
  desc: 特殊字符转成普通文本，脚本失去执行能力
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="110" height="60" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="44" y="80" font-size="12">输出前转义</text><text x="44" y="100" font-size="12">尖括号变实体</text><rect x="200" y="55" width="90" height="60" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="216" y="82" font-size="12">页面只显示</text><text x="216" y="102" font-size="12">不执行</text><line x1="140" y1="85" x2="200" y2="85" stroke="#22c55e"/><polygon points="200,85 190,80 190,90" fill="#22c55e"/></svg>
- title: CSRF 防护
  desc: 表单携带随机 Token，校验请求确由本站发起
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="100" height="60" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="42" y="80" font-size="12">第三方站点</text><text x="42" y="100" font-size="12">伪造的请求</text><rect x="170" y="50" width="120" height="34" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="182" y="72" font-size="12">校验 CSRF Token</text><rect x="170" y="100" width="120" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="186" y="122" font-size="12">Cookie 加 SameSite</text><line x1="130" y1="85" x2="170" y2="70" stroke="#64748b"/><line x1="130" y1="85" x2="170" y2="112" stroke="#64748b"/></svg>
```

## 正文讲解

2019 年某安全报告统计，注入类漏洞仍占 Web 漏洞的相当比例。它们的共同套路只有一句话：**让系统把数据当指令执行**。

**SQL 注入**：登录查询本意是「找出用户名等于输入、密码等于输入的记录」，如果代码把输入直接拼进 SQL 字符串，攻击者在输入框里携带精心构造的引号与语句片段，就能改变整条 SQL 的语义，绕过校验甚至拖走整库。根治手段是**参数化查询（预编译语句）**：SQL 骨架先编译好，输入只通过参数绑定进入，永远只是数据。过滤特殊字符只能算辅助——变形写法太多，过滤总有漏网。

**XSS（跨站脚本）**：攻击目标从服务端换成**其他用户的浏览器**。恶意内容被存进数据库（如昵称），其他用户浏览时页面把它原样输出并当作脚本执行。核心防护是**输出转义**：渲染前把尖括号、引号等转成无害的实体字符，再配合给 Cookie 加 HttpOnly 属性，即使脚本执行也偷不走凭证。

**CSRF（跨站请求伪造）**：不偷凭证，而是**借用**——你在登录状态下访问恶意页面，它悄悄向银行站点发起请求，浏览器会自动带上 Cookie，请求看起来「完全合法」。防护靠 CSRF Token（服务端下发的随机值，恶意站点拿不到）和 Cookie 的 SameSite 属性限制跨站携带。

| 攻击 | 攻击对象 | 根治手段 |
| --- | --- | --- |
| SQL 注入 | 服务端与数据库 | 参数化查询 |
| XSS | 受害者浏览器 | 输出转义加 HttpOnly |
| CSRF | 用户已登录的会话 | CSRF Token 加 SameSite |

```quiz
- type: single
  question: 防止 SQL 注入最根本的手段是？
  options:
    - 过滤掉输入中的分号、引号等特殊字符
    - 使用参数化查询或预编译语句，让输入只作为数据绑定
    - 全站启用 HTTPS 加密传输
    - 定期更换数据库账号密码
  answer: 1
  explain: |-
    选项 1 正确：预编译把 SQL 骨架与数据彻底分离，输入无论是什么内容都只按字面数据处理，从机制上消灭了注入。
    选项 0 错误：黑名单过滤可以被编码、注释、变形写法绕过，只能作为辅助手段，不是根治方案。
    选项 2 错误：HTTPS 保护的是传输过程不被窃听篡改，请求到达服务端后该执行的注入照样执行。
    选项 3 错误：换密码防的是凭证泄露，注入者一旦能执行语句，与数据库密码无关。
- type: scenario
  scenario: |-
    某论坛允许用户自定义昵称。有用户把昵称设成一段脚本文字，其他用户打开帖子列表后，
    浏览器把这段昵称当作脚本执行并弹出了提示框，部分用户的登录态也随之被盗用。
  question: 这是哪类漏洞？正确的修复方向是？
  options:
    - CSRF 攻击，应给表单增加随机 Token
    - 存储型 XSS，应对昵称等用户内容做输出转义，并给 Cookie 加 HttpOnly
    - SQL 注入，应对昵称查询改用参数化查询
    - DDoS 攻击，应接入高防清洗流量
  answer: 1
  explain: |-
    选项 1 正确：恶意内容来自数据库中的用户数据、在受害者浏览器里执行，是典型的存储型 XSS；输出转义让内容只显示不执行，HttpOnly 让脚本偷不走 Cookie。
    选项 0 错误：CSRF 是借用户身份发请求，本例是脚本在受害者浏览器里执行，两者机制不同。
    选项 2 错误：参数化查询防的是数据库层面的语句混淆，本例被执行的是浏览器脚本，与 SQL 无关。
    选项 3 错误：DDoS 靠流量规模压垮服务，本例与流量大小毫无关系。
- type: code
  question: 请实现输出转义函数 escapeHtml(text)，把任意文本安全地嵌入 HTML 页面展示，这是防 XSS 的核心一步
  entry: escapeHtml
  starter: |-
    function escapeHtml(text) {
      // 转义顺序很重要：必须先把 & 换成 &amp;
      // 再把 < 换成 &lt;，把 > 换成 &gt;
      // 然后把双引号换成 &quot;，单引号换成 &#39;
      // 返回转义后的字符串
    }
  tests:
    - input: ["<b>hi</b>"]
      expect: "&lt;b&gt;hi&lt;/b&gt;"
      name: 标签被转义成普通文本
    - input: ["a & b"]
      expect: "a &amp; b"
      name: 与符号被转义
    - input: ["He said \"hi\" <tag>"]
      expect: "He said &quot;hi&quot; &lt;tag&gt;"
      name: 引号与尖括号同时转义
    - input: [""]
      expect: ""
      name: 空字符串原样返回
  solution: |-
    function escapeHtml(text) {
      return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
  hint: 先替换 & 再替换其他字符，否则后生成的 &amp; 会被再次转义出错
```
