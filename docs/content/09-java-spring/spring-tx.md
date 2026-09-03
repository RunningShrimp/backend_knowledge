---
id: spring-tx
title: Spring 事务与失效场景
module: 09-Java与Spring
level: L2
hot2026: false
sources:
  - name: HeapDump 性能社区：美团二面 Spring 事务不生效的 15 种场景
    url: https://heapdump.cn/article/5542790
  - name: 博客园：京东面试——Spring 事务与 10 种失效场景
    url: https://www.cnblogs.com/crazymakercircle/p/18580295
  - name: CSDN：@Transactional 失效的 10 种场景
    url: https://blog.csdn.net/qq_45038038/article/details/135872315
oneLiner: 注解事务靠代理开关连接，绕过代理即事务失效
prerequisites: [spring-bean-lifecycle, db-txn]
links:
  - id: db-txn
    reason: ACID 与隔离级别是数据库层基础，本篇讲 Spring 的封装
  - id: spring-bean-lifecycle
    reason: 事务增强发生在 Bean 初始化后置处理生成代理的阶段
interview:
  q: 常见的 Spring 事务失效场景有哪些？
  points: this 自调用绕过代理；方法非 public 视版本而定；异常被捕获吞掉；默认只对 RuntimeException 与 Error 回滚；多线程调用异常传不回；底层引擎不支持事务
---

## 生活类比

银行柜员与身后的主管。你办业务面对的是柜员（代理），主管（事务管理器）在柜台后：开单前主管盖「开始」章（开启事务），顺利则盖「完成」章（提交），出岔子撕单重来（回滚）。自调用失效好比柜员嫌麻烦自己顺手把两笔业务拼着办了，主管全程不知情，自然不会盖章。**类比成立点**：一切事务控制都发生在代理这层「皮」上，绕过这层皮就失去保护。**类比失效点**：主管是活人会主动过问，代理是机械的规则，没走到它面前就绝对无感——这比现实更「较真」。

## 动画分镜

调用请求飞向柜台，先撞上半透明的代理玻璃罩，罩上亮起「开启事务」绿灯；业务小人依次执行扣款与下单两步；正常路径绿灯推进盖「提交」章；异常路径红灯闪烁，已扣的优惠券倒流回原位；随后演示自调用场景——请求绕过玻璃罩直入业务小人，罩上灯不亮，回滚没有发生；结尾弹出传播行为选择面板。

