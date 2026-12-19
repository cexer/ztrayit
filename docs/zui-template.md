# ZTrayIt UI 开发指南：模板、主题与业务接入

本指南面向修改 ZTrayIt 界面的开发者，按“由概念到实例、由框架到细节、由简单到深入”的顺序说明四件事：ZTrayIt 如何使用 ZionJS 分层、怎样编写模板、怎样适配主题、业务层如何消费组件与宿主能力。框架的完整中英文参考在 [ZionJS 手册](https://cexer.github.io/zionjs/zh/)，本文只记录 ZTrayIt 的固定约定和业务 API。

## 1. 概念与分层

ZTrayIt 的界面不是单层页面，而是五层明确分工的协作：

| 层 | 文件/位置 | 负责 | 不负责 |
| --- | --- | --- | --- |
| **原生宿主** | `src/trayit_app.cpp`、`src/ui/web_ui.cpp`、`src/ui/zion_host.cpp` | 托盘、扫描器、全局钩子、配置/Profile、消息循环、`onWebCall` 业务命令与 `zionjsPostToWeb` 推送 | DOM、模板、布局 |
| **ZionJS 运行时** | `bin/zionjs/` + `bin/ui/app.html` 缓存 | 窗口与 WKE 视图、LuaJIT 模板编译与缓存、语言服务、事件队列 | 业务规则 |
| **声明式视图** | `bin/ui/app.xml`、`bin/ui/components/*.zut`、`bin/zionjs/components/**` | 用 XML 描述页面结构；ZUT 把组件标签编译为 HTML/CSS/JS | 业务状态、原生调用 |
| **业务领域层** | `bin/ui/app.js`（导出 `window.zapp`） | 保存业务数据（`BOOT`/窗口/Profile/日志/主题列表）、调用原生、维护选中与草稿、发出领域事件 | DOM 读写、组件实例细节 |
| **表现层** | `bin/ui/view.js` | 订阅 `zapp` 事件，操作组件实例/DOM、切页、表单与列表渲染、主题/语言切换 | 直接调用原生命令（统一经 `zapp.call`） |

**一次页面启动的数据流：**

1. `view.js` 在 `ZionJS.ready(start)` 中调用 `zapp.initialize()`。
2. `app.js` 通过 `zapp.call("getBootstrap")` 读取启动数据，在 `applyBootstrap()` 里依次发出 `i18n` / `theme` / `options` / `runtime` / `about` 领域事件。
3. `view.js` 已提前 `subscribe` 这些事件，于是应用主题、渲染选项页、初始化页签控制器并执行首次 `ZUI.layout()`；最后调用 `ZionJS.call("appReady")` 通知宿主界面已就绪。
4. 用户操作 → 组件事件/回调 → `view.js` 调用 `zapp` 方法 → `app.js` 更新数据、调用原生并 `emitD(...)` → `view.js` 局部更新。切页时才准备对应面板；隐藏页和草稿状态保留。

**术语：** *模板* 是 ZUT 里的 HTML 生成规则；*组件类型* 是 `ZUI.component(name, definition)` 注册的行为；*实例* 是 XML 中的一个标签；*领域事件* 是 `app.js` 内部的 `emitD`/`subscribe` 通道（与 DOM 事件、`ZionJS.call` 宿主桥分开）；*业务命令* 是 `window.callNative`/`ZionJS.call` 发起的同步原生调用。

## 2. 模板编写：从最小实例到机制

### 2.1 最小实例

`bin/ui/components/note.zut` 定义一个新组件，业务 XML 用同名标签引用它：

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

```xml
<note class="hint" title="示例"><pushbutton label="button.refresh"/></note>
```

规则：`<zui>` 直属的 `<template>`/`<script>` 正文按**原文**读取，无需 CDATA；`#{expr}` 转义输出；`?{expr}` 整值省略属性；`if="?{expr}"` 决定整个元素；`@{attributes}` 转发通用属性；`@{root}` 标记事件/实例/动态绑定所在的元素；`{{ children() }}` 按原顺序展开文字与子控件，`text()` 只取直接文本；`{{ ... }}` 与 `{% ... %}` 等价执行 Lua 语句。

### 2.2 四个阶段的规则

| 阶段 | 语法/机制 | 作用 | 边界 |
| --- | --- | --- | --- |
| **文件结构** | `<template name="x">`、`<script for="x" src="x.js"/>`、`style/@src` | 模板名与标签对应；脚本、样式相对 ZUT 解析 | 模板正文原文读取；外部脚本/样式用 XML 语法；应用 XML 仍是标准 XML（比较符用 `&amp;&amp;`/`&lt;` 或 CDATA） |
| **编译期（Lua）** | `#{ }`、`?{ }`、`if`、`@{name}`、Lua 循环/局部变量 | 一次性决定结构、文本、循环、片段复用 | 生成 HTML 不会再次编译；表达式输出不二次求值 |
| **组合** | 原生 HTML + 组件标签、嵌套组件、`children="item:menuitem"`、`override="true"` | 原生标签保持语义；子标签映射局限于直接父组件；`override` 替换原生标签/<html:tag> 跳过覆盖 | 编译器先登记全部模板再解析嵌套；循环引用报错 |
| **运行时决定** | `@{root}` + `disabled="eval:..."`/`visible="call:..."`/`checked="attr:..."` | 编译器把值存为 `*-if` 绑定，组件在需要时用 `ZUI.resolve(dom, name, data, fallback)` 求值 | 仅写属性不会自动生效；`eval:` 用可信 JS，`call:` 只写函数名（局部内嵌 scope 优先，不重试全局） |

完整语法、逐步教程与可运行示例见 [ZionJS 模板编写](https://cexer.github.io/zionjs/zh/templates.html)、[动态属性与绑定](https://cexer.github.io/zionjs/zh/bindings.html) 与 [组件参考](https://cexer.github.io/zionjs/zh/window.html)。

### 2.3 ZTrayIt 的 app.xml 约定

- `bin/ui/app.xml` 唯一根节点是 `<window>`；窗口内用 `vlayout` 排列 `tabstrip`、主 `panel` 与状态栏。主面板使用 `border="true"` 取得当前主题的标签页边框。
- 页签：`<tab title="tab.options" target="options"/>` 只负责声明目标；面板以 `<panel id="options">` 声明，无需反向绑定。已有 `tablayout` 中五个面板分别是 options/windows/activewin/profiles/logs。
- 表格：`gridbox` + `column`（`field`/`title`/`width`/`image`）绑定数据；`menubox` 中的 `item`/`separator` 组成右键菜单；动态菜单用 `visible="eval:data.hasProfile"`、`checked="eval:data.showTray"`，复杂条件用 `call:` 与直属内嵌脚本。
- 分组与对齐：`groupbox` 用 `label` 翻译键；`tilelayout` 做选项网格；`hlayout`/`vlayout` 显式声明横向/纵向；`share="label"` 让同组标签按当前语言与字体测宽对齐；`autolayout` 只用于确实跨控件的约束（全局页左右栏），纯横竖区域不加载求解器。
- 样式：`bin/ui/style.css` 只保留业务状态色；`window` 加载框架 CSS 后，各组件 ZUT 显式声明基础样式与主题覆盖。`app.xml` 中的 `<style src="style.css"/>`、`<script src="app.js"/>`、`<script src="view.js"/>` 顺序固定：样式入文档头，业务脚本在框架代码之后依次执行。
- 限制：模板只允许可信本地开发资源，不是沙箱；最大 64 层、4 MiB 输出计数与指令钩子；缺少模板、递归超限或语法错误会记录错误并终止文档构造。

## 3. 主题适配：三层样式模型与自定义主题

### 3.1 概念：谁决定什么

| 层 | 文件 | 职责 |
| --- | --- | --- |
| 重置与布局 | `bin/zionjs/ui.css`、`layout.js` | 盒模型、基础字体、隐藏与布局类 |
| 组件基础样式 | `bin/zionjs/components/**/*.css` | 结构、交互状态、各主题共用几何 |
| 主题公共样式 | `bin/zionjs/themes/*.css`（内置 win98/winxp/modern） | 文档配色、字体、滚动条；主题名 = `<name>.css` 主体 |
| 组件主题覆盖 | `*.<theme>.css` 与 ZUT 中的 `<style theme="...">` | 某组件在某主题下的皮肤（立体边、页签衔接等） |
| 应用样式 | `bin/ui/style.css` | 业务状态色与少量应用强调，不写组件定位补丁 |

级联顺序：重置 → 组件基础 → 主题公共 → 当前主题的组件覆盖 → 应用样式；同等优先级后者胜。主题切换由 `body.<theme>` 类驱动，模板不按主题名分支。

### 3.2 组件资源声明

在组件的 ZUT 根节点、模板之前显式声明全部外部样式（不会自动推断文件名）：

```xml
<style for="gridbox" src="gridbox.css"/>
<style for="gridbox" theme="win98" src="gridbox.win98.css"/>
<style for="gridbox" theme="winxp" src="gridbox.winxp.css"/>
<style for="gridbox" theme="modern" src="gridbox.modern.css"/>
```

- 省略 `theme` 对所有主题生效；路径相对声明它的 ZUT 且不得越出 `components/`。
- 多个实例按（路径, 主题）去重；编译器收集默认实例与懒加载面板的依赖；宿主按当前主题合并样式送入 WKE。
- 选择稳定的 `.zui-*` 类名，不用裸标签或翻译文案定位；业务高亮放应用样式，例如托管行 `.managed`，按钮排列用 `hlayout` 声明，不要写进框架 CSS。

### 3.3 新建主题

1. 在 `bin/zionjs/themes/` 新建 `ink.css`，定义文档级规则：

```css
body.ink {
  background: #eef7f5;
  color: #153d38;
  font: 13px/1.4 "Segoe UI", sans-serif;
}
```

2. 如需组件覆盖，在对应组件的 ZUT 里声明并保存同名覆盖文件，例如 `components/pushbutton/pushbutton.zut`：

```xml
<style for="pushbutton" theme="ink" src="pushbutton.ink.css"/>
```

```css
.zui-pushbutton.primary {
  background: #12584f;
  color: white;
  border: 1px solid #09423b;
}
.zui-pushbutton.primary:hover {
  background: #197265;
}
```

只放 `ink.css` 不会加载按钮覆盖；组件 CSS 必须随 ZUT 一起交付。

### 3.4 运行时切换与验证

- 宿主启动时枚举 `zionjs/themes/` 下的公共 CSS 作为可选主题，名称只允许 `[A-Za-z0-9_-]+`（`win98`、`winxp`、`modern` 为内置）；新增文件后重启生效。组件样式与 ZUT 放在组件目录，不进入主题下拉列表。
- `ZUI.theme()` 读当前名称，`ZUI.theme("ink")` 切换；宿主一次读齐公共主题文件与匹配的组件覆盖后才整体替换并 `ZUI.layout()`，加载失败会抛错并保留原主题。ZTrayIt 的 `view.js` 在切换失败时回退到上一主题并 `status(message.load-failed)`。
- 命中 HTML 缓存时重新打开窗口仍读取外部 CSS，所以改 CSS 不需要清缓存；修改模板/XML 才需要重新编译缓存。
- 验证清单：Win98/XP/Modern 三主题下检查 hover、focus、disabled、长文案、缩放、页签与面板衔接、配置页滚动与 footer；切换主题后编辑草稿与页签状态不丢失。完整级联与 WKE 细节见 [ZionJS 主题与适配](https://cexer.github.io/zionjs/zh/themes.html)。

## 4. 业务消费：app.js、view.js 与组件/宿主

### 4.1 三层接线规则

| 层 | 可以做 | 不可以做 |
| --- | --- | --- |
| `app.js`（领域） | 维护 `BOOT`/窗口/Profile/日志/主题状态；调用 `ZionJS.call` 原生命令；`emitD` 发领域事件；导出 `window.zapp` | 读写 DOM、创建组件实例、直接操作 `$`/`window` UI |
| `view.js`（表现） | `subscribe` 领域事件；操作 `ZUI`/组件实例；绑定 DOM 事件；切页与首次渲染；调用 `zapp.*` 业务方法 | 直接写原生协议 JSON（统一走 `zapp.call`） |
| 组件作者 | 提供 `mount`/`update`/`unmount` 与公开 API；用 `ZUI.notify`/回调通知业务 | 直接依赖 ZTrayIt 业务字段或宿主 |

**领域事件（`zapp.subscribe(event, fn)` 返回取消函数）：**

| 事件 | 发出时机 | 数据/用途 |
| --- | --- | --- |
| `i18n` | 启动/bootstrap 或语言切换后 | 视图重新应用 `ZI18N.apply`、刷新页签译文与当前表单 |
| `theme` | 启动/bootstrap 或主题改变后 | 应用 `ZUI.theme`、重新布局 |
| `options` / `runtime` / `about` | 启动/bootstrap 或选项更新 | 渲染全局页各分区 |
| `windows` / `shell` | 刷新托管窗口/通知区图标后 | 仅在 windows 页刷新对应表格 |
| `activewin` | 刷新活动窗口后 | 刷新活动窗口表 |
| `windowsChanged` | 宿主推送窗口变化 | 视图防抖刷新当前相关页 |
| `profiles` / `profile` / `form` / `editor` | Profile 列表/草稿/编辑器显隐变化 | 更新列表、表单、保存/还原/删除按钮状态 |
| `logs` | 刷新日志 | 日志页更新（仅日志页自动刷新） |
| `finderPick` / `navigate` | Finder 选中窗口 / 宿主要求切换页签或 Profile | 切换页面或带入草稿 |
| `status` | 业务保存/失败提示 | 状态栏文字 |

**宿主 → 页面事件（`ZionJS.on`）：** `onNewProfileFromWindow`（新配置草稿导航）、`onLangChanged`（宿主切换语言，应用 bootstrap 后 emit `i18n`）、`onSwitchPage` / `onProfileChanged` / `onWindowsChanged` 等由宿主 `zionjsPostToWeb` 推送；页面通过 `view.js` 的事件订阅更新，不轮询。

### 4.2 组件的典型消费方式

- 页签与懒加载：`var tabs = $("#tabs").tabstrip.bind(page, ZT, show, {onPrepare: prepare});`。`onPrepare(name)` 只在面板首次准备时执行；`show(name)` 记录 `zapp.setActiveTab(name)`、`tabs.select(name)`，按当前页刷新数据后 `ZUI.layout()`；隐藏页保留节点与编辑状态。
- 表格：`$gridbox("#managed").rows(records, {widths, onColumnResize, selectable, command, choose, decorate, selected})`；行内按钮通过 `command(action, record, checked)` 回调，右键菜单通过 `choose(action, record)`；列宽保存用 `zapp.setUiPrefs`。
- 列表/下拉/滑块：`$listbox("#profile-list").rows(...)`、`$dropbox("#language").options(items, current, onChange)`、`$slider("#x").value(...)`/`$(...).tie(...)`。
- 消息框：`$("#overlay").messagebox`（或 `$messagebox()`）的 `show(text, cb)`/`dismiss()`；回调返回 `accept`/`cancel`/`dismiss` 或自定义 command。
- 窗口/配置：`zapp.restoreWindow(hwnd)`、`zapp.saveProfile(data)`、`zapp.deleteProfile(name)`、`zapp.revertProfile()`、`zapp.setShellIconHidden(key, hidden)`、`zapp.contextMenuAction(item)`。
- 状态归属与清理：页面级监听和订阅只注册一次（`view.js` 初始化）；定时器/防抖在切页或关闭时停止；`zapp.subscribe` 返回的取消函数在卸载时调用；组件实例监听用命名空间（如 `.flag`）并在 `unmount` 解绑；不要在 `mount` 中保存跨实例共享状态（放 `ZUI.<name>` 或 `zapp`）。

### 4.3 宿主桥协议（ZTrayIt 使用的命令）

`zapp.call(name, args)` 即 `ZionJS.call` 同步调用；原生在 `WebUi::_dispatchNativeCommand` 中分发并返回 JSON。当前页面使用的命令：

| 类别 | 命令名 | 说明 |
| --- | --- | --- |
| 启动/设置 | `getBootstrap`、`setOptions`、`setLanguage`、`setLogLevel`、`setUiPrefs`、`exportSettings`、`uninstall` | 读取启动数据、写全局选项/语言/日志级别、保存 UI 偏好与导出/卸载 |
| Profile | `getProfiles`、`saveProfile`、`deleteProfile`、`toggleProfile`、`openProfile`、`manageWindow` | Profile 列表与编辑、右键菜单/活动窗口新建配置 |
| 窗口 | `getManagedWindows`、`getActiveWindows`、`restoreWindow`、`windowAction`、`setFinderMode`、`chooseIconFile`、`getShellIcons`、`setShellIconHidden` | 托管/活动窗口、窗口动作、Finder、图标选择、Shell 图标 |
| 日志/杂项 | `getLogs`、`openLogFolder`、`openUrl`、`appReady`、`probeResult` | 日志、打开目录/链接、就绪握手、开发探针 |

新增业务命令时：在 `web_ui.cpp` 的 `_dispatchNativeCommand` 注册并写清参数/返回 JSON，在 `app.js` 封装成 `zapp` 方法（页面不直接拼协议），在 `view.js` 订阅/调用；需要宿主主动推送时由 `zionjsPostToWeb` 发送事件并在页面 `ZionJS.on` 注册监听。完整 C 侧函数见 `bin/docs/wke-compatibility.md` 与 [ZionJS C 接口参考](https://cexer.github.io/zionjs/zh/api.html)。

### 4.4 `window.zapp` 业务 API 参考

`app.js` 是唯一导出 `window.zapp` 的领域模块；`view.js` 与调试探针只通过它访问业务。下表按用途列出公开成员（`call(name,args)` 为底层原生调用，其他方法均不应绕过）：

| 成员 | 签名 | 说明 |
| --- | --- | --- |
| `initialize()` | `() => void` | 调用 `getBootstrap`，写入 `BOOT`，`applyBootstrap` 发出初始 `i18n/theme/options/runtime/about` 事件 |
| `boot()` | `() => object` | 最新 bootstrap 数据（`options`、`languages`、`language`、`logLevels`、`uiPrefs`、`themes`、`version`、`appIcon` 等） |
| `call(name,args)` | `(string, object) => any` | 同步调用原生命令（`ZionJS.call`） |
| `subscribe(evt, cb)` | `(string, fn) => () => void` | 订阅领域事件，返回取消函数；错误被收集到 `window.__subErrors` |
| `activeTab()` / `setActiveTab(name)` | `() => string` / `(string) => void` | 当前页签（`options`/`windows`/`activewin`/`profiles`/`logs`） |
| `windows()` / `activeWindows()` / `profiles()` / `shellIcons()` / `shellEnabled()` | `() => array/boolean` | 最近一次刷新的领域数据（只读视图） |
| `refreshWindows()` / `refreshActiveWindows()` / `refreshProfiles(keepSelection)` / `refreshLogs()` / `refreshShellOnly()` | `(…) => void` | 重新查询原生并发出对应事件 |
| `findProfile(name)` / `selectProfile(name, keepForm)` / `setSelProfile(name)` / `selProfile()` | Profile 选择 | 切换选中项、加载编辑器草稿并发出 `profile`/`editor` 事件 |
| `showEditor(show)` / `snapshotForm()` / `updateEditorButtons()` | 编辑器状态 | 显示/隐藏编辑器、记录草稿快照、发出 `form` 事件刷新按钮 |
| `saveProfile(data)` / `revertProfile()` / `deleteProfile(name)` / `deleteProfileByName(name)` | Profile 写入 | 校验并调用原生保存/还原/删除，刷新列表并恢复选中 |
| `contextMenuAction(item)` | `(object) => void` | 处理表格/托盘右键菜单动作（restore/hide/close/toggle 等） |
| `setUiPrefs(prefs)` | `(object) => any` | 保存列宽、分栏等界面偏好并回写 `BOOT.uiPrefs` |
| `setShellIconHidden(iconKey, hidden)` | `(string, boolean) => void` | 切换 Shell 图标隐藏并刷新 |
| `restoreWindow(hwnd)` | `(hwnd) => void` | 恢复托管窗口并刷新 |
| `logs(count)` | `(number) => {lines,text,minLevel,logFilePath}` | 读取最近日志 |
| `startStopLogTimer(enabled)` | `(boolean) => void` | 日志页自动刷新定时器 |
| `onLanguageChange(language)` / `onLogLevelChange(level)` / `onOptionChanged(change, scanIntervalMs?)` | UI 设置写回 | 调原生并刷新/提示，发出领域事件 |
| `onRepoLinkClick(href)` / `onExportSettings()` / `onUninstall()` | 外部动作 | 打开链接、导出设置、卸载流程 |
| `renderRuntimeSelects()` / `renderAbout()` | UI 数据 | 由 `view.js` 在订阅后渲染运行时与关于区所需数据 |
| `logLineClass(line)` | `(string) => string` | 日志行级别样式类 |
| `formSnapshot()` / `setFormSnapshot(value)` | 草稿比较 | 读取/设置当前表单快照 |
| `snapshotForm()` / `updateEditorButtons()` | 编辑器 | 发送 `form` 事件，驱动保存/还原/删除按钮可用状态 |

事件与成员变化应作为新 API 的唯一同步点：`app.js` 不持有 DOM，`view.js` 不直接改业务状态；扩展功能时先加 `zapp` 方法/事件，再在 `view.js` 订阅。

## 5. 缓存、样式与运行边界

- `bin/ui/app.html` 是生成的文档缓存。宿主对 XML、组件模板、Lua 编译器和输出内容计算 SHA-256；命中时跳过 LuaJIT 渲染，但仍读取并校验组件文件。修改源文件、损坏或移走缓存会重新生成；生成物不入库、不能代替源文件。写入失败时 WKE 仍从内存启动。
- 缓存保留 CSS/JS 引用；原生桥令牌、当前窗口和个人配置不落入缓存。WKE 加载前才内联资源，因此改 JS/CSS 无需清缓存；直接双击 HTML 只能看静态部分，实时数据需要宿主。
- WKE 的重绘通过 `wkeOnRepaintRequested` → `InvalidateRect` 合并；`WM_PAINT` 中普通窗口 BitBlt 脏区，XP 圆角窗口用 `UpdateLayeredWindow` 提交带 Alpha 位图。宿主保留自己的 `GetMessage` 循环，必须派发当前线程全部窗口消息，不能只筛选主 HWND。

## 6. 验证与分支边界

默认在后台用 `npm test` 运行领域测试、C++ 模板用例和离屏 WKE 模拟数据回归。

桌面测试会激活窗口，`--no-cursor` 也会抢焦点。先遵循[后台测试规则](../AGENTS.md)，在独立测试会话中执行。`tests/wke-native.py --sha <Release 程序 SHA256>` 直接启动 `bin/ztrayit.exe`，使用现有 `bin/ui`、`bin/log` 和 `bin/settings`，会实际切换选项、调整窗口并正常退出。只向自己启动的进程发窗口消息，测试报告和截图复用 `tmp/wke-native`。当前验证范围为 WKE。更细的组件契约与回归清单见 [component_contract.md](zh_CN/component_contract.md)、[zui_components.md](zh_CN/zui_components.md) 与 [development_progress.md](zh_CN/development_progress.md)。
