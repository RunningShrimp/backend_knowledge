---
id: spring-bean-lifecycle
title: Bean 生命周期与循环依赖
module: 09-Java与Spring
level: L2
hot2026: false
sources:
  - name: 牛客网：2026 Java 后端开发面试真题汇总（含 AI 工程方向）
    url: https://www.nowcoder.com/discuss/864594486704291840
  - name: 阿里云开发者社区：2026 大厂后端技术岗笔面试高频 100 题
    url: https://developer.aliyun.com/article/1735787
oneLiner: 实例化到销毁八步走，三级缓存化解字段循环依赖
prerequisites: [spring-ioc]
links:
  - id: spring-ioc
    reason: Bean 的生老病死都由 IoC 容器统一调度
  - id: spring-tx
    reason: 事务能力来自初始化后生成的 AOP 代理对象
interview:
  q: Spring 如何解决 Setter 注入的循环依赖？
  points: 实例化后提前曝光早期引用工厂到三级缓存；依赖方注入时取早期引用即可完成装配；AOP 代理由三级缓存的工厂提前生成；构造器循环依赖无解
---

## 生活类比

装修队互等与物业的备用钥匙。A 队装修需要 B 队的梯子，B 队需要 A 队的钥匙，两边在门口互等（构造器循环依赖）。物业的解法：实例化一完成就先给双方发「毛坯房临时通行证」（三级缓存的早期引用工厂），各自先干起来，完工后再换正式成品（AOP 代理替换原始引用）。**类比成立点**：先给半成品引用打破僵局，最终交付的仍是成品。**类比失效点**：Java 里引用必须真实存在——若双方连「进门」（实例化）都做不到，物业再热心也无能为力。

## 动画分镜

流水线从左到右依次点亮实例化、属性填充、Aware、前后处理、初始化各工位；镜头聚焦三级缓存抽屉，实例化完成的 Bean 放入一张「早期引用」便签；B 工位注入 A 时从抽屉抽走便签继续装配；随后演示构造器场景，两个工位互相举着「先给我实例」的牌子僵住并亮红灯；最后以代理生成的换装动画收尾。

