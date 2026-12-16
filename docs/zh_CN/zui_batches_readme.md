# ZUI next（Riot v10.1.7 组件模型 · Batch1）

> 历史批次记录说明：本文记录 Batch1–4 当时状态（`next/components`、`next/dist`、`next/bridge.js`、`vendor/riot.js` 等旧路径）。当前正式入口目录与运行时编译+缓存架构已迁移，见 `docs/zh_CN/ui_runtime_cache.md`；目录现为 `zlibs/zui-components`（通用组件）、`components`（业务组件）、`zlibs/znative.js`、`zlibs/zui-loader.js`、`zlibs/riot/`、`app-boot.js`，离线构建工具 `tools/build-ui.cjs`，demo/批次测试在 `tests/ui-next/`。

## 约定
- 组件定义全部闭环在 `components/*.riot`：模板结构 + 行为 + 对外事件/回调 props；不依赖业务层创建 DOM。
- 业务组合层只提供 props/状态/回调（见 `components/demo-batch1.riot`），通过 slot 声明式组合。
- 产出页面只加载 `riot.runtime.js` + 预编译产物 `dist/zui-batch1.js`，**不加载**旧 `zui.js` / `ui.js` / `znative.js`（单宿主单渲染器）。
- 领域逻辑仍走真实 `../app.js`（ZAPP）；文案走真实 `../zlibs/zi18n.js` + `src/lang/*.xml`；主题走产品 CSS（`../style.css`、`../zlibs/zui.css`、`zuidefault.css`、`zui98.css`）。

## 构建与验证
```
node bin/ui/next/build.cjs                  # components/*.riot → dist/zui-batch1.js
node bin/ui/next/tests/batch1-check.cjs     # 15 项真实业务组合检查（需 Chrome + node_modules/playwright-core）
```
直接打开页面：`bin/ui/next/demo-batch1.html`（内置 fixture native，可手工操作）。

## Batch1 组件（21 个）
| 组件 | props | 输出 |
|---|---|---|
| zui-button | icon / iconPath / label / title / disabled / variant / type / onClick | `zui-button-click` + onClick |
| zui-check | checked / disabled / label / title / tip / value / onChange | `zui-check-change` + onChange |
| zui-input | type / id / value / placeholder / min / max / step / disabled / onInput / onChange | `zui-input-change` + onChange |
| zui-select | items[{value,text}] / value / id / disabled / onChange | `zui-select-change` + onChange |
| zui-slider | min / max / step / value / id / disabled / output / onInput | `zui-slider-input` + onInput |
| zui-label | size / color / font / weight / margin / wrap / nowrap / label / title / id | — |
| zui-group | label / legend(slot) | — |
| zui-checkrow / zui-toolbar / zui-toolbarlabel / zui-opttext / zui-iconcell / zui-rangecell / zui-split / zui-splitleft / zui-splitright / zui-sunken / zui-statusbar / zui-editbox / zui-menuitem / zui-menusep | 容器/文本/布局族 | — |

主题范围：Batch1 组合页明确为**经典主题组合样例**（`body ui=classic` 写死）；领域状态驱动双主题切换在后续批次集合验收中验证。

## Batch1 验证覆盖（tests/batch1-check.cjs）
1. 资源边界：只加载 bridge.js + riot.runtime.js + dist/zui-batch1.js + app.js，不含旧引擎。
2. 真实业务渲染：15 选项 / 3 组 / zh-CN 真实文案；语言下拉、日志级别、扫描间隔、按钮、checkrow、slider、日志区。
3. 主题：body `ui=classic` + 计算样式（button bg rgb(192,192,192)、group border rgb(128,128,128)、field bg rgb(255,255,255)）。
4. 选项切换：`ZAPP.onOptionChanged` → `setOptions` 恰一次，状态栏 `message.saved`，无订阅错误。
5. 扫描间隔输入：`setOptions` 恰一次且 `scanIntervalMs=2500`。
6. 日志级别下拉：`setLogLevel(DEBUG)` 恰一次。
7. 语言切换：`setLanguage` 恰一次；`window.onLangChanged(en)` 后经真实 ZI18N 重渲染英文标签。
8. 工具栏按钮：import → 单次 `importPredefined` + imported 状态；refresh → 单次 `getLogs`。
9. checkrow 文案点击切换；slider 更新状态 + label。
10. 卸载：DOM 清空、旧 detached 控件点击无 native 调用；重挂正常渲染与交互。
11. 重挂后原生语言事件只更新新实例，无订阅错误。
12. slider 公开 output 契约：首挂 / 父级 props.value 更新 / 用户 input 均同步目标元素。
13. 领域订阅释放：卸载取消全部订阅（ZAPP.subscribe 返回 disposer）；反复重挂订阅数不累积，status 事件仅到活实例。
14. 全流程零 JS 错误。

