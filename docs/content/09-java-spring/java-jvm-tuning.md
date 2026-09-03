---
id: java-jvm-tuning
title: JVM 调优与 OOM 排查
module: 09-Java与Spring
level: L3
hot2026: false
sources:
  - name: 阿里云开发者社区：2026 大厂后端技术岗笔面试高频 100 题
    url: https://developer.aliyun.com/article/1735787
  - name: 牛客网：27届暑期后端高频面试题汇总（字节腾讯美团等）
    url: https://www.nowcoder.com/discuss/889150185626955776
oneLiner: 先定位再调参，用数据说话而不是背口诀
prerequisites: [java-gc, os-oom]
links:
  - id: os-oom
    reason: JVM 堆溢出与操作系统层 OOM Killer 是两层不同的内存问题
  - id: arch-observability
    reason: GC 指标与内存曲线是线上可观测性建设的一部分
interview:
  q: 线上频繁 Full GC 你会怎么排查？
  points: 先看监控与 GC 日志定位时间点与模式；jstat 观察各代变化；jmap 或自动转储拿堆快照；MAT 分析支配树找持有者；区分泄漏与容量不足再决定改代码或调参
---

## 生活类比

看病的流程。医生不会上来就开刀：先问诊看化验单（监控、GC 日志），再拍 CT（heap dump），确诊后对症下药（改代码或调参），最后复查验证疗效（对比指标）。**类比成立点**：数据驱动的诊断顺序、先保守后激进的原则。**类比失效点**：生产环境「拍片」本身有代价——dump 全堆会长时间停顿甚至放大故障，必须选低峰期或用安全方式取证；真人拍 CT 可没有这个副作用。

## 动画分镜

屏幕先弹出红色告警，运维角色打开监控大盘查看 GC 曲线；随后执行 jstat 与 jmap，一枚标着 heap.hprof 的「堆转储」文件被拖进 MAT，支配树展开，最大的对象被红圈标出，引用链像侦探线索一样层层展开直达静态字段；最后给出修复方案卡片，灰度发布后用前后对比的 GC 频次柱状图收尾。

```steps
- title: 分清两层 OOM
  desc: JVM 溢出可查日志；被内核 OOM Killer 杀则只见 SIGKILL 与退出码。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="105" y="20" width="110" height="30" fill="#f1f5f9" stroke="#64748b"/><text x="130" y="40" font-size="12">内存异常</text><line x1="130" y1="50" x2="85" y2="90" stroke="#64748b"/><line x1="190" y1="50" x2="235" y2="90" stroke="#64748b"/><rect x="25" y="95" width="125" height="45" fill="#ffedd5" stroke="#f97316"/><text x="38" y="115" font-size="12">JVM 层</text><text x="34" y="132" font-size="11">OutOfMemoryError</text><rect x="170" y="95" width="125" height="45" fill="#fee2e2" stroke="#ef4444"/><text x="186" y="115" font-size="12">操作系统层</text><text x="188" y="132" font-size="11">OOM Killer SIGKILL</text></svg>
- title: 看监控与日志
  desc: 确认 Full GC 频次、各代占用曲线与故障时间点、发布动作的相关性。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><line x1="30" y1="30" x2="30" y2="150" stroke="#334155" stroke-width="2"/><line x1="30" y1="150" x2="300" y2="150" stroke="#334155" stroke-width="2"/><polyline points="40,130 80,128 120,110 160,105 200,70 240,55 280,45" fill="none" stroke="#f97316" stroke-width="2"/><circle cx="200" cy="70" r="5" fill="#ef4444"/><text x="150" y="170" font-size="12">老年代占用持续爬升</text><text x="42" y="45" font-size="12" fill="#64748b">占用</text></svg>
- title: 保留现场
  desc: 提前开启 HeapDumpOnOutOfMemoryError，或低峰期用 jmap 安全取转储。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="95" y="55" width="130" height="70" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><polygon points="95,55 175,55 225,55 225,125 95,125" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="118" y="96" font-size="12">heap.hprof</text><rect x="40" y="130" width="240" height="26" fill="#f1f5f9" stroke="#94a3b8"/><text x="50" y="148" font-size="11">-XX:+HeapDumpOnOutOfMemoryError</text></svg>
- title: 分析转储
  desc: 用 MAT 看支配树与引用链，定位最大保留对象与它的持有者。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="160" cy="50" r="24" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="140" y="55" font-size="12">大对象</text><line x1="140" y1="66" x2="95" y2="110" stroke="#64748b"/><line x1="180" y1="66" x2="225" y2="110" stroke="#64748b"/><circle cx="85" cy="125" r="18" fill="#f1f5f9" stroke="#94a3b8"/><circle cx="235" cy="125" r="18" fill="#ffedd5" stroke="#f97316"/><text x="205" y="165" font-size="12" fill="#64748b">沿引用链找到静态字段持有者</text></svg>
- title: 治本优先
  desc: 泄漏就改代码，缓存加上限与过期；确属容量不足才考虑调堆换收集器。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="50" width="120" height="60" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="60" y="75" font-size="12">改代码</text><text x="48" y="95" font-size="11">修泄漏 加上限</text><rect x="170" y="50" width="120" height="60" fill="#f1f5f9" stroke="#94a3b8"/><text x="210" y="75" font-size="12">调参数</text><text x="196" y="95" font-size="11">扩堆 换收集器</text><line x1="150" y1="80" x2="166" y2="80" stroke="#16a34a" stroke-width="2"/><polygon points="166,76 174,80 166,84" fill="#16a34a"/><text x="86" y="150" font-size="12" fill="#64748b">先治本，调参是最后手段</text></svg>
- title: 验证与沉淀
  desc: 灰度发布对比 GC 指标，把结论沉淀成告警规则与排查手册。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><path d="M 60 120 A 50 50 0 0 1 160 120" fill="none" stroke="#cbd5e1" stroke-width="8"/><path d="M 60 120 A 50 50 0 0 1 128 74" fill="none" stroke="#16a34a" stroke-width="8"/><line x1="110" y1="120" x2="128" y2="84" stroke="#334155" stroke-width="2"/><text x="60" y="150" font-size="12">治理后指标回落</text><rect x="195" y="55" width="90" height="70" fill="#fef9c3" stroke="#ca8a04"/><text x="205" y="80" font-size="12">告警规则</text><text x="205" y="105" font-size="12">排查手册</text></svg>
```

