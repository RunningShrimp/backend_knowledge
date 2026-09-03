---
id: sec-encrypt
title: 对称与非对称加密
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: 对称快但密钥难分发，非对称解分发却慢，TLS 取两者之长
prerequisites: ["sec-hash"]
links:
  - id: sec-hash
    reason: 先分清哈希不可逆与加密可逆的边界
  - id: net-tls
    reason: HTTPS 的 TLS 握手正是混合加密的工程落地
  - id: sec-secrets
    reason: 加密强度最终取决于密钥本身如何保管
interview:
  q: 对称与非对称加密的区别，HTTPS 如何结合两者？
  points: 对称同一密钥加解密、速度快；非对称公钥加密私钥解密、解决密钥分发；TLS 用非对称完成身份认证与协商，再用对称密钥加密业务数据
sources:
  - name: 掘金：高频八股——SSL/TLS 的握手过程
    url: https://juejin.cn/post/7477133262424195072
  - name: 博客园：HTTPS、TLS 与加密体系面试总结
    url: https://www.cnblogs.com/yifeng-coding/p/17031677.html
  - name: CSDN：对称加密、非对称加密与数字签名
    url: https://blog.csdn.net/JMW1407/article/details/107550256
---

## 生活类比

**对称加密**像同一把钥匙既能锁箱也能开箱：快，但钥匙怎么安全寄给对方是个死结——寄钥匙的路上被截走，箱子就白锁了。**非对称加密**像一把挂锁：把打开的挂锁（**公钥**）随便寄给任何人，对方锁上箱子寄回，只有你口袋里那把钥匙（**私钥**）能打开；公钥被别人看到毫无关系。

类比成立之处：准确刻画了「密钥分发」这一核心矛盾——对称难在送钥匙，非对称公钥公开也没关系。类比失效之处：挂锁难以表达反向用法——用私钥「签名」、公钥人人可验，这正是数字证书的基础；也体现不出非对称运算比对称慢几个数量级，因此现实从不拿它加密大文件。

## 动画分镜

分两条支线讲述。第一条：两把「加密机」对相同密钥的对称加密往返，中途插入「钥匙如何寄出」的难题画面；第二条：服务器公布公钥锁、数据上锁回传、私钥开启的过程。最后两条支线合流为 TLS 混合方案：非对称护送对称密钥，对称密钥加密全部业务数据，配握手时序图。

```steps
- title: 对称加密
  desc: 同一把密钥加密解密，速度极快
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="110" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="52" y="77" font-size="12">明文进</text><rect x="180" y="50" width="110" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="202" y="77" font-size="12">明文出</text><circle cx="160" cy="72" r="20" fill="#fef9c3" stroke="#eab308"/><text x="146" y="77" font-size="12">密钥K</text><line x1="140" y1="72" x2="180" y2="72" stroke="#64748b"/><text x="90" y="130" font-size="12">同一把密钥加解密</text></svg>
- title: 分发难题
  desc: 密钥如何安全送到对方手里成为死结
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="70" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="38" y="90" font-size="13">发送方</text><rect x="230" y="65" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="248" y="90" font-size="13">接收方</text><line x1="90" y1="85" x2="230" y2="85" stroke="#ef4444"/><text x="106" y="76" font-size="12">密钥传输途中可被截获</text><circle cx="160" cy="130" r="16" fill="#fee2e2" stroke="#ef4444"/><text x="146" y="135" font-size="12">窃听</text></svg>
- title: 非对称加密
  desc: 公钥加密的数据只能用配对私钥解开
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="38" y="87" font-size="13">发送方</text><rect x="220" y="60" width="80" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="238" y="82" font-size="13">接收方</text><rect x="222" y="112" width="76" height="24" rx="6" fill="#fef9c3" stroke="#eab308"/><text x="230" y="128" font-size="12">私钥自己留</text><line x1="100" y1="82" x2="220" y2="82" stroke="#22c55e"/><polygon points="220,82 210,77 210,87" fill="#22c55e"/><text x="112" y="72" font-size="12">用公钥加密</text></svg>
- title: 混合方案
  desc: 非对称护送会话密钥，对称加密业务数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="36" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="42" y="63" font-size="12">非对称送密钥</text><rect x="170" y="40" width="120" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="182" y="63" font-size="12">对称加密大数据</text><rect x="80" y="104" width="160" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="96" y="129" font-size="12">各取所长的混合加密</text><line x1="90" y1="76" x2="130" y2="104" stroke="#64748b"/><line x1="230" y1="76" x2="190" y2="104" stroke="#64748b"/></svg>
- title: TLS 落地
  desc: HTTPS 每次连接握手协商出对称会话密钥
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="70" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="38" y="90" font-size="13">浏览器</text><rect x="230" y="65" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="243" y="90" font-size="13">服务端</text><line x1="90" y1="75" x2="230" y2="75" stroke="#64748b"/><text x="104" y="68" font-size="12">握手协商</text><line x1="230" y1="98" x2="90" y2="98" stroke="#16a34a"/><text x="112" y="114" font-size="12">会话密钥加密通信</text></svg>
```

