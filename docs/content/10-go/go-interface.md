---
id: go-interface
title: 接口与组合
module: 10-Go
level: L2
hot2026: false
sources:
  - name: Go语言面试题汇总 - 卡码笔记
    url: https://notes.kamacoder.com/go/
  - name: Go 进阶面试题汇总 - golang全栈指南
    url: https://golangguide.top/golang/%E9%9D%A2%E8%AF%95%E9%A2%98/2.Go%E8%BF%9B%E9%98%B6.html
oneLiner: 隐式实现的结构化接口，小接口组合构建灵活抽象
prerequisites: []
links:
  - id: go-error
    reason: error 是标准库中最典型的单方法接口
  - id: go-http
    reason: http.Handler 接口让任意类型都能充当请求处理器
interview:
  q: Go 接口的实现规则是什么，nil 接口有哪些陷阱？
  points: 实现是隐式的，类型方法集覆盖接口方法即可赋值给接口；值类型只拥有值接收者方法，指针类型拥有全部方法；接口值由类型与数据两部分组成，两者都为空接口才等于 nil；优先定义与组合小接口
---

## 生活类比

驾照国际互认：租车行不关心你毕业于哪所驾校、学的是手动挡课程还是自动挡课程（类型的来源与实现方式），只要你出示能开车的证件（具备接口要求的方法集合），就能把车开走。类比成立在"能力由方法集合决定、与声明出身无关"这一点，这正是结构化类型（structural typing）与许多语言的声明式 implements 的区别。失效之处在于驾照互认可能存在宽严尺度的差异，而 Go 的互认发生在编译期且签名必须一字不差——方法名或参数对不上就直接编译失败，没有任何通融。

## 动画分镜

画面中央立着一块 abilities（能力）检查门：门上挂着三把锁，分别标着 Read、Seek、Close 三种方法名；不同形状的角色（文件、内存缓冲、网络流）排队过门，只要身上贴齐三张贴纸就绿灯放行，与角色长相无关；一个角色只贴了两张贴纸，门当场红灯报警（编译错误）；最后一个镜头，一个角色手里举着"空盒子"却仍被识别为持盒者，表现接口有类型与值两格、只有两格全空才是真 nil。

```steps
- title: 定义小接口
  desc: 接口只声明方法集合，不规定谁来实现
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="90" y="56" width="140" height="60" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="160" y="80" font-size="13" text-anchor="middle">接口 Reader</text><text x="160" y="102" font-size="13" text-anchor="middle">方法 Read</text></svg>
- title: 隐式实现
  desc: 类型方法集覆盖接口方法即自动满足，无需声明
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="40" y="60" width="90" height="52" rx="6" fill="#fef3c7" stroke="#d97706"/><text x="85" y="92" font-size="13" text-anchor="middle">文件类型</text><rect x="190" y="60" width="90" height="52" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="235" y="92" font-size="13" text-anchor="middle">自动满足</text><line x1="132" y1="86" x2="188" y2="86" stroke="#0d9488"/><polygon points="188,81 200,86 188,91" fill="#0d9488"/></svg>
- title: 方法集规则
  desc: 值类型仅有值接收者方法，指针类型拥有全部
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="50" y="50" width="100" height="34" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="100" y="72" font-size="13" text-anchor="middle">T 值 只值方法</text><rect x="50" y="100" width="100" height="34" rx="6" fill="#d9f99d" stroke="#65a30d"/><text x="100" y="122" font-size="13" text-anchor="middle">T 指针 全部方法</text><rect x="200" y="70" width="80" height="40" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="240" y="94" font-size="13" text-anchor="middle">接口要求</text></svg>
- title: 赋值编译期检查
  desc: 用 T 值填要求指针方法的接口会编译报错
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="66" width="90" height="44" rx="6" fill="#fee2e2" stroke="#dc2626"/><text x="105" y="94" font-size="13" text-anchor="middle">编译错误</text><circle cx="240" cy="88" r="12" fill="#fca5a5"/><text x="218" y="130" font-size="13">缺方法拦截</text><line x1="152" y1="88" x2="226" y2="88" stroke="#dc2626"/><polygon points="226,83 238,88 226,93" fill="#dc2626"/></svg>
- title: 组合成大接口
  desc: io.Reader 与 io.Writer 组合出 ReadWriter
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="60" width="80" height="40" rx="6" fill="#ccfbf1" stroke="#14b8a6"/><text x="70" y="86" font-size="13" text-anchor="middle">Reader</text><rect x="30" y="110" width="80" height="40" rx="6" fill="#e0f2fe" stroke="#0284c7"/><text x="70" y="136" font-size="13" text-anchor="middle">Writer</text><rect x="180" y="78" width="110" height="44" rx="6" fill="#d9f99d" stroke="#65a30d"/><text x="235" y="104" font-size="13" text-anchor="middle">ReadWriter</text><line x1="112" y1="80" x2="178" y2="94" stroke="#65a30d"/><line x1="112" y1="130" x2="178" y2="110" stroke="#65a30d"/></svg>
- title: nil 陷阱
  desc: 接口值由类型与数据组成，两格全空才等于 nil
  svg: |-
    <svg viewBox="0 0 320 180" xmlns="http://www.w3.org/2000/svg"><rect x="70" y="56" width="80" height="56" rx="6" fill="#f1f5f9" stroke="#64748b"/><text x="110" y="80" font-size="13" text-anchor="middle">类型格</text><text x="110" y="100" font-size="13" text-anchor="middle">非空</text><rect x="180" y="56" width="80" height="56" rx="6" fill="#f1f5f9" stroke="#64748b"/><text x="220" y="80" font-size="13" text-anchor="middle">数据格</text><text x="220" y="100" font-size="13" text-anchor="middle">nil</text><text x="160" y="150" font-size="13" text-anchor="middle">整体不等于 nil</text></svg>
```

