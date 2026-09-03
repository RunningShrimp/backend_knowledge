---
id: os-file-io
title: 文件描述符与文件 I/O
module: 02-操作系统
level: L1
hot2026: false
sources:
  - name: 小林coding：图解系统
    url: https://www.xiaolincoding.com/os/
  - name: JavaGuide：操作系统常见面试题
    url: https://javaguide.cn/cs-basics/operating-system/operating-system-basic-questions-01.html
  - name: 牛客网：【操作系统】面试题汇总
    url: https://www.nowcoder.com/discuss/825678
oneLiner: 用整数句柄代表打开的文件，按偏移量读写并在用完后关闭
prerequisites: []
links:
  - id: os-io-model
    reason: 一切 I/O 模型都建立在文件描述符这个抽象之上
  - id: net-overview
    reason: 网络连接在系统里同样是文件描述符
interview:
  q: 什么是文件描述符？fd 泄漏会导致什么问题？
  points: fd 是进程打开文件表的整数索引；0 1 2 是标准输入输出与错误；每个打开文件有偏移量；fd 有上限，泄漏耗尽后 accept 与 open 都会失败
---

## 生活类比

**存包柜的取件号牌**。把文件放进柜子（打开文件），柜子给你一张写着数字的号牌（文件描述符），之后凭号牌存取，不必记住柜子内部结构；柜子上还有个小指针记住你上次摸到哪一格（读写偏移量），下次接着来。用完把号牌还回去（close），柜格才能给别人用。

类比成立之处：号牌只是个数字代号，真实资源在柜子里，对应 fd 只是索引；每个打开会话有自己的进度指针，两个人各开同一份文件互不干扰；号牌有限，用完不还会导致后来者无牌可用。

类比失效之处：存包柜格子彼此独立，而多个 fd 可以指向同一个打开文件（fork 复制、dup 复制）；号牌丢了可以挂失，fd 泄漏程序自己很难察觉，只能靠配额报错暴露。

## 动画分镜

分镜设计：先画进程调用 open 拿到数字 3 的号牌特写；接着展开进程内部结构——一张描述符表，0、1、2 号槽位已标注为标准输入输出与错误，3 号指向系统打开文件表中的条目；然后演示每次 read 推进偏移量指针；最后画一个循环里不断 open 却不 close 的进程，描述符表槽位被塞满，新 open 报出 EMFILE 错误。

```steps
- title: open 发号牌
  desc: 打开文件成功后，系统返回一个整数当作句柄
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="60" width="100" height="50" rx="8" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      <text x="46" y="90" font-size="12" fill="#1e3a8a">进程 open</text>
      <rect x="180" y="52" width="110" height="66" rx="8" fill="#fef9c3" stroke="#eab308" stroke-width="2"/>
      <text x="196" y="78" font-size="12" fill="#854d0e">返回描述符 3</text>
      <text x="196" y="100" font-size="12" fill="#854d0e">一个整数句柄</text>
      <line x1="127" y1="85" x2="178" y2="85" stroke="#64748b" stroke-width="2" marker-end="url(#fiA)"/>
      <defs>
        <marker id="fiA" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 表里排座次
  desc: 进程私有描述符表按序号存槽位，0 1 2 三席常驻
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="60" y="30" width="200" height="120" rx="10" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="112" y="52" font-size="12" fill="#334155">进程描述符表</text>
      <rect x="80" y="64" width="160" height="18" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
      <text x="88" y="78" font-size="12" fill="#334155">0 标准输入</text>
      <rect x="80" y="88" width="160" height="18" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
      <text x="88" y="102" font-size="12" fill="#334155">1 标准输出</text>
      <rect x="80" y="112" width="160" height="18" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
      <text x="88" y="126" font-size="12" fill="#334155">2 标准错误</text>
      <rect x="80" y="136" width="160" height="0" rx="4"/>
    </svg>
- title: 新槽接文件
  desc: 每打开一个文件，表里占用下一个空闲槽位指向它
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="40" y="50" width="100" height="100" rx="8" fill="#f1f5f9" stroke="#64748b" stroke-width="2"/>
      <text x="58" y="72" font-size="12" fill="#334155">描述符表</text>
      <rect x="54" y="84" width="72" height="18" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
      <text x="60" y="98" font-size="12" fill="#334155">3 号槽</text>
      <rect x="200" y="50" width="100" height="100" rx="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2"/>
      <text x="216" y="72" font-size="12" fill="#92400e">打开文件表</text>
      <text x="210" y="100" font-size="12" fill="#92400e">文件 状态 偏移</text>
      <line x1="128" y1="95" x2="198" y2="95" stroke="#64748b" stroke-width="2" marker-end="url(#fiB)"/>
      <defs>
        <marker id="fiB" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#64748b"/>
        </marker>
      </defs>
    </svg>
- title: 偏移随之走
  desc: 每次读写从当前偏移开始并自动前进，可 seek 跳转
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="40" y="60" width="240" height="44" rx="6" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <circle cx="80" cy="82" r="6" fill="#10b981"/>
      <circle cx="160" cy="82" r="6" fill="#f59e0b"/>
      <text x="60" y="55" font-size="12" fill="#065f46">读前偏移</text>
      <text x="140" y="55" font-size="12" fill="#92400e">读后偏移</text>
      <text x="66" y="140" font-size="12" fill="#334155">按块读文件时偏移自动向后推进</text>
    </svg>
- title: close 还号牌
  desc: 关闭释放槽位与内核资源，忘关则槽位累积泄漏
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg">
      <rect x="25" y="45" width="130" height="90" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
      <text x="44" y="70" font-size="12" fill="#991b1b">只开不关</text>
      <rect x="36" y="82" width="108" height="12" rx="3" fill="#fecaca"/>
      <rect x="36" y="99" width="108" height="12" rx="3" fill="#fecaca"/>
      <rect x="36" y="116" width="108" height="12" rx="3" fill="#fecaca"/>
      <rect x="185" y="45" width="110" height="90" rx="8" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
      <text x="204" y="70" font-size="12" fill="#065f46">槽位耗尽</text>
      <text x="196" y="94" font-size="12" fill="#065f46">open 报错</text>
      <text x="196" y="116" font-size="12" fill="#065f46">accept 失败</text>
    </svg>
```

