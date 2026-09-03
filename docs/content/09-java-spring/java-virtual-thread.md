---
id: java-virtual-thread
title: 虚拟线程
module: 09-Java与Spring
level: L3
hot2026: true
sources:
  - name: OpenJDK：JEP 444 Virtual Threads（JDK 21 定稿）
    url: https://openjdk.org/jeps/444
  - name: 阿里云开发者社区：虚拟线程、模式匹配 switch、结构化并发、序列集合
    url: https://developer.aliyun.com/article/1735858
  - name: dev.to：Java 25 for Spring Boot Services: What to Turn On, What to Skip
    url: https://dev.to/jamilxt/java-25-for-spring-boot-services-what-to-turn-on-what-to-skip-l5k
oneLiner: 阻塞即卸载，少量载体线程驮起海量轻量任务
prerequisites: [java-thread, os-concurrency-model]
links:
  - id: java-thread
    reason: 平台线程一对一映射内核线程成本高，是虚拟线程的出发点
  - id: os-io-model
    reason: 虚拟线程让同步阻塞写法获得接近异步 I/O 的吞吐
interview:
  q: 虚拟线程适合什么场景？有哪些使用禁忌？
  points: JDK 21 正式发布；适合高并发阻塞 I/O 而非 CPU 密集；不应池化，限并发用 Semaphore；JDK 21 中 synchronized 块内阻塞会钉住载体线程
---

## 生活类比

专职私厨与中央厨房。平台线程像给每桌客人配一名专职私厨，客人只是等汤的功夫，厨师也干站着；虚拟线程像中央厨房里少量厨师（载体线程）服务海量订单（虚拟线程），谁的菜在炖（阻塞）就把灶台让给别人，炖好了再回来颠勺。**类比成立点**：等待时让出执行资源，人力成本大幅下降。**类比失效点**：厨师「回来」靠人脑记忆，虚拟线程靠栈的挂起与恢复机制；而且 CPU 密集订单让厨师一刻不得闲——没有等待就没有让出，虚拟线程毫无优势。

## 动画分镜

上方两三名厨师（载体线程）在灶台前忙碌，屏幕上滚动着成百上千张订单票据（虚拟线程）；一张票据遇「炖汤等待」时自动缩小滑到旁边挂起区，灶台立刻换下一张；汤好后再把票据挂回空闲灶台继续；随后弹出红色警示框演示 synchronized 钉住场景——票据卡在灶台上无法取下；结尾对比线程池容量旋钮与 Semaphore 信号灯两种限流方式。

```steps
- title: 平台线程之痛
  desc: 一对一映射内核线程，栈以 MB 计，万级并发时内存与切换成本先崩。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="35" width="70" height="50" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="36" y="65" font-size="12">线程 1MB</text><rect x="125" y="35" width="70" height="50" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="136" y="65" font-size="12">线程 1MB</text><rect x="225" y="35" width="70" height="50" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="236" y="65" font-size="12">线程 1MB</text><text x="60" y="130" font-size="12" fill="#ef4444">内核线程一对一，数千即到顶</text><text x="86" y="155" font-size="12" fill="#ef4444">阻塞时整条线程干等</text></svg>
- title: 虚拟线程登场
  desc: JDK 21 正式发布，虚拟线程由 JVM 调度，栈按需驻留在堆内存。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="30" width="290" height="70" fill="#f1f5f9" stroke="#94a3b8"/><text x="118" y="50" font-size="12">堆上的海量虚拟线程</text><circle cx="45" cy="75" r="9" fill="#fca5a5"/><circle cx="75" cy="75" r="9" fill="#fca5a5"/><circle cx="105" cy="75" r="9" fill="#fca5a5"/><circle cx="135" cy="75" r="9" fill="#fca5a5"/><circle cx="165" cy="75" r="9" fill="#fca5a5"/><circle cx="195" cy="75" r="9" fill="#fca5a5"/><circle cx="225" cy="75" r="9" fill="#fca5a5"/><circle cx="255" cy="75" r="9" fill="#fca5a5"/><text x="90" y="130" font-size="12">单个成本极低，可开数十万级</text><text x="112" y="155" font-size="12" fill="#64748b">JDK 21 起生产可用</text></svg>
- title: 挂载载体线程
  desc: 虚拟线程挂载到少量载体平台线程上运行，调度权掌握在 JVM 手里。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="35" width="120" height="40" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="46" y="60" font-size="12">载体线程一</text><rect x="175" y="35" width="120" height="40" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="196" y="60" font-size="12">载体线程二</text><circle cx="85" cy="115" r="12" fill="#fca5a5" stroke="#dc2626"/><circle cx="215" cy="115" r="12" fill="#fca5a5" stroke="#dc2626"/><line x1="85" y1="103" x2="85" y2="77" stroke="#dc2626" stroke-width="2"/><polygon points="81,79 85,71 89,79" fill="#dc2626"/><line x1="215" y1="103" x2="215" y2="77" stroke="#dc2626" stroke-width="2"/><polygon points="211,79 215,71 219,79" fill="#dc2626"/><text x="112" y="155" font-size="12">少量载体驮起大量虚拟线程</text></svg>
- title: 阻塞即卸载
  desc: 遇阻塞 I/O 时 JVM 把栈拷出载体线程，载体线程立刻服务下一个任务。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="35" width="120" height="40" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="46" y="60" font-size="12">载体线程一</text><circle cx="50" cy="125" r="12" fill="#fca5a5" stroke="#dc2626"/><text x="80" y="130" font-size="12" fill="#94a3b8">挂起等待 I/O</text><line x1="60" y1="113" x2="75" y2="77" stroke="#94a3b8" stroke-dasharray="4 3"/><polygon points="70,80 78,72 79,84" fill="#94a3b8"/><circle cx="115" cy="55" r="12" fill="#86efac" stroke="#16a34a"/><line x1="103" y1="65" x2="90" y2="112" stroke="#16a34a" stroke-width="2"/><polygon points="86,104 86,116 96,110" fill="#16a34a"/><text x="180" y="130" font-size="12">新任务顶上灶台</text></svg>
- title: 就绪再挂回
  desc: I/O 完成后任务进入就绪队列，挂到任意空闲载体线程继续执行。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="35" width="120" height="40" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="46" y="60" font-size="12">载体线程一</text><rect x="175" y="35" width="120" height="40" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="196" y="60" font-size="12">载体线程二</text><circle cx="235" cy="125" r="12" fill="#fca5a5" stroke="#dc2626"/><text x="255" y="130" font-size="12" fill="#64748b">I/O 完成</text><line x1="235" y1="113" x2="235" y2="77" stroke="#16a34a" stroke-width="2"/><polygon points="231,79 235,71 239,79" fill="#16a34a"/><text x="60" y="130" font-size="12">任意空闲载体可接</text></svg>
- title: 两条铁律
  desc: 不池化，用 Semaphore 限并发；警惕 JDK 21 中 synchronized 钉住载体线程。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="35" width="125" height="60" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="45" y="60" font-size="12">禁止池化</text><text x="38" y="82" font-size="11">每任务一线程</text><rect x="170" y="35" width="125" height="60" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="188" y="60" font-size="12">Semaphore 限流</text><text x="182" y="82" font-size="11">替代池容量语义</text><rect x="60" y="115" width="200" height="34" fill="#ffedd5" stroke="#f97316"/><text x="72" y="137" font-size="12">JDK 21 synchronized 内阻塞会钉住</text></svg>
```

