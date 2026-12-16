# ZTrayIt 组件化公共契约与职责迁移（审查基线 a78d51f 之后）

本文是集中可审查结果：公共组件契约、三层职责迁移表、以及按 R1–R6 与 P1-01~P3-09
的已完成/证据/剩余状态。验证入口：`npm test`（tests/kit-coverage.cjs，12 项）、
`tests/` 独立套件 demo（src/ui/web/demo.html，不载 app.js/style.css）、应用内 probe。

## 一、公共组件契约（props / 事件 / 子节点 / 销毁）

所有 zwin98-* 自定义元素经统一 `registerCE(tag)` 注册：ES6 `class extends HTMLElement`
（`constructor(){super();}` 先行）、`connectedCallback` 触发升级；并在原型上暴露公共
接口 `value` / `checked` / `disabled`（getter/setter 代理内部真实控件，连接前设值缓存回放）
与 `focus()`（内部控件缺失时回落原生 `HTMLElement.prototype.focus`，不递归）。
业务不穿透组件内部 DOM、不读 `__inner`。

生命周期模型（round126 修正，区分三种情形）：
- 同文档 reparent/reorder（普通搬动）：`disconnectedCallback` 不销毁内容——保留 `__inner`、`__done`、
  监听与控件状态；`connectedCallback` 因 `__done` 已真而跳过重复升级，故不重复接线、不丢值/文案/子节点。
- 临时/真正 detached：`disconnectedCallback` 调度延迟检查（`setTimeout(0)`）；若届时 `!isConnected`
  则调用 `__release()` 回收 observer/监听（行委托、列宽、空态 observer、属性 observer、ResizeObserver），
  但内容仍在；重新连接时 `connectedCallback` 调用 `__rewire()` 重连且不重复接线。
- 显式 destroy：原型 `destroy()` 调用 `__dispose()` 做完整拆除（移除内部结构、断开全部 observer/监听、
  复位 `__done`）。`menuController().dispose()` / `confirmController().hide()` 为控制器级清理。

| 组件 | 声明属性（接口） | 发出事件 | 子节点约定 | 销毁/卸载 |
| --- | --- | --- | --- | --- |
| zwin98-input/select/slider | value/checked/disabled/placeholder/title；slider 另带 output（关联数值显示元素 id，input/程序设值同步其 textContent） | 原生 change/input | 无（materialize 内部控件） | 随宿主移除 |
| zwin98-check | value/checked/disabled/title（i18n 键）/tip（行悬浮文案） | 原生 change | 有 title 且不在 checkrow 内：组件自包 label+标签 span（等价 checkrow，点文案/空格/禁用同原生）；无 title：裸复选框 | 随宿主移除 |
| zwin98-button | icon（KIT_ICONS 名）/title（i18n 键）/disabled | 原生 click | 标签：宿主 title=i18n 键由组件生成标签 span（ZI18N.apply 换文案）；或业务自带文本子节点 | 随宿主移除 |
| zwin98-tab | bind/active/icon/title（i18n 键） | `zwin98-tabselect`(detail.name) | 标签：宿主 title 生成 span；bind 以裸名镜像内层按钮（供套件/门禁选择） | 随宿主移除 |
| zwin98-tabpage | bind/active/label | — | 页面内容；bind 唯一语义名；active 状态同步与页激活面色、panel-body 几何归套件契约（r169） | 随宿主移除 |
| zwin98-tabstrip | — | 透传 tabselect | zwin98-tab 子元素 | 随宿主移除 |
| zwin98-menu | visible | 透传 item click | zwin98-menuitem/menusep | menuController().dispose() |
| zwin98-menuitem | title/label（可见文本回落 title/label） | click→hide+fn | 文本 | 随宿主移除 |
| zwin98-confirm | visible/title/buttons（语义名 \| 分隔）/正文 | onResult(name)（经控制器） | 声明正文被消费 | confirmController().hide() |
| zwin98-formfield | label（i18n 键）/text（覆盖文本） | 原生 input/change | 首个控件子元素 | 随宿主移除 |
| zwin98-grid | selectable/resizable/empty（选择器）/columns（`key@width%` 以 `\|` 分隔）或 zwin98-column 子节点（width/title，消费后移除）/table-id/rows-id | gridController().onResize/onRowSelect | 宿主自身即滚动盒（与 listbox 合并）；未写 table 时组件自生成 table+tbody（id 经 table-id/rows-id）；列声明生成 colgroup+thead（th>span title=i18n 键），拖动 resize 手柄由组件注入 | 随宿主移除 |
| zwin98-splitter | data-min/data-max | onResize(width)（经控制器） | 前一兄弟为左栏 | 随宿主移除 |
| zwin98-listbox / empty / label / textbox / toolbar / formrow / checkrow / optgrid / opttext / iconcell / rangecell / editor / group / statusbar / titlebar / titlebtn / panel | 见各自样式/结构注释 | — | — | — |
| zwin98-label | 通用文本标签：size/color/font/weight/margin 属性设置外观（纯数字 size 自动补 px；单主题 win98，无主题限定值）；wrap="break"＝break-all 换行；nowrap＝不换行 | — | 文本内容；i18n title | 取代 zwin98-hint（含原 zwin98-meta 语义） |
| zwin98-vlayout / zwin98-hlayout | 声明布局容器（r171 分支）：容器 spacing/padding；子项 size="N"（px）/"N%"（百分比基数＝主轴扣 spacing 余量）/"fill"（剩余均分：前 n-1 取 floor、末子取尽余数）；无 size＝内容测量；交叉轴拉伸；contents 子宿主几何落首元素子盒；引擎写内联几何、CSS 仅外观 | — | 子元素即布局内容 | 随宿主移除 |
| zwin98-tablayout | 仅选中子项可见并充满宿主；selected 初始索引；zwin98-tabselect（bind 匹配子项）同步；__select(name) | `zwin98-tabselect` 入站 | 子元素＝互斥页 | 随宿主移除 |

