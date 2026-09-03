---
id: go-gmp
title: GMP 调度模型
module: 10-Go
level: L3
hot2026: false
sources:
  - name: Golang 社招面经集合 - 牛客网
    url: https://www.nowcoder.com/discuss/842908696819593216
  - name: Golang面试题 - 小林coding
    url: https://www.xiaolincoding.com/interview/golang.html
  - name: GMP模型 - 深入Go语言之旅
    url: https://go.cyub.vip/gmp/gmp-model/
oneLiner: G 是协程任务，M 是内核线程，P 是持有本地队列的调度上下文
prerequisites: [go-goroutine, os-context-switch]
links:
  - id: os-process-thread
    reason: GMP 用少量线程承载海量 G，规避线程的创建与切换成本
  - id: go-goroutine
    reason: goroutine 就是 GMP 中被调度的对象 G
  - id: net-lb
    reason: work stealing 本质是运行时内部的负载均衡思想
interview:
  q: GMP 中 P 的作用是什么，系统调用阻塞时运行时如何应对？
  points: P 持有本地运行队列与内存缓存等资源，M 必须绑定一个 P 才能执行 G，P 的数量决定了并行调度度；G 阻塞在系统调用时 M 与 P 解绑，P 被移交给其他 M 继续调度队列；网络 I/O 阻塞的 G 则挂到 netpoller 不占用 M
---

## 生活类比

连锁餐厅排班：订单 G 是一张张任务小票，厨师 M 是真正干活的人，店长 P 是每家分店的调度核心，手里有本店的订单白板（本地队列）。类比成立在"M 必须挂靠一个 P 才能领单干活""各店白板免去全公司集中派单的争抢"。失效之处有两点：真实厨师跨店支援要走路，运行时里 P 偷走别家队列一半任务几乎零成本；厨师遇到要等快递的差事只能干等，而运行时里 M 阻塞在系统调用时会把 P 整个让出去，换别的 M 继续营业。

## 动画分镜

俯视一间中央厨房：左右两间分店各有店长（P）与白板，三名厨师（M）各自在店长白板前取单（G）；一名厨师接了个要去库房翻箱倒柜的差事（系统调用），他脖子上挂的店长徽章被摘下转交给新来的厨师，白板照常流转；镜头最后给到深夜的巡查员（sysmon），他把一个抱着订单做了一小时的厨师手里的单子抽走放到队尾，表现信号抢占。

```steps
- title: 三者就位
  desc: G 任务、M 线程、P 调度上下文，M 持有 P 才能执行 G
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="56" cy="120" r="11" fill="#14b8a6"/><text x="34" y="152" font-size="13">G</text><rect x="130" y="56" width="60" height="56" rx="6" fill="#fef3c7" stroke="#d97706"/><text x="160" y="90" font-size="14" text-anchor="middle">P</text><rect x="230" y="56" width="60" height="56" rx="6" fill="#fde68a" stroke="#b45309"/><text x="260" y="90" font-size="14" text-anchor="middle">M</text><line x1="192" y1="84" x2="228" y2="84" stroke="#0d9488"/><line x1="66" y1="114" x2="128" y2="92" stroke="#0d9488"/></svg>
- title: 本地队列
  desc: 新建 G 优先进入当前 P 的本地队列，容量约 256
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="60" width="180" height="44" fill="#e0f2fe" stroke="#0284c7"/><text x="180" y="88" font-size="13" text-anchor="middle">P 本地队列</text><circle cx="110" cy="82" r="8" fill="#14b8a6"/><circle cx="145" cy="82" r="8" fill="#14b8a6"/><circle cx="180" cy="82" r="8" fill="#14b8a6"/><circle cx="50" cy="82" r="8" fill="#4ade80"/><line x1="60" y1="82" x2="86" y2="82" stroke="#16a34a"/><polygon points="86,77 98,82 86,87" fill="#16a34a"/></svg>
- title: 全局队列兜底
  desc: 本地队列满则把一半任务移入全局队列供共享
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="44" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="90" y="88" font-size="13" text-anchor="middle">本地满</text><rect x="190" y="60" width="100" height="44" rx="6" fill="#fef9c3" stroke="#ca8a04"/><text x="240" y="88" font-size="13" text-anchor="middle">全局队列</text><line x1="142" y1="82" x2="186" y2="82" stroke="#ca8a04"/><polygon points="186,77 198,82 186,87" fill="#ca8a04"/></svg>
- title: 偷任务
  desc: 本地与全局都空时，随机偷其他 P 队列的一半
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="66" width="100" height="40" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="90" y="92" font-size="13" text-anchor="middle">P1 空</text><rect x="190" y="66" width="100" height="40" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="240" y="92" font-size="13" text-anchor="middle">P2 满</text><line x1="188" y1="86" x2="150" y2="86" stroke="#dc2626"/><polygon points="150,81 138,86 150,91" fill="#dc2626"/><text x="112" y="140" font-size="13">偷走一半</text></svg>
- title: 系统调用交接
  desc: G 阻塞在系统调用时 M 与 P 解绑，P 移交其他 M
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="70" width="80" height="44" rx="6" fill="#fde68a" stroke="#b45309"/><text x="80" y="98" font-size="13" text-anchor="middle">M 阻塞</text><rect x="200" y="70" width="80" height="44" rx="6" fill="#fef3c7" stroke="#d97706"/><text x="240" y="98" font-size="13" text-anchor="middle">P 转交</text><line x1="122" y1="92" x2="198" y2="92" stroke="#dc2626"/><polygon points="198,87 210,92 198,97" fill="#dc2626"/><circle cx="160" cy="140" r="9" fill="#4ade80"/><text x="128" y="168" font-size="13">新 M 接管</text></svg>
- title: 网络轮询器
  desc: 网络 I/O 阻塞的 G 挂到 netpoller，不占用 M
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="100" y="56" width="120" height="52" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="160" y="78" font-size="13" text-anchor="middle">netpoller</text><text x="160" y="98" font-size="13" text-anchor="middle">epoll 就绪唤醒</text><circle cx="270" cy="82" r="9" fill="#14b8a6"/><text x="250" y="60" font-size="13">G 等待</text><rect x="30" y="70" width="44" height="28" rx="4" fill="#fef3c7" stroke="#d97706"/><text x="52" y="60" font-size="13">M 忙别的</text></svg>
- title: 抢占调度
  desc: sysmon 监控长任务，Go 1.14 起基于信号抢占
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="60" cy="90" r="14" fill="#f97316"/><text x="38" y="126" font-size="13">sysmon</text><line x1="78" y1="90" x2="150" y2="90" stroke="#ea580c"/><polygon points="150,85 162,90 150,95" fill="#ea580c"/><rect x="168" y="66" width="100" height="48" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="218" y="94" font-size="13" text-anchor="middle">超时 G 下岗</text></svg>
```

