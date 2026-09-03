---
id: sec-waf
title: WAF 与反爬虫
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: WAF 在流量进业务前过滤攻击，反爬靠识别限速与分级拦截
prerequisites: ["sec-owasp"]
links:
  - id: sec-owasp
    reason: WAF 是对抗 Top 10 风险的通用外围防线
  - id: sec-injection
    reason: WAF 常拦截注入类载荷但不能替代代码层根治
  - id: arch-ratelimit
    reason: 频次限制是反爬体系的核心组件
interview:
  q: WAF 的作用与局限？反爬体系怎么设计？
  points: WAF 按规则过滤常见攻击载荷、有误杀需灰度调参、不能替代代码修复；反爬靠频次统计、设备指纹、验证码与数据分级组合，兼顾体验与合规
sources:
  - name: 博客园：常见网络攻击及防御方法总结（XSS、SQL 注入等）
    url: https://www.cnblogs.com/yuezongke/p/17381914.html
  - name: 腾讯云开发者：熔断限流实战指南
    url: https://cloud.tencent.com/developer/article/2611797
---

## 生活类比

机场安检：WAF（Web Application Firewall，Web 应用防火墙）就像安检门，所有乘客（请求）登机（进入业务系统）前都要过一遍扫描，包里藏着刀（攻击特征）的当场拦下，干净旅客正常放行。

类比成立之处：都是「在外围按特征批量筛查、放行正常拦截可疑」，且都有**误拦**问题——安检偶尔扣下不合格的剃须刀（误杀正常请求），需要不断校准规则。类比失效之处：安检拦得住「危险物品」却拦不住「危险想法」——变形伪装的攻击载荷可以绕过规则，所以 WAF 只是纵深防御的一层，替代不了代码里的根本修复，也替代不了登机牌校验（业务鉴权）。

## 动画分镜

流量大路通向机房，WAF 是路上的第一道关卡：绿色请求快速通过，命中规则的红色请求被弹回并记录。镜头随后转到「爬虫治理」支线：同一来源的高频请求被频率曲线标记，弹出一层验证码，通过的人机继续访问，机器人被限速；最后是规则后台，运维对着误报样本调整规则灰度上线。

```steps
- title: 流量进入
  desc: 所有请求先抵达 WAF 检查层
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="70" height="44" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="34" y="92" font-size="12">外部流量</text><rect x="130" y="60" width="70" height="54" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="142" y="82" font-size="12">WAF</text><text x="142" y="100" font-size="12">检查</text><line x1="90" y1="87" x2="130" y2="87" stroke="#64748b"/><polygon points="130,87 120,82 120,92" fill="#64748b"/></svg>
- title: 规则匹配
  desc: 命中攻击特征的请求被当场拦截
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="100" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="46" y="68" font-size="12">正常 放行</text><rect x="30" y="105" width="100" height="36" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="46" y="128" font-size="12">命中 拦截</text><rect x="200" y="70" width="90" height="46" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="212" y="98" font-size="12">规则引擎</text><line x1="130" y1="63" x2="200" y2="86" stroke="#22c55e"/><line x1="130" y1="123" x2="200" y2="100" stroke="#ef4444"/></svg>
- title: 放行回源
  desc: 干净流量转发给后端业务服务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="70" width="80" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="46" y="97" font-size="12">WAF 放行</text><rect x="190" y="70" width="100" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="212" y="97" font-size="12">业务服务</text><line x1="110" y1="92" x2="190" y2="92" stroke="#22c55e"/><polygon points="190,92 180,87 180,97" fill="#22c55e"/><text x="118" y="82" font-size="12">干净流量</text></svg>
- title: 频次识别
  desc: 统计请求频率与行为特征发现爬虫
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><polyline points="50,120 90,116 130,118 170,60 210,44 250,40" fill="none" stroke="#ef4444"/><text x="150" y="34" font-size="12">同源频率陡增</text><rect x="60" y="136" width="140" height="30" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="76" y="156" font-size="12">判定疑似爬虫行为</text></svg>
- title: 分级处置
  desc: 按风险限速、弹验证码或临时封禁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="45" width="86" height="34" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="46" y="67" font-size="12">轻度 限速</text><rect x="30" y="92" width="86" height="34" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="46" y="114" font-size="12">中度 验证码</text><rect x="30" y="139" width="86" height="34" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="46" y="161" font-size="12">重度 封禁</text><rect x="190" y="85" width="100" height="44" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="206" y="112" font-size="12">风险分级</text><line x1="116" y1="62" x2="190" y2="98" stroke="#64748b"/><line x1="116" y1="109" x2="190" y2="107" stroke="#64748b"/><line x1="116" y1="156" x2="190" y2="118" stroke="#64748b"/></svg>
- title: 校准规则
  desc: 用误报样本回归验证再灰度上线
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="100" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="44" y="70" font-size="12">误报样本</text><text x="44" y="88" font-size="12">回归验证</text><rect x="190" y="50" width="100" height="44" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="204" y="70" font-size="12">新规则</text><text x="204" y="88" font-size="12">灰度上线</text><line x1="130" y1="72" x2="190" y2="72" stroke="#64748b"/><polygon points="190,72 180,67 180,77" fill="#64748b"/></svg>
```

