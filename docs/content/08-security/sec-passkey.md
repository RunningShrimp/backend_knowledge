---
id: sec-passkey
title: Passkey 与无密码认证
module: 08-安全与稳定性
level: L2
hot2026: true
oneLiner: 用设备里的公私钥对登录，网站只存公钥
prerequisites: [sec-authn]
links:
  - id: sec-authn
    reason: Passkey 最终仍要衔接会话或令牌体系
  - id: sec-encrypt
    reason: 公私钥签名与验签是 Passkey 的密码学基础
interview:
  q: Passkey 比密码登录安全在哪？
  points: 无共享秘密可泄露；挑战应答防重放；绑定设备与站点域（防钓鱼）；服务端只存公钥
sources:
  - name: FIDO Alliance
    url: https://fidoalliance.org/fido-alliance-reports-accelerating-global-passkey-adoption-on-world-passkey-day-2026/
  - name: Google Passkey 开发者指南
    url: https://developers.google.cn/identity/passkeys/developer-guides
---

## 生活类比

住酒店。老办法是给每家酒店留一把相同的万能钥匙副本（**密码**）：副本在传递路上可能被偷配，你在 A 酒店用的钥匙，被骗子拿去 B 酒店照样能开（撞库与钓鱼）。Passkey 换了一种玩法：酒店前台每次随机出一道只有当场才能回答的题（**challenge**），你掏出只有自己有的私章在答题纸上盖章（**私钥签名**），前台拿存档的印章图案核对真伪（**公钥验签**）——题每次都不同，抄走答案下次没用；印章从不离身，前台也永远拿不到印章本身。

类比成立之处：没有可泄露的共享秘密、每次认证都是新的挑战应答、验签依据可以公开。类比失效之处：私章可能被仿刻，而私钥从设计上就封存在设备安全芯片里无法导出，且签名绑定了站点域名——骗子搭的「假酒店」根本盖不出有效章。

## 动画分镜

两幕结构。注册一幕：设备在本地生成一对公私钥，私钥锁进安全芯片，公钥连同用户标识上传服务端存档。登录一幕沿时间轴走完一次完整认证：服务端下发一次性挑战，设备弹出指纹或面容确认本人在场后用私钥签名，断言回传服务端，服务端用存档公钥验签并确认挑战未被使用过，最后照常签发会话——与密码登录殊途同归。

```steps
- title: 注册密钥对
  desc: 设备本地生成公私钥对，私钥留在安全芯片，公钥上传服务端存档
- title: 请求登录
  desc: 用户发起登录，服务端生成一次性 challenge 下发给设备
- title: 本地解锁
  desc: 设备通过指纹或面容确认是本人在场，才允许动用私钥
- title: 签名回传
  desc: 私钥对 challenge 与站点域名等信息签名，断言回传服务端
- title: 服务端验签
  desc: 用注册时存档的公钥验签，并确认 challenge 由自己签发且未用过
- title: 建立会话
  desc: 验签通过后照常签发 Session 或 JWT，后续鉴权与密码登录一致
```

## 正文讲解

Passkey（通行密钥）是基于 WebAuthn/FIDO2 标准的无密码登录方案：网站不再保存「能直接登录的秘密」，只保存一把**公钥**；能登录的私钥始终留在用户设备里，无法导出。FIDO Alliance 2026 年报告估计，全球在用通行密钥已达 50 亿个，68% 的企业已为员工部署 Passkey——它已是认证体系的主流选项。

注册与登录的骨架都是**挑战—应答**。注册时，设备为该站点生成专属密钥对，公钥连同用户标识交给服务端。登录时，服务端随机生成一次性 challenge 下发；设备先做生物识别确认本人在场，再用私钥对 challenge 与站点信息签名，把断言回传；服务端用存档公钥**验签**，并确认这个 challenge 确实是自己刚签发且从未用过——重放旧断言、伪造签名都行不通。安全性正来自三件事：没有可泄露的共享秘密（拖库也拖不走密码）；challenge 一次性防重放；密钥与站点域名绑定，钓鱼站点的域不对，签名就无效。

工程落地要处理好两件事。**与密码共存**：过渡期通行做法是「先加不删」——让用户可以随时为账号添加 Passkey，同时保留密码作为回退并叠加风控，再逐步引导迁移，因为设备丢失等场景仍需兜底。**与会话体系衔接**：Passkey 只替代「证明你是谁」这一步，验签通过后服务端照常创建 Session 或签发 JWT，此前所学的会话方案原封不动地继续工作。

