---
id: net-http-basics
title: HTTP 报文、方法与状态码
module: 01-计算机网络
level: L1
hot2026: false
oneLiner: 用统一格式的报文完成请求与响应，方法和状态码约定沟通的语义
prerequisites: [net-overview]
links:
  - id: net-overview
    reason: HTTP 是请求旅程中承载内容的协议
  - id: net-http-versions
    reason: 报文格式确定后，版本演进解决效率问题
  - id: sec-authn
    reason: 无状态的 HTTP 依赖 Cookie 与认证维持身份
interview:
  q: 常见 HTTP 方法与状态码有哪些？分别表示什么含义？
  points: GET 读、POST 交、PUT 替、DELETE 删；方法有幂等差异；2xx 成功；3xx 重定向；4xx 客户端错误；5xx 服务端错误；HTTP 无状态靠 Cookie 补充
sources:
  - name: RFC 9110：HTTP Semantics
    url: https://www.rfc-editor.org/rfc/rfc9110.html
  - name: 稀土掘金·计算机网络精选50道面试题
    url: https://juejin.cn/post/7005108837489311758
  - name: 牛客网·计算机网络超高频面试题和答案总结
    url: https://www.nowcoder.com/discuss/928201
---

## 生活类比

HTTP 报文像**外卖订单小票**。请求行是「堂食还是自提、点什么」，首部是你的备注（不要香菜、送到几号楼），正文是备注装不下的详细信息。响应则是取餐口的大屏：**200** 出餐了，**301/302** 换个窗口取，**404** 菜单上没这道菜，**500/502** 后厨出问题了。

类比成立之处：小票有固定格式，谁看得懂，对应 HTTP 报文的固定结构；显示屏的编号分类，对应状态码按类分组。类比失效之处：服务员其实记得你是谁，而 HTTP 是**无状态**的——每个请求都是陌生人，所以才需要 Cookie 这张「会员卡」帮服务器认人；另外小票不会告诉你后厨具体错在哪，HTTP 响应正文却可以带上详细错误信息。

## 动画分镜

画面以一张放大的小票为主角：上半部分是请求报文的分层色块（请求行、首部、空行、正文），下半部分是取餐大屏上依次亮起的四色状态码方块。方法分步用四个印章盖在 GET、POST、PUT、DELETE 上；Cookie 步骤给小票别上一张会员卡。

```steps
- title: 请求报文结构
  desc: 请求行、首部、空行、正文四段，格式全网统一
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="26" font-size="12">请求报文自上而下</text><rect x="20" y="38" width="280" height="30" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="32" y="58" font-size="12">请求行，GET /index.html HTTP/1.1</text><rect x="20" y="72" width="280" height="30" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="32" y="92" font-size="12">首部，Host、Accept 等</text><rect x="20" y="106" width="280" height="12" rx="2" fill="#f3f4f6" stroke="#9ca3af"/><text x="32" y="116" font-size="12">空行</text><rect x="20" y="124" width="280" height="30" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="32" y="144" font-size="12">正文，POST 提交的数据放这里</text></svg>
- title: 方法语义
  desc: GET 读数据、POST 提交、PUT 替换、DELETE 删除
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="35" width="130" height="30" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="40" y="55" font-size="12">GET 读取</text><rect x="170" y="35" width="130" height="30" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="186" y="55" font-size="12">POST 提交</text><rect x="20" y="80" width="130" height="30" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="46" y="100" font-size="12">PUT 替换</text><rect x="170" y="80" width="130" height="30" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="180" y="100" font-size="12">DELETE 删除</text><text x="60" y="150" font-size="12">方法是对资源做什么的约定</text></svg>
- title: 幂等性
  desc: 同一请求执行一次和多次，资源状态结果一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><circle cx="60" cy="90" r="16" fill="#dbeafe" stroke="#3b82f6"/><text x="48" y="95" font-size="12">客户端</text><rect x="240" y="70" width="60" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="248" y="95" font-size="12">资源</text><line x1="78" y1="74" x2="238" y2="74" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="78" y1="92" x2="238" y2="92" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><line x1="78" y1="110" x2="238" y2="110" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="90" y="52" font-size="12">GET 三次，结果都是同一份</text></svg>
- title: 状态码家族
  desc: 2xx 成功、3xx 跳转、4xx 客户端错、5xx 服务端错
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="35" width="130" height="28" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="34" y="54" font-size="12">2xx 成功，200 OK</text><rect x="170" y="35" width="130" height="28" rx="6" fill="#fef9c3" stroke="#eab308"/><text x="176" y="54" font-size="12">3xx 重定向，301 302</text><rect x="20" y="75" width="130" height="28" rx="6" fill="#ffedd5" stroke="#f97316"/><text x="30" y="94" font-size="12">4xx 客户端错，404</text><rect x="170" y="75" width="130" height="28" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="182" y="94" font-size="12">5xx 服务端错，500</text><text x="60" y="140" font-size="12">首位数字定大类，见码知因</text></svg>
- title: 响应报文结构
  desc: 状态行、首部、正文，正文携带返回的数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="26" font-size="12">响应报文自上而下</text><rect x="20" y="38" width="280" height="30" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="32" y="58" font-size="12">状态行，HTTP/1.1 200 OK</text><rect x="20" y="72" width="280" height="30" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="32" y="92" font-size="12">首部，Content-Type、Cache-Control 等</text><rect x="20" y="106" width="280" height="48" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="32" y="128" font-size="12">正文，HTML 或 JSON 数据</text></svg>
- title: 无状态与 Cookie
  desc: 请求间互不认识，靠 Cookie 带上身份维持会话
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><rect x="10" y="60" width="76" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="24" y="85" font-size="12">浏览器</text><rect x="240" y="60" width="70" height="40" rx="8" fill="#e5e7eb" stroke="#6b7280"/><text x="254" y="85" font-size="12">服务器</text><line x1="86" y1="72" x2="238" y2="72" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="100" y="64" font-size="12">请求带 Cookie 会话 ID</text><line x1="238" y1="94" x2="88" y2="94" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="104" y="114" font-size="12">认出你了，返回你的数据</text></svg>
```

