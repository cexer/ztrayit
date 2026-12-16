# ZUI 组件模型（r253）

## 设计原则

1. **组件全部闭环**：每个组件的模板结构、DOM 创建逻辑、行为、对外 API 都写在它自己的
   `<template name="zui-xxx">` 定义里（模板 + 内嵌 `<script>`），只依赖框架通用 API。
2. **框架最小化**：`zui.js` 只提供通用能力——定义文件加载解析、模板实例化引擎、`$` 门面、
   输入读取 api、行数据物化、生命周期。没有任何具体组件实现，也没有组件公共 kit/全局组件 API。
3. **业务只提供输入**：标记属性、宿主内容子元素、数据（`setItems`/`setRows`/`setLines`）、
   回调（`onresult`/`onresize`/`onrowselection`/`onselect`）。业务不创建组件内部 DOM。
4. **对外能力挂在组件宿主实例上**：组件把方法/属性定义在宿主元素上（如 `listbox.setItems`、
   `menu.show`、`grid.setRows`、`confirm.show`、`splitter.onresize`、`tabstrip.select`），
   不往全局 `ZUI` 挂组件专属实现。

## 组件定义写法

```html
<template name="zui-button">
    <button class="zui-button">
        <svg if="icon:glyph" viewBox="0 0 16 16" aria-hidden="true"><path></path></svg>
        <span if="title"></span>
    </button>
    <script>
        var icons = { /* 本组件自己的图标字形表 */ };
        export default {
            icons: icons,
            onUpgrade: function (host, control, api) {
                api.adopt();                       // 宿主内容输入 → 主控件
                $("svg path", host).d = api.icon(host, "icon");
                var label = $("span", host);
                label.text = api.i18n(host, "title");
                label.title = api.string(host, "title");
            }
        };
    </script>
</template>
```

规则：

1. **模板即真实 DOM 结构**：组件产生的 DOM 全部由模板声明或由定义脚本基于输入显式创建。
2. **主控件**：模板文档序首个表单类元素（button/input/select/textarea/fieldset/nav/main/footer/pre），
   否则模板根。宿主 class 与 `title/disabled/checked/value/placeholder/min/max/step/style/...`
   转发给它（`host.__inner`）；公共接口 `value/checked/disabled/focus` 代理它。
3. **内容输入**：宿主自有子节点由定义脚本调用 `api.adopt()` 显式收进主控件（框架不隐式搬运）。
4. **`if="表达式"`**：声明式条件结构（注释锚点装卸）。表达式可用宿主属性名与 `host`；
   宿主属性变化时重评并重跑 `onUpgrade`。`:glyph` / `:nonglyph` 使用本组件定义自己的 `icons` 表。
   JS 脚本不写条件分支，`$` 门面静默容错（缺节点/空值跳过）。
5. **`self` 属性**：`<template name="zui-grid" self>` 表示宿主本身即组件盒（宿主加组件类名），
   模板可只含脚本，由脚本创建宿主内容。
6. **行模板**：`<template name="zui-xxx-item">` 配指令 `field`/`valfield`/`val-<attr>`/`sel`+`sel-class`/`act`。
   组件 `setItems(data, actions)` 用 `api.rows(data, actions)` 物化；宿主 `item="业务模板名"` 可换业务行形状。
7. **定义脚本可见框架 API**：
   - 输入读取：`api.string / number / bool / icon / nonglyph / i18n(host, 属性名)`、`api.attrScope(host)`
   - 内容输入：`api.adopt()`；建节点：`api.el(tag, class, text)`
   - DOM 门面：`$("选择器"|节点, host)` —— `.text= / .title= / .d=` 命名属性赋值（幂等、空跳、写首命中）、
     `.attr(name, 值)`、`.on(事件, fn)`（去重接线）
   - 数据行：`api.rows(data, actions)`；属性监听：`api.watch("属性 列表", fn)`
8. **生命周期**：`connected/disconnected` 延迟回收/重连、`destroy()` 拆除；`visible="false"` 是宿主级状态
   （写在内层控件上也隐藏整个组件）；`padding` 属性统一转为内联内边距。

## 组件输入与实例 API 一览