控制器（实例化，多实例互不干扰）：`confirmController(el)`、`menuController(el)`（show/hide/autoHide/dispose）、
`splitterController(el)`、`gridController(el)`、`selectTabIn(strip,name)`、`showPageIn(root,name)`。

注：表中「销毁/卸载」列指上述生命周期模型——普通搬动保留内容与状态，确认脱离文档时 `__release`
回收 observer/监听（内容仍在），显式 `destroy()` 才完整拆除。grid 的 `__release/__rewire` 成对释放
行委托/列宽/空态 observer/ResizeObserver，重挂不重复接线（旧闭包不残留双触发）。

## 二、三层职责迁移表

| 层 | 职责 | 已迁移内容 | 剩余 |
| --- | --- | --- | --- |
| zwin98ui（套件） | 结构/双主题外观/状态/交互/生命周期；SVG 字形；空态/截断/列宽/行选/菜单/分栏/窗口手柄 | 构造器与生命周期统一；value/checked/disabled/focus 公共接口；ID 唯一（FORWARD 去 id）；声明式 tab 点击与 tabselect 事件；menuitem 文本回落；grid 声明接线；表单字段 label 关联；i18n 原键保存；窗口实例 createWindow（边框/焦点/拖动/缩放/系统按钮/最大化恢复字形，按类查找、root 作用域、destroy 回收）；通用表格基线/工具类收回并作用域化 | style.css 残留 classic 主题特例进一步归套件（P2-06 收尾） |
| ui.js（桥接/模板） | 业务界面模板、页面布局、控件事件→业务动作、窗口 chrome 原生适配注入、视图渲染/表单读写/事件接线 | zwin98-tabselect→switchTab；fillLastVisible→refloatGrids；列宽持久化经 gridController；窗口实例 window.initWindowChrome（Z().call 注入原生适配）；renderRuntimeSelects/renderShellIcons/renderAbout/renderWindows/renderActiveWindows/renderProfileList/fillProfileForm/readProfileForm/refreshLogs/setStatus/showEditor/updateEditorButtons/bindAppEvents（经 ZAPP 领域数据/操作 + ZW98UI.gridCell/iconCell 桥接）；riot 选项页声明式模板为结构单一来源 | defineJsCall（onNewProfileFromWindow/onFinderPick）DOM 部分、contextmenu 构建、applyBootstrap version/brandIcon DOM、列宽持久化 DOM 测量待迁（P1-02 剩余） |
| app.js（数据/领域） | 数据模型、查询/保存/领域操作、持久化、领域编排 | tab 绑定/empty-cell 假行/逐表 bind*/fillLastColumn 移除；GLYPH+syncWindowGlyph 移入套件；render*/表单读写/视图状态/事件接线改委托；__probe+常驻 mouse 记录移出至 probe.js；领域操作封装（restoreWindow/deleteProfileByName/setShellIconHidden） | 849→622 行；仍含 defineJsCall/contextmenu/applyBootstrap/列宽持久化的 $() 解包 __inner（P1-03 剩余） |
| probe.js（调试探针，非产品业务层） | 原生 WM_APP+13 触发的渲染状态探针 + 测试日志机制（常驻 mouse 记录） | 从 app.js 移出；仅开发开关（__ZTRAYIT_DEV / ?zdev=1）下经 __installProbe(ctx) 注入闭包上下文安装；产品不加载 | — |
| zi18n | 通用翻译机制 | apply 保存原始键（__ziKey/__ziPh），换表再 apply 仍按原键翻译 | — |
| znative_bridge | 通信 | 不变 | — |

## 三、按审查项状态（已完成 / 证据 / 剩余）

- P1-01 构造器根基：已完成。registerCE 用 ES6 class（super() 先行）+ 统一 connectedCallback；
  证据：工作树 contract 复核 errorCount=0（基线 a78d51f 为 8）；coverage no-pageerror-or-console-error pass。
