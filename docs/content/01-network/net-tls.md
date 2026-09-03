---
id: net-tls
title: HTTPS 与 TLS 握手
module: 01-计算机网络
level: L2
hot2026: false
oneLiner: TLS 在 TCP 之上先验身份、商定对称密钥，再全程加密通信
prerequisites: [net-http-basics, net-tcp-handshake]
links:
  - id: net-http-basics
    reason: HTTPS 就是 TLS 包裹下的 HTTP
  - id: net-tcp-handshake
    reason: TLS 握手发生在 TCP 握手之后
  - id: sec-authn
    reason: 加密能力是登录认证体系的安全地基
interview:
  q: HTTPS 建立连接的过程是怎样的？证书起什么作用？
  points: TCP 握手后进行 TLS 握手；ClientHello 与 ServerHello 交换随机数与加密套件；证书链验证服务器身份防冒充；通过密钥交换算出对称会话密钥；之后用对称加密通信，实现防窃听、防篡改、防冒充
sources:
  - name: 牛客网·计算机网络超高频面试题和答案总结
    url: https://www.nowcoder.com/discuss/928201
  - name: 稀土掘金·滴滴网络编程专项面经
    url: https://juejin.cn/post/7676694450111660041
  - name: Let's Encrypt·即将推出的功能
    url: https://letsencrypt.org/zh-cn/upcoming-features/
---

## 生活类比

HTTPS 像**酒店前台取保管箱**。你先确认前台墙上挂着的是公安颁发的「正规酒店」牌照（CA 证书验证），而不是隔壁骗子挂的手写招牌；确认后你们当着一屋子的摄像头，公开商量出一把只有你俩知道的临时柜子密码（密钥协商——公开的部分推不出密码本身）；之后所有对话都写进柜子传递（对称加密通信）。

类比成立之处：先验「身份」再传「秘密」的顺序、以及「公开协商出私密密钥」这两个关键点都对应 TLS 的设计。失效之处：现实中密码一经说出就可能被记住，而 TLS 的密钥协商妙在**双方从未把密钥本身发上网络**；此外 TLS 的证书可以吊销、有有效期，比一块铁牌子可控得多。

## 动画分镜

沿用双生命线时序图：先以三个灰色小箭头快速闪过 TCP 握手；随后蓝色 ClientHello、绿色携带证书的 ServerHello 相继出发；证书旁展开「根 CA 到中间 CA 到网站证书」的链条供检查；两侧各出现一个计算框，用两个随机数加预主密钥推出同一个钥匙图形；最后双向密文信封往来。