| 标签 | 输入（属性/内容） | 宿主实例 API（定义在组件脚本内） |
| --- | --- | --- |
| `zui-button` | `icon`（本组件图标名）、`title`（i18n 键）、`variant`、`disabled`；子内容为文案 | — |
| `zui-check` | `title`、`tip`、`checked`/`disabled`（转发 input） | 原生 change/input |
| `zui-input` | `type/placeholder/min/max/step/value`；`label[for=宿主id]` 自动绑定 | `value` 等公共接口 |
| `zui-select` | 行模板 `zui-select-item` | `host.setItems(data, actions)`（`{text,value,sel}`） |
| `zui-slider` | `min/max/step/output`（联动显示元素 id） | `host.value = v`（同步 output 文本） |
| `zui-group` | `label`（i18n 键，自动生成 legend）；子内容为组内内容 | — |
| `zui-tab` / `zui-tabstrip` / `zui-tabpage` | `bind`、`title`、`icon`、`active` | `tabstrip.select(name)`（同步页签 + 同域页面）；点击发 `zui-tabselect` |
| `zui-titlebar` / `zui-titlebtn` | `icon`（glyph 或业务 img 元素 id）、`buttons="min\|max\|close"`；子内容为标题文本 | —（组件通过 props/事件把窗口命令交给业务回调） |
| `zui-panel` | 子内容：`zui-tabstrip` + 页面容器 | 自动归入 `.zui-panel-body` |
| `zui-listbox`（self） | `item`（行模板名，默认 `zui-listbox-item`） | `host.setItems(data, actions)` |
| `zui-menu`（self） | 子 `zui-menuitem`/`zui-menusep` 声明项（`title/label/cmd/visible/value/check`） | `host.show(x,y,items,onSelect)`、`host.hide()`、`host.onselect=fn(detail)`；`contextmenu="菜单id"` 属性声明触发，外部点击/失焦自动关闭 |
| `zui-confirm` | `title`、`buttons="ok\|cancel"` 或子 `zui-button[for,label,onclick]`、正文文本 | `host.show(message, title?)`、`host.hide()`、`host.setLabels(map)`、`host.setButtons(spec)`、`host.onresult(sem, detail)`；元素 `confirm="确认框id"` 属性声明触发 |
| `zui-textbox`（self） | 宿主文本/子内容 | `host.setLines([{text, className}])` |
| `zui-grid`（self） | `columns` 或子 `zui-column[width,title]`；`selectable`、`resizable`、`empty`（i18n 键）、`contextmenu`、`table-id`、`rows-id`、`layout` | `host.setRows(rows)`（cell=文本\|`{icon,text}`\|`{plain,text}`\|`{text,tag}`\|`{button:{label,onClick}}`\|`{checkbox:{checked,onChange}}`\|`{node}`）；`setColWidths(str)` / `resetColWidths()` / `getColWidths()` / `syncColumnWidths()`；`host.onresize`、`host.onrowselection(rowEl)`；`host.refreshEmptyText()` |
| `zui-label` | `size/color/font/weight/margin/wrap/nowrap`；文本或子内容 | — |
| `zui-splitter`（self） | `data-min/data-max` | `host.onresize(width)` |
| `zui-checkrow` | 子 `zui-check` 等 | — |
| `zui-toolbar` / `zui-toolbarlabel` / `zui-opttext` / `zui-iconcell` / `zui-rangecell` / `zui-split` / `zui-splitleft` / `zui-splitright` / `zui-sunken` / `zui-statusbar` / `zui-menuitem` / `zui-menusep` / `zui-editbox` | 结构容器；子内容即内容输入 | — |
| `zui-vlayout` / `zui-hlayout`（self） | `spacing`、`padding`、`scrollbar`；子项 `size="N\|N%\|fill"` | 布局引擎在各自定义内闭环（`__resync` 重排入口） |
| `zui-tilelayout`（self） | `columns/colwidth/rowgap/colgap` | — |
| `zui-tablayout`（self） | `selected`；子项 `bind` | `host.select(name)`；响应 `zui-tabselect` |
| `zui-window`（self） | `resizable`、`icon`、`buttons`；子内容为标题栏/面板/状态栏 | — |
| `zui-column`（self，占位） | `width`、`title` | 由 `zui-grid` 读取列声明后移除 |

## 原生能力层（znative.js）

`bin/ui/zlibs/znative.js` 是独立于 UI 组件/业务的原生能力层：
- 纯通信/就绪握手：`window.callNative`、`window.defineJsCall`、`window.onNativeReady`/`window.onAllReady`；app-ready 前到达的原生调用会入队并在挂载后重放。
- 平台 provider（`ZNative.createUiProvider()`）：`readSources/readCompiler/readCache/writeCache/log`，供 `zlibs/zui-loader.js` 注入使用；不含窗口 DOM、字形或组件逻辑。
- 通用组件（`zlibs/zui-components/*.riot`）不直接引用 ZAPP、原生全局或具体文件路径。

## r273 现行 Riot ZUI 公共契约补充（size/布局/提示/窗口约束）

