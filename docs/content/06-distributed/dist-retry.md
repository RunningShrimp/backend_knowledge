---
id: dist-retry
title: 超时、重试与退避
module: 06-分布式系统
level: L2
hot2026: false
oneLiner: 网络只有不确定没有失败,用超时切割等待,退避加抖动对冲抖动
prerequisites: [dist-rpc]
links:
  - id: dist-idempotent
    reason: 只有幂等操作才敢放心重试,两者是固定搭配
  - id: arch-circuit
    reason: 重试风暴压垮下游时,熔断是最后的兜底阀门
  - id: mq-duplicate
    reason: 消息消费失败重试同样遵循退避与上限原则
interview:
  q: 为什么重试要加指数退避和随机抖动?
  points: 下游故障时固定间隔重试会让请求量成倍放大形成重试风暴;指数退避逐次拉长间隔给下游喘息,随机抖动打散重试时刻避免调用方同步踩踏;同时必须设次数上限并只重试幂等操作
sources:
  - name: JavaGuide：2026 最新分布式系统面试题总结
    url: https://javaguide.cn/distributed-system/distributed-system-interview-questions.html
  - name: Javabetter 面渣逆袭：分布式八股
    url: https://javabetter.cn/sidebar/sanfene/fenbushi.html
---

## 生活类比

你打电话订外卖,商家电话占线(超时)。你的选择有两种:挂断后**每隔一秒准时重拨**——全城饥饿的人都这么干,中继线路瞬间被打爆,谁也打不进去;或者**第一次等 1 秒再拨,还不通等 2 秒、4 秒、8 秒**,间隔越拉越长,并且在等待时间上掷个骰子稍微加减几秒,避免大家「同一秒一起拨」。

类比成立的地方:占线往往意味着线路资源紧张(下游过载),此时最理性的策略是降低拨打频率、给对方喘息——这正是指数退避(Exponential Backoff)的本质;骰子对应抖动(Jitter),防止所有调用方在同一时刻齐射。

类比失效的地方:电话占线你听得出来,网络超时你**不知道请求到底到了没有**,所以重试前还必须确认操作是幂等的,否则可能重复下单;另外电话没有「重试预算」的概念,而生产系统要统计重试比例,超过预算就干脆放弃或熔断,别让重试本身变成事故。

## 动画分镜

时间轴上先出现一次请求超时的红点;固定间隔重试模式下,三个调用方的重试点整齐对齐,汇成一堵打向下游的红色流量墙;切换为指数退避,每个调用方的重试点逐次拉稀,再叠加抖动后彻底错开;最后标出重试上限与熔断线。