## 正文讲解

假设你要给异地同事传一份机密文件。用对称加密（Symmetric Encryption，如 AES）加密很快，但卡在第一步：**密钥怎么给他**？走网络传，密钥本身可能被窃听；当面送一次可以，可互联网上与陌生网站通信根本没有「当面」的机会。这就是密钥分发问题。

非对称加密（Asymmetric Encryption，如 RSA）绕开了它：一方生成**公钥与私钥**配对，公钥公开分发，私钥绝不外传。任何人用公钥加密的数据，只有私钥能解。但非对称运算比对称慢成百上千倍，拿它加密大文件或全部流量，性能不可接受。

工程上的答案是**混合加密**，TLS（HTTPS 的安全层）就是范本：握手阶段用非对称方式完成两件事——验证服务器身份（证书）并协商出一个一次性的对称**会话密钥**；此后所有业务数据都用这个对称密钥加密，兼顾安全与性能。每次连接的会话密钥都不同，即使某一次泄露也不影响历史与未来的会话。

最后划一条边界：加密是**可逆**的，靠密钥还原；哈希是**不可逆**的，用于校验而不是保密。密码存储用哈希加盐，数据传输用加密，不要混用。

```quiz
- type: single
  question: 关于非对称加密，下列说法正确的是？
  options:
    - 用公钥加密的数据，只能用配对的私钥解开
    - 公钥必须严格保密，泄露后系统即告失守
    - 非对称加密比对称加密更快，适合加密大文件
    - 有了非对称加密就不再需要 TLS 证书体系
  answer: 0
  explain: |-
    选项 0 正确：公私钥数学上配对，公钥加密的内容只有持有私钥的一方能解，这正是密钥分发问题的解法。
    选项 1 错误：需要保密的是私钥，公钥本来就设计为公开分发，公钥泄露不影响安全性。
    选项 2 错误：非对称运算远慢于对称加密，所以只用于协商密钥与签名，大流量数据交给对称加密。
    选项 3 错误：证书体系负责把公钥与真实身份绑定，否则攻击者可以伪造公钥冒充对方，即中间人攻击。
- type: scenario
  scenario: |-
    A 团队需要给 B 团队传输一个 2GB 的加密文件。直接用非对称加密整份文件太慢；
    想用对称加密，但对称密钥通过网络发给对方又怕被窃听。
  question: 下列做法最合理的是？
  options:
    - 放弃加密直接传输，速度优先
    - 用 B 已公布的公钥加密对称密钥发给 B，之后用该对称密钥加密文件传输
    - 把对称密钥拆成两半，分两次发送就不会被窃听
    - 让 B 把私钥发过来，用私钥加密文件后传输
  answer: 1
  explain: |-
    选项 1 正确：这正是 TLS 的混合加密思路——非对称解决密钥分发，对称承担大流量加密，各取所长。
    选项 0 错误：机密文件明文传输等于裸奔，与需求直接冲突。
    选项 2 错误：拆开发送毫无密码学意义，窃听者把两段拼起来即可，安全性不增反降。
    选项 3 错误：私钥绝不能外发；而且用私钥加密公钥可解，任何拿到公钥的人都能解密，方向完全错了。
- type: code
  question: 请实现凯撒移位函数 caesar(text, shift)，把字母按 shift 位循环后移（它是最古老的对称替换加密思想）。只移动英文字母并保持大小写，其他字符原样保留，shift 可能为负数或超过 26
  entry: caesar
  starter: |-
    function caesar(text, shift) {
      // 提示：先把 shift 折算到 0 到 25 之间（注意负数）
      // 小写字母在 a 到 z 间循环后移，大写字母在 A 到 Z 间循环后移
      // 非字母字符直接拼入结果
    }
  tests:
    - input: ["abc", 1]
      expect: "bcd"
      name: 小写字母后移一位
    - input: ["xyz", 3]
      expect: "abc"
      name: 循环回绕到开头
    - input: ["Hello, World!", 5]
      expect: "Mjqqt, Btwqi!"
      name: 大小写与符号混合处理
    - input: ["bcd", -1]
      expect: "abc"
      name: 负数移位等价于前移
    - input: ["abc", 0]
      expect: "abc"
      name: 零移位原样返回
  solution: |-
    function caesar(text, shift) {
      const lower = "abcdefghijklmnopqrstuvwxyz";
      const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      const s = ((shift % 26) + 26) % 26;
      let out = "";
      for (const ch of text) {
        const li = lower.indexOf(ch);
        if (li >= 0) { out += lower[(li + s) % 26]; continue; }
        const ui = upper.indexOf(ch);
        if (ui >= 0) { out += upper[(ui + s) % 26]; continue; }
        out += ch;
      }
      return out;
    }
  hint: 负数与超界移位统一用 ((shift % 26) + 26) % 26 折算，再按索引取模实现回绕
```