```steps
- title: TCP 先建连
  desc: TLS 运行在 TCP 之上，先完成三次握手
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="165" stroke="#888"/><line x1="260" y1="35" x2="260" y2="165" stroke="#888"/><line x1="70" y1="55" x2="260" y2="55" stroke="#d1d5db" stroke-width="2"/><text x="140" y="48" font-size="12">SYN</text><line x1="260" y1="75" x2="70" y2="75" stroke="#d1d5db" stroke-width="2"/><text x="130" y="68" font-size="12">SYN+ACK</text><line x1="70" y1="95" x2="260" y2="95" stroke="#d1d5db" stroke-width="2"/><text x="145" y="88" font-size="12">ACK</text><text x="86" y="130" font-size="12">通道打通后开始 TLS 握手</text></svg>
- title: ClientHello
  desc: 客户端带上随机数与支持的加密套件发起协商
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker></defs><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="165" stroke="#888"/><line x1="260" y1="35" x2="260" y2="165" stroke="#888"/><rect x="92" y="58" width="120" height="32" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="100" y="79" font-size="12">随机数加套件列表</text><line x1="70" y1="74" x2="256" y2="74" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><text x="86" y="45" font-size="12">ClientHello</text></svg>
- title: 证书送达
  desc: 服务器回随机数，并出示域名证书与公钥
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="165" stroke="#888"/><line x1="260" y1="35" x2="260" y2="165" stroke="#888"/><rect x="86" y="52" width="118" height="34" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="94" y="73" font-size="12">随机数与证书</text><line x1="260" y1="70" x2="74" y2="70" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/><text x="96" y="40" font-size="12">ServerHello</text></svg>
- title: 验证证书
  desc: 校验签发链、域名与有效期，确认对方身份
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="260" height="26" rx="4" fill="#fee2e2" stroke="#ef4444"/><text x="86" y="58" font-size="12">根 CA，系统内置信任</text><rect x="30" y="76" width="260" height="26" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="70" y="94" font-size="12">中间 CA，被根 CA 签发</text><rect x="30" y="112" width="260" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="46" y="130" font-size="12">网站证书，域名匹配且未过期</text><text x="46" y="162" font-size="12">链条逐级验证通过，身份可信</text></svg>
- title: 协商密钥
  desc: 交换密钥材料，双方各自算出同一个会话密钥
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="55" width="86" height="46" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="32" y="82" font-size="12">客户端计算</text><rect x="214" y="55" width="86" height="46" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="226" y="82" font-size="12">服务器计算</text><circle cx="160" cy="120" r="18" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="140" y="160" font-size="12">同一个会话密钥</text><line x1="100" y1="90" x2="146" y2="112" stroke="#f59e0b" stroke-width="2"/><line x1="220" y1="90" x2="174" y2="112" stroke="#f59e0b" stroke-width="2"/></svg>
- title: 加密通信
  desc: 之后所有 HTTP 报文用会话密钥对称加密传输
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#3b82f6"/></marker><marker id="b" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><text x="20" y="25" font-size="12">客户端</text><text x="250" y="25" font-size="12">服务器</text><line x1="70" y1="35" x2="70" y2="165" stroke="#888"/><line x1="260" y1="35" x2="260" y2="165" stroke="#888"/><rect x="110" y="55" width="70" height="26" rx="4" fill="#e0e7ff" stroke="#3b82f6"/><text x="118" y="73" font-size="12">密文请求</text><line x1="70" y1="68" x2="256" y2="68" stroke="#3b82f6" stroke-width="2" marker-end="url(#a)"/><rect x="116" y="100" width="70" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="122" y="118" font-size="12">密文响应</text><line x1="260" y1="113" x2="74" y2="113" stroke="#10b981" stroke-width="2" marker-end="url(#b)"/></svg>
```

## 正文讲解

HTTP 明文传输，同一 WiFi 下的任何人都能看你的请求、甚至改写响应插广告。HTTPS = HTTP + **TLS**（Transport Layer Security，传输层安全协议），解决三件事：**防窃听**（加密）、**防篡改**（完整性校验）、**防冒充**（身份认证）。

流程建立在 TCP 握手之后。以经典的 TLS 1.2 为例：客户端发 **ClientHello**，携带随机数与支持的加密套件；服务器回 **ServerHello** 与**证书**（Certificate）。客户端验证证书：用系统内置的根 CA 公钥逐级验签「根 CA → 中间 CA → 网站证书」的链条，检查域名是否匹配、是否过期、是否被吊销——这一步是**防冒充**的核心，没有它，中间人可以出示自己的假证书冒充任何网站。验证通过后双方交换密钥材料（如预主密钥），结合两个随机数，**各自独立算出同一个会话密钥**。密钥本身从不上网络，抓包者也推不出来。此后所有 HTTP 报文用这把**对称密钥**加密传输，并附带消息认证码保证不被篡改。

一个经典设计值得体会：证书和密钥交换用**非对称加密**（公钥人人可得、私钥只有服务器有），数据传输用**对称加密**（快）。前者解决「怎么把信任建立起来」，后者解决「怎么高效地加密海量数据」，各取所长。

