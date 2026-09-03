---
id: os-container
title: 容器底层：Namespace 与 Cgroup
module: 02-操作系统
level: L2
hot2026: true
oneLiner: 容器就是被隔离受限的一组普通进程
prerequisites: [os-process-thread]
links:
  - id: os-process-thread
    reason: 进程模型是理解隔离与限制的基础
interview:
  q: 容器为什么比虚拟机轻量？
  points: Namespace 做视图隔离、cgroup 做资源限制、共享内核无需虚拟化；镜像分层复用
sources:
  - name: kernel.org cgroup v2 文档
    url: https://www.kernel.org/doc/html/latest/admin-guide/cgroup-v2.html
  - name: Kubernetes 中文文档
    url: https://kubernetes.io/zh-cn/docs/concepts/architecture/cgroups/
  - name: 小林coding：容器面试题
    url: https://www.xiaolincoding.com/interview/docker.html
---

## 生活类比

**同一栋大楼里的精装隔间**。虚拟机是在空地上每户盖一栋独立小楼：自带地基、水电与厨卫（完整 Guest 操作系统），彻底独立但又贵又慢；容器是同一栋大楼（宿主内核）里的精装隔间——大家共用同一套地基与主管道，但每户有自己的门牌与入户门（Namespace 圈出「只能看见自己」的视图），每户装了独立的电表水表限额（Cgroup 限制 CPU 与内存用量），装修图纸可以批量复制（镜像分层复用）。

类比成立之处：隔间交付快（容器秒级启动）、造价低（没有 Guest OS 的内存与性能开销）；电表限额独立生效，与楼里其他住户用量无关（资源限制按容器生效）。

类比失效之处：隔间隔音再好也共处一栋楼，大楼总闸跳了所有隔间一起断电（共享内核，内核崩溃或漏洞影响全部容器）；虚拟机的小楼各有各的地基，一栋塌了不影响隔壁。

## 动画分镜

分镜设计：先画一条 docker run 命令落下，内核其实只是 clone 出一个带隔离标志的普通进程；接着六块毛玻璃依次立起，把进程围成独立视图；然后镜头转向配额面板，CPU 与内存被限量供应；再展示镜像的分层结构，多个容器共享同一套只读基础层；最后虚拟机同框对比，凸显共享内核与自带 Guest OS 的本质差别。

