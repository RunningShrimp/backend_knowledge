---
id: node-stream
title: Stream 流式处理
module: 11-Python与Node
level: L2
hot2026: false
sources:
  - name: stream — Node.js 官方文档
    url: https://nodejs.org/api/stream.html
  - name: Buffer — Node.js 官方文档
    url: https://nodejs.org/api/buffer.html
oneLiner: 数据分块流动边到边处理，内存占用不随文件大小增长
prerequisites: [node-loop]
links:
  - id: os-oom
    reason: 整文件读入内存是 OOM 的常见来源，流式是针对性解法
  - id: os-io-model
    reason: 流的分块就绪依赖操作系统非阻塞 I/O 与就绪通知
interview:
  q: 读取大文件用 fs.readFile 和 fs.createReadStream 差在哪？
  points: readFile 把整个文件缓冲进内存且必须等全量；createReadStream 分块流动，内存恒定、首字节更快，但需要正确处理错误与背压
---

## 生活类比

泡澡 vs 淋浴。前一种做法是把整个湖的水先抽进自家泳池（readFile 全量读入内存），抽完才开始洗——湖太大，泳池（进程内存）先爆了。后一种做法是淋浴（Stream）：水龙头边流边用，任何时刻身上只有一捧水（内存里只有当前小块），总水量再大也不影响你家泳池的容量。

类比成立的地方：内存占用与总数据量脱钩，这正是流式的本质。失效的地方：淋浴没法「一次看到全貌」——需要随机跳转、整体排序这类必须掌握全量数据的操作，流式并不直接适用，要借助外部排序或落盘等手段。

## 动画分镜

左侧大文件方块不断碎裂成小块，沿蓝色管道流向右侧处理节点，右下角内存表盘始终停在同一格；中段插入背压环节：下游变慢时管道上方的阀门自动关小，上游水流随之变细。

```steps
- title: 全量之痛
  desc: readFile 把整个文件缓冲进内存，大文件直接触发 OOM
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="50" width="90" height="70" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="32" y="80" font-size="12">2GB 文件</text><text x="32" y="98" font-size="12">readFile</text><polygon points="150,76 190,90 150,104" fill="#dc2626"/><rect x="200" y="44" width="96" height="82" rx="8" fill="#fecaca" stroke="#b91c1c"/><text x="212" y="72" font-size="12">进程内存</text><text x="212" y="92" font-size="12">冲到 2GB+</text><text x="212" y="112" font-size="12">触发 OOM</text></svg>
- title: 分块流动
  desc: createReadStream 每次只读一小块，边读边交给下游处理
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="st2" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#3b82f6"/></marker></defs><rect x="14" y="64" width="76" height="52" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="24" y="86" font-size="12">大文件</text><text x="24" y="104" font-size="12">源头</text><rect x="126" y="64" width="64" height="52" rx="8" fill="#eff6ff" stroke="#60a5fa"/><text x="136" y="86" font-size="12">64KB</text><text x="142" y="104" font-size="12">块</text><rect x="226" y="64" width="80" height="52" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="236" y="86" font-size="12">逐块处理</text><text x="236" y="104" font-size="12">内存恒定</text><line x1="90" y1="90" x2="122" y2="90" stroke="#3b82f6" marker-end="url(#st2)"/><line x1="190" y1="90" x2="222" y2="90" stroke="#3b82f6" marker-end="url(#st2)"/></svg>
- title: 管道衔接
  desc: 用 pipeline 把读写与转换流串成处理链，任一环出错整链销毁
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="st3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#64748b"/></marker></defs><rect x="12" y="66" width="76" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="24" y="86" font-size="12">读取流</text><text x="24" y="102" font-size="12">Read</text><rect x="122" y="66" width="76" height="44" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="132" y="86" font-size="12">转换流</text><text x="132" y="102" font-size="12">逐行解析</text><rect x="232" y="66" width="76" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="242" y="86" font-size="12">写入流</text><text x="242" y="102" font-size="12">入库</text><line x1="88" y1="88" x2="118" y2="88" stroke="#64748b" marker-end="url(#st3)"/><line x1="198" y1="88" x2="228" y2="88" stroke="#64748b" marker-end="url(#st3)"/></svg>
- title: 背压保护
  desc: 下游消费慢时上游自动暂停读取，防止数据堆积回内存
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="76" height="52" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="30" y="82" font-size="12">上游</text><text x="30" y="100" font-size="12">读得快</text><circle cx="160" cy="86" r="26" fill="#fef9c3" stroke="#eab308"/><text x="136" y="82" font-size="12">缓冲区</text><text x="140" y="98" font-size="12">将满</text><rect x="224" y="60" width="76" height="52" rx="8" fill="#fee2e2" stroke="#dc2626"/><text x="234" y="82" font-size="12">下游</text><text x="234" y="100" font-size="12">写得慢</text><line x1="96" y1="86" x2="130" y2="86" stroke="#64748b"/><line x1="186" y1="86" x2="220" y2="86" stroke="#64748b"/><text x="76" y="150" font-size="12">下游喊停，上游暂停读取</text></svg>
- title: 四种流类型
  desc: 可读、可写、双工、转换各司其职，组合出完整处理链
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="36" width="130" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="28" y="56" font-size="12">可读 Readable</text><text x="28" y="72" font-size="12">产出数据</text><rect x="174" y="36" width="130" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="186" y="56" font-size="12">可写 Writable</text><text x="186" y="72" font-size="12">消费数据</text><rect x="16" y="100" width="130" height="40" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="28" y="120" font-size="12">双工 Duplex</text><text x="28" y="136" font-size="12">可读可写</text><rect x="174" y="100" width="130" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="186" y="120" font-size="12">转换 Transform</text><text x="186" y="136" font-size="12">中间加工</text></svg>
```

