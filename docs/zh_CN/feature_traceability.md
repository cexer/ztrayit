# ZTrayIt 功能对照与逆向溯源

> 回答"逆向功能体现在哪"：本表把原版 TrayIt! 4.6.5.5 的每一项功能/命令/注册表值/对话框控件，
> 与逆向证据（反编译函数地址、分析文档章节）和新实现代码位置逐条对照。
> 重实现产品名 ZTrayIt，作者 cexer@qq.com；原版 TrayIt! 作者 Igor Nys。
> 逆向证据主体：`F:\Develop\project\tools\trayit_hook\reversing\`
> （zh_CN/feature_mechanisms.md、context_menu_analysis.md、icon_cleanup_analysis.md、
> self_icon_and_options.md、window_management_analysis.md、decompiled/*.cpp、TrayIt!.exe.i64）。
>
> 状态图例：✅ 已实现　🟡 部分实现（注明缺什么）　⬜ 未实现　❓ 推定待核实

## 0. 开发方法论说明

开发依据不是"菜单文案"，而是反编译出的**行为规格**：
- `TrayIt_HandleMenuCommand`(0x40a20f)、主窗口 WndProc(0x40a794) 全量消息/命令映射 → 托盘化与菜单语义
- `OptionsSheetHandler`(0x4090da) + 对话框 144 控件表 → 选项语义
- `sub_402C12`（profile 注册表保存）+ 注册表 schema → 配置模型
- `TrayIt_BackgroundScanner`(0x40a6c2)、`TrayIt_AddTrayIcon`(0x40859e)、`TrayIt_RemoveTrayIconInternal/Safe`(0x40778c/0x40796c) → 发现与图标机制及缺陷
- lang.txt → UI 文案词表（仅词表，不含行为）

新实现为**再架构**（Win32+WebView2+XML），故逆向结论以"机制修复+行为规格"形式落入代码，
而非逐行移植；下表"新实现位置"即溯源落点。

## 1. 窗口/进程发现

| 原版功能 | 逆向证据 | 新实现位置 | 状态 |
| --- | --- | --- | --- |
| 轮询扫描 3000ms 定时器 0x1002 | §2.2 `TrayIt_BackgroundScanner` 0x40a6c2 | core/window_scanner.cpp `_scanPass`/`_handleDiscoveredWindow`（间隔可配 trayit.xml） | ✅ |
| 进程路径解析（32 位查 64 位失败缺陷） | §2.2 `TrayIt_GetProcessPath` 0x40c159 SNAPMODULE | core/process_info.cpp `getProcessPath`（QueryFullProcessImageNameW） | ✅ 修复 |
| 钩子通道 TrayIt4!.dll（libRegisterHook；msg 0x4A/0x4E/0x413） | §2.1 | core/global_hooks.cpp（WH_MOUSE 失败自动回退 WH_MOUSE_LL；设计决策：DLL 通道由 WinEvent+LL 取代） | ✅ 取代 |
| 死窗口清理 | §2.2 `TrayIt_CleanupDeadWindowEntry` 0x407bc1 | core/managed_windows.cpp `cleanupDeadWindows` + `onWindowDestroyed`（WinEvent 即时） | ✅ |
| DWM cloaked/UWP 影子窗排除 | 新增（原版无） | process_info.cpp `isManageableTopWindow` | ✅ |
| ConsoleWindowClass + "Windows Command Processor" 特判 | §8 | isManageableTopWindow 未特判（控制台按普通窗口托管） | ❓ |

## 2. 托盘图标管理与交互

| 原版功能 | 逆向证据 | 新实现位置 | 状态 |
| --- | --- | --- | --- |
| NIM_ADD NIF_MESSAGE\|NIF_ICON\|NIF_TIP(+NIF_GUID) | §3 `TrayIt_AddTrayIcon` 0x40859e | core/tray_icons.cpp `_shellAdd/_shellModify` | ✅（改内部 uID 槽位；GUID 仅数据） |
| 按进程路径缓存 GUID → 同进程多窗口互踩缺陷 | §3 `ProcessGuidCache` 0x41acd0 | core/managed_windows.cpp 每窗口 CoCreateGuid | ✅ 修复 |
| 删除路径不完整 → 僵尸图标 | §3 `RemoveTrayIconInternal` 0x40778c / Safe 0x40796c / `CleanupZombieIcons` 0x408905 | tray_icons.cpp `removeIcon`（按 uID NIM_DELETE）+ WinEvent 即时清理 | ✅ 修复 |
| NM_CLICK(512)/前后台门控(513/515)/双击(514)/右键(517) | §3 主窗口 WM_COMMAND | core/tray_icons.cpp `_normalizeEvent` + app/trayit_app.cpp `_onTrayEvent` | ✅ |
| 悬停 tooltip 定时器 0x421→500ms | §3 `sub_4057FF` | trayit_app `_updateAllTooltips`（变化即刷新，无悬停定时器） | 🟡 交互差异 |
| 单击/双击激活选项 | §3 lang "Use Single-click..." | app_config `singleClickActivate` + `_onTrayEvent` | ✅ |
| 前台点击最小化/后台恢复 | §3 byte_41D902 门控 513/515 | `_onTrayEvent` `minimizeWhenForeground`/`disableQuickMinimize` | ✅（disableQuickMinimize 映射 ❓） |
| TaskbarCreated 重挂图标 | §2 `RegisterWindowMessageA("TaskbarCreated")` dword_418328 | trayit_app `_onMessage` + tray_icons `rebuildAllIcons` | ✅ |
| 自身托盘图标增删 | §6 控件 1050 / 对话框 114 控件 1021 | trayit_app `updateSelfTrayIcon`（选项变化显式增删） | ✅ 修复（原版失联缺陷） |

## 3. 菜单系统

| 原版功能 | 逆向证据 | 新实现位置 | 状态 |
| --- | --- | --- | --- |
| 托盘右键菜单：Restore/Hide/Close/Place in Tray/Edit Profile/Window attributes/Exit | §4.2 命令表 + context_menu_analysis.md | trayit_app `_showTrayMenu`：还原(逐窗)/隐藏/关闭/放入系统托盘(勾选态)/编辑 Profile/窗口属性/选项/退出 | ✅ |
| 组操作 Restore/Hide/Close Group | §4.2 LABEL_35 0x40a9a6（同 exe 遍历） | trayit_app `_onTrayMenuCommand` IDM_HIDE/IDM_CLOSE 作用于图标下全部窗口（组语义合并） | ✅ 语义合并 |
| 主菜单 107/108（File/Edit/Profiles/Help）+ 语言子菜单 | §4.1 | 设计变更：WebView2 主界面承载（用户确认）；语言切换在选项页 | 🟡 设计差异 |
| Window Attributes 菜单项动态插删（41D90C 控制 0x9C88） | §4.1 `TrayIt_InsertOrDeleteMenuItem` | options `windowAttributesMenu` → `_showTrayMenu` 插删 | ✅ |
| 最小化按钮**右键**触发临时进托盘（Welcome 文案"两种用法"） | §8 Welcome 148/156 | global_hooks：WH_MOUSE 的 WM_NCRBUTTON* / WH_MOUSE_LL 的 WM_RBUTTONUP 命中最小化按钮（无修饰键）［推定语义］ | ✅［推定］ |
| WM_SYSCOMMAND 61472 隐藏自身/61488/61536 | §4.3 | 自身为消息窗口，语义迁移到主窗口 show/hide | 🟡 设计差异 |

## 4. Profile 系统

| 原版功能 | 逆向证据 | 新实现位置 | 状态 |
| --- | --- | --- | --- |
| Profile 对象 84B 侵入链表 | §7.1 偏移表 | core/profiles.h `TrayProfile` + profiles.xml（再架构，字段一一对应） | ✅ |
| Place in System Tray（命中切换/未命中新建） | §7.2 `TrayIt_HandleMenuCommand` 0x40a20f | window_scanner `_handleDiscoveredWindow` + profiles `findForWindow`/`findOrCreateForWindow` | ✅ |
| MFC "Afx:" 类名特判 | §7.2.2 | profiles.cpp:281（`Afx:*` 模式） | ✅ |
| 模式匹配 * ? ^ \| 通配 | §7.2.3 [推定通配语义] | core/pattern_match.cpp（* ? 通配 + \| 择一 + ^ 排除 + 全匹配包裹） | ✅（语义与推定一致） |
| 19 项 profile 选项字节 | §7.3 偏移 30..47（legend 见 trayit!.std 头注释） | TrayProfile 命名字段 + profiles.xml；safeMode=不隐藏窗口、dominant=匹配优先、startHidden/locked 等已落地 | 🟡 handleSdi/lockSettings/statusMonitorFallback/unhookableExtra 仅存数据 ❓ |
| Transparency 0-9 / Layered / Topmost | §7.4 对话框 150 控件 139/87/137 | window_scanner `_applyProfileAttributes`/`_applyLayeredStyle`（动态取址 SetLayeredWindowAttributes） | ✅ |
| Maximize/Minimize 属性 | §7.4 控件 91/94 | `startMaximized`/`startHidden` 字段 + `_applyProfileAttributes` | ✅ |
| GUID 管理（新建/重置/格式校验） | §7.3 Tray Icon 页 140/50/22/117/161 | profiles `regenerateGuid`/`isValidGuidString` + UI 重新生成按钮 | ✅ |
| Profiles 三列表 UI（Active/Available/Disabled） | §7.4 控件 31/40/54/8/52/135/51 | UI 单列表 + enabled 勾选 | 🟡 简化 |
| Predefined Profiles 导入（trayit4!.std） | §5.4 对话框 154 | profiles `importFromRegFile`（.reg 解析 + Options 位串 legend 落地）+ UI 按钮 | ✅ |
| Windows 活动列表（Title/Class/Position/Find/Finder Tool） | §7.4 对话框 152 控件 124/72/112/82/127 | UI 活动窗口页（搜索框=Find；Finder Tool=LL 钩子左键拾取） | ✅ |

## 5. 选项系统

| 原版功能 | 逆向证据 | 新实现位置 | 状态 |
| --- | --- | --- | --- |
| 全局 Options " %d"×13 | §5.1 顺序表 | core/app_config.h `TrayOptions` 13 字段（映射注释见头文件） | ✅ |
| Grouping | §5.1 | `groupIcons` | ✅ |
| Position 主窗口坐标 | §5.1 | `mainWindowX/Y` + web_ui show/hide 保存 | ✅ |
| 启动自启（Startup .lnk） | §5.5 sub_4022CE.. | trayit_app `applyRunAtStartup`（HKCU Run 键，用户确认改注册表） | ✅ 用户确认变更 |
| Options 对话框控件↔标志映射（1019/1024/1026/1022/1050/1049/1094/1027/1045/1028） | §6 表 | UI 选项页 13 复选框（web/app.js OPTION_KEYS） | ✅ |

## 6. 管理 UI（对话框 → WebView2 页面）

| 原版对话框 | 逆向证据 | 新实现 | 状态 |
| --- | --- | --- | --- |
| 144 Options | §6 | UI 选项页 | ✅ |
| 152 Windows 列表 | §7.4 | 托管窗口页（仅还原按钮） | 🟡 |
| Profiles 对话框 / Edit Profile 155/108 / 窗口属性 150 | §7.4 | Profile 页编辑器（字段子集） | 🟡 |
| 119 Welcome（首次运行） | §8 | 首启动（配置不存在）自动弹出主窗口 + About 页帮助文本 | ✅ 语义迁移 |
| About / Help（lang\*.html）/ Uninstall | §8 | About 页（版本/作者/主页/逆向依据/帮助）+ 卸载命令（删配置+Profile 库） | ✅ |
| 日志查看页 | 新增（用户要求） | UI 日志页 | ✅ |

## 7. 其余功能点

| 原版功能 | 逆向证据 | 新实现位置 | 状态 |
| --- | --- | --- | --- |
| Shell Icons 清理（Remove 子键 + sub_40D0E1） | §5.3/§8；已核：sub_40D0E1→sub_40C96D 遍历图标列表，key 在 Remove 列表内→sub_40C1EA=NIM_MODIFY+NIF_STATE+NIS_HIDDEN；对话框 153/sub_40CF66 复选列表；选项门控 lang59 | core/tray_icons.cpp `setIconHidden`（Slot.hidden+NIF_STATE）、app_config.cpp `ShellIcons/Hidden` 持久化、web_ui `getShellIcons/setShellIconHidden`、UI 托管窗口页 Shell 图标列表 | ✅ |
| Quick Minimize | §8 111/53 [推定=Ctrl+最小化快捷通道] | disableQuickMinimize 门控图标点击最小化 | ❓ 映射待核 |
| XP 视觉样式 uxtheme | §8 130 | Win10/11 专属（用户确认），N/A | ✅ N/A |
| 控制台特判 | §8 | 见 §1 | ❓ |

## 8. 多语言与基础设施

| 原版功能 | 逆向证据 | 新实现位置 | 状态 |
| --- | --- | --- | --- |
| lang.txt 免重启切换 | §9 消息 1126 | base/lang_service.cpp + lang\*.xml（用户确认 XML）+ 选项页即时切换 | ✅ |
| 分级日志/单实例/requireAdministrator/zmake/git | §1/§5.1 | base/log_service、single_instance、zmake.lua、git | ✅ |

## 9. 缺口优先级与待核实清单

**P0 已完成**：托盘右键菜单补全（Hide/Close/Place-in-tray 开关/Edit Profile）；组语义；最小化按钮右键（推定）。
**P1 已完成**：Windows 活动列表+Finder Tool；Maximize/Minimize/Hidden 属性；GUID 按钮；控制台特判仍 ❓。
**P2 大部分完成**：Predefined Profiles 导入、导出设置、Uninstall、About/Help、首运行欢迎；Shell Icons 清理亦完成（语义已核实，见 §7）。
**追加改进**：最小化隐藏改为事件驱动（WinEventHook `EVENT_SYSTEM_MINIMIZESTART` → `TrayWindowScanner::syncNow`，
实测 124ms），消除扫描轮询的 1-3s 延迟；产品名/目录/配置名统一为 ZTrayIt/ztrayit/ztrayit.xml。

**第十轮（用户反馈）**：配置 `<Ui><MainWindow/></Ui>` 子节点化 + splitWidth/awColWidths 记忆；
"编辑窗口配置"菜单统一改"托管配置"（托盘菜单/托管行右键/活动窗口已托管行右键）；
托管窗口行右键补"放入托盘"开关；托管窗口列表标题加窗口图标；活动窗口图标补 exe 文件图标回落；
Profile 列表勾选列改删除按钮、去"新建"按钮；保存/删除/切换配置即时生效（applyProfileChange）；
全局间距与 fieldset 标准统一；活动窗口列宽拖拽记忆。debug 构建 CRT 断言/RTC 失败写日志自监测。

**第十一轮（用户反馈）**：去旧属性兼容；配置/Profile 库迁至 `settings/` 目录（旧文件自动迁移）；
`bin\web`→`bin\ui`；WebView2 用户数据目录迁 `%Temp%\ztrayit\webview2-data`；
复选框标签自然换行（260px 列宽）+ 分组 label 色块 chip 规整；图标 alpha 保留修复背景瑕疵。

**❓ 待回 IDA 核实**：complexity 过滤语义；disableQuickMinimize/Quick Minimize 映射；lockSettings/
statusMonitorFallback/unhookableExtra 行为；ConsoleWindowClass 特判；单实例机制细节；/H 解析位置；
RunMode/MouseHook 注册表值用途；对话框 141/151 归属。
（Options 19 位 legend 已由 trayit!.std 头部注释解决并落地：bit0 标题匹配…bit18 启动设透明度，
见 profiles.cpp `_applyOptionsBits`。）