```steps
- title: 超时切一刀
  desc: 给每次调用设时间预算,到点放弃转下一步
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="90" x2="300" y2="90" stroke="#94a3b8"/><circle cx="50" cy="90" r="7" fill="#06b6d4"/><text x="38" y="70" font-size="12">发出请求</text><line x1="170" y1="60" x2="170" y2="120" stroke="#ef4444"/><text x="146" y="50" font-size="12">超时线</text><text x="180" y="140" font-size="12">到线未回即视为失败</text><text x="24" y="164" font-size="12">不设预算就可能无限等</text></svg>
- title: 盲目重试
  desc: 固定间隔立刻重试,失败流量成倍放大
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="40" cy="40" r="5" fill="#06b6d4"/><circle cx="40" cy="80" r="5" fill="#06b6d4"/><circle cx="40" cy="120" r="5" fill="#06b6d4"/><line x1="46" y1="40" x2="120" y2="40" stroke="#ef4444"/><line x1="46" y1="80" x2="120" y2="80" stroke="#ef4444"/><line x1="46" y1="120" x2="120" y2="120" stroke="#ef4444"/><circle cx="126" cy="40" r="5" fill="#ef4444"/><circle cx="126" cy="80" r="5" fill="#ef4444"/><circle cx="126" cy="120" r="5" fill="#ef4444"/><line x1="132" y1="40" x2="206" y2="40" stroke="#ef4444"/><line x1="132" y1="80" x2="206" y2="80" stroke="#ef4444"/><line x1="132" y1="120" x2="206" y2="120" stroke="#ef4444"/><rect x="210" y="60" width="90" height="60" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="222" y="86" font-size="13">下游</text><text x="218" y="104" font-size="12">请求翻四倍</text></svg>
- title: 指数退避
  desc: 1 秒 2 秒 4 秒逐次拉长,给下游喘息窗口
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="140" x2="300" y2="140" stroke="#94a3b8"/><circle cx="30" cy="140" r="6" fill="#06b6d4"/><text x="20" y="164" font-size="12">首次</text><circle cx="90" cy="120" r="6" fill="#06b6d4"/><text x="78" y="106" font-size="12">等1秒</text><circle cx="170" cy="96" r="6" fill="#06b6d4"/><text x="158" y="82" font-size="12">等2秒</text><circle cx="260" cy="70" r="6" fill="#06b6d4"/><text x="248" y="56" font-size="12">等4秒</text><path d="M 34 136 Q 60 132 88 121" stroke="#94a3b8" fill="none"/><path d="M 96 118 Q 130 108 168 97" stroke="#94a3b8" fill="none"/><path d="M 176 93 Q 216 84 256 72" stroke="#94a3b8" fill="none"/></svg>
- title: 随机抖动
  desc: 退避时长加减随机量,错开调用方同步齐射
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="90" x2="300" y2="90" stroke="#94a3b8"/><circle cx="80" cy="60" r="5" fill="#06b6d4"/><text x="60" y="46" font-size="12">调用方甲</text><circle cx="96" cy="90" r="5" fill="#16a34a"/><text x="76" y="120" font-size="12">调用方乙</text><circle cx="120" cy="120" r="5" fill="#ca8a04"/><text x="120" y="150" font-size="12">调用方丙 重试点错开</text><text x="196" y="60" font-size="12">若不加抖动</text><text x="196" y="80" font-size="12">三点会重合为一</text></svg>
- title: 次数上限
  desc: 设重试上限与重试预算,超限即放弃并告警
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="150" x2="290" y2="150" stroke="#94a3b8"/><circle cx="60" cy="150" r="6" fill="#06b6d4"/><circle cx="120" cy="150" r="6" fill="#06b6d4"/><circle cx="180" cy="150" r="6" fill="#06b6d4"/><line x1="230" y1="120" x2="230" y2="160" stroke="#ef4444"/><text x="200" y="110" font-size="12">第4次 放弃</text><rect x="240" y="60" width="66" height="40" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="250" y="84" font-size="12">转降级</text><text x="30" y="40" font-size="12">重试预算比如占总量10%</text></svg>
- title: 只重幂等
  desc: 非幂等操作先拿幂等键,否则宁可放弃不重试
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="40" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="30" y="58" font-size="12">查询类</text><text x="30" y="72" font-size="12">放心重试</text><rect x="20" y="100" width="130" height="40" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="30" y="118" font-size="12">扣款类</text><text x="30" y="132" font-size="12">先加幂等键</text><rect x="180" y="70" width="120" height="44" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="192" y="88" font-size="12">无键不重试</text><text x="192" y="104" font-size="12">人工或补偿兜底</text></svg>
```

## 正文讲解

调用下游接口,最怕听到的一句话是「超时了」。上一节说过,RPC 的超时意味着**结果未知**——请求可能根本没到,也可能已经执行成功、只是响应丢了。于是有了重试:再试一次,大概率能撞上一次成功。但把「重试」写进生产代码,远不止一个 for 循环。

第一课是**超时预算**:每次调用都必须有超时,否则一次网络故障就能让线程无限挂起,连接池被慢慢占干。预算通常按「正常耗时的分位数留出余量」来定,并且调用链逐层收紧,外层的总预算必须盖住内层各段之和。

第二课是**指数退避(Exponential Backoff)**。下游过载或故障时,它的恢复需要时间;固定间隔重试等于持续施加同样大的压力,而且所有调用方的重试几乎同步发生——原始 1 倍流量,重试 3 次就放大到 4 倍,下游刚要缓过来又被这堵「重试墙」拍死,这就是重试风暴,是连锁故障最常见的导火索。指数退避把第 n 次重试的等待设为 base×factor 的 n 次幂(如 100ms、200ms、400ms),失败越多次等得越久,给下游留出恢复窗口。再叠加**随机抖动(Jitter)**,把每家的等待时间上下浮动一点,避免同一毫秒齐射。

第三课是**边界**:重试次数必须有上限;大流量服务还要有**重试预算**——当重试请求占比超过预算(如 10%),说明下游整体不行了,剩余请求直接失败或降级,别再火上浇油;最后,只对幂等操作或带幂等键的操作重试,否则超时的扣款重试一次,钱就多扣一次。退避解决「什么时候重试」,幂等解决「敢不敢重试」,二者缺一不可。

