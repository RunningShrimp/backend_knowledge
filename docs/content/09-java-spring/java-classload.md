---
id: java-classload
title: 类加载与双亲委派
module: 09-Java与Spring
level: L2
hot2026: false
sources:
  - name: 牛客网：27届暑期后端高频面试题汇总（字节腾讯美团等）
    url: https://www.nowcoder.com/discuss/889150185626955776
  - name: 阿里云开发者社区：2026 大厂后端技术岗笔面试高频 100 题
    url: https://developer.aliyun.com/article/1735787
oneLiner: 类按需加载五步走，双亲委派保证核心类全局唯一
prerequisites: []
links:
  - id: java-jvm-memory
    reason: 加载后的类元数据存放在方法区对应的运行时数据区
  - id: java-gc
    reason: 类卸载条件苛刻，依赖类加载器与实例全部不可达
interview:
  q: 什么是双亲委派模型？为什么需要它？
  points: 加载请求先层层委派给父加载器；保证核心类唯一与安全、避免重复加载；SPI 与 JDBC 用线程上下文类加载器打破委派
---

## 生活类比

报销审批逐级上报。员工（应用类加载器）先报部门经理（平台类加载器），经理处理不了再报总监（启动类加载器），只有全链路都办不了，才回到员工自己处理。**类比成立点**：请求逐级委派、层级越高越权威，保证「核心制度」不被基层擅自篡改。**类比失效点**：审批流的结果要层层回传，类加载只问「谁能加载谁返回」；而且工程里存在主动打破委派的反向操作（SPI 用上下文类加载器），审批流可没有反向汇报。

## 动画分镜

三层加载器从上到下排成金字塔，加载请求从底部 App 出发，沿左侧箭头逐层向上跳；Bootstrap 摇头后，右侧绿色箭头逐层向下回落，最终由能加载的层级亮起「加载成功」；随后画面切到 Tomcat 场景，两个应用各拖着一个同名的类互不干扰；最后演示 JDBC 场景中一条反向虚线箭头自上而下穿透金字塔。

