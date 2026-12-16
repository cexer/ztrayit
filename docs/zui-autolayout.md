# zui-autolayout

直接打开 examples/autolayout/index.html。拖动宽度，点击原生或 ZUI 按钮，在输入框中键入文字。页面使用本地 Riot runtime 和预编译示例，无需服务器、网络或构建。正式应用现有页面没有改为自动布局。

## 声明

直属子控件只用 name。它在每个容器内唯一，允许多个容器都用 left、right。id 仍可供 label、测试等使用，布局不读 id。VFL 使用上游语法，符号名称要符合其语法。每个容器只选一种声明方式。容器必须由外部给出可测宽高。

```html
<zui-autolayout style="width:410px;height:40px" layout="H:|[a]|;V:|[a]|">
  <input name="a">
</zui-autolayout>

<zui-autolayout style="width:410px;height:40px">
  <script language="vfl">
    H:|[left]-10-[right(==left)]|
    V:|[left]|
    V:|[right]|
  </script>
  <zui-button name="left" label="确定"></zui-button>
  <zui-input name="right"></zui-input>
</zui-autolayout>

<zui-autolayout style="width:610px;height:40px">
  <script language="vfl"></script>
  H:|[left]-10-[right(==left)]|
  V:|[left]|
  V:|[right]|
  <div name="left">左</div>
  <div name="right">右</div>
</zui-autolayout>
```

在 .riot 父组件中可同时保留正常的脚本。运行时 Worker 与 tools/build-ui.cjs 使用 zui-loader.js 导出的同一 prepareVfl。它只在布局标签内把上述 VFL 数据变为隐藏的编码属性，普通脚本不参与转换，VFL 不作为 JS 执行。空脚本后的声明从 H 或 V 行开始，截止到下一个标签。动态布局请绑定 layout 属性。含该标签的组件使用独立 vfl-1 编译键。无需修改 Riot 编译器。

## 运行机制

官方 [Lume AutoLayout](https://github.com/lume/autolayout) 0.10.2 的 VisualFormat.parse 开启 extended，View 通过 @lume/kiwi 0.4.4 求解。首次挂载按需加载 bin/ui/zlibs/autolayout/solver.js，同一文档共享加载结果。正式入口相对 zui-loader.js 定位，独立页面可像示例一样设置 window.ZuiAutoLayoutURL 指向本地副本。两份许可证在求解器同目录。npm run build:autolayout 从锁定版本重新打包求解器和示例。运行时不加载 npm 工具。

原生节点取 name 属性。Riot 子组件通过公开 install 和生命周期钩子在 WeakMap 登记宿主，再取 props.name。只在当前容器的直接子节点中查找。display:contents 宿主要求一个实际子盒，绝对定位该盒，保留原事件和 DOM 身份。不要将一个无盒且有多个并列根节点的控件当单个矩形，必要时加命名的盒子包裹。

每个实例独立缓存模型。声明或名称到实际节点的映射改变时重建，纯尺寸变化沿用 View.setSize。尺寸、声明、映射都没变则不回写或重复派发。ResizeObserver 和 MutationObserver 合并到动画帧，宿主 relayout() 可请求检查。卸载断开观察器并恢复定位样式。布局成功派发 zui-layout，错误写入 data-layout-error 并派发 zui-layout-error，detail.message 可读。缺名、重名、引用不存在的控件和非法语法均可观察。扩展 VFL 的等距和百分比间距使用上游虚拟子视图，其余未知名称仍报错。

## 验证与旧实验

node tests/autolayout.cjs 验证示例和正式入口模拟、实际内层控件矩形和事件、动态尺寸、实例隔离、求解器复用、错误和卸载。npm test 包含此项。当前运行时清单为 40 个库组件加 app-main。旧 40 项首次导入新组件会发生增量编译。固定实验的摘要和原始样本不改，tests/module40-mock.cjs 只重放原集合；真实固定快照实验需要对应的 10dabf3 源码。不要将旧的全命中时序当作当前 41 项的实测。
