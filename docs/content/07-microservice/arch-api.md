---
id: arch-api
title: API 设计与 REST
module: 07-微服务与架构设计
level: L1
hot2026: false
oneLiner: 用资源与 HTTP 方法设计统一、可预测的对外接口
prerequisites: []
links:
  - id: net-http-basics
    reason: REST 直接建立在 HTTP 方法与状态码的语义之上
  - id: arch-api-versioning
    reason: API 一旦对外发布就要面对版本与兼容问题
  - id: arch-gateway
    reason: 网关是对外 API 的统一收口与治理点
interview:
  q: 什么是 RESTful 风格的 API 设计？
  points: 以资源为中心，URI 用名词表达层级；用 HTTP 方法表达动作语义；用状态码表达结果；接口无状态；统一风格带来可预测性并降低沟通成本
sources:
  - name: 夸智网
    url: https://www.kuazhi.com/post/716269030.html
  - name: CSDN
    url: https://blog.csdn.net/huzhangka7378/article/details/161360707
---

## 生活类比

去银行办业务。你不需要研究每个柜员的私人习惯——大厅有统一的取号机（资源定位），窗口玻璃上贴着「存取款」「开户」的标准业务类型（HTTP 方法），办完给你盖章回执（状态码与响应体）。REST 就是给 HTTP 接口定的这样一套「大厅服务规范」：URI 是号码牌，HTTP 方法是业务类型，状态码是盖章结果。

- 类比成立之处：规范统一后，客户换一家网点也会办业务，正如客户端换了团队也能猜对接口用法，这就是 REST 追求的「可预测性」。
- 类比失效之处：银行柜员会记住你是老客户（有状态服务），而 REST 要求服务端不保存客户端会话状态（无状态），每个请求必须自带完成操作所需的全部信息。

## 动画分镜

镜头先扫过业务大厅，两张资源卡片「用户」「订单」亮起；接着镜头拉近一张号码牌，上面印着 /users/42/orders；随后四个方法徽章依次点亮；最后盖章台吐出绿色 201 与红色 404 两枚章。

```steps
- title: 识别资源
  desc: 从业务里找出名词，如用户、订单，它们是接口的核心
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="120" height="60" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="58" y="90" font-size="14">用户 User</text><rect x="180" y="55" width="120" height="60" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="208" y="90" font-size="14">订单 Order</text><text x="86" y="35" font-size="12" fill="#374151">先找出业务里的名词</text><text x="88" y="150" font-size="12" fill="#6b7280">资源是接口设计的核心</text></svg>
- title: 设计 URI
  desc: 用名词与层级表达资源关系，如 /users/42/orders
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="35" y="60" width="250" height="44" rx="8" fill="#f3f4f6" stroke="#6b7280"/><text x="66" y="88" font-size="14">/users/42/orders</text><text x="52" y="40" font-size="12" fill="#374151">名词路径 + 层级关系</text><text x="66" y="130" font-size="12" fill="#6b7280">用户 42 的订单列表</text></svg>
- title: 选择方法
  desc: GET 读、POST 建、PUT 改、DELETE 删，动作交给方法表达
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="64" height="34" rx="6" fill="#dbeafe" stroke="#3b82f6"/><text x="34" y="82" font-size="13">GET</text><rect x="96" y="60" width="64" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="108" y="82" font-size="13">POST</text><rect x="172" y="60" width="64" height="34" rx="6" fill="#fef3c7" stroke="#f59e0b"/><text x="186" y="82" font-size="13">PUT</text><rect x="248" y="60" width="64" height="34" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="252" y="82" font-size="12">DELETE</text><text x="68" y="130" font-size="12" fill="#374151">读、建、改、删各归其法</text></svg>
- title: 约定状态码
  desc: 201 表示创建成功，404 表示资源不存在，语义固定
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="55" width="80" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="48" y="77" font-size="13">201</text><rect x="130" y="55" width="80" height="34" rx="6" fill="#dcfce7" stroke="#16a34a"/><text x="148" y="77" font-size="13">200</text><rect x="230" y="55" width="70" height="34" rx="6" fill="#fee2e2" stroke="#ef4444"/><text x="248" y="77" font-size="13">404</text><text x="62" y="130" font-size="12" fill="#374151">状态码表达结果语义</text></svg>
- title: 统一响应结构
  desc: 错误返回统一字段，客户端可以写一套逻辑统一处理
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="45" y="50" width="230" height="80" rx="8" fill="#f3f4f6" stroke="#6b7280"/><text x="62" y="82" font-size="12">{"code": 40102, "msg": "库存不足"}</text><text x="62" y="110" font-size="12" fill="#6b7280">所有错误返回统一字段</text></svg>
```