```steps
- title: 注解只是入口
  desc: @Transactional 声明事务边界，真正干活的是容器生成的代理对象。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="45" y="55" width="90" height="60" fill="#f3e8ff" stroke="#9333ea" stroke-width="2" stroke-dasharray="5 3"/><text x="58" y="90" font-size="12">事务代理</text><rect x="195" y="55" width="90" height="60" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="206" y="90" font-size="12">业务方法</text><line x1="135" y1="85" x2="191" y2="85" stroke="#64748b" stroke-width="2"/><polygon points="191,81 199,85 191,89" fill="#64748b"/><text x="96" y="150" font-size="12" fill="#64748b">调用先经过代理这层皮</text></svg>
- title: 代理拦截
  desc: 调用先进代理，代理接管连接获取、提交与回滚的全部边界控制。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="45" cy="90" r="14" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="25" y="125" font-size="12">调用方</text><line x1="59" y1="90" x2="92" y2="90" stroke="#64748b" stroke-width="2"/><polygon points="92,86 100,90 92,94" fill="#64748b"/><rect x="104" y="55" width="90" height="70" fill="#f3e8ff" stroke="#9333ea" stroke-width="2" stroke-dasharray="5 3"/><text x="116" y="85" font-size="12">拦截入口</text><text x="118" y="105" font-size="11">事务切面</text><rect x="220" y="55" width="70" height="70" fill="#dbeafe" stroke="#2563eb"/><text x="230" y="95" font-size="12">目标方法</text></svg>
- title: 开启事务
  desc: 从连接池取连接、关闭自动提交，按注解设置隔离级别与超时。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="110" height="60" fill="#f3e8ff" stroke="#9333ea" stroke-width="2"/><text x="42" y="85" font-size="12">事务管理器</text><text x="46" y="105" font-size="11">关闭自动提交</text><line x1="140" y1="90" x2="180" y2="90" stroke="#16a34a" stroke-width="2"/><polygon points="180,86 188,90 180,94" fill="#16a34a"/><rect x="192" y="60" width="100" height="60" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="202" y="85" font-size="12">数据库连接</text><text x="208" y="105" font-size="11">来自连接池</text><text x="88" y="150" font-size="12" fill="#64748b">同一事务内的操作共用一条连接</text></svg>
- title: 传播行为
  desc: REQUIRED 加入或新建，REQUIRES_NEW 挂起另起，NESTED 用保存点。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="200" height="90" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="42" y="62" font-size="12">外层事务</text><rect x="60" y="80" width="70" height="34" fill="#93c5fd" stroke="#2563eb"/><text x="66" y="102" font-size="12">REQUIRED</text><rect x="145" y="80" width="70" height="34" fill="#fef9c3" stroke="#ca8a04"/><text x="148" y="95" font-size="11">REQUIRES</text><text x="158" y="108" font-size="11">_NEW</text><rect x="245" y="40" width="60" height="90" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="252" y="80" font-size="11">独立事务</text><text x="252" y="98" font-size="11">互不影响</text></svg>
- title: 异常与回滚
  desc: 默认仅 RuntimeException 与 Error 触发回滚，受检异常需 rollbackFor。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="45" width="100" height="40" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="52" y="70" font-size="12">RuntimeException</text><rect x="40" y="100" width="100" height="40" fill="#f1f5f9" stroke="#94a3b8"/><text x="52" y="125" font-size="12">受检异常</text><line x1="140" y1="65" x2="200" y2="65" stroke="#ef4444" stroke-width="2"/><polygon points="200,61 208,65 200,69" fill="#ef4444"/><line x1="140" y1="120" x2="200" y2="120" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3"/><rect x="210" y="50" width="80" height="30" fill="#fee2e2" stroke="#ef4444"/><text x="224" y="70" font-size="12">回滚</text><rect x="210" y="105" width="80" height="30" fill="#dcfce7" stroke="#16a34a"/><text x="230" y="125" font-size="12">提交</text></svg>
- title: 提交与归还
  desc: 正常路径提交事务，连接最终归还连接池，资源不泄漏。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="55" width="100" height="60" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/><text x="66" y="90" font-size="12">业务正常返回</text><line x1="140" y1="85" x2="180" y2="85" stroke="#16a34a" stroke-width="2"/><polygon points="180,81 188,85 180,89" fill="#16a34a"/><rect x="192" y="55" width="100" height="60" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="204" y="80" font-size="12">提交事务</text><text x="206" y="100" font-size="11">连接归还池</text><text x="96" y="150" font-size="12" fill="#64748b">成败两条路都在代理处收口</text></svg>
```

## 正文讲解

线上事故回放：订单创建成功、优惠券扣掉了，但支付流水因为一个空指针没写进去，而优惠券没有回滚——钱没了单也没成。事务的 ACID 与隔离级别在 db 域「事务与 ACID」已经讲过，这里看 Spring 怎么把它包成一行注解，以及这行注解什么时候会「悄悄失效」。

声明式事务的本体是 **AOP 代理**：@Transactional 标注的方法被调用时，先进入容器为它生成的代理对象（代理在 Bean 生命周期后置处理阶段生成），代理在目标方法前开启事务——从连接池取连接、关闭自动提交；方法正常返回就提交，抛出异常则回滚。注意默认规则：只对 RuntimeException 与 Error 回滚，受检异常不回滚——想回滚要么用 rollbackFor 指定，要么确保异常真的抛到了代理层。

**传播行为**（Propagation）描述「事务套事务怎么办」：REQUIRED（默认）有就加入、没有就新建；REQUIRES_NEW 把当前事务挂起、另起新事务独立提交回滚；NESTED 基于保存点，可以部分回滚。

失效场景几乎都能归为两类：**没走代理**、**异常没抛到代理**。前者包括 this 自调用（调用的是原始对象而非代理）、方法非 public（代理式事务历史上只认 public，Spring 6 起 CGLIB 类代理有条件放开，以项目版本为准）、类根本没被 Spring 管理；后者包括 try-catch 把异常吞了、多线程里子线程的异常传不回来、以及底层存储引擎不支持事务。排查心法一句话：**检查调用是不是真的经过了那个代理对象**。

