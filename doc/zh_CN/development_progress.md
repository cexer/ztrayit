# ZTrayIt 开发进展

> 参考 TrayIt! 4.6.5.5 重实现的 C++ 独立托盘工具（产品名 ZTrayIt）。
> 作者：cexer@qq.com；原版 TrayIt! 作者：Igor Nys。逆向资料见
> `F:\Develop\project\tools\trayit_hook\reversing\zh_CN\feature_mechanisms.md`。
> 本文档记录实现状态、验证矩阵与已知缺口，随开发持续更新。

## 当前状态（2026-12-12）

- 构建：`build.bat d|r`（zmake 生成 VS2022 工程 → MSBuild x64），产物 `bin\ztrayit-d.exe` / `bin\ztrayit.exe`
- 架构：base（移植自 ztkhack 的基础能力）→ core（托盘/扫描/钩子/配置/Profile/托管窗口）→ app（编排）→ ui（WebView2 主界面）
- 配置：exe 同目录 `ztrayit.xml`（XML，不兼容老 TrayIt 注册表）；Profile 库 `profiles.xml`；语言 `lang\*.xml`；日志 `log\`
- 单实例：命名互斥体 + 消息窗口类名查找；第二实例启动时给第一实例投递 WM_APP+12 显示主窗口后退出
- 入口点注意：工程 EntryPointSymbol=WinMainCRTStartup（UNICODE 下仍调 WinMain），命令行用 GetCommandLineW 解析

## 已验证（GUI 冒烟，trace 日志逐项核对）

| 功能 | 结果 |
| --- | --- |
| 启动链（配置→日志→单实例→多语言→Profile→自身图标） | ✓ |
| 发现窗口按 Profile 自动托管 + 分组托盘图标 | ✓ |
| 最小化 → 自动隐藏进托盘 | ✓ |
| 单击托盘图标 → 还原 + 置前 | ✓ |
| 窗口销毁 → WinEvent 钩子即时清理托管与图标（僵尸图标修复） | ✓ |
| 临时进托盘：请求→临时注册→图标→还原→解除托管→不再自动注册 | ✓ |
| 主界面渲染：6 页签、14 选项复选框、语言/日志级别下拉、窗口列表、Profile 列表 | ✓（页面探针 WM_APP+13 验证） |
| 运行时切换语言（zh-CN ↔ en，免重启，页面文案即时刷新） | ✓ |
| 第二实例激活第一实例主窗口 | ✓ |
| 配置/Profile 保存与回读 | ✓ |
| 托盘菜单补全：隐藏/关闭/Place-in-tray 开关（含 prune+重注册往返）/编辑 Profile | ✓（WM_APP+16..19 验证） |
| 预定义 Profile 导入（trayit.std → 5 条，Options 位串 legend 落地） | ✓ |
| 活动窗口页（20 行真实窗口）+ Finder Tool 钩子路径 | ✓（探针验证；Finder 点击需实机） |
| 导出设置/卸载/About/Help/首运行自动弹主窗口 | ✓（代码路径；卸载/导出需实机点按钮） |
| 最小化 → 即时隐藏：WinEventHook `EVENT_SYSTEM_MINIMIZESTART` → `TrayWindowScanner::syncNow`，实测 124ms（消除 1-3s 扫描轮询延迟） | ✓ |
| Shell Icons 清理：NIS_HIDDEN 列表 + UI 复选 + `ztrayit.xml ShellIcons/Hidden` 持久化 | ✓（探针往返 setOk/applied/restored） |
| 自定义右键菜单：活动窗口/托管窗口/Shell 图标列表三套菜单；屏蔽网页默认菜单 | ✓（代码路径；点击需实机） |
| 托盘菜单"选项"跳转选项 TAB（WebUi::showPage → onSwitchPage） | ✓（代码路径） |
| 布局自适应：main/page flex 填充、表格 fill-scroll、输入框拉伸、Profile 列表/编辑器/日志区随窗口撑满 | ✓（代码路径；目视待实机） |

## 关键实现决策与坑

1. **zjson 所有权惯例**：`ZJsonOwned` 传给 `setField/addField` 前必须 `detach()`，
   否则子对象被双重释放（表现为加第二个数组元素时崩溃）。ztkhack 的用法即此惯例。
2. **Win10/11 全局 WH_MOUSE 钩子**：EXE 模块句柄 + threadId=0 会失败
   （err=1428 ERROR_HOOK_NEEDS_HMOD，全局鼠标钩子需要 DLL）。已实现自动回退
   `WH_MOUSE_LL`：用 `WindowFromPoint` + `SendMessageTimeout(WM_NCHITTEST)`
   自行判定最小化按钮命中，功能等价。
3. **TaskbarCreated**：原版用 `RegisterWindowMessageA("TaskbarCreated")` 缓存消息 ID，
   新实现沿用（RegisterWindowMessage 与 shell 的 atom 共享同一 atom 表）。
4. **托盘图标槽位**：内部 uID 槽位表 + NIM_DELETE 按 uID 直删（修复原版僵尸图标）；
   Profile 的 iconGuid 仅作数据/UI 兼容，不参与 Shell_NotifyIcon。
5. **新写源文件必须 UTF-8+BOM**：MSVC 按 GBK(936) 误读无 BOM 的中文注释会解析错乱
   （表现为大量看似无关的 C2039/C2248）。`.rc/.h` 结尾必须有换行，否则 RC1004。
6. **日志时序**：`TrayConfig::load` 内部写日志，必须在 `ZLogService::initializeInstance`
   之后调用，否则 `ZLogService::instance()` 为 NULL 直接 AV。
7. **调试入口**（保留在代码中，供自动化测试）：
   - `WM_APP+11` wParam=hwnd：注入临时进托盘请求
   - `WM_APP+12`：显示主窗口（单实例激活用）
   - `WM_APP+13`：页面渲染探针（结果写日志）
   - `WM_APP+14/15`：切换 en / zh-CN
   - `WM_APP+16/17/18`：对全部托管窗口执行 隐藏/关闭/Place-in-tray 开关
   - `WM_APP+19`：切换库中第一个 Profile 的 showInTray（无托管窗口时可用）
8. **截图限制**：本机会话无真实鼠标/键盘输入（SendInput 不生效），且 WebView2
   内容无法被 PrintWindow/BitBlt 捕获（全黑）；UI 验证改用页面探针 + 用户实机目视。

## 已知缺口 / 待办

- [ ] 用户实机验证：托盘右键菜单交互、主界面各页签操作、Ctrl/Shift+最小化真实点击、Finder Tool 点击拾取、自定义右键菜单点击、窄窗布局自适应目视
- [ ] Profile 编辑器完整 CRUD 的 UI 联调（保存/删除/重命名/启用开关）
- [ ] 日志页自动刷新与级别切换联调
- [ ] `showIconOnlyWhenMinimized`、`groupIcons` 开关切换后的图标重建实机验证
- [ ] 复杂度过滤（complexity）语义为推定（子窗口数阈值），待与原版行为对照
- [x] Shell Icons 清理：语义已核（sub_40C96D→sub_40C1EA=NIM_MODIFY+NIF_STATE+NIS_HIDDEN；
      Remove 列表=取消勾选的图标；选项门控 byte_418332/lang59）。已实现：tray_icons `setIconHidden`、
      config `ShellIcons/Hidden` 持久化、WebUI 托管窗口页 Shell 图标列表复选框、选项页总开关。
- [ ] 可选：打包 release 版 + 图标多尺寸资源核对