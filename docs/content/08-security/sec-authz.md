---
id: sec-authz
title: 授权与 RBAC
module: 08-安全与稳定性
level: L1
hot2026: false
oneLiner: 授权回答「你能做什么」，RBAC 用角色把人和权限解耦
prerequisites: ["sec-authn"]
links:
  - id: sec-authn
    reason: 授权以认证为前提，先知道你是谁才能判断能做什么
  - id: sec-audit
    reason: 最小权限与安全审计是授权体系的延伸和兜底
interview:
  q: RBAC 的核心思想是什么？有什么不足？
  points: 用户、角色、权限三层解耦；授权从逐人配置变成给用户分配角色；不足是角色爆炸与细粒度资源控制偏弱
sources:
  - name: 掘金：如何解决垂直越权与水平越权问题
    url: https://juejin.cn/post/7447449185144143909
  - name: JavaGuide：认证授权常见面试题
    url: https://interview.javaguide.cn/system-design/authentication-and-authorization-interview-questions.html
---

## 生活类比

新员工入职，行政不会带他挨个门配钥匙，而是发一张「工程师」门禁卡——工程师能开哪些门，公司提前规定好了。这就是 RBAC（Role-Based Access Control，基于角色的访问控制）：**人、角色、权限**三层解耦，人只跟角色打交道，权限挂在角色上。

类比成立之处：当人员和权限都很多时，中间加一层角色，管理成本从「人数 × 权限数」的逐人配置，降到「给用户分角色、给角色配权限」两层维护。类比失效之处：现实中临时项目要借某间会议室，往往走「特批」——这种跨角色、带时限、看属性（仅工作日、仅本楼层）的授权，RBAC 表达起来很吃力，需要 ABAC（基于属性的访问控制）等模型补充。

## 动画分镜

一条请求从左到右穿过服务端的检查链：先出示凭证完成认证，再查出用户绑定的角色，把角色展开成权限集合，最后与当前操作的所需权限比对——绿灯放行，红灯返回 403。用上下两条支路呈现「有权限」与「无权限」的两种走向。

```steps
- title: 请求到达
  desc: 携带凭证的请求进入服务端的鉴权链路
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="65" width="70" height="40" rx="8" fill="#ecfccb" stroke="#84cc16"/><text x="38" y="90" font-size="13">用户</text><rect x="230" y="65" width="70" height="40" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="243" y="90" font-size="13">服务端</text><line x1="90" y1="85" x2="230" y2="85" stroke="#64748b"/><polygon points="230,85 220,80 220,90" fill="#64748b"/><text x="112" y="78" font-size="12">请求加凭证</text></svg>
- title: 认证通过
  desc: 先确认当前用户身份，授权以认证结果为前提
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="100" height="56" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="58" y="84" font-size="12">验证凭证</text><text x="58" y="104" font-size="12">得到身份</text><rect x="200" y="60" width="90" height="56" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="222" y="92" font-size="12">用户 1001</text><line x1="140" y1="88" x2="200" y2="88" stroke="#64748b"/></svg>
- title: 加载角色
  desc: 从用户与角色的绑定关系查出角色列表
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="65" width="86" height="46" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="48" y="93" font-size="12">用户 1001</text><rect x="180" y="40" width="110" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="204" y="63" font-size="12">角色 工程师</text><rect x="180" y="96" width="110" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="204" y="119" font-size="12">角色 审核员</text><line x1="116" y1="88" x2="180" y2="58" stroke="#64748b"/><line x1="116" y1="88" x2="180" y2="114" stroke="#64748b"/></svg>
- title: 汇总权限
  desc: 把角色映射为具体的权限集合再取并集
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="180" y="40" width="110" height="36" rx="8" fill="#fef9c3" stroke="#eab308"/><text x="204" y="63" font-size="12">角色 工程师</text><rect x="30" y="60" width="110" height="56" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="42" y="82" font-size="12">读订单</text><text x="42" y="102" font-size="12">改配置</text><line x1="180" y1="58" x2="140" y2="80" stroke="#64748b"/></svg>
- title: 比对放行
  desc: 有权限则执行操作，无权限返回 403 拒绝
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="120" height="36" rx="8" fill="#dcfce7" stroke="#22c55e"/><text x="46" y="63" font-size="12">有权限 放行 200</text><rect x="30" y="100" width="120" height="36" rx="8" fill="#fee2e2" stroke="#ef4444"/><text x="46" y="123" font-size="12">无权限 拒绝 403</text><rect x="210" y="65" width="80" height="46" rx="8" fill="#dbeafe" stroke="#3b82f6"/><text x="228" y="93" font-size="12">权限比对</text><line x1="150" y1="58" x2="210" y2="80" stroke="#64748b"/><line x1="150" y1="118" x2="210" y2="96" stroke="#64748b"/></svg>
```