## 正文讲解

做一个聚合服务要并发调用 1 万个下游接口，每个请求都要等网络 I/O 几百毫秒。平台线程池开多大？开 1 万个线程，内存与切换成本爆炸；开 100 个，吞吐被排队卡死；改成异步回调（五种 I/O 模型的取舍见 os 域），代码又碎成状态机。虚拟线程（Virtual Thread，JDK 21 正式发布）给出了第三条路：**用同步的写法，拿到接近异步的吞吐**。

原理一句话：虚拟线程不再一对一映射内核线程，而是由 JVM 把大量虚拟线程**挂载**（mount）到少数载体线程（Carrier Thread）上执行。关键在「阻塞即卸载」：虚拟线程执行阻塞 I/O 时，JVM 把它的栈从载体线程上拷出来，载体线程立刻去跑别的虚拟线程；I/O 就绪后再把栈挂回任意空闲载体线程继续跑。等待的代价从「占着一条昂贵的内核线程」降为「占着一段堆内存里的栈」。

于是有两条使用铁律。其一，**不要池化**：虚拟线程廉价、数量即并发，`Executors.newVirtualThreadPerTaskExecutor()` 每任务一线程才地道；要限并发用 Semaphore，而不是池子大小。其二，小心**钉住**（Pinning）：JDK 21 中在 synchronized 块内阻塞会导致载体线程无法卸载当前虚拟线程，热点路径应改用 ReentrantLock（后续 JDK 已针对性解决，以实际版本为准）。最后记住：虚拟线程不提升 CPU 密集任务——没有等待，就没有让出。

截至 2026-09：虚拟线程进入成熟期——JDK 24 的 JEP 491 已解决 synchronized 块内阻塞钉住载体线程的问题，JDK 25 又定稿 Scoped Values（JEP 506）作为共享不可变数据的现代替代；上文第二条铁律的钉住风险在升级 JDK 后即成历史，面试追问的重心已转向调度原理与 pinning 的边界场景。