代价也要清楚：TLS 握手多消耗一至两个往返，加解密消耗 CPU；TLS 1.3 把握手压缩到 1-RTT（复用会话时 0-RTT），QUIC 更是把它内置进建连过程——这是后文 UDP 与 QUIC 一课的伏笔。

截至 2026-09 还有一条行业新规：CA/B 论坛已收紧证书有效期上限——2026 年 3 月起为 200 天，后续还将缩至 47 天，证书的签发与续期靠 ACME 自动化完成已成刚需，详见「证书有效期缩短与 ACME 自动化」一课。

```quiz
- type: single
  question: 浏览器在 TLS 握手中验证服务器证书，目的是什么？
  options:
    - 确认服务器身份真实、公钥可信，防止中间人冒充
    - 确认网页排版是否美观
    - 确认服务器带宽是否充足
    - 确认访问网站的用户是不是真人
  answer: 0
  explain: |-
    选项 0 正确：证书由 CA 逐级签发，把「域名属于这台服务器」这件事用可信链条背书；验证通过后，后续密钥交换所依赖的公钥才值得信任，中间人拿不出合法证书就会露馅。
    选项 1 错误：证书验证的是身份与域名归属，与页面内容美不美观毫无关系。
    选项 2 错误：证书不携带任何带宽信息。
    选项 3 错误：确认真人属于人机验证（验证码等）的范畴，方向正好相反——TLS 是服务器向用户自证身份。
- type: scenario
  scenario: |-
    用户在咖啡馆公共 WiFi 下访问某 HTTP 站点时，页面里被插入了明显不属于原站的广告横幅。
    换到访问同站的 HTTPS 版本后，广告消失。
  question: 对该现象的解释，下列哪个最准确？
  options:
    - 明文 HTTP 内容可被链路中间设备窃听篡改，HTTPS 的加密与完整性校验能同时防住这两点
    - 说明 WiFi 密码输错了
    - 说明浏览器版本太低，必须升级系统才能上网
    - 说明 HTTP 速度太快所以被攻击，改慢一点就安全
  answer: 0
  explain: |-
    选项 0 正确：HTTP 明文在无线链路上传输，同一网络内的中间设备可以读取并改写页面；HTTPS 全程密文且带完整性校验，篡改会导致校验失败、连接中断，广告插不进来。
    选项 1 错误：密码错误就连不上 WiFi，根本不会出现「能上网但被插广告」的现象。
    选项 2 错误：现代浏览器都能正常访问 HTTP 与 HTTPS，这属于链路层篡改问题，与版本无关。
    选项 3 错误：安全性与传输速度无关；HTTPS 增加了握手与加解密开销，通常比 HTTP 略慢，却安全得多。
- type: code
  question: 请实现一个演示对称加密的异或加密函数，规则见注释。
  entry: xorCipher
  starter: |-
    // text 是待处理的字符串，key 是密钥字符串
    // 逐字符处理，第 i 个字符与 key 的第 i 取 key 长度的余数位置字符做异或
    // 返回每个字符异或后的字符码组成的数组
    // 对称性演示，对同一份结果用相同密钥再异或一次即可还原
    function xorCipher(text, key) {
      // 在这里实现
    }
  tests:
    - input: ["ab", "k"]
      expect: [10, 9]
      name: 单字符密钥
    - input: ["hi", "ab"]
      expect: [9, 11]
      name: 双字符密钥
    - input: ["", "k"]
      expect: []
      name: 空字符串
    - input: ["abcd", "ab"]
      expect: [0, 0, 2, 6]
      name: 密钥循环使用
  solution: |-
    function xorCipher(text, key) {
      const out = [];
      for (let i = 0; i < text.length; i++) {
        const k = key.charCodeAt(i % key.length);
        out.push(text.charCodeAt(i) ^ k);
      }
      return out;
    }
  hint: 用 charCodeAt 取字符码，下标对密钥长度取余实现循环，push 结果到数组
```
