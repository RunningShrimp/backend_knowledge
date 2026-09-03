---
id: os-ipc
title: 进程间通信 IPC
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: 牛客网：【操作系统】面试题汇总
    url: https://www.nowcoder.com/discuss/825678
  - name: 掘金：大厂高频面试题之操作系统篇
    url: https://juejin.cn/post/7093352552917860389
  - name: JavaGuide：操作系统常见面试题
    url: https://javaguide.cn/cs-basics/operating-system/operating-system-basic-questions-01.html
oneLiner: 独立进程之间借内核中转或共享内存交换数据的各种通道
prerequisites: [os-process-thread]
links:
  - id: os-fork
    reason: 父子进程常用匿名管道传递数据
  - id: mq-why
    reason: 本机消息队列的思想延伸到分布式就是消息中间件
interview:
  q: 进程间通信方式有哪些？各自适合什么场景？
  points: 管道面向字节流单向；消息队列有边界可按类型取；共享内存最快但需要配合同步原语；socket 本机跨机统一
---

## 生活类比

**两个各自上锁的办公室之间传文件**。两家公司（进程）的办公室（地址空间）互相上锁，A 公司不能直接走进 B 公司塞纸条。可行办法有三个：走前台登记传递（内核缓冲区中转，如管道、消息队列）；两家合租一间公共会议室，都能直接进去放东西（共享内存）；或者干脆打电话，哪怕对方在另一栋楼里也能联系（socket，跨主机也行）。

类比成立之处：前台中转慢在来回排队；公共会议室最快，但东西放进去后「谁先动它、会不会撞车」没人管，必须自己定规矩（信号量等同步手段）；电话则不限地理位置。

类比失效之处：现实中前台可以同时帮很多人传话，内核缓冲区有容量上限，写满了发送方就要等；会议室也不会因为一家公司倒闭就自动清场，而共享内存会随进程终止被回收。

## 动画分镜

分镜设计：先画两个互相隔离的进程方框，中间一道写有「地址空间隔离」的墙；接着内核区出现一条管道，数据从进程 A 拷入管道再拷出到进程 B，标注「两次拷贝」；然后展示共享内存方案，同一块物理页同时映射进两个进程，标注「零拷贝但要配锁」；最后画 socket 把本机通信和跨机通信统一成一个抽象。