```quiz
- type: scenario
  scenario: |-
    团队在 JDK 21 上把网关线程池迁移为虚拟线程，压测时发现并发量始终上不去。排查发现转发路径上有大量被 synchronized 修饰的方法，方法内部会发起阻塞的下游 HTTP 调用。
  question: 并发上不去的最可能原因与对策是什么？
  options:
    - 虚拟线程数量不够，应该用池把它们管理起来复用
    - synchronized 块内阻塞会钉住载体线程使其无法卸载任务，应将热点路径改为 ReentrantLock 或升级到已解决钉住问题的 JDK 版本
    - CPU 核数太少，应加机器
    - 应该把下游超时时间调大到 60 秒缓解拥塞
  answer: 1
  explain: |-
    A 错误：池化是虚拟线程的反模式，它的数量本身就是并发能力，池化只会徒增瓶颈。
    B 正确：JDK 21 中虚拟线程在 synchronized 块内阻塞时被钉在载体线程上无法卸载，载体被占死则并发能力退化回平台线程水平；改用 ReentrantLock 或升级 JDK 是标准对策。
    C 错误：瓶颈不在算力而在载体线程被钉住，加机器治标不治本。
    D 错误：调大超时会延长钉住时间，让载体线程被占用得更久，反而恶化。
- type: design
  question: 将一个 I/O 密集的聚合查询服务从 200 线程的平台线程池迁移到虚拟线程，请设计迁移与验证方案。
  background: 该服务 Java 17 编写、计划升级 JDK 21，主要耗时在调用十余个下游 HTTP 接口与一次数据库查询，P99 延迟要求 500ms，下游连接池上限 300。
  rubric:
    - 先盘点任务类型，确认迁移范围以阻塞 I/O 为主，CPU 密集部分保留平台线程池
    - 改用 newVirtualThreadPerTaskExecutor 每任务一线程，删除池化与队列配置
    - 排查 synchronized 块内阻塞与 native 调用等钉住风险点并改造热点路径
    - 用 Semaphore 控制下游并发上限，替代原线程池的容量语义
    - 核对数据库连接池与下游配额，随虚拟线程并发放大同步扩容
    - 保留异常与取消语义，任务内受检异常与中断处理逐项确认
    - 压测对比吞吐、P99 延迟、内存与 GC 指标，达标后灰度放量
    - 提供一键回滚开关，保留原线程池实现可随时切回
  reference: |-
    迁移按「评估 → 改造 → 验证 → 灰度」推进。
    评估：梳理任务画像，确认耗时集中在网络 I/O，符合虚拟线程收益场景；同时升级 JDK 21 以获得正式支持。
    改造：执行器换成 newVirtualThreadPerTaskExecutor；原 200 的池容量语义改由 Semaphore 实现，避免瞬时并发冲垮下游；全面检索 synchronized 阻塞点与 native 调用，热点路径改 ReentrantLock。
    联动：虚拟线程让在途请求数放大，需同步核对数据库连接池、HTTP 连接池与下游限流配额，防止「线程不瓶颈了、连接先瓶颈」。
    验证：压测对比吞吐、P99、内存与 GC；关注挂起恢复开销与异常传播是否符合预期。
    灰度与回滚：小流量开启虚拟线程开关，观察监控对比后放量；保留原实现一键切回。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="45" width="130" height="90" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="30" y="70" font-size="12">迁移前</text><rect x="30" y="85" width="22" height="22" fill="#93c5fd" stroke="#2563eb"/><rect x="58" y="85" width="22" height="22" fill="#93c5fd" stroke="#2563eb"/><rect x="86" y="85" width="22" height="22" fill="#93c5fd" stroke="#2563eb"/><text x="30" y="125" font-size="11">200 线程固定池</text><line x1="150" y1="90" x2="172" y2="90" stroke="#16a34a" stroke-width="2"/><polygon points="172,86 180,90 172,94" fill="#16a34a"/><rect x="185" y="45" width="120" height="90" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="206" y="70" font-size="12">迁移后</text><rect x="196" y="85" width="40" height="22" fill="#bfdbfe" stroke="#2563eb"/><text x="198" y="100" font-size="11">少量载体</text><circle cx="270" cy="96" r="8" fill="#fca5a5"/><circle cx="286" cy="96" r="8" fill="#fca5a5"/><text x="196" y="125" font-size="11">海量虚拟线程加信号量</text></svg>
- type: reading
  question: 阅读下面基于虚拟线程的并发抓取代码，逐行解释它如何同时获得高并发与下游保护。
  code: |-
    try (var exec = Executors.newVirtualThreadPerTaskExecutor()) {
        Semaphore limit = new Semaphore(200);
        for (String url : urls) {
            exec.submit(() -> {
                limit.acquire();
                try {
                    return httpClient.send(url);   // 阻塞式网络调用
                } finally {
                    limit.release();
                }
            });
        }
    } // 关闭执行器时等待全部任务结束
  annotation: |-
    第 1 行：newVirtualThreadPerTaskExecutor 为每个提交的任务新建一个虚拟线程，配合 try-with-resources 在退出时关闭执行器并等待任务完成，这是「每任务一线程」的标准姿势。
    第 2 行：Semaphore 限制同时在途的下游请求数为 200。用信号量替代线程池容量做限流，虚拟线程本身可以开很多，真正的闸门在许可数上。
    第 3 行：循环为每条 url 提交一个任务，任务数量等于 url 数量，不再受线程数限制。
    第 4 至 10 行：acquire 拿不到许可时该虚拟线程被挂起，不占用任何内核线程；send 是阻塞 I/O，执行期间该虚拟线程从载体线程卸载，载体去跑别的任务；finally 保证异常路径也归还许可。
    第 11 行注释：关闭执行器会等待全部任务结束，形成结构化的生命周期边界。
    注意：本例为示意代码，实际工程需补齐 InterruptedException 与 IOException 等受检异常的处理。
```