## 正文讲解

代码审计再严密的系统，也难免有漏网之鱼。WAF 的价值是在流量抵达业务代码**之前**加一道过滤网：它按规则库检查 HTTP 请求的路径、参数、请求体，命中 SQL 注入特征、路径穿越、已知漏洞利用指纹的请求直接拦下。对于来不及修的老漏洞或三方组件的未知风险，WAF 常是唯一来得及上的止血手段。

但要用好它必须认清两点局限。其一，**规则可被绕过**：编码变形、注释拆分都能让载荷躲过特征匹配，所以 WAF 拦截了攻击不代表应用没漏洞，参数化查询、输出转义这些代码层修复一件都不能少。其二，**规则会误杀**：一条过严的规则可能把包含特殊字符的正常请求全部拦掉，所以新规则必须先灰度观察误报率，配上拦截日志的定期复盘。

**反爬虫**与 WAF 思路相通但目标不同：爬虫要的是数据，防护要抬高它的获取成本。常用组合拳是：频次统计发现「同一来源每秒数百次」的异常；设备指纹与行为分析区分人与脚本；验证码拦截自动化工具；对登录后的数据接口做**数据分级与脱敏**，让爬到手的数据也价值有限。值得注意的是反爬要守住两条边界——不能误伤正常用户（大促期间验证码轰炸是灾难），也要遵守合规要求（对搜索引擎爬虫按协议区别对待，而非一刀切）。

```quiz
- type: multi
  question: 关于 WAF 的定位与使用，下列说法正确的有？
  options:
    - WAF 拦截了某次攻击，不代表应用本身没有漏洞，代码层修复仍不可少
    - 新规则上线前应观察误报率，避免误杀正常请求
    - 有了 WAF 就可以不再做输入校验与参数化查询
    - WAF 主要工作在应用层，对 HTTP 请求内容做检查
  answer: [0, 1, 3]
  explain: |-
    选项 0 正确：WAF 是基于特征的外围过滤，变形载荷可以绕过，它属于纵深防御的一层而非根治。
    选项 1 正确：误杀直接伤害正常用户，规则必须灰度验证、依据拦截日志持续校准。
    选项 2 错误：参数化查询与输入校验是根治手段，WAF 只是外围兜底，用兜底替代根治是方向性错误。
    选项 3 正确：WAF 解析 HTTP 协议内容做规则匹配，工作在应用层，区别于只看地址端口的网络层防火墙。
- type: scenario
  scenario: |-
    数据平台的行情接口发现：某一 IP 段以每秒约 500 次的频率请求该接口，UA 伪装成正常浏览器，
    抓取的是需要登录才能看的行情数据。直接封禁整个 IP 段会影响同段公司出口的正常用户。
  question: 最合理的治理组合是？
  options:
    - 频次限速、行为验证码、强化登录态校验与数据脱敏分级，必要时对异常账号限流
    - 直接封禁整个 IP 段，一劳永逸
    - 把接口数据全部下线，等爬虫放弃
    - 在页面加一句「禁止爬取」的声明，从法律上解决
  answer: 0
  explain: |-
    选项 0 正确：多手段组合抬高获取成本并保护数据价值，分级别一刀切，兼顾防护与正常用户体验。
    选项 1 错误：同一出口段存在正常用户，整段封禁是明显误杀，攻击者换个出口即可绕开。
    选项 2 错误：因噎废食，业务可用性是底线，不能为了反爬停止服务。
    选项 3 错误：页面声明没有技术约束力，挡不住任何自动化抓取。
- type: code
  question: 请实现简易 WAF 的拦截判定函数 wafCheck(blocklist, url)。blocklist 是拦截关键词数组，url 中（忽略大小写）包含任意一个关键词即返回字符串 block，否则返回字符串 pass
  entry: wafCheck
  starter: |-
    function wafCheck(blocklist, url) {
      // 把 url 转小写后，逐一检查每个关键词是否出现
      // 命中任意关键词返回 "block"，全部未命中返回 "pass"
    }
  tests:
    - input: [["union select", "../"], "/api?id=1 UNION SELECT *"]
      expect: "block"
      name: 命中关键词忽略大小写
    - input: [["union select", "../"], "/api/user?id=7"]
      expect: "pass"
      name: 未命中放行
    - input: [[], "/anything"]
      expect: "pass"
      name: 空规则全部放行
    - input: [["../etc"], "/static/../../etc/passwd"]
      expect: "block"
      name: 命中路径穿越关键词
  solution: |-
    function wafCheck(blocklist, url) {
      const lower = String(url).toLowerCase();
      for (const word of blocklist) {
        if (lower.indexOf(String(word).toLowerCase()) >= 0) {
          return "block";
        }
      }
      return "pass";
    }
  hint: 统一把 url 与关键词都转成小写再匹配，子串判断用 indexOf 大于等于零
```