```steps
- title: 实例化
  desc: 反射调用构造器创建原始对象，此刻属性还是默认零值。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="80" height="44" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="46" y="87" font-size="12">实例化</text><rect x="130" y="60" width="70" height="44" fill="#f1f5f9" stroke="#cbd5e1"/><text x="146" y="87" font-size="12" fill="#94a3b8">属性填充</text><rect x="220" y="60" width="70" height="44" fill="#f1f5f9" stroke="#cbd5e1"/><text x="236" y="87" font-size="12" fill="#94a3b8">初始化</text><line x1="110" y1="82" x2="128" y2="82" stroke="#64748b"/><line x1="200" y1="82" x2="218" y2="82" stroke="#64748b"/><text x="76" y="150" font-size="12" fill="#64748b">构造器刚返回的原始对象</text></svg>
- title: 属性填充
  desc: 容器注入 @Autowired 等依赖，早期引用曝光发生在实例化之后。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="70" height="44" fill="#f1f5f9" stroke="#cbd5e1"/><text x="38" y="87" font-size="12" fill="#94a3b8">实例化</text><rect x="120" y="60" width="80" height="44" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="130" y="87" font-size="12">属性填充</text><rect x="220" y="60" width="70" height="44" fill="#f1f5f9" stroke="#cbd5e1"/><text x="236" y="87" font-size="12" fill="#94a3b8">初始化</text><line x1="100" y1="82" x2="118" y2="82" stroke="#64748b"/><line x1="200" y1="82" x2="218" y2="82" stroke="#64748b"/><circle cx="270" cy="140" r="10" fill="#dcfce7" stroke="#16a34a"/><text x="60" y="145" font-size="12" fill="#16a34a">此时引用已可曝光给依赖方</text></svg>
- title: Aware 回调
  desc: 把 BeanName、BeanFactory 等容器内部对象交给 Bean 感知环境。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="80" height="44" fill="#dbeafe" stroke="#2563eb" stroke-width="2"/><text x="32" y="87" font-size="12">IoC 容器</text><rect x="180" y="60" width="110" height="44" fill="#fef9c3" stroke="#ca8a04" stroke-width="2"/><text x="196" y="80" font-size="12">Aware 回调</text><text x="200" y="97" font-size="11">注入容器内部对象</text><line x1="100" y1="82" x2="176" y2="82" stroke="#2563eb" stroke-width="2"/><polygon points="176,78 184,82 176,86" fill="#2563eb"/><text x="90" y="145" font-size="12" fill="#64748b">Bean 拿到自己在容器中的坐标</text></svg>
- title: 初始化三连
  desc: 前置处理、@PostConstruct 与 afterPropertiesSet、init-method 依次执行。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="15" y="65" width="80" height="40" fill="#f1f5f9" stroke="#94a3b8"/><text x="24" y="90" font-size="12">前置处理</text><rect x="120" y="65" width="90" height="40" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="128" y="83" font-size="12">初始化方法</text><text x="132" y="98" font-size="11">三个回调依次</text><rect x="235" y="65" width="70" height="40" fill="#f1f5f9" stroke="#94a3b8"/><text x="243" y="90" font-size="12">后置处理</text><line x1="95" y1="85" x2="118" y2="85" stroke="#64748b"/><line x1="210" y1="85" x2="233" y2="85" stroke="#64748b"/><text x="92" y="150" font-size="12" fill="#64748b">业务可介入的自定义初始化点</text></svg>
- title: 后置与代理
  desc: BeanPostProcessor 后置处理收尾，AOP 代理通常在此替换原始对象。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="75" width="80" height="40" fill="#f1f5f9" stroke="#94a3b8"/><text x="40" y="100" font-size="12" fill="#94a3b8">原始对象</text><path d="M 130 95 C 150 70, 170 70, 190 95" fill="none" stroke="#9333ea" stroke-width="2"/><polygon points="184,88 194,98 182,99" fill="#9333ea"/><text x="136" y="60" font-size="12" fill="#9333ea">代理增强</text><rect x="200" y="75" width="90" height="40" fill="#f3e8ff" stroke="#9333ea" stroke-width="2"/><text x="212" y="100" font-size="12">代理对象</text><text x="90" y="155" font-size="12" fill="#64748b">事务与日志等能力在此织入</text></svg>
- title: 三级缓存
  desc: 实例化后曝光早期引用工厂，依赖方取半成品引用即可继续装配。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="35" width="280" height="30" fill="#f1f5f9" stroke="#94a3b8"/><text x="30" y="55" font-size="11">一级缓存，成品单例</text><rect x="20" y="75" width="280" height="30" fill="#fef9c3" stroke="#ca8a04"/><text x="30" y="95" font-size="11">二级缓存，提前曝光的早期引用</text><rect x="20" y="115" width="280" height="30" fill="#ffedd5" stroke="#f97316" stroke-width="2"/><text x="30" y="135" font-size="11">三级缓存，早期引用工厂，可提前生成代理</text></svg>
- title: 销毁回调
  desc: 容器关闭时按 @PreDestroy、DisposableBean、destroy-method 收尾。
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="110" y="45" width="100" height="50" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/><text x="130" y="75" font-size="12">容器关闭</text><rect x="40" y="115" width="240" height="30" fill="#f1f5f9" stroke="#94a3b8"/><text x="52" y="135" font-size="12">销毁回调依次执行，释放连接与线程</text><line x1="160" y1="95" x2="160" y2="113" stroke="#64748b"/><polygon points="156,113 160,121 164,113" fill="#64748b"/></svg>
```

## 正文讲解

两个经典事故：@PostConstruct 里调用本类的增强方法，拿到的却不是代理对象；或者更常见的启动报错 BeanCurrentlyInCreationException。要理解这些，得先看清 Bean 的一生。

主流的生命周期主线是：**实例化**（反射调构造器造出原始对象）→ **属性填充**（注入 @Autowired 依赖）→ **Aware 回调**（把 BeanName、BeanFactory 等容器内部对象交给 Bean）→ **BeanPostProcessor 前置处理** → **初始化**（@PostConstruct、InitializingBean 的 afterPropertiesSet、init-method 依次执行）→ **BeanPostProcessor 后置处理**（AOP 代理通常在此生成）→ **就绪使用** → 容器关闭时**销毁回调**（@PreDestroy 等）。

循环依赖是这趟旅程上的著名难题：A 依赖 B、B 又依赖 A。Spring 用**三级缓存**化解字段与 Setter 注入的单例循环依赖：A 实例化后立刻把「早期引用工厂」放进第三级缓存；B 注入 A 时从缓存拿到 A 的早期引用即可继续完成自身初始化；A 随后回来补完，若有 AOP 代理，三级缓存的工厂负责提前生成并最终以成品替换半成品。