## 正文讲解

凌晨两点告警：订单服务容器被重启。登上去一看退出码 137，没有任何 Java 异常栈——这甚至可能不是 JVM 的锅。排查内存问题，第一步是分清你面对的是哪一层 OOM。

第一层是 **JVM 的 OutOfMemoryError**：堆、元空间、栈各自爆掉时 JVM 主动抛出，日志里有明确报错。第二层是**操作系统级**：进程实际占用内存（RSS）超过 cgroup 或系统限制，内核的 OOM Killer 直接 SIGKILL，Java 层毫不知情。容器时代后者极其常见——JVM 堆加上堆外内存、元空间、线程栈，总和一旦越过容器 limit 就会被杀。JDK 10 之后默认感知容器限制（UseContainerSupport），可用 MaxRAMPercentage 按比例设堆、给堆外留余量。两层机制的底层原理见 os 域「OOM」，此处不展开。

拿到 JVM 堆 OOM 又怎么查？主流路径是：提前开启 `-XX:+HeapDumpOnOutOfMemoryError` 保留现场；用 MAT（Memory Analyzer Tool）打开转储看**支配树**（Dominator Tree），顺着引用链找到「谁攥着这批对象不放」；再用 jstat 观察各代回收曲线，判断是泄漏还是流量真大。泄漏就改代码——给缓存加容量与过期、关闭资源；流量真大才考虑调大堆或换收集器。

核心心法：**调参是最后一步**。先定位、再改代码、后调参，每一步都要有前后指标对比（GC 频次、单次停顿、堆占用曲线），否则只是把问题挪了个地方。

