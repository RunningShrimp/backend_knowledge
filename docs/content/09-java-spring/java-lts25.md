---
id: java-lts25
title: Java 21→25 LTS：语言新特性
module: 09-Java与Spring
level: L2
hot2026: true
oneLiner: 升级问法从 8/11 变成 21→25，新语法让 Java 不再啰嗦
prerequisites: []
links:
  - id: java-virtual-thread
    reason: Scoped Values 是虚拟线程场景下替代 ThreadLocal 的官配
  - id: java-gc
    reason: JDK 25 的 AOT 与紧凑对象头属于运行时演进，与 GC 话题衔接
interview:
  q: Java 25 是当前 LTS，从 21 到 25 有哪些值得在面试里说的语言新特性？
  points: Java 25 于 2025-09-16 GA 接棒 21 成为当前 LTS；Record 与密封类建模不可变数据层次；switch 模式匹配配合 when 守卫；Unnamed Variables（JEP 456）与 Module Import（JEP 511）；Scoped Values（JEP 506 定稿）替代 ThreadLocal；Compact Object Headers 与 AOT 是运维向加分项
sources:
  - name: OpenJDK：JDK 25 项目页（LTS 特性清单）
    url: https://openjdk.org/projects/jdk/25/
  - name: inside.java：What's New in Java 25 in 2 Minutes
    url: https://inside.java/2025/10/17/new-in-jdk-25-2-mins/
  - name: 阿里云开发者社区：虚拟线程、模式匹配 switch、结构化并发、序列集合
    url: https://developer.aliyun.com/article/1735858
---

## 生活类比

换新手机。相册、通讯录原样迁移（存量代码不用改），但新相机（switch 模式匹配）、新电池（AOT 与紧凑对象头）、新隐私沙盒（Scoped Values）让体验整体上一个台阶。**类比成立点**：向后兼容、增量升级，旧功能照常运转。**类比失效点**：换手机要迁移数据、重新适应，而 Java 升级对业务代码几乎零改动——这比换手机省心得多；另外「还在用 8」不是节俭，是主动放弃了一整代生产力工具。

## 动画分镜

时间轴从 Java 8 一路快进到 21 与 25 两个高亮节点；随后画面切换到代码工坊：一行 Record 声明展开成一摞样板方法后瞬间坍缩成单行；sealed 层次像家族树一样只长出许可的分支；switch 模式匹配像分拣机按形状分流包裹，特例包裹优先过检；下划线变量变成被红线划掉的占位符；结尾镜头停在运维看板上，启动时间条缩短、内存占用条下降。

```steps
- title: LTS 换代
  desc: Java 25 于 2025-09-16 GA 接棒 21 成为当前 LTS，面试版本问法从 8/11 转向 21→25 升级路径。
- title: Record 建模
  desc: 一行声明纯数据载体，自动生成构造器、访问器与 equals，不可变且隐式 final。
- title: 密封类封层次
  desc: sealed 加 permits 限定谁能继承，类型层次封闭，为编译器穷举检查打地基。
- title: switch 模式匹配
  desc: 分支直接对类型匹配并解构，when 守卫处理特例，case 顺序即语义，default 兜底。
- title: 语法减负
  desc: Unnamed Variables（JEP 456）用下划线声明不使用的变量，Module Import（JEP 511）一行导入整个模块。
- title: 并发与运维向
  desc: Scoped Values（JEP 506 定稿）替代 ThreadLocal 的现代方案，Compact Object Headers（JEP 519）与 AOT（JEP 483/514/515）省内存快启动。
```

## 正文讲解

面试开场常问「你们项目用的什么 JDK」。2025-09-16，Java 25 正式 GA，接棒 21 成为当前 LTS，这个问题的「体面答案」随之升级——过去聊 Java 8 新特性是常规操作，如今问法已转向「21→25 的升级路径」，回答「我们还在用 8」从稳重变成了减分项。

先看建模层。**Record** 把「纯数据载体」压缩成一行声明，自动生成构造器、访问器与 equals，天然不可变；**密封类**（sealed）用 permits 限定继承层次，让类型集合封闭可控。两者组合是现代 Java 建模的标准答案，也是下一篇特性的前提。

再看分发层。**switch 模式匹配**让分支直接对类型匹配并解构，`case Square s when s.side() > 10` 这样的守卫写法把 if-else instanceof 瀑布压成一目了然的分拣表——注意 case 顺序即语义，特例必须写在一般模式之前。**Unnamed Variables**（JEP 456 定稿）用下划线声明「我就是不用这个变量」，让穷举分支更诚实；**Module Import**（JEP 511 定稿）一行 `import module java.base` 替换几十条 import。

