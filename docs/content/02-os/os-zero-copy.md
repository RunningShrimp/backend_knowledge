---
id: os-zero-copy
title: 零拷贝：sendfile 与 mmap
module: 02-操作系统
level: L2
hot2026: false
sources:
  - name: JavaGuide：零拷贝详解
    url: https://javaguide.cn/cs-basics/operating-system/zero-copy.html
  - name: 阿里云开发者社区：说说 Netty 的零拷贝技术
    url: https://developer.aliyun.com/article/1532085
  - name: 美团技术团队：Java NIO 浅析
    url: https://tech.meituan.com/2016/11/04/nio.html
oneLiner: 让数据不再在内核态与用户态之间来回搬运的传输优化
prerequisites: [os-file-io]
links:
  - id: os-virtual-memory
    reason: mmap 建立在虚拟内存映射机制之上
  - id: os-file-io
    reason: 拷贝优化的对象正是文件读写与 socket 发送路径
interview:
  q: 传统 read 加 write 发送文件要几次拷贝？sendfile 与 mmap 分别优化了什么？
  points: 传统路径四次拷贝两次系统调用；sendfile 数据全程留在内核态；网卡支持 gather DMA 时可达真零拷贝；mmap 映射省掉 read 拷贝但页错误有代价；TLS 加密场景用不了 sendfile
---

## 生活类比

**复印店转发一份文件**。传统做法：店员从档案室（磁盘）把文件复印一份拿到柜台（用户缓冲区），你再让店员把柜台这份重新复印塞进信封（socket 缓冲区）寄出。一来一回复印两次，店员（CPU）全程搬纸。零拷贝的思路是：既然只是转寄、不改内容，为什么要复印两遍？让档案室直接把原件塞进信封寄出（内核内部直达），店员只填个地址就完事（CPU 只追加头部信息，甚至不用碰内容）。

类比成立之处：内容不变的纯转发场景才适用；若你需要在文件里加一行批注（修改数据或加密），就必须把文件拿到手上（用户态），零拷贝就用不上了。

类比失效之处：复印店的纸会耗损，内存拷贝只是耗 CPU 时间；「零」指的是省掉 CPU 参与的拷贝次数，DMA 硬件搬运仍然存在。

## 动画分镜

分镜设计：先画传统发送路径的完整链路，磁盘到页缓存到用户缓冲区再回内核 socket 缓冲区，逐段标注四次拷贝与两次上下文切换；接着 sendfile 一条直线从页缓存直通 socket 缓冲区；然后展示网卡支持 gather DMA 的终极形态，CPU 只追加报文头部，数据整体不经过 CPU；最后画 mmap 把文件映射进地址空间、绕开 read 拷贝的对照图。