> 上表为历史 r253 模板模型；当前产品组件实现为 `bin/ui/zlibs/zui-components/*.riot`（Riot v10.1.7），以下为现行公共契约。**不宣称所有布局组件通用消费 `size`。**

### 1. `size` 属性适用范围（仅父 h/v 布局消费子项主轴尺寸）

- **`zui-vlayout` / `zui-hlayout`**：消费**直接子项**的 `size`（子组件通过 props `size` 发布到 `data-zui-size`；原生子元素用 `size` 属性）。
  - 数字 → px；百分比 → 主轴扣除 spacing 后的百分比轨道；`fill` 或未声明 → `minmax(0,1fr)` 剩余空间轨道。
  - `auto` / `min-content` / `max-content` / `fit-content*` → 内容固有尺寸轨道（内容项 `min-height/min-width:auto`；fill 项为 0）。
  - auto/content 轨道不吞剩余空间：vlayout 设置 `align-content:start`、hlayout 设置 `justify-content:start`，仅 fill(1fr) 轨道分配剩余空间；即使容器被另一列/行撑大，auto 子项仍贴内容高度/宽度。
  - 通用 props `distribute="between"`：在主轴方向将多余空间只分配到轨道间隙（CSS `space-between`），保持 auto 轨道内容尺寸不被拉伸；`distribute="end"` 对齐末端；默认 `start`。
  - 布局自身也可通过 props `size` 发布 `data-zui-size` 给其父 h/v 布局。
- **`zui-tilelayout`**：**不消费子项 `size`**。按 `columns` 或由自身可用宽 + `colwidth` + `colgap` 计算列数，生成 `repeat(N, minmax(0,1fr))` 等宽列；`rowgap`/`colgap` 控制间距，行高按内容；它只向父 h/v 布局发布自身 `size`。
- **`zui-tablayout` / `zui-tabpage`**：**不消费 `size`**。`zui-tablayout` 只显示选中页，当前页 `zui-tabpage` 以 fill 规则占据 tablayout 可用区域；`zui-tablayout` 自身当前不向父布局转发 `size`。
- **`zui-formgrid`**：自身是两列 CSS Grid：`max-content` 共享标签列 + `minmax(0,1fr)` 控件列；不消费子项 `size`；`rowgap`/`colgap` props 为间距唯一来源（空值清除内联间距、回退默认 0）；可把自身 props `size` 发布给父 h/v 布局。
- **`zui-window`**：`minsize="WxH"` 是组件自身独立约束（不属于 h/v `size` 体系）：解析正安全整数（≤ 原生 int 上限）后经 `windowCommand setMinMaxSize` 同步原生，挂载及 props 动态更新生效；非法/清除值忽略不发送。原生初始化仅保留启动安全默认 880x660，正式约束由组件声明同步。

### 窗口首次显示策略（showat）

```html
<zui-window minsize="880x660" showat="fullloaded" loaded={state.contentLoaded}
            call={nativeCall}>
  <!-- 标题栏之外的内容仍使用声明式 slot 组合 -->
</zui-window>
```

| 属性 | 行为 |
|---|---|
| `showat="startup"`（组件缺省） | 组件挂载解析声明后立即请求显示，允许看见后续数据/布局加载过程；不是等全部内容完成。 |
| `showat="fullloaded"` | 首次完整内容输入、字体/图片及布局就绪后才请求显示；原生 HWND 同样保持隐藏，不只隐藏网页。 |
| `loaded={false}` | 尚有异步内容输入，暂不报告完整加载。传 `true` 后继续资源/布局就绪流程；省略时默认内容输入已给齐。 |

正式主窗口显式使用 `fullloaded`，首批状态构建后才把 `contentLoaded` 设为 `true`。以后普通界面更新不会重复隐藏或弹出窗口。非法 `showat` 值报错，不静默退回提前显示。

组件公开 `host.markContentReady(): Promise<boolean>`，可显式确认内容输入已完整，之后仍等字体/图片与布局；完成发 `zui-window-ready` 和 `onReady`。这是**内容就绪通知**，不是系统合成器已呈现的证明。卸载会取消待完成通知并删除宿主方法；不同实例的等待状态互相独立。

原生适配经现有 `call` 注入：`windowCommand/setShowPolicy` 返回 `policyId`，组件将该令牌带入 `contentReady`；旧令牌/缺令牌不得解锁新显示请求。native 在实际隐藏 HWND 时完成绘制确认再显示，加载失败/超时显示明确错误，不把灰底当完成。浏览器独立使用时组件以 `visibility` 保留布局并控制自身可见性。

