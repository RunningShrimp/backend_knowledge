---
id: sec-graceful
title: 优雅停机与无损发布
module: 08-安全与稳定性
level: L2
hot2026: false
oneLiner: 先摘流量、再排空在途请求、最后退出进程，发布才无感
prerequisites: []
links:
  - id: sec-release
    reason: 优雅停机是灰度发布能做到无损的前提能力
  - id: net-lb
    reason: 摘流量依赖负载均衡与注册中心的配合
  - id: os-process-thread
    reason: 停机的对象正是进程与线程的生命周期管理
interview:
  q: 优雅停机的完整流程是什么？
  points: 收到停机信号后先从注册中心或负载均衡摘除流量、等待在途请求排空、释放连接与资源、超过宽限期强杀兜底；顺序错会放大报错
sources:
  - name: 阿里云开发者：分布式全链路灰度发布的探索与实践
    url: https://developer.aliyun.com/article/781121
  - name: InfoQ：美团亿级流量系统的质量风险防控和稳定性治理实践
    url: https://www.infoq.cn/article/ttxf2f9zlrkfqa8xt7nk
---

## 生活类比

餐厅打烊的正确姿势：不是直接熄灯赶客，而是先挂出「本店即将打烊，暂停新客进店」（**摘流量**），让已在店的客人从容吃完（**排空在途请求**），再收台、关火、锁门（**释放资源**）。唯一的区别是软件必须设上限——客人吃多久不可控，超时就礼貌请离（**超时强杀**），否则打烊可能拖到天亮。

类比成立之处：顺序完全对应——先断增量、再清存量、最后关资源。类比失效之处：餐厅不设「最后时限」也能自然打烊，服务必须强制宽限期，因为系统层面「拖堂」会阻塞整个发布流水线。

## 动画分镜

时间轴从左到右推进。第一格运维平台发出停机指令；第二格负载均衡把实例标记下线，新请求改道其他实例；第三格实例内部仪表盘上的在途请求数从 37 一格格降到 0；第四格数据库连接、线程池逐一关闭；第五格宽限期倒计时归零，进程安静退出，全程错误率曲线保持一条平线。

```steps
- title: 收到停机信号
  desc: 发布系统向进程发送 SIGTERM 停机信号
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="90" height="44" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="46" y="87" font-size="12">发布系统</text><rect x="200" y="60" width="90" height="44" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="222" y="87" font-size="12">应用进程</text><line x1="120" y1="82" x2="200" y2="82" stroke="#64748b"/><polygon points="200,82 190,77 190,87" fill="#64748b"/><text x="126" y="72" font-size="12">SIGTERM</text></svg>
- title: 摘除流量
  desc: 注册中心下线实例，负载均衡停止转发新请求
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="70" cy="80" r="26" fill="#dbeafe" stroke="#3b82f6"/><text x="52" y="85" font-size="12">负载均衡</text><rect x="180" y="30" width="110" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="192" y="53" font-size="12">实例A 继续服务</text><rect x="180" y="96" width="110" height="36" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="192" y="119" font-size="12">实例B 停止接新</text><line x1="96" y1="72" x2="180" y2="50" stroke="#22c55e"/><line x1="96" y1="92" x2="180" y2="112" stroke="#ef4444"/></svg>
- title: 排空请求
  desc: 等待在途请求处理完成，不再接收新的
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="40" width="200" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="74" y="63" font-size="12">在途请求 37 个</text><rect x="60" y="100" width="120" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="74" y="123" font-size="12">处理完毕 0 个</text><line x1="160" y1="76" x2="160" y2="100" stroke="#64748b"/><polygon points="160,100 155,90 165,90" fill="#64748b"/><text x="170" y="94" font-size="12">逐步排空</text></svg>
- title: 释放资源
  desc: 关闭数据库连接、线程池并刷新缓冲数据
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="34" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="48" y="62" font-size="12">关闭数据库连接</text><rect x="30" y="88" width="120" height="34" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="48" y="110" font-size="12">关闭线程池</text><rect x="30" y="136" width="120" height="34" rx="8" fill="#f1f5f9" stroke="#64748b"/><text x="48" y="158" font-size="12">刷新本地缓冲</text><ellipse cx="245" cy="105" rx="46" ry="34" fill="#dcfce7" stroke="#22c55e"/><text x="222" y="110" font-size="12">有序释放</text><line x1="150" y1="105" x2="199" y2="105" stroke="#64748b"/></svg>
- title: 超时兜底
  desc: 超过宽限期仍未退出则强制结束进程
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><circle cx="80" cy="90" r="30" fill="#fef9c3" stroke="#eab308"/><text x="58" y="95" font-size="13">宽限期</text><rect x="190" y="65" width="100" height="50" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="204" y="86" font-size="12">超时强制退出</text><text x="204" y="106" font-size="12">SIGKILL</text><line x1="110" y1="90" x2="190" y2="90" stroke="#ef4444"/><polygon points="190,90 180,85 180,95" fill="#ef4444"/></svg>
```