截图：`dist/batch1-screenshot.png`。


---

# ZUI next · Batch2（布局 / 页签 / 标题栏窗口族）

## 构建与验证
```
node bin/ui/next/build.cjs                  # → dist/zui-batch1.js（Batch1 子集）与 dist/zui-batch2.js（Batch1+Batch2 全套）
node bin/ui/next/tests/batch2-check.cjs     # 15 项 Batch2 真实业务组合检查（Chrome + playwright-core）
```
直接打开页面：`bin/ui/next/demo-batch2.html`（内置 fixture native，真实 app.js + 真实 zh-CN/en 文案 + 产品 CSS）。

## Batch2 组件（12 个）
| 组件 | 输入（props / 声明属性） | 行为与公开 API |
|---|---|---|
| zui-vlayout | spacing / padding / size / scrollbar | CSS Grid（纵向）宿主：props 直接驱动 gap/padding/overflow/自身 flex；子项轨道按 px/%/fill/缺省均分（% 用 calc 扣除间距），子组件通过 props.size 写宿主 data-zui-size 声明，原生元素用 size 属性；公开 API host.setItemSize(child,size) / host.refreshLayout()；卸载清理监听 |
| zui-hlayout | 同上（横向轨道） | 独立定义实现横向 CSS Grid |
| zui-tilelayout | colwidth / columns / rowgap / colgap / size | props 直接驱动 CSS Grid 列数与间距（改值/清除/重置即时生效）；ResizeObserver 用 rAF 调度并做样式签名防循环；卸载清理 |
| zui-tablayout | selected(受控页名/序号) | 实例局部持有 selected；host.select(name) / host.selectIndex(i) 切换；子页通过公开方法 setActive(bool) 同步；不监听 document 广播 |
| zui-tabpage | active / padding / bind / id | 宿主 .page 盒；公开方法 setActive(bool) 同步 active 属性与 .active 类；padding 直接应用/清除 |
| zui-tabstrip | selected(受控页名) / onSelect(name) / tablayout(可选显式 id) | 实例局部持有 selected；host.select(name) 只同步本组页签并调用本组关联 tablayout.select（最近容器内按文档序配对，不广播）；支持受控 props.selected |
| zui-tab | bind / icon(内置字形) / title(i18n 键或译文) / active | 公开 API host.setActive(bool)；点击调用所属 tabstrip.select 并派发 zui-tabselect(bubbles, detail={name}) |
| zui-titlebar | title / icon(内置字形) / iconSrc / buttons / maximized / onCommand / onDragStart | 内置渲染系统按钮组；输出 zui-titlebar-command / zui-titlebar-drag |
| zui-titlebtn | kind(min/max/close) / maximized / title / onClick | 宿主修饰类 zui-titlebtn--kind；字形 path 内置 |
| zui-panel | 命名 slot tabs + 默认 slot | 生成 main.zui-panel + .zui-panel-body，结构 flex/overflow 由组件内联样式闭环（不依赖页面 CSS） |
| zui-splitter | size / min / max / onResize | 指针契约（主键+主指针+pointerId 归属，结束/卸载清会话）；尺寸写父布局公开 API parent.setItemSize(child,size)（无私有钩子/不回写 DOM 声明属性）；size 通过 data-zui-size 声明；输出 zui-splitter-resize |
| zui-window | title / icon / iconSrc / buttons / resizable / minWidth / minHeight / call(name,args) / onCommand | 内置 titlebar + slot 正文 + 8 缩放柄；原生协议 windowCommand{setMinMaxSize/dragMove/toggleMaximize/minimize/close/startResize} + getWindowState；最大化状态/字形同步；body zui-windowframe/inactive 引用计数并卸载清理；输出 zui-window-command |

注：Batch1 的 zui-toolbar / zui-group 同步支持 props.size → data-zui-size（及 group padding/id），布局子项尺寸声明走统一公共约定。

## 页签状态归属、受控语义与关联
- **受控模式**（传入 `props.selected`）：界面严格只由 `selected` 渲染；点击页签或调用 `host.select(name)` / `selectIndex(i)` 只通过 `props.onSelect(name)` 发出选择请求，不修改本地页签/页面；父级拒绝或无关重渲染时状态保持一致，父级延迟接受后由 props 更新渲染。
- **非受控模式**（未传 `selected`）：组件本地持有 `selected`；点击 / `select(name)` 立即同步本组页签（`tab.setActive` 公开方法）并调用本组关联 tablayout.select(name)（`tablayout.controlled !== true` 时），随后通知 `onSelect`。
- **关联规则**：优先显式 `props.tablayout`（别名 `props.target`）指向 tablayout 的 id；否则仅在最近共同容器内“唯一归属”时自动关联（该容器恰好拥有 1 个非嵌套 tabstrip 与 1 个非嵌套 tablayout，嵌套在另一个 layout/strip 内的子组归子组自己）。存在多个候选时不按文档序猜测，置宿主 `data-zui-association="ambiguous"`、派发 `zui-tabstrip-error`（bubbles, detail={reason,candidates,strips}）并 `console.warn`；显式目标缺失同样报错且不切换任何页组。
- `zui-tabselect` 冒泡事件保留为对外通知，不驱动任何页组；tablayout 不监听任何 document 事件。
- demo-batch2 使用受控模型：tabstrip 与 tablayout 都绑定 `selected={ state.activeTab }`，tabstrip `on-select={ onTabSelected }` 更新领域状态。