`startup` 的显示起点是声明被组件引擎解析时；原生启动请求在策略未知期间暂存，不在 C++ 解析业务 `.riot` 文件。隐藏时完成检测不依赖 rAF，避免“等显示才有 rAF、等 rAF 才显示”的死锁。实际首可见帧另用真实 WebView2 屏幕采样验收。

### 2. 布局/组件间距与槽契约

- `zui-group`：props `spacing` → fieldset `row-gap` 仅作用于组内子项之间；legend 的标题后留白由组件/主题 CSS 独立固定（`.zui-group > legend { margin-bottom: 2px }`，不随 spacing 变化、不再由 JS 置 0 或按 spacing 相减），组内受管 `zui-toolbar` 不叠加 margin-bottom。
- `zui-formgrid`：直接子项按“标签 / 控件”顺序自动排入两列；`label[for]` 指向真实 input/select（复合图标行也指向内部 `profile-icon-path`）；label 列宽共享并随当前语言最长标签自适应。
- `zui-rangecell`：宿主 `display:contents`，内部 `.zui-rangecell` 为 flex 契约：slider `flex:1 1 auto; min-width:0` 铺满，数值槽固定 24px（zui-label 或 span），gap 10px。
- 选项页现行布局：上半区 `option-top size="auto"`，左侧 `option-checks` 内两个组 `size="auto"` 内容高度且 `distribute="between"`（右侧内容更高时多余高度只进入组间隙，组本身不被均分撑大）；右侧 runtime group `size="fill"` 填满与左侧整体等高的列并底边对齐左侧第二组；左侧更高时 runtime 拉伸，右侧更高时左侧间隙分配使底边对齐。`about-section size="fill"` 占据页面剩余高度，内部 `about-help` 文本框随剩余高度伸展；`option-layout` 可纵向滚动，About 不覆盖上部；由 CSS Grid stretch/auto/fill/distribute 表达，不按语言写死高度、无跨元素 ID 测高。

### 4. zui-grid 列宽契约（r274）

- 列宽基础值来源：`state.customWidths`（`setColWidths`/拖拽/持久化像素列）优先，否则读取 columns 声明（数字或 `%` 为容器内容宽百分比，`px` 字符串为固定像素，缺失列按剩余等分）。
- 派生有效显示宽度：宿主内容视口 `available = host.clientWidth - paddingLeft - paddingRight`（`clientWidth` 已排除边框与真实竖滚动条）；基础宽度总和 `< available` 时仅最后一列增加差值，前列保持声明基值；总和 `> available` 时保留横向滚动（表格 `max-width:none`，classic 主题同样不被压缩）。
- `getColWidths()` 始终返回用户请求的基础像素宽度（不带自动补齐）；容器变宽再变窄可回到原基线；`setColWidths/resetColWidths` 即时重算派生宽度；`ResizeObserver` + window resize 自动响应容器变宽/隐藏转显示，自动补宽不触发 `onColumnResize` 事件/回调。
- 用户拖拽：以当前有效显示宽度为起点；非末列拖动按目标列实际 clamped 位移（60..4000）回算末列（目标到最小后不再产生假溢出）；末列拖到填充下限后停止收缩，扩展溢出允许横向滚动；一次拖动仅在 pointerup 触发一次 `zui-grid-column-resize` + `onColumnResize`；实例状态/observer/回调完全隔离，卸载时清理 API/observer/window 监听。

### 3. hover tip / title 透传

- 组件把 `tip`（优先）或 `title`（次之）或标签文案解析为 `title` 透传到真实交互元素（check 的 label 与 input、input/select/slider 控件、button、tab 的 button+span、opttext/toolbarlabel/label、menuitem button、grid th/td/截断文本/按钮/checkbox、listbox 行/删除按钮）。
- 业务 i18n 键映射：options `tip.<kebab(optionKey)>`；flags `tip.<kebab(flagKey)>`，其中既有别名 `setAttrsOnStart` → `tip.set-attributes-on-start`（非 `tip.set-attrs-on-start`）；profile 输入 `tip.profile.*`；字典缺失时回退标签译文，永不输出原始 `tip.*` 键。
- 语言切换由父层重新渲染 props（`ZI18N.has` 判断存在性），组件不缓存首挂语言文案，title 随当前语言更新。

### 5. 控件行盒/对齐与主题差异（r275）