## 正文讲解

后端对外提供能力的窗口就是 API（Application Programming Interface，应用程序编程接口）。想象一下如果没有统一风格：张三的接口用 /getUser?id=1 查用户，李四的用 /users/1，王五删除资源居然用 GET——每接一个接口都要读文档、问作者，协作成本极高。

REST（Representational State Transfer，表述性状态转移）是目前最主流的一套 API 设计风格。它有几个核心约定：第一，以资源为中心，URI 只放名词，比如 /users、/orders/9527；第二，动作交给 HTTP 方法表达——GET 读取、POST 创建、PUT 更新、DELETE 删除，同一资源用四个方法覆盖增删改查；第三，结果用状态码表达，201 表示创建成功，404 表示资源不存在，429 表示请求太频繁；第四，接口无状态，每个请求自带完成操作所需的全部信息。

统一风格的好处是「可预测」：看到 /users/42/orders 不用查文档也能猜到「用户 42 的订单列表」，用 GET 能取、用 POST 能建。这大幅降低了前后端之间、服务与服务之间的沟通成本。

需要注意的是，REST 是风格而不是强制标准。现实工程中遇到资源与动作不直观的操作（如「审批」「转账」），常退而求其次用一个动词子路径表示，以清晰为先。风格服务于可读性，而不是相反。

```quiz
- type: sort
  question: 设计一个新资源的 REST API，下列步骤的合理顺序是？
  options:
    - 约定响应体字段与错误格式
    - 识别资源并定义 URI 路径
    - 规定成功与失败分别返回的状态码
    - 确定每个操作使用哪个 HTTP 方法
  answer: [1, 3, 2, 0]
  explain: |-
    正确顺序是「识别资源并定义 URI 路径」在前，因为 REST 以资源为中心，先想清楚操作的对象是什么。
    第二步是「确定每个操作使用哪个 HTTP 方法」，资源定了才能为读写改删分别选方法。
    第三步是「规定成功与失败分别返回的状态码」，方法定了才能确定每种结果的语义表达。
    最后才是「约定响应体字段与错误格式」，把数据契约落到纸面。
    若顺序倒置，容易先写死字段结构再回头改资源建模，导致接口风格混乱。

- type: multi
  question: 下列哪些接口设计符合 REST 风格？
  options:
    - GET /users/42 获取 ID 为 42 的用户
    - POST /orders 创建一笔新订单
    - GET /deleteUser?id=1 用 GET 删除用户
    - POST /api/createUserAccount 用动词路径描述创建动作
  answer: [0, 1]
  explain: |-
    选项一正确：URI 是名词资源 /users/42，用 GET 表达读取，完全符合 REST 语义。
    选项二正确：POST 到资源集合 /orders 表示在该集合下创建新资源，是标准写法。
    选项三错误：GET 应当安全且无副作用，用它执行删除既违反 HTTP 语义，也会被预取、爬虫、代理缓存误触发，风险极大。
    选项四错误：URI 里堆动词把动作写进了路径，而 REST 要求动作由 HTTP 方法表达，应改为 POST /user-accounts 这类名词资源加方法的形式。

- type: single
  question: 按照 REST 语义，客户端 POST 创建订单成功后，服务端最合适的状态码是？
  options:
    - 200 OK，只要成功都可以用它
    - 201 Created，明确表示新资源已创建
    - 204 No Content，表示什么都不返回
    - 302 Found，引导客户端跳转
  answer: 1
  explain: |-
    选项一不够精确：200 泛泛表示成功，丢失了「已创建」这一关键语义，有更精确的状态码时不应使用泛化值。
    选项二正确：201 Created 专为「资源创建成功」设计，通常还会在响应头 Location 中返回新资源的地址，语义最贴切。
    选项三错误：204 表示成功且无响应体，而创建订单通常应把新订单数据返回给客户端。
    选项四错误：302 是重定向语义，与创建资源完全无关。
```
