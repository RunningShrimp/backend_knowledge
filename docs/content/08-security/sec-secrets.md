---
id: sec-secrets
title: 密钥与敏感数据管理
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: 密钥集中保管、按需下发、日志脱敏、支持轮换可追溯
prerequisites: ["sec-encrypt"]
links:
  - id: sec-encrypt
    reason: 加密体系的强度取决于密钥本身的管理水平
  - id: sec-audit
    reason: 敏感数据的访问需要权限与审计双控
  - id: arch-observability
    reason: 日志链路是敏感信息泄露的高发地带
interview:
  q: 把密钥硬编码在代码里有什么问题？正确做法是什么？
  points: 密钥随版本历史扩散难以作废；应改用配置中心或 KMS 注入、按环境隔离、定期轮换；日志与报错需脱敏并管控权限
sources:
  - name: 网信办：《中华人民共和国个人信息保护法》全文
    url: http://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm
  - name: CISA Alert：npm 供应链事件中的凭据轮换指引
    url: https://www.cisa.gov/news-events/alerts/2025/09/23/widespread-supply-chain-compromise-impacting-npm-ecosystem
---

## 生活类比

把备用钥匙压在自家门口的脚垫下（硬编码在代码里）：方便，但所有小偷都知道这个惯例。正规做法是把钥匙寄存到物业保管箱（密钥管理服务 KMS）：领取要核身份、每次取用有登记、钥匙丢了能换锁（**轮换**）。

类比成立之处：都体现了「保管、授权、留痕、可更换」四个密钥管理的核心动作。类比失效之处：物业保管箱仍可能被物理撬开，而成熟的 KMS 提供硬件防护、细粒度授权与完整审计，泄露可追溯、更换可自动化，严格程度远超保管箱。

## 动画分镜

开场是一名开发把数据库密码写进配置文件并提交，镜头顺着 Git 版本历史滚动，密码出现在无数历史提交里、复制到了每一台开发机；随后画面切换到改造后：密码只存在于密钥管理服务，服务启动时凭身份临时领取，日志里出现的是打码后的手机号，年度轮换任务自动换新钥匙并下线旧版本。

```steps
- title: 硬编码隐患
  desc: 密钥写死在代码或配置里随仓库扩散
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="50" width="110" height="46" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="54" y="70" font-size="12">配置文件写密码</text><text x="54" y="88" font-size="12">password=123</text><rect x="190" y="50" width="100" height="46" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="202" y="78" font-size="12">随 Git 历史扩散</text><line x1="150" y1="73" x2="190" y2="73" stroke="#ef4444"/><polygon points="190,73 180,68 180,78" fill="#ef4444"/></svg>
- title: 入库难撤销
  desc: 即使删除提交，历史版本里仍能翻出密钥
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="90" r="24" fill="#f1f5f9" stroke="#64748b"/><text x="52" y="95" font-size="12">v1</text><circle cx="140" cy="90" r="24" fill="#f1f5f9" stroke="#64748b"/><text x="122" y="95" font-size="12">v2</text><circle cx="210" cy="90" r="24" fill="#fee2e2" stroke="#ef4444"/><text x="192" y="95" font-size="12">v3 密钥</text><circle cx="280" cy="90" r="24" fill="#f1f5f9" stroke="#64748b"/><text x="262" y="95" font-size="12">v4 删除</text><line x1="94" y1="90" x2="116" y2="90" stroke="#64748b"/><line x1="164" y1="90" x2="186" y2="90" stroke="#64748b"/><line x1="234" y1="90" x2="256" y2="90" stroke="#64748b"/></svg>
- title: 集中保管
  desc: 密钥统一存入配置中心或密钥管理服务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="40" width="100" height="46" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="126" y="68" font-size="12">密钥管理服务</text><rect x="30" y="120" width="80" height="34" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="44" y="142" font-size="12">测试环境</text><rect x="130" y="120" width="80" height="34" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="144" y="142" font-size="12">预发环境</text><rect x="230" y="120" width="80" height="34" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="244" y="142" font-size="12">生产环境</text><line x1="140" y1="86" x2="80" y2="120" stroke="#64748b"/><line x1="160" y1="86" x2="170" y2="120" stroke="#64748b"/><line x1="180" y1="86" x2="260" y2="120" stroke="#64748b"/></svg>
- title: 按需注入
  desc: 服务启动时凭身份临时领取，不落盘不入库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="90" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="87" font-size="12">密钥服务</text><rect x="200" y="60" width="90" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="218" y="87" font-size="12">应用启动</text><line x1="200" y1="76" x2="120" y2="76" stroke="#64748b"/><polygon points="120,76 130,71 130,81" fill="#64748b"/><text x="128" y="66" font-size="12">凭身份领取</text><line x1="120" y1="92" x2="200" y2="92" stroke="#16a34a"/><polygon points="200,92 190,87 190,97" fill="#16a34a"/><text x="130" y="112" font-size="12">下发临时凭证</text></svg>
- title: 轮换与审计
  desc: 定期换钥旧钥作废，每次取用留有记录
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="120" height="40" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="44" y="75" font-size="12">定期轮换密钥</text><rect x="30" y="110" width="120" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="44" y="135" font-size="12">取用审计留痕</text><rect x="200" y="75" width="90" height="46" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="212" y="103" font-size="12">泄露可追溯</text><line x1="150" y1="70" x2="200" y2="90" stroke="#64748b"/><line x1="150" y1="130" x2="200" y2="108" stroke="#64748b"/></svg>
```

## 正文讲解

