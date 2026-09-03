---
id: sec-hash
title: 哈希、加盐与密码存储
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: 密码不能明文存，加盐慢哈希让拖库者也难以还原
prerequisites: []
links:
  - id: sec-authn
    reason: 登录校验的底层正是密码哈希比对
  - id: sec-encrypt
    reason: 哈希不可逆而加密可逆，分清边界才能正确选型
interview:
  q: 为什么密码要加盐存储？
  points: 防彩虹表与相同密码同哈希；盐应随机且每用户独立；应使用 bcrypt 等慢哈希而非单纯快哈希
sources:
  - name: OWASP Password Storage Cheat Sheet（官方速查表）
    url: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
  - name: GitHub：OWASP CheatSheetSeries 官方仓库
    url: https://github.com/OWASP/CheatSheetSeries
---

## 生活类比

哈希（Hash）像把苹果榨成汁：榨汁容易，从汁还原苹果极难；同样的苹果榨出的汁完全一样（**确定性**）。**加盐**像榨汁前给每个人加一味不同的神秘配料——同样牌子的苹果，张三和李四榨出的汁味道不同，别人拿着「苹果汁对照表」就对不上号了。

类比成立之处：都体现了「正向容易、反向极难、相同输入得相同输出」的特性，加盐破坏了「相同输入同输出」这一可被批量破解的规律。类比失效之处：哈希在数学上存在碰撞（不同输入可能同输出），且弱哈希仍可被穷举，加盐只是把破解成本抬高到不划算，并非「绝对还原不回来」；榨汁在物理上甚至可做成分反推，比哈希更可逆。

## 动画分镜

开场是拖库事故新闻标题，红色的明文密码列触目惊心；随后数据库里密码列变成一串哈希值，登录时输入同样走哈希再比对；接着演示加盐：每个用户旁多出一枚不同的盐粒与哈希结果混合；最后时间轴拉长，普通哈希秒级穷举，慢哈希的进度条被故意拖慢百倍。

```steps
- title: 明文风险
  desc: 数据库一旦泄露，所有密码直接暴露
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="50" width="220" height="80" rx="8" fill="#fee2e2" stroke="#ef4444"/><line x1="50" y1="76" x2="270" y2="76" stroke="#ef4444"/><text x="66" y="70" font-size="12">用户名与密码明文</text><text x="66" y="102" font-size="12">zhang 123456</text><text x="66" y="120" font-size="12">li admin888</text><text x="96" y="160" font-size="12">拖库即全暴露</text></svg>
- title: 哈希处理
  desc: 只存哈希值，数据库里看不到原始密码
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="90" height="46" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="46" y="83" font-size="12">明文密码</text><line x1="120" y1="78" x2="160" y2="78" stroke="#64748b"/><polygon points="160,78 150,73 150,83" fill="#64748b"/><text x="122" y="68" font-size="12">哈希</text><rect x="160" y="55" width="130" height="46" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="172" y="83" font-size="12">只存 5f4dcc3b</text></svg>
- title: 登录比对
  desc: 登录时对输入同样哈希，比对两个哈希值
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="120" height="36" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="44" y="73" font-size="12">输入再次哈希</text><rect x="30" y="100" width="120" height="36" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="44" y="123" font-size="12">库里存的老哈希</text><ellipse cx="250" cy="80" rx="44" ry="24" fill="#dcfce7" stroke="#22c55e"/><text x="222" y="85" font-size="12">相等则通过</text><line x1="150" y1="68" x2="206" y2="74" stroke="#22c55e"/><line x1="150" y1="118" x2="206" y2="88" stroke="#22c55e"/></svg>
- title: 加盐防御
  desc: 每个用户附加独立随机盐后再哈希
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="110" height="34" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="46" y="62" font-size="12">密码 加 盐a</text><rect x="30" y="100" width="110" height="34" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="46" y="122" font-size="12">密码 加 盐b</text><rect x="190" y="40" width="100" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="202" y="62" font-size="12">哈希 7c9e2f</text><rect x="190" y="100" width="100" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="202" y="122" font-size="12">哈希 1d83aa</text><line x1="140" y1="57" x2="190" y2="57" stroke="#64748b"/><line x1="140" y1="117" x2="190" y2="117" stroke="#64748b"/></svg>
- title: 慢哈希
  desc: 故意设计得慢，抬高批量穷举的成本
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="50" width="110" height="34" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="52" y="72" font-size="12">普通快哈希</text><rect x="40" y="100" width="110" height="34" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="52" y="122" font-size="12">bcrypt 慢哈希</text><line x1="170" y1="67" x2="270" y2="67" stroke="#64748b"/><text x="178" y="58" font-size="12">微秒级</text><line x1="170" y1="117" x2="270" y2="117" stroke="#16a34a"/><text x="178" y="108" font-size="12">百毫秒级</text></svg>
```

## 正文讲解

每年都有「某网站数据库被拖走」的新闻，最先被审查的问题是：密码是怎么存的？如果是明文，等于把全站用户的钥匙串拱手送人；哪怕加密存储，密钥往往就在同一台服务器上，一起丢。正确姿势是**哈希存储**——库里只放哈希值，登录时把用户输入同样哈希后比对。哈希不可逆，泄露了哈希也拿不到原文。

