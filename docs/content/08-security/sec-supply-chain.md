---
id: sec-supply-chain
title: 软件供应链安全：SBOM 与 SLSA
module: 08-安全与稳定性
level: L2
hot2026: true
oneLiner: 依赖即攻击面：锁定版本、留好物料清单，让每一层来源可验证
prerequisites: [sec-secrets]
links:
  - id: sec-secrets
    reason: 凭据轮换与短期令牌是供应链防护的底座
  - id: sec-owasp
    reason: 使用含已知漏洞的组件本身就是 OWASP 风险之一
interview:
  q: 什么是软件供应链攻击？后端如何防护？
  points: 上游依赖被投毒或维护者账号被盗即可批量感染下游；防护靠依赖固定与锁文件、SBOM 物料清单、SLSA 构建完整性分级；发布方用抗钓鱼 MFA 保护发布权限
sources:
  - name: CISA Alert：npm 生态大规模供应链攻陷（Shai-Hulud）
    url: https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem
  - name: Wiz Blog：Shai-Hulud npm 供应链攻击分析
    url: https://www.wiz.io/blog/shai-hulud-npm-supply-chain-attack
  - name: GitHub：SLSA 官方仓库
    url: https://github.com/slsa-framework/slsa
---

## 生活类比

连锁餐厅自己不种菜、不熬酱，食材全部来自上游供应商。某天，一家给上千家门店供货的酱料厂「配方被人动了手脚」，同一批问题酱料一夜之间端上千万张餐桌——这就是供应链攻击：**不攻击餐厅本身，而是污染它必然要进货的上游**。你的项目也一样：自己代码写得再干净，只要 `npm install` 的一环被污染，恶意代码就跟着进来了。

对应的防御像餐饮业的老规矩：进货台账（**SBOM**，记录每样食材来自哪家供应商哪个批次）、只跟通过资质分级审核的供应商合作（**SLSA**）、指定固定批次不随意换货（**依赖固定**）、库房钥匙严格保管防止被人冒名进货（**凭据与抗钓鱼 MFA**）。

类比失效之处：食材变质有保质期可查，而恶意代码会主动自我复制、伪装成正常更新；且一条依赖树层层嵌套几十个上游，人工盯不过来，必须靠清单、签名与自动化审计。

## 动画分镜

镜头从开发者终端的一条 install 命令开始，整棵依赖树被拉起；画面切到上游——某包维护者账号被钓鱼攻陷，带毒新版本借其身份发布；恶意安装脚本在受害者构建环境偷取发布令牌，又把自己注入更多包继续外传，形如蠕虫；感染面像涟漪扩散到成千上万个仓库。随后四道防线依次亮起，把涟漪逐层挡住：锁文件固定版本、SBOM 清单、SLSA 构建证明、抗钓鱼 MFA。

```steps
- title: 安装依赖
  desc: 一条 install 命令拉起整棵依赖树，上游包随之进入构建环境
- title: 上游失守
  desc: 维护者账号被钓鱼攻陷，攻击者借其身份发布带毒的新版本
- title: 自我复制
  desc: 恶意安装脚本窃取发布令牌，再把自己注入更多包继续外传，形如蠕虫
- title: 涟漪扩散
  desc: 依赖写成版本范围的下游项目自动拉到带毒版本，波及数以万计仓库
- title: 锁定与审计
  desc: 提交锁文件并固定精确版本，依赖升级必须经过审查与扫描
- title: 清单与分级
  desc: 用 SBOM 摸清用了谁的什么组件，用 SLSA 分级验证构建来源可信
- title: 守住发布权
  desc: 发布账号启用抗钓鱼 MFA，CI 凭据用短期令牌并定期轮换
```

## 正文讲解

2025 年，npm 生态遭遇了「Shai-Hulud」——公认第一个能自我复制的 npm 蠕虫：2025 年 9 月第一波感染 500 多个包，2025 年 11 月的第二波波及超过 2.5 万个仓库，连美国网络安全机构 CISA 都发布了官方警报。传播路径值得每个后端记住：攻击者钓鱼攻陷包维护者账号，发布带恶意安装脚本的新版本；脚本在受害者的构建环境里偷取 npm 发布令牌等凭据，再用偷到的身份把恶意代码注入该账号名下的其他包——感染以蠕虫方式指数扩散。而下游项目的 package.json 里只要写着 `^1.2.3` 这样的版本范围，下一次 install 就会自动拉进带毒版本。