```steps
- title: 隔离墙挡路
  desc: 进程地址空间互相隔离，直接写对方内存既做不到也非法
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="45" width="110" height="80" rx="10" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="48" y="90" font-size="13" fill="#1e3a8a">进程 A</text>
      <line x1="160" y1="25" x2="160" y2="155" stroke="#ef4444" stroke-width="3" stroke-dasharray="8 5"/>
      <text x="118" y="18" font-size="12" fill="#ef4444">地址空间隔离</text>
      <rect x="185" y="45" width="110" height="80" rx="10" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="208" y="90" font-size="13" fill="#92400e">进程 B</text>
    </svg>
- title: 内核当中转站
  desc: 数据先拷入内核缓冲区，对方再从内核拷出，多两次拷贝
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="70" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="30" y="90" font-size="12" fill="#1e3a8a">进程 A</text>
      <rect x="122" y="60" width="76" height="50" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="132" y="90" font-size="12" fill="#334155">内核缓冲</text>
      <rect x="230" y="60" width="70" height="50" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="240" y="90" font-size="12" fill="#92400e">进程 B</text>
      <line x1="92" y1="80" x2="120" y2="80" stroke="#10b981" stroke-width="2" marker-end="url(#ipcA)"/>
      <line x1="200" y1="80" x2="228" y2="80" stroke="#10b981" stroke-width="2" marker-end="url(#ipcA)"/>
      <text x="104" y="140" font-size="12" fill="#64748b">拷入一次，拷出一次</text>
      <defs>
        <marker id="ipcA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: 管道与消息队列
  desc: 管道是字节流没有边界，消息队列一条条消息边界清晰
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="40" width="280" height="34" rx="6" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="60" y="62" font-size="12" fill="#065f46">管道：连续字节流，先写先读</text>
      <rect x="20" y="96" width="280" height="44" rx="6" fill="#e0e7ff" stroke="#6366f1" stroke-width="2"/>
      <rect x="34" y="108" width="70" height="20" rx="4" fill="#c7d2fe"/>
      <rect x="112" y="108" width="70" height="20" rx="4" fill="#c7d2fe"/>
      <rect x="190" y="108" width="70" height="20" rx="4" fill="#c7d2fe"/>
      <text x="76" y="158" font-size="12" fill="#3730a3">消息队列：消息间有边界</text>
    </svg>
- title: 共享内存直连
  desc: 同一块物理内存映射进两个进程，省去拷贝但须自己加锁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="30" width="90" height="46" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="34" y="58" font-size="12" fill="#1e3a8a">进程 A</text>
      <rect x="210" y="30" width="90" height="46" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="224" y="58" font-size="12" fill="#92400e">进程 B</text>
      <rect x="95" y="105" width="130" height="40" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="118" y="130" font-size="12" fill="#92400e">共享物理内存</text>
      <line x1="65" y1="76" x2="125" y2="103" stroke="#3b82f6" stroke-width="2" marker-end="url(#ipcB)"/>
      <line x1="255" y1="76" x2="195" y2="103" stroke="#f59e0b" stroke-width="2" marker-end="url(#ipcB)"/>
      <text x="96" y="168" font-size="12" fill="#ef4444">并发访问需配信号量加锁</text>
      <defs>
        <marker id="ipcB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: socket 一统江湖
  desc: 同一台机器或跨主机都用 socket 这一套接口，语义统一
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="55" width="80" height="46" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="30" y="83" font-size="12" fill="#1e3a8a">本机进程</text>
      <rect x="130" y="55" width="90" height="46" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="143" y="83" font-size="12" fill="#334155">socket 抽象</text>
      <rect x="245" y="20" width="70" height="40" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/>
      <text x="252" y="45" font-size="12" fill="#92400e">本机对端</text>
      <rect x="245" y="105" width="70" height="40" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="252" y="130" font-size="12" fill="#065f46">远程主机</text>
      <line x1="102" y1="72" x2="128" y2="72" stroke="#64748b" stroke-width="2" marker-end="url(#ipcC)"/>
      <line x1="222" y1="68" x2="243" y2="45" stroke="#64748b" stroke-width="2" marker-end="url(#ipcC)"/>
      <line x1="222" y1="88" x2="243" y2="120" stroke="#64748b" stroke-width="2" marker-end="url(#ipcC)"/>
      <defs>
        <marker id="ipcC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

写过后端都知道，同一个进程里两个函数传个参数就行。但生产环境里日志进程、业务进程、监控代理是三个互不相识的进程，地址空间完全隔离——进程 A 存在内存里的数据，进程 B 连看都看不到。那它们怎么协作？这就是进程间通信（IPC，Inter-Process Communication）要解决的问题。

常见方式可以按「数据怎么走」分成两类。第一类是内核中转：管道（Pipe）像一根单向水管，写入端流入、读出端流出，数据是没有边界的字节流，父子进程用匿名管道最方便；消息队列（Message Queue）则是内核里的一串带类型、有边界的消息，读的一方可以按类型挑着取，不用像管道那样自己拼字节。这类方式的代价是数据要「拷进内核再拷出来」，一来一回两次拷贝。

第二类是绕过中转：共享内存（Shared Memory）把同一块物理内存映射进两个进程的地址空间，双方像访问自己的内存一样直接读写，没有任何拷贝，是本机 IPC 里最快的。但速度的代价是危险——两个进程同时写同一块区域怎么办？操作系统不管，必须自己配合信号量（Semaphore）或互斥锁做同步。最后是 socket：它把「本机两个进程」和「跨网络的两个进程」统一成一套收发接口，写服务时不用关心对端在哪台机器上。

选型经验：高频大量数据交换（如音视频帧、行情数据）优先共享内存加锁；命令传递、结果回传用管道或消息队列省心；可能演化成跨机部署的，一开始就用 socket 或消息中间件，避免后期推倒重来。

```quiz
- type: single
  question: 在本机进程间通信方式中，数据传输通常最快的是哪一种？
  options:
    - 共享内存，因为读写直接发生在同一块物理内存上，省去了内核中转的拷贝
    - 匿名管道，因为它是操作系统专门为进程通信设计的高速通道
    - 消息队列，因为它支持按消息类型取数据所以效率最高
    - 信号（Signal），因为信号由内核直接送达目标进程
  answer: 0
  explain: |-
    选项 1 正确：管道和消息队列都要把数据从发送方用户空间拷进内核、再从内核拷到接收方用户空间，两次拷贝加系统调用是主要开销；共享内存把同一块物理内存映射给双方，读写就是普通访存，没有拷贝环节，所以在传输大量数据时最快。
    选项 2 错误：管道恰恰要走内核缓冲区中转，速度不是最快的。
    选项 3 错误：按类型取消息是功能上的灵活性，它仍需两次拷贝，速度反而不如共享内存。
    选项 4 错误：信号只传递一个信号编号这类极少量信息，并不用于搬运数据，谈不上传输数据最快。