## 正文讲解

为什么 `fmt.Fprintf` 既能写文件又能写 HTTP 响应？因为文件类型和 `http.ResponseWriter` 都满足同一个接口 `io.Writer`——它只要求一个方法 `Write(p []byte) (n int, err error)`。Go 的接口（interface）是结构化的：类型不需要声明"我实现了某接口"，只要方法集合覆盖接口要求，就自动可赋值（隐式实现）。这带来一个工程文化：先有实现、后有抽象，接口通常在消费方定义，小而精确；需要更多能力时用组合而不是继承，`io.ReadWriter` 就是 Reader 与 Writer 的拼装。规则中藏着一个新手必踩的坑——方法集。以值接收者定义的方法，值和指针都拥有；以指针接收者定义的方法，只有指针类型拥有。于是把 `T` 的值塞进一个要求指针方法的接口变量会直接编译错误，而把 `&T{}` 塞进去就没事。另一个经典陷阱是 nil 接口：接口值内部有类型与数据两个格子，某类型返回了类型信息为具体类型、数据为 nil 的 error，调用方 `if err != nil` 依然成立（因为类型格非空），走进错误分支后解引用才崩溃。"返回 error 时必须显式返回字面 nil"因此成为铁律。理解这两格模型，就理解了 Go 接口既静态又灵活的全部行为（error 本身正是这种单方法接口的最佳范本，见错误处理知识点）。

```quiz
- type: single
  question: 在 Go 中，一个自定义类型如何才算实现了某个接口？
  options:
    - 在类型定义处用 implements 关键字显式声明
    - 该类型的方法集合覆盖接口声明的全部方法即可，无需任何声明
    - 必须继承自实现了该接口的基类
    - 需要在包级别注册该类型与接口的映射关系
  answer: 1
  explain: |-
    选项 0 错误：Go 没有 implements 关键字，这恰是与许多主流语言最直观的差异。
    选项 1 正确：结构化类型的隐式实现，编译器在接口赋值处静态检查方法集，覆盖即满足。
    选项 2 错误：Go 没有类继承，复用靠组合与嵌入。
    选项 3 错误：不存在任何注册机制，实现关系完全由方法集在编译期推导。
- type: scenario
  scenario: |-
    团队定义了接口 type Store interface 与方法 Put()，其中 Put 以指针接收者定义在类型 FileStore 上。
    某同事写出 var s Store = FileStore{}，希望以值方式使用。
  question: 这行代码的结果与正确理解是？
  options:
    - 正常编译运行，值类型自动拥有全部方法
    - 编译错误，因为 T 的值类型方法集不含指针接收者的 Put，改为取地址赋值即可通过
    - 编译通过但运行时 panic，因为值接收者缺方法
    - 编译器自动把值转换为指针并调用成功
  answer: 1
  explain: |-
    选项 0 错误：方法集规则明确，值类型只有值接收者方法，不会自动获得指针方法。
    选项 1 正确：接口赋值按接收者的方法集静态检查，用 FileStore{} 值填接口缺少 Put；写成 &FileStore{} 后指针方法集包含全部方法，编译通过。
    选项 2 错误：这是编译期检查，根本不会生成可运行程序，谈不上运行时 panic。
    选项 3 错误：编译器不会隐式取地址来完成接口满足性检查，规则必须显式遵守。
- type: code
  question: 用 JS 模拟 Go 的接口满足性检查。typeDef 形如 {valueMethods, pointerMethods} 两个字符串数组，分别是以值接收者与指针接收者定义的方法。asPointer 为 true 表示用该类型的指针赋值接口（方法集为两者并集），为 false 表示用值赋值（仅 valueMethods）。iface 为接口要求的方法名数组。实现 satisfies，返回布尔值。
  entry: satisfies
  starter: |-
    function satisfies(typeDef, asPointer, iface) {
      // 请实现
    }
  tests:
    - input: [{"valueMethods":["Read"],"pointerMethods":["Close"]}, false, ["Read"]]
      expect: true
      name: 值赋值满足只含值方法的接口
    - input: [{"valueMethods":["Read"],"pointerMethods":["Close"]}, false, ["Close"]]
      expect: false
      name: 值赋值缺少指针方法编译失败
    - input: [{"valueMethods":["Read"],"pointerMethods":["Close"]}, true, ["Read","Close"]]
      expect: true
      name: 指针赋值拥有全部方法
  solution: |-
    function satisfies(typeDef, asPointer, iface) {
      const set = asPointer
        ? typeDef.valueMethods.concat(typeDef.pointerMethods)
        : typeDef.valueMethods;
      for (const m of iface) {
        if (set.indexOf(m) === -1) {
          return false;
        }
      }
      return true;
    }
  hint: 先根据 asPointer 拼出方法集数组，再逐一检查接口要求的每个方法是否都在集合内
```