- P1-02 三层边界：大部分完成（round128 迁移全部 render*/表单/视图状态/事件接线）。ui.js 接管
  tabselect/refloatGrids/列宽持久化/窗口 chrome 原生适配注入，并迁入 renderRuntimeSelects/
  renderShellIcons/renderAbout/renderWindows/renderActiveWindows/renderProfileList/fillProfileForm/
  readProfileForm/refreshLogs/setStatus/showEditor/updateEditorButtons/bindAppEvents 的 DOM 构建与事件
  接线（app 只留委托入口，经 ZAPP 领域数据/操作桥接；通用单元格归套件 ZW98UI.gridCell/iconCell；托盘
  变更由领域 setShellIconHidden(iconKey,hidden) 封装原生调用+刷新，ui 只提供事件参数）。app.js 由 849
  行降至 622 行。证据：headless 五页渲染（winRows/awRows/profile 表单/日志文本）、app-structure 两主题
  8/8、fixture totalDiffs=0。剩余：defineJsCall 原生→页面事件（onNewProfileFromWindow/onFinderPick）的
  DOM 部分、contextmenu 右键菜单构建、applyBootstrap 的 version/brandIcon DOM、列宽持久化
  tableWidths/saveUiPrefs/restoreColWidths 的 DOM 测量进一步迁 ui。
- P1-03 公共契约：大部分完成。值/状态接口（value/checked/disabled/focus，含连接前缓存回放）与 ID 唯一
  在套件实现并复核；render*/表单读写/视图状态/事件接线已迁 ui（ui 为桥接层，经组件值/事件 + 领域 API）。
  证据：headless 表单填写/读取、五页渲染、app-structure。剩余：app.js 业务 $() 在事件处理
  （onOptionChanged/startStopLogTimer）、defineJsCall、contextmenu、applyBootstrap、列宽持久化中仍解包
  __inner / 操作内部 DOM，全面清除待上述剩余迁移完成。
- P2-04 声明式行为：部分完成。tab 点击组件自响应并发 tabselect（activePage 切到 "two"）；menuitem
  title/label 即文本。剩余：菜单项动作/选项/列表行仍部分在 app.js 命令式拼装。
- P2-05 窗口实例：已完成（套件层，round128 补齐 destroy/ID）。ZW98UI.createWindow(opts) 返回窗口实例，
  作用域限定 opts.root：按类在 root 内查找标题栏/系统按钮/缩放柄，buildTitleButtons 不再生成公开固定
  ID（多窗口/多标题栏不冲突）；外框类与八边缩放柄由实例生成；最大化/恢复字形（BTN_DEFS.max.
  path/restorePath）由实例按状态切换（业务不再内嵌 SVG）；焦点失焦/拖动/缩放/系统按钮齐备。destroy()
  成对回收：移除全部监听、清 syncGlyph 延时回调、删除实例生成的缩放柄 DOM（不仅清引用），可反复
  创建/销毁不累积。原生适配由 ui.js window.initWindowChrome 经 Z().call 注入。证据：tests/window-
  instance.cjs（双窗口独立、before=8/afterDestroy=0/afterRecreate=8 不累积、无重复 ID、字形按状态切换、
  destroy 清延时回调）；复现脚本 blue-ztrayit-round127-window.cjs 由 8/8/16+3重复ID 转为 8/0/8+0；
  应用内 probe tbar=done、三 titlebtn svgRect=16x16。
- P2-06 样式归属：部分完成（round129 按剩余实情下调）。通用表格基线、th/td、th+th、.mono、img.icon16、
  user-select、td.empty-cell、classic 标题栏文字/图标特例与系统按钮组定位已收回 zwin98ui.css；
  round129 进一步把 .profile-del 控件形态（padding/font-size/line-height/border-radius/flex/经典 bevel）
  收回套件变体 .zwin98-button--icon（业务只留删除领域 hover 态），#awTable/#winTable 的 table-layout:fixed/
  td 截断/列分隔收回套件变体 .zwin98-grid--fixed（宿主 zwin98-grid 变体类声明，套件 upgrader 传播到内层
  table）。剩余：.profile-main 行内容截断/flex 仍在业务（行布局与领域内容混合），零散控件形态微调待继续。
  证据：fixture 结构快照 totalDiffs=0（变体复现同计算样式）、截图对照 pass、app-structure 两主题 8/8。