为什么构造器注入的循环依赖无解？因为双方卡在实例化之前，连早期引用都产生不了。还要注意版本语境：Spring Boot 2.6 起默认直接禁止循环依赖，官方态度是鼓励重新设计 Bean 边界，而不是依赖缓存魔法。

```quiz
- type: single
  question: 下列哪一项正确描述了 Spring Bean 的核心生命周期顺序？
  options:
    - 实例化 → 属性填充 → 初始化 → 后置处理 → 就绪
    - 属性填充 → 实例化 → 后置处理 → 初始化 → 就绪
    - 实例化 → 初始化 → 属性填充 → 后置处理 → 就绪
    - 后置处理 → 实例化 → 属性填充 → 初始化 → 就绪
  answer: 0
  explain: |-
    A 正确：先由构造器实例化，再填充属性，随后执行初始化回调，最后经过后置处理（代理常在此生成）进入就绪状态。
    B 错误：属性填充的对象必须先被实例化出来，顺序颠倒。
    C 错误：初始化回调执行时依赖必须已经注入完毕，填充不可能晚于初始化。
    D 错误：BeanPostProcessor 的后置处理发生在初始化之后，前置处理虽在初始化前，但整体不可能早于实例化。
- type: scenario
  scenario: |-
    Spring Boot 2.7 项目启动即抛 BeanCurrentlyInCreationException。排查发现订单服务与库存服务两个 Bean 在构造器参数里互相 @Autowired 注入对方。
  question: 原因与正确的处理方式是什么？
  options:
    - 这是 Spring 的 bug，升级小版本即可自愈
    - 构造器循环依赖发生在实例化之前，没有早期引用可用，三级缓存救不了；应重构出共同依赖的第三个组件根治，字段注入加开关只是应急
    - 给两个类都加上 @Transactional 注解即可解决
    - 把 @Autowired 换成 @Resource 就能自动解决
  answer: 1
  explain: |-
    A 错误：这是框架设计的必然结果，不是缺陷，换版本无济于事。
    B 正确：三级缓存的入口在实例化之后，构造器互相依赖时谁也无法先完成实例化，只能报错；根治是重新设计边界抽出共同依赖，字段或 Setter 注入配合开启允许循环依赖只能让应用跑起来，Spring Boot 2.6 起默认还是禁止的。
    C 错误：事务注解解决的是数据库事务边界问题，与 Bean 创建互等毫无关系。
    D 错误：@Resource 只是按名称注入的另一种字段注入方式，不改变构造器互等的死锁本质。
- type: code
  question: 三级缓存能化解字段注入的循环依赖，但前提是先识别依赖图里有没有环。实现 findCycle(deps, start)，deps 是描述 Bean 字段依赖的对象（键为 Bean 名，值为它依赖的 Bean 名数组），从 start 出发做深度优先搜索，返回环路径字符串（如 'A>B>A'）；若无环返回 null。自环（依赖自己）也算环。
  entry: findCycle
  starter: |-
    function findCycle(deps, start) {
      // deps 形如 {'A': ['B'], 'B': ['A']}
      // 有环返回形如 'A>B>A' 的路径字符串，无环返回 null
    }
  tests:
    - input:
        - {"A": ["B"], "B": ["C"], "C": []}
        - "A"
      expect: null
      name: 链式依赖无环
    - input:
        - {"A": ["B"], "B": ["A"]}
        - "A"
      expect: "A>B>A"
      name: 二元互相依赖
    - input:
        - {"A": ["B"], "B": ["C"], "C": ["B"]}
        - "A"
      expect: "B>C>B"
      name: 尾部子环
    - input:
        - {"A": ["A"]}
        - "A"
      expect: "A>A"
      name: 自环依赖
  solution: |-
    function findCycle(deps, start) {
      const path = [];
      const onPath = {};
      function dfs(name) {
        if (onPath[name]) {
          const from = path.indexOf(name);
          return path.slice(from).concat([name]).join(">");
        }
        if (!(name in deps)) {
          return null;
        }
        path.push(name);
        onPath[name] = true;
        for (const dep of deps[name]) {
          const found = dfs(dep);
          if (found) {
            return found;
          }
        }
        path.pop();
        onPath[name] = false;
        return null;
      }
      return dfs(start);
    }
  hint: 维护当前搜索路径与「在路径上」标记；再次遇到路径上的节点即成环，从该节点截取路径并补上回头的一步。
```