## 正文讲解

如果每个 goroutine 真的对应一个内核线程，百万并发就是百万线程，上下文切换与内存开销会把系统压垮（线程切换的内核成本已在操作系统域上下文切换知识点展开）。Go 的答案是 GMP 模型：G 是 goroutine 任务本体，M 是内核线程，P 是介于两者之间的调度上下文，持有本地运行队列、内存缓存等资源。铁律是 M 必须绑定一个 P 才能执行 G，P 的默认数量等于 CPU 核数，它才是真正的并行度闸门。分工带来的第一笔红利是缓存友好：新建的 G 优先进入当前 P 的本地队列，绝大多数取任务不需要碰全局锁，本地满了才把一半任务挪到全局队列。第二笔红利是负载均衡：某个 P 的队列空了，它会先去全局队列捞，再随机挑一个 P"偷"走其队列一半任务，这与外部负载均衡（网络域负载均衡知识点）思想同源，只是发生在进程内。两个特殊情况值得单独记。其一，G 阻塞在系统调用上时，操作系统把 M 卡死了，运行时会将 M 与 P 解绑，把 P 移交给空闲或新建的 M，队列照常流转；其二，网络 I/O 阻塞的 G 被挂到 netpoller，完全不占用 M。最后，Go 1.14 起后台线程 sysmon 会对执行超过约 10 毫秒的 G 发信号强制抢占，杜绝一个死循环拖垮整个 P。