- P2-07 i18n 原键：已完成。证据：contract 复核 k 先"中文"再换{English}后 localized="English"。
- P2-08 整页验收门槛：已完成（Chrome/mock 证据，round128 补齐历史对照与采样修正）。两套测试：
  (a) tests/fixture-baseline.cjs 准确标为「当前结构快照防回归」（kind=structure-snapshot-anti-regression）：
  显式 window.native mock 固定 fixture，五页×两主题采集活动页真实渲染盒（非 display:contents 宿主）、
  内部真实控件盒、活动页作用域 th/table、profiles 选中配置并展开编辑器、page.mouse 真实按下/释放产生
  :active、窗口实例 setActive 焦点失焦状态、独立 errorCount=0；与 tests/baseline/<theme>.json 逐项比较，
  compare 模式缺基线必须失败（不自动生成后以 0 差异通过），--update 才生成。
  (b) tests/fixture-screenshot.cjs 历史整窗截图对照（round129 重做验收条件）：同 fixture/尺寸(880x637)/
  字体/主题，五页整窗截图对稳定历史版本（git 工作树 014ef75，基线+manifest 存 tests/shots/historical/）。
  对齐页面状态：五页均断言实际 activePage（找不到 tab/page 即失败）；profiles 两侧都先截未选中空态、再
  选中同一 fixture 配置并确认字段/flags 值一致后截图。尺寸不等即失败（不裁边）。去掉整页无上限豁免与
  无边界 EXPECTED：chrome 带（0-70px，s=0）与内容区（垂直平移配准搜索最佳 shift 后）分别按有界容差
  （CHROME_TOL/CONTENT_TOL）门槛，超阈即失败；逐带差异+最佳 shift+before/after/diff 图（tmp/shots-review/）
  供审阅，不以 unexplained=0 替代实际相同。manifest 记录源 commit/fixture/浏览器/viewport/容差参数，
  对照时校验一致（provenance）。014ef75 页签在标题栏内、当前为独立页签行致内容整体下移，故内容区先垂直
  配准再比较。二者纳入 npm run test:all。真实 WebView2 验收另由应用内 probe（0x800D）报告，分开。
  证据：pass=true、failures=0（chrome 3-30%、配准后内容 2-10.7%，均在有界容差内）。
- P3-09 清理重复/测试侵入：已完成（round128 补齐开发开关隔离）。__probe/__probeInner/__jsErr/error
  监听 + 常驻 mousedown/mousemove 调试记录（__mdLog/__mmLog）全部移出 app.js 至独立 src/ui/web/probe.js。
  探针经明确开发开关安装：index.html 仅当 window.__ZTRAYIT_DEV（_DEBUG 引导脚本置位）或 ?zdev=1 时
  document.write 加载 probe.js；app.js 末仅开关下 window.__installProbe(ctx) 注入闭包上下文。正常产品
  加载不装探针；ZAPP 不再暴露探针专用 DOM 耦合 API（$/menu/tableWidths/awColWidthsValue/fillProfileForm/
  showConfirm/hideConfirm 改由 __installProbe(ctx) 仅开发时注入，ZAPP 只留 call/领域数据/编排）。选项页
  结构单一来源为 ui.js riot 声明式模板，index.html #page-options 仅留空宿主（riotMount 清空重建）。
  证据：probe headless（?zdev=1）60 字段无 probeErr；产品默认（无开关）不加载 probe.js、app-structure/
  fixture 正常；应用内 debug 构建 probe（0x800D）正常，保留真实 WebView2 开发验证能力。

## 四、验证入口

- `npm test` → tests/kit-coverage.cjs：12 项（formfield 双字段、嵌套同名隔离、checkbox 文案点击、
  slider 双路径、grid 空态/行委托/容器填充/变宽、resizer 几何+真实鼠标拖动、双主题、confirm 声明式、
  no-pageerror）。fill 探针改为轮询布局稳定，消除主题切换 reflow 抖动。
- `npm run test:lifecycle` → tests/lifecycle.cjs：连接前设值回放、连接前后 focus 不递归、Riot 后补
  填充归入内部、真实 remove/reappend 保值·文案·子节点·回调（grid 重挂单次触发）、真脱离 __release、
  重挂 __rewire（16 项）。
- `npm run test:structure` → tests/app-structure.cjs：完整应用首次挂载 + 显式 window.native mock +
  真实点击页签流程；断言页签条可见、五页可切换、五 group 内容归入 fieldset、三运行时 formfield 生成
  标签、选项页 scroll 不散架、零 pageerror（两主题各 8 项）。
- `npm run test:fixture` → tests/fixture-baseline.cjs：固定 fixture 五页×两主题结构性指标对
  tests/baseline/<theme>.json 逐项比较（首次加载/缩放后/焦点与按下状态），输出差异清单，有差异
  exitCode=1；`--update` 重生成基线。Chrome/mock 证据；真实 WebView2 验收另由应用内 probe 报告。
- `npm run test:all`：上述四套依次执行（kit-coverage、lifecycle、app-structure、fixture-baseline）。
- src/ui/web/demo.html：独立套件双主题 demo（不载 app.js/style.css）。
- 应用内 probe（0x800D，probe.js）：upErr/riotLife/domDbg/contextMenu/confirm/chkDbg（真实 WebView2 证据）。

## 五、round125 生命周期回归修复（P1）

复查发现 ead78c5 引入的新 P1：CE `connectedCallback` 在 Riot 尚未填完子节点时即 upgrade 并永久设
__done，导致真实应用五个 group「fieldset 只有 legend、内容变成兄弟」、三个运行时 formfield __done
但无 __field（标签不生成）、选项页 scrollHeight 由 733 涨到 1050。修复（统一 Riot 与 CE 的 DOM 所有权，
非一次性 setTimeout 掩盖）：