## Batch2 验证覆盖（tests/batch2-check.cjs，15/15）
1. 资源边界：仅加载 bridge.js + riot.runtime.js + dist/zui-batch2.js + batch2-boot.js + app.js，无旧 zui.js/ui.js/znative.js。
2. Bundle 注册全部 12 个 Batch2 组件 + demo-batch2。
3. 真实业务渲染：5 页签 zh 文案、15 复选项、2 选项组、窗口标题+版本/图标、状态栏、运行期下拉、body classic + zui-windowframe。
4. 布局几何：hlayout 190 高、左 65% 栏宽、右栏占满剩余且紧邻、vlayout 5px 间距、关于组下沉填满、组内网格行等分、tilelayout grid 列数与 6px/8px 间距、仅 options 页 active。
5. 双主题状态切换（领域 options.uiClassic 驱动）：classic ↔ 默认主题，setOptions 每次恰 1 次，body ui 与按钮计算背景变化，状态栏已保存。默认主题外观打磨留整合阶段；batch2.css 仅页面根/挂载容器脚手架，panel 结构样式归 zui-panel。
6. 页签切换：点击 zui-tabselect 恰 1 次；ZAPP.activeTab 更新；windows→getManagedWindows+getShellIcons、activewin→getActiveWindows、profiles→getProfiles、logs→getLogs、options→getLogs；页面显隐/active/按钮类同步；日志渲染。
7. 动态 props 与子项变化：spacing 5→20→清除→重置 5；size 190→200→清除(均分)→重置 190；百分比 65%→50%→65%；组内 spacing 5→12；tabpage padding 2→8→清除→2；tile colwidth/rowgap/colgap/columns 改值/清除/重置；子组重排/删除仅留 1 个(占满 190)/恢复 2 个;受控 selected 程序化切换 logs/options；无订阅错误。
8. 页签实例隔离：同名双实例（wrapper 各自唯一归属）、同面板双组（显式 tablayout 目标）、嵌套组（自动唯一归属）；点击各只影响本组，每次点击 zui-tabselect 恰 1 次。
9. 页签关联稳定性（头部双 strip + 下方双 layout + 首 layout 页内嵌内层页组）：显式目标下点击外层第 2 组 b 切到 pages2 而不影响内层/第 1 组；删除/重加内层组后外层与内层仍互不串页；无显式目标的歧义拓扑产生 data-zui-association="ambiguous" + zui-tabstrip-error（2 条）且点击不误配任何页组（外层仍 a、内层仍 a）。
10. 受控 selected 单一状态源：父拒绝点击/API 请求（strip.select/layout.select）时界面保持 a 且请求累计；无关重渲染保持 a；父延迟接受 selected=b/a 后页签与页面同步；按钮类/属性同步。
11. 分隔条：profiles 布局几何 左 300 / 条 6 / 右 664；拖 +50px 后左 350、右栏平移 50、回调 1 次；右击与非所属 pointerId move/up 忽略；结束清理残余 move 无效。
12. 窗口原生协议：toggleMaximize 每次 windowCommand + getWindowState 各 1 次、状态类与最大/还原字形同步；minimize/close/dragMove/startResize(edge=right) 各恰 1 次；右键拖动/右键缩放 0 调用；blur/focus 切 body.inactive。
13. 语言切换：setLanguage 恰 1 次；window.onLangChanged(en) 后页签/组标题/选项/日志元信息经真实 ZI18N 重渲染；切回 zh 恢复。
14. 卸载/重挂：DOM 清空、旧 detached 控件点击 0 native 调用、body 清 zui-windowframe/inactive；重挂布局恢复；10 个领域订阅卸载后 active=0、不累积、status 每次仅 1 次到活实例。
15. 全流程零 pageerror/console error/订阅错误；precompiled、mountMs>0。

截图：`dist/batch2-options-classic.png`、`dist/batch2-profiles.png`、`dist/batch2-logs.png`、`dist/batch2-options-default-theme.png`。


---

# ZUI next · Batch3（数据 / 浮层 / 业务页面组合）