```steps
- title: 类的身份证
  desc: 全限定名加类加载器共同决定类的唯一性，同名类可在不同加载器中共存。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="40" width="120" height="46" fill="#dbeafe" stroke="#2563eb"/><text x="42" y="60" font-size="12">com.demo.Util</text><text x="46" y="78" font-size="11">AppA 加载器</text><rect x="175" y="40" width="120" height="46" fill="#dcfce7" stroke="#16a34a"/><text x="192" y="60" font-size="12">com.demo.Util</text><text x="196" y="78" font-size="11">AppB 加载器</text><text x="70" y="130" font-size="12" fill="#64748b">名字相同，身份不同</text><text x="86" y="150" font-size="12" fill="#64748b">互不兼容也互不冲突</text></svg>
- title: 五步加载
  desc: 加载、验证、准备、解析、初始化依次进行，静态变量先赋零值再赋真实值。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="10" y="70" width="56" height="34" fill="#dbeafe" stroke="#2563eb"/><text x="20" y="92" font-size="12">加载</text><rect x="72" y="70" width="56" height="34" fill="#f1f5f9" stroke="#94a3b8"/><text x="82" y="92" font-size="12">验证</text><rect x="134" y="70" width="56" height="34" fill="#f1f5f9" stroke="#94a3b8"/><text x="142" y="92" font-size="12">准备</text><rect x="196" y="70" width="56" height="34" fill="#f1f5f9" stroke="#94a3b8"/><text x="204" y="92" font-size="12">解析</text><rect x="258" y="70" width="56" height="34" fill="#ffedd5" stroke="#f97316"/><text x="262" y="92" font-size="12">初始化</text><line x1="66" y1="87" x2="72" y2="87" stroke="#64748b"/><line x1="128" y1="87" x2="134" y2="87" stroke="#64748b"/><line x1="190" y1="87" x2="196" y2="87" stroke="#64748b"/><line x1="252" y1="87" x2="258" y2="87" stroke="#64748b"/><text x="60" y="140" font-size="12" fill="#64748b">首次主动引用触发，初始化只执行一次</text></svg>
- title: 双亲委派
  desc: 请求先交父加载器，父级无法加载才由子级处理，保证核心类唯一与安全。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="20" width="100" height="34" fill="#fee2e2" stroke="#dc2626"/><text x="122" y="41" font-size="12">Bootstrap</text><rect x="110" y="74" width="100" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="126" y="95" font-size="12">Platform</text><rect x="110" y="128" width="100" height="34" fill="#dbeafe" stroke="#2563eb"/><text x="138" y="149" font-size="12">App</text><line x1="145" y1="74" x2="145" y2="60" stroke="#64748b" stroke-width="2"/><polygon points="141,62 145,54 149,62" fill="#64748b"/><line x1="145" y1="128" x2="145" y2="114" stroke="#64748b" stroke-width="2"/><polygon points="141,116 145,108 149,116" fill="#64748b"/><line x1="180" y1="56" x2="180" y2="70" stroke="#16a34a" stroke-width="2"/><polygon points="176,68 180,76 184,68" fill="#16a34a"/><line x1="180" y1="110" x2="180" y2="124" stroke="#16a34a" stroke-width="2"/><polygon points="176,122 180,130 184,122" fill="#16a34a"/><text x="222" y="42" font-size="12" fill="#64748b">委派向上</text><text x="222" y="96" font-size="12" fill="#16a34a">失败向下</text></svg>
- title: 委派的回报
  desc: Bootstrap 加载核心类，Platform 加载扩展库，App 加载应用 classpath 的类。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="20" width="120" height="34" fill="#fee2e2" stroke="#dc2626"/><text x="42" y="41" font-size="12">Bootstrap</text><rect x="15" y="74" width="120" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="46" y="95" font-size="12">Platform</text><rect x="15" y="128" width="120" height="34" fill="#dbeafe" stroke="#2563eb"/><text x="68" y="149" font-size="12">App</text><text x="150" y="41" font-size="12">java.* 核心库</text><text x="150" y="95" font-size="12">平台扩展库</text><text x="150" y="149" font-size="12">应用 classpath</text></svg>
- title: 打破委派
  desc: SPI 与 JDBC 用线程上下文类加载器让父级反向加载子级的实现类。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="80" y="20" width="120" height="34" fill="#fee2e2" stroke="#dc2626"/><text x="92" y="41" font-size="12">Bootstrap</text><rect x="80" y="74" width="120" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="96" y="95" font-size="12">Platform</text><rect x="80" y="128" width="120" height="34" fill="#dbeafe" stroke="#2563eb"/><text x="108" y="149" font-size="12">App</text><path d="M 210 40 C 268 70, 268 110, 210 145" fill="none" stroke="#9333ea" stroke-width="2" stroke-dasharray="5 3"/><polygon points="216,138 208,148 204,136" fill="#9333ea"/><text x="222" y="82" font-size="12" fill="#9333ea">上下文</text><text x="222" y="100" font-size="12" fill="#9333ea">反向加载</text></svg>
- title: 容器隔离
  desc: Tomcat 为每个应用配独立加载器，实现同库不同版本共存与热部署。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="12" y="25" width="290" height="130" fill="none" stroke="#64748b" stroke-width="2"/><text x="128" y="45" font-size="12">Tomcat 容器</text><rect x="30" y="60" width="110" height="80" fill="#dbeafe" stroke="#2563eb"/><text x="48" y="82" font-size="12">应用 A</text><text x="44" y="106" font-size="12">Util v1 加载器</text><rect x="180" y="60" width="110" height="80" fill="#dcfce7" stroke="#16a34a"/><text x="198" y="82" font-size="12">应用 B</text><text x="194" y="106" font-size="12">Util v2 加载器</text></svg>
```

## 正文讲解

为什么 Tomcat 能在同一台机器上跑两个应用，各自带一个不同版本的同一个 jar 而不打架？答案藏在类加载机制里：JVM 中「类」的身份不只是全限定名，还包括「哪个类加载器加载了它」。

类从字节码到可用经历五步：**加载**（读取字节流生成 Class 对象）、**验证**（确保字节码合法安全）、**准备**（给静态变量分配内存并赋零值）、**解析**（符号引用转直接引用）、**初始化**（执行静态变量赋值与 static 块）。初始化由 JVM 加锁保证只执行一次。

主流的**双亲委派**（Parent Delegation）模型这样工作：类加载请求先层层上交——应用类加载器（Application ClassLoader）交给平台类加载器（Platform ClassLoader，JDK 9 前叫扩展类加载器），再交给启动类加载器（Bootstrap ClassLoader）；只有父级都表示「我加载不了」，子级才亲自加载。好处有二：核心类如 `java.lang.String` 全局只有一个版本，别人写个同名类也劫持不了（安全）；同一个类不会被重复加载（唯一）。

