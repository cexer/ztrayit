# ZTrayIt 组件化公共契约与职责迁移（审查基线 a78d51f 之后）

本文是集中可审查结果：公共组件契约、三层职责迁移表、以及按 R1–R6 与 P1-01~P3-09
的已完成/证据/剩余状态。验证入口：`npm test`（tests/kit-coverage.cjs，12 项）、
`tests/` 独立套件 demo（src/ui/web/demo.html，不载 app.js/style.css）、应用内 probe。

## 一、公共组件契约（props / 事件 / 子节点 / 销毁）

所有 zwin98-* 自定义元素经统一 `registerCE(tag)` 注册：ES6 `class extends HTMLElement`
（`constructor(){super();}` 先行）、`connectedCallback` 触发升级；并在原型上暴露公共
接口 `value` / `checked` / `disabled`（getter/setter 代理内部真实控件）与 `focus()`。
业务不穿透组件内部 DOM、不读 `__inner`。

| 组件 | 声明属性（接口） | 发出事件 | 子节点约定 | 销毁/卸载 |
| --- | --- | --- | --- | --- |
| zwin98-input/select/slider/check | value/checked/disabled/placeholder/title | 原生 change/input | 无（materialize 内部控件） | 随宿主移除 |
| zwin98-btn | icon（KIT_ICONS 名）/title/disabled | 原生 click | 文本子节点为标签 | 随宿主移除 |
| zwin98-tab | data-tab/active/icon | `zwin98-tabselect`(detail.name) | 文本子节点为标签 | 随宿主移除 |
| zwin98-tabpage | data-page/active/label | — | 页面内容 | 随宿主移除 |
| zwin98-tabstrip | — | 透传 tabselect | zwin98-tab 子元素 | 随宿主移除 |
| zwin98-menu | visible | 透传 item click | zwin98-menuitem/menusep | menuController().dispose() |
| zwin98-menuitem | title/label（可见文本回落 title/label） | click→hide+fn | 文本 | 随宿主移除 |
| zwin98-confirm | visible/title/buttons（语义名 \| 分隔）/正文 | onResult(name)（经控制器） | 声明正文被消费 | confirmController().hide() |
| zwin98-formfield | label（i18n 键）/text（覆盖文本） | 原生 input/change | 首个控件子元素 | 随宿主移除 |
| zwin98-grid | selectable/resizable/empty（选择器） | gridController().onResize/onRowSelect | 内部 table（colgroup/thead/tbody） | 随宿主移除 |
| zwin98-splitter | data-min/data-max | onResize(width)（经控制器） | 前一兄弟为左栏 | 随宿主移除 |
| zwin98-listbox / empty / hint / textbox / logmeta / toolbar / formrow / checkrow / optgrid / opttext / iconcell / rangecell / rangeval / editor / optchecks / group / statusbar / titlebar / titlebtn / panel | 见各自样式/结构注释 | — | — | — |

控制器（实例化，多实例互不干扰）：`confirmController(el)`、`menuController(el)`（show/hide/autoHide/dispose）、
`splitterController(el)`、`gridController(el)`、`selectTabIn(strip,name)`、`showPageIn(root,name)`。

## 二、三层职责迁移表

| 层 | 职责 | 已迁移内容 | 剩余 |
| --- | --- | --- | --- |
| zwin98ui（套件） | 结构/双主题外观/状态/交互/生命周期；SVG 字形；空态/截断/列宽/行选/菜单/分栏/窗口手柄 | 构造器与生命周期统一；value/checked/disabled/focus 公共接口；ID 唯一（FORWARD 去 id）；声明式 tab 点击与 tabselect 事件；menuitem 文本回落；grid 声明接线；表单字段 label 关联；i18n 原键保存 | 窗口实例化（P2-05）、style.css 残留作用域化（P2-06）部分 |
| ui.js（桥接/模板） | 业务界面模板、页面布局、控件事件→业务动作 | zwin98-tabselect 监听→switchTab；fillLastVisible→refloatGrids；列宽持久化经 gridController | renderWindows/renderActiveWindows/renderShellIcons/renderProfileList/fillProfileForm/renderRuntimeSelects/refreshLogs 的视图职责尚未全部迁入（P1-02） |
| app.js（数据/领域） | 数据模型、查询/保存/领域操作、持久化 | tab 点击绑定移除；empty-cell 假行移除；逐表 fillLastColumn/bindColumnResize/bindRowSelect 移除 | 仍含渲染 DOM 与 __probe 测试侵入（P1-02/P3-09） |
| zi18n | 通用翻译机制 | apply 保存原始键（__ziKey/__ziPh），换表再 apply 仍按原键翻译 | — |
| znative_bridge | 通信 | 不变 | — |

## 三、按审查项状态（已完成 / 证据 / 剩余）

- P1-01 构造器根基：已完成。registerCE 用 ES6 class（super() 先行）+ 统一 connectedCallback；
  证据：工作树 contract 复核 errorCount=0（基线 a78d51f 为 8）；coverage no-pageerror-or-console-error pass。
- P1-02 三层边界：部分完成。已删 app.js 的 tab 绑定、empty-cell 假行、逐表 bind*/fillLastColumn；
  ui.js 接管 tabselect/refloatGrids/列宽持久化。剩余：render* 视图职责整体迁入 ui.js、app.js 纯化为
  数据/领域输入输出（不访问 document/__inner/CSS 类）。
- P1-03 公共契约：已完成（值/状态接口 + ID 唯一）。证据：contract 复核 host.value 读写代理内部控件、
  duplicateId=false、menuText="Delete"。剩余：业务侧全面改用公共接口替代残留 __inner 解包。
- P2-04 声明式行为：部分完成。tab 点击组件自响应并发 tabselect（activePage 切到 "two"）；menuitem
  title/label 即文本。剩余：菜单项动作/选项/列表行仍部分在 app.js 命令式拼装。
- P2-05 窗口实例：剩余。initWindowChrome 仍全局查 header/固定三按钮 id；GLYPH_MAX/RESTORE 仍在 app.js。
  目标：窗口外框/焦点/拖动/按钮/缩放归明确窗口实例，原生适配由 ui 注入。
- P2-06 样式归属：部分完成。表头 position:relative、组件外观已归套件；剩余 style.css 通用 table/th/td、
  button、body 全局规则作用域化，win-controls/titlebar span/img/toolbarlabel/icon16/mono 归套件。
- P2-07 i18n 原键：已完成。证据：contract 复核 k 先"中文"再换{English}后 localized="English"。
- P2-08 整页验收门槛：部分完成。coverage 增加 pageerror/console.error 门槛与整窗 demo；剩余：固定
  fixture 五页×两主题图像回归与历史基线逐项差异说明（不读取真实窗口标题等私人数据）。
- P3-09 清理重复/测试侵入：部分完成。选项页静态模板与 Riot 模板并存待统一；app.js __probe（约 750 行）
  待移出产品业务层到独立测试/开发入口。

## 四、验证入口

- `npm test` → tests/kit-coverage.cjs：12 项（formfield 双字段、嵌套同名隔离、checkbox 文案点击、
  slider 双路径、grid 空态/行委托/容器填充/变宽、resizer 几何+真实鼠标拖动、双主题、confirm 声明式、
  no-pageerror）。
- src/ui/web/demo.html：独立套件双主题 demo（不载 app.js/style.css）。
- 应用内 probe（0x800D）：upErr/riotLife/domDbg/contextMenu/confirm。