## 构建与验证
```
node bin/ui/next/build.cjs                  # 额外产出 dist/zui-batch3.js（Batch1+Batch2+Batch3+demo-batch3）
node bin/ui/next/tests/batch3-check.cjs     # 14 项 Batch3 真实业务组合检查（Chrome + playwright-core）
```
直接打开页面：`bin/ui/next/demo-batch3.html`（内置 fixture native，真实 app.js + 真实 zh-CN/en 文案 + 产品 CSS）。
`bin/ui/next` 页面仅加载 `bridge.js + app.js + riot.runtime.js + dist/zui-batch3.js + batch3-boot.js`，不加载旧 zui.js/ui.js/znative.js。

## Batch3 组件（5 个）
| 组件 | 输入（props） | 行为与公开 API |
|---|---|---|
| zui-grid | columns[{key,title,width}]（数字=%、字符串可带 %/px） / rows[{key,attrs,className,data,cells}] / selectable / resizable / layout("fixed") / empty / highlightKey / onRowSelect / onRowContextMenu / onColumnResize | 宿主即滚动视口；表头/列组/行/空态/选择/右键/列宽拖拽全在定义内创建。cells 支持字符串\|数字\|{text,icon,tag,plain,className}\|{button:{label,onClick,disabled}}\|{checkbox:{checked,onChange,disabled}}。行按钮复用 zui-button，复选框复用 zui-check(checked/disabled/onChange)，不直接使用原始标签。输出 zui-grid-row-select / row-context / column-resize(冒泡)。公开 API：host.setColWidths / resetColWidths / getColWidths / syncColumnWidths；列宽拖拽仅主键+主指针+pointerId 归属（改目标列并联动末列，min 60）。 |
| zui-listbox | items[{key,label,...}] / value / deletable / deleteTitle / onSelect / onDelete | 行结构 ul/li 闭环；删除动作复用 zui-button(icon 变体，通用样式，不含业务专用类)；slot="row"(rowItem) 可声明式组合行内容；选中 class selected；输出 zui-listbox-select / delete(冒泡)。 |
| zui-menu | open/x/y/items/onSelect/onClose（受控）或公开 API host.show(x,y,items,onSelect)/hide() | 项按钮/分隔线复用 zui-menuitem / zui-menusep；项 {label,sep,check,disabled,...}；受控模式显隐/位置/项只由 props 渲染，外部点击/失焦仅发 onClose 请求；非受控本地隐藏。选择输出 zui-menu-select(冒泡, detail={item,index})，index 为 items 数组数字下标（含分隔线/禁用项）。 |
| zui-confirm | message/title/buttons("ok\|cancel"或[{sem,label}])/labels/onResult；API host.show(message,title,onResult)/hide()/setLabels(map)/setButtons(spec) | 宿主为全屏遮罩（打开时 flex，关闭 none）；confirm-box/消息闭环；按钮复用 zui-button(value=sem)；按钮语义声明与标签映射分离，渲染时解析（显式 label > labels 映射 > sem），setButtons/setLabels 任意顺序生效且 props.labels 语言更新即时反映；输出 zui-confirm-result(冒泡)，回调优先级 show 回调 > props.onResult > host.onresult。 |
| zui-textbox | lines=[string\|{text,className}] 或 text；autoScroll（默认 true）；API host.setLines(lines) | 行 span 保留 className（如 lg-info/lg-warn/lg-err）；更新后滚动到底；宿主与内部面板 flex 结构内联闭环。 |

业务组合说明：demo-batch3 覆盖五页真实业务：选项页（Batch1/2 控件+卸载确认）、托管窗口页（grid+行还原按钮+托盘图标壳表复选框+右键菜单）、活动窗口页（搜索过滤/空态/finder/highlightKey/条件右键菜单）、窗口配置页（listbox+编辑器 25 个标志位/基本信息/数值/滑块/保存/回退/删除确认/newProfile 导航草稿）、日志页（textbox 动态行+自动刷新定时器）。app.js 的 deleteProfile 仅在删除当前选中配置时发出 editor=false（领域状态与事件一致）。