工程中也有主动「打破」委派的场景：JDBC 驱动通过线程上下文类加载器（Thread Context ClassLoader）让父级反向加载子级的实现类；Tomcat 为应用隔离配置各自独立的类加载器；热部署框架靠丢弃类加载器实现类重载。

另外类的卸载条件苛刻——实例、Class 对象与类加载器三者都不可达。这也是元空间类泄漏的根源，与 GC 的关系见 java-gc，内存区域可见 java-jvm-memory。

```quiz
- type: single
  question: 双亲委派模型的主要目的是什么？
  options:
    - 让所有类加载得更快
    - 保证核心 API 唯一与安全，同时避免类被重复加载
    - 让自定义类优先于 JDK 核心类被加载
    - 让 Tomcat 中各应用共享所有类版本
  answer: 1
  explain: |-
    A 错误：委派链反而多了一层查找，动机不是速度。
    B 正确：核心类始终由高层加载器加载，既防篡改（安全）又防重复加载（唯一）。
    C 错误：恰好相反，双亲委派保证核心类优先，子加载器最后才尝试。
    D 错误：容器隔离恰恰要求各应用类加载器独立，不同版本互不可见。
- type: scenario
  scenario: |-
    学习者在应用 classpath 下编写了一个自定义的 java.lang.String 类，随后在代码里使用 String，想验证能否替换 JDK 的实现。
  question: 实际加载结果是什么？
  options:
    - 自定义 String 成功替换 JDK 的 String，所有代码改用它
    - 委派到启动类加载器后 JDK 自带的 String 被加载，自定义类不会被使用
    - 自定义 String 加载失败，导致整个程序无法启动
    - 会加载出两个 String 并随机使用其中之一
  answer: 1
  explain: |-
    A 错误：双亲委派保证核心类优先由启动类加载器加载，自定义类没有机会。
    B 正确：App 加载器先委派，Bootstrap 能加载 java.lang.String 并直接返回，自定义类不会被初始化；此外 JVM 对 java.* 包名还有 defineClass 层面的禁止保护。
    C 错误：加载请求本身不会失败，只是返回的是 JDK 版本；只有强行 defineClass 才会因包名保护报错。
    D 错误：给定类加载器与类名，加载结果是确定的，不存在随机二选一。
- type: code
  question: 请实现 delegateLoad(chain, registry, name) 模拟双亲委派查找。chain 是从子到父排列的加载器名数组（如 ['App', 'Platform', 'Boot']），registry 描述每个加载器能加载的类名数组，返回最终加载该类的加载器名；查找必须父级优先（从 chain 末尾向前找），若没有任何加载器能加载则返回 null。
  entry: delegateLoad
  starter: |-
    function delegateLoad(chain, registry, name) {
      // chain 形如 ['App', 'Platform', 'Boot']
      // registry 形如 {'App': ['MyBean'], 'Boot': ['java.lang.String']}
      // 返回实际加载该类的加载器名，找不到返回 null
    }
  tests:
    - input:
        - ["App", "Platform", "Boot"]
        - {"App": ["MyBean"], "Platform": ["jdk.Driver"], "Boot": ["java.lang.String"]}
        - "java.lang.String"
      expect: "Boot"
      name: 核心类由顶层加载
    - input:
        - ["App", "Platform", "Boot"]
        - {"App": ["MyBean"], "Platform": ["jdk.Driver"], "Boot": ["java.lang.String"]}
        - "MyBean"
      expect: "App"
      name: 应用类父级不加载
    - input:
        - ["App", "Platform", "Boot"]
        - {"App": ["MyBean"], "Platform": ["jdk.Driver"], "Boot": ["java.lang.String"]}
        - "jdk.Driver"
      expect: "Platform"
      name: 扩展类由中层加载
    - input:
        - ["App", "Platform", "Boot"]
        - {"App": ["MyBean"], "Platform": ["jdk.Driver"], "Boot": ["java.lang.String"]}
        - "NotExists"
      expect: null
      name: 谁都加载不了
    - input:
        - ["App", "Platform", "Boot"]
        - {"App": ["X"], "Platform": ["X"], "Boot": []}
        - "X"
      expect: "Platform"
      name: 多级都能加载时父级优先
  solution: |-
    function delegateLoad(chain, registry, name) {
      for (let i = chain.length - 1; i >= 0; i--) {
        const loader = chain[i];
        const list = registry[loader] || [];
        if (list.includes(name)) {
          return loader;
        }
      }
      return null;
    }
  hint: 从数组末尾（最高父级）向开头遍历，第一个能加载的层级即结果。
```
