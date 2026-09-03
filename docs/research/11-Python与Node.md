# 11-Python与Node 调研报告

> 调研时间基准：2026-09。所有版本号与特性均以官方 release notes / 官方文档逐字核对为准；未经核实的检索摘要均已标注。

## 检索来源类型
- 牛客网：直接访问 2 个页面（Python 面经 feed 页、Node.js 面试题整理 discuss 页），curl 200 且正文无需登录即可见（已验证页面含「GIL/协程/多线程」「微任务/nextTick」关键词），可作为直接引用依据。
- 大厂博客：美团技术团队《复杂环境下落地 Service Mesh 的挑战与实践》curl 200（文内有「Python 在机器学习领域难以被替代」的多语言选型表述）；Netflix TechBlog《Node.js at Netflix》curl 403（Medium 反爬），**未直接访问原站**，仅采用检索摘要；另采用 Node.js 官方博客 release notes 作为 Node 侧「官方厂方」来源。
- 技术社区：掘金 5 篇（Python 面试 50 题、Python 常考面试题汇总、Python GIL 进程篇、Node.js 面试题、前端学 AI/LangChain 实战）全部 curl 200；博客园 GIL/进程/线程/协程文 curl 200；CSDN 一篇目标文章返回 521（站点不可达）未采用。
- GitHub：python/cpython、nodejs/node、fastapi/fastapi、pydantic/pydantic、openai/openai-node、langchain-ai/langchainjs、modelcontextprotocol/typescript-sdk、febobo/web-interview；github.com 本环境直连 200（无需 api 兜底），release/tag 元数据另经 api.github.com 核实（FastAPI 0.141.1、pydantic v2.13.5、node v26.8.1/v24.20.0）。
- 官方文档：docs.python.org（whatsnew/3.13、whatsnew/3.14、asyncio、typing、gc、contextlib）、peps.python.org（PEP 3333/744/779）、nodejs.org（v24.0.0 release notes、api/typescript、api/cluster、api/worker_threads、api/stream、api/buffer）、fastapi.tiangolo.com、docs.pydantic.dev、docs.astral.sh/uv、docs.deno.com、koajs.com、expressjs.com、docs.npmjs.com、Django 官方文档（ASGI howto）、ASGI 官方规格站，均 curl 200。版本生命周期数据另用 endoflife.date API（curl 200）交叉核验。

## 高频考点清单
- GIL 全局解释器锁与 CPython 多线程能否并行 | 高 | https://www.nowcoder.com/feed/main/detail/38645c0fc0644293b888b7befb422311
- 多线程 vs 多进程 vs 协程选型（IO 密集/CPU 密集/多核 Worker） | 高 | https://www.nowcoder.com/feed/main/detail/38645c0fc0644293b888b7befb422311
- Node 事件循环六阶段（timers/I-O callbacks/idle,prepare/poll/check/close callbacks） | 高 | https://juejin.cn/post/7236325900719783995
- 微任务/宏任务与 process.nextTick、Promise.then 执行顺序（setTimeout(0) vs setImmediate） | 高 | https://www.nowcoder.com/discuss/515670730776772608
- Promise 原理与 async/await 执行机制 | 高 | https://github.com/febobo/web-interview/issues/73
- 装饰器原理与实现（闭包、functools.wraps、带参装饰器） | 高 | https://juejin.cn/post/7258145453206749241
- 生成器/迭代器与惰性求值（yield、省内存） | 高 | https://juejin.cn/post/6978409487472263175
- 深浅拷贝与可变/不可变对象（copy vs deepcopy） | 高 | https://juejin.cn/post/6978409487472263175
- asyncio 事件循环、async/await 协程与易错点（阻塞事件循环） | 高 | https://docs.python.org/3/library/asyncio.html
- Python Web 框架对比与选型（Django/Flask/FastAPI、同步 vs 异步收益） | 高 | https://fastapi.tiangolo.com/async/
- 中间件模型：Express 线性 vs Koa 洋葱圈（compose 递归） | 高 | https://koajs.com/
- 上下文管理器与 with 协议（`__enter__/__exit__`、contextlib） | 中 | https://docs.python.org/3/library/contextlib.html
- Python 垃圾回收（引用计数为主 + 标记清除 + 分代回收） | 中 | https://docs.python.org/3/library/gc.html
- WSGI/ASGI 规范与部署形态（Gunicorn/uWSGI/Uvicorn/Django ASGI） | 中 | https://peps.python.org/pep-3333/
- 类型注解与 typing、pydantic 运行时校验的关系 | 中 | https://docs.python.org/3/library/typing.html
- Python 3.14 free-threading（无 GIL 模式）新问法 | 中 | https://docs.python.org/3/whatsnew/3.14.html
- Python 3.13/3.14 JIT（PEP 744）与性能问法 | 中 | https://docs.python.org/3/whatsnew/3.13.html
- Node stream 流类型与背压（backpressure/pipe） | 中 | https://nodejs.org/api/stream.html
- cluster vs worker_threads（多进程利用多核 vs 线程与 SharedArrayBuffer） | 中 | https://nodejs.org/api/cluster.html
- Buffer 二进制处理、编码与内存分配 | 中 | https://nodejs.org/api/buffer.html
- npm 生态与锁文件（package-lock.json 语义、可复现安装） | 中 | https://docs.npmjs.com/cli/v10/configuring-npm/package-lock-json
- Node 24/26 新特性与原生 TypeScript（type stripping 默认启用） | 中 | https://nodejs.org/api/typescript.html
- Bun/Deno 与 Node 生态兼容性对比（bun.lock、Deno 2 支持 npm/node_modules） | 中 | https://bun.com/blog/bun-v1.2
- Node AI 应用层（OpenAI SDK、LangChain.js、SSE 流式输出、MCP） | 中 | https://github.com/langchain-ai/langchainjs
- uv 现代工具链（替代 pip/venv/pyenv、uv.lock 锁文件） | 低 | https://docs.astral.sh/uv/concepts/projects/layout/
- 3.14 冷门新特性问法（PEP 734 多解释器、PEP 750 模板字符串、PEP 784 zstd） | 低 | https://docs.python.org/3/whatsnew/3.14.html