## Batch3 验证覆盖（tests/batch3-check.cjs，14/14）
1. 资源边界：仅加载 next bridge/runtime/app/dist zui-batch3.js/batch3-boot；bundle 注册 grid/listbox/menu/confirm/textbox/demo-batch3。
2. 真实业务渲染：5 页签/15 复选；三 grid 表头与行文本；shell 复选框；listbox 两项；初始空编辑器；menu/confirm 隐藏；日志 textbox 两行含 lg-info/lg-warn；确认框按钮 zh 文案。
3. 托管窗口 grid：行选择 class sel + 回调 key；行内还原按钮 native 调用恰为 restoreWindow,getManagedWindows,getShellIcons 且不改变选择；shell 复选框 setShellIconHidden,getShellIcons 且 data-hidden=1。
4. menu 受控：右键打开 5 项+1 分隔线，位置在视口内；外部 mousedown 关闭且无业务动作；再次右键点“隐藏窗口”→ menu 关闭、windowAction{action:hide,hwnd:101} 恰 1 次 + 刷新调用 + 计数 1。
5. grid 列宽：setColWidths("100,200,300,150,200")→table width 950px；非法长度/最小宽拒绝；reset；拖拽目标列 +30、末列 -30、外 pointerId/右键忽略、resize 回调恰 1 次与 lastColWidths 一致。
6. 活动窗口页：2 行→搜索 free 过滤 1 行→zzz 空表+空态文案+空态可见→恢复 2 行；finder 开关各 setFinderMode 一次(on true/false)；onFinderPick 高亮 picked + 状态栏标题；managed/unmanaged 右键菜单项差异；行选择。
7. 配置页 listbox/editor：初始无编辑器+空占位；点击首项选中（list selected/props value）→编辑器出现、字段填充、25 标志位（2 个 true）、5 组标题、保存/回退禁用、dirty=false。
8. 编辑器脏态/保存：改名字→dirty/save/revert 启用；回退恢复 Seed+dirty=false；改名字+切首标志位+滑块=5（纯 span 输出）+浏览图标（chooseIconFile 一次，iconPath/iconIndex 更新）；保存发出 saveProfile（name=SeedX、appName、enabled=false、transparency=5、iconPath）＋getProfiles；状态已保存、列表名 SeedX (1)、dirty=false、按钮禁用。
9. 删除确认：列表 Other 删除→确认框显示消息/确定/取消；取消无 native 调用、结果事件 cancel、选择与编辑器保留；再删除确认 ok→deleteProfile{name:Other}+getProfiles+窗口/壳刷新、列表剩 1 项、选择/编辑器保持；编辑器删除当前项 ok→deleteProfile{name:SeedX}+刷新、列表空、编辑器卸载、空占位显示、selProfile=""、dirty=false。
10. 卸载确认 + onNewProfileFromWindow：卸载确认 ok→uninstall 一次+状态已卸载；原生 onNewProfileFromWindow 从 logs 导航到 profiles（page active+flex）、编辑器填充 Draft window/DraftCls/DRAFT.EXE、dirty=false、列表无选中。
11. 日志页：textbox 行/类随 props 刷新（lg-info/lg-err/lg-dim）；刷新/打开目录 native 调用；自动刷新勾选后 2.3s 内 getLogs≥1、取消后不再刷新；host.setLines 为函数；独立挂载 setLines 渲染普通/带 className 行。
12. 语言切换：setLanguage 一次；en 后页签/grid 列头/列表删除标题/日志元信息/确认按钮经真实 ZI18N 重渲染；切回 zh 恢复；无订阅错误。
13. 卸载/重挂 + 零错误：17 个领域订阅卸载后 active=0、不累积、status 事件每次仅 1 次到活实例；DOM 清空、旧控件惰性、重挂渲染 3 grid+listbox+tabs 并可切页；全流程零 pageerror/console error/订阅错误。
14. 公共契约整改：
    - 组件复用：listbox 删除按钮为 zui-button--icon（无 profile-del 业务类）；grid 复选框位于 zui-check 内；menu 项/分隔线为 zui-menuitem/zui-menusep；confirm 按钮为 zui-button 且 value=sem。
    - grid keyed 行属性：a(data-old) / b(data-other) 重排为 b,a 且 a.attrs={} 后同一 DOM 节点保留、a 的 data-old 清除、b 属性更新、选择类保留；再增 c/删 b 后 a 新属性生效且旧属性无残留；恢复数据后行还原。
    - confirm 标签：setLabels 后 setButtons 与 setButtons 后 setLabels 两种顺序均解析生效（是/否、YES/NO）；数组显式 label 优先、未显式 label 回退 labels；window.onLangChanged(en) 时 props.labels 更新使 ok|cancel 显示 OK/Cancel，切回 zh 恢复确定/取消。
    - menu 公开 index：独立实例 items=[A,sep,B(disabled),C]，分隔线/禁用项各占索引；点禁用项无回调且菜单保持打开；点 A 得 index=0、点 C 得 index=3（number 类型、detail.item 为原数组项引用）。

截图：`dist/batch3-options.png`、`dist/batch3-windows.png`、`dist/batch3-windows-menu.png`、`dist/batch3-activewin.png`、`dist/batch3-profiles.png`、`dist/batch3-profiles-confirm.png`、`dist/batch3-logs.png`。

边界说明：默认主题（uiClassic=false）外观仍按 Batch2 披露留整合阶段；Batch3 验证覆盖 classic 下的数据/浮层/业务组合行为与主题状态切换基础路径。


---

# ZUI next · Batch4（正式入口整合与旧引擎移除）