- `zui-button`：公共布局在 `zui.css` 统一 `display:inline-flex; align-items:center; justify-content:center; box-sizing:border-box; font-family:inherit`；`.zui-button svg` 为 block flex item（`flex:0 0 auto; vertical-align:0; margin-right:5px`）；`.zui-button-label { display:block; line-height:inherit }`。默认主题 `.zui-button { min-height:27px }`、纯图标紧凑变体 `.zui-button--icon { min-height:0; padding:2px 8px }`；经典主题保留 `min-height:23px; padding:3px 12px`、按下/禁用倒角与 text-shadow，不用全局 `top` 偏移修正奇偶半像素。普通按钮（带图标/纯文字/确认/表格行/列表删除）墨迹中心实测均在按钮中心 ±0.5px（0.75 容差）。
- `zui-toolbar`：`align-items:center; align-content:center`；仅显式非固有 `size` 时 `inner.height=100%`（`auto/fill/min-content/max-content` 不强制），默认主题实际按钮 27px 时使用内容高度 `size="auto"` 容纳控件，classic 仍为 23px，不按页面补 top。
- `zui-checkrow-label` / `zui-check` / `zui-opttext`：label `align-items:center`；原生 checkbox 垂直 margin 归零（default `0 3px 0 4px`，classic `0 5px 0 0`）；`label.zui-checkrow-label > span` 与 `.zui-opttext` `line-height:normal`；多行英文说明保留 `white-space:normal` 换行可读。label/input/文字墨迹与 toolbar 中心对齐（±0.5px）。
- 默认主题字段：`.zui-field` 统一边框/背景/`font-family:inherit; font-size:inherit` 与 padding（toolbar 内搜索框与表单字段同为 11px 字体），经典主题字段外观仍由 zui98 作用域覆盖。
- 默认主题 tabs：非活动前景 `#525b69`、hover `#26303d/#e8ecf3`、active 白/`#4c8dff`（可读对比度）；classic 仍为黑字/经典页签外观。
- 默认主题 listbox：实际 `ul` 自身由共享 `.zui-listbox ul, ul.zui-listbox { margin:0; padding:0; list-style:none }` 重置（消除 UA 40px 缩进）；classic 在 zui98 作用域保留 `padding:1px` 与顶部 `margin: 1em 0 0`（底部 0）以保持原顶部位置；配置页左列 vlayout 以声明式 `padding="0 0 2px"` 与右侧 editor padding2 共同对齐可见框底与 footer 底（两主题 880x660/短内容底部一致）。

### 6. `zui-group` 留白终版与配置页/菜单契约（r275）

- `zui-group` 留白契约：最终采用标题后独立留白 `.zui-group > legend { margin-bottom: 2px }`（classic `margin: 0 4px 2px`），fieldset padding 保持 `6px 8px 8px`；legend inset 与 `props.spacing`（fieldset row-gap，仅子项间）独立，spacing=0/6/12/18/清除 时 legend 盒底→首个内容恒 8px（行盒基准）、子项 gap 分别 0/6/12/18。无 legend 组 `.zui-group:not(:has(> legend)) { padding-top: 8px }`（classic 同作用域）。最终实测（880x660，两主题中英文）：legend 盒底→首 checkbox 顶与末 checkbox 底→内下边框 classic 约 9/9、default 约 10.5/10.5（节选用户/蓝药丸复核数据）；以标题文字下沿→首行内容上沿实际字形计约 7~12px（中文/英文与多行说明以内容 union 计），顶部略宽、底部保持 8px，不裁切、不压 legend、不覆盖底对齐/About fill。
- 配置编辑器 footer：`#profile-editor` 为外层非滚动 fill vlayout（padding2）；`#profile-form-scroll` 为 fill 内容区并单独 `scrollbar="auto"`，内含基本信息/flag/数值组；`#profile-footer` 为底部 `size="auto"` 操作栏。短内容由 fill 表单区自身空白伸展（无需假空元素），长内容只滚上部，footer 固定在编辑器底部（底边=editor 底-2），上部滚动区与 footer 间隔 8px；空态无 editor/footer 显示占位，选中/草稿/滚动/缩放后按钮可达且不覆盖最后字段；不使用 absolute/fixed。
- 菜单勾契约：领域层 `contextMenuItems` 只输出纯 `label` + `check: boolean`（不再把 ✓ 拼进 label）；`zui-menu` 将 `check` 渲染到 item 内绝对定位固定 gutter `.zw-menu-check`（left 8px/width 12px/flex 居中/不占文字流），菜单项 padding-left 固定预留（default 24px、classic 28px），有勾/无勾/切换 checked 时所有 `.zw-menu-label` 的 x 不变；分隔线/disabled/点击 payload 保持。
- 配置页左右底对齐：共享 `ul.zui-listbox` 重置 UA margin；classic 保留既有 top 1em、bottom0 与 padding1px；左列 `split-left-column padding="0 0 2px"` 与右 `profile-editor padding="2"` 对齐可见框底与 footer 底，顶部位置不移动。
