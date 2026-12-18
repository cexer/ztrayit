# WKE 的 ZionJS

ZTrayIt 通过 ZionJS 创建窗口，用 XML 声明控件。框架随附 jQuery 3.7.1，应用脚本直接使用 [ZUI、ZI18N 和 jQuery 插件](https://cexer.github.io/zionjs/zh/javascript.html)。

## 从声明到页面

- bin/ui/app.xml 的唯一根组件是 `<window>`。页面以 `<panel id="activewin">` 声明，只有 `<tab target="activewin">` 指向它。面板无需反向绑定。
- 窗口内部由 `vlayout` 排列标题栏和无边框内容区。应用的 `vlayout` 在内容区内排列标签栏、主面板和状态栏。主面板使用 `border="true"` 取得当前主题的标签页边框。
- `window.zut` 先声明私有 `titlebar`，再声明窗口。共用菜单浮层由 `menubox.zut` 定义，编辑菜单由 `editbox.zut` 声明，右键打开时按只读状态和选区更新。
- 窗口直接包含 `<style src="style.css"/>` 和两个 `<script src="…"/>`。框架先加载，随后依次运行 app.js 和 view.js。
- bin/zionjs/components/groupbox/ 下的 groupbox.zut 对应 groupbox。全局选项和配置复选框都用 name 绑定各自业务字段。
- ZTrayIt 1.0.0.4 使用 [ZionJS 1.0.0.18](https://github.com/cexer/zionjs)。参阅[XML 与模板语法](https://cexer.github.io/zionjs/zh/templates.html)。
- src/ui/zion_host.cpp 使用 zionjsCreateWindow 加载 ui/app.xml，接收 onWebCall 并通过 zionjsPostToWeb 投递事件。托盘消息循环继续由应用驱动，窗口关闭时隐藏，退出时调用 zionjsDestroyWindow。
- ZionJS 用 compiler.lua 和 LuaJIT 展开模板。ui.js 提供挂载和事件能力，components 目录下的 ZUT 与 JS 实现控件交互，view.js 绑定业务数据，app.js 处理领域操作。

## 切页与数据刷新

`$tabstrip("#tabs").bind` 优先创建当前页，随后分批准备隐藏页。提前点击的页签会立即准备。用 `onPrepare(name, panel)` 绑定首次创建的控件，切页时调用 `tabs.select(name)`，刷新需要更新的数据后执行 `ZUI.layout()`。

五个面板保留各自的节点和编辑状态。用 `zapp.activeTab()` 判断当前页。窗口、托盘和配置列表在激活时查询，日志自动刷新只在日志页运行。查询页面内控件时限定面板范围。

## 布局和控件选择

通过 hlayout、vlayout 描述横向和纵向分配。横排读取 width，竖排读取 height。默认填满剩余空间，省略 fill，按内容取尺寸时显式写 auto。32 是 32px，百分比要写 32%。flow="row" 用于单行，flow="wrap" 允许换行。share="label" 在同一组内按当前字体和译文共享标签宽度。主题切换时重测，不在业务声明中列举各个主题的尺寸。

```xml
<hlayout flow="row" spacing="5">
  <static for="language" label="label.language" width="auto" share="label" />
  <dropbox id="language" />
</hlayout>
```

listbox 用于单列配置选择。gridbox 有列头、列宽和多列数据，用于托管窗口、活动窗口和系统托盘图标。

每个 gridbox 通过自己的 column 声明字段、标题、宽度、图标及行内按钮。组件根据列生成表头、单元格和空态行。item 放在所属 listbox 内。下拉选项由 dropbox 按数据生成。

菜单写在对应的表格或列表里。用 visible="eval:data.hasProfile" 和 checked="eval:data.showTray" 等条件按记录更新菜单。每次打开菜单时 this 指向当前按钮，data 来自右键所在行。复杂条件可用 [call: 与标签局部脚本](https://cexer.github.io/zionjs/zh/menuitem.html)。业务层提供记录与命令处理函数，组件处理弹出位置、勾选、分隔线和关闭。菜单、行、空态、选项的原型在各自控件内部维护。

### 表格列宽

在 gridbox 上声明 resizable="true" 和 preferences 键。表头分界左右 5px 接受主键拖动，拖动过程不写配置，松开一次提交一份列宽。Escape、失焦和切页取消。前列改变宽度时末列补偿，最小宽度 60px，空间不足时保留横向滚动。表格变宽时末列补满，前列保持原值。列宽与配置页分栏值一起保存。

## AutoLayout

布局由标签唯一指定。autolayout 使用 layout 属性或内部 script language="vfl" 定义约束，间距只在 VFL 中声明，例如 H:|[left]-5-[right]|。不要写 spacing 或 fallback。引用同一容器直接子项的 name。缺少求解器、无效约束或子项未被约束时直接报错。纯横竖布局的文档不加载求解器。

全局选项页的左右栏使用宽度比 1.8169（约 64.5 : 35.5），5px 间距单独列在 VFL 中。首次选中页面时建立求解模型，返回该页时复用已有面板和模型。

测试探针中的 layoutStats.totalMs 累计每次 solve 函数内的经过时间，包括首次解析、建模、尺寸读取、求解和样式写入。它不包含外部脚本加载、子控件后续排版或屏幕呈现。部分旧内核只提供毫秒时钟，单次结果可能为零。

## 缓存与样式

生成文档统一缓存到 bin/ui/app.html。宿主对 XML、组件模板、Lua 引擎和输出内容计算 SHA-256。命中时跳过 LuaJIT 渲染，仍会读取和检查组件文件。修改源文件、损坏或移走缓存后会重新生成。生成物忽略入库，不能代替源文件。写入失败时 WKE 仍可从内存启动。

缓存保留 CSS 和 JS 引用。原生桥令牌、当前窗口和个人配置不落入缓存。WKE 加载前再内联资源，因此改 JS 和 CSS 无须清缓存。直接双击 HTML 只能查看静态部分，实时业务数据需要宿主。

bin/zionjs/layout.js 负责布局，bin/zionjs/ui.css 只提供文档基础。组件结构样式与主题覆盖样式由 ZUT 显式引用。主题列表只枚举 zionjs/themes/ 下的公共 CSS。style.css 只保留业务状态色。

## 组件示例

在 `bin/ui/components/note.zut` 中添加应用自己的定义。业务 XML 使用无前缀标签，框架内部的模板标识和 CSS 类名仍可包含 `zui-`。

ZUT 以 XML 为外壳，`<zui>` 直属的 `<template>` 和 `<script>` 正文直接按原文读取，无需 CDATA。多个模板并列声明。`app.xml` 和默认实例仍使用标准 XML 转义。

```xml
<?xml version="1.0" encoding="UTF-8"?>
<zui>
  <template name="note">
    <div @{attributes}>
      <b if="?{title}">#{title}</b>
      {{ children() }}
    </div>
  </template>
</zui>
```

在 app.xml 中引用它。

```xml
<note class="hint" title="示例"><pushbutton label="button.refresh"/></note>
```

按钮的 label 在挂载时翻译，业务事件由 view.js 绑定。模板使用 #{expr} 转义输出，?{expr} 可省略属性，if="?{expr}" 包含或跳过元素，@{name} 引用模板，{{ ... }} 和 {% ... %} 均执行 Lua。children() 按原顺序展开文字和控件，text() 读取直接文本。

模板可用 {{ slot("tabs") }} 定义输出位置，{{ place("tabs","once",function() }}...{{ end) }} 向其中追加内容。同一槽的非空标识只输出一次。

模板和脚本只允许受信任的本地开发资源。模板可生成 HTML，不能作为不可信代码沙箱。限制包括最大 64 层、4 MiB 输出计数和指令钩子。缺少模板、递归超限或语法错误会记录错误并终止文档构造。

## 验证和分支边界

npm test 运行领域测试、C++ 模板用例和 WKE DLL 模拟数据回归。tests/wke-native.py --sha <Release 程序 SHA256> 直接启动 bin/ztrayit.exe，使用现有 bin/ui、bin/log 和 bin/settings，会实际切换选项、调整窗口并正常退出。只向自己启动的进程发窗口消息，测试报告和截图复用 tmp/wke-native。当前验证范围为 WKE。

## 消息与重绘

TrayItApp 保留自己的 GetMessage 循环，负责托盘、扫描、热键和退出。窗口隐藏后进程仍驻留。ZionJS 的 wkeOnRepaintRequested 回调通过 InvalidateRect 请求绘制，原生事件由窗口私有消息唤醒，WM_PAINT 中普通窗口复制脏区，XP 圆角窗口使用 UpdateLayeredWindow 提交带 Alpha 的位图。因此显示更新不依赖宿主调用 zionjsRunLoop。必须派发当前线程全部窗口的消息，不能只筛选主 HWND。