## 正式入口与通信适配
- 产品入口：`bin/ui/index.html`（唯一加载入口；fixture native 只存在于 batch1/2/3 测试演示页，不在正式路径）。
- 加载脚本：`zlibs/zi18n.js` → `next/bridge.js`（纯通信适配）→ `app.js`（ZAPP 领域层）→ `next/riot.runtime.js` → `next/dist/zui-app.js`（构件+app-main 预编译）→ `next/app-boot.js`。
- 启动握手：`bridge.onAllReady`（DOMContentLoaded + `window.onNativeReady()`）后才 `riot.mount("#app", {}, "app-main")`；原生 `getBootstrap` 只调用一次。
- 产品组合层：`components/app-main.riot`（由 Batch3 组合升级；`window.callNative` 走真实桥，无测试 fixture/计数页面数据依赖）；根宿主暴露 `root.appApi.selectTab(name) / sync()`。
- 原生调试/兼容入口（app-boot.js）：`window.__reflow`（noop）、`clearDbgLogs`（noop）、`__setPage(json)`、`onSwitchPage`（defineJsCall）、`__pickFirstProfile`、`__probe`（返回 activeTab/version/tabs/pages/grids/bodyUi）。
- 构建：`node bin/ui/next/build.cjs` 额外产出 `dist/zui-app.js`（产品包）；`dist/zui-batch*.js` 仅测试页使用。

## 旧引擎移除与清理
- 从产品目录删除：`bin/ui/zlibs/zui.js`、`zui.elements.html`、`zui.business.html`、`znative.js`、`bin/ui/ui.js`、`bin/ui/probe.js`、`bin/ui/demo.html`（历史由 Git 保留）。
- C++ 同步移除旧引擎专用原生命令 `readUiText`（web_ui.cpp/.h）；`windowCommand/getWindowState/...` 通信协议与新 UI 适配保持一致。
- 删除旧引擎专用测试与基线（kit-coverage/lifecycle/app-structure/window-instance/layout-declarative/label-click/option-paths/profiles-state/fixture-*/pure-browser/lang-fresh 及 tests/baseline、tests/shots）；保留领域测试 domain-api/domain-vm，新增正式入口门槛 `tests/app-entry.cjs`。
- package.json 门禁：`npm test` = app-entry + domain-api + domain-vm + batch1/2/3-check。
- 偏好持久化迁移：`app.js` 新增 `ZAPP.setUiPrefs(prefs)` 同步 BOOT.uiPrefs；app-main 首挂读取 `uiPrefs.splitWidth`（180..600 有效，否则回退 300）并调用各 grid 公开 API `setColWidths`（非法/空值回退默认百分比）；分栏/三表列宽拖动后经 grid 公开 `getColWidths`/`onColumnResize` 取值并由业务桥接调用 `setUiPrefs`，重挂/重启还原且各表独立。
- 关于区恢复完整内容：版本、作者、主页链接（真实点击调用 `openUrl`）、逆向依据、帮助文本框（两语言由真实 ZI18N 重渲染）。

## 两主题整合修正
- `zlibs/zui.css` 增加主题中立结构基线：根 html/body 100%/flex 列布局、全局 box-sizing、main.zui-panel 容器、.zui-panel-body padding、.zui-group 组内纵向 flex 布局、.zui-toolbar display:flex（align=end 生效）。
- `zlibs/zuidefault.css`：默认主题字体改为 theme 变量（11px，消除选项标签挤压/重叠）、标题栏深色背景+flex（标题文本/控件不再相互覆盖）、.win-btn 对比度与 hover、.win-controls flex、.zui-statusbar 样式、按钮/表单控件继承字号。
- `style.css` 增加产品挂载容器 `#app` 与 `#app > zui-window` flex 填充；移除旧 `.profile-del` 业务类。
- `zui-label` 发布 `data-zui-size`（来自 props.size，恢复旧版标签在布局中的高度语义）；壳表组高度 104 避免默认主题行被裁切。
- 布局轨道契约（P1 修复）：`zui-vlayout`/`zui-hlayout` 的 `size="auto"`（及 min/max/fit-content）按内容固有尺寸建轨道并保留 `min-height/min-width:auto`；`fill`/缺省仍为 `minmax(0,1fr)` 且允许收缩到 0；px/% 固定。配置编辑器内容组（基本信息/标志位组/数值组）声明 `size="auto"`，内容撑出完整高度，不足时由 `#profile-editor`（`scrollbar="auto"`）滚动，不再被均分轨道压扁或遮挡字段。
- `zui-toolbar` 作为 `zui-vlayout`/`zui-hlayout` 直接子项时清除内层 `margin-bottom`，带 `data-zui-size` 时内层高度填满轨道，避免默认主题下编辑器工具栏按钮底部被裁切。

