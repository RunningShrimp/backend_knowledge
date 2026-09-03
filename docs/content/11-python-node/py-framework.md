---
id: py-framework
title: Python Web 框架分层
module: 11-Python与Node
level: L1
hot2026: false
sources:
  - name: FastAPI 官方文档：Concurrency and async/await
    url: https://fastapi.tiangolo.com/async/
  - name: PEP 3333 – Python Web Server Gateway Interface
    url: https://peps.python.org/pep-3333/
oneLiner: 服务器、框架与 ORM 各司其职，一条请求逐层向下再逐层返回
prerequisites: []
links:
  - id: py-asgi
    reason: 框架对接服务器的接口标准正从同步 WSGI 演进到异步 ASGI
  - id: arch-evolution
    reason: 框架内部分层是后端分层架构思想的最小缩影
interview:
  q: Django、Flask、FastAPI 三者的定位有什么区别？
  points: Django 大而全默认捆绑 ORM 与后台；Flask 微内核靠扩展按需加装；FastAPI 原生异步与类型校验见长；选型看团队与业务而非绝对优劣
---

## 生活类比

一家餐厅：门口领位员（Nginx 等 Web 服务器）负责迎客，把客人带到座位；服务员（Web 框架）拿着菜单点单，决定这单该送到哪个窗口（路由）；后厨（视图函数里的业务逻辑）真正做菜；采购员（ORM）按菜单去仓库（数据库）取食材。

类比成立的地方：各角色只管自己那一段，后厨换人不需要领位员重新培训，这正是分层带来的可替换性。失效的地方：餐厅里一个服务员同一时刻只能盯几桌，而框架处理请求时遇到数据库等待会先把执行权让出去，真实的服务能力不能按「一个服务员盯几桌」来估算。

## 动画分镜

镜头跟随一条 GET /users/1 请求：从 Nginx 进入后穿过中间件安检门，路由表亮起命中行，视图函数点亮并召唤 ORM，数据库方块返回一行数据，JSON 沿原路高亮送回客户端。

```steps
- title: 请求到达
  desc: 客户端请求先到 Nginx，静态文件直接返回，动态请求转发给应用进程
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="pf1" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#64748b"/></marker></defs><rect x="16" y="66" width="72" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="94" font-size="13">客户端</text><rect x="128" y="66" width="76" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="140" y="94" font-size="13">Nginx</text><rect x="244" y="66" width="64" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="252" y="94" font-size="13">应用</text><line x1="88" y1="88" x2="124" y2="88" stroke="#64748b" marker-end="url(#pf1)"/><line x1="204" y1="88" x2="240" y2="88" stroke="#64748b" marker-end="url(#pf1)"/></svg>
- title: 中间件安检
  desc: 日志、鉴权、限流等横切逻辑像安检门，请求逐个通过后到达视图
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="pf2" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#64748b"/></marker></defs><rect x="12" y="66" width="70" height="44" rx="8" fill="#e0f2fe" stroke="#0ea5e9"/><text x="22" y="86" font-size="12">日志</text><text x="22" y="102" font-size="12">记录</text><rect x="120" y="66" width="70" height="44" rx="8" fill="#e0f2fe" stroke="#0ea5e9"/><text x="130" y="86" font-size="12">鉴权</text><text x="130" y="102" font-size="12">校验</text><rect x="228" y="66" width="70" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="238" y="86" font-size="12">视图</text><text x="238" y="102" font-size="12">函数</text><line x1="82" y1="88" x2="116" y2="88" stroke="#64748b" marker-end="url(#pf2)"/><line x1="190" y1="88" x2="224" y2="88" stroke="#64748b" marker-end="url(#pf2)"/><line x1="47" y1="40" x2="47" y2="62" stroke="#94a3b8" marker-end="url(#pf2)"/><text x="24" y="32" font-size="12">请求进入</text></svg>
- title: 路由匹配
  desc: 框架按路径与方法查路由表，定位到处理本次请求的视图函数
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="pf3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#16a34a"/></marker></defs><rect x="20" y="30" width="120" height="120" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="34" y="56" font-size="12">路由表</text><rect x="34" y="70" width="92" height="20" rx="4" fill="#bbf7d0" stroke="#16a34a"/><text x="40" y="85" font-size="12">GET /users</text><rect x="34" y="96" width="92" height="20" rx="4" fill="#fef9c3" stroke="#eab308"/><text x="40" y="111" font-size="12">GET /users/1</text><rect x="34" y="122" width="92" height="20" rx="4" fill="#f1f5f9" stroke="#94a3b8"/><text x="40" y="137" font-size="12">POST /users</text><rect x="200" y="66" width="100" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="210" y="86" font-size="12">命中视图</text><text x="210" y="102" font-size="12">user_detail</text><line x1="140" y1="106" x2="196" y2="94" stroke="#16a34a" marker-end="url(#pf3)"/></svg>
- title: 视图与 ORM
  desc: 视图执行业务逻辑，ORM 把对象操作翻译成 SQL 去查数据库
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="pf4" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#64748b"/></marker></defs><rect x="14" y="66" width="76" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="22" y="86" font-size="12">视图</text><text x="22" y="102" font-size="12">业务逻辑</text><rect x="122" y="66" width="76" height="44" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="130" y="86" font-size="12">ORM</text><text x="130" y="102" font-size="12">生成 SQL</text><rect x="230" y="66" width="76" height="44" rx="8" fill="#ffedd5" stroke="#f97316"/><text x="246" y="94" font-size="12">数据库</text><line x1="90" y1="88" x2="118" y2="88" stroke="#64748b" marker-end="url(#pf4)"/><line x1="198" y1="88" x2="226" y2="88" stroke="#64748b" marker-end="url(#pf4)"/></svg>
- title: 原路返回
  desc: 结果序列化为 JSON，再过一遍中间件，由 Nginx 送回客户端
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="pf5" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#16a34a"/></marker></defs><rect x="16" y="66" width="72" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="86" font-size="12">客户端</text><text x="26" y="102" font-size="12">收到 JSON</text><rect x="128" y="66" width="76" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="138" y="86" font-size="12">Nginx</text><text x="138" y="102" font-size="12">回传</text><rect x="244" y="66" width="64" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="252" y="86" font-size="12">应用</text><text x="252" y="102" font-size="12">响应</text><line x1="244" y1="88" x2="208" y2="88" stroke="#16a34a" marker-end="url(#pf5)"/><line x1="128" y1="88" x2="92" y2="88" stroke="#16a34a" marker-end="url(#pf5)"/></svg>
```

