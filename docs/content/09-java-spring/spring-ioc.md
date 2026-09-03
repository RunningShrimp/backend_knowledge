---
id: spring-ioc
title: IoC 与依赖注入
module: 09-Java与Spring
level: L1
hot2026: false
sources:
  - name: 牛客网：2026 Java 后端开发面试真题汇总（含 AI 工程方向）
    url: https://www.nowcoder.com/discuss/864594486704291840
  - name: 阿里云开发者社区：2026 大厂后端技术岗笔面试高频 100 题
    url: https://developer.aliyun.com/article/1735787
oneLiner: 对象创建与装配的控制权交给容器，业务只声明依赖
prerequisites: []
links:
  - id: spring-bean-lifecycle
    reason: 容器接管创建之后，还统一管理 Bean 的完整生命周期
  - id: arch-evolution
    reason: IoC 带来的解耦是单体走向模块化与微服务的工程前提
interview:
  q: 什么是控制反转与依赖注入？
  points: 对象创建与依赖装配的控制权从业务代码反转给容器；注入方式有构造器、Setter 与字段注入；构造器注入利于不可变与测试
---

## 生活类比

自己开店与入驻美食城。自己开店要从买菜、雇人、装修全套张罗（自己 new 依赖、管生命周期）；美食城统一提供场地、水电、收银与保洁（容器负责创建与装配），店家只管炒菜（写业务逻辑），想换牛肉供应商（替换实现类）跟物业说一声就行。**类比成立点**：职责分离、依赖可替换。**类比失效点**：美食城有进场与统一管理的成本（容器启动慢、排查多一层黑盒），而且美食城不会帮你做「备餐演练」——单元测试里的替身注入还得靠构造器注入的设计来支撑。

## 动画分镜

左侧独栋小店，店主同时扮演采购、大厨与收银，四周依赖箭头杂乱缠绕；镜头右移切换到美食城全景，中央物业大楼（容器）向各家档口配送原材料；一个档口举牌「我需要牛肉」（依赖声明），物业配送车把牛肉送上门；随后档口招牌换上新供应商 logo 业务照常；最后画面切到测试场景，用替身牛肉完成演练。

```steps
- title: 全是 new 的世界
  desc: 类各自 new 依赖，层级一深改动牵全身，测试无法单独运行。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="25" width="80" height="30" fill="#dbeafe" stroke="#2563eb"/><text x="32" y="45" font-size="12">Controller</text><rect x="120" y="80" width="80" height="30" fill="#fef9c3" stroke="#ca8a04"/><text x="136" y="100" font-size="12">Service</text><rect x="220" y="135" width="80" height="30" fill="#ffedd5" stroke="#f97316"/><text x="244" y="155" font-size="12">Dao</text><path d="M 60 55 C 90 75, 110 85, 118 88" fill="none" stroke="#64748b" stroke-width="2"/><path d="M 200 95 C 220 105, 232 118, 238 132" fill="none" stroke="#64748b" stroke-width="2"/><text x="60" y="135" font-size="12" fill="#64748b">层层 new，改一处动全身</text></svg>
- title: 容器接管
  desc: Spring 启动时扫描组件与配置，把对象统一造出来成为 Bean。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="105" y="55" width="110" height="70" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="126" y="85" font-size="12">IoC 容器</text><text x="126" y="105" font-size="11">扫描并创建 Bean</text><rect x="25" y="30" width="60" height="28" fill="#dbeafe" stroke="#2563eb"/><text x="33" y="49" font-size="12">组件A</text><rect x="235" y="30" width="60" height="28" fill="#dbeafe" stroke="#2563eb"/><text x="243" y="49" font-size="12">组件B</text><rect x="25" y="130" width="60" height="28" fill="#dbeafe" stroke="#2563eb"/><text x="33" y="149" font-size="12">组件C</text><rect x="235" y="130" width="60" height="28" fill="#dbeafe" stroke="#2563eb"/><text x="243" y="149" font-size="12">组件D</text><line x1="85" y1="52" x2="103" y2="68" stroke="#16a34a"/><line x1="235" y1="52" x2="217" y2="68" stroke="#16a34a"/><line x1="85" y1="140" x2="103" y2="116" stroke="#16a34a"/><line x1="235" y1="140" x2="217" y2="116" stroke="#16a34a"/></svg>
- title: 依赖注入
  desc: 容器按声明注入依赖，构造器、Setter 与字段三种方式可选。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="70" width="90" height="40" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="36" y="95" font-size="12">IoC 容器</text><rect x="200" y="70" width="100" height="40" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="212" y="88" font-size="12">UserService</text><text x="212" y="103" font-size="11">声明需要 Dao</text><line x1="110" y1="90" x2="196" y2="90" stroke="#16a34a" stroke-width="2"/><polygon points="196,86 204,90 196,94" fill="#16a34a"/><text x="120" y="80" font-size="12" fill="#16a34a">注入依赖</text><text x="70" y="150" font-size="12" fill="#64748b">构造器 Setter 字段三种方式</text></svg>
- title: 面向接口装配
  desc: 声明接口类型，容器按类型匹配实现，整体替换实现不动业务代码。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="25" width="100" height="34" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="122" y="47" font-size="12">UserDao 接口</text><rect x="30" y="100" width="80" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="42" y="122" font-size="12">MySQL 实现</text><rect x="210" y="100" width="80" height="34" fill="#f1f5f9" stroke="#94a3b8" stroke-dasharray="4 3"/><text x="220" y="122" font-size="12">Mock 实现</text><line x1="140" y1="59" x2="85" y2="98" stroke="#16a34a" stroke-width="2"/><polygon points="92,92 82,100 92,104" fill="#16a34a"/><line x1="180" y1="59" x2="235" y2="98" stroke="#94a3b8" stroke-dasharray="4 3"/><text x="106" y="160" font-size="12" fill="#64748b">测试时换成替身实现</text></svg>
- title: 三件礼物
  desc: 解耦、可测试、统一生命周期管理，为模块化与微服务化打基础。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="25" y="60" width="80" height="60" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="46" y="95" font-size="12">解耦</text><rect x="120" y="60" width="80" height="60" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="133" y="95" font-size="12">可测试</text><rect x="215" y="60" width="80" height="60" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="225" y="88" font-size="12">统一管理</text><text x="225" y="106" font-size="11">生命周期</text><text x="82" y="155" font-size="12" fill="#64748b">控制权反转带来的三重收益</text></svg>
```