1. 内容更新机制：全局 MutationObserver 在子节点加入时调用父宿主 `__resync`；defineCE 的 __resync 把
   散落子节点收进内部结构（遍历 childNodes，跳过 inner 后 appendChild 归位）。Riot 升级后向旧宿主补写
   的内容因此正确落入组件内部。
2. 公共接口连接前缓存回放：registerCE 原型 setter 在 __inner 未就绪时缓存到 __pend，defineCE 升级时
   回放 value/checked/disabled 到内部控件。修复「先 value=… 再 append 后值变空」。
3. focus 回落：`focus()` 在 __inner 缺失时回落 `HTMLElement.prototype.focus.call(this)`，消除 listbox
   递归 RangeError。
4. 清理（round126 修正为区分情形，见下）：registerCE `disconnectedCallback` 不再直接破坏性拆除，
   改为延迟检查最终连接状态；确认脱离才 `__release` 回收 observer/监听（内容保留），重挂 `__rewire`
   重连；显式 `destroy()` 才 `__dispose` 完整拆除。
5. 业务空安全：app.js refreshLogs 与 onAllReady 绑定块改空安全（元素未产出时不抛 null），消除首次挂载
   pageerror。

证据（round125）：tests/lifecycle.cjs、tests/app-structure.cjs、tests/kit-coverage.cjs 全过；应用内
probe upErr=none、riotLife err=none、domDbg grid hostKids=1；选项页 scrollHeight 738（基线 733）。

### round126 修正：普通搬动不再销毁内容（P1 验收阻塞）

复查发现 round125 的 `disconnectedCallback→__dispose` 过于激进：普通 DOM 搬动/重排即销毁真实内容。
具体回归与修复：

- [P1] 移动丢状态/文案：input value=initial→user-edited 后从容器 a 移到 b，value 回退 initial；button
  文本 Save 移动后变空；group 移除再 append 内部 input 子节点消失。根因 __dispose 直接 removeChild(__inner)
  把正文/子组件删掉，connectedCallback 再造只剩属性。修复：disconnectedCallback 非破坏性（保留 __inner/
  __done/监听/状态），普通搬动 connectedCallback 因 __done 已真而跳过，内容/状态/文案完整保留。
- [P1] 完整应用回归：顶部页签条消失、点 windows/activewin/profiles/logs 停留 options、每主题一次
  「Cannot set properties of null (setting 'value')」。根因组件搬动中被销毁。修复后五页×两主题全部可
  切换、页签条可见、零 pageerror（tests/app-structure.cjs 以显式 window.native mock + 真实点击断言）。
- [P2] 脱离后公共接口抛错：input.remove() 后读/写 value 抛 null。修复：getter/setter 对 __inner 缺失
  防御性回落 __pend（始终为对象，不再置 null），脱离后读写不抛错且保留最新值。
- [P2] 旧 grid 控制器仍被调用：remove 再 append 后一次点击触发新旧两个回调。根因 __dispose 复位
  __done 致升级重跑、tbody 行委托重复接线。修复：非破坏性 disconnect 使 __done 保持真、不重复接线；
  grid __release/__rewire 成对释放/重连行委托、列宽、空态 observer、ResizeObserver。

证据（round126）：tests/lifecycle.cjs 16/16（含 reparent 保值/文案、detached 读写不抛错且保留最新、
group 重挂子节点不丢、grid 重挂单次触发、真脱离 __release、重挂 __rewire 单次触发）；
tests/app-structure.cjs 两主题 8/8（页签条可见、五页可切换、group 内容归内、formfield 绑定、scroll
不散架、零 pageerror）；tests/kit-coverage.cjs 12/12；应用内 probe upErr=none、riotLife err=none。
复现脚本 %TEMP%\blue-ztrayit-round125-remount.cjs 四项全部转为通过。

## 五之二、round127 五大项集中交付（P1-02/P1-03、P2-05、P2-06、P2-08、P3-09）

承接 round126 生命周期验收关闭后，按原清单集中推进五项，证据如下（Chrome/mock 与应用内 WebView2
probe 分开报告）：

- P3-09（完成）：__probe/__probeInner/__jsErr/error 监听（约 756 行）从 app.js 移出至独立
  src/ui/web/probe.js，经公共 API window.ZAPP 驱动真实应用（ZAPP 增补 $/call/menu/tableWidths/
  awColWidthsValue/fillProfileForm/saveProfile/showConfirm/hideConfirm/deleteProfile 最小表面）；
  app.js 末仅 window.__installProbe() 触发，index.html 在 app.js 前加载 probe.js。选项页结构单一
  来源为 ui.js riot 声明式模板，index.html #page-options 仅留空宿主（riotMount 清空重建）。
  证据：probe headless 60 字段无 probeErr、应用内 probe 正常、app-structure 两主题 8/8。
