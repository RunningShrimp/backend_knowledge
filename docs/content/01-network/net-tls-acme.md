---
id: net-tls-acme
title: 证书有效期缩短与 ACME 自动化
module: 01-计算机网络
level: L2
hot2026: true
oneLiner: 证书有效期进入缩短通道，ACME 自动签发续期成运维刚需
prerequisites: [net-tls]
links:
  - id: net-tls
    reason: ACME 自动化服务的正是 TLS 握手里的那张证书
interview:
  q: 证书有效期为什么越缩越短？ACME 解决什么问题？
  points: 有效期越长，私钥泄露与误签的影响窗口越大，吊销机制又不可靠；CA/B 论坛新规 2026-03 起上限 200 天、目标 47 天；ACME 自动完成域名验证、签发与续期；Let's Encrypt 推短期证书与 ARI；后端要把证书轮转纳入自动化与监控
sources:
  - name: Let's Encrypt·即将推出的功能
    url: https://letsencrypt.org/zh-cn/upcoming-features/
  - name: AWS 官方博客·用 ACME 实现证书自动续期
    url: https://aws.amazon.com/cn/blogs/china/tls-ssl-certificate-using-acme-protocol-implement-certificate/
---

## 生活类比

证书像**食品的保质期**。保质期越短，东西越新鲜、出问题的窗口越小——但货架上一千件商品，靠店员逐件翻看日期、手工补货，必然有漏网的。**ACME 像 IKEA 仓库的自动补货系统**：每件商品自带「临期传感器」，系统在到期前自动订货、自动上架换新，店员只看仪表盘。

类比成立之处：临期自动换新，正对应证书到期前自动续期、自动部署。失效之处：食品过期只是下架，证书过期是**全网客户端直接拒绝连接**，后果硬得多；而且补货不用每次重新验明正身，ACME 每次续期都要向 CA 重新证明「你确实控制这个域名」，这一步省不得。

## 动画分镜

画面是一面证书货架墙，每格一张带倒计时的证书卡片。第一格一张卡片的长倒计时被红线截短；第二格小人满头大汗手动换卡仍漏了一张变红；第三格出现一只 ACME 机械臂：验证贴纸、签发新卡、换下旧卡一气呵成；第四格仪表盘上排列着各卡片的剩余天数与告警灯。

```steps
- title: 有效期即风险窗
  desc: 私钥泄露、域名易主、误签发，影响都持续到证书过期为止
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="240" height="36" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="60" y="78" font-size="12">签发……泄露，风险一直持续到过期</text><rect x="40" y="110" width="240" height="30" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="66" y="130" font-size="12">有效期越短，风险窗口越小</text></svg>
- title: 新规收紧
  desc: CA/B 论坛新规 2026-03 起上限 200 天，后续目标 47 天
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="30" rx="4" fill="#e5e7eb" stroke="#6b7280"/><text x="42" y="60" font-size="12">旧上限 397 天</text><rect x="30" y="82" width="100" height="30" rx="4" fill="#fef3c7" stroke="#f59e0b"/><text x="46" y="102" font-size="12">2026-03 起 200 天</text><rect x="30" y="124" width="60" height="30" rx="4" fill="#fee2e2" stroke="#ef4444"/><text x="52" y="144" font-size="12">目标 47 天</text><text x="170" y="100" font-size="12">越缩越短，手工必掉队</text></svg>
- title: 手工续证之痛
  desc: 登服务器手动签发部署，一忘就是全站证书过期事故
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="90" height="40" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="42" y="75" font-size="12">运维小人</text><rect x="200" y="50" width="90" height="40" rx="6" fill="#e5e7eb" stroke="#6b7280"/><text x="214" y="75" font-size="12">一排服务器</text><line x1="120" y1="70" x2="198" y2="70" stroke="#6b7280" stroke-width="2"/><text x="60" y="130" font-size="12">证书几十张、机器几百台</text><text x="60" y="155" font-size="12">漏换一张，凌晨告警见</text></svg>
- title: ACME 登场
  desc: 客户端自动完成域名验证、签发与续期，全程无人工
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="a" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#10b981"/></marker></defs><rect x="20" y="70" width="76" height="40" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="30" y="95" font-size="12">ACME 客户端</text><rect x="230" y="70" width="76" height="40" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="244" y="95" font-size="12">CA 机构</text><line x1="96" y1="82" x2="228" y2="82" stroke="#10b981" stroke-width="2" marker-end="url(#a)"/><text x="104" y="72" font-size="12">验证域名，自动签发</text><line x1="228" y1="100" x2="96" y2="100" stroke="#3b82f6" stroke-width="2"/><text x="106" y="120" font-size="12">到期前自动续期</text></svg>
- title: 短期证书与 ARI
  desc: Let's Encrypt 推短期证书，ARI 告知每张证书的最佳续期时机
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="130" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="37" y="66" font-size="12">短期证书，天数更少</text><rect x="25" y="95" width="130" height="34" rx="6" fill="#dcfce7" stroke="#10b981"/><text x="37" y="116" font-size="12">ARI，续期时机建议</text><rect x="190" y="60" width="110" height="60" rx="8" fill="#fef3c7" stroke="#f59e0b"/><text x="202" y="85" font-size="12">重试有依据</text><text x="202" y="105" font-size="12">窗口更智能</text></svg>
- title: 运维闭环
  desc: 自动轮转并平滑重载，到期监控与告警兜底
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="270" height="26" rx="4" fill="#dbeafe" stroke="#3b82f6"/><text x="37" y="58" font-size="12">ACME 定时续期，自动替换证书</text><rect x="25" y="76" width="270" height="26" rx="4" fill="#dcfce7" stroke="#10b981"/><text x="37" y="94" font-size="12">平滑重载，连接不中断</text><rect x="25" y="112" width="270" height="26" rx="4" fill="#fee2e2" stroke="#ef4444"/><text x="37" y="130" font-size="12">到期监控告警，异常即人工介入</text><text x="70" y="165" font-size="12">自动化加兜底，才算闭环</text></svg>
```