## 2026 趋势清单（截至 2026-09）
- Python 3.14 free-threading「转正」（PEP 779） | 官方 whatsnew 原文「PEP 779: Free-threaded Python is officially supported」，free-threaded 构建进入官方支持阶段（仍非默认构建），「GIL 何时消失/如何选构建」成为新面试题 | https://docs.python.org/3/whatsnew/3.14.html | 已核验
- Python JIT 从实验走向可用 | 3.13 引入实验性 JIT（PEP 744），3.14 新增 sys._jit 提供 JIT 自省能力 | https://docs.python.org/3/whatsnew/3.13.html | 已核验
- 类型注解语义演进 | 3.14 起注解延迟求值（PEP 649/749）并引入模板字符串（PEP 750）、多解释器入标准库（PEP 734），改变 typing/序列化相关问法 | https://docs.python.org/3/whatsnew/3.14.html | 已核验
- uv 成为现代 Python 工具链事实标准 | Astral 出品的 Rust 实现统一 pip/venv/pyenv/pipx 能力，项目模式带跨平台锁文件 uv.lock | https://docs.astral.sh/uv/concepts/projects/layout/ | 已核验
- FastAPI + pydantic v2 生态高频发版 | api.github.com 显示 FastAPI 最新 release 0.141.1（2026-07-29）、pydantic v2.13.5（2026-08-28），pydantic v2（Rust 核心 pydantic-core）性能与迁移仍是热点 | https://api.github.com/repos/fastapi/fastapi/releases | 已核验（github.com 直连 200，元数据经 api.github.com 获取）
- Node 版本线更新：24 为 Active LTS，26 为 Current | endoflife.date：Node 24 于 2025-10-28 进入 LTS（最新 24.20.0，2026-08-26）；Node 26 于 2026-05-05 发布 Current、计划 2026-10-28 进 LTS；Node 25 已于 2026-06-01 EOL | https://endoflife.date/api/nodejs.json | 已核验
- Node 原生 TypeScript 支持成熟 | 官方 api/typescript 文档：type stripping 自 v23.6.0/v22.18.0 起默认启用且不再发实验性警告（Stability 2 - Stable）；v24 release notes 将其标记为 release candidate | https://nodejs.org/api/typescript.html | 已核验
- Bun/Deno 对 Node 生态的冲击转为「兼容竞赛」 | Bun 1.2（2025-01-22）主打 Node 兼容性大更新、文本锁文件 bun.lock、内置 Bun.sql（Postgres）与 Bun.s3；Deno 2 官方文档提供 Node.js/npm 兼容运行说明，Node 面试开始要求对比三大运行时 | https://bun.com/blog/bun-v1.2 | 已核验
- Node AI 应用层新岗位问法 | OpenAI 官方 Node SDK（openai-node）、LangChain.js、MCP TypeScript SDK 等官方 TS 生态成熟，Node 岗新增 LLM 调用、SSE 流式、Agent 编排类问题 | https://github.com/langchain-ai/langchainjs | 已核验

