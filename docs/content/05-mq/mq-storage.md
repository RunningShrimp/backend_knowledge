---
id: mq-storage
title: Kafka 存储原理
module: 05-消息队列
level: L2
hot2026: false
sources:
  - name: JavaGuide：Kafka 常见问题总结
    url: https://javaguide.cn/high-performance/message-queue/kafka-questions-01.html
  - name: 掘金：Kafka 面试题
    url: https://juejin.cn/post/7566195186750980136
  - name: Apache Kafka 4.0.0 发布公告
    url: https://kafka.apache.org/blog/2025/03/18/apache-kafka-4.0.0-release-announcement/
  - name: 牛客网：Kafka 高频面试题及参考答案
    url: https://www.nowcoder.com/discuss/722529748491993088
oneLiner: 顺序追加写日志、页缓存与零拷贝，成就 Kafka 的高吞吐
prerequisites: [mq-partition]
links:
  - id: mq-partition
    reason: 分区日志是 Kafka 存储的基本单位
  - id: os-io-model
    reason: 高吞吐离不开操作系统 I/O 与页缓存机制
  - id: os-virtual-memory
    reason: 页缓存是虚拟内存体系中文件读写的关键路径
interview:
  q: Kafka 为什么吞吐高？
  points: 分区顺序追加写把随机 I/O 变顺序 I/O；依赖操作系统页缓存；消费发送走零拷贝；配合批量压缩与稀疏索引；具体以 Kafka 为例
---

## 生活类比

**记账本只往后写**：一本流水账每页只往后追加，笔尖永远停在最后一行，写得飞快；如果每记一笔都要翻到中间某页插进去（随机写），本子越厚翻页越慢。Kafka 的分区日志就是那本只往后写的账。

- 类比成立之处：「永远追加、绝不回头修改」正是顺序写快的本质——磁盘（尤其机械盘）顺序写的吞吐比随机写高几个数量级；账本写满换新本（segment 滚动），旧账按年份归档销毁（过期清理）。
- 类比失效之处：账本里的旧账不能改而业务有时需要更新，Kafka 用「追加修正记录」（如 compact 保留每个 key 最新值）来变通；且账本是单本的，Kafka 的日志被切成多段多副本分散存储，读取还走页缓存与零拷贝这些账本没有的机制。

## 动画分镜

镜头从「随机写」的挫败画面切入：机械硬盘磁头在盘片上来回疯狂寻道。切换到 Kafka：消息流像流水线一样笔直追加到分区日志末尾，磁头只顾往前走。随后镜头展示日志被切成一段段文件，旁边立着稀疏索引的目录卡。最后演示消费者读取时数据从页缓存直接送达网卡，跳过多余拷贝。

```steps
- title: 分区即日志
  desc: 每个分区就是一个只追加的消息日志
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="230" height="56" rx="6" fill="#ddd6fe"/><rect x="32" y="74" width="40" height="28" rx="3" fill="#a78bfa"/><text x="38" y="93" font-size="12">m1</text><rect x="80" y="74" width="40" height="28" rx="3" fill="#a78bfa"/><text x="86" y="93" font-size="12">m2</text><rect x="128" y="74" width="40" height="28" rx="3" fill="#c4b5fd"/><text x="134" y="93" font-size="12">m3</text><rect x="176" y="74" width="40" height="28" rx="3" fill="#c4b5fd"/><text x="182" y="93" font-size="12">m4</text><line x1="254" y1="88" x2="284" y2="88" stroke="#8b5cf6" stroke-width="2"/><polygon points="288,88 278,84 278,92" fill="#8b5cf6"/><text x="216" y="140" font-size="12">新消息只往后追加</text></svg>
- title: 顺序写磁盘
  desc: 磁头顺序前进写满一段再写下一段
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="110" cy="90" r="60" fill="#f5f3ff" stroke="#8b5cf6" stroke-width="2"/><circle cx="110" cy="90" r="8" fill="#8b5cf6"/><path d="M 110 90 A 45 45 0 0 1 152 70" fill="none" stroke="#10b981" stroke-width="3"/><text x="196" y="52" font-size="12" fill="#10b981">顺序写快</text><path d="M 110 90 L 60 55 M 110 90 L 165 130 M 110 90 L 70 125" stroke="#ef4444" stroke-width="2"/><text x="196" y="90" font-size="12" fill="#ef4444">随机寻道慢</text></svg>
- title: 分段与索引
  desc: 日志切段存储，稀疏索引加速按位移定位
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="60" width="70" height="50" rx="5" fill="#ddd6fe"/><text x="28" y="90" font-size="12">seg0</text><rect x="96" y="60" width="70" height="50" rx="5" fill="#ddd6fe"/><text x="108" y="90" font-size="12">seg1</text><rect x="176" y="60" width="70" height="50" rx="5" fill="#ddd6fe"/><text x="188" y="90" font-size="12">seg2</text><rect x="96" y="128" width="150" height="26" rx="5" fill="#fef9c3" stroke="#ca8a04"/><text x="106" y="146" font-size="12">稀疏索引 每 N 条记一行</text><line x1="131" y1="112" x2="131" y2="126" stroke="#ca8a04" stroke-width="2"/></svg>
- title: 页缓存加速
  desc: 读写都经过操作系统页缓存，热数据在内存
- title: 零拷贝发送
  desc: 消费读取时数据从页缓存直达网卡减少拷贝
- title: 过期清理
  desc: 按时间或大小删除旧段，compact 保留每 key 最新值
```

## 正文讲解

