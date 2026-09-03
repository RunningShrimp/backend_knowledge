---
id: os-oom
title: OOM：服务为何被杀
module: 02-操作系统
level: L3
hot2026: false
sources:
  - name: kernel.org：内存管理官方文档
    url: https://www.kernel.org/doc/html/latest/admin-guide/mm/index.html
  - name: 阿里云：Alibaba Cloud Linux THP 性能调优
    url: https://help.aliyun.com/zh/alinux/support/performance-tuning-method-related-to-transparent-large-page-thp-in
  - name: 掘金：后端面试必看 Linux 高频面试题
    url: https://juejin.cn/post/7629679767084040243
oneLiner: 内存耗尽时内核按评分挑选进程强制杀掉以腾出内存
prerequisites: [os-page-table, os-memory-alloc]
links:
  - id: os-page-table
    reason: 缺页与换页机制是内存耗尽前的第一道缓冲
  - id: os-memory-alloc
    reason: 分配器行为决定进程内存增长曲线与 RSS 表现
interview:
  q: 服务进程被 OOM Killer 杀掉，如何定位原因并系统性预防？
  points: dmesg 查 OOM 日志快照；oom_score 按内存占用与权重排序；容器 cgroup 限额同样触发 OOM；泄漏要靠 RSS 趋势与堆快照定位；预防靠限额、告警与压测
---

## 生活类比

**航班超售后的强制改签**。飞机座位（物理内存）满了，还有乘客（进程的内存请求）不断登机。航空公司不能让飞机超重起飞，只能按一套规则挑人请下飞机：占座多、常旅客等级低（优先级低）的乘客最先被请走。这就是 OOM Killer 的逻辑——内存耗尽时不能让整个系统崩掉，宁可牺牲「性价比最低」的进程保住全局。

类比成立之处：挑选有明确评分规则，不是随机抓人；被请下飞机的乘客行程彻底中断（SIGKILL 不可捕获、进程直接终止），损失由被选中者独自承担。

类比失效之处：航司改签还能补偿，进程被 OOM 杀掉后任务直接丢失，必须靠外部监控拉起；乘客知道自己被请下机，进程往往到死都不知道发生了什么，只能事后从系统日志里找证据。

## 动画分镜

分镜设计：先画物理内存条即将占满、一个进程仍在持续申请内存；接着内核弹出「内存告急」横幅，OOM Killer 登场，扫描所有进程并打分；随后镜头给评分排序特写，占用最大的进程被标记为牺牲者；然后内核向它发出 SIGKILL，进程方块碎裂，内存条腾出空间；最后画面切到 dmesg 日志区，展示记录着当时内存快照的 OOM 报告。

```steps
- title: 内存告急
  desc: 物理内存与交换空间都接近耗尽，分配请求即将失败
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="40" y="55" width="200" height="60" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <rect x="40" y="55" width="186" height="60" rx="8" fill="#ef4444" opacity="0.7"/>
      <text x="90" y="90" font-size="12" fill="#ffffff">物理内存 93% 已占用</text>
      <text x="76" y="150" font-size="12" fill="#991b1b">可回收页寥寥无几，分配告急</text>
    </svg>
- title: Killer 登场
  desc: 内核启动 OOM Killer，遍历进程挑选牺牲者
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="100" y="25" width="120" height="36" rx="8" fill="#ef4444"/>
      <text x="118" y="48" font-size="12" fill="#ffffff">OOM Killer 启动</text>
      <circle cx="70" cy="105" r="14" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <circle cx="160" cy="105" r="14" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <circle cx="250" cy="105" r="14" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="62" y="110" font-size="12" fill="#1e3a8a">A</text>
      <text x="152" y="110" font-size="12" fill="#1e3a8a">B</text>
      <text x="242" y="110" font-size="12" fill="#1e3a8a">C</text>
      <text x="96" y="152" font-size="12" fill="#334155">逐个扫描进程并计算评分</text>
    </svg>
- title: 评分选牺牲者
  desc: oom_score 越高越可能被杀，内存占用大的进程首当其冲
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="40" y="40" width="90" height="30" rx="6" fill="#fecaca" stroke="#ef4444" stroke-width="2"/>
      <text x="52" y="60" font-size="12" fill="#991b1b">A 分 900</text>
      <rect x="150" y="40" width="90" height="30" rx="6" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="162" y="60" font-size="12" fill="#92400e">B 分 300</text>
      <rect x="260" y="40" width="50" height="30" rx="6" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="268" y="60" font-size="12" fill="#065f46">C 50</text>
      <text x="60" y="110" font-size="12" fill="#334155">占用内存越多评分越高</text>
      <text x="60" y="132" font-size="12" fill="#334155">可调整权重影响评分</text>
      <text x="52" y="160" font-size="12" fill="#991b1b">A 被标记为牺牲者</text>
    </svg>
- title: 强杀腾内存
  desc: 内核发送 SIGKILL，进程无法捕获直接终止释放内存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="110" y="45" width="100" height="55" rx="10" fill="#fee2e2" stroke="#ef4444" stroke-width="2" stroke-dasharray="6 4"/>
      <text x="128" y="68" font-size="12" fill="#991b1b">进程 A</text>
      <text x="122" y="90" font-size="12" fill="#991b1b">SIGKILL 终止</text>
      <line x1="160" y1="128" x2="160" y2="104" stroke="#ef4444" stroke-width="2" marker-end="url(#omA)"/>
      <text x="100" y="152" font-size="12" fill="#334155">内存被回收，系统恢复喘息</text>
      <defs>
        <marker id="omA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444"/>
        </marker>
      </defs>
    </svg>
- title: 日志留证据
  desc: dmesg 中 OOM 报告记录了当时各进程内存快照与评分
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="30" width="270" height="120" rx="8" fill="#1e293b"/>
      <text x="40" y="55" font-size="12" fill="#4ade80">Out of memory Killed process 12345</text>
      <text x="40" y="78" font-size="12" fill="#4ade80">total-vm 8123456kB anon-rss 6890000kB</text>
      <text x="40" y="101" font-size="12" fill="#4ade80">oom_score 900</text>
      <text x="40" y="124" font-size="12" fill="#4ade80">Msg from oom-killer Memory cgroup out</text>
      <text x="40" y="144" font-size="12" fill="#94a3b8">事后排查的第一现场</text>
    </svg>
```