## Batch4 验证覆盖（tests/app-entry.cjs，31/31）
- 旧引擎文件不存在于产品、index.html 无内联 fixture native、正式脚本边界精确 6 个文件、无旧引擎全局/ZUI/__ZUI 等、无 fixture 全局。
- 启动前 ready=false 且 getBootstrap=0；调用 window.onNativeReady 后挂载完成、getBootstrap 恰 1 次、__probe 可用、调试入口均为函数。
- 两主题（classic/default）分别完整执行五页交互：
  · 选项页：15 复选框/2 组/标签在组边界内；选项切换/扫描间隔 setOptions 各 1 次；import/export native 调用与状态；主题勾选 uiClassic 切换 body ui/计算样式并恢复。
  · 托管窗口页：grid 列头/行内容、行选择、还原按钮 restoreWindow+刷新、壳复选框 setShellIconHidden+刷新、右键菜单 5 项与“隐藏窗口”windowAction 动作、菜单关闭。
  · 活动窗口页：搜索过滤/空态/恢复、finder 开关 setFinderMode、onFinderPick 高亮 picked+状态栏、managed 右键条件项。
  · 配置页：空态、选择填充 25 标志位/5 组、脏态、保存 saveProfile+getProfiles、回退、确认取消/确认删除 Other、newProfile 导航草稿。
  · 日志页：textbox 行/类随刷新更新、打开日志目录、自动刷新开关状态。
  · 原生调试：onSwitchPage/__setPage/__pickFirstProfile 切页与选首项、__reflow/clearDbgLogs、onLangChanged(en/zh) 重渲染页签/日志元信息/确认按钮，无订阅错误。
  · 全流程零 pageerror/console error；ready/perf 记录。
- 正式入口截图：`dist/app-classic-*.png` 与 `dist/app-default-*.png`（options/windows/activewin/profiles/logs，各 5 张）。
- 新增行为门槛（两主题均执行）：
  · 关于区内容/链接真实坐标点击（openUrl 恰一次且主文档不跳转）/两语言文案与帮助文本。
  · 复选项 label 文案真实坐标点击两次（勾选/取消各 1 change + 1 setOptions）、manual disabled 点击不变、键盘 Space 单次 change。
  · 窗口标题栏真实鼠标拖动 dragMove、min/max+getWindowState/close 按钮命中、右缘缩放 startResize 各恰一次且按钮不产生 dragMove。
  · UI 偏好：首挂还原 splitWidth=420 与三表独立自定义列宽（111/150/300 组合、table width 1665/850/700px）；真实鼠标拖分栏 +30→setUiPrefs 1 次（splitWidth≈450 且其余列宽保留）；真实鼠标拖窗口表首列 +40→setUiPrefs 1 次（win 首列≈190/末列≈150，aw/shell 不变）；unmount/remount 与重启新页面均还原；无效偏好（splitWidth=50、非法/错长/空列宽）回退默认 300/百分比且 getColWidths=""。
  · 配置状态保留：真实坐标/输入下取消删除保留选择与 draft；删除失败（status=boom）保留选择/draft/列表；删除其它项保留 draft；编辑器删除取消保留；删除当前项清理表单/脏态并回空态；空态删除有剩余/最后一行均保持占位。
  · 配置编辑器 auto/fill 与最小窗口滚动命中（两主题，viewport 880×637）：编辑器可滚动（scrollHeight>clientHeight）、全部内容组无字段/按钮越出组边界裁剪；5 个基础字段与“选择”按钮逐个滚动到视口内、elementFromPoint 命中自身并真实鼠标点击（字段聚焦、选择按钮触发 chooseIconFile 更新草稿并启用保存）；滚动到底部后保存/取消修改命中可达且可点击取消恢复草稿、saveProfile 零调用。
- 视觉证据：旧引擎历史截图（tests/shots/historical + tests/baseline/classic.json，自提交 135da28 保留）与新正式入口截图（tests/shots/next + dist/app-*.png）并存，差异说明见 tests/shots/README.md。

## 构建与真实环境边界（分别报告）
- UI 构建：`node bin/ui/next/build.cjs` 成功。
- Chrome + mock 通信适配：`npm test` 全部通过（app-entry 31/31、batch1 15/15、batch2 15/15、batch3 14/14、domain-api/domain-vm）。
- C++ 构建入口：build.bat 已修到可复现——跳过会覆盖工程且目标名异常的旧 zmake 生成步骤，直接使用仓库内 canonical `src/ztrayit-vs2022.vcxproj` + `ztrayit-vs2022.sln` 调用 MSBuild；支持可选环境变量 `ZTRAYIT_TARGET_NAME` 仅在目标 exe 被运行实例占用时避免覆盖。实测：
  · `ZTRAYIT_TARGET_NAME=ztrayit-b4test build.bat d` → exit=0，生成 `bin\ztrayit-b4test.exe`（旧 `ztrayit-d.exe` 正被 PID 50908 锁定故用替代名验证标准入口链路）；
  · 不带替代名时，经用户授权终止旧实例 PID 50908 后，标准 `build.bat d` 成功输出 `bin\ztrayit-d.exe`（09:16，4,090,368 B）。
  · `build.bat` 的 zmake.lua 仍为历史文件，不再被调用；MSBuild 仅报已有 MSB8028 中间目录告警，不影响产物。
