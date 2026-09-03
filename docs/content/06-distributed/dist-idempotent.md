---
id: dist-idempotent
title: 幂等设计
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 同一请求执行多次与一次效果相同,让重试与重复消息变得安全
prerequisites: [dist-retry]
links:
  - id: dist-retry
    reason: 幂等是重试机制敢开的安全前提
  - id: mq-duplicate
    reason: 消息至少一次投递必然重复,消费端靠幂等兜底
interview:
  q: 接口非幂等时,工程上有哪些幂等化手段?
  points: 唯一业务键加数据库唯一约束兜底、幂等键去重表记录首次结果、状态机单向流转、前端防抖配合后端校验;核心是先识别操作天然是否幂等,再选层级兜底
sources:
  - name: 美团技术团队：资金安全治理之对账体系建设
    url: https://tech.meituan.com/2018/03/21/balance-accounts.html
  - name: Javabetter 面渣逆袭：分布式八股
    url: https://javabetter.cn/sidebar/sanfene/fenbushi.html
---

## 生活类比

电梯里的「关门」按钮,你连按十次,门也只关一次——按多次和按一次效果一样,这就是幂等。ATM 取款则相反:如果系统把你的第二次点击当成一笔新交易,你就取了两笔钱。所以银行在柜台后加了一本「流水簿」:每笔交易带唯一流水号,同一流水号第二次来,柜员翻到那条记录,直接把上次的结果念给你,而不再动账。

类比成立的地方:流水号对应幂等键(Idempotency Key),「查过流水就不重复动账」正是去重表的工作方式;效果一致而次数无关,是幂等的精确定义。

类比失效的地方:电梯按钮是单机瞬时状态,按完即忘也不出事;而分布式幂等要**跨机器、跨时间**记住「处理过什么」,必须落到存储(数据库唯一索引、Redis 记录)上,还要考虑记录保留多久、并发两个相同请求同时到达怎么判重——这些复杂度电梯按钮完全没有。

## 动画分镜

用户双击支付按钮,同一笔订单两个一模一样的请求先后飞出;第一个请求建立「已处理」标记并扣款,第二个请求撞上标记被直接返回首次结果;依次展示三种实现层:数据库唯一索引挡住重复插入、去重表登记流水、订单状态机拒绝二次支付;收尾对比天然幂等与非幂等操作清单。

