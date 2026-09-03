---
id: java-spring-ai
title: Spring AI 与 Java 的 LLM 生态
module: 09-Java与Spring
level: L2
hot2026: true
oneLiner: Spring 官方抽象让 Java 后端也能优雅接大模型
prerequisites: [spring-ioc]
links:
  - id: ai-func-calling
    reason: Tool Calling 的通用原理在 AI 域展开
  - id: ai-vector-db
    reason: VectorStore 抽象对接的向量库选型在数据库与 AI 域展开
interview:
  q: Spring AI 的 ChatClient 抽象解决了什么？
  points: 多模型统一接口；Prompt 模板与结构化输出；Tool Calling 注册机制；可替换的向量库抽象
sources:
  - name: Spring 官方博客：Spring AI 1.0 GA Released（2025-05-20）
    url: https://spring.io/blog/2025/05/20/spring-ai-1-0-GA-released
  - name: spring.io：Spring Boot 项目页（官方项目矩阵）
    url: https://spring.io/projects/spring-boot
---

## 生活类比

点外卖平台。大模型像一位「会看菜单的食客」，决定点什么菜（决定调用哪个工具）；Spring AI 是中间的接单与派单系统，把需求翻译成标准工单；你的后厨（JVM 里的 Java 方法）负责真正做菜、出餐后由平台回传。**类比成立点**：决策与执行分离，换餐厅品牌（模型厂商）不换厨房（业务代码）。**类比失效点**：食客点不存在的菜是常事（模型幻觉），派单系统必须用注册表校验兜底；而且食客不会做菜——模型从不执行代码，执行永远在你的服务里。

## 动画分镜

画面左侧是一排模型厂商门牌，中央 Spring AI 的调度大厅把来自业务代码的同一条请求线路分发到不同门牌；随后镜头进入 Tool Calling 工作台，模型递来一张「点菜单」（JSON 参数），后厨 Java 方法接单烹制，成品沿原路回传，模型端起成品继续作答；接着向量库抽屉柜里 PgVector、Milvus、Redis 等抽屉可随意插拔；结尾字幕打出 2025-05-20 GA 的时间戳。

```steps
- title: Java 接大模型
  desc: Spring AI 1.0 于 2025-05-20 GA，把 LLM 能力做成 Spring 生态里一个普通的 starter 依赖。
- title: ChatClient 统一入口
  desc: 像 WebClient 封装 HTTP 一样封装对话调用，Prompt 模板与结构化输出开箱即用。
- title: 多模型可插拔
  desc: 同一套业务代码换一个 starter 即切换模型厂商，自动装配完成适配。
- title: Tool Calling 循环
  desc: 注册 Java 方法为工具，模型点菜、JVM 厨房执行、结果回传，模型继续推理作答。
- title: 向量库抽象
  desc: VectorStore 接口对接 PgVector、Milvus、Redis 等实现，RAG 切换向量库不改业务代码。
```

## 正文讲解

大模型应用后端是 Python 的主场？2025 年起 Java 有了官方答案。2025-05-20，Spring AI 1.0 正式 GA，把「接大模型」变成 Spring 开发者的日常工作：starter 依赖、自动装配、接口抽象，全套 Spring 味——IoC 容器造好的 Bean 里，从此可以自然地注入一个会对话的客户端。

核心抽象是 **ChatClient**：像 WebClient 封装 HTTP 那样，它把「发消息给模型」标准化。Prompt 用模板占位符与角色消息组织，结构化输出能把模型回答直接映射成 Java 实体。同一套业务代码，换一个 starter 就能切换模型厂商，这就是**多模型可插拔**——业务不感知厂商 SDK 差异。

**Tool Calling**（函数调用）是 Agent 能力的地基：你把 Java 方法注册成「工具」（名字、描述、参数 schema），模型决定何时调用，框架负责把模型输出的 JSON 参数反序列化、执行方法、把结果回传给模型继续推理。注意模型从不执行代码，它只是「点菜」，厨房在你的 JVM 里。这个循环的通用原理在 AI 域「Function Calling 原理」展开，与 AI 网关、MCP 智能体生态衔接时依然是标准 Spring 编程模型。

RAG 场景下，Spring AI 提供统一的 **VectorStore 抽象**：EmbeddingModel 负责向量化，VectorStore 接口对接 PgVector、Milvus、Redis 等实现，切换向量库不改业务代码。