```quiz
- type: scenario
  scenario: |-
    容器内存 limit 为 4G，JVM 启动参数为 -Xmx4g。应用运行一段时间后被强制杀死，退出码 137，Java 日志中没有任何 OutOfMemoryError 记录。
  question: 最可能的原因与调整方向是什么？
  options:
    - JVM 出现崩溃 bug，应升级 JDK 版本
    - 堆外内存、元空间与线程栈叠加使进程 RSS 超过容器 limit，触发了操作系统 OOM Killer，应降低 -Xmx 或用 MaxRAMPercentage 留出余量
    - 堆内存不足，应把 -Xmx 调大到 6G
    - GC 停顿过长导致健康检查失败，应更换收集器
  answer: 1
  explain: |-
    A 错误：退出码 137 对应 SIGKILL，是外部强杀信号，不是 JVM 自身崩溃（崩溃通常是 hs_err 文件加非零退出）。
    B 正确：-Xmx 只管堆，进程总内存还包含元空间、线程栈、直接内存等；总和超过 cgroup limit 就会被内核杀掉，且 Java 层无感知。把 -Xmx 占满容器配额正是经典误配。
    C 错误：方向完全反了，继续调大 -Xmx 只会让 RSS 更快越过 limit。
    D 错误：健康检查失败导致的是容器重启，日志会体现探针失败，而本题是内存超限被内核强杀。
- type: design
  question: 设计一套针对订单服务频繁 Full GC 的排查与治理方案，覆盖从发现到沉淀的全流程。
  background: 该服务每日 Full GC 十余次，单次停顿约 800ms，堆 8G，业务高峰集中在午晚两市，近期有一次大版本发布。
  rubric:
    - 先确认 Full GC 时间点与业务动作的相关性，如发布、大促、定时任务
    - 用 jstat 或 GC 日志区分触发来源，确认是老年代涨满而非元空间不足
    - 通过 HeapDumpOnOutOfMemoryError 或低峰期 jmap 保留堆转储现场
    - 用 MAT 分析支配树与引用链，定位最大保留对象及其持有者
    - 区分内存泄漏（引用链可达、回收不掉）与真实容量不足（大流量大对象）
    - 泄漏则修代码，如缓存加上限与过期、资源关闭、静态集合清理
    - 调参需给出前后指标对比，包括 Full GC 频次、单次停顿、堆占用曲线
    - 变更灰度发布并保留回滚开关，结论沉淀为告警规则与排查手册
  reference: |-
    排查主线按「现象 → 定位 → 取证 → 治理 → 验证」推进。
    第一步拉取 GC 日志与监控曲线，对齐 Full GC 时间点与发布、高峰、定时任务的关系；若全部集中在发布后，优先怀疑新代码引入泄漏。
    第二步用 jstat -gcutil 确认是老年代触发（OU 持续走高后 Full GC）还是元空间触发（MC 接近上限）。
    第三步取堆转储：线上事先配置 HeapDumpOnOutOfMemoryError，或低峰期 jmap -dump 取样，注意 dump 会停顿需评估影响。
    第四步在测试环境用 MAT 打开，看支配树里 Retained Heap 最大的对象，顺着引用链找 GC Roots 最近的持有者，典型如静态 Map、本地缓存无上限、线程池队列堆积。
    第五步决策：确有泄漏改代码；若曲线显示是大流量下对象正常堆积，再评估调大堆、优化大对象（如一次性查全表）、或换低停顿收集器。
    第六步灰度验证，对比 Full GC 频次与停顿时长，达标后全量，并把现象与结论写入告警规则与手册。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="30" width="80" height="34" fill="#f1f5f9" stroke="#64748b"/><text x="32" y="52" font-size="12">看现象</text><rect x="120" y="30" width="80" height="34" fill="#dbeafe" stroke="#2563eb"/><text x="137" y="52" font-size="12">定来源</text><rect x="225" y="30" width="80" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="239" y="52" font-size="12">取快照</text><rect x="70" y="115" width="80" height="34" fill="#ffedd5" stroke="#f97316"/><text x="94" y="137" font-size="12">析引用</text><rect x="180" y="115" width="80" height="34" fill="#dcfce7" stroke="#16a34a"/><text x="187" y="137" font-size="12">治与验</text><line x1="95" y1="64" x2="120" y2="47" stroke="#64748b"/><line x1="200" y1="47" x2="225" y2="47" stroke="#64748b"/><line x1="265" y1="64" x2="150" y2="115" stroke="#64748b"/><line x1="150" y1="132" x2="180" y2="132" stroke="#64748b"/></svg>
- type: reading
  question: 阅读下面这段被多个业务类当作缓存使用的 Java 代码，说明它为什么会把服务推向 Full GC 频繁直至 OOM。
  code: |-
    public class UserCache {
        private static final Map<Long, User> CACHE = new HashMap<>();

        public static void put(User user) {
            CACHE.put(user.getId(), user);   // 只进不出
        }

        public static User get(Long id) {
            return CACHE.get(id);
        }
    }
  annotation: |-
    第 1 行：字段 CACHE 是 static final 的，被 GC Roots（静态字段引用）直接可达，只要进程活着就永远不会被判定为垃圾。
    第 2 行：HashMap 只进不出，没有任何容量上限与过期机制，条目数量随业务只增不减。
    第 3 至 5 行：每次 put 都把 User 挂到静态 Map 上；这些对象经历多次 Minor GC 后晋升老年代，且因为始终可达而回收不掉。
    后果：老年代占用持续爬升，Full GC 后回落甚微（存活对象本来就收不掉），最终发展为 OutOfMemoryError，空间类型是 Java heap space。
    修复方向：换成带容量与过期的缓存组件（如 Caffeine，提供 maximumSize 与 expireAfterWrite），或由业务层定期清理；这类「静态集合当缓存」是最常见的堆泄漏模式，监控上的特征正是 Full GC 后老年代基线不降。
```
