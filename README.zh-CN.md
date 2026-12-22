# ZTrayIt

[English](README.md) · [下载最新 x64 版本](https://github.com/cexer/ztrayit/releases/latest)

ZTrayIt 是一个 Windows 桌面工具：把任意应用的窗口收进系统托盘，需要时一键恢复，并按应用管理托盘图标、窗口配置和 Shell 托盘图标。它是 [TrayIt! 4.6.5.5](http://www.trayit.com) 的独立重实现，使用 C++/Win32 和基于 [ZionJS](https://github.com/cexer/zionjs) 的本地 HTML 界面。

![全局页](docs/images/zh/shot_options.png)

## 快速开始

**使用发布包（普通用户推荐）：** 下载[最新 x64 版本](https://github.com/cexer/ztrayit/releases/latest)，完整解压后运行 `ztrayit.exe`。请保持所有文件在一起；首次运行会在同级创建 `settings/`（设置）和 `log/`（日志）。

**从源码运行（开发）：** 用 VS2022 执行 `build.bat`（Release x64），产物在 `bin/`，运行 `bin/ztrayit.exe`。源码运行时设置位于 `bin/settings/settings.xml` 与 `bin/settings/profiles.xml`，日志在 `bin/log/`。构建会从 `3rdparty/zionjs/bin` 复制运行库 DLL；部署时需要把 `bin/zionjs/` 与 `bin/ui/`、DLL 和语言资源放在一起。

系统要求：Windows 10 及以上、x64。可选构建工具：VS2022（MSVC）、64 位 Python 3（带 Pillow）和 Node.js（模板/WKE 测试）；重新生成工程需要 `PATH` 中有 `zmake`。

## 功能

### 托盘托管与恢复

- **按配置托管窗口：** 将匹配配置的应用窗口放入系统托盘（按配置采用隐藏或最小化语义）；托盘图标左键、分组图标菜单或右键菜单可恢复/隐藏/关闭/切换放入托盘/打开托管配置/选项/退出。
- **分组托盘图标：** 默认同一应用进程只占一个图标；组内多窗口时点击弹出窗口选择菜单（原版 TrayIt 行为）；是否合并同应用图标可配置。
- **临时进托盘：** Ctrl（或可配置的 Shift）+ 点击窗口最小化按钮 = 临时进入托盘；该图标菜单可隐藏、关闭、切换放入托盘或编辑窗口配置。
- **关闭到托盘：** 可设置点击主窗口关闭时隐藏到托盘而不退出；开机自启、自身托盘图标均可配置。

### 窗口配置与匹配

- 按进程名 + 类名/标题通配（子串语义）匹配，只托管命中的窗口。
- 每个配置支持图标文件与索引、透明度、置顶、分层、64 位兼容、启动时最小化/最大化/隐藏、启动属性、仅含子窗口、轮询/兜底等选项。
- 重命名配置时原地覆盖旧条目。**活动窗口**页枚举顶层窗口及图标；**Finder** 模式可点选窗口直接生成配置。

### 列表、布局与持久化

- 托管窗口、活动窗口、Shell 图标三张列表的列宽持久化到 `settings.xml`；容器缩小不压缩列宽，只有手动拖拽或末列补白才会改变列宽。表格行支持右键菜单、行内动作与空态提示。
- 表单与选项组使用显式布局（`hlayout`/`vlayout`、分组、页签页）；`share="label"` 让同组翻译标签按最宽项对齐。`app.xml`、ZUT 模板与业务脚本如何协作见 [UI 模板与接入指南](docs/zui-template.md)。

### 外观与语言

- **主题：** 在「全局 → 运行时 → 界面主题」选择 Win98（默认）、Windows XP（Luna 蓝色）、现代主题或自定义主题。启动时枚举可执行文件旁 `zionjs/themes/` 下的 CSS；主题名只允许字母、数字、连字符与下划线，添加新主题后重启生效。组件样式与 ZUT 放在同一目录，不进入主题下拉列表；详见 [ZionJS 主题指南](https://cexer.github.io/zionjs/zh/themes.html)。
- **语言：** 中文系统默认简体中文，其余默认英文，已保存的语言偏好优先。切换语言刷新界面文字且保留编辑状态。
- **Win98 外观参考：**[wieslawsoltes/Win98](https://github.com/wieslawsoltes/Win98)（MIT），见[截图](docs/images/zh/shot_options.png)。

### 诊断与 Shell 集成

- **日志页：** 选择最低日志级别（`trace/debug/info/warn/error/fatal`），查看最近日志、一键清空、打开日志目录。日志按天追加到 `bin/log/ztrayit-<日期>.log`（源码运行）或 `log/`（发布包）。
- **Shell 图标清理：** 用 `NIS_HIDDEN` 隐藏多余的 Shell 托盘图标（可配置）。
- **托管窗口与配置页：** 右键菜单随记录变化；配置编辑支持保存/还原/删除、脏状态提示与校验。

## 界面截图

以下为 Win98 主题与示例数据；托盘菜单展示两个隐藏窗口共用一个图标的情形。

| 托管窗口 | 活动窗口 |
| --- | --- |
| ![托管窗口页](docs/images/zh/shot_managed.png) | ![活动窗口页](docs/images/zh/shot_activewin.png) |

| 窗口配置与匹配规则 | 日志 |
| --- | --- |
| ![配置页](docs/images/zh/shot_profiles.png) | ![日志页](docs/images/zh/shot_logs.png) |

### 托盘分组图标右键菜单（组内多窗口弹菜单）

![托盘菜单示例](docs/images/zh/tray_menu.png)

## 构建、测试与打包

在仓库根目录执行：

```bat
build.bat
npm test
python -B tools/package.py
```

- `build.bat` 构建 Release x64 到 `bin/`。
- `npm test` 运行领域测试（`npm run test:domain`）和真实 WKE 模拟数据回归（`tests/wke-smoke.py`）；截图在 `tmp/wke-smoke`。
- `npm run test:all` 追加布局矩阵与示例回归；详见 [UI 模板与接入指南](docs/zui-template.md) 与内部[验证记录](docs/zh_CN/development_progress.md)。
- `python -B tools/package.py` 生成并验证便携 Release ZIP（`dist/`）；完整解压后运行 `ztrayit.exe`。

**桌面测试隔离：** 冒烟、打包和原生交互测试会启动桌面窗口；`tests/wke-native.py`、`--no-cursor`、`--icons-only` 等会激活或检查真实窗口。无人值守时使用独立测试会话，避免抢占当前桌面焦点；使用当前桌面须取得本次运行的明确许可，并单独报告未验证的交互。探针方法见[功能追溯](docs/zh_CN/feature_traceability.md)与[拖拽自动测试](docs/zh_CN/drag_autotest.md)。

## 调试与检查

先从托盘退出正在运行的 ZTrayIt。在解压目录运行 `ztrayit.exe --enable-devtools`，检查器会随 ZionJS 主窗口自动打开，关闭后按 **F12** 可重开。调试仅对本次启动有效，默认关闭。控制台可以调用真实的应用操作，请只执行可信代码。详见[调试与检查](https://cexer.github.io/zionjs/zh/zdevtools.html#f12)。

在「元素」中点「拾取」，再点「托盘图标单击激活」左侧的小方框。左侧 XML 树会选中 `app.xml` 第 25 行。打开「控制台」执行 `$0.name`，结果为 `singleClickActivate`。图中方框本身宽 13 像素，包含文字的整个控件宽 185 像素。

![ZTrayIt 元素检查，选中第 25 行复选框，查看盒模型、属性和控制台结果](docs/images/zh/shot_inspect.png)

在「源码」中搜索 `view.js`，点第 24 行行号，按 **Ctrl+R**。程序会在为复选框绑定提示时暂停。对照右侧的 `key` 和 `token`，可以看到 `singleClickActivate` 如何转换成 `single-click-activate`，再拼成提示键 `tip.single-click-activate`。这段代码会为每个选项执行一次。取消断点后按 **F5** 继续。

![ZTrayIt 在 view.js 第 24 行暂停，调用栈和局部变量显示设置项的名称与翻译键](docs/images/zh/shot_sources.png)

## 文档

- [UI 模板与接入指南](docs/zui-template.md)：ZTrayIt 如何使用 ZionJS——模板编写、组件样式/主题适配、业务消费（`app.js`/`view.js`/`zapp`）、桥接与验证边界（中文；框架参考见 ZionJS 双语站点）。
- **框架参考：**[ZionJS 中文手册](https://cexer.github.io/zionjs/zh/) · [模板编写](https://cexer.github.io/zionjs/zh/templates.html) · [组件与业务接入](https://cexer.github.io/zionjs/zh/components.html) · [主题与适配](https://cexer.github.io/zionjs/zh/themes.html) · [JavaScript 接口](https://cexer.github.io/zionjs/zh/javascript.html) · [C 接口](https://cexer.github.io/zionjs/zh/api.html)。
- **开发文档（中文）：**[component_contract.md](docs/zh_CN/component_contract.md) · [zui_components.md](docs/zh_CN/zui_components.md) · [ui_runtime_cache.md](docs/zh_CN/ui_runtime_cache.md) · [startup_optimization.md](docs/zh_CN/startup_optimization.md) · [zui_batches_readme.md](docs/zh_CN/zui_batches_readme.md)。
- **过程记录与追溯（中文，内部）：**[development_progress.md](docs/zh_CN/development_progress.md) · [feature_traceability.md](docs/zh_CN/feature_traceability.md) · [drag_autotest.md](docs/zh_CN/drag_autotest.md)。EverEdit 着色文件见 [tools/everedit](tools/everedit/README.md)。

ZTrayIt 自有代码采用 [0BSD](LICENSE)。第三方许可见 [licenses](licenses/) 与 [ZionJS 随附许可](3rdparty/zionjs/)。