```steps
- title: 传统读文件
  desc: read 把数据从磁盘经页缓存拷到用户缓冲区，两次拷贝
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="70" height="46" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="28" y="88" font-size="12" fill="#92400e">磁盘</text>
      <rect x="120" y="60" width="80" height="46" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="128" y="80" font-size="12" fill="#334155">页缓存</text>
      <text x="132" y="98" font-size="12" fill="#334155">内核态</text>
      <rect x="232" y="60" width="70" height="46" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="238" y="80" font-size="12" fill="#1e3a8a">用户缓冲</text>
      <text x="242" y="98" font-size="12" fill="#1e3a8a">用户态</text>
      <line x1="92" y1="78" x2="118" y2="78" stroke="#64748b" stroke-width="2" marker-end="url(#zcA)"/>
      <line x1="202" y1="78" x2="230" y2="78" stroke="#64748b" stroke-width="2" marker-end="url(#zcA)"/>
      <text x="70" y="145" font-size="12" fill="#ef4444">DMA 拷贝 1 次 加 CPU 拷贝 1 次</text>
      <defs>
        <marker id="zcA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 再写回内核
  desc: write 又把用户缓冲区数据拷回内核 socket 缓冲区
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="80" height="46" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="26" y="80" font-size="12" fill="#1e3a8a">用户缓冲</text>
      <text x="30" y="98" font-size="12" fill="#1e3a8a">用户态</text>
      <rect x="200" y="60" width="100" height="46" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="212" y="80" font-size="12" fill="#334155">socket 缓冲</text>
      <text x="216" y="98" font-size="12" fill="#334155">内核态</text>
      <line x1="102" y1="83" x2="198" y2="83" stroke="#ef4444" stroke-width="2" marker-end="url(#zcB)"/>
      <text x="112" y="70" font-size="12" fill="#ef4444">CPU 拷贝第 2 次</text>
      <text x="58" y="145" font-size="12" fill="#334155">合计四次拷贝两次系统调用</text>
      <defs>
        <marker id="zcB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#ef4444"/>
        </marker>
      </defs>
    </svg>
- title: sendfile 直通
  desc: 数据全程留在内核态，从页缓存直达 socket 缓冲区
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="20" y="60" width="90" height="50" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="32" y="82" font-size="12" fill="#92400e">页缓存</text>
      <text x="36" y="100" font-size="12" fill="#92400e">内核态</text>
      <rect x="200" y="60" width="100" height="50" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="214" y="82" font-size="12" fill="#334155">socket 缓冲</text>
      <text x="218" y="100" font-size="12" fill="#334155">内核态</text>
      <line x1="112" y1="85" x2="198" y2="85" stroke="#10b981" stroke-width="2" marker-end="url(#zcC)"/>
      <text x="118" y="72" font-size="12" fill="#065f46">内核内部拷贝</text>
      <text x="66" y="145" font-size="12" fill="#334155">不进入用户态，省两次拷贝</text>
      <defs>
        <marker id="zcC" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: 网卡直取
  desc: 网卡 gather DMA 直接从页缓存组装数据包，CPU 零参与
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="60" width="90" height="50" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="40" y="90" font-size="12" fill="#92400e">页缓存</text>
      <rect x="200" y="60" width="95" height="50" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="214" y="82" font-size="12" fill="#065f46">网卡</text>
      <text x="210" y="100" font-size="12" fill="#065f46">gather DMA</text>
      <line x1="117" y1="85" x2="198" y2="85" stroke="#10b981" stroke-width="2" stroke-dasharray="7 4" marker-end="url(#zcD)"/>
      <text x="88" y="145" font-size="12" fill="#065f46">CPU 只追加头部信息</text>
      <defs>
        <marker id="zcD" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#10b981"/>
        </marker>
      </defs>
    </svg>
- title: mmap 对照
  desc: 把文件映射进地址空间直接读写，省掉 read 的那次拷贝
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="30" width="120" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="38" y="52" font-size="12" fill="#1e3a8a">进程地址空间</text>
      <text x="46" y="70" font-size="12" fill="#1e3a8a">映射区域</text>
      <rect x="185" y="30" width="110" height="50" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="200" y="52" font-size="12" fill="#92400e">文件页缓存</text>
      <text x="204" y="70" font-size="12" fill="#92400e">内核态</text>
      <line x1="147" y1="55" x2="183" y2="55" stroke="#6366f1" stroke-width="2" marker-end="url(#zcE)"/>
      <text x="96" y="108" font-size="12" fill="#334155">映射后像访问内存一样读文件</text>
      <text x="76" y="132" font-size="12" fill="#64748b">省掉 read 的 CPU 拷贝，缺页按需调入</text>
      <defs>
        <marker id="zcE" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#6366f1"/>
        </marker>
      </defs>
    </svg>
```

## 正文讲解