```steps
- title: 只是一条进程
  desc: docker run 的本质是内核 clone 出一个普通进程，只是多了隔离标志
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="30" width="270" height="34" rx="6" fill="#1e293b"/>
      <text x="40" y="52" font-size="12" fill="#4ade80">$ docker run nginx</text>
      <rect x="60" y="90" width="200" height="46" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="76" y="110" font-size="12" fill="#334155">宿主内核 clone()</text>
      <text x="92" y="128" font-size="12" fill="#334155">附带隔离标志位</text>
      <line x1="160" y1="66" x2="160" y2="88" stroke="#10b981" stroke-width="2" marker-end="url(#ctA)"/>
      <text x="60" y="160" font-size="12" fill="#64748b">没有独立操作系统，就是一个进程</text>
      <defs>
        <marker id="ctA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: Namespace 圈视图
  desc: pid、net、mnt、uts、ipc、user 六面毛玻璃，让进程只能看见自己的世界
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="100" y="35" width="120" height="100" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="122" y="60" font-size="12" fill="#1e3a8a">容器进程组</text>
      <text x="128" y="90" font-size="12" fill="#334155">pid 视图</text>
      <text x="128" y="110" font-size="12" fill="#334155">net 视图</text>
      <text x="112" y="130" font-size="12" fill="#334155">mnt uts ipc user</text>
      <text x="40" y="165" font-size="12" fill="#64748b">六类命名空间：各管一面毛玻璃</text>
    </svg>
- title: Cgroup 定配额
  desc: 进程组挂到 cgroup v2 统一层级，CPU 限 0.5 核、内存限 512 MB
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="90" y="25" width="140" height="30" rx="6" fill="#e2e8f0" stroke="#64748b" stroke-width="2"/>
      <text x="118" y="45" font-size="12" fill="#334155">cgroup v2 根</text>
      <line x1="160" y1="55" x2="100" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#ctB)"/>
      <line x1="160" y1="55" x2="220" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#ctB)"/>
      <rect x="35" y="88" width="120" height="50" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="50" y="110" font-size="12" fill="#854d0e">容器 A</text>
      <text x="46" y="128" font-size="12" fill="#854d0e">CPU 0.5 核</text>
      <rect x="170" y="88" width="120" height="50" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="185" y="110" font-size="12" fill="#991b1b">内存 512 MB</text>
      <text x="60" y="165" font-size="12" fill="#334155">超限即限流或触发 cgroup OOM</text>
      <defs>
        <marker id="ctB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 镜像分层复用
  desc: 只读层叠加可写层，多个容器共享同一基础层，省磁盘拉取也快
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="95" y="25" width="130" height="26" rx="4" fill="#bbf7d0" stroke="#10b981" stroke-width="2"/>
      <text x="110" y="43" font-size="12" fill="#065f46">容器 A 可写层</text>
      <rect x="95" y="57" width="130" height="26" rx="4" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="110" y="75" font-size="12" fill="#92400e">容器 B 可写层</text>
      <rect x="95" y="89" width="130" height="26" rx="4" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
      <text x="106" y="107" font-size="12" fill="#334155">应用只读层</text>
      <rect x="95" y="121" width="130" height="26" rx="4" fill="#e2e8f0" stroke="#94a3b8" stroke-width="2"/>
      <text x="110" y="139" font-size="12" fill="#334155">基础镜像层</text>
      <text x="56" y="170" font-size="12" fill="#64748b">只读层被两个容器共享</text>
    </svg>
- title: 与虚拟机对比
  desc: 虚拟机虚拟整套硬件并自带 Guest OS，容器共享宿主内核只隔离视图与限额
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="35" width="130" height="100" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="52" y="60" font-size="12" fill="#1e3a8a">容器</text>
      <text x="42" y="86" font-size="12" fill="#334155">共享宿主内核</text>
      <text x="42" y="106" font-size="12" fill="#334155">秒级启动</text>
      <text x="52" y="126" font-size="12" fill="#334155">开销 MB 级</text>
      <rect x="175" y="35" width="120" height="100" rx="10" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="212" y="60" font-size="12" fill="#92400e">虚拟机</text>
      <text x="186" y="86" font-size="12" fill="#334155">Guest OS + 虚拟硬件</text>
      <text x="196" y="106" font-size="12" fill="#334155">分钟级启动</text>
      <text x="202" y="126" font-size="12" fill="#334155">开销 GB 级</text>
      <text x="84" y="165" font-size="12" fill="#64748b">隔离强度与轻量程度互为代价</text>
    </svg>
```

## 正文讲解

面试里把容器答成「轻量级虚拟机」反而暴露理解不深。更准确的说法是：容器就是宿主机上的一组普通进程，被内核加了两道机关——Namespace 管「看不见」，Cgroup 管「用不多」。

Namespace 解决视图问题。Linux 提供六类常用命名空间：PID 让容器内的 1 号进程看不到宿主机上的其他进程；NET 提供独立网络栈、独立网卡与端口空间；MNT 隔离挂载点，容器看到的是镜像构建出的文件系统；UTS 隔离主机名；IPC 隔离进程间通信对象；USER 隔离用户与权限映射。所谓「进入容器」，本质就是把一个进程的整套视图切换进另一组命名空间，里面的一切看起来像一台独立小机。

Cgroup 解决资源问题。内存限额一旦超出，内核会触发 cgroup 层面的 OOM 杀掉组内进程；CPU 限额由调度器按配额分配时间片。cgroup v2 把 v1 时代分散的多棵控制组树合并为统一层级：一个进程在整棵树上只有唯一位置，CPU、内存、IO 各类控制器挂在同一节点，接口与配额语义更一致——这是 v1 与 v2 最常被问到的区别。

理解了两道机关，容器与虚拟机的区别就一句话：虚拟机通过 Hypervisor 虚拟整套硬件，每个实例带完整 Guest 操作系统，隔离最彻底但启动慢、开销大；容器共享宿主内核，只隔离视图与限额资源，因此秒级启动、开销 MB 级，但隔离强度天然低一档。再补一句工程背景：Kubernetes 的 kubelet 正是按 Pod 声明的 requests 与 limits，通过 cgroup v2 把配额落实到每一个容器。

