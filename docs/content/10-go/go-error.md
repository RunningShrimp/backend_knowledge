---
id: go-error
title: 错误处理与 errors 包
module: 10-Go
level: L2
hot2026: false
sources:
  - name: 字节后端一面面经 - 牛客网
    url: https://www.nowcoder.com/discuss/648273029868400640
  - name: Golang面试题 - 小林coding
    url: https://www.xiaolincoding.com/interview/golang.html
oneLiner: error 是普通返回值，靠包装链携带上下文并可判定根因
prerequisites: []
links:
  - id: go-interface
    reason: error 本质是只含 Error 方法的内置接口
  - id: dist-retry
    reason: 错误的分类与判定直接决定重试策略是否触发
interview:
  q: errors.Is 与直接用等号比较两个 error 有什么区别？
  points: 等号比较只认同一个实例；errors.Is 沿包装链逐层比对可命中哨兵错误；fmt.Errorf 用百分 w 动词包装才保留链；errors.As 按类型从链中提取携带字段的错误；panic 只留给不可恢复异常
---

## 生活类比

医院的转诊单：社区医生（底层函数）发现问题但处理不了，开出转诊单（返回 error）注明初步诊断（错误信息）；上级医生接诊后在单子上补充自己的判断（fmt.Errorf 加上下文），但会盖章保留原始诊断（%w 包装）；到了专家那里，无论中间加了多少层批注，仍能从单据链里查出"根因是不是阑尾炎"（errors.Is 匹配哨兵错误）。类比成立在"层层附加信息且根因可追溯"。失效之处在于转诊单的章是制度保证不可丢失，而 Go 里如果包装时忘了用 %w，链条会当场断裂，全靠程序员自觉。

## 动画分镜

一张小纸条（底层 error）从画面底部生成，向上每经过一层函数就被装进一个更大的信封，信封封面写着新的上下文（"下单失败""支付超时"），原始纸条始终躺在最里层；镜头切到顶层的检索员，他不拆所有信封，而是念出一句咒语（errors.Is），一条光线沿着信封链穿透直达最里层的纸条并点亮"Timeout"印章；反面演示一个坏例子：某层用了不透明胶带（不带 %w），光线被挡住，判定失败。

```steps
- title: 返回错误值
  desc: 函数最后一个返回值是 error，成功时为 nil
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="60" width="140" height="50" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="90" font-size="13" text-anchor="middle">返回值 error</text><circle cx="264" cy="85" r="9" fill="#4ade80"/><text x="246" y="130" font-size="13">nil 即成功</text></svg>
- title: 判断与透传
  desc: 调用方判 err 是否为 nil，决定处理或向上返回
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="66" width="90" height="44" rx="6" fill="#f1f5f9" stroke="#64748b"/><text x="95" y="94" font-size="13" text-anchor="middle">err 判空</text><rect x="190" y="40" width="90" height="30" rx="4" fill="#fee2e2" stroke="#dc2626"/><text x="235" y="60" font-size="13" text-anchor="middle">处理</text><rect x="190" y="106" width="90" height="30" rx="4" fill="#fef9c3" stroke="#ca8a04"/><text x="235" y="126" font-size="13" text-anchor="middle">向上返回</text></svg>
- title: 包装加上下文
  desc: fmt.Errorf 用百分 w 保留原错误并附加信息
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="120" y="110" width="80" height="30" rx="4" fill="#fee2e2" stroke="#dc2626"/><text x="160" y="130" font-size="13" text-anchor="middle">底层错误</text><rect x="96" y="62" width="128" height="30" rx="4" fill="#fef3c7" stroke="#d97706"/><text x="160" y="82" font-size="13" text-anchor="middle">包装层 下单失败</text><rect x="70" y="14" width="180" height="30" rx="4" fill="#e0f2fe" stroke="#0284c7"/><text x="160" y="34" font-size="13" text-anchor="middle">再包装 支付超时</text></svg>
- title: 链上找根因
  desc: errors.Is 沿包装链逐层比对哨兵错误
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="24" width="140" height="28" rx="4" fill="#e0f2fe" stroke="#0284c7"/><text x="160" y="43" font-size="13" text-anchor="middle">顶层 err</text><line x1="160" y1="52" x2="160" y2="72" stroke="#64748b"/><polygon points="160,74 155,64 165,64" fill="#64748b"/><rect x="110" y="76" width="100" height="28" rx="4" fill="#fef3c7" stroke="#d97706"/><text x="160" y="95" font-size="13" text-anchor="middle">包装层</text><line x1="160" y1="104" x2="160" y2="122" stroke="#64748b"/><polygon points="160,124 155,114 165,114" fill="#64748b"/><rect x="120" y="126" width="80" height="28" rx="4" fill="#fee2e2" stroke="#dc2626"/><text x="160" y="145" font-size="13" text-anchor="middle">ErrTimeout</text></svg>
- title: 类型提取
  desc: errors.As 从链中取出具体错误类型读取字段
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="60" width="160" height="50" rx="6" fill="#d9f99d" stroke="#65a30d"/><text x="160" y="82" font-size="13" text-anchor="middle">errors.As 提取</text><text x="160" y="102" font-size="13" text-anchor="middle">读取 Code 与 RetryAfter</text></svg>
- title: panic 留给异常
  desc: 程序级错误才 panic，recover 只做兜底清理
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="60" width="100" height="44" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="100" y="88" font-size="13" text-anchor="middle">panic 崩溃</text><rect x="180" y="60" width="100" height="44" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="230" y="88" font-size="13" text-anchor="middle">recover 兜底</text></svg>
```