一个静态文件下载服务，把磁盘上的 1 GB 文件发给用户，最朴素的写法是 read 读进缓冲区、write 写到 socket。这条路径在性能课上被反复批评，因为它做了四次拷贝、两次系统调用：DMA 把磁盘数据搬进页缓存（内核态），CPU 把页缓存数据拷到用户缓冲区（第一次 CPU 拷贝），CPU 再把用户缓冲区数据拷回内核的 socket 缓冲区（第二次 CPU 拷贝），最后 DMA 把 socket 缓冲区的数据送到网卡。讽刺的是，用户态那个中转缓冲区从头到尾没有改动过一个字节——纯粹是「进内核出内核」的过路费。

零拷贝（Zero-Copy）技术的目标就是砍掉这段无意义搬运。sendfile 系统调用把读和写合并成一步，数据从页缓存直接拷到 socket 缓冲区，全程留在内核态，用户缓冲区彻底消失；CPU 拷贝从两次降到一次，上下文切换从四次降到两次。更进一步，如果网卡支持 gather DMA（分散聚集），内核只需把页缓存中数据块的内存描述符（地址和长度）附加到 socket 缓冲区，网卡自行按描述符把散落的数据块抓走组装成包，CPU 连最后一次拷贝都不参与——这才是「零拷贝」的本义。Nginx 的 `sendfile on`、Kafka 的高吞吐传输，吃的就是这个红利。

mmap 是另一条优化思路：把文件映射进进程地址空间，之后像读内存一样读文件，省掉 read 那次从页缓存到用户缓冲区的拷贝。它适合「读完了还要在用户态处理」的场景，但首次访问映射页会触发缺页异常，随机访问大文件时代价不小。

要记住边界：零拷贝只适用于「数据原样转发」。一旦需要在用户态修改内容，尤其是 TLS 加密——必须在用户态对数据做变换——sendfile 就失效了，这也是 HTTPS 场景下零拷贝收益打折的原因。

