---
id: dist-config
title: 配置中心
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 把易变配置从代码剥离集中托管,变更秒级推送全网实例生效
prerequisites: [dist-why]
links:
  - id: arch-microservice
    reason: 微服务实例成百上千,配置中心是治理的前置设施
  - id: mq-why
    reason: 配置变更的推送与发布订阅思想一脉相承
  - id: sec-release
    reason: 配置灰度发布与代码灰度共用同一套风险控制思路
interview:
  q: 配置中心和把配置放本地文件相比,核心优势是什么?
  points: 集中管理一次修改全网生效、变更实时推送无需重启、支持灰度与一键回滚、有审计与权限;同时要用本地快照兜底,避免配置中心自身成为单点
sources:
  - name: JavaGuide：2026 最新分布式系统面试题总结
    url: https://javaguide.cn/distributed-system/distributed-system-interview-questions.html
  - name: 掘金：【微服务&分布式】八股总结
    url: https://juejin.cn/post/7399985797539758090
---

## 生活类比

全国连锁奶茶店的价目表管理,有两种做法。做法一:价格**刻在每家店的墙上**——想改一次价格,工程队跑遍全国三千家店重新刻字,刻错一家就是价格事故(配置硬编码)。做法二:价格由**总部统一发布到各店电子屏**——总部改一处,全国秒级刷新;新价格先推给 3 家试点店卖一天(灰度),卖砸了一键切回旧价(回滚);每次改价都有记录可查谁批的(审计)。

类比成立的地方:电子屏对应客户端长连接或长轮询监听,试点店对应灰度发布,切回旧价对应版本回滚,审批记录对应变更审计——配置中心的四件套齐了。

类比失效的地方:价目表错了顾客看错价格,损失有限;而服务的数据库连接串、线程池大小配错了,服务**当场起不来或雪崩**。所以配置中心比价目表严格得多:推送前要有格式校验与告警阈值检查,失败时客户端要有**本地快照兜底**——配置中心挂了,服务还能用上一次的正确配置启动,绝不能让配置系统自己变成全局单点。

## 动画分镜

先演「改个超时要重新打包发布 200 台机器」的痛苦;配置中心登场:配置入库,服务启动拉取、运行中通过长轮询监听;一条变更从控制台发出,沿推送链路到达全网实例,仪表读数跳变;演示灰度——先推 5 台观察,再全量;最后是本地快照兜底画面。

```steps
- title: 散落之痛
  desc: 超时参数写死在代码,改一次要重新发布全部实例
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="40" width="70" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="60" font-size="12">实例1</text><rect x="24" y="88" width="70" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="108" font-size="12">实例2</text><rect x="24" y="136" width="70" height="32" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="156" font-size="12">实例N</text><rect x="170" y="80" width="120" height="48" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="180" y="100" font-size="12">每台都埋着</text><text x="180" y="116" font-size="12">同样的硬编码</text><text x="104" y="26" font-size="12">改配置等于全量重新发布</text></svg>
- title: 配置入库
  desc: 配置集中存储带版本号,服务启动时拉取快照
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="110" height="60" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="34" y="84" font-size="13">配置中心</text><text x="34" y="104" font-size="12">v12 超时500ms</text><rect x="200" y="66" width="96" height="44" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="216" y="93" font-size="13">服务实例</text><line x1="130" y1="90" x2="198" y2="88" stroke="#06b6d4"/><polygon points="194,84 204,88 194,92" fill="#06b6d4"/><text x="136" y="76" font-size="12">启动拉取</text><text x="52" y="150" font-size="12">配置带版本号 可追溯</text></svg>
- title: 变更推送
  desc: 控制台改值后经长轮询或长连接实时下发全网
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="80" height="44" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="32" y="86" font-size="12">控制台</text><text x="32" y="100" font-size="12">改为600ms</text><rect x="130" y="66" width="70" height="44" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="140" y="86" font-size="12">配置中心</text><text x="140" y="100" font-size="12">v13</text><rect x="240" y="30" width="66" height="34" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="252" y="52" font-size="12">实例A</text><rect x="240" y="126" width="66" height="34" rx="6" fill="#e0f2fe" stroke="#64748b"/><text x="252" y="148" font-size="12">实例B</text><line x1="100" y1="88" x2="128" y2="88" stroke="#ca8a04"/><line x1="200" y1="80" x2="238" y2="52" stroke="#06b6d4"/><line x1="200" y1="96" x2="238" y2="140" stroke="#06b6d4"/><text x="90" y="170" font-size="12">秒级生效 无需重启</text></svg>
- title: 灰度与回滚
  desc: 变更先推小比例实例,观察指标正常再全量
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="40" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="30" y="58" font-size="12">第一批 5% 实例</text><text x="30" y="72" font-size="12">观察错误率</text><rect x="20" y="96" width="130" height="40" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="114" font-size="12">指标正常 全量</text><text x="30" y="128" font-size="12">异常一键回滚v12</text><rect x="180" y="60" width="110" height="56" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="192" y="84" font-size="12">版本历史</text><text x="192" y="100" font-size="12">随时可回退</text></svg>
- title: 本地快照兜底
  desc: 配置中心不可用时,客户端用最近快照继续服务
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="90" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="32" y="86" font-size="12">配置中心</text><text x="32" y="100" font-size="12">连接失败</text><rect x="200" y="66" width="100" height="44" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="212" y="86" font-size="13">服务实例</text><text x="212" y="100" font-size="12">读本地快照v12</text><line x1="110" y1="88" x2="198" y2="88" stroke="#ef4444" stroke-dasharray="5 4"/><text x="118" y="76" font-size="12">不可达</text><text x="60" y="150" font-size="12">绝不让配置系统成为单点</text></svg>
```