## 正文讲解

运维半夜报警：Node 服务在把用户上传的一个 2GB 日志文件转码时，内存冲到 4GB，触发 OOM 被内核杀掉。代码用的是 fs.readFile——它会把整个文件一次性缓冲进内存。文件 2GB，内存就得 2GB 起步，再算上处理副本翻倍。Stream（流）就是针对这个问题的语言级方案。

流的核心思想是分块（chunk）流动：createReadStream 每次只读一小块（默认 64KB），数据像流水线一样从源头流向目的地，任意时刻内存里只有正在处理的这一小块，占用与文件总大小无关。Node 把流分成四类：可读流（Readable）产出数据，可写流（Writable）消费数据，双工流（Duplex）两者兼备，转换流（Transform）在中间加工——比如 zlib 的压缩流、按行切分的解析流。

生产里几乎总是用 pipeline 把读写与转换流串起来，而不是手写 pipe：pipeline 保证某一环出错时整条链被正确销毁，不会留下半开的文件句柄。

还有一块拼图叫背压（backpressure）：下游消费慢（比如写磁盘比读网络慢）时，如果上游继续灌水，数据会堆积在内存里，OOM 会以另一种方式回来。流的协议里下游可以告诉上游「先停一停」，上游暂停读、下游写完再恢复，pipeline 自动帮你处理这件事。理解了这一点，「用流处理大文件内存恒定」才不是一句口号。

```quiz
- type: single
  question: 用 fs.createReadStream 处理一个 2GB 的日志文件，Node 进程的内存占用表现如何？
  options:
    - 内存随读取进度线性增长，最终约 2GB
    - 内存占用与文件大小基本无关，稳定在小缓冲量级
    - 内存占用约等于文件大小的一半
    - createReadStream 不占内存，因为数据不经过进程
  answer: 1
  explain: |-
    A 错：那是 readFile 全量缓冲的行为，流式读取不缓存整个文件。
    B 对：每次只有当前小块在内存中流转，默认块大小 64KB，占用与总大小无关。
    C 错：流没有任何按比例缩放的内存模型，一半大小的说法无依据。
    D 错：数据必须经过进程内存被你的代码处理，只是同一时刻只有一小块。
- type: scenario
  scenario: |-
    用户通过网页上传 1GB 的 CSV，后端要解析每行并写入数据库。第一版代码用 fs.readFile 读入后按换行 split 解析，压测时进程内存涨到 3GB，偶发被 OOM 杀掉。
  question: 下列改进方案哪个最对症？
  options:
    - 换一台内存 64GB 的机器，让 readFile 放心读
    - 用 createReadStream 按块读取，配合转换流逐行解析并分批入库
    - 先把文件压缩成 zip 再 readFile，内存就小了
    - 把解析逻辑放进 setTimeout 排队执行，避免内存峰值
  answer: 1
  explain: |-
    A 错：硬件兜底不可扩展，文件大小没有上限，内存峰值问题依旧存在。
    B 对：流式读取让内存恒定，转换流按行切分，分批写库控制下游压力，是流处理的标准链路。
    C 错：zip 解压后仍要全量载入内存，只是把问题推迟了一步。
    D 错：定时器不改变数据都要进内存的事实，峰值依旧。
- type: code
  question: 模拟带背压的流式写入。chunks 是字符串数组，按顺序写入容量为 limit 的缓冲区：写入某块之前，若缓冲区当前长度加该块长度超过 limit，则先把缓冲区整体冲刷（清空，冲刷次数加 1）再写入。恰好等于容量不冲刷。返回最终缓冲区内容与总冲刷次数，形如 [内容字符串, 次数]。
  entry: streamWrite
  starter: |-
    function streamWrite(chunks, limit) {
      // chunks 形如 ["ab", "cd", "ef"]，limit 形如 4
      // 返回 [最终缓冲区内容, 冲刷次数]
    }
  tests:
    - input: [["ab", "cd", "ef"], 4]
      expect: ["ef", 1]
      name: 第三块触发冲刷
    - input: [["abc"], 5]
      expect: ["abc", 0]
      name: 单块无需冲刷
    - input: [["aa", "bb"], 2]
      expect: ["bb", 1]
      name: 等于容量不冲刷
  solution: |-
    function streamWrite(chunks, limit) {
      let buffer = "";
      let flushes = 0;
      for (let i = 0; i < chunks.length; i++) {
        if (buffer.length + chunks[i].length > limit) {
          buffer = "";
          flushes++;
        }
        buffer += chunks[i];
      }
      return [buffer, flushes];
    }
  hint: 每块写入前先判断 buffer 长度加块长是否大于 limit。
```
