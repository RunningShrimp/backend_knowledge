# 09-Java与Spring 调研报告

> 调研时间基准：2026-09。所有 URL 均经 `curl` 核验（标注「curl 200」为直接核验通过）；无法核验者标注「未直接访问原站」并说明旁证方式。版本事实以 OpenJDK JEP 列表与 Spring 官方博客/Release Notes 为准。

## 检索来源类型
- 牛客网：直接访问 6 篇面经/题库帖（curl 200），如《27届暑期后端高频面试题汇总》《2025 年最全 Java 面试题 200+题》《2026 Java 后端面试真题汇总（含 AI 工程方向）》等，覆盖集合/并发/JVM/Spring/新特性各板块。
- 大厂博客：直接访问美团技术团队 2 篇长文（curl 200）——《Java 线程池实现原理及其在美团业务中的实践》《从 ReentrantLock 的实现看 AQS 的原理及应用》；另参考阿里云开发者社区（阿里系官号）2 篇 2026 面试题库/新特性文章（curl 200）。
- 技术社区：CSDN（curl 200，牛客大厂 Java 高频题精选、Spring 事务失效 10 场景）、博客园/cnblogs（curl 200，京东面试 Spring 事务题）、HeapDump 性能社区（curl 200，美团二面 Spring 事务 15 种失效场景）、JavaGuide（curl 200，线程池最佳实践）、dev.to（curl 200，Java 25 + Spring Boot 实战与 Boot4 vs Quarkus 对比）；掘金本轮检索未获得可直接核验的稳定条目，以 CSDN/InfoQ 替代（InfoQ 反爬 curl 405，经 web-reader 取得全文，标注「未直接访问原站」）。
- GitHub：spring-projects/spring-boot（releases 页与 4.0 Release Notes wiki）、spring-projects/spring-framework、openjdk/jdk 仓库——本沙箱环境 curl 无法连通 github.com（000），均标注「未直接访问原站」；内容经 zread 镜像（zread.ai/spring-projects/spring-boot）与检索摘要双重旁证：Boot 4.0 全量模块化 + JSpecify + Framework 7，2026 年 4.1（gRPC）→ 4.2 开发中。
- 官方文档：OpenJDK JEP 索引与 JEP 363/439/444/474/490/506/514 正文、openjdk.org/projects/jdk/25/ 与 jeps-since-jdk-21 官方清单、inside.java（均 curl 200）；Spring 官方 spring.io 博客（Boot 4.0.0 GA、Spring AI 1.0 GA）、spring.io/projects 与 guides（均 curl 200）。