对 Java 后端的定位一句话：业务系统、事务与微服务治理的主场没变，Spring AI 让 LLM 能力以「又一个依赖」的方式融入既有架构。

```quiz
- type: single
  question: 关于 Spring AI 的设计，下列说法正确的是？
  options:
    - ChatClient 与具体模型厂商深度绑定，切换模型必须重写业务代码
    - Tool Calling 中由模型直接执行注册的 Java 方法
    - Tool Calling 把 Java 方法注册为工具，模型决定何时调用，框架负责参数转换、执行与结果回传
    - VectorStore 抽象只支持一种向量库实现
  answer: 2
  explain: |-
    A 错误：多模型可插拔正是 ChatClient 的核心价值，切厂商只换 starter 与配置。
    B 错误：模型从不执行代码，它只输出调用意图与参数，执行永远发生在你的 JVM 里。
    C 正确：注册、决策、转换、执行、回传五步正是 Tool Calling 的完整闭环，模型只负责决策。
    D 错误：VectorStore 是可替换抽象，PgVector、Milvus、Redis 等多种实现均可插拔。
- type: scenario
  scenario: |-
    团队要在既有 Spring Boot 3 客服系统里加一个订单查询机器人，要求模型能根据用户问题调用 OrderService 的真实查询方法后作答，且未来更换模型厂商时业务代码零改动。
  question: 最贴合 Spring AI 的落地方案是什么？
  options:
    - 让模型直连数据库执行 SQL 查询订单
    - 用 ChatClient 发起对话，把订单查询方法经 Tool Calling 注册为工具；模型统一接口调用，换厂商只换 starter
    - 把全部历史订单塞进系统提示词让模型自己找
    - 用正则从用户输入里抠出订单号，完全绕开模型
  answer: 1
  explain: |-
    A 错误：模型不能也不应直连数据库，权限、安全与事务都无法控制。
    B 正确：Tool Calling 正是为「模型决策加业务方法执行」设计，ChatClient 抽象保证换厂商零改码。
    C 错误：上下文塞不下、时效性差、成本高，且泄露风险大。
    D 错误：绕开模型等于放弃了自然语言理解能力，退化成关键词匹配。
- type: code
  question: 用 JS 模拟 Tool Calling 的执行循环。实现 runToolLoop(plan)，内置工具注册表，getWeather 返回 args.city 拼接 '晴25度'，add 返回 args.a 与 args.b 之和的字符串形式。plan 是模型的调用决策数组，元素形如 {tool:'add', args:{a:1,b:2}}。按顺序分发执行：命中注册表则收集工具返回值，未注册则收集 null，返回结果数组。
  entry: runToolLoop
  starter: |-
    function runToolLoop(plan) {
      const registry = {
        getWeather: (args) => args.city + "晴25度",
        add: (args) => String(args.a + args.b)
      };
      // plan 形如 [{tool:'add',args:{a:1,b:2}}]
      // 依次分发执行并收集结果，未注册的工具收集 null
    }
  tests:
    - input:
        - [{"tool": "add", "args": {"a": 1, "b": 2}}]
      expect: ["3"]
      name: 算术工具回传
    - input:
        - [{"tool": "getWeather", "args": {"city": "北京"}}]
      expect: ["北京晴25度"]
      name: 天气工具回传
    - input:
        - [{"tool": "nope", "args": {}}]
      expect: [null]
      name: 未注册工具兜底
    - input:
        - [{"tool": "add", "args": {"a": 1, "b": 2}}, {"tool": "getWeather", "args": {"city": "上海"}}, {"tool": "x", "args": {}}]
      expect: ["3", "上海晴25度", null]
      name: 混合决策序列
    - input:
        - []
      expect: []
      name: 空决策
  solution: |-
    function runToolLoop(plan) {
      const registry = {
        getWeather: (args) => args.city + "晴25度",
        add: (args) => String(args.a + args.b)
      };
      const results = [];
      for (const step of plan) {
        const fn = registry[step.tool];
        if (fn) {
          results.push(fn(step.args));
        } else {
          results.push(null);
        }
      }
      return results;
    }
  hint: 注册表就是「函数名到实现」的映射；分发循环只做三件事——查表、执行或兜底、收集结果。
```
