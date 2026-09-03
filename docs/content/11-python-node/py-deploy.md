---
id: py-deploy
title: Python 部署实践
module: 11-Python与Node
level: L2
hot2026: false
sources:
  - name: uv — Astral 官方文档
    url: https://docs.astral.sh/uv/
  - name: Django 官方 ASGI 部署指南
    url: https://docs.djangoproject.com/en/stable/howto/deployment/asgi/
oneLiner: 虚拟环境锁依赖，应用服务器托管进程，Nginx 在前反代
prerequisites: [py-asgi]
links:
  - id: py-asgi
    reason: WSGI 还是 ASGI 决定选 Gunicorn 还是 uvicorn 托管
  - id: sec-graceful
    reason: 更新发布时依赖应用服务器的优雅重启能力
  - id: net-lb
    reason: 前置 Nginx 反向代理本质上是七层负载均衡
interview:
  q: 为什么 Python 生产环境不直接跑 flask run 或 python main.py？
  points: 开发服务器单进程、无守护、性能弱且官方声明不适用于生产；生产用 Gunicorn 或 uvicorn 多 worker 托管，前面再放 Nginx 反代与静态文件
---

## 生活类比

自家厨房做饭（开发服务器）与商场档口（生产部署）的差别：档口要先租下固定铺位、锁定全部供货渠道（虚拟环境锁依赖）；同时请多名厨师开火（多 worker 进程）；门口设领位与传菜员（Nginx 反代），并规定换班时做完手中订单再走（优雅重启）。

类比失效的地方：商场不会自动发现某个厨师「越干越慢还占地方」（内存泄漏），这需要外部监控与定期换班机制，也就是后文 worker 的回收策略。

## 动画分镜

左侧单进程小作坊冒着烟；镜头右移演变为标准架构：Nginx 在最前分发流量，中间是四格 worker 进程池，底部一块标注 venv 的地基托住全部；发布箭头从左侧进入，worker 逐格被替换成绿色新版本。

```steps
- title: 锁定依赖
  desc: venv 或容器为每个项目固定依赖版本，保证环境一致
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="40" width="130" height="52" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="32" y="62" font-size="12">项目 A venv</text><text x="32" y="80" font-size="12">requests 2.28</text><rect x="170" y="40" width="130" height="52" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="182" y="62" font-size="12">项目 B venv</text><text x="182" y="80" font-size="12">requests 2.31</text><rect x="80" y="116" width="160" height="36" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="94" y="140" font-size="12">依赖锁文件保证环境一致</text></svg>
- title: 应用服务器
  desc: Gunicorn 或 uvicorn 多进程托管应用，master 负责守护
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="60" width="90" height="56" rx="8" fill="#fde68a" stroke="#d97706"/><text x="30" y="84" font-size="12">master</text><text x="30" y="102" font-size="12">守护拉起</text><rect x="160" y="30" width="130" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="176" y="52" font-size="12">worker 1 应用</text><rect x="160" y="76" width="130" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="176" y="98" font-size="12">worker 2 应用</text><rect x="160" y="122" width="130" height="34" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="176" y="144" font-size="12">worker N 应用</text><line x1="110" y1="80" x2="156" y2="50" stroke="#64748b"/><line x1="110" y1="88" x2="156" y2="93" stroke="#64748b"/><line x1="110" y1="96" x2="156" y2="136" stroke="#64748b"/></svg>
- title: 前置反代
  desc: Nginx 终结 TLS、吐静态文件、限流，并把动态请求转给 worker
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="pd3" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#64748b"/></marker></defs><rect x="16" y="66" width="72" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="26" y="86" font-size="12">客户端</text><rect x="122" y="66" width="76" height="44" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="132" y="86" font-size="12">Nginx</text><text x="132" y="102" font-size="12">TLS 静态</text><rect x="232" y="66" width="76" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="240" y="86" font-size="12">应用服务</text><text x="240" y="102" font-size="12">多 worker</text><line x1="88" y1="88" x2="118" y2="88" stroke="#64748b" marker-end="url(#pd3)"/><line x1="198" y1="88" x2="228" y2="88" stroke="#64748b" marker-end="url(#pd3)"/></svg>
- title: 进程守护
  desc: worker 崩溃被 master 自动拉起，支持平滑重启不丢请求
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><defs><marker id="pd4" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#16a34a"/></marker></defs><rect x="40" y="60" width="90" height="44" rx="8" fill="#fecaca" stroke="#dc2626"/><text x="50" y="80" font-size="12">worker 崩溃</text><text x="58" y="96" font-size="12">exit</text><rect x="190" y="60" width="96" height="44" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="200" y="80" font-size="12">master 检测</text><text x="200" y="96" font-size="12">自动重启</text><line x1="130" y1="82" x2="186" y2="82" stroke="#dc2626" marker-end="url(#pd4)"/><text x="92" y="140" font-size="12">平滑重启不丢请求</text></svg>
- title: 滚动发布
  desc: 新版本逐个替换 worker，旧 worker 排空请求后再退出
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="16" y="52" width="86" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="26" y="70" font-size="12">worker 旧</text><text x="26" y="86" font-size="12">排空中</text><rect x="118" y="52" width="86" height="40" rx="8" fill="#dcfce7" stroke="#16a34a"/><text x="128" y="70" font-size="12">worker 新</text><text x="128" y="86" font-size="12">已就绪</text><rect x="220" y="52" width="86" height="40" rx="8" fill="#e0e7ff" stroke="#6366f1"/><text x="230" y="70" font-size="12">worker 旧</text><text x="230" y="86" font-size="12">待替换</text><line x1="102" y1="72" x2="114" y2="72" stroke="#64748b"/><line x1="204" y1="72" x2="216" y2="72" stroke="#64748b"/><text x="72" y="140" font-size="12">逐个替换，全程服务可用</text></svg>
```