## 正文讲解

排查线上问题，日志里只有一句"操作失败"，既不知道哪一层失败，也判断不了该不该重试——这就是错误信息没被好好传递。Go 的哲学是把 error 当普通返回值（对比异常抛出式语言，Go 选择让每个调用点显式面对失败，即著名的 if err != nil）。仅有返回还不够，错误穿越多层调用时会不断需要"补充上下文但保留根因"，这由包装（wrapping）机制完成：`fmt.Errorf("下单失败: %w", err)` 生成的新错误既带着新信息，又通过 Unwrap 指回旧错误，形成一条链。有了链，两个工具就派上用场。errors.Is 沿链逐层比对，既能匹配预定义的哨兵错误（如 `var ErrNotFound = errors.New("not found")`），也能用 Equals 语义比较自定义错误；errors.As 则沿链寻找特定类型，把携带结构化字段（如错误码、重试间隔）的错误实例提取出来。一个高频事故要牢记：用 `fmt.Errorf("...: %v", err)` 或字符串拼接包装会丢失 Unwrap 链，之后 errors.Is 判定永远失败，重试逻辑静默失效，所以规范化包装一律用 %w。最后划清边界：预期中的业务失败一律返回 error；panic 只留给数组越界、空指针这类程序 bug，recover 通常只出现在最外层兜底（如单请求崩溃不拖垮整个服务）与必须清理资源的场景。

```quiz
- type: single
  question: 下游返回的 err 被 fmt.Errorf 以 %v 占位符包装了三层后，再对最外层错误调用 errors.Is(err, ErrTimeout)，结果是？
  options:
    - 正常返回 true，因为根因仍是 ErrTimeout
    - 判定失败返回 false，因为 %v 包装不保留错误链
    - 直接 panic，因为链已断裂
    - 返回 true，但会打印一条警告日志
  answer: 1
  explain: |-
    选项 0 错误：errors.Is 依赖 Unwrap 方法逐层下钻，%v 包装生成的错误没有 Unwrap，链条在第一层就断了。
    选项 1 正确：%v 只做字符串格式化，丢弃了原错误对象；要保留链必须用 %w 包装，这正是不规范包装导致重试逻辑失效的经典事故。
    选项 2 错误：链断裂不是运行时错误，errors.Is 只是安静地返回 false。
    选项 3 错误：标准库不会打印警告，行为就是单纯的判定失败。
- type: scenario
  scenario: |-
    支付服务调用渠道 SDK，SDK 可能返回 ErrTimeout（哨兵错误）或携带 RetryAfter 字段的 RateLimitError 类型。
    业务规则是：超时与限流都需要重试，限流还要按 RetryAfter 等待，其他错误直接上报告警。
    SDK 的错误经过 RPC 框架一层层包装后才到达业务层。
  question: 业务层判断是否重试的正确实现方式是？
  options:
    - 把 err 转成字符串后用 strings.Contains 搜索 timeout 关键字
    - 用 errors.Is 判定 ErrTimeout，再用 errors.As 提取 RateLimitError 读取 RetryAfter，均不命中才告警
    - 在 SDK 返回处直接 panic，由统一 recover 转成重试
    - 用等号比较 err 与 ErrTimeout，不等就告警
  answer: 1
  explain: |-
    选项 0 错误：字符串匹配脆弱且会被包装层附加的文案干扰，可能误判也可能漏判，是反模式。
    选项 1 正确：errors.Is 穿透包装链匹配哨兵错误；errors.As 沿链找到具体类型实例读取结构化字段；两者组合覆盖了场景中的全部判定需求。
    选项 2 错误：panic 用于程序 bug 而非预期失败，用异常流表达业务重试既慢又混乱。
    选项 3 错误：等号只认同一个实例，SDK 每次返回的是新构造的错误对象，等号几乎必然不等，导致永远告警。
- type: code
  question: 用 JS 模拟 errors.Is 的链上判定。错误可以是字符串（叶子哨兵），或形如 {msg, cause} 的包装对象，cause 指向被包装的错误。实现 isErr(err, target)，返回 err 的链（含自身，沿 cause 下钻）中是否存在与 target 相等的哨兵字符串。
  entry: isErr
  starter: |-
    function isErr(err, target) {
      // 请实现
    }
  tests:
    - input: [{"msg":"下单失败","cause":{"msg":"网络超时","cause":"timeout"}},"timeout"]
      expect: true
      name: 穿透两层包装命中根因
    - input: [{"msg":"下单失败","cause":"库存不足"},"timeout"]
      expect: false
      name: 链上无目标则判定失败
    - input: ["EOF","EOF"]
      expect: true
      name: 叶子哨兵自身相等
  solution: |-
    function isErr(err, target) {
      let cur = err;
      while (cur !== null && cur !== undefined) {
        if (typeof cur === "string") {
          return cur === target;
        }
        if (cur.msg === target) {
          return true;
        }
        cur = cur.cause;
      }
      return false;
    }
  hint: 循环里先处理字符串叶子，再比对包装层的 msg，最后沿 cause 下钻
```