## 正文讲解

打开公司后台，你发现自己是普通运营，只有「订单查询」菜单；同事是主管，还能看到「退款审批」。同一个系统，不同的人看到不同的能力——把「认证」和「授权」分开，是理解这件事的关键。

**认证（Authentication）**回答「你是谁」，靠账号密码、令牌完成，上一节已经讲过。**授权（Authorization）**回答「你能做什么」，发生在认证之后：系统已经知道你是用户 1001，接下来要判断这次操作允不允许。

如果直接把权限逐个配给用户，几百个员工配几千个权限点，管理会立刻失控。RBAC 的思路是在中间加一层「角色」：先给角色（如运营、主管、审核员）配置好权限，再给用户分配角色。新员工入职只需发一个角色，职责调整只需换角色，权限体系不用动。

工程上常见的落地形态是**鉴权中间件**：每个受保护接口声明所需权限（如 `order:refund`），请求进来时中间件自动完成「查角色、汇总权限、比对」三步，业务代码不必重复写权限判断。要注意的是，前端隐藏菜单只是体验优化，真正的防线必须落在服务端——绕过页面直接调接口的请求，同样要被 403 挡住。

```quiz
- type: single
  question: 某用户登录状态正常，访问「删除用户」接口时服务端返回 403。最可能的原因是？
  options:
    - 用户没有通过认证，身份未知
    - 已认证但当前角色没有该操作的权限
    - 网络超时导致请求在中途丢失
    - 服务端的数据库密码配置错误
  answer: 1
  explain: |-
    选项 1 正确：403 表示「身份已知但禁止访问」，典型的授权失败，说明当前角色缺少删除用户的权限。
    选项 0 错误：未认证对应的通常是 401，而且题干明确说登录状态正常，认证已经通过。
    选项 2 错误：网络超时表现为请求无响应或超时报错，不会返回一个语义明确的 403 状态码。
    选项 3 错误：数据库密码错误会导致服务报 500 类错误，与权限判断无关。
- type: multi
  question: 关于 RBAC，下列说法正确的有？
  options:
    - 新增一类权限时通常只需修改角色定义，不必逐个修改用户
    - 权限只能直接分配给用户，不能分配给角色
    - 业务复杂后角色数量可能急剧膨胀，出现「角色爆炸」问题
    - RBAC 可以替代认证，登录后无需再校验身份
  answer: [0, 2]
  explain: |-
    选项 0 正确：权限挂在角色上，给角色加权限，所有拥有该角色的用户自动生效，这正是解耦的价值。
    选项 1 错误：RBAC 的核心恰恰是权限分配给角色，用户通过被分配角色间接获得权限。
    选项 2 正确：组织架构复杂时，为了精细区分会不断拆分角色，角色数量可能超过用户数，这就是角色爆炸，也是 RBAC 的已知短板。
    选项 3 错误：认证与授权解决的是两个问题，RBAC 只是授权模型，登录校验身份这一步永远不能省。
- type: judge
  question: 授权判断通常以认证结果为前提，因为不知道「你是谁」就无法判断「你能做什么」
  answer: true
  explain: |-
    正确。资源级的授权几乎都要基于已确认的身份展开：先认证拿到用户身份，再查询其角色与权限做比对。
    需要补充的是，少数与身份无关的粗粒度限制（如 IP 黑名单、公开接口的频次限制）可以先于认证执行，但只要涉及「某个人能否做某件事」，就必须以认证为前提。
```