但单纯的快哈希（如 MD5、SHA-256 直接哈希密码）并不够。攻击者手里有**彩虹表**——预先算好海量常见密码与哈希的对照表，反查秒出结果；更简单的证据是：两个用户的密码哈希一模一样，说明密码大概率就是 123456。于是有了**加盐（Salt）**：为每个用户生成一段随机字符串，与密码拼接后再哈希，库里同时存盐和哈希值。相同密码因盐不同而哈希不同，彩虹表按明文直接反查全部失效，攻击者只能对每个用户单独试。

最后一层是**慢哈希**：bcrypt、scrypt、Argon2 这类专为密码设计的算法，计算时故意消耗几十到几百毫秒。登录一秒内完成没问题，但攻击者离线穷举时，每个候选密码都要付同样的时间成本，暴力破解从「一小时跑完」变成「跑不完」。三者叠加——慢哈希、独立随机盐、参数足够强——才是密码存储的工业标准。

**截至 2026-09**，答案基线还要再升一级：OWASP 密码存储速查表已把 **Argon2id 列为首选算法**，bcrypt 与 PBKDF2 降为备选。因此「为什么不用 MD5 或 SHA-256 存密码」的完整回答是：先答快哈希可被 GPU 与彩虹表批量穷举，再答应改用专为密码设计的慢哈希，并点明当前首选 Argon2id——它内存开销可调、兼顾抗 GPU 与抗侧信道特性；只答 bcrypt 已不是最完整的版本。

```quiz
- type: single
  question: 关于密码存储，下列做法正确的是？
  options:
    - 使用 MD5 对密码做一次哈希，足以抵御攻击
    - 使用带独立随机盐的慢哈希算法，如 bcrypt 或 Argon2
    - 哈希之外再额外保存一份明文，防止用户忘记密码
    - 盐必须对所有用户相同，便于统一管理
  answer: 1
  explain: |-
    选项 1 正确：独立随机盐破掉彩虹表与同哈希比对，慢哈希抬高穷举成本，这是当前的工业标准组合。
    选项 0 错误：MD5 一次哈希速度极快，攻击者可用彩虹表与 GPU 穷举批量还原，早已不用于密码存储。
    选项 2 错误：明文备份让所有防护归零；正确做法是提供一次性重置流程，任何一方都不应能拿到原密码。
    选项 3 错误：全局共用的盐等于没有破掉「相同密码同哈希」，彩虹表按这个盐重算一张即可，盐必须每用户随机。
- type: scenario
  scenario: |-
    某网站数据库泄露。安全人员检查发现：哈希表里所有设置过 123456 的用户，存储的哈希值完全相同；
    攻击者拿着一张公开的预计算对照表，几分钟就反查出大量明文密码。
  question: 问题出在哪里？正确的整改方向是？
  options:
    - 系统未加盐，应改为每用户独立随机盐并换用慢哈希重新存储
    - 哈希函数算错了，换一个哈希函数即可解决
    - 把哈希值再加密一层存放就能防住反查
    - 把哈希值截断存储，攻击者就对不上号了
  answer: 0
  explain: |-
    选项 0 正确：相同明文得到相同哈希正是未加盐的特征，预计算表才能直接命中；独立随机盐使对照表失效，慢哈希再抬高逐个穷举的成本。
    选项 1 错误：算法没错，是「无盐快哈希」这一存储方案的系统性缺陷，换函数不解决同明文同哈希的问题。
    选项 2 错误：再加一层加密只是转移问题，密钥仍需保管且不解决穷举与同哈希比对的问题。
    选项 3 错误：截断不增加破解难度，反而缩小了哈希空间更容易碰撞，属于错误方向。
- type: code
  question: 请实现 verifyPassword(password, stored)。stored 的格式是「盐|摘要」，摘要等于 toyHash(盐 + 密码)。toyHash 的规则是从 7 开始，逐字符执行 h = (h * 31 + 字符码) % 10007。密码正确返回 true
  entry: verifyPassword
  starter: |-
    function verifyPassword(password, stored) {
      // 1. 用 indexOf 找到第一个 | 的位置，切出盐与摘要
      // 2. 把 盐 + 密码 拼接后按上述规则计算哈希
      // 3. 与摘要做字符串比较后返回布尔值
    }
  tests:
    - input: ["hello", "abc|5273"]
      expect: true
      name: 盐与密码都匹配时校验通过
    - input: ["hellO", "abc|5273"]
      expect: false
      name: 密码大小写不同则失败
    - input: ["hello", "xyz|5273"]
      expect: false
      name: 盐不同摘要对不上
    - input: ["pass1", "s2|499"]
      expect: true
      name: 另一个盐下的正确密码
  solution: |-
    function verifyPassword(password, stored) {
      const sep = stored.indexOf("|");
      if (sep < 0) { return false; }
      const salt = stored.slice(0, sep);
      const digest = stored.slice(sep + 1);
      let h = 7;
      const str = salt + password;
      for (const ch of str) {
        h = (h * 31 + ch.charCodeAt(0)) % 10007;
      }
      return String(h) === digest;
    }
  hint: 注意分隔符切分后摘要要转成字符串再比较，计算顺序必须是盐在前密码在后
```