## 正文讲解

「在我机器上明明是好的」——这句话的后端版本，几乎都发生在部署环节。Python 部署的三件套，分别解决三个问题。

第一件是虚拟环境（virtualenv，简称 venv）：项目 A 要 requests 2.28，项目 B 要 2.31，都装进系统全局必然打架。venv 为每个项目建一份独立的包目录，配合 requirements.txt 或 uv 等工具锁定版本，保证任何机器上装出来的依赖完全一致；如今更常见的做法是直接打成容器镜像，本质是把「虚拟环境」连解释器一起锁死。

截至 2026-09：Astral 出品的 uv（Rust 实现）统一了 pip、venv、pyenv 的能力并自带跨平台锁文件 uv.lock，已成为现代 Python 工具链的事实标准——本节的「虚拟环境加锁文件」如今常被一条 uv 命令覆盖。

第二件是应用服务器：flask run 或 python main.py 是开发服务器，单进程、无守护、性能弱，官方文档明确声明不要用于生产。生产上用 Gunicorn（WSGI）或 uvicorn（ASGI）托管应用：master 进程管理多个 worker，worker 挂掉自动拉起。worker 数通常设为 CPU 核数或核数的两倍左右，IO 密集可更多；Gunicorn 还能用 max-requests 让 worker 处理若干请求后定期自杀重生，缓解内存泄漏——注意这只是止血，根因仍要修。

第三件是前置反向代理：Nginx 挡在最前面，终结 TLS、直接吐静态文件、做限流，再把动态请求转发给应用服务器，它同时是后端短暂重启时的流量缓冲垫。

三件套的顺序就是流量的顺序：客户端到 Nginx，到应用服务器的某个 worker，再到你的框架代码。理解了这条链路，部署排障就能逐段定位，而不是对着黑盒抓瞎。

```quiz
- type: single
  question: 为什么 Flask 官方明确不建议在生产环境使用自带的开发服务器？
  options:
    - 开发服务器不支持较新的 Python 版本
    - 它单进程运行、没有进程守护、性能与安全性都不满足生产要求
    - 它只能处理 GET 请求
    - 它无法连接数据库
  answer: 1
  explain: |-
    A 错：开发服务器对 Python 版本没有此类限制。
    B 对：官方文档写明开发服务器仅供开发调试，生产应使用 Gunicorn、uWSGI 等 WSGI 服务器托管。
    C 错：HTTP 方法处理与应用层有关，开发服务器支持所有标准方法。
    D 错：数据库连接由应用代码与驱动决定，与服务器无关。
- type: scenario
  scenario: |-
    生产环境用 Gunicorn 起 4 个 worker。上线两周后告警：某个 worker 的内存从 300MB 一路涨到 2GB，最终被系统 OOM 杀掉，master 随即拉起新 worker，服务恢复。此现象每两天重复一次，代码里疑似有个只增不减的全局缓存。
  question: 在应用服务器层面，哪个组合措施最合理？
  options:
    - 把 worker 数调成 1，内存问题自然消失
    - 配置 max-requests 让 worker 定期自动重启缓解泄漏，同时排查全局缓存修复根因
    - 关闭 master 的自动拉起，避免反复拉起放大内存
    - 改用 uvicorn 托管这个 Flask 应用，内存问题与服务器软件相关
  answer: 1
  explain: |-
    A 错：单 worker 失去多核利用与并发能力，且泄漏根源还在，只是更晚触发。
    B 对：定期回收是业界成熟的止血手段（配合随机抖动错开重启时间），但必须当作临时措施，根因仍是只增不减的缓存。
    C 错：关闭自动拉起会让 OOM 后的服务长时间不可用，放大故障。
    D 错：uvicorn 是 ASGI 服务器，Flask 默认是 WSGI 应用；且泄漏在应用代码里，换服务器无法解决。
- type: code
  question: 模拟 Nginx 轮询选择上游。ups 是上游列表，每项为名称与健康标志；reqs 是待分发请求数。从列表第一个开始轮询，遇到不健康的上游跳过；若扫完一整轮仍没有健康上游，该请求记为 null。返回长度为 reqs 的选择结果数组。
  entry: pickUpstream
  starter: |-
    function pickUpstream(ups, reqs) {
      // ups 形如 [["a", true], ["b", false]]
      // 返回形如 ["a", null] 的选择结果数组
    }
  tests:
    - input: [[["a", true], ["b", true], ["c", false]], 4]
      expect: ["a", "b", "a", "b"]
      name: 不健康者被跳过
    - input: [[["a", false]], 2]
      expect: [null, null]
      name: 全部不健康记为 null
    - input: [[], 3]
      expect: [null, null, null]
      name: 无上游全部 null
    - input: [[["a", true], ["b", true]], 3]
      expect: ["a", "b", "a"]
      name: 健康上游均匀轮询
  solution: |-
    function pickUpstream(ups, reqs) {
      const out = [];
      let i = -1;
      const n = ups.length;
      for (let r = 0; r < reqs; r++) {
        let chosen = null;
        for (let k = 0; k < n; k++) {
          i = (i + 1) % n;
          if (ups[i][1]) {
            chosen = ups[i][0];
            break;
          }
        }
        out.push(chosen);
      }
      return out;
    }
  hint: 维护一个全局轮询指针，每个请求最多扫一整圈，扫不到就记 null。
```