- P2-05（完成，套件层）：ZW98UI.createWindow(opts) 窗口实例——root 作用域、按类查找标题栏/系统按钮/
  缩放柄（去全局固定 ID）、外框类与八边缩放柄由实例生成（去 kit-load 隐式 body 副作用）、最大化/
  恢复字形由实例按状态切换（BTN_DEFS.max.path/restorePath，业务不再内嵌 SVG）、焦点失焦/拖动/缩放/
  系统按钮齐备、destroy() 成对回收监听；原生适配由 ui.js window.initWindowChrome 经 Z().call 注入。
  证据：headless hasInst/8 柄/frame/glyph/windowCommand 验证；应用内 probe tbar=done、三 titlebtn
  svgRect=16x16。
- P2-06（基本完成）：通用表格基线（table.zwin98-grid）、th/td、th+th、.mono、img.icon16、user-select、
  td.empty-cell 收回 zwin98ui.css 并作用域化到 .zwin98-grid；style.css 只留页面布局与领域映射。
  证据：fixture 基线 compare totalDiffs=0（外观保持）。剩余 classic 主题少量特例。
- P2-08（完成，Chrome/mock 证据）：tests/fixture-baseline.cjs 固定 fixture 五页×两主题结构性指标对
  稳定基线逐项比较（首次加载/缩放后/焦点与按下状态），输出差异清单、有差异 exitCode=1，纳入
  test:all；真实 WebView2 验收另由应用内 probe 报告。证据：基线确定性 compare totalDiffs=0。
- P1-02/P1-03（部分完成）：renderRuntimeSelects（运行时下拉）、renderShellIcons（托盘图标列表）、
  renderAbout（关于页版本号）的 DOM 构建迁 ui.js（app 留委托入口，从 Z().boot()/shellIcons()/
  shellEnabled() 取领域数据），确立并多函数落地 render→ui 迁移范式；证据 headless 运行时下拉正确
  填充（zh-CN/en、DEBUG/INFO/WARN、scanInterval=3000）、shellRows 2 行、aboutVersion=9.9.9。剩余
  renderWindows/renderActiveWindows/renderProfileList/fillProfileForm/readProfileForm/refreshLogs 视图
  职责迁入 ui.js，业务 $() 解包 __inner 改走宿主公共接口。

回归：npm run test:all 四套全过（kit-coverage 12/12、lifecycle 16/16、app-structure 两主题 8/8、
fixture totalDiffs=0）；应用内 probe upErr=none、riotLife err=none、tbar=done、domDbg grid hostKids=1。

## 六、R1–R6 逐条状态

- R1 套件拥有结构/双主题/状态/交互/生命周期：套件层已完成。结构/双主题/状态/交互归套件；生命周期
  经 round126 修正为区分同文档 reparent（保留内容/状态）、确认脱离（__release 回收 observer/监听、
  内容保留）、显式 destroy()（__dispose 完整拆除）；grid/menu/confirm/splitter 控制器成对释放，重挂
  不重复接线、旧闭包不残留。剩余：业务侧仍持有部分实例引用，应改经控制器并在卸载时置空。
- R2 声明式 Riot UI 无 npm 构建：基本完成。Riot 后补填充经 __resync 正确归位；选项页结构单一来源为
  ui.js riot 声明式模板，index.html 仅留空宿主（round127 P3-09 消除静态/Riot 并存）。
- R3 分层 zwin98ui/ui.js/app.js/znative_bridge/zi18n/probe.js：部分完成。tabselect/refloatGrids/列宽
  持久化/窗口 chrome 原生适配/renderRuntimeSelects 已迁 ui.js；__probe 移出至 probe.js；renderWindows/
  renderActiveWindows/renderProfileList/renderShellIcons/renderAbout/fillProfileForm/readProfileForm/
  refreshLogs 视图职责仍在 app.js（P1-02 剩余）。
- R4 组件自有内部（SVG/焦点/拖拽/菜单/表头/空态/截断/窗口字形）：已完成于套件层（字形含最大化/恢复、
  焦点回落、拖拽、菜单控制器、表头、空态、截断、窗口实例字形均在 zwin98ui.js）；业务侧 $() 解包
  __inner 待清理（P1-03）。
- R5 固定 fixture 五页×两主题对历史基线逐项差异：已完成（Chrome/mock 证据）。tests/fixture-baseline.cjs
  对稳定基线逐项比较并输出差异清单（首次加载/缩放后/焦点与按下状态），纳入 test:all；真实 WebView2
  验收另由应用内 probe 报告（P2-08）。
- R6 每项验收覆盖：已完成于套件（四套测试 test:all + 应用内 probe）；业务整体首次挂载与五页切换断言
  纳入 test:structure，fixture 基线纳入 test:fixture。

## 七、复合控件契约补充（属性/默认值/事件/插槽/卸载）

下列复合控件在套件层的具体约定（默认值均为「无/未设」除非注明）：

- zwin98-listbox：插槽=option/行子元素；无公共属性；事件=原生 change/click 透传；卸载=__dispose 无
  （无持久 observer）；focus() 回落原生。
- zwin98-group：属性 label（图例文本/i18n 键）、active；插槽=表单内容子元素（升级后由 __resync 归入
  fieldset）；事件=无；卸载=__dispose 移除 fieldset、复位。