## 正文讲解

证书本质是 CA 的「信任借据」，有效期就是这张借据的期限。期限越长，私钥泄露、域名易主、CA 误签发这些事故的**影响窗口**就越长，而现实中的吊销机制（CRL、OCSP）既不可靠也常被客户端忽略——于是行业选择用「缩短有效期」来兜底安全。CA/B 论坛新规已把公开信任证书的长度上限推进到：**2026 年 3 月起 200 天，后续目标 47 天**。一年一换的运维节奏彻底出局。

人肉换不动，就交给协议。**ACME**（Automatic Certificate Management Environment，自动证书管理环境）是客户端与 CA 之间的自动化协议：申请时客户端在自己控制的域名下放一个验证文件或加一条 DNS TXT 记录，CA 验证通过即自动签发；证书快到期时客户端**自动续期、自动替换**。Let's Encrypt 是这一模式最大的推动者，免费用证书 plus 全自动签发，还推出**短期证书**（天数更少、风险窗口更小）与 **ARI**（ACME Renewal Information，让客户端获知每张证书的建议续期时机、失败重试更有依据）。

对后端的落点是一条**运维闭环**：用 certbot 等客户端或由网关、云负载均衡托管证书，定时任务自动续期，轮转后平滑重载不中断连接；再配一层**到期监控与告警**——自动化之外必须有兜底，任何一环静默失败，最坏结果就是全站证书过期、用户看到红盾警告。面试中，「证书为什么要缩短有效期、ACME 如何工作」正在成为 HTTPS 话题的常见追问。

```quiz
- type: single
  question: 按 CA/B 论坛新规，2026 年 3 月起公开信任证书的有效期上限是多少？
  options:
    - 825 天
    - 397 天
    - 200 天
    - 47 天
  answer: 2
  explain: |-
    选项 2 正确：CA/B 论坛新规自 2026 年 3 月起把公开信任证书的有效期上限收紧为 200 天。
    选项 0 错误：825 天是更早年代的上限，早已成为历史。
    选项 1 错误：397 天是新规生效前的上一代上限，容易与现行值混淆。
    选项 3 错误：47 天是后续的目标准，不是 2026 年 3 月起生效的上限，注意题干的时间点。
- type: scenario
  scenario: |-
    某团队多年来手工更换证书：每年集中登录几十台服务器签发、拷贝、重载。
    新规后有效期上限进入缩短通道，某日凌晨一张漏换的证书过期，官网与 App 全量报证书错误。
    应急换证后，负责人要求彻底整改。
  question: 下列改造方向哪个最对症？
  options:
    - 引入 ACME 客户端自动签发续期，轮转后平滑重载，并配套证书到期监控与告警兜底
    - 把服务器系统时间回调到证书签发当天，让证书「永不过期」
    - 在客户端 App 里忽略证书校验告警，过期也能继续访问
    - 一次申请十张相同的证书轮流部署，总有几张还没过期
  answer: 0
  explain: |-
    选项 0 正确：有效期只会越缩越短，人工节奏必然掉队；ACME 自动化覆盖验证、签发、续期与替换，监控告警在自动化静默失败时兜底，这是标准闭环。
    选项 1 错误：证书有效性由客户端按真实时间校验，回调本机时间毫无作用，还会破坏日志与调度。
    选项 2 错误：跳过证书校验等于放弃防冒充与防窃听，是安全上的自杀式方案。
    选项 3 错误：同一域名部署多张证书并不能叠加有效期，服务端同一时刻只出示其中一张，过期问题依旧存在。
- type: code
  question: 请实现证书续期倒计时的轮转判断函数，规则见注释。
  entry: shouldRotate
  starter: |-
    // now 与 expiry 都是以「天」为单位的时间点，renewBefore 是提前量（天）
    // 当剩余时间 expiry - now 小于等于 renewBefore 时，需要轮转，返回 true
    // 证书已过期（expiry <= now）同样视为需要轮转，返回 true
    // 其余情况返回 false
    function shouldRotate(now, expiry, renewBefore) {
      // 在这里实现
    }
  tests:
    - input: [10, 40, 30]
      expect: true
      name: 剩余恰等于提前量
    - input: [10, 50, 30]
      expect: false
      name: 提前量之外不轮转
    - input: [10, 10, 5]
      expect: true
      name: 已过期按需轮转
    - input: [10, 9, 5]
      expect: true
      name: 早已过期
    - input: [0, 100, 89]
      expect: false
      name: 还很充裕
  solution: |-
    function shouldRotate(now, expiry, renewBefore) {
      return expiry - now <= renewBefore;
    }
  hint: 剩余时间与提前量做一次比较即可，注意已过期时剩余时间是负数或 0，天然小于任何提前量
```