```steps
- title: 双击的代价
  desc: 网络超时重试加用户连点,同一请求飞出两次
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="84" height="48" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="34" y="80" font-size="12">用户支付</text><text x="34" y="96" font-size="12">连点两下</text><rect x="220" y="60" width="80" height="48" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="236" y="89" font-size="13">支付服务</text><line x1="104" y1="72" x2="216" y2="72" stroke="#06b6d4"/><text x="120" y="64" font-size="12">请求1</text><line x1="104" y1="96" x2="216" y2="96" stroke="#ca8a04" stroke-dasharray="5 4"/><text x="120" y="116" font-size="12">请求2 重复</text></svg>
- title: 幂等的定义
  desc: 执行一次与执行多次的最终效果完全相同
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="90" r="30" fill="#dcfce7" stroke="#16a34a"/><text x="46" y="86" font-size="12">执行1次</text><text x="46" y="102" font-size="12">结果R</text><circle cx="250" cy="90" r="30" fill="#dcfce7" stroke="#16a34a"/><text x="222" y="86" font-size="12">执行N次</text><text x="222" y="102" font-size="12">仍是R</text><line x1="102" y1="90" x2="218" y2="90" stroke="#16a34a"/><polygon points="214,86 224,90 214,94" fill="#16a34a"/><polygon points="106,86 96,90 106,94" fill="#16a34a"/><text x="120" y="160" font-size="12">次数无关 效果恒等</text></svg>
- title: 天然幂等名单
  desc: 固定值更新与删除天然幂等,累加与插入不幂等
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="30" width="130" height="38" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="46" font-size="12">天然幂等</text><text x="30" y="60" font-size="12">设置值 删除 条件更新</text><rect x="170" y="30" width="130" height="38" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="180" y="46" font-size="12">天然不幂等</text><text x="180" y="60" font-size="12">插入 自增 扣减</text><rect x="60" y="96" width="200" height="40" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="72" y="114" font-size="12">改造思路</text><text x="72" y="128" font-size="12">把累加改成按键设置 绝对值</text></svg>
- title: 幂等键去重
  desc: 客户端生成唯一键,服务端查重返回首次结果
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="66" width="76" height="44" rx="8" fill="#e0f2fe" stroke="#64748b"/><text x="32" y="86" font-size="12">请求</text><text x="36" y="100" font-size="12">id=k1</text><rect x="130" y="50" width="76" height="76" rx="8" fill="#cffafe" stroke="#06b6d4"/><text x="140" y="76" font-size="13">服务端</text><text x="138" y="96" font-size="12">查去重表</text><text x="138" y="112" font-size="12">k1已存在</text><rect x="238" y="66" width="66" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="248" y="86" font-size="12">返回首次</text><text x="248" y="100" font-size="12">结果</text><line x1="96" y1="88" x2="128" y2="88" stroke="#06b6d4"/><line x1="206" y1="88" x2="236" y2="88" stroke="#16a34a"/><text x="88" y="160" font-size="12">不再扣第二次款</text></svg>
- title: 唯一索引兜底
  desc: 数据库唯一约束拦下并发重复,重复插入直接报错
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="56" width="120" height="64" rx="8" fill="#f8fafc" stroke="#64748b"/><text x="42" y="78" font-size="12">订单表</text><rect x="42" y="86" width="96" height="12" fill="#dcfce7" stroke="#16a34a"/><text x="48" y="96" font-size="12">订单号 唯一</text><rect x="180" y="46" width="110" height="30" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="190" y="66" font-size="12">首插 成功</text><rect x="180" y="96" width="110" height="30" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="190" y="116" font-size="12">再插 冲突拒绝</text><line x1="150" y1="76" x2="178" y2="62" stroke="#16a34a"/><line x1="150" y1="100" x2="178" y2="110" stroke="#ef4444"/></svg>
- title: 状态机限流
  desc: 订单只允许待支付到已支付单向流转,二次支付被拒
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="24" y="66" width="86" height="40" rx="8" fill="#fef9c3" stroke="#ca8a04"/><text x="34" y="91" font-size="13">待支付</text><rect x="200" y="66" width="86" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="210" y="91" font-size="13">已支付</text><line x1="110" y1="86" x2="196" y2="86" stroke="#16a34a"/><polygon points="192,82 202,86 192,90" fill="#16a34a"/><text x="118" y="72" font-size="12">仅此方向</text><text x="118" y="140" font-size="12">已支付状态拒收再次支付</text></svg>
```

## 正文讲解

一次真实故障:支付回调超时,支付网关按重试策略又发了一次,商户系统老代码没有判重,同一笔订单**扣了两次库存、发了两次货**。复盘时的结论只有一句——「接口不幂等」。幂等(Idempotency)是分布式系统的地基性要求:**同一操作执行一次和执行多次,最终效果完全相同**。只要系统里存在超时重试、消息重复投递、用户连点,幂等就不是可选项而是底线。

动手之前先分类。有些操作**天然幂等**:把用户昵称设为「张三」,执行一百次结果一样;按 ID 删除、带唯一条件的更新同理。有些**天然不幂等**:插入一条新记录、余额减 100、计数器加一——每次执行都产生新效果,重复执行就是事故。改造思路也顺理成章:把「相对变化」改成「绝对设置」(计数改成按版本设置),或者给它加上「判重」的外壳。

工程上常见的四层防线,按可靠性从低到高:一是**前端防抖**——按钮点击后置灰,挡住手抖,但拦不住重发请求,只能算体验优化;二是**幂等键**——客户端为每个业务动作生成全局唯一键(如订单号),服务端处理前先查键,存在则直接返回首次结果;三是**数据库唯一约束**——把幂等键建成唯一索引,即使两个相同请求并发到达,数据库也只放行一个,其余报错,这是最硬的兜底;四是**状态机**——订单只允许「待支付到已支付」的单向流转,非法流转直接拒绝,天然免疫重复支付。