```quiz
- type: single
  question: 下游服务因流量过载开始大量超时,调用方的重试策略中,加入指数退避与随机抖动的核心目的是什么?
  options:
    - 让单个请求的延迟变得更稳定、更可预测
    - 逐次拉开重试间隔并错开各调用方的重试时刻,避免重试流量同步放大压垮正在恢复的下游
    - 提高每次重试的成功率,因为等得越久网络丢包率越低
    - 减少调用方自身的 CPU 消耗,降低重试的计算成本
  answer: 1
  explain: |-
    选项0错误:退避与抖动改变的是重试的时机分布,并不改善单次请求自身的延迟稳定性。
    选项1正确:下游过载时最怕的是恢复窗口内再被齐射打回谷底;指数退避让失败越多等得越久,抖动把各调用方的重试时刻打散,两者配合把重试从「集中轰炸」变成「零星试探」,给下游喘息空间。
    选项2错误:等待时间与丢包率没有这种因果;重试成功的根本原因是下游恢复,退避只是等待下游恢复的节奏策略。
    选项3错误:重试的成本大头是网络请求与下游负载,CPU 计算可忽略;该策略的目标是保护下游而非省自己的 CPU。
- type: scenario
  scenario: |-
    大促秒杀开始,优惠券服务瞬间过载,平均响应从 50ms 恶化到持续超时。上游订单服务当时的配置是:超时 200ms,失败后固定间隔 100ms 重试,最多重试 3 次,重试不区分接口。故障期间订单服务的调用量只占优惠券服务原始压力的四分之一,但优惠券服务 CPU 长期 100%,彻底瘫痪,且因为订单服务线程被超时重试占满,下单主流程也挂了。
  question: 指出该重试配置的问题,并给出一套完整整改方案
  options:
    - 问题只在超时太长,改成 10ms 并保持固定重试即可;重试逻辑无需改动
    - 问题在固定间隔重试叠加高并发形成重试风暴,且对非幂等接口盲目重试;应改为指数退避加抖动、设次数与重试预算、仅对幂等或带幂等键的接口重试,并配合熔断降级
    - 应该取消所有重试,任何失败都直接返回错误给用户,不做任何补偿
    - 把重试次数从 3 次加到 10 次,多试总能成功,提高整体成功率
  answer: 1
  explain: |-
    选项0错误:超时确实可以收紧,但固定间隔重试在过载场景下仍会同步齐射放大流量,风暴机制原样保留,下游照样被拍死。
    选项1正确:案例中 1 倍原始流量经 3 次重试可放大到约 4 倍,过载的下游被彻底压垮,上游线程池又被占满引发连锁故障;整改需同时做四件事:退避加抖动错峰、限制次数与重试预算、只重试幂等操作、下游持续失败时熔断并走降级,这是标准的重试治理组合。
    选项2错误:完全取消重试会把瞬时抖动(网络抖一下、请求恰好撞上发布)全部变成用户可见失败,可用性大幅倒退;正确方向是「有边界的重试」,不是「零重试」。
    选项3错误:在下游已过载时增加重试次数只会把流量放大到约 11 倍,加速压垮下游,成功率不升反降,还拖垮上游资源。
- type: code
  question: 实现指数退避等待序列。编写 backoffDelays(base, factor, retries)：返回长度为 retries 的数组,第 i 个元素为 base 乘以 factor 的 i 次方,表示第 i 次重试前应等待的毫秒数
  entry: backoffDelays
  starter: |-
    function backoffDelays(base, factor, retries) {
      // 依次计算 base, base*factor, base*factor^2 ...
      // 共 retries 个元素,返回数组
      return [];
    }
  tests:
    - input: [100, 2, 4]
      expect: [100, 200, 400, 800]
      name: 基础倍增序列
    - input: [1000, 3, 3]
      expect: [1000, 3000, 9000]
      name: 三倍因子序列
    - input: [500, 2, 1]
      expect: [500]
      name: 只重试一次
    - input: [100, 2, 0]
      expect: []
      name: 零次重试为空数组
  solution: |-
    function backoffDelays(base, factor, retries) {
      const out = [];
      let cur = base;
      for (let i = 0; i < retries; i++) {
        out.push(cur);
        cur = cur * factor;
      }
      return out;
    }
  hint: 用一个变量保存当前等待值,每轮压栈后乘以 factor,避免重复算幂
```