## 正文讲解

HTTP（HyperText Transfer Protocol，超文本传输协议）是浏览器和服务器之间的「通用语言」，它的核心是一份**固定格式的报文**。

请求报文分四段：**请求行**写明方法、路径和协议版本，例如 GET /index.html HTTP/1.1；**首部**（Header）是键值对，说明主机、能接受的内容类型、携带的 Cookie 等；一个**空行**；之后是**正文**（Body），POST 提交的数据放在这里。响应报文结构对称，只是第一行换成状态行，如 HTTP/1.1 200 OK。

**方法**约定了动作的含义：GET 读取、POST 提交、PUT 整体替换、DELETE 删除。其中「幂等」是个高频考点：同一请求执行一次与执行多次，资源最终状态一致。GET、PUT、DELETE 是幂等的，POST 不是——下单接口连点三次可能生成三个订单，所以前端防重复提交、后端幂等设计都围绕这一点展开。

**状态码**首位数字定大类：2xx 成功；3xx 重定向，301 永久搬家、302 临时借道；4xx 是客户端的问题，400 参数错误、401 未登录、403 无权限、404 找不到；5xx 是服务端的问题，500 内部异常、502 网关后面的应用挂了。排查线上问题时，「先看状态码定方向」是最快的入口。

最后记住 HTTP 是**无状态**的：服务器默认不记得上一个请求是谁发的。登录态靠 Cookie 这张「会员卡」维系——首次响应种下会话 ID，之后每次请求自动带上，服务器凭它认人。

```quiz
- type: single
  question: 网关本身还活着，但它后面的应用进程崩溃了，用户最可能看到的状态码是？
  options:
    - 200
    - 301
    - 404
    - 502
  answer: 3
  explain: |-
    选项 3 正确：502 Bad Gateway 表示网关从上游应用收到了无效响应或根本连不上上游，应用进程崩溃正是典型场景。
    选项 0 错误：200 表示请求成功且有正常响应，应用都崩溃了不可能正常处理。
    选项 1 错误：301 是永久重定向，表示资源永久搬家，与后端崩溃无关。
    选项 2 错误：404 表示请求已经到达应用、但资源不存在；本题应用已崩溃，根本没有程序来回答「有没有这个资源」。
- type: multi
  question: 下列 HTTP 方法中，属于幂等方法的有哪些？
  options:
    - GET
    - POST
    - PUT
    - DELETE
  answer: [0, 2, 3]
  explain: |-
    选项 0 正确：GET 只读取数据不修改资源，执行多少次结果都一样，幂等。
    选项 1 错误：POST 每次提交通常都创建新资源或触发新动作，连点三次下单可能生成三个订单，不幂等。
    选项 2 正确：PUT 是按指定内容整体替换资源，替换一次和替换多次，资源最终都是同一内容，幂等。
    选项 3 正确：DELETE 删除指定资源，第一次删掉后再执行多次，资源依然保持「已删除」状态，幂等。
- type: judge
  question: HTTP 协议本身会记住每个用户之前请求过什么，所以登录态是协议自带的能力。
  answer: false
  explain: |-
    错误。HTTP 是无状态（Stateless）协议，服务器默认不记得任何历史请求。
    登录态是应用层在无状态之上补出来的能力：服务器响应时通过 Set-Cookie 种下会话标识，浏览器之后每次请求自动携带 Cookie，服务器凭标识查到用户身份。这正是 Session 与 JWT 等认证方案要解决的问题。
```