```quiz
- type: scenario
  scenario: |-
    某 Go 服务在凌晨告警，CPU 使用率仅 20%，吞吐量却跌到谷底。
    监控显示此刻有大量请求正在调用一个 C 语言编写的压缩库（cgo），该调用会阻塞在内核系统调用上长达数秒。
    请按 GMP 模型推断运行时的行为。
  question: 关于这些阻塞在系统调用上的 G 与对应的 M、P，下列哪个描述正确？
  options:
    - 阻塞的系统调用会一直占住 P，本地队列里的 G 全部饿死
    - 运行时把 M 与 P 解绑，P 被转交给其他 M 或新建的 M，队列里的 G 继续被调度
    - 运行时检测到阻塞后直接杀掉该 G 并向上层返回错误
    - GMP 不管系统调用，必须由开发者用锁把这些调用串行化
  answer: 1
  explain: |-
    选项 0 错误：卡死的是 M 这个内核线程，P 是运行时资源，运行时会主动把 P 抢救出来，不会让它陪绑。
    选项 1 正确：进入系统调用前或由 sysmon 发现后，运行时执行 handoff，M 继续等系统调用，P 交给别的 M 带着队列继续干活，这就是 CPU 不高但服务能喘气的原因。
    选项 2 错误：运行时不会替你取消业务调用，阻塞的 G 只是暂时不被调度，不会被杀。
    选项 3 错误：调度器对系统调用有内建处理；串行化反而会降低吞吐，只在底层库无并发保证时才有必要。
- type: design
  question: 请设计一个并发网页抓取服务。待抓取 URL 共 1 万个，机器 4 核，要求并发上限 50、支持整体取消、逐条记录成功或失败结果，且不打爆目标站点。给出 goroutine 结构、同步原语选择与关键权衡。
  background: 抓取任务要求 5 分钟内完成，失败 URL 可重试但必须有上限，运行中途可随时停机。
  rubric:
    - 启动固定 50 个 worker goroutine 从同一个任务 channel 消费，用 worker 数量天然限制并发上限
    - 生产者将 1 万个 URL 写入任务 channel，channel 设置适当缓冲以解耦生产与消费速度
    - 任务发送完毕后由发送方 close 任务 channel，worker 用 for range 消费到通道关闭自然退出
    - 使用 WaitGroup 登记 worker，主流程 Wait 后再汇总，保证结果完整
    - 每次抓取携带带超时的 context，整体取消时所有在途请求及时中止
    - 结果与错误通过独立结果 channel 或加锁结构写回，避免共享 map 的写竞争
    - 失败重试设置次数上限与退避间隔，避免对不可达 URL 无限打请求
    - 能讨论并发数的权衡：过高触发对方限流或打爆自身带宽，过低则 5 分钟完不成
  reference: |-
    参考思路：
    1. 主 goroutine 创建 jobs 与 results 两个 channel，再启动 50 个 worker。
    2. worker 循环 for url := range jobs，内部用带超时的 http 请求（context.WithTimeout 控制 5 秒），成功失败都写入 results。
    3. 生产者发完 1 万个 URL 后 close(jobs)，worker 通道取尽后退出，各自 defer wg.Done()。
    4. 主流程另起一个 goroutine 汇总 results，wg.Wait() 后 close(results) 收尾。
    5. 整体取消用根 context，收到系统信号时 cancel，所有请求的 Done 触发提前返回。
    6. 重试在 worker 内部完成，最多 3 次、间隔递增，超过上限记为失败。
    7. 可选调优：P 数量保持默认等于核数，瓶颈通常在网络而非 CPU，无需调大 GOMAXPROCS。
- type: reading
  question: 阅读以下 Go 代码（一个典型的 worker pool 骨架），说明每一部分的作用，以及最后 results 中会有哪些值。
  code: |-
    func worker(id int, jobs <-chan int, results chan<- int, wg *sync.WaitGroup) {
        defer wg.Done()
        for j := range jobs {
            results <- j * 2
        }
    }

    func main() {
        jobs := make(chan int, 100)
        results := make(chan int, 100)
        var wg sync.WaitGroup
        for i := 1; i <= 3; i++ {
            wg.Add(1)
            go worker(i, jobs, results, &wg)
        }
        for j := 1; j <= 5; j++ {
            jobs <- j
        }
        close(jobs)
        wg.Wait()
        close(results)
    }
  annotation: |-
    第 1 行：worker 接收只读任务通道 jobs 与只写结果通道 results，方向类型约束了谁能收谁能发，是通道使用的最佳实践。
    第 2 行：defer wg.Done() 保证 worker 无论从哪里返回，都会把 WaitGroup 计数减一，防止主流程死等。
    第 3 行：for j := range jobs 从通道持续取任务，jobs 被 close 且取空后循环自动结束，worker 随之返回。
    第 4 行：把任务值翻倍后写入 results，缓冲 100 使得此处一般不会阻塞。
    第 9 行：任务与结果通道都带 100 缓冲，生产 5 个任务远小于缓冲，发送永不阻塞。
    第 11 行：WaitGroup 从 0 开始，Add(1) 在启动每个 worker 前登记一次，共登记 3。
    第 12 行：go worker(...) 启动 3 个并发 worker，id 仅为演示用途。
    第 15 行：主 goroutine 依次发送 1 到 5。
    第 17 行：发送方发完即关闭 jobs，这是"只由发送方关闭通道"原则的体现。
    第 18 行：wg.Wait() 阻塞到 3 个 worker 全部 Done，保证 results 写入完整。
    最终 results 通道内为 2、4、6、8、10 五个值（顺序可能交错但集合确定）。
```