- 真实 WebView2 渲染/调试协议/语言与捕获（已完成）：
  · 经用户授权终止旧实例 PID 50908 后，标准 `build.bat d` 产出 `bin\ztrayit-d.exe`；新 exe 启动日志确认 `Web ui initialized: ...\bin\ui\index.html`。
  · `WM_APP+13` Probe ok=1（activeTab/tabs=5/pages=5/grids=3/bodyUi=classic）；`WM_APP+31` CapturePreview 捕获 classic 五页 `tests/shots/real-webview2/classic_p0..p4.png`；`WM_APP+14/15` 真实切换英文/中文并重捕获 `en_p0.png`（期间修复英文标签换行/工具条溢出/关于标签宽度/选项区高度）。
- 真实桌面输入冒烟（已完成，有界一轮；真实系统鼠标/键盘 `SetCursorPos/mouse_event/keybd_event`，不以 DOM.click 或 WM_APP 切页代替命中；PID 71904，9/9 PASS）：
  1. 真实点击选项页“开机自启”复选框文案：Toggle Off→On 且 `settings.xml runAtStartup=1`；键盘 Space 恢复 Off 且 XML 回 0（`desktop-opt-label-clicked.png`/`desktop-opt-space-restored.png`）。
  2. 真实鼠标点击五个页签逐个切换，`WM_APP+13` Probe 校验 activeTab=options/windows/activewin/profiles/logs。
  3. 配置页列表正文真实点击选中配置并显示编辑器（`desktop-profiles-selected.png`）。
  4. 托管窗口行真实右键打开上下文菜单（还原/关闭窗口/放入托盘/托管配置），点击菜单外真实取消且不触发业务动作（`desktop-windows-menu-open.png`/`desktop-windows-menu-canceled.png`）。
  5. 删除按钮打开的确认框真实点击“取消”：对话框关闭且 `profiles.xml` SHA256 不变（`desktop-confirm-open.png`/`desktop-confirm-canceled.png`）。
  6. 标题栏真实拖动移动窗口、右缘真实拖动缩放窗口（前后 `GetWindowRect` 校验）。
  7. 缩放后真实鼠标点击右上角最小化按钮 → `IsIconic=true`；原生 `ShowWindow(SW_RESTORE)` 恢复 → `IsIconic=false`（UIA 最小化按钮在缩放后坐标短暂滞后，按实际窗口几何命中原生右上角按钮并以 IsIconic 校验）。
  8. 真实点击“Win98 紧凑界面风格”文案切默认主题（uiClassic XML=0），真实点击五个页签并屏幕截图 `desktop-default-p0..p4.png`，再真实点击恢复 classic（`desktop-classic-restored.png`，XML uiClassic=1）。
  9. 结束时 `FINAL_XML runAtStartup=0 uiClassic=1 language=zh-CN`；强制停止测试进程后从 `tmp/b4-user-settings-backup/` 恢复 `bin/settings/settings.xml` 与 `profiles.xml`（diff 校验一致），确认无残留 `ztrayit-d.exe`。
- 真实桌面 P1 复测（配置编辑器分组裁剪修复，已通过）：UIA 量测“基本信息”组 [1062,362,655,157] 完整包含标题 Edit、图标文件 Edit 与选择按钮；elementFromPoint 分别命中 Edit/Edit/Button；真实鼠标点击“标题”“图标文件”“选择”后焦点分别为 `Edit|标题`、`Edit|图标文件`；“选择”打开原生“更改图标”对话框（#32770）后 Esc 取消关闭；`settings.xml`/`profiles.xml` SHA256 未变、“保存”按钮保持禁用（未保存/覆盖用户配置），测试进程已停止（`desktop-profiles-fields-fixed.png`/`desktop-profiles-browse-dialog.png`）。
- 实际未覆盖项：未执行长时间桌面人工回归；未逐一点击全部选项/全部菜单动作/全部配置编辑器控件；未覆盖托盘图标点击交互、系统级全局鼠标钩子快捷最小化、多显示器/多 DPI、真实英文界面完整桌面流程、窗口关闭/退出保存路径（测试用强制终止后还原备份）、WebView2 崩溃恢复；真实保存/取消等业务动作以 Chrome+mock 门槛（app-entry 31 项）验证，桌面冒烟聚焦输入命中、窗口与偏好可观察状态。