```quiz
- type: single
  question: 在网卡支持 gather DMA 的现代 Linux 上，用 sendfile 发送一个文件，CPU 参与的数据拷贝次数是几次？
  options:
    - 0 次，CPU 只负责追加协议头部等元信息，数据由 DMA 从页缓存直接送达网卡
    - 1 次，数据仍要从页缓存拷贝到 socket 缓冲区
    - 2 次，与传统 read 加 write 的拷贝次数相同
    - 4 次，只是系统调用次数减少了
  answer: 0
  explain: |-
    选项 0 正确：gather DMA 模式下内核不复制数据本体，只把页缓存中各数据块的内存描述符挂到 socket 缓冲区，网卡按描述符自行抓取组装数据包，CPU 全程不搬运数据，因此 CPU 拷贝次数为零。
    选项 1 错误：那是早期不支持 gather DMA 的 sendfile 行为，需要一次内核内部的页缓存到 socket 缓冲区拷贝；题目限定了网卡支持 gather DMA。
    选项 2 错误：传统 read 加 write 才有两次 CPU 拷贝，sendfile 的意义就是削减它们。
    选项 4 错误：sendfile 既减少系统调用也减少拷贝次数，并非只省系统调用；且次数也不是 4。
- type: multi
  question: 下列哪些场景适合使用 sendfile 这类零拷贝技术？
  options:
    - CDN 节点把磁盘上的静态视频文件原样下发给用户
    - 消息队列把磁盘日志段文件原样发送给消费者
    - 服务需要在发送前对文件内容做 TLS 加密
    - 网关需要在响应体中动态插入一段统计代码后返回
  answer: [0, 1]
  explain: |-
    选项 1 正确：静态文件原样下发是 sendfile 的教科书场景，数据不做任何修改，Nginx 的 sendfile 配置正是为它而生。
    选项 2 正确：Kafka 消费者拉取历史消息时，磁盘日志段原样通过网络发出，sendfile 让 broker 的 CPU 几乎不参与数据搬运，是其高吞吐的关键之一。
    选项 3 错误：TLS 要求在用户态对数据加密变换，数据必须进入用户空间，sendfile 的「不经过用户态」前提被破坏，HTTPS 下通常退化为常规拷贝路径。
    选项 4 错误：动态插入内容意味着要修改数据，同样必须把数据拿到用户态处理后再发送，零拷贝不适用。
- type: scenario
  scenario: |-
    一个图片下载服务 QPS 上涨后 CPU 持续偏高，火焰图显示热点集中在文件读取与数据拷贝相关的内核函数上。该服务只做一件事：把磁盘上的原始图片文件原样发给客户端，全程 HTTPS 终止在服务本机的 Nginx 上，由 Nginx 直接回源磁盘文件响应。
  question: 最合适的优化手段是哪一项？
  options:
    - 在业务进程里把图片预读到内存缓存，用普通 write 发送
    - 确认 Nginx 开启 sendfile，让原样转发的静态文件传输走零拷贝路径，业务进程不再经手文件内容
    - 把图片全部转存到内存盘 tmpfs 上
    - 为每个请求单独起一个线程负责拷贝，用并发分摊拷贝压力
  answer: 1
  explain: |-
    选项 1 错误：预读到业务进程内存恰恰把数据拉进用户态再写回内核，拷贝次数不减反增，还占大量进程内存，与优化目标相反。
    选项 2 正确：题目明确内容原样转发且 TLS 在 Nginx 层终止、响应直接来自磁盘文件，这正是 sendfile 的理想场景；开启后数据全程留在内核态，CPU 拷贝与上下文切换大幅减少，火焰图上的拷贝热点会显著下降，业务进程也不再需要参与文件搬运。
    选项 3 错误：tmpfs 只是把磁盘读变成内存读，省掉的只是磁盘 I/O，用户态来回拷贝的路径原封不动，且内存占用翻倍。
    选项 4 错误：拷贝的总工作量没有减少，加线程只会增加上下文切换开销，属于用并发掩盖问题。
- type: code
  question: 请实现一个传输方式分析函数，对比不同模式下的系统调用次数与 CPU 拷贝量。
  entry: transferProfile
  starter: |-
    function transferProfile(mode, fileSizeKb) {
      // mode 为 "traditional"：2 次系统调用（read 与 write），CPU 拷贝 2 次
      // mode 为 "sendfile"：1 次系统调用，CPU 拷贝 1 次（内核内页缓存到 socket）
      // mode 为 "gather"：1 次系统调用，CPU 拷贝 0 次（网卡 gather DMA 直取）
      // 返回对象 { "syscalls": 系统调用次数, "cpuCopiedKb": CPU 拷贝总量Kb }
      // 示例：transferProfile("sendfile", 100) 返回 { "syscalls": 1, "cpuCopiedKb": 100 }
    }
  tests:
    - input: ["traditional", 100]
      expect: { "syscalls": 2, "cpuCopiedKb": 200 }
      name: 传统路径两次拷贝
    - input: ["sendfile", 100]
      expect: { "syscalls": 1, "cpuCopiedKb": 100 }
      name: sendfile 内核内一次拷贝
    - input: ["gather", 50]
      expect: { "syscalls": 1, "cpuCopiedKb": 0 }
      name: gather 模式零拷贝
    - input: ["sendfile", 2048]
      expect: { "syscalls": 1, "cpuCopiedKb": 2048 }
      name: 大文件一次调用即可
  solution: |-
    function transferProfile(mode, fileSizeKb) {
      if (mode === "traditional") {
        return { syscalls: 2, cpuCopiedKb: fileSizeKb * 2 };
      }
      if (mode === "sendfile") {
        return { syscalls: 1, cpuCopiedKb: fileSizeKb };
      }
      if (mode === "gather") {
        return { syscalls: 1, cpuCopiedKb: 0 };
      }
      return { syscalls: 0, cpuCopiedKb: 0 };
    }
  hint: 按三种模式分别映射到固定的调用次数与拷贝次数，拷贝总量等于次数乘以文件大小。
```