- zwin98-titlebar：属性 title/icon；插槽=标题文本与 zwin98-titlebtn 子元素；事件=无（窗口按钮由窗口
  实例处理）；卸载=__dispose 移除内部结构。
- zwin98-panel：属性 label/active；插槽=面板体子元素；事件=无；卸载=__dispose。
- zwin98-toolbar：插槽=工具按钮子元素；无属性；事件=原生 click 透传；卸载=__dispose。
- zwin98-formrow：插槽=标签+控件组合；无属性；事件=无；卸载=__dispose。
- zwin98-statusbar：插槽=状态文本/进度子元素；无属性；事件=无；卸载=__dispose。
- zwin98-optgrid/opttext/checkrow：选项页专用；optcheckrow 跨度由 ZW98UI.fixOptSpans 处理；
  checkrow 状态 class 由套件同步；卸载=__dispose。
- 复选区逻辑容器（r165 退役 zwin98-optchecks）：裸 `<div id="optChecks"|"pfFlags">`，display:contents 布局中性；
  仅作 DOM 作用域（收集/fixOptSpans 查询根）与经典主题网格摆位钩子（style.css #optChecks 子选择器）；可见组件链为 group→fieldset→optgrid→check。
- zwin98-tabpage：属性 bind/active/label；事件=无（由 tabstrip/selectTabIn 驱动）；卸载=__dispose。
- zwin98-titlebtn：属性变体 class（win-close/win-max/win-min/win-help）；插槽=图标字形；事件=click 透传
  窗口实例；卸载=__dispose。

注：上述「卸载=__dispose」指 registerCE.disconnectedCallback 触发；当前 defineCE 系控件均已挂 __dispose，
defineSelfCE 系（display:contents 包装）无内部结构故无需清理。业务侧若长期持有控制器引用，应在卸载时
置空（grid/menu/confirm/splitter 控制器提供 dispose/hide）。

## 八、round149 外观残差与证据边界（open 清单，保留）

门槛语义：`tests/fixture-screenshot.cjs pass=true` 指 12 份采集（10 page×theme + 2 profiles 空态）的
raw 同坐标逐带差异全部 ≤ bandTolPct（8%，噪声标定 max(8, 2×噪声)，当前同版噪声 0）；**不等于原始逐带
差异清零、不等于像素完全一致**。仍有实际图像差异，逐份保留如下（open，不从残差清单删除）：

| 采集 | rawBandDiffPct（带0-5，带高 106px 自 y0） |
|---|---|
| classic/options | [0.71,0.05,0,1.28,0,0] |
| classic/windows | [0.71,0,0,0,0,0] |
| classic/activewin | [1.5,0,0,0,0,0] |
| classic/profiles | [2.47,0.17,0,0,0,0.05] |
| classic/profiles 空态 | [1.74,0.17,1.63,1.18,0,0] |
| classic/logs | [1.34,0,0,0,0,0] |
| web/options | [0.17,0,0,0.41,0.29,0.91] |
| web/windows | [0.17,0,0,0,0,0] |
| web/activewin | [1.03,0,0,0,0,0] |
| web/profiles | [0.17,0.46,0.29,0,0,0] |
| web/profiles 空态 | [0.17,0,0,0,0,0] |
| web/logs | [0.87,0.1,0,0,0,0] |

round149 已关闭项（均附实测因果证据，非归因假设）：

1. web 页签行左偏：历史 active 页签蓝区左缘 x131、当前 x121（像素实测）→ tabstrip margin-left 120→130；
   web b0 3.82-4.7 → 0.17-1.03。
2. classic 页签文本行下移：当前 flex 居中 14px 行盒（字形 y29-39）vs 历史静态 padding 3/9/6 顶置行盒
   （字形 y26-37）→ classic 页签盒模型改回历史盒模型；classic b0 2.15-2.91 → 0.71-1.5。
3. classic 输入/下拉文字字号：当前套件 13px vs 历史 11px（"Review fixture" 墨迹跨度 78 vs 66px 实测）→
   classic 套件 input/select 11px；classic/profiles b1 4.68→0.17、options b1 0.31→0.05。
4. web/profiles 空态：历史空态行为按主题分（classic 显示空编辑器+空态提示共存；web 隐藏编辑器仅留提示）→
   首挂按主题应用空态编辑器可见性；6.59→0.17。
5. round148 残差原因 2「±1px 字形度量属渲染器差异」被证伪：同一 Chrome 159.0.8154.58 下运行 014ef75
   worktree 代码，opt-text x74 w130、input x53 与当前代码完全一致；checkrow 列 ±1 实为修复前空 label 前导
   间隙，修复后该组行像素差 0。非渲染器差异。

剩余 open（继续按原外观保持要求收尾，附当前实测值）：

1. classic b0 残差（options/windows 0.71、activewin 1.5、logs 1.34、profiles 2.47）：标题栏文本行 y4-17
   （48/行）、面板/工具条顶行 y51-69（32-94/行）、编辑器首输入框顶边框行 y74-78（40-297/行单行）的
   ±1px 线位/字形放置差；未归因到单一控件，列为 open。