## 正文讲解

凌晨三点告警响起：核心服务进程消失了，机器却活着。登录后 dmesg 一查，一行 `Out of memory: Killed process` 说明一切——进程是被内核的 OOM Killer（Out-Of-Memory Killer）杀掉的。

理解它要先回到内存管理。进程申请内存，内核能给的物理页来自三个地方：空闲页、可回收的缓存（如页缓存）、交换空间。当这三处都见底，内核面临抉择：要么让整个系统陷入不可控的崩溃，要么牺牲一部分进程保住大局。它选择了后者：遍历进程，按 oom_score 打分——粗略地说，占用的内存越多、运行优先级越低，分数越高；然后向最高分进程发送 SIGKILL。注意 SIGKILL 无法被捕获和忽略，进程没有任何清理机会，这就是为什么 OOM 总是「无声无息」。

排查有固定套路。第一步看 dmesg 或 journalctl 里的 OOM 报告，里面有被杀进程的虚拟内存、RSS、评分，以及当时全系统的内存快照，能判断是整机内存耗尽还是容器限额触发。第二步区分「泄漏」还是「水位问题」：把服务 RSS 按小时画成趋势线，如果持续单调上涨、发布新版本后重置又继续涨，基本可断定泄漏，需要用堆快照或内存剖析工具定位；如果只是高峰期冲高，就是容量问题。

预防要成体系，这已经上升到架构层：给进程或容器设内存限额并保证限额之和小于物理内存；按「限额即预期峰值」做容量规划，压测到峰值水位；监控 RSS 趋势和增长斜率，在撞线前告警；关键服务调低 oom_score_adj 争取牺牲顺序靠后；对确实无法避免的内存压力，用背压和限流把请求挡在门外，而不是让内存先炸。

> **2026 注记（截至 2026-09）**：大页与透明大页（THP）调优在 AI 推理负载下重新受关注：推理服务的访存模式对 TLB 缺失敏感，阿里云发布了 THP 在推理与通用负载下的官方调优指引。排查 OOM 与内存异常时也别忽略它——THP 在减少 TLB 缺失的同时可能放大实际内存占用，是「内存虚高」的常见隐性因素，需结合负载特征显式启用或禁用。