## 正文讲解

一次深夜发布，工程师直接对旧实例执行了强制杀进程。结果是：那一瞬间正在处理的下单请求全部报错，用户端弹窗「系统繁忙」，客诉与告警同时炸响。问题不在「停机」本身，而在**停机的方式**——进程被杀时，增量流量还在涌入，存量请求还被拦腰砍断。

**优雅停机（Graceful Shutdown）**把这件事拆成有序的几步。第一步，收到停机信号（通常是 SIGTERM）后，先到注册中心或负载均衡把实例**摘除**：新请求不再路由过来，这一步必须在最前，否则后面的处理全是在给漏洞打补丁。第二步，**排空（Drain）**在途请求：进程继续把已经接下的请求处理完、返回响应。第三步，释放数据库连接、消息队列消费者、线程池等资源，该刷盘的刷盘。第四步，宽限期兜底：等超过设定时限（如 30 秒）仍有请求未完成，就强制退出，避免个别慢请求把整个发布卡死。

值得注意的是，实例「就绪」与「活着」是两回事：新版本进程启动后，健康检查确认能正常服务了才应接入流量，否则会出现旧实例已停、新实例接不住的真空窗口。摘流量、排空、就绪探测三者齐备，发布才能真正「无感」。

```quiz
- type: single
  question: 优雅停机的第一步通常是？
  options:
    - 立即强制杀掉进程，尽快释放资源
    - 从负载均衡或注册中心摘除流量，不再接收新请求
    - 删除应用日志，为下次启动腾出磁盘空间
    - 先升级数据库表结构，再停应用
  answer: 1
  explain: |-
    选项 1 正确：先断增量才能控制爆炸半径，摘除后新请求被路由到其他实例，本实例专心处理存量。
    选项 0 错误：强杀等于放弃排空，在途请求全部失败，正是优雅停机要避免的场景。
    选项 2 错误：清理日志与停机安全无关，也不是第一步。
    选项 3 错误：数据库变更属于另外的发布环节，与单实例优雅停机的顺序无关，先动库后停应用反而危险。
- type: scenario
  scenario: |-
    某团队发布新版本后收到两类用户反馈：一部分请求报「连接被拒绝」，另一部分请求处理到一半
    直接断开。排查发现：发布脚本先杀掉全部旧进程，再启动新进程，中间没有任何其他步骤。
  question: 两类现象分别对应哪个缺失环节？正确做法是？
  options:
    - 连接被拒对应新旧实例衔接的真空期，请求中断对应在途请求未排空；应先摘流量、等新实例就绪接流、旧实例排空后再退出
    - 两类现象都是用户网络不稳定导致，与服务端无关
    - 把客户端超时时间调大，两类现象都会消失
    - 说明需要给数据库加索引，慢查询导致请求中断
  answer: 0
  explain: |-
    选项 0 正确：旧进程已死、新进程未就绪时新请求无处可去报连接被拒；被杀进程的未完成请求则中途断开。修复顺序是先摘流、就绪探测接流、排空在途请求。
    选项 1 错误：现象与发布时间点强相关且可复现，是典型的服务端发布流程缺陷。
    选项 2 错误：调大超时只是掩盖症状，连接被拒与进程被杀与超时配置无关。
    选项 3 错误：索引优化与进程终止导致的请求中断没有因果关系。
- type: code
  question: 请实现 simulateGracefulShutdown(requests, graceMs)，模拟优雅停机的排空结果。requests 是在途请求数组，每项含 id 与 needMs（预计耗时毫秒）；宽限期 graceMs 内能处理完（needMs 不大于 graceMs）的算完成，否则算被终止。返回对象含 completed 与 killed 两个计数
  entry: simulateGracefulShutdown
  starter: |-
    function simulateGracefulShutdown(requests, graceMs) {
      // 遍历 requests，needMs 小于等于 graceMs 计入 completed
      // 否则计入 killed
      // 返回形如 {completed: 1, killed: 1} 的对象
    }
  tests:
    - input: [[{"id": "a", "needMs": 50}, {"id": "b", "needMs": 200}], 100]
      expect: {"completed": 1, "killed": 1}
      name: 宽限期内完成一半
    - input: [[], 100]
      expect: {"completed": 0, "killed": 0}
      name: 无在途请求全部为零
    - input: [[{"id": "a", "needMs": 100}, {"id": "b", "needMs": 100}], 100]
      expect: {"completed": 2, "killed": 0}
      name: 恰好等于宽限期算完成
    - input: [[{"id": "a", "needMs": 101}], 100]
      expect: {"completed": 0, "killed": 1}
      name: 超出一毫秒也要终止
  solution: |-
    function simulateGracefulShutdown(requests, graceMs) {
      let completed = 0;
      let killed = 0;
      for (const r of requests) {
        if (r.needMs <= graceMs) { completed += 1; } else { killed += 1; }
      }
      return { completed: completed, killed: killed };
    }
  hint: 边界条件是 needMs 恰好等于 graceMs 时算能完成，比较用小于等于
```