## 来源清单
- [Python面经 - 牛客网](https://www.nowcoder.com/feed/main/detail/38645c0fc0644293b888b7befb422311) — 面经真题：多线程/多进程/协程三种并发模型的应用场景与 GIL 讨论（核验方式：curl 200，正文无需登录可见）
- [Node.js 面试题整理 - 牛客网](https://www.nowcoder.com/discuss/515670730776772608) — Node 事件循环阶段与「每阶段宏任务后清空微任务」的执行顺序题（核验方式：curl 200，正文无需登录可见）
- [What's New in Python 3.14 — Python 官方文档](https://docs.python.org/3/whatsnew/3.14.html) — PEP 779 free-threading 官方支持、PEP 649/749 延迟注解、PEP 750 模板字符串、PEP 734 多解释器、sys._jit、asyncio 自省（核验方式：curl 200 + 关键词逐字核对）
- [What's New in Python 3.13 — Python 官方文档](https://docs.python.org/3/whatsnew/3.13.html) — 实验性 free-threaded 模式（PEP 703）与实验性 JIT（PEP 744）、彩色 traceback（核验方式：curl 200 + 关键词逐字核对）
- [PEP 779 – Free-threaded CPython 官方支持标准](https://peps.python.org/pep-0779/) — free-threaded 构建进入 officially supported 阶段的判定标准（核验方式：curl 200）
- [PEP 744 – JIT 编译器](https://peps.python.org/pep-0744/) — CPython JIT 的动机与设计（核验方式：curl 200）
- [PEP 3333 – Python Web Server Gateway Interface](https://peps.python.org/pep-3333/) — WSGI 规范原文，同步网关接口考点依据（核验方式：curl 200）
- [asyncio — Python 官方文档](https://docs.python.org/3/library/asyncio.html) — 事件循环/协程/Tasks 官方参考（核验方式：curl 200）
- [typing — Python 官方文档](https://docs.python.org/3/library/typing.html) — 类型注解官方参考（核验方式：curl 200）
- [gc — Python 官方文档](https://docs.python.org/3/library/gc.html) — 分代 GC 与垃圾回收接口官方参考（核验方式：curl 200）
- [contextlib — Python 官方文档](https://docs.python.org/3/library/contextlib.html) — 上下文管理器工具（核验方式：curl 200）
- [Node.js 24.0.0 官方 Release Notes](https://nodejs.org/en/blog/release/v24.0.0) — npm 11、V8 13.6（Float16Array 等）、URLPattern 全局、test runner 子测试等待、Permission Model 改进、type stripping 标记 release candidate（核验方式：curl 200 + 关键词逐字核对）
- [Modules: TypeScript — Node.js 官方文档](https://nodejs.org/api/typescript.html) — type stripping 自 v23.6.0/v22.18.0 默认启用、Stability 2 - Stable（核验方式：curl 200 + 关键词逐字核对）
- [cluster — Node.js 官方文档](https://nodejs.org/api/cluster.html) — 多进程集群 API 官方参考（核验方式：curl 200）
- [worker_threads — Node.js 官方文档](https://nodejs.org/api/worker_threads.html) — 工作线程官方参考（核验方式：curl 200）
- [stream — Node.js 官方文档](https://nodejs.org/api/stream.html) — 流与背压官方参考（核验方式：curl 200）
- [Buffer — Node.js 官方文档](https://nodejs.org/api/buffer.html) — 二进制缓冲官方参考（核验方式：curl 200）
- [package-lock.json — npm 官方文档](https://docs.npmjs.com/cli/v10/configuring-npm/package-lock-json) — 锁文件语义与可复现安装（核验方式：curl 200）
- [Releases · fastapi/fastapi（GitHub）](https://github.com/fastapi/fastapi/releases) — 最新 release 0.141.1（2026-07-29，经 api.github.com 核实）；官方 [Release Notes 页](https://fastapi.tiangolo.com/release-notes/) 同步（两处均核验：curl 200）
- [FastAPI 官方文档：Concurrency and async/await](https://fastapi.tiangolo.com/async/) — 框架异步收益与选型论证（核验方式：curl 200）
- [Releases · pydantic/pydantic（GitHub）](https://github.com/pydantic/pydantic/releases) — 最新 v2.13.5（2026-08-28，经 api.github.com 核实）；[docs.pydantic.dev](https://docs.pydantic.dev/latest/) 官方文档 curl 200
- [uv — Astral 官方文档](https://docs.astral.sh/uv/) — 现代 Python 包/环境管理器；项目布局与 uv.lock 见 [Projects layout](https://docs.astral.sh/uv/concepts/projects/layout/)（均核验：curl 200）
- [Bun 1.2 官方博客](https://bun.com/blog/bun-v1.2) — 2025-01-22 发布：bun.lock 文本锁文件、内置 Bun.sql/Bun.s3、Express 提速 3x、Node 兼容性大更新（核验方式：curl 200 + 关键词逐字核对）
- [Deno — Node.js/npm 兼容官方文档](https://docs.deno.com/runtime/fundamentals/node/) — Deno 2 运行 Node/npm 包的官方说明（核验方式：curl 200）
- [美团技术团队：复杂环境下落地 Service Mesh 的挑战与实践](https://tech.meituan.com/2020/12/03/Service-Mesh-in-meituan.html) — 美团多语言服务治理实践，提及 Python 在机器学习领域的多语言趋势（核验方式：curl 200）
- [Node.js at Netflix — Netflix TechBlog](https://netflixtechblog.com/node-js-at-netflix-95cff4abe2a6) — Netflix Node 平台化实践（核验方式：curl 403 反爬，**未直接访问原站**，内容来自检索摘要）
- [Python 高频面试题之进程篇 - 掘金](https://juejin.cn/post/7158642917828427807) — GIL 是 CPython 解释器锁、同进程单线程持有（核验方式：curl 200）
- [Python 面试基础篇：50 道经典面试题 - 掘金](https://juejin.cn/post/7258145453206749241) — 「装饰器几乎是 Python 面试必问」（核验方式：curl 200）
- [Python 常考面试题汇总 - 掘金](https://juejin.cn/post/6978409487472263175) — 生成器优点、深浅拷贝等必问点（核验方式：curl 200）
- [Node.js 面试题 - 掘金](https://juejin.cn/post/7236325900719783995) — Node 六阶段事件循环与浏览器差异（核验方式：curl 200）
- [面试官：说说你对事件循环的理解 - febobo/web-interview Issue #73（GitHub）](https://github.com/febobo/web-interview/issues/73) — 宏/微任务执行机制图解（核验方式：curl 200）
- [前端学 AI：基于 Node.js 的 LangChain 开发实战 - 掘金](https://juejin.cn/post/7478585166497595407) — Node + LangChain Agent 实战路线（核验方式：curl 200）
- [openai/openai-node（GitHub）](https://github.com/openai/openai-node) — OpenAI 官方 Node.js SDK（核验方式：curl 200）
- [langchain-ai/langchainjs（GitHub）](https://github.com/langchain-ai/langchainjs) — LangChain 官方 JS/TS 版本（核验方式：curl 200）
- [modelcontextprotocol/typescript-sdk（GitHub）](https://github.com/modelcontextprotocol/typescript-sdk) — MCP 官方 TypeScript SDK，AI 应用层新考点（核验方式：curl 200）
- [python/cpython 与 nodejs/node（GitHub）](https://github.com/python/cpython) — CPython 仓库直连 200；nodejs/node 直连 200，release 元数据经 api.github.com 核实（v26.8.1 Current、v24.20.0 LTS）
- [Node.js 版本生命周期（endoflife.date API）](https://endoflife.date/api/nodejs.json) — Node 24 LTS 2025-10-28、Node 26 Current 2026-05-05（LTS 2026-10-28）、Node 25 已 EOL（核验方式：curl 200，与 api.github.com 交叉一致）
- [ASGI 官方规格站](https://asgi.readthedocs.io/en/latest/) 与 [Django 官方 ASGI 部署指南](https://docs.djangoproject.com/en/stable/howto/deployment/asgi/) — ASGI 异步网关接口规范与应用（均核验：curl 200）
- [Koa 官网](https://koajs.com/) 与 [Express 官方：Writing middleware](https://expressjs.com/en/guide/writing-middleware.html) — 洋葱圈与线性中间件模型的官方表述（均核验：curl 200）