## 高频考点清单
- HashMap 底层原理：数组+链表/红黑树、put/扩容机制、1.7 与 1.8 差异（头插改尾插、引入红黑树） | 高 | https://www.nowcoder.com/discuss/735091349921206272 （curl 200）
- ConcurrentHashMap：1.7 分段锁与 1.8 CAS+synchronized 差异、size 与并发扩容 | 高 | https://www.nowcoder.com/discuss/735091349921206272 ; https://blog.csdn.net/m0_69632475/article/details/161629100 （curl 200）
- 线程池：7 个核心参数、执行流程（核心线程→队列→非核心→拒绝）、4 种拒绝策略、参数配置（IO/CPU 密集）与动态线程池 | 高 | https://tech.meituan.com/2020/04/02/java-pooling-pratice-in-meituan.html ; https://www.nowcoder.com/discuss/353159038143766528 （curl 200）
- synchronized：锁升级（偏向/轻量级/重量级）、monitor 与字节码层面原理 | 高 | https://www.nowcoder.com/discuss/919547742072897536 （curl 200）
- AQS 与 ReentrantLock：state、CLH 队列、公平/非公平、Condition，JUC 同步类基础 | 高 | https://tech.meituan.com/2019/12/05/AQS.html （curl 200）
- volatile 与 JMM：可见性/有序性、happens-before、内存屏障、指令重排 | 高 | https://www.nowcoder.com/discuss/889150185626955776 （curl 200）
- JVM 内存区域：堆/栈/方法区/程序计数器、对象创建与内存布局、OOM 排查 | 高 | https://www.nowcoder.com/discuss/889150185626955776 （curl 200）
- GC：分代收集算法、可达性分析、CMS 已于 JDK 14 移除（JEP 363）后的 G1/ZGC 选型与调优 | 高 | https://openjdk.org/jeps/363 ; https://openjdk.org/jeps/474 ; https://openjdk.org/jeps/490 （curl 200）
- 类加载机制：加载-链接-初始化、双亲委派及打破场景（SPI/Tomcat） | 高 | https://www.nowcoder.com/discuss/889150185626955776 （curl 200）
- Spring IoC 与 Bean 生命周期：实例化→属性注入→Aware→BeanPostProcessor→init，三级缓存解决循环依赖 | 高 | https://www.nowcoder.com/discuss/864594486704291840 ; https://developer.aliyun.com/article/1735787 （curl 200）
- Spring 事务失效：自调用、非 public、异常被吞、传播行为、多线程调用等（代理机制失效是根因） | 高 | https://heapdump.cn/article/5542790 ; https://blog.csdn.net/qq_45038038/article/details/135872315 ; https://www.cnblogs.com/crazymakercircle/p/18580295 （curl 200）
- Spring AOP：JDK 动态代理与 CGLIB、切面执行顺序、代理失效场景 | 高 | https://heapdump.cn/article/5542790 （curl 200）
- 集合框架总览：ArrayList/LinkedList 扩容与选型、fail-fast（牛客秋招 40 面总结帖同证此板块高频，未直接访问原站） | 高 | https://www.nowcoder.com/discuss/889150185626955776 （curl 200）
- SpringMVC 请求处理流程：DispatcherServlet→HandlerMapping→HandlerAdapter→ViewResolver | 中 | https://developer.aliyun.com/article/1735787 ; https://www.nowcoder.com/discuss/864594486704291840 （curl 200）
- MyBatis：#{} 与 ${} 区别、一级/二级缓存、Mapper 接口原理、执行器 | 中 | https://developer.aliyun.com/article/1735787 ; https://www.nowcoder.com/discuss/735091349921206272 （curl 200）
- 虚拟线程：原理（M:N 调度、carrier 线程）、与平台线程对比、JEP 491 解决 synchronized pinning 后的成熟度、为何不该池化 | 中（上升） | https://openjdk.org/jeps/444 ; https://developer.aliyun.com/article/1735858 ; https://dev.to/jamilxt/java-25-for-spring-boot-services-what-to-turn-on-what-to-skip-l5k （curl 200）
- Java 新语言特性：Record/密封类/pattern matching for switch/Unnamed Variables（JEP 456）/Module Import（JEP 511）/Scoped Values（JEP 506 定稿） | 中（新问法） | https://openjdk.org/projects/jdk/25/jeps-since-jdk-21 ; https://openjdk.org/jeps/506 （curl 200）
- Spring Boot 3.x→4.x：Jakarta EE 11 延续、Boot 4.0 模块化重构、Jackson 3、最小 Java 17 基线与 Java 25 一等支持 | 中（新问法） | https://spring.io/blog/2025/11/20/spring-boot-4-0-0-available-now （curl 200）；https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Release-Notes （未直接访问原站，zread+检索摘要旁证）
- Spring AI 与 Function Calling：ChatClient、Tool Calling、多模型接入、Java 做LLM 应用/MCP | 中（新题） | https://spring.io/blog/2025/05/20/spring-ai-1-0-GA-released （curl 200）
- GraalVM Native Image 与 AOT：Spring AOT、JDK 25 AOT cache（JEP 514/515）、冷启动优化取舍 | 中 | https://openjdk.org/jeps/514 ; https://dev.to/jamilxt/java-25-for-spring-boot-services-what-to-turn-on-what-to-skip-l5k （curl 200）
- 分代 ZGC 与低延迟 GC 演进：JEP 439→474（默认化）→490（移除非分代）、JDK 25 增 Generational Shenandoah（JEP 521） | 中 | https://openjdk.org/jeps/474 ; https://openjdk.org/jeps/490 ; https://openjdk.org/projects/jdk/25/jeps-since-jdk-21 （curl 200）
- Java 25 LTS 升级面：AOT 类加载/方法画像（483/514/515）、Compact Object Headers（JEP 519）、JFR 方法级计时（JEP 520）等运维友好特性 | 低（快速增长） | https://openjdk.org/projects/jdk/25/ ; https://inside.java/2025/10/17/new-in-jdk-25-2-mins/ （curl 200）

