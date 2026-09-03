---
id: cache-bloom
title: 布隆过滤器
module: 04-缓存
level: L2
hot2026: false
oneLiner: 位数组加多个哈希，以极小空间回答可能存在或一定不存在
prerequisites: [cache-penetration]
links:
  - id: cache-penetration
    reason: 布隆过滤器最常见的用途是在缓存前拦截穿透请求
  - id: cache-breakdown
    reason: 与互斥重建同属缓存防线的组合手段
interview:
  q: 布隆过滤器为什么可能误判？为什么不能删除元素？
  points: 多个元素的哈希位共享同一个位数组，位为 1 只能说明可能存在，位为 0 则一定不存在；误判率随元素增多上升；标准布隆过滤器不支持删除，清零共享位会误伤其他元素，需要删除能力可用计数型等变体
sources:
  - name: 阿里云开发者社区《Redis 缓存穿透和雪崩相关概念》
    url: https://developer.aliyun.com/article/1098715
  - name: 牛客网：腾讯面试缓存穿透、击穿和雪崩
    url: https://www.nowcoder.com/discuss/757655282469134336
---

## 生活类比

门卫的小本本。门卫不记名单全文，只准备一排灯（位数组）。每个报名的人用三把不同的「钥匙」（哈希函数）各点亮一盏灯。来访的人也用同样的三把钥匙试：只要有一盏灯是灭的，门卫就肯定没登记过你（一定不存在）；三盏全亮，也未必登记过你（可能是别人点亮了同一批灯）。

- 类比成立的地方：用一排灯替代整本名单，对应位数组的极小空间；「有灭必没登记」对应布隆过滤器可靠的否定判断。
- 类比失效的地方：门卫的灯被多人共享，导致「可能存在」不可靠，且无法把某人除名——关灯会误伤共享这盏灯的其他人，这正是标准布隆过滤器不支持删除的原因。

## 动画分镜

分镜先展示一个全 0 的位数组；写入元素时多个哈希位被点亮；查询时对比两种结果——任一位为 0 直接拒绝，全 1 则提示可能存在需回源；最后把过滤器放到缓存入口，展示非法请求在第一道关卡就被拦下的整体架构。

```steps
- title: 初始化位数组
  desc: 准备一个 m 位的数组，所有位全部置 0
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="70" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="110" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="150" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="190" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="230" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="60" y="150" font-size="13">m 位全 0 的位数组</text></svg>
- title: 写入点亮多位
  desc: 用 k 个哈希函数算出 k 个下标，把这些位全部置 1
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="70" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="110" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="150" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="190" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="230" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="80" y="150" font-size="13">元素 ab 点亮 2 个位</text><text x="30" y="50" font-size="13">写入</text></svg>
- title: 查询有零必无
  desc: 任一位为 0 说明从未写入，可放心直接拒绝
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="70" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="110" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="150" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><rect x="190" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="230" y="70" width="40" height="40" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="70" y="150" font-size="13">查到 0 位，一定不存在</text></svg>
- title: 全一可能误判
  desc: 位被其他元素共享，判定存在需要回源确认
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="70" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="110" y="70" width="40" height="40" fill="#facc15" stroke="#f59e0b" stroke-width="2"/><text x="118" y="95" font-size="13" fill="#ffffff">?</text><rect x="150" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="190" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><rect x="230" y="70" width="40" height="40" fill="#22c55e" stroke="#16a34a" stroke-width="2"/><text x="50" y="150" font-size="13">全 1 只是可能存在</text></svg>
- title: 挡在缓存之前
  desc: 放在缓存入口，判定不存在的请求不再打扰缓存与数据库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="30" cy="90" r="14" fill="#dbeafe" stroke="#3b82f6" stroke-width="2"/><text x="22" y="95" font-size="12">请求</text><rect x="70" y="60" width="80" height="60" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="82" y="86" font-size="12">布隆过滤器</text><text x="86" y="106" font-size="12">第一道关</text><rect x="185" y="30" width="100" height="34" rx="8" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="205" y="52" font-size="12">缓存</text><rect x="185" y="90" width="100" height="34" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="210" y="112" font-size="12">数据库</text><line x1="44" y1="90" x2="70" y2="90" stroke="#22c55e" stroke-width="2"/><line x1="150" y1="90" x2="185" y2="60" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3"/></svg>
- title: 同步与重建
  desc: 过滤器要与全量数据保持同步，常配定期重建与增量更新
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="45" width="125" height="40" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="2"/><text x="45" y="70" font-size="13">数据库全量数据</text><rect x="180" y="45" width="115" height="40" rx="8" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/><text x="195" y="70" font-size="13">每日全量重建</text><line x1="150" y1="65" x2="180" y2="65" stroke="#22c55e" stroke-width="2"/><rect x="70" y="110" width="180" height="36" rx="8" fill="#ffffff" stroke="#94a3b8" stroke-width="2"/><text x="88" y="133" font-size="13">白天新数据增量写入</text></svg>
```

## 正文讲解

拦截穿透需要一种能力：不用真的去查数据库，就快速判断「这个 key 大概率没见过」。全量存一遍 id 太占内存，排序数组加二分又要维护有序性。布隆过滤器（Bloom Filter）给出了一个漂亮的折中：一个 m 位的位数组加 k 个独立的哈希函数，用极小空间换「可能存在，一定不存在」的判断。