## 正文讲解

后端服务天天和「文件」打交道，但远不止磁盘上的文本。在 Linux 的设计哲学里，一切皆文件：磁盘文件、管道、网络连接、终端设备，在程序眼里都是同一种东西——一个整数句柄，叫文件描述符（File Descriptor，常缩写为 fd）。

它的机制很朴素。进程打开文件时，内核在自己的进程描述符表里分配一个空闲槽位，槽位号就是返回给你的 fd。前三号永远是保留席位：0 是标准输入、1 是标准输出、2 是标准错误，所以你写的服务启动后打的日志默认出现在 1 号上。此后每打开一个文件或建立一条 TCP 连接，就从 3 号开始往后占槽。每个打开的文件在内核里对应一条记录，其中最重要的字段是当前偏移量（Offset）：读 100 字节，偏移自动前进 100，下次接着读，这就是顺序读文件不用自己记位置的原因；需要乱序访问时用 seek 显式跳转。

这套抽象直接统一了文件与网络编程的接口：给服务端 accept 出来的连接发数据是 write，读请求是 read，和读写文件长得一模一样。后面要讲的 I/O 多路复用，复用的对象正是「一堆 fd 的就绪状态」。

工程上最要命的问题是 fd 泄漏：打开后忘记 close（包括异常路径上跳过的 close），槽位只借不还。Linux 对单个进程能持有的 fd 数量有上限（可用 ulimit 查看，默认常为 1024）。泄漏积累到上限后，open 失败事小，更要命的是 accept 新连接也会失败——服务从此拒绝所有新请求，表现为「连接数打满、服务假死」。排查手段是查看进程的 fd 数量并与基线对比，代码上则靠语言层面的 defer、try-with-resources 或 finally 保证关闭路径唯一且必然执行。

```quiz
- type: single
  question: 关于文件描述符的本质，下列说法最准确的是哪一项？
  options:
    - 它是进程打开文件表中一个槽位的整数编号，程序凭它间接访问内核中的文件资源
    - 它是文件在磁盘上的物理地址，程序直接用它在磁盘上定位数据
    - 它是文件内容的内存缓存地址，读写文件等于直接读写这块缓存
    - 它是文件的唯一全局编号，全系统任意进程都能用同一个编号访问同一文件
  answer: 0
  explain: |-
    选项 1 正确：fd 只是进程私有描述符表里的一个下标，真实的状态（偏移量、打开模式等）保存在内核的打开文件表里，程序通过系统调用凭编号间接操作。
    选项 2 错误：程序从不接触磁盘物理地址，定位数据是内核与文件系统的职责。
    选项 3 错误：fd 不是内存地址，读文件的数据会经过页缓存，但那是内核管理的，与 fd 这个编号本身无关。
    选项 4 错误：fd 是进程私有资源，同一个编号在不同进程里指向各自的对象；跨进程协作要通过管道、socket 等手段传递或继承 fd，而不是全局共用编号。
- type: multi
  question: 在 Linux 中，下列哪些对象可以用文件描述符来表示和操作？
  options:
    - 磁盘上的日志文件
    - 一条已建立的 TCP 连接
    - 程序的标准错误输出
    - 一块进程刚 malloc 的堆内存
  answer: [0, 1, 2]
  explain: |-
    选项 1 正确：磁盘文件经 open 后返回 fd，读写都通过它进行。
    选项 2 正确：Linux 网络编程中 socket 本身就是 fd，accept 返回的新连接就是一个新的整数描述符，这正是 I/O 多路复用能统一监听文件与网络的前提。
    选项 3 正确：标准错误固定占用 2 号描述符，日志输出本质上是对它做写操作。
    选项 4 错误：malloc 得到的堆内存只是进程虚拟地址空间中的一段，通过指针直接访问，不经过文件描述符体系；它是匿名内存映射，没有对应的 fd。
- type: judge
  question: 服务长期运行后频繁出现新连接建立失败，而 CPU 和内存都很空闲，fd 泄漏是值得优先排查的方向。
  answer: true
  explain: |-
    正确。fd 数量有进程级上限，泄漏达到上限后不仅 open 失败，accept 新连接也会失败，服务表现为无法接收新请求但既不 crash 也不占 CPU 内存，极具迷惑性。排查时可统计进程当前打开的 fd 总数并与正常基线对比，再按类型查看是文件、socket 还是 pipe 占用异常，定位到未关闭的代码路径后用统一的资源关闭机制修复。
```