## 2026 趋势清单（截至 2026-09）
- Java 25 成为当前 LTS 主线（继 21 之后），2025-09-16 GA；面试问法从「Java 8/11」转向「21/25 升级路径」 | OpenJDK 官方 JDK 25 项目页明确其为 Java SE 25 参考实现/LTS | https://openjdk.org/projects/jdk/25/ | 已核验（curl 200）
- 分代 ZGC 全面默认化并收敛为唯一模式：JEP 474（JDK 23）默认开启，JEP 490（JDK 24）移除非分代模式；JDK 25 又加入 Generational Shenandoah（JEP 521），「低延迟 GC」面试答案需更新 | 官方 JEP 页 | https://openjdk.org/jeps/474 ; https://openjdk.org/jeps/490 | 已核验（curl 200）
- 虚拟线程进入成熟期：JEP 444（JDK 21 定稿）+ JEP 491（JDK 24）消除 synchronized pinning + JEP 506 Scoped Values（JDK 25 定稿），面试深挖调度原理与 pinning 场景 | 官方 jeps-since-jdk-21 清单 | https://openjdk.org/jeps/444 ; https://openjdk.org/projects/jdk/25/jeps-since-jdk-21 | 已核验（curl 200）
- AOT/启动加速成主线（Project Leyden 方向落地）：JEP 483（24）AOT 类加载链接、JEP 514/515（25）AOT 工效学与方法画像、JEP 519 Compact Object Headers 降内存；与 GraalVM Native Image 形成两条云原生路径 | 官方清单 + dev.to 实战评测 | https://openjdk.org/projects/jdk/25/jeps-since-jdk-21 ; https://dev.to/jamilxt/java-25-for-spring-boot-services-what-to-turn-on-what-to-skip-l5k | 已核验（curl 200）
- Spring Boot 4.0 于 2025-11-20 GA（基于 Spring Framework 7、全量模块化、JSpecify），2026 年演进到 4.1（gRPC）并进入 4.2.0-M1（AMQP 1.0 等，2026-08 里程碑批次）；面试新增「Boot 3→4 迁移、模块化 starter 拆分」考点 | spring.io 官方博客 + InfoQ 2026-08 月度汇总 | https://spring.io/blog/2025/11/20/spring-boot-4-0-0-available-now | 已核验（curl 200）；4.1/4.2 细节见 https://www.infoq.com/news/2026/08/spring-news-roundup-aug17-2026/ （未直接访问原站：curl 405 反爬，web-reader 已取全文）
- Spring AI 生态成为 Java 后端新题源：Spring AI 1.0 GA（2025-05-20，ChatClient/Tool Calling/多模型/向量库），「Java 做 LLM 应用、Function Calling、MCP 智能体」进入 2026 面经 | spring.io 官方 GA 公告 | https://spring.io/blog/2025/05/20/spring-ai-1-0-GA-released | 已核验（curl 200）
- 云原生 Java 框架竞争显性化：Boot 4 与 Quarkus 均支持 Java 25 与 GraalVM Native Image，社区对比文成为面试谈资（社区观察） | dev.to 对比评测 | https://dev.to/jamilxt/spring-boot-4-vs-quarkus-327-which-java-framework-should-run-your-next-service-1e8e | 已核验（curl 200）
- 面试形态变化：2026 面经普遍反映「八股仍是入场券但非通关券」，HashMap/线程池之后追问项目落地与 AI 工程方向（如 RAG、Agent）（社区观察） | 牛客面经帖 | https://www.nowcoder.com/discuss/919547742072897536 ; https://www.nowcoder.com/discuss/864594486704291840 | 已核验（curl 200）