## 正文讲解

第一周你用 Flask 写出 30 行的 main.py，接口、建表、发邮件全塞在一起；第二周它变成 3000 行，改一行邮件模板都会把登录接口弄挂。几乎所有后端新手的共同经历，解法不是删代码，而是分层。

Python 后端的标准分层是三层。最外层是 Web 服务器（WSGI/ASGI Server），如 Gunicorn、uWSGI、uvicorn，它负责监听端口、管理进程、解析原始 HTTP 报文，但它不认识你的业务。中间层是 Web 框架，如 Django、Flask、FastAPI，把一条请求翻译成一次函数调用：中间件（Middleware）做鉴权、日志、限流这类横切处理，路由表按路径与方法定位视图函数（View），视图执行业务逻辑。最内层是 ORM（对象关系映射，Object-Relational Mapping），如 Django ORM、SQLAlchemy，让你用 Python 对象读写数据库，由它负责生成 SQL。

三大框架的定位差异值得记住。Django 是大而全：ORM、后台管理、认证默认捆绑，适合业务型网站快速成型；Flask 是微内核：核心只有路由与请求响应，数据库、登录全部靠扩展按需组装，自由度高；FastAPI 主打原生异步与基于类型注解的参数校验，自动生成接口文档，适合 API 服务。

分层的意义在于替换与测试：换掉 Nginx 不影响视图代码，把 ORM mock 掉就能单独测试业务逻辑。这个思想与后端整体架构的分层完全同构，之后学到微服务时会反复见到。

```quiz
- type: single
  question: 关于 Flask「微内核」的设计哲学，下列说法正确的是？
  options:
    - Flask 只适合写玩具项目，无法用于生产环境
    - Flask 核心只保留路由与请求响应，数据库、认证等通过扩展按需加装
    - Flask 不能返回 HTML 页面，只能提供 JSON 接口
    - Flask 是 Django 官方发布的精简版
  answer: 1
  explain: |-
    A 错：Flask 加装扩展后完全可用于生产，大量中型服务都在使用。
    B 对：Flask 核心极小，ORM 用 SQLAlchemy、登录用 Flask-Login 等按需组合，这正是微内核的含义。
    C 错：Flask 自带 Jinja2 模板引擎，渲染 HTML 是基本能力。
    D 错：Flask 与 Django 是两个独立社区的项目，不存在官方精简版关系。
- type: multi
  question: 一条 GET 请求进入 Django 应用后，在「框架内部」会经过哪些环节？
  options:
    - 中间件链
    - TCP 三次握手
    - URL 路由匹配
    - 视图函数处理
  answer: [0, 2, 3]
  explain: |-
    A 对：请求先穿过中间件链，完成鉴权、日志等横切处理。
    B 错：三次握手发生在传输层，是请求到达服务器之前的事情，不属于框架内部环节。
    C 对：路由表按路径与方法定位到对应的视图。
    D 对：视图函数执行业务逻辑并构造响应。
- type: judge
  question: Django 组件默认捆绑，因此它的 ORM 无法脱离 Web 部分单独使用。
  answer: false
  explain: Django 虽是大而全框架，但组件间耦合并不强制：可以在没有 Web 层的项目里安装 Django 并只使用其 ORM 或表单校验，这在数据脚本与 ETL 工具中很常见。捆绑是「默认」，不是「强制」。
```