```quiz
- type: single
  question: 关于 Spring 事务传播行为（Propagation），下列说法正确的是？
  options:
    - REQUIRED 表示总是挂起当前事务并新建一个事务
    - REQUIRES_NEW 表示加入当前已存在的事务
    - REQUIRED 表示当前有事务就加入，没有就新建
    - NESTED 与 REQUIRES_NEW 的隔离效果完全相同
  answer: 2
  explain: |-
    A 错误：说反了，「总是新建并挂起当前事务」是 REQUIRES_NEW 的行为。
    B 错误：「有就加入」正是 REQUIRED 的行为，REQUIRES_NEW 恰恰不加入外层事务。
    C 正确：REQUIRED 是默认传播级别，复用外层事务，没有则新建，多数业务场景用它。
    D 错误：NESTED 基于保存点，随外层一起提交回滚，可部分回滚；REQUIRES_NEW 是完全独立的事务，两者隔离语义不同。
- type: scenario
  scenario: |-
    orderService.create() 标注了 @Transactional，内部通过 this.saveLog() 调用同类中另一个标注 @Transactional(propagation 为 REQUIRES_NEW) 的方法，期望日志独立提交。结果主事务回滚时日志也一起回滚了。
  question: 最可能的原因是什么？
  options:
    - REQUIRES_NEW 本身不支持独立提交，这是正常现象
    - this 自调用没有经过代理，saveLog 上的注解根本没生效，日志实际运行在主事务里
    - 日志表必须换成不支持事务的存储引擎
    - 应该把 create 方法上的事务注解去掉
  answer: 1
  explain: |-
    A 错误：REQUIRES_NEW 的语义就是挂起外层、独立提交，问题在于注解压根没被读取。
    B 正确：this 调用走的是原始对象，事务增强全部发生在代理层，绕过代理注解就是废纸；正确做法是拆出独立 Bean 或通过 AopContext 获取自身代理。
    C 错误：与存储引擎无关，InnoDB 完全支持事务，换引擎还会丢掉日志表自身的可靠性。
    D 错误：去掉外层事务会让订单创建本身失去原子性，属于拆东墙补西墙。
- type: code
  question: 用 JS 模拟事务传播行为的决策：实现 decideTx(outerExists, propagation)。outerExists 表示外层是否已有事务，propagation 取值 'REQUIRED'、'REQUIRES_NEW'、'SUPPORTS' 或 'NOT_SUPPORTED'。规则：REQUIRED 有外层加入外层、无则新建；REQUIRES_NEW 总是新建并挂起外层；SUPPORTS 有外层加入、无则以非事务方式运行；NOT_SUPPORTED 总是以非事务方式运行。返回 'join'（加入外层）、'new'（新建事务）或 'none'（非事务运行）。
  entry: decideTx
  starter: |-
    function decideTx(outerExists, propagation) {
      // outerExists 为布尔值，propagation 为传播行为字符串
      // 返回 'join'、'new' 或 'none'
    }
  tests:
    - input:
        - true
        - "REQUIRED"
      expect: "join"
      name: REQUIRED 加入外层
    - input:
        - false
        - "REQUIRED"
      expect: "new"
      name: REQUIRED 无外层则新建
    - input:
        - true
        - "REQUIRES_NEW"
      expect: "new"
      name: REQUIRES_NEW 挂起另起
    - input:
        - false
        - "SUPPORTS"
      expect: "none"
      name: SUPPORTS 无外层非事务
    - input:
        - true
        - "NOT_SUPPORTED"
      expect: "none"
      name: NOT_SUPPORTED 挂起外层非事务
  solution: |-
    function decideTx(outerExists, propagation) {
      if (propagation === "REQUIRED") {
        return outerExists ? "join" : "new";
      }
      if (propagation === "REQUIRES_NEW") {
        return "new";
      }
      if (propagation === "SUPPORTS") {
        return outerExists ? "join" : "none";
      }
      if (propagation === "NOT_SUPPORTED") {
        return "none";
      }
      return "none";
    }
  hint: 按传播级别逐个翻译成「有外层怎么办、没外层怎么办」的两行真值即可。
```