## 来源清单
- [牛客网：27届暑期后端高频面试题汇总（字节腾讯美团等）](https://www.nowcoder.com/discuss/889150185626955776) — 按集合/并发/JVM/数据库等板块汇总大厂一面高频题（核验方式：curl 200）
- [牛客网：2025 年最全 Java 面试题热门高频 200 题+答案汇总](https://www.nowcoder.com/discuss/735091349921206272) — 开篇即 HashMap 原理、ConcurrentHashMap 1.7/1.8 差异、红黑树改动原因（核验方式：curl 200）
- [牛客网：2026 Java 后端开发面试真题汇总（含 AI 工程方向）](https://www.nowcoder.com/discuss/864594486704291840) — 2026 真题清单，HashMap 底层与 AI 工程新方向（核验方式：curl 200）
- [牛客网：美团 9 大高频问题和答案【后端】](https://www.nowcoder.com/discuss/353159038143766528) — 美团高频：线程池核心参数、工作流程与拒绝策略（核验方式：curl 200）
- [牛客网：2026 年了，Java 面试还靠纯背八股？](https://www.nowcoder.com/discuss/919547742072897536) — 2026 面试形态观察：synchronized 锁升级之后追项目（核验方式：curl 200）
- [美团技术团队：Java 线程池实现原理及其在美团业务中的实践](https://tech.meituan.com/2020/04/02/java-pooling-pratice-in-meituan.html) — 线程池源码级原理+参数动态化实践，动态线程池出处的经典文章（核验方式：curl 200）
- [美团技术团队：从 ReentrantLock 的实现看 AQS 的原理及应用](https://tech.meituan.com/2019/12/05/AQS.html) — AQS state/CLH 队列/Condition 的权威中文长文（核验方式：curl 200）
- [阿里云开发者社区：2026 大厂后端技术岗笔面试高频 100 题](https://developer.aliyun.com/article/1735787) — 基于 80+ 篇面经统计的高频题（HashMap 扩容/线程池/JVM/MySQL）（核验方式：curl 200）
- [阿里云开发者社区：虚拟线程、模式匹配 switch、结构化并发、序列集合](https://developer.aliyun.com/article/1735858) — JDK 21+ 新特性面试 TOP5 速记（虚拟线程 vs 平台线程 M:N 等）（核验方式：curl 200）
- [CSDN：牛客网最新大厂 Java 高频面试题精选](https://blog.csdn.net/m0_69632475/article/details/161629100) — HashMap vs ConcurrentHashMap 并发主线、线程池 IO/CPU 密集配置（核验方式：curl 200）
- [CSDN：@Transactional 失效的 10 种场景](https://blog.csdn.net/qq_45038038/article/details/135872315) — 自调用/final/static/非 public 等事务失效清单（核验方式：curl 200）
- [博客园：京东面试——Spring 事务与 10 种失效场景](https://www.cnblogs.com/crazymakercircle/p/18580295) — 大厂二面事务题深挖：内部调用代理失效根因（核验方式：curl 200）
- [HeapDump 性能社区：美团二面 Spring 事务不生效的 15 种场景](https://heapdump.cn/article/5542790) — 事务失效场景最全整理（AOP 代理视角）（核验方式：curl 200）
- [JavaGuide：Java 线程池最佳实践](https://javaguide.cn/java/concurrent/java-thread-pool-best-practices.html) — 引用美团动态线程池思路与 Hippo4j/Dynamic TP 生态（核验方式：curl 200）
- [InfoQ：Spring News Roundup（2026-08-27）](https://www.infoq.com/news/2026/08/spring-news-roundup-aug17-2026/) — Spring Boot 4.2.0-M1、Framework 7.1.0-M1 等 2026-08 里程碑批次及 CVE 修复（核验方式：未直接访问原站，curl 405 反爬；web-reader 已获取全文旁证）
- [GitHub：spring-projects/spring-boot Releases](https://github.com/spring-projects/spring-boot/releases) — Boot 官方版本发布页（核验方式：未直接访问原站，本环境 curl 连不通 github.com；经 zread 镜像与检索摘要旁证）
- [GitHub：Spring Boot 4.0 Release Notes（wiki）](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Release-Notes) — Boot 4.0 官方变更清单（核验方式：未直接访问原站，同上；旁证：Java 17+ 基线、模块化、JSpecify、Framework 7）
- [GitHub：spring-projects/spring-framework](https://github.com/spring-projects/spring-framework) — Spring Framework 7 仓库（核验方式：未直接访问原站，同上）
- [OpenJDK：JEP 444 Virtual Threads](https://openjdk.org/jeps/444) — 虚拟线程 JDK 21 正式定稿官方页（核验方式：curl 200）
- [OpenJDK：JEP 474 ZGC 分代模式默认化 / JEP 490 移除非分代模式](https://openjdk.org/jeps/474) — 分代 ZGC 于 JDK 23 默认、JDK 24 收敛为唯一模式（核验方式：curl 200）
- [OpenJDK：JEP 363 移除 CMS（JDK 14）](https://openjdk.org/jeps/363) — CMS 移除依据，GC 面试题官方事实源（核验方式：curl 200）
- [OpenJDK：JDK 25 项目页与 JEPs since JDK 21 清单](https://openjdk.org/projects/jdk/25/) — JDK 25 LTS 官方特性清单：JEP 506/510/511/512/513/514/515/519/520/521 等（核验方式：curl 200；清单页 https://openjdk.org/projects/jdk/25/jeps-since-jdk-21 同为 curl 200）
- [inside.java：What's New in Java 25 in 2 Minutes](https://inside.java/2025/10/17/new-in-jdk-25-2-mins/) — JDK 25 共 11 个新特性 JEP 的官方速览（核验方式：curl 200）
- [Spring 官方博客：Spring Boot 4.0.0 available now（2025-11-20）](https://spring.io/blog/2025/11/20/spring-boot-4-0-0-available-now) — Boot 4.0 GA 官方公告：代码库全量模块化、组合式 jar（核验方式：curl 200）
- [Spring 官方博客：Spring AI 1.0 GA Released（2025-05-20）](https://spring.io/blog/2025/05/20/spring-ai-1-0-GA-released) — ChatClient 支持 20 模型、多模态、Tool Calling 官方公告（核验方式：curl 200）
- [spring.io：Spring Boot 项目页 / Framework 项目页 / Guideline](https://spring.io/projects/spring-boot) — 官方项目矩阵与入门指南（核验方式：curl 200；https://spring.io/guides/gs/spring-boot 与 https://spring.io/projects/spring-framework 同为 curl 200）
- [dev.to：Java 25 for Spring Boot Services: What to Turn On, What to Skip](https://dev.to/jamilxt/java-25-for-spring-boot-services-what-to-turn-on-what-to-skip-l5k) — Boot 服务升 Java 25 的实操取舍：JEP 514/515 AOT、JFR 方法计时、Compact Object Headers（核验方式：curl 200）
- [dev.to：Spring Boot 4 vs Quarkus 3.27](https://dev.to/jamilxt/spring-boot-4-vs-quarkus-327-which-java-framework-should-run-your-next-service-1e8e) — Boot 4（2025-11 GA，Framework 7/Jakarta EE 11，Java 17 基线、Java 25 一等支持、Jackson 3）与 Quarkus 云原生对比（核验方式：curl 200）