面试高频题：Kafka 为什么快？很多人答「用了消息队列所以快」，等于没答。答案藏在存储层，核心就一句话：**把随机 I/O 变成顺序 I/O，再把数据搬运的次数减到最少**。

第一板斧，**顺序追加写**。每个分区就是一个只允许追加的日志文件，消息永远写在末尾，写完就不改。对磁盘而言，顺序写的吞吐能比随机写高几个数量级——机械盘省去了磁头来回寻道，SSD 也能减少写入放大。这解释了一个反直觉现象：Kafka 把「内存级」的吞吐跑在了「磁盘级」的成本上。

第二板斧，**操作系统页缓存（Page Cache）**。Kafka 自己不缓存消息，读写都走操作系统的文件缓存：写入先进页缓存由内核异步刷盘，最近被读过的数据留在内存里被后续消费者直接命中。这样连 Kafka 进程自身的内存管理都省了，JVM 重启也不丢缓存。

第三板斧，**零拷贝**。消费者拉取消息时，数据从页缓存直接送到网卡，跳过「内核拷到用户态再拷回内核」的往返（细节可回顾操作系统域的零拷贝知识点）。

配套机制也很务实：日志按大小切成一段段 **segment** 文件，配上**稀疏索引**——不必给每条消息建索引，每隔若干条记一个「位移加文件位置」，查找时先二分索引再顺序扫描一小段，定位又快又省内存。过期数据按时间或大小整段删除，日志压缩（Compact）则为每个 key 只保留最新值。

这套设计的取向很明确：**为吞吐和顺序消费而生**。它不擅长随机删除与原地更新，这正是它与数据库存储引擎分工不同的根源。

**截至 2026-09**：Kafka 4.0（2025-03 发布）起已移除 ZooKeeper 模式、仅支持 KRaft，元数据管理与控制器选举职责已收进 Broker 内部的 Quorum Controller——凡涉及「Kafka 架构里 ZooKeeper 承担什么」的存储与元数据题，标准答案已按此更新，详见新知识点「KRaft：Kafka 去 ZooKeeper 时代」（mq-kraft）。

```quiz
- type: single
  question: 以 Kafka 为例，其存储层获得高吞吐的主要原因组合是？
  options:
    - 数据全部驻留内存，读写零磁盘操作
    - 顺序追加写日志、操作系统页缓存、消费发送零拷贝
    - 采用比 B 加树更快的红黑树索引消息
    - 分区数越多单条消息越小，所以越快
  answer: 1
  explain: |-
    选项一错误：Kafka 明确落盘持久化，靠的是页缓存让热数据停在内存，而非全量驻留内存。
    选项二正确：三件套分别把随机写变顺序写、让读写命中内存、减少数据搬运拷贝，是高吞吐的存储层根基。
    选项三错误：Kafka 用的是稀疏索引加顺序扫描，不是红黑树；消息定位场景也用不上平衡树的随机更新能力。
    选项四错误：消息大小由业务决定，与分区数无关；分区过多反而增加文件句柄与副本管理开销。
- type: scenario
  scenario: |-
    同事看了 Kafka 高吞吐的介绍后提出疑问：「磁盘明明比内存慢得多，Kafka 把消息写在磁盘上，怎么反而比很多纯内存组件吞吐还高？」
  question: 下列解释中最准确的是？
  options:
    - 因为 Kafka 压缩了消息，磁盘体积小所以读写快
    - 因为顺序写磁盘的吞吐远高于随机写，叠加页缓存后热数据读写基本发生在内存，消费路径还有零拷贝减少搬运
    - 因为 Kafka 只写一半消息就返回成功，节省了一半时间
    - 因为磁盘在现代服务器上已经和内存一样快
  answer: 1
  explain: |-
    选项一不准确：压缩减少磁盘占用与网络传输，但不是吞吐反超内存组件的主因。
    选项二正确：顺序写消除了寻道开销使磁盘吞吐逼近内存级，页缓存让热路径落在内存，零拷贝消除冗余拷贝，三者叠加才成就高吞吐。
    选项三错误：写一半就返回是可靠性灾难，Kafka 从不这么做，写入确认语义完整。
    选项四错误：磁盘仍远慢于内存，优势来自访问模式（顺序）与缓存路径，而非介质速度相当。
- type: code
  question: 实现稀疏索引查找 indexLookup：输入按 offset 升序排列的索引条目数组（每项为 [offset, position]）与目标 offset。返回所有 offset 小于等于目标值中最大者对应的 position；若无任何条目满足，返回 -1。这模拟了 Kafka 定位消息时先查稀疏索引的过程。
  entry: indexLookup
  starter: |-
    function indexLookup(entries, target) {
      // entries 形如 [[offset, position], ...]，按 offset 升序
      // 返回对应 position，无满足条目返回 -1
    }
  tests:
    - input: [[[0, 0], [100, 4096], [200, 8192]], 150]
      expect: 4096
      name: 落在两索引之间取较小者
    - input: [[[0, 0], [100, 4096]], 99]
      expect: 0
      name: 未达下一索引取上一条
    - input: [[[100, 4096]], 50]
      expect: -1
      name: 全部大于目标返回负一
    - input: [[[0, 0]], 999]
      expect: 0
      name: 目标远超最后索引
  solution: |-
    function indexLookup(entries, target) {
      let position = -1;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i][0] <= target) {
          position = entries[i][1];
        } else {
          break;
        }
      }
      return position;
    }
  hint: 顺序扫描时不断记录满足条件的最后一项，遇到更大 offset 即可停止
```