并发与运维向：**Scoped Values**（JEP 506 定稿）提供不可变、有边界寿命的共享数据，弥补 ThreadLocal 可变且需手动清理的缺陷，与虚拟线程是官配。运维侧 JDK 25 还有 Compact Object Headers（JEP 519）压缩对象头省内存，AOT 类加载与方法画像（JEP 483/514/515）加速启动——一句带过：云原生 Java 的「省内存、快启动」两条线都已在 LTS 里就位。

升级建议：新项目直接 21 或 25；存量按 17→21→25 节奏推进，语言特性几乎零成本，主要工作量在生态与构建插件适配。

```quiz
- type: single
  question: 关于 Java 21→25 的语言新特性，下列说法正确的是？
  options:
    - Scoped Values 绑定的是可变且全局共享的状态
    - switch 模式匹配按 case 顺序求值，带 when 守卫的特例分支应写在更一般的模式之前
    - Unnamed Variables 声明的下划线变量可以在后续表达式中正常读取
    - Record 可以通过 extends 继承任意业务基类来复用字段
  answer: 1
  explain: |-
    A 错误：Scoped Values 的核心卖点恰恰是不可变、有边界寿命，随作用域结束自动失效。
    B 正确：模式匹配自上而下逐个尝试，特例（带守卫的分支）写在后面会被一般模式先截胡，顺序即语义。
    C 错误：下划线变量的语义就是「不使用」，读取它无法通过编译，这正是 JEP 456 的约束。
    D 错误：Record 隐式 final 且不能继承其他类，字段全部在头部声明，复用要走组合。
- type: scenario
  scenario: |-
    团队一个 JDK 8 的策略引擎项目里堆着大量手写 getter 的 POJO，以及一长串 if-else 加 instanceof 的类型分发代码，计划升级 Java 25 并重构。
  question: 升级收益与路径怎么选？
  options:
    - 用 Record 替代纯数据 POJO、sealed 加 switch 模式匹配替代 instanceof 链，按 17→21→25 分步升级并在测试环境先验证构建插件兼容
    - 把所有类一律改成 Record，包括带可变状态的实体类
    - 只升级版本不改任何代码，新特性会自动重写旧代码
    - 跨版本风险不可控，等下一个 LTS 再说
  answer: 0
  explain: |-
    A 正确：Record 与密封层次加模式匹配正是对这两类坏味道的官方解法；跨 LTS 分步升级、先验证工具链，是生产级迁移的稳妥路径。
    B 错误：Record 不可变，JPA 实体、带状态的领域对象都不适合，要按「是否纯数据」甄别。
    C 错误：新特性只是提供新工具，不会自动重构任何旧代码。
    D 错误：升级路径成熟且语言特性几乎零成本，无限期等待只会让技术债越滚越大。
- type: code
  question: 用 JS 模拟 Java switch 模式匹配的分发语义。密封层次 Shape 有三个分支，case 顺序即优先级。一、带 when 守卫的特例分支，Rect 且面积 w*h 大于 100，返回字符串 'big:' 拼接面积数值；二、Square 分支返回 side*side（数字）；三、Rect 分支返回 w*h（数字）；未命中任何分支返回 'unknown'。实现 matchShapes(shapes) 按此顺序分发并返回结果数组。
  entry: matchShapes
  starter: |-
    function matchShapes(shapes) {
      // shapes 形如 [{kind:'rect',w:20,h:10},{kind:'square',side:4}]
      // 守卫特例（rect 且面积>100）必须最先匹配，返回结果数组
    }
  tests:
    - input:
        - [{"kind": "rect", "w": 20, "h": 10}]
      expect: ["big:200"]
      name: 守卫特例优先
    - input:
        - [{"kind": "square", "side": 4}]
      expect: [16]
      name: Square 分支解构
    - input:
        - [{"kind": "rect", "w": 20, "h": 4}]
      expect: [80]
      name: 普通 Rect 分支
    - input:
        - [{"kind": "square", "side": 4}, {"kind": "rect", "w": 20, "h": 4}, {"kind": "circle", "r": 1}]
      expect: [16, 80, "unknown"]
      name: 混合类型与兜底
    - input:
        - []
      expect: []
      name: 空输入
  solution: |-
    function matchShapes(shapes) {
      const out = [];
      for (const s of shapes) {
        if (s.kind === "rect" && s.w * s.h > 100) {
          out.push("big:" + (s.w * s.h));
        } else if (s.kind === "square") {
          out.push(s.side * s.side);
        } else if (s.kind === "rect") {
          out.push(s.w * s.h);
        } else {
          out.push("unknown");
        }
      }
      return out;
    }
  hint: 守卫分支必须写在最前，这就是 switch 模式匹配「顺序即语义」的含义，未命中的类型走 default 兜底。
```