注意一个前提:幂等记录要考虑**保留时长**(保留一天还是一周)和**并发窗口**(去重查询与写入本身要原子)。主流实践是「业务键 + 唯一索引」打底,Redis 缓存判重提速,状态机管核心流程,层层设防。

```quiz
- type: multi
  question: 以下哪些操作属于「天然幂等」,无需额外改造即可安全重试?(多选)
  options:
    - 将用户昵称更新为固定值「张三」
    - 向账单表插入一条新流水记录
    - 按 ID 删除指定文件
    - 账户余额增加 50 元
  answer: [0, 2]
  explain: |-
    选项0正确:设置为固定值,执行多少次最终状态都一样,天然幂等。
    选项1错误:每次插入都会新增一条记录,重复执行产生多条重复流水,效果随次数变化,不幂等。
    选项2正确:第一次删除后目标已不存在,后续删除无效果可言,最终状态不变,天然幂等。
    选项3错误:每次执行余额都再涨 50,重复重试就是重复加钱,典型的非幂等操作,需要幂等键或绝对值化改造。
- type: scenario
  scenario: |-
    会员购接口调用支付服务扣 99 元。支付服务处理成功但响应在网络中丢失,调用方按策略重试,携带相同的业务请求号 order-2026-001。支付服务的老版本实现里,扣款 SQL 是「update account set balance = balance - 99 where uid = 88」,收到重试请求后原样再执行了一遍。
  question: 指出故障成因,并按「幂等键加唯一约束、状态机」的思路给出分层改造方案
  options:
    - 成因是重试策略错误,应当取消重试;改造只需把超时时间调大避免触发重试
    - 成因是扣款操作非幂等且服务端未判重;应将请求号作为幂等键建唯一约束,先查重再执行,并引入订单状态机让已支付订单拒绝二次支付
    - 成因是数据库性能不足导致响应丢失;应升级数据库配置并增加连接池
    - 成因是金额 99 是奇数导致的精度问题;应改为整数金额并使用 decimal
  answer: 1
  explain: |-
    选项0错误:重试是对抗瞬时故障的必要手段,取消重试会让可用性倒退;把超时调大也无法消灭响应丢失,只是降低触发频率,重复扣款隐患仍在。
    选项1正确:balance=balance-99 是典型的非幂等相对更新,服务端又没有按请求号判重,重试必然双扣;改造分两层——请求号建唯一索引,同一请求号二次到达直接返回首次结果,数据库层兜住并发;订单加状态机,已支付状态下拒绝再次扣款,业务层再兜一道。
    选项2错误:响应丢失是网络行为,与数据库性能无因果;即便换更强的数据库,非幂等加重试的组合依旧会双扣。
    选项3错误:99 元不存在精度问题,金额形式与重复扣款毫无关系;decimal 是记账精度实践,治不了幂等缺失。
- type: code
  question: 实现幂等去重执行器。编写 dedupeExec(requests)：requests 为二元组数组,元素形如 [reqId, amount];按顺序处理请求,reqId 首次出现时执行并把 amount 收入结果,重复出现的 reqId 跳过;返回实际执行金额按序组成的数组
  entry: dedupeExec
  starter: |-
    function dedupeExec(requests) {
      // 用对象记录已出现过的 reqId
      // 首次出现的金额加入结果,重复的跳过
      return [];
    }
  tests:
    - input: [[["r1", 100], ["r2", 50], ["r1", 100]]]
      expect: [100, 50]
      name: 重复请求被跳过
    - input: [[["a", 1], ["a", 1], ["a", 1]]]
      expect: [1]
      name: 三连重复只执行一次
    - input: [[]]
      expect: []
      name: 空请求列表
    - input: [[["x", 10], ["y", 20], ["x", 10], ["y", 20], ["z", 30]]]
      expect: [10, 20, 30]
      name: 交错重复按序执行
  solution: |-
    function dedupeExec(requests) {
      const seen = {};
      const executed = [];
      for (const item of requests) {
        const id = item[0];
        const amount = item[1];
        if (seen[id]) {
          continue;
        }
        seen[id] = true;
        executed.push(amount);
      }
      return executed;
    }
  hint: 判重要在执行之前完成,顺序遍历一次即可
```