## 正文讲解

一个真实场景:线上接口偶发超时,值班同学判断要把下游超时从 500 毫秒调到 800 毫秒。如果这个值写死在代码里,意味着改一行代码、走完编译打包发布流程、滚动重启全部 200 台实例——最快也要半小时,而故障每分钟都在烧钱。更别提数据库连接串、限流阈值、开关这类**天生多变**的值。把「会变的参数」从「不变的代码」里剥离出来,集中到一处管理、按需推送,这就是配置中心(Configuration Center)的存在意义。

它提供四项核心能力。**集中管理**:所有服务的配置按「应用 + 环境 + 分组」组织在服务端,带版本号,谁改的、何时改的、改了什么,全程留痕可审计。**实时推送**:客户端启动时拉取全量快照,运行中通过**长轮询**(客户端挂起请求,服务端有变更立即响应)或长连接监听变更,收到后刷新内存并触发回调——这就是电子屏自动刷新的实现。**灰度与回滚**:变更可以先推给一小批实例,观察错误率与延迟指标正常再全量;出问题按版本号一键回退,秒级止血。**权限与审计**:核心配置(如支付开关)的修改需要审批,防止误操作直连生产。

配置中心自身的可用性设计反而最值得琢磨:它管着全网的「命脉参数」,一旦宕机是不是全网瘫痪?正确设计是**降级而非依赖**:客户端把每次拉到的配置快照持久化在本地,配置中心不可达时用最近快照继续服务,恢复后再追赶;推送失败不阻塞主流程。一句话,配置中心要做到「**在,更好;不在,不影响**」,这才是基础设施该有的姿态。

```quiz
- type: single
  question: 以下哪类内容最不适合放进配置中心管理?
  options:
    - 数据库连接池大小的阈值参数
    - 功能开关,如是否开启新的推荐算法
    - 每个用户的实时购物车明细
    - 限流规则的阈值配置
  answer: 2
  explain: |-
    选项0错误:连接池大小是典型的运行参数,需要随时调整,正是配置中心的用武之地。
    选项1错误:功能开关要求不改代码即可启停功能,配置中心加灰度能力是标准做法。
    选项2正确:购物车明细是高频读写的业务数据,每个用户不同且实时变化,属于数据库或缓存的职责;把业务数据放配置中心既撑不住写入量,也完全用不上推送与版本模型。
    选项3错误:限流阈值需要根据线上状况动态调整,推送秒级生效,是配置中心的经典场景。
- type: scenario
  scenario: |-
    某团队将数据库密码存进配置中心。安全要求定期轮换密码:数据库侧先生成新密码,此时新旧密码在一段时间内都有效;团队希望在不停机的前提下完成切换。他们的服务是多实例部署,每个实例维护自己的数据库连接池。
  question: 给出基于配置中心的不停机轮换步骤,并说明每一步为什么必要
  options:
    - 直接在配置中心改成新密码并全网推送,所有实例立即用新密码重建连接即可,一步到位
    - 先推新密码并让连接池热刷新建新连接,等旧连接排空后,再通知数据库废弃旧密码;顺序保证任何时刻实例都有可用连接
    - 先停掉全部服务,改好密码后整体重启,最简单也最不容易出错
    - 把密码写死在每个实例的本地文件里轮换,避免配置中心出问题影响密码
  answer: 1
  explain: |-
    选项0错误:部分实例可能在推送间隙仍持旧密码连接,若数据库立刻作废旧密码,这些实例全部断连;且「立即重建」没有处理在途事务的收尾,可能报错。一步硬切正是停机事故的常见来源。
    选项1正确:利用新旧密码并存的窗口期,先推送配置触发连接池热刷新、以新密码建立连接,旧连接自然处理完在途请求后排空;确认全网实例都已切换,再让数据库作废旧密码。每一步都保证系统处于「至少一种密码可用」的状态,这是不停机轮换的核心。
    选项2错误:整体重启就是停机发布,与「不停机」目标背道而驰,只适合无法热刷新的古老系统,不应作为首选。
    选项3错误:散落本地文件回到了「改配置等于全量发布」的老路,还失去了审计、灰度与一致性保障;配置中心不可用的风险应由本地快照兜底解决,而不是弃用配置中心。
- type: code
  question: 实现配置合并逻辑。编写 mergeConfig(defaults, env)：defaults 为默认配置对象,env 为环境覆盖配置对象;返回一个新对象,默认配置的全部键在前,环境配置的键覆盖同名默认值,不得修改入参对象
  entry: mergeConfig
  starter: |-
    function mergeConfig(defaults, env) {
      // 复制 defaults 的所有键值
      // 再用 env 的键值覆盖同名键
      // 返回新对象,不改动入参
      return null;
    }
  tests:
    - input: [{ "timeout": 3, "retry": 1 }, { "timeout": 5 }]
      expect: { "timeout": 5, "retry": 1 }
      name: 环境配置覆盖默认值
    - input: [{ "a": 1 }, {}]
      expect: { "a": 1 }
      name: 空环境配置保持默认
    - input: [{}, { "b": 2 }]
      expect: { "b": 2 }
      name: 环境新增键保留
    - input: [{ "x": 1 }, { "y": 2 }]
      expect: { "x": 1, "y": 2 }
      name: 两侧键合并共存
  solution: |-
    function mergeConfig(defaults, env) {
      const out = {};
      for (const k in defaults) {
        out[k] = defaults[k];
      }
      for (const k in env) {
        out[k] = env[k];
      }
      return out;
    }
  hint: 先浅拷贝默认配置再覆盖,注意返回新对象而非改动 defaults
```