2. classic/profiles 空态 b2/b3（1.63/1.18）与 classic/options b3（1.28）：特定文本/线行亚像素差；open。
3. web 系统按钮字形行 y19-30（7-23/行）±1px；open。
4. web/options b5 0.91、web/logs b0 0.87、web/profiles b1/b2 0.46/0.29：亚像素；open。

证据保留：逐页 before/after/diff/noise-diff 图在 tmp/shots-review/（`node tests/fixture-screenshot.cjs`
可重生成；tmp 在 gitignore，不入库）；库内副本 docs/images/residual-round148/ 随每轮刷新（round149 状态）；
历史基线 tests/shots/historical/（含 manifest）；复现脚本 %TEMP%\blue-ztrayit-round147-*.cjs 与
tmp/histprobe.cjs（历史 worktree 代码在当前 Chrome 下的盒模型测量）。

证据边界（不混同）：

- 自动证据 = Chrome headless + 固定 window.native mock + Node VM（domain-vm）：覆盖组件行为、结构快照、
  领域链与截图门槛；round147 外观契约修复与 round148 checkrow 原生 label 所有权（tests/label-click.cjs）
  属已关闭功能项，不重复交付。
- 独立证据轨（待做，不以自动测试替代）：真实 WebView2 整窗验收（应用内 probe 0x800D 报告）+ 真机交互
  验收（真实鼠标/键盘/托盘/菜单/拖动）。

## 九、声明式组件契约（r243，zui-* 声明路径）

组件定义＝定义基于输入产生真实 DOM 结构的过程（r243 裁定）。本节为 zui-* 声明路径的系统抽象；
第一~八节为 zwin98-* 历史契约（仍有效于旧路径组件）。

### 9.1 输入（业务提供的四类）

1. 宿主属性声明（静态 markup）：配置类（title/icon/label/size/color 等）；契约类
   （confirm/padding/bind/visible/value/checked/disabled 等）；行形状引用 item="模板名"。
2. markup 子节点：内容输入（写在宿主内；解释器按族规则归位内层控件或留宿主层）。
3. 运行时数据：ZUI.itemRows(host, data[], actMap)——数据数组逐项物化行；actMap 注册业务动作函数。
4. 公共接口：host.value/checked/disabled/focus 代理（registerCustomElement）。

### 9.2 访问 API（谁读输入）

- 解释器：宿主属性（if 三档条件、属性镜像、onUpgrade 的 api 参数）。
- api 取值族：string/number/bool/icon/i18n/nonglyph(host,key)、attrScope(host)。
- $ 门面：$(sel,context) 命名访问器 .text/.title/.d/.attr/.on（幂等＋空跳＋首命中＋去重接线）。
- ZUI.itemRows：把数据喂进模板内 field/valfield/val-<attr>/sel/sel-class/act 声明；模板名解析＝
  宿主 item 属性＞tag-item 默认；查找序＝套件 DEFS_ITEM＞文档 template（业务页可自带形状）。
- 动作：actMap（item 行点击）＋既有属性约定（confirm/contextmenu）＋控制器 onResult。

### 9.3 模板内声明标记（行/形状结构）

field（文本内容）、valfield（value 属性）、val-<attr>="<键>"（任意属性按键取值）、
sel/sel-class（选中态：option 设 selected、其余加类）、act（点击动作名，行根与后代同权）、
@if 三档（裸名存在／名:检查器／完整表达式）、普通 live 属性照抄克隆。行根节点自身带声明
（option/li 根），与后代一同处理。

### 9.4 输出契约（组件保证）

真实 DOM 形状＝模板嵌套结构（live 次序）；kit 类与 −ctl id；几何/状态镜像；公共接口代理；
事件发出（zui-tabselect 等）；生命周期钩子（__resync 归位、__release/__rewire、__dispose）。

### 9.5 族规则

- materialize：内层控件＋内容区（宿主子节点归内层）；
- self：宿主即组件（空模板推断，类名＝标签名）；
- item：行形状模板（9.3 标记；item 属性可换形状）；
- 行为/布局族（11 个）：JS 控制器，输入同为属性/数据。

### 9.6 归属边界

- 套件拥有：结构、条件、挂载次序、行为守卫、kit 类、行形状模板（含 profile-item 等业务形状
  模板——类归套件定义，业务页仅以 item 属性引用，r188 业务 markup 无 class）。
- 业务拥有：输入（属性、子节点、数据、动作函数）；不触底层接口（__inner/__resync 等）。

### 9.7 框架边界（r243 裁定；r244 执行）

zui.js 只提供：框架性 API、模板解析、驱动产生真实 DOM；不含任何单个组件的细节逻辑。
现仍居 zui.js 的组件细节 helper（r244 迁入定义脚本/组件模块）：bindFieldLabel、makeLegend、
injectIcon、ensureLabelSpan、applyLabelStyle、setSlider/syncSliderOutput、selectTabIn、
buildTitleButtons、KIT_ICONS 字形表。