写入时，把元素用 k 个哈希函数各算出一个下标，把位数组对应位置全部置 1。查询时同样算 k 个位置：只要有一个位置是 0，这个元素一定从未被写入——因为写入必然点亮它；如果 k 个位置全是 1，只能说「可能存在」，因为这些位可能被多个不同元素共享点亮。这种「可能存在」的误判（False Positive）随元素增多而上升，可以通过调大 m 或合理选择 k 压低，但无法降到零。

两个关键性质决定了它的用法。第一，它的否定判断是可靠的：判定不存在就一定不存在，所以非常适合放在缓存之前拦截非法 id——判定不存在直接拒绝，请求根本不会到达缓存和数据库。第二，标准布隆过滤器不支持删除：把某元素点亮的位清零，会连带影响共享这些位的其他元素，误伤之后可能出现「判定不存在但实际存在」的严重错误；需要删除能力要改用计数型布隆过滤器等变体。

工程实践中还要注意同步：过滤器需要与数据库的全量数据保持一致，常见做法是每日全量重建加实时增量写入，否则新增的合法 id 会被误拦成「不存在」。

```quiz
- type: single
  question: 关于布隆过滤器的判定结果，下列说法正确的是？
  options:
    - 判定为存在则一定存在，判定为不存在则可能存在
    - 判定为不存在则一定不存在，判定为存在则可能误判
    - 两种判定结果都可能出错
    - 两种判定结果都绝对准确
  answer: 1
  explain: |-
    选项 A 错：说反了。写入时会把 k 个哈希位全部置 1，只要查到一个 0 位，就说明该元素从未被写入。
    选项 B 对：位为 0 说明这些位从未被点亮，元素必然不存在；位全为 1 可能是其他元素共享点亮的，存在误判可能，需要回源确认。
    选项 C 错：否定判断是精确的，出错只发生在肯定判断上。
    选项 D 错：恰恰相反，肯定判断的误判是布隆过滤器用空间换时间的固有代价。
- type: scenario
  scenario: |-
    某网关在缓存前部署了布隆过滤器拦截商品 id，每日凌晨用数据库全量数据重建一次，白天新上架的商品只写数据库、不更新过滤器。上线三天后客服接到投诉：部分当天新上架的商品无法访问，直接返回「商品不存在」。
  question: 最可能的原因与改法是？
  options:
    - 布隆过滤器位数组太小，应立即扩容 10 倍
    - 白天新增的商品没同步进过滤器，被误判为不存在而拦截，应增加实时增量写入或缩短重建周期
    - 哈希函数数量太多导致性能下降，应减少到 1 个
    - 这是缓存雪崩，应给所有 key 的过期时间加随机抖动
  answer: 1
  explain: |-
    选项 A 错：扩容能降低误判率，但症状是「特定时间段的新商品稳定失败」，而存量商品访问正常，这不是误判率问题，是数据没同步。
    选项 B 对：过滤器只在凌晨重建，白天新写入数据库的 id 不在其中，请求被「判定不存在」直接拒绝。布隆过滤器只能拦不存在的 id，绝不能拦真实存在的 id，必须保证写入路径同步更新过滤器或大幅缩短重建间隔。
    选项 C 错：哈希数量影响误判率与写入成本，与「新商品被拦」的时段特征无关，减到 1 个反而推高误判率。
    选项 D 错：雪崩是缓存大面积失效导致数据库被打垮，与本题「合法请求被过滤器拒绝」的机理完全不同。
- type: judge
  question: 判断：标准布隆过滤器可以安全地删除单个元素。
  answer: false
  explain: 错。位数组的位被多个元素共享，删除某元素时把它的位清零，会连带清掉其他元素点亮的位，导致后续查询把实际存在的元素误判为不存在。需要删除能力应使用计数型布隆过滤器等变体，让每个位维护计数而不是单个比特。
- type: code
  question: 模拟一个布隆过滤器：位数组长 m，两个哈希函数为「字符编码之和取模」与「首字符编码取模」，先加入 keys 再判定 queries。
  entry: bloom
  starter: |-
    function bloom(m, keys, queries) {
      // m 为位数组长度
      // 哈希函数一：所有字符编码之和 % m；哈希函数二：首字符编码 % m
      // 先把 keys 全部加入位数组，再对 queries 逐个判定
      // 返回结果数组，元素为 "可能存在" 或 "一定不存在"
    }
  tests:
    - input: [10, ["ab"], ["ab"]]
      expect: ["可能存在"]
      name: 已加入元素判定为可能存在
    - input: [10, ["ab"], ["ba"]]
      expect: ["一定不存在"]
      name: 位不全为一判定不存在
    - input: [10, ["ab"], ["kb"]]
      expect: ["可能存在"]
      name: 共享位导致误判
    - input: [5, ["a", "b"], ["c"]]
      expect: ["一定不存在"]
      name: 多元素下未加入元素被拒
    - input: [10, ["ab", "cd"], ["ab", "zz"]]
      expect: ["可能存在", "一定不存在"]
      name: 批量查询混合结果
  solution: |-
    function bloom(m, keys, queries) {
      const bits = new Array(m).fill(0);
      const pos = (s) => {
        let sum = 0;
        for (const ch of s) {
          sum += ch.charCodeAt(0);
        }
        return [sum % m, s.charCodeAt(0) % m];
      };
      for (const k of keys) {
        const p = pos(k);
        bits[p[0]] = 1;
        bits[p[1]] = 1;
      }
      const out = [];
      for (const q of queries) {
        const p = pos(q);
        out.push(bits[p[0]] === 1 && bits[p[1]] === 1 ? "可能存在" : "一定不存在");
      }
      return out;
    }
  hint: 先实现计算两个下标的哈希函数，加入时置 1，查询时任一位为 0 即判定一定不存在。
```