一次真实事故：某团队把生产数据库连接串（含密码）写在了代码仓库的配置文件里。两年后仓库协作方发生人员变动，才有人想起这串密码——它随着每一次克隆、每一次分支、每一个历史提交，散落在几十台开发机上。**硬编码的密钥无法真正撤销**：改代码只能删掉最新版本，历史里永远翻得出来，唯一止损手段是立刻换掉密钥本身。

密钥管理的正解是把「密钥」与「代码」彻底分离：密钥统一存放在配置中心或**密钥管理服务（KMS，Key Management Service）**，按环境隔离——测试、预发、生产各一套；服务启动时凭自身身份临时领取，放进程内存或环境变量，不落盘、不进仓库；每次取用都有审计记录，出了泄露能回答「谁、何时、取了什么」。

敏感数据管理还有两个高频失守点。一是**日志**：把完整手机号、身份证号甚至密码打进日志，等于把敏感数据复制到权限更松的存储里，规范做法是写入前脱敏（如 `138****5678`）。二是**轮换**：密钥像密码一样需要定期更换，并且旧版本要能作废——这要求系统设计时就支持多版本密钥并存，新数据用新钥、旧数据按需重加密。

```quiz
- type: multi
  question: 下列属于敏感数据与密钥管理良好实践的有？
  options:
    - 数据库密码放配置中心统一管理，按环境隔离
    - 生产密钥提交到代码仓库，方便回滚时一起恢复
    - 日志输出手机号前先脱敏，只保留前三位与后四位
    - 密钥支持定期轮换，旧版本可以作废
  answer: [0, 2, 3]
  explain: |-
    选项 0 正确：配置中心实现密钥与代码分离、按环境隔离、权限可控，是标准做法。
    选项 1 错误：密钥入库会随版本历史永久扩散，删除提交也无法撤销，必须避免。
    选项 2 正确：日志常被导出、检索、权限放宽，写入前脱敏能把泄露影响降到最低。
    选项 3 正确：轮换把「一次泄露长期有效」变成「短期有效」，旧钥作废是止损能力的核心。
- type: single
  question: 发现一枚生产 API 密钥被提交进了 Git 仓库，第一步最应该做的是？
  options:
    - 删除包含密钥的那次提交，让历史变干净
    - 立即作废并更换该密钥，再清理代码与历史
    - 补一个 .gitignore 规则防止再次提交
    - 在团队群里提醒大家不要外传这个密钥
  answer: 1
  explain: |-
    选项 1 正确：密钥可能已被克隆或缓存，唯一可靠的止损是让它作废失效，之后再清理代码与历史、排查使用记录。
    选项 0 错误：Git 历史与其他人的本地克隆里密钥依然存在，删除提交无法真正消除泄露。
    选项 2 错误：防止再犯有必要，但不解决已泄露的问题，顺序上不能排在换钥前面。
    选项 3 错误：口头提醒没有任何强制力，泄露的密钥必须作废而不是「保密使用」。
- type: scenario
  scenario: |-
    新同事调试接口报错时，把包含生产数据库密码的完整连接串打印进了集中日志。
    全组都能检索到这条日志，日志系统还会定期导出给外部分析平台。
  question: 对这一事件性质与整改方式的判断，正确的是？
  options:
    - 日志含生产凭证属于泄露，应立即更换数据库密码，并对日志做脱敏与访问管控
    - 日志只有内部同事能看，不构成泄露，无需处理
    - 把日志文件加密存放即可，打印内容不需要改
    - 以后禁止打印任何日志，从根源上杜绝问题
  answer: 0
  explain: |-
    选项 0 正确：密码已进入传播范围更广、权限更松的系统，属于事实泄露；换密码止损之后，再通过脱敏与权限管控防止复发。
    选项 1 错误：日志会被检索、导出、共享，可见范围远超预期，不能按「内部安全」评估。
    选项 2 错误：加密存储不解决明文已打印的问题，源头脱敏才是治本。
    选项 3 错误：因噎废食，可观测性依赖日志，正确方向是脱敏与分级，而非禁用。
- type: code
  question: 请实现日志脱敏函数 maskRecord(user)，输入含 name、phone、password 三个字段，返回新对象：name 原样保留；phone 仅当长度为 11 时输出前三位加四个星号再加后四位，否则整体替换为三个星号；password 一律替换为三个星号
  entry: maskRecord
  starter: |-
    function maskRecord(user) {
      // phone 合法时形如 138****5678
      // 用 slice 取前后片段，中间拼四个星号
      // 返回一个全新的对象，不要修改入参
    }
  tests:
    - input: [{"name": "张三", "phone": "13812345678", "password": "abc123"}]
      expect: {"name": "张三", "phone": "138****5678", "password": "***"}
      name: 合法手机号部分打码
    - input: [{"name": "李四", "phone": "1381234567", "password": "x"}]
      expect: {"name": "李四", "phone": "***", "password": "***"}
      name: 长度不足整体替换
    - input: [{"name": "王五", "phone": "", "password": ""}]
      expect: {"name": "王五", "phone": "***", "password": "***"}
      name: 空字符串按非法处理
  solution: |-
    function maskRecord(user) {
      let phone = "***";
      if (typeof user.phone === "string" && user.phone.length === 11) {
        phone = user.phone.slice(0, 3) + "****" + user.phone.slice(7);
      }
      return { name: user.name, phone: phone, password: "***" };
    }
  hint: slice(0, 3) 取前三位，slice(7) 取从下标 7 开始的后四位，注意先判断长度再切片
```
