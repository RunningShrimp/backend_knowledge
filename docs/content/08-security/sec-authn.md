---
id: sec-authn
title: 认证：Session 与 JWT
module: 08-安全与稳定性
level: L1
hot2026: false
oneLiner: 认证回答「你是谁」，Session 靠服务端记忆，JWT 靠签名自证
prerequisites: []
links:
  - id: sec-authz
    reason: 认证之后才是授权，先确认身份再谈权限
  - id: net-tls
    reason: 凭证在公网传输必须依赖 TLS 加密通道保护
interview:
  q: JWT 相比 Session 的优缺点？
  points: 无状态易扩展；但无法主动失效、令牌泄露风险大、载荷增大；适合短时效加刷新机制
sources:
  - name: 牛客网：Web开发必问 Cookie、Session 和 JWT
    url: https://www.nowcoder.com/discuss/911575941543911424
  - name: 掘金：既然 JWT 这么好，为什么大厂还在用 Session？
    url: https://juejin.cn/post/7599965904617881646
  - name: IETF RFC 7519：JSON Web Token (JWT)
    url: https://datatracker.ietf.org/doc/html/rfc7519
---

## 生活类比

去游乐园买票进场：检票员核对你的身份证（**认证**），给你戴上手环（**凭证**），之后玩每个项目只看手环。Session 像游乐园的会员系统——手环上只有一个编号，项目入口拿着编号查中心名单（服务端存状态）；JWT 像一枚盖章手环——姓名、等级直接印在环上，配一枚难以伪造的钢印（**签名**），任何项目入口自己验钢印即可。

类比成立之处：三者都是「验一次身份，之后反复出示凭证」。类比失效之处：现实手环丢了可以去服务台挂失作废，因为游乐园有中心登记处；而纯 JWT 方案里服务端不存状态，令牌一经签发，在过期前几乎无法远程作废——这正是 JWT 最受争议的地方。

## 动画分镜

画面左侧是用户浏览器，右侧是服务端。前两幕演示登录：提交账号密码、校验通过后下发凭证；中间两幕分成上下支线对比——上面是 Session ID 存入 Cookie 每次回传由服务端查表，下面是 JWT 自包含令牌由签名本地验证；最后一幕凭证到期，弹出重新登录提示。

```steps
- title: 用户登录
  desc: 用户在登录页提交账号与密码到服务端
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="104" y="32" font-size="14" fill="#334155">登录提交</text><rect x="20" y="70" width="70" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="38" y="95" font-size="13">用户</text><rect x="230" y="70" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="243" y="95" font-size="13">服务端</text><line x1="90" y1="90" x2="230" y2="90" stroke="#64748b"/><polygon points="230,90 220,85 220,95" fill="#64748b"/><text x="112" y="82" font-size="12">账号与密码</text></svg>
- title: 校验凭证
  desc: 服务端核对密码是否正确，确认你是谁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="55" width="90" height="66" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="134" y="80" font-size="12">查询账号</text><text x="134" y="100" font-size="12">比对密码</text><rect x="240" y="65" width="60" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="252" y="92" font-size="12">服务端</text><line x1="210" y1="88" x2="240" y2="88" stroke="#64748b"/></svg>
- title: 下发凭证
  desc: 校验通过后签发 Session ID 或 JWT 返回浏览器
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="70" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="38" y="95" font-size="13">用户</text><rect x="230" y="70" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="243" y="95" font-size="13">服务端</text><line x1="230" y1="90" x2="90" y2="90" stroke="#16a34a"/><polygon points="90,90 100,85 100,95" fill="#16a34a"/><text x="98" y="80" font-size="12">Session ID 或 JWT</text></svg>
- title: 携带凭证
  desc: 后续每次请求浏览器自动带上凭证，无需重复登录
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="70" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="38" y="85" font-size="13">用户</text><rect x="230" y="60" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="243" y="85" font-size="13">服务端</text><line x1="90" y1="75" x2="230" y2="75" stroke="#64748b"/><polygon points="230,75 220,70 220,80" fill="#64748b"/><text x="112" y="68" font-size="12">请求加凭证</text><line x1="230" y1="95" x2="90" y2="95" stroke="#94a3b8"/><polygon points="90,95 100,90 100,100" fill="#94a3b8"/><text x="118" y="112" font-size="12">返回数据</text></svg>
- title: 服务端验证
  desc: Session 查存储记录，JWT 本地验签并检查有效期
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="120" height="60" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="44" y="85" font-size="12">Session 查表</text><text x="44" y="105" font-size="12">JWT 本地验签</text><rect x="210" y="65" width="80" height="50" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="228" y="95" font-size="12">两种路线</text><line x1="150" y1="90" x2="210" y2="90" stroke="#64748b"/></svg>
- title: 凭证过期
  desc: 到期或登出后凭证失效，需重新登录或刷新令牌
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="90" r="32" fill="#fee2e2" stroke="#ef4444"/><text x="56" y="95" font-size="13">已过期</text><rect x="200" y="70" width="90" height="40" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="214" y="95" font-size="12">重新登录</text><line x1="112" y1="90" x2="200" y2="90" stroke="#64748b"/></svg>
```