## 正文讲解

新人接手项目第一天就困惑：全项目搜不到一处 `new UserService()`，可控制器里明明用上了它。这些对象是谁造的？答案是 IoC 容器。

控制反转（Inversion of Control，IoC）反转的是「对象的创建与依赖装配」这个控制权：过去类自己在构造器里 new 依赖，现在只需声明「我需要一个 UserRepository」，容器启动时扫描组件、读取注解，把对象（在 Spring 里叫 Bean）造好并按声明把依赖塞进来，这一步叫**依赖注入**（Dependency Injection，DI）。注入有三种方式：构造器注入、Setter 注入、字段注入（@Autowired 直接标在字段上）。构造器注入能保证依赖不可变且非空，Spring 官方也推荐它；字段注入写起来最省事，但隐藏依赖、无法用 final、单测想不启动容器都难。

IoC 带来三件礼物。**解耦**：面向接口编程，实现类可整体替换；**可测试**：构造器注入下测试代码直接 new 目标类并传入替身，不必启动容器；**统一生命周期管理**：对象的创建与销毁由容器统一调度——这正是下一篇 Bean 生命周期的入口。再往远处看，这种组件化解耦能力，也是系统从单体走向微服务（见 arch 域「从单体到微服务」）的工程前提之一。

```quiz
- type: multi
  question: 关于三种依赖注入方式，下列说法正确的有哪些？
  options:
    - 构造器注入能保证依赖不可变且非空
    - 字段注入最省事，应作为生产代码的首选
    - Setter 注入适合可选依赖或需要后期变更的场景
    - 纯构造器注入下的循环依赖无法用三级缓存化解，会启动失败
  answer: [0, 2, 3]
  explain: |-
    A 正确：构造器注入的字段可以声明为 final，容器构造 Bean 时依赖必须齐备，天然防空。
    B 错误：字段注入隐藏依赖、无法声明 final、脱离容器难以单测，官方推荐构造器注入，字段注入只图省事。
    C 正确：Setter 注入允许依赖缺省或后续重配，适合真正可选的依赖。
    D 正确：三级缓存的入口在实例化之后，构造器互相依赖时连实例化都无法完成，只能启动报错（Spring Boot 2.6 起默认连字段注入的循环依赖也禁止）。
- type: single
  question: 「控制反转」中被反转的「控制」指的是什么？
  options:
    - 线程的调度权
    - 对象的创建与依赖装配权
    - 数据库事务的提交权
    - 垃圾回收的触发时机
  answer: 1
  explain: |-
    A 错误：线程调度始终归操作系统与 JVM，与 IoC 无关。
    B 正确：过去由业务代码 new 出依赖并组装，现在这个控制权反转给了容器，这正是 IoC 名称的由来。
    C 错误：事务控制是声明式事务的职责范围，不属于 IoC 的定义。
    D 错误：GC 由 JVM 自动管理，IoC 不参与内存回收。
- type: judge
  question: 使用 IoC 之后，业务类不再自己 new 依赖，因此单元测试必须启动整个 Spring 容器才能运行。
  answer: false
  explain: |-
    错误。恰恰相反，IoC 的收益之一就是可测试性：采用构造器注入时，测试代码可以直接 new 目标类，并把手写替身或 Mock 框架生成的假实现作为构造参数传入，完全不依赖容器。只有当测试依赖容器特有能力（如 AOP 切面行为）时才需要启动上下文，而启动慢的锅往往正是字段注入埋下的。
```