```quiz
- type: design
  question: 为一个长期运行的核心支付服务设计内存耗尽的防护与排查体系。
  background: |-
    该服务单机部署，物理内存 32 GB，历史上有过一次被 OOM Killer 杀掉导致资金流程中断的事故。业务高峰与平峰的请求量差距约 5 倍，团队希望在下次事故发生前建立完整防线。
  rubric:
    - 能正确区分进程内存中的 RSS、分配器囤货与页缓存，判断内存去哪了
    - 建立进程与整机两级内存监控，包含 RSS 绝对值与增长斜率，并在撞线前分级告警
    - 设置容器或进程内存限额，且限额之和预留系统余量，避免整机被单个服务拖垮
    - 通过压测确定高峰水位，验证峰值内存不超过限额的 70% 至 80%
    - 调整关键进程的 oom_score_adj，确保极端情况下优先牺牲非核心进程
    - 制定泄漏排查流程，包括 RSS 趋势对比、发布回滚对照与堆内存剖析定位
    - 从架构上增加背压与限流，在内存压力到来前拒绝超额请求而不是先耗尽资源
    - 定义被杀后的自愈与止损预案，如监控探活自动拉起、人工预案与复盘归档
  reference: |-
    参考思路分四层。
    第一层是可观测：先讲清内存构成——RSS 是进程实际占用的物理内存，其中相当部分是分配器囤积的空闲块（不等于泄漏），页缓存则可被内核回收；监控上按进程 RSS 与整机可用内存两条曲线采样，重点看增长斜率，平峰期仍单调上涨是泄漏的强信号，触发 P1 告警。
    第二层是限额与容量：用 cgroup 或容器限额把服务内存封顶，所有服务限额之和不超过物理内存的 80%，给内核与页缓存留余量；通过全链路压测找到峰值水位，要求峰值占用不超过限额的七八成，超出则扩容或优化。
    第三层是牺牲顺序：给核心支付进程设置较低的 oom_score_adj，把无状态的边缘服务设为更可能被牺牲的对象，确保 OOM 发生时倒下的是可恢复者。
    第四层是自愈与止损：探活失败自动拉起进程并告警；资金流程引入可重试的幂等设计，使进程重启后能从中断点恢复；事后用 dmesg 的 OOM 快照、RSS 趋势与堆剖析完成归因，并把结论沉淀成检查项。
- type: scenario
  scenario: |-
    一个运行在容器中的服务，容器内存限额 2 GB。某天服务突然被杀，日志显示 cgroup OOM。诡异的是，事发前监控采集的进程 RSS 只有 1.2 GB，远没有到限额。
  question: 对「RSS 未到限额却被 cgroup OOM 杀掉」的解释，哪一项最合理？
  options:
    - 监控采集间隔太长错过了内存尖峰，短时间内的分配洪峰让 cgroup 用量瞬间冲破限额
    - cgroup 统计的是整组内存含页缓存与全部进程，组内其他成员或缓存计入导致超限
    - 监控工具读取的是虚拟内存而误标成 RSS，真实 RSS 远大于显示值
    - 容器被宿主机整机的 OOM Killer 波及，与 cgroup 限额无关
  answer: 1
  explain: |-
    选项 1 有可能但不是最佳解释：分配洪峰确实会瞬间超限，但题干明确给出了日志显示 cgroup OOM 且 RSS 稳定在 1.2 GB 的矛盾，选项 2 能同时解释两个现象，是更完整的归因。
    选项 2 正确：cgroup 的内存限额统计的是整个控制组的用量，包含页缓存等可回收内存，以及组内所有进程的总和；监控如果只盯主进程 RSS，就会漏掉子进程、其他组件与缓存的占用。合计超过 2 GB 就会触发 cgroup 层面的 OOM。另外补充一点，页缓存虽可回收，但不可回收的匿名内存才是硬约束，排查时应看 cgroup 全量用量而非单进程 RSS。
    选项 3 错误：常规监控读的是 RSS，虚拟内存通常远大于 RSS，若误读虚拟内存应该显示更大数值而不是更小，与题干现象相反。
    选项 4 错误：题干日志明确显示是 cgroup OOM，说明限额在容器层面先被触发了；若是整机 OOM，日志会显示内核 OOM Killer 的进程级报告而非 cgroup 信息。
- type: single
  question: 关于 OOM Killer 的行为，下列说法正确的是哪一项？
  options:
    - 它按评分挑选牺牲者，通常内存占用越高、优先级越低的进程越容易被杀
    - 它总是杀死最早启动、运行时间最长的进程
    - 它发送的是可被捕获的 SIGTERM，给进程留出优雅退出的机会
    - 只要进程设置了内存限额，就永远不会触发系统的 OOM Killer
  answer: 0
  explain: |-
    选项 1 正确：oom_score 主要与进程占用内存成正比，并受 oom_score_adj 权重调整，占用大且被调低保护等级的进程评分最高，最先被选中。
    选项 2 错误：挑选依据是内存占用与权重评分，不是进程年龄或启动顺序。
    选项 3 错误：OOM Killer 发送的是 SIGKILL，进程无法捕获、无法忽略、没有清理机会，这正是 OOM 导致业务突然中断的原因。
    选项 4 错误：进程限额只能让该进程在 cgroup 层面先触发 OOM 被杀，挡不住整机物理内存耗尽的场景；反过来整机内存告急时系统级 OOM Killer 依然会启动，两者是不同层面。
```
