# 后端知识交互式学习站

面向「已会编程语法、后端零基础」学习者的纯静态交互式学习站：11 个知识域、157 个知识点、459 道可判分例题，覆盖计算机网络、操作系统、数据库、缓存、消息队列、分布式、微服务架构、安全稳定性，以及 Java/Spring、Go、Python/Node 三条语言线。

- **多感官学习**：文字讲解 + SVG 分步动画 + 作答判分 + 生活类比
- **分级体系**：L1 基础认知 → L2 原理与实战 → L3 架构设计与权衡
- **科学复习**：SM-2 间隔重复引擎，每日生成到期复习队列
- **判题引擎**：单选/多选/判断/排序/场景题即时判分；代码题在浏览器 Web Worker 沙箱真实运行判题（3 秒超时熔断）；L3 设计题配参考架构图与自评量规
- **知识网络**：可缩放 SVG 思维导图 + 前置依赖高亮 + 已学/未学/待复习三色状态
- **零依赖**：无框架、无 CDN、断网可用；进度全部存于浏览器 localStorage

## 本地预览

```bash
# 方式一（任选其一）
npx serve site
# 方式二
python3 -m http.server 8080 -d site
```

浏览器打开 `http://localhost:8080` 即可。仓库内 `site/` 已是最新构建产物，克隆后无需构建即可预览。

## 修改内容后重建

Markdown（`docs/content/`）是内容的**单一事实源**，禁止手改 `site/` 内 HTML：

```bash
node tools/build.mjs     # 全量重建 site/
node tools/verify.mjs    # 可选：一致性/死链/判题数据验收
```

改完任意 `.md` 后执行上面第一条命令即可，页面与内容永不脱节。

## 三步上线 GitHub Pages

1. **建仓库**：在 GitHub 新建一个空仓库（公开），把本项目推上去：

   ```bash
   git init
   git add -A
   git commit -m "init: 后端知识交互式学习站"
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git branch -M main
   git push -u origin main
   ```

2. **开启 Pages**：仓库 **Settings → Pages → Build and deployment → Source 选择 `GitHub Actions`**。

3. **完成**：push 到 main 会自动触发 `.github/workflows/pages.yml`——CI 内先执行 `node tools/build.mjs` 从 Markdown 重建站点，再发布 `site/`。一两分钟后访问
   `https://<你的用户名>.github.io/<仓库名>/`。

## 目录结构

```
├── docs/
│   ├── knowledge-map.json        # 知识地图（11 域 / 44 章 / 157 点，含级别与依赖）
│   └── content/<知识域>/<id>.md  # 内容源文件（一知识点一文件）
├── tools/
│   ├── build.mjs                 # 零依赖构建器：md → 全量重建 site/
│   ├── verify.mjs                # 验收脚本：三方一致性/死链/可达性/判题数据/code 题实跑
│   └── assets/                   # 样式与 JS 引擎源（构建时复制进 site/）
│       ├── css/style.css
│       └── js/                   # store / srs / quiz / sandbox / design / stepper / mindmap / path / review
├── site/                         # 构建产物（GitHub Pages 发布目录）
│   ├── index.html                # 知识导图总览（可缩放 SVG + 三色状态）
│   ├── path.html                 # L1→L3 分级学习路径（主线 + 3 条语言线）
│   ├── review.html               # 今日复习 / 错题本 / 学习统计
│   └── content/<知识域>/<id>.html
└── .github/workflows/pages.yml   # push 到 main 自动构建并部署
```

## 内容编写规范（速览）

新增或修改知识点只需编辑 `docs/content/<知识域>/<id>.md`：

- frontmatter：`id / title / module / level(L1-L3) / oneLiner / prerequisites / links / interview`，其中 `id、level、prerequisites` 必须与 `docs/knowledge-map.json` 一致
- 正文固定节：`## 生活类比`（说明成立与失效边界）、`## 动画分镜`（含 ```steps 分步块，可带 SVG）、`## 正文讲解`（300-600 字，场景引入）
- 文件末尾 ```quiz 题块：`single / multi / judge / sort / scenario / code / design / reading` 八种题型
  - L1 至少 2 道客观题；L2 需含场景题 + 1 道 JavaScript 沙箱代码题；L3 需含设计题（rubric 5-8 条自评量规）
  - code 题为纯同步 JS，`entry` 指定入口函数，`tests` 提供 `input/expect` 断言，`solution` 必须能通过全部用例

## 技术说明

- 判题数据在构建期从 quiz 块解析为 JSON 内嵌进页面；运行时 `quiz.js` 即时判分并持久化到 localStorage
- 代码题在 Web Worker 中运行：预置禁用 `fetch/XMLHttpRequest/WebSocket/importScripts`，主线程 3 秒看板狗强制终止
- SM-2 引擎：答题正确率映射质量分（5/4/3/2），按间隔 1 → 6 → n·EF 天调度，设计题按自评比例映射
- 移动端：375px 起无横向滚动，触控目标 ≥44px，输入防 iOS 缩放，思维导图支持双指缩放并提供列表导航等效入口，动画遵循 `prefers-reduced-motion`