面对「依赖即攻击面」，工程上有四层防线。**第一层，锁定与固定**：锁文件必须提交进仓库，关键依赖固定到精确版本，升级走审查与依赖扫描，而不是让版本号自动漂移。**第二层，SBOM（软件物料清单）**：像食品配料表一样列出软件包含的全部组件与版本，出事时几分钟就能回答「我们受不受影响、影响在哪一层」。**第三层，SLSA 分级**：它给软件的「构建过程」划分完整性等级，等级越高，越能证明这个包确实由声称的源码、在受保护的构建环境里产出、没被中途调包。**第四层，守住发布与凭据**：维护者账号启用抗钓鱼 MFA，CI 凭据改用短期令牌并定期轮换——这正是密钥管理一章在供应链场景的延伸。

```quiz
- type: single
  question: 关于软件供应链攻击与防护，下列说法正确的是？
  options:
    - 只要自己的代码没有漏洞，上游依赖被投毒也不会影响本系统
    - 依赖版本写成 ^4.18.0 这类范围并自动更新，比固定精确版本更安全
    - SBOM 记录软件包含的组件与版本，用于漏洞爆发时快速定位自身影响面
    - SLSA 分级评价的是代码漏洞数量，级别越高代表漏洞越少
  answer: 2
  explain: |-
    选项 2 正确：SBOM 的定位就是软件的「配料表」，列出全部组件与版本，事件发生时按清单反向排查影响面。
    选项 0 错误：供应链攻击恰恰绕过你的代码，直接污染构建与运行环境，上游失守等于城门失守。
    选项 1 错误：版本范围会让 install 自动拉进新发布的问题版本，Shai-Hulud 正是借此扩散；固定精确版本配合审查才稳妥。
    选项 3 错误：SLSA 衡量的是「构建过程」的完整性与可信程度（源码、构建平台、证明材料），不是漏洞数量的多少。
- type: scenario
  scenario: |-
    周一早晨，团队发现 CI 构建日志里出现向陌生域名发送 POST 的外联行为。
    排查发现：项目对某传递依赖声明的是 ^2.1.0 版本范围，该依赖昨天刚发布了一个新的 patch 版本。
  question: 下列处置方案最合理的是？
  options:
    - 立即把依赖固定回最后一个可信版本，轮换 CI 凭据与相关密钥，再对照 SBOM 排查影响面，全部确认后才恢复构建
    - 先删除外联告警继续观察，等构建自己恢复正常
    - 把版本范围放宽成 ^2.0.0，让安装器自动挑一个更早的版本绕开问题
    - 给 CI 机器重装系统即可，凭据不需要处理
  answer: 0
  explain: |-
    选项 0 正确：按供应链应急顺序处理——先固定可信版本止血，再轮换可能已被窃取的凭据防止攻击者借身份继续作恶，最后用 SBOM 摸清影响面并验证后恢复。
    选项 1 错误：外联行为说明构建环境可能已失陷，观望只会让凭据与代码继续暴露。
    选项 2 错误：放宽范围仍是「自动漂移」，装到哪个版本不可控，等于把安全交给运气。
    选项 3 错误：失陷期间攻击者拿到的是凭据而非机器本身，重装机器不解决凭据泄露，必须轮换。
- type: code
  question: 请实现 lockfileDiff(lock, registry)，模拟锁文件完整性比对。lock 与 registry 都是对象，键为包名、值为完整性哈希字符串。返回 lock 中与 registry 哈希不一致（或在 registry 中缺失）的包名数组，按字母序排列；空数组表示全部一致
  entry: lockfileDiff
  starter: |-
    function lockfileDiff(lock, registry) {
      // 遍历 lock 的每个包名
      // 与 registry 中同名值比较，缺失或不相等记为异常
      // 最后按字母序返回异常包名数组
    }
  tests:
    - input: [{"left-pad": "sha-aaa", "lodash": "sha-bbb"}, {"left-pad": "sha-aaa", "lodash": "sha-hacked"}]
      expect: ["lodash"]
      name: 哈希被篡改的包被找出
    - input: [{"a": "sha-1", "b": "sha-2"}, {"a": "sha-1", "b": "sha-2"}]
      expect: []
      name: 全部一致返回空数组
    - input: [{"a": "sha-1", "b": "sha-2"}, {"a": "sha-1"}]
      expect: ["b"]
      name: registry 缺失也算异常
    - input: [{"b": "sha-2", "a": "sha-1"}, {"a": "sha-9", "b": "sha-2"}]
      expect: ["a"]
      name: 结果按字母序排列
    - input: [{}, {"a": "sha-1"}]
      expect: []
      name: 锁文件为空无异常项
  solution: |-
    function lockfileDiff(lock, registry) {
      const bad = [];
      for (const name of Object.keys(lock)) {
        if (lock[name] !== registry[name]) {
          bad.push(name);
        }
      }
      return bad.sort();
    }
  hint: registry 缺失时取值为 undefined，与任何字符串都不相等，一个全等比较即可同时覆盖两种异常；最后 sort 保证字母序
```