## 正文讲解

你是否奇怪过：昨天登录过的网站，今天再打开竟然还是登录状态？HTTP（超文本传输协议）本身是无状态的——每个请求相互独立，服务端天生不记得你是谁。为了让「同一个浏览器的连续请求」被认出来，主流方案有两种。

**Session（会话）**：登录成功后，服务端在自己的存储（内存或 Redis）里建一条记录，把记录编号 Session ID 通过 Set-Cookie 下发给浏览器。此后浏览器每次请求自动带上编号，服务端拿编号查表，还原出「这是用户 1001」。状态在服务端，因此随时可以踢人下线；但多台服务器必须共享这份存储。

**JWT（JSON Web Token）**：登录成功后，服务端用密钥对一段含用户信息的 JSON 做**签名**，把「信息加签名」整体下发。之后请求带上令牌，服务端只需用密钥重新验签——内容没被改过、没过期，就放行。它不需要服务端存状态，天然适合分布式部署和跨服务调用；代价是签发后难以主动作废，且载荷随每个请求传输会让头部变大。

两者没有绝对优劣：强管控的后台系统常用 Session，开放接口与多端场景常用短时效 JWT 配合刷新令牌（Refresh Token），让风险窗口尽量小。

```quiz
- type: single
  question: 关于 Session 与 JWT 的区别，下列说法正确的是？
  options:
    - JWT 把用户状态存在服务端数据库中，每次请求都要查库
    - Session ID 本身不含用户信息，需要服务端存储才能还原登录状态
    - JWT 带了签名所以不需要设置有效期
    - Cookie 和 JWT 是同一种东西，可以互相替代
  answer: 1
  explain: |-
    选项 1 正确：Session ID 只是一个无意义的编号，真正的用户状态保存在服务端，靠查表还原身份。
    选项 0 错误：把状态存服务端、需要查库的是 Session 方案；JWT 的信息就在令牌里，验证时无需查存储。
    选项 2 错误：签名只能防篡改，不能代替有效期。没有过期时间的 JWT 一旦泄露就等于永久钥匙。
    选项 3 错误：Cookie 是浏览器端的存储与自动携带机制，JWT 是一种令牌格式。JWT 常被放进 Cookie 传输，两者是不同层面的概念。
- type: sort
  question: 请将 Session 登录的完整流程按正确顺序排列
  options:
    - 服务端根据 Session ID 查表确认登录状态
    - 用户提交账号与密码
    - 服务端校验密码并创建 Session 记录
    - 浏览器后续请求自动携带 Session ID
    - 服务端通过 Set-Cookie 下发 Session ID
  answer: [1, 2, 4, 3, 0]
  explain: |-
    正确顺序是提交密码、校验并建 Session、下发编号、后续携带、查表确认。
    第一步必然是用户提交凭证（下标 1），没有凭证就无从登录。
    第二步服务端校验通过后才创建 Session 记录（下标 2），记录不存在就没有编号可发。
    第三步把 Session ID 通过 Set-Cookie 写入浏览器（下标 4），这是后续请求能携带的前提。
    第四步浏览器在之后的请求里自动携带 Session ID（下标 3）。
    最后服务端拿编号查表还原身份（下标 0），确认后放行请求。
- type: judge
  question: JWT 的签名只能保证令牌内容没被篡改，并不能隐藏令牌内容，因此 JWT 的载荷里不应存放密码等敏感明文
  answer: true
  explain: |-
    正确。JWT 的三段结构中，载荷（Payload）只是 Base64Url 编码，任何人拿到令牌都能直接解码阅读，签名仅用于验证内容未被修改。
    所以敏感信息不应明文放进 JWT 载荷；传输保密靠 TLS 通道保证，需要隐藏内容则应改用 JWE 这类加密令牌，而不是普通 JWT。
```