- type: multi
  question: 下列哪些通信方式在传递数据的过程中，数据至少要经历一次从用户空间拷贝到内核空间？
  options:
    - 匿名管道
    - 共享内存
    - 消息队列
    - 本机两个进程通过 socket 通信
  answer: [0, 2, 3]
  explain: |-
    选项 1 正确：管道的实现在内核缓冲区，写入方必须把数据从用户空间拷进内核，读出方再拷出。
    选项 2 错误：共享内存的核心优势就是绕开内核中转，双方直接读写映射到本进程地址空间的同一块物理内存，数据不经过内核拷贝。
    选项 3 正确：消息队列挂在内核里，发送时拷入内核，接收时拷出。
    选项 4 正确：即便两个进程在同一台机器上，socket 通信也要经过各自协议栈的内核缓冲区，存在用户态到内核态的拷贝。
- type: scenario
  scenario: |-
    你负责把一个单体服务拆成「业务进程 + 独立日志采集进程」。业务进程每秒产生约 5 万条日志，每条几百字节，日志要实时传给采集进程；同时运维要求业务进程绝不能因为写日志被拖慢。
  question: 业务进程与采集进程之间选哪种通信方式最合适？
  options:
    - 共享内存环形缓冲区，业务进程只管往里写，速度最快
    - 带缓冲的管道或本机消息队列，采集进程独立消费，背压由缓冲区承担
    - 业务进程每条日志发一个 UDP 包给采集进程
    - 两个进程共同读写同一个日志文件
  answer: 1
  explain: |-
    选项 1 错误：共享内存虽快，但需要自己实现环形缓冲、同步锁、读写指针回收等复杂逻辑，还要处理采集进程崩溃后共享区的清理，工程复杂度与收益不成比例，日志这种吞吐场景并非必须零拷贝。
    选项 2 正确：管道或本机消息队列有内核缓冲区天然充当蓄水池，业务进程写入即返回（内核缓冲未满时不会阻塞），采集进程按自己的节奏消费；即便采集进程短暂变慢，也只是缓冲区变满后业务进程阻塞，这恰好构成背压，不会压垮采集进程。日志是字节流场景，管道非常贴合。
    选项 3 错误：UDP 不保证送达，每条日志一个包系统调用开销大，还可能乱序丢包，可靠性要自己在应用层重建，得不偿失。
    选项 4 错误：两个进程同时写同一个文件需要复杂的文件锁与偏移协调，且磁盘 I/O 会直接拖慢业务进程，违背「写日志不能拖慢业务」的要求。
- type: code
  question: 请模拟一个有容量上限的消息队列，依次执行收发操作并返回每次操作的结果。
  entry: simulateMq
  starter: |-
    function simulateMq(capacity, ops) {
      // capacity 是队列能容纳的最大消息条数
      // ops 中 "send:x" 表示投递消息 x，"recv" 表示取一条消息（先进先出）
      // send 成功返回 "OK"，队满返回 "FULL"（消息被丢弃）
      // recv 成功返回消息内容，队空返回 "EMPTY"
      // 示例：simulateMq(1, ["send:a", "send:b", "recv"]) 返回 ["OK", "FULL", "a"]
    }
  tests:
    - input: [2, ["send:x", "send:y", "send:z", "recv", "recv", "recv"]]
      expect: ["OK", "OK", "FULL", "x", "y", "EMPTY"]
      name: 队满拒收与队空返回空
    - input: [1, ["send:a", "send:b", "recv"]]
      expect: ["OK", "FULL", "a"]
      name: 容量为一时第二条被拒
    - input: [3, ["recv", "send:m", "recv", "recv"]]
      expect: ["EMPTY", "OK", "m", "EMPTY"]
      name: 先读空再收发
    - input: [5, []]
      expect: []
      name: 无操作返回空数组
  solution: |-
    function simulateMq(capacity, ops) {
      const queue = [];
      const results = [];
      for (let i = 0; i < ops.length; i++) {
        const op = ops[i];
        if (op === "recv") {
          if (queue.length === 0) {
            results.push("EMPTY");
          } else {
            results.push(queue.shift());
          }
        } else {
          const msg = op.slice(5);
          if (queue.length >= capacity) {
            results.push("FULL");
          } else {
            queue.push(msg);
            results.push("OK");
          }
        }
      }
      return results;
    }
  hint: 用数组模拟队列，push 入队、shift 出队，先判断 recv 还是 send，再判断满或空。
```
