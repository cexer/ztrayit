# ZTrayIt 使用说明（中文）

ZTrayIt 是 [TrayIt! 4.6.5.5](http://www.trayit.com) 的独立重实现：把任意应用的窗口"收进"系统托盘，需要时一键恢复，并管理这些窗口的图标、属性与配置。技术栈：C++ / Win32 + [WKE](https://github.com/cexer/wke)（界面为本地 HTML）。

English overview: see [README.md](README.md).

## ZionJS 桌面界面

运行 `bin/ztrayit.exe` 即可启动。程序通过 [ZionJS](https://github.com/cexer/zionjs) 的 C 接口创建 WKE 窗口，使用动态 LuaJIT 渲染 `bin/ui/app.xml`。框架资源在 `bin/zionjs/`，页面缓存为 `bin/ui/app.html`。中文系统默认简体中文，其他系统默认英文，已保存的语言选择优先。[ZionJS 1.0.0.18 的 JS 接口](https://cexer.github.io/zionjs/zh/javascript.html)提供控件和宿主通信，`zapp` 管理业务数据和动作。详见 [模板机制](docs/zui-template.md)。

使用 VS2022、Windows tar 和 `build.bat`（默认 Release x64） 构建。LuaJIT 源码随仓库提供，WKE x64 DLL 自动部署到 bin/。安装 64 位 Python 3 和 Pillow 后用 npm run test:wke 运行模板及真实内核模拟数据回归。截图在 tmp/wke-smoke。

## XML 与 ZUT

[下载 ZTrayIt 1.0.0.4 x64](https://github.com/cexer/ztrayit/releases/tag/v1.0.0.4)。完整解压后运行 `ztrayit.exe`，设置保存在 `settings/` 目录。

[app.xml](bin/ui/app.xml) 以 `window` 为根。在 `tabstrip` 中声明 `tab`，由 `target` 指向 `tablayout` 里的 `panel`。`gridbox` 使用 `column` 绑定字段，`menubox` 中的 `item` 和 `separator` 按顺序组成右键菜单。原生 HTML 可以直接混排。ZUT 中 `{{ code }}` 和 `{% code %}` 都执行 Lua，输出表达式用 `#{expr}`。参阅[模板手册](https://cexer.github.io/zionjs/zh/templates.html)和 [EverEdit 着色说明](tools/everedit/README.md)。

## 功能总览

- **托盘托管**：按窗口配置（profile）把应用窗口收进托盘（NIS/隐藏或最小化语义），托盘图标左键恢复、右键菜单（隐藏/关闭/放入系统托盘开关/托管配置/选项/退出）；一个应用进程只占一个分组图标，组内多窗口时点击弹菜单选窗口（原版 TrayIt 行为）。
- **临时进托盘**：Ctrl（或 Shift，可配）+ 点击最小化按钮 = 临时进托盘；托盘图标左键/右键菜单隐藏/关闭/放入托盘开关/编辑窗口配置。
- **活动窗口页**：枚举当前顶层窗口，带图标、Finder 模式点选窗口直接生成窗口配置。
- **窗口配置（profile）**：进程名 + 类名/标题通配匹配（子串语义），可设图标文件、透明度、置顶/分层/64 位兼容等属性；改名保存原地覆盖；只托管配置命中的窗口。
- **全局选项（分组）**：核心功能（单击激活、前台最小化、仅最小化显示图标、Shift 快捷最小化、禁用快速最小化、自身托盘图标、开机自启、同应用图标合并）；窗口与其他（显示句柄、菜单窗口属性、状态监控兜底、不可挂钩额外处理、配置名提示、Shell 图标移除、关闭时只放入托盘不退出应用）。
- **列表列宽记忆**：托管窗口/活动窗口/图标列表三张表列宽持久化（settings.xml），容器缩小不压缩列宽，仅手动拖拽或末列补留白改变列宽。
- **界面主题**：在「全局 → 运行时 → 界面主题」下拉框中选择 Windows 98、Windows XP、现代主题或自定义主题。启动时枚举 `zionjs/themes/` 下的 CSS 文件，文件名主体使用英文字母、数字、下划线或连字符。添加后重启即可选择。
  [主题样式说明](https://cexer.github.io/zionjs/zh/themes.html)介绍了 `win98`、`winxp` 和 `modern`。组件专属 CSS 和 ZUT 放在同一目录，不进入主题下拉列表。
- **Win98 外观参考**：[wieslawsoltes/Win98](https://github.com/wieslawsoltes/Win98)（MIT），见 [截图](docs/images/zh/shot_options.png)。
- **日志页**：应用日志级别、最近日志、一键清空、打开日志目录。
- **Shell 图标清理**：NIS_HIDDEN 隐藏多余 Shell 托盘图标（可配）。

## 界面截图

以下为 Win98 主题。窗口、配置和日志使用示例数据。托盘菜单展示两个隐藏窗口共用一个图标的情形。

### 全局页（选项分组 + 运行时 + 关于）

![全局页](docs/images/zh/shot_options.png)

### 托管窗口与通知区域图标

![托管窗口页](docs/images/zh/shot_managed.png)

### 活动窗口页（活动窗口列表与属性）

![活动窗口页](docs/images/zh/shot_activewin.png)

### 窗口配置与匹配规则

![窗口配置页](docs/images/zh/shot_profiles.png)

### 日志页（日志级别、最近日志、清空与打开目录）

![日志页](docs/images/zh/shot_logs.png)

### 托盘分组图标右键菜单（组内多窗口弹菜单）

![托盘菜单示例](docs/images/zh/tray_menu.png)

## 安装与构建

- 依赖：Windows 10+、VS2022（MSVC）。
- 构建：仓库根目录 `build.bat`（默认 Release x64），产物在 `bin/`。
- 配置：`bin/settings/settings.xml`（全局选项/界面状态）、`bin/settings/profiles.xml`（窗口配置）。
- 日志：`bin/log/ztrayit-<date>.log`。

## 文档索引（docs/zh_CN）

- [development_progress.md](docs/zh_CN/development_progress.md)：逐轮开发进度记录。
- [drag_autotest.md](docs/zh_CN/drag_autotest.md)：列宽拖拽自动测试方法（探针 0x800D 回归）。
- [feature_traceability.md](docs/zh_CN/feature_traceability.md)：TrayIt! 4.6.5.5 反编译特征与 ZTrayIt 实现对照。
ZTrayIt 自有代码采用 [0BSD](LICENSE)。第三方许可见 [licenses](licenses/) 和 [ZionJS 随附许可](3rdparty/zionjs/)。