```quiz
- type: single
  question: 关于 Passkey 与密码登录的对比，下列说法正确的是？
  options:
    - Passkey 把私钥加密后存在服务端，登录时下发解密使用
    - 服务端只保存公钥，私钥始终留在用户设备中无法导出
    - 挑战应答环节可以省略，设备解锁即等同于登录成功
    - 启用 Passkey 后必须立刻删除所有密码通道，否则等于没上线
  answer: 1
  explain: |-
    选项 1 正确：这正是 Passkey 的核心设计——私钥封存在设备安全芯片中不离开，服务端仅存可用于验签的公钥，拖库拿不到任何能直接登录的秘密。
    选项 0 错误：私钥一旦上传服务端就形成共享秘密，等于回到密码的老问题，Passkey 的前提恰恰是私钥不出设备。
    选项 2 错误：挑战应答负责证明「持有私钥的本人此刻在场」，跳过它就无法防伪造与防重放，是流程中不可省的一环。
    选项 3 错误：过渡期主流做法是先加不删，保留密码回退并叠加风控，待覆盖率与兜底机制成熟后再逐步收缩密码通道。
- type: scenario
  scenario: |-
    某站点上线 Passkey 后，风控系统发现一条断言：签名本身完全正确，
    但同一签名在一分钟后被原样再次提交，试图建立第二个会话。
  question: 服务端哪一环出了问题？正确的做法是？
  options:
    - 服务端没有校验 challenge 的一次性：验签通过还不够，challenge 必须由本服务端签发、用过即作废，重复提交应直接拒绝
    - 说明 Passkey 加密被破解了，应立即全线下线 Passkey 改回纯密码登录
    - 私钥可能泄露到了服务端，应要求用户上传私钥以便逐位核对
    - 属于正常现象，Passkey 的断言允许在有效期内反复使用
  answer: 0
  explain: |-
    选项 0 正确：签名正确只说明断言出自对应私钥，防重放必须由「challenge 一次性」这一服务端状态保证——签发、绑定会话、消费即作废，三步缺一不可。
    选项 1 错误：重放是服务端校验逻辑缺陷而非密码学被攻破，补齐一次性校验即可，全线下线是过度反应。
    选项 2 错误：私钥永远不应该、也不需要上传服务端，验签用公钥即可完成，索要私钥本身就是反模式。
    选项 3 错误：WebAuthn 断言设计上就是一次性的，同一断言重复使用正是防重放机制要拦下的攻击。
- type: code
  question: 请实现 verifyAttempts(issued, attempts)，模拟服务端对 Passkey 断言的防重放校验。issued 是已下发的 challenge 字符串数组；attempts 是按到达顺序排列的断言对象数组，每项含 challenge 与 sig 两个字段。合法签名为 sig 恰好等于 "sig-" 加 challenge。challenge 必须已签发且未被使用过，校验通过的 challenge 立即作废。返回通过校验的请求数
  entry: verifyAttempts
  starter: |-
    function verifyAttempts(issued, attempts) {
      // 用一个数组记录仍未使用的 challenge
      // 逐条校验：签名合法 且 challenge 未被使用过
      // 通过则计数加一，并立即作废该 challenge
    }
  tests:
    - input: [["c1"], [{"challenge": "c1", "sig": "sig-c1"}, {"challenge": "c1", "sig": "sig-c1"}]]
      expect: 1
      name: 重放同一断言第二次被拒
    - input: [["c1", "c2"], [{"challenge": "c1", "sig": "sig-c1"}, {"challenge": "c2", "sig": "sig-c2"}]]
      expect: 2
      name: 两个不同 challenge 均通过
    - input: [["c1"], [{"challenge": "c1", "sig": "bad"}]]
      expect: 0
      name: 签名不合法直接拒绝
    - input: [[], [{"challenge": "c9", "sig": "sig-c9"}]]
      expect: 0
      name: 从未签发的 challenge 无效
    - input: [["c1", "c2"], [{"challenge": "c1", "sig": "sig-c2"}, {"challenge": "c1", "sig": "sig-c1"}]]
      expect: 1
      name: 签名与 challenge 不匹配时不消费可重试
  solution: |-
    function verifyAttempts(issued, attempts) {
      const unused = issued.slice();
      let ok = 0;
      for (const a of attempts) {
        const idx = unused.indexOf(a.challenge);
        if (idx < 0) { continue; }
        if (a.sig !== "sig-" + a.challenge) { continue; }
        unused.splice(idx, 1);
        ok += 1;
      }
      return ok;
    }
  hint: 关键是「用过即作废」——通过后要从待用集合移除该 challenge，同一断言第二次提交时 indexOf 已找不到；签名错误则不能误删 challenge
```