```quiz
- type: single
  question: 面试官问「容器为什么比虚拟机轻量」，下列回答最准确的是哪一项？
  options:
    - 容器是共享宿主内核的普通进程组，靠 Namespace 隔离视图、cgroup 限制资源，无需虚拟化硬件与 Guest 操作系统
    - 容器把操作系统精简到只剩几 MB，因此启动比虚拟机快
    - 容器本身不占用 CPU 和内存，只在空闲时借用宿主机的资源
    - 容器运行在虚拟机内部，继承了虚拟机的全部开销，只是管理界面更简洁
  answer: 0
  explain: |-
    选项 1 正确：容器没有 Guest 操作系统，也没有硬件虚拟化层，它就是宿主机上被 Namespace 隔离视图、被 cgroup 限制用量的进程组，所以启动是秒级、开销是 MB 级。
    选项 2 错误：容器里根本没有独立操作系统，「精简到几 MB」的说法混淆了镜像体积与内核——运行时用的始终是宿主机内核。
    选项 3 错误：容器进程正常占用 CPU 与内存，只是被 cgroup 限制用量上限，并非不占资源。
    选项 4 错误：容器直接运行在宿主内核之上，与虚拟机是两种并行技术，嵌套运行只是特殊部署形态，不是轻量的原因。
- type: multi
  question: 下列哪些能力由 Namespace 提供，而不是由 Cgroup 提供？
  options:
    - 容器内执行 ps 只能看到本容器这组进程，且看到自己的 1 号进程
    - 每个容器拥有独立的网络栈与端口空间，互不冲突
    - 限制容器最多只能使用 2 核 CPU
    - 容器内的 /etc 目录与宿主机的 /etc 相互独立
  answer: [0, 1, 3]
  explain: |-
    选项 1 正确：这是 PID 命名空间的视图隔离，容器内进程编号自成体系。
    选项 2 正确：这是 NET 命名空间的能力，独立网络栈让不同容器可以各用各的端口。
    选项 3 错误：CPU 用量上限属于 Cgroup 的资源限制职能，Namespace 只管「看得见什么」，不管「用得了多少」。
    选项 4 正确：这是 MNT 命名空间的挂载点隔离，容器根文件系统来自镜像，与宿主机目录相互独立。
- type: scenario
  scenario: |-
    一台 8 核宿主机上有两个容器：容器 A 的 CPU limit 为 1 核，容器 B 的 CPU limit 为 3 核。当晚宿主机整体非常空闲，两个容器的业务都把负载打满。新人发现 B 的进程 CPU 远低于 A 预期的「抢满空闲资源」，来向你求证。
  question: 此时 A 与 B 实际可使用的 CPU 是多少？
  options:
    - 两者平分空闲的 8 核，各用 4 核
    - A 最多 1 核、B 最多 3 核，limit 是硬上限，与宿主机空闲程度无关
    - A 用 2 核、B 用 6 核，按 limit 比例放大空闲资源
    - 先启动的容器优先占满 CPU，后启动的排队等待
  answer: 1
  explain: |-
    选项 1 错误：Cgroup 的 CPU limit 是硬性配额，不是「最低保障」，空闲核也不会自动分给已达限额的容器。
    选项 2 正确：kubelet 把 limit 写成 cgroup v2 的 cpu.max 配额，调度器按配额发放时间片；A 无论多忙最多吃满 1 核，B 最多 3 核。想利用空闲资源要调大 limit 或改用弹性扩容，而不是指望限额自动放松。
    选项 3 错误：不存在按比例放大空闲资源的机制，配额语义是封顶而非保底放大。
    选项 4 错误：cgroup 按各自配额并行限流，不存在先启动者独占的规则。
- type: code
  question: 请模拟两个容器的 CPU 配额分配：按创建顺序依次分配，每个容器分得 min（自身 limit，剩余核数），返回各容器实际分得的核数数组。
  entry: allocateCpu
  starter: |-
    function allocateCpu(totalCores, limits) {
      // totalCores 是宿主机 CPU 总核数
      // limits 是按创建顺序排列的各容器 CPU 配额上限数组
      // 规则：按创建顺序依次分配，每个容器实际分得 min(limit, 剩余核数)
      // 返回每个容器实际分得的核数数组
      // 示例：allocateCpu(4, [1, 3, 3]) 返回 [1, 3, 0]
    }
  tests:
    - input: [4, [1, 3, 3]]
      expect: [1, 3, 0]
      name: 超额时后创建者分不到
    - input: [8, [1, 3]]
      expect: [1, 3]
      name: 未超限时各自拿满限额
    - input: [2, [4, 4]]
      expect: [2, 0]
      name: 限额大于总量只拿剩余
    - input: [0, [1, 1]]
      expect: [0, 0]
      name: 零核机器全员为零
  solution: |-
    function allocateCpu(totalCores, limits) {
      let remain = totalCores;
      const result = [];
      for (let i = 0; i < limits.length; i++) {
        const give = Math.min(limits[i], remain);
        result.push(give);
        remain = remain - give;
      }
      return result;
    }
  hint: 维护剩余核数变量，循环里对每个容器取 limit 与剩余量的较小值，扣减后继续。
```
