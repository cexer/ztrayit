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

## 第十轮反馈落实（2026-12-12）

1. **配置结构**：`<Ui>` 下改子节点 `<MainWindow x= y= w= h=/>`，兼容读取旧 `<Ui mainWindowX=.../>` 属性；
   新增 `<Ui splitWidth= awColWidth=...>` 记忆：窗口配置页左右分隔条宽度、活动窗口列表列宽。
   命令 `setUiPrefs` 持久化，`getBootstrap.uiPrefs` 下发页面恢复。
2. **界面间距统一标准**：去掉"窗口配置开关"大标题；fieldset / editor-section padding 统一
   12px 14px 14px；form-row 行距 8px；opt-grid 间距 10px 18px；flag-group 组间距 12px 0 16px。
3. **活动窗口列宽可拖拽+记忆**：awTable 加 colgroup，表头 mousedown 拖列宽，首次拖动把当前各列
   实测宽度快照进 col 并切 `table-layout:fixed`；拖完 `setUiPrefs` 落盘，启动时恢复。
4. **Profile 列表**：右侧"启用托管/放入托盘"勾选列删除，改为行尾 × 删除按钮（confirm 后 deleteProfile）；
   去掉"新建"按钮与 newProfile()（创建统一走活动窗口右键"托管窗口/托管配置"）。
5. **菜单文案**：`btn.editProfile`/`menu.editProfile` 中文改"托管配置"、英文 "Managed config"；
   活动窗口列表已托管行右键直接显示"托管配置"（打开其 Profile），未托管行仍为 放入托盘/托管窗口；
   托管窗口行右键新增"放入托盘"开关项（带 ✓ 状态，toggleProfile showInTray）。
6. **托管窗口列表图标**：`getManagedWindows` 增加 `icon` 字段（entry->icon 优先，回落窗口/ exe 图标）。
7. **保存即时生效**：saveProfile / deleteProfile / toggleProfile 后调用 `TrayItApp::applyProfileChange(name)`：
   enabled+showInTray → 重建该配置全部托管图标并 `scanNow()` 立即重扫登记；
   否则 `unregisterWindow` 解除托管（sink 回调清图标）。
8. **图标链修复**：`_windowIconDataUrl` = WM_GETICON → 类小/大图标 → **进程 exe 文件图标**
   （`_processFileIcon`：QueryFullProcessImageNameW + SHGetFileInfoW SHGFI_SMALLICON）；
   编码主体拆出 `_iconToDataUrl`。探针实测活动窗口图标 16/16 命中。
9. **两处崩溃修复**（用户桌面弹出 Debug Assertion / RTC 对话框定位）：
   - vector subscript out of range：color/mask 尺寸不一致时 mask 读取越界 → 加 `y < mh && x < mw` 守卫；
   - RTC #2 stack around 'bmiMask'：GDI 对单色源做 1bpp GetDIBits 越界多写 →
     BITMAPINFO 改堆分配（+2×RGBQUAD 余量）、mask 缓冲 +64 slack。
10. **自监测异常**：debug 构建 `_CrtSetReportHook` 把 CRT assert/RTC 失败写入日志
    （文件/行/表达式 + `CaptureStackBackTrace` 栈帧 + 模块基址），不再弹桌面模态框；
    zmake 开 `/MAP`，栈帧用基址偏移对照 map 公共符号离线解析（本轮据此定位到 _iconToDataUrl）。
11. **探针增强**：`activeWindowIcons`（带图标的活动窗口数/总数）、`profileDelButtons`、`uiPrefs` 回显；
    探针内 setUiPrefs 双写验证新配置格式落盘。

## 第十一轮反馈落实（2026-12-12）

1. **去掉旧属性兼容**：`<Ui>` 只读 `<MainWindow x/y/w/h/>` 子节点，删除 mainWindowX/Y/W/H 回落分支。
2. **配置目录化**：`settings/settings.xml`、`settings/profiles.xml`（`zbase_utils::pathCreateDirectoryRecursive`
   建目录）；exe 目录旧 `ztrayit.xml`/`profiles.xml` 存在且新路径缺失时自动迁移（读旧→写新）；
   新增 `TrayConfig::setConfigPath` / `TrayProfileStore::setStorePath` 支撑迁移改写。
3. **web → ui**：部署目录 `bin\web` 改 `bin\ui`（build.bat xcopy 目标、web_ui.cpp index 路径）。
4. **webview2-data 出 exe 目录**：WebView2 用户数据目录改 `%Temp%\ztrayit\webview2-data`
   （web_window.cpp，递归建目录）。
5. **复选框换行不截断**：`.opt-grid` 列宽 minmax(260px,1fr)（宽窗 4 列、窄窗自动减列）；
   `.opt-text` 去 ellipsis/nowrap 改自然换行；`.inline` 顶对齐 + checkbox margin-top 微调；
   长标签（如"用 Shift 代替 Ctrl 触发临时最小化"）折行显示不再截断。
6. **分组规整**：`.flag-group-label` 改 inline-block 色块 chip（#eef1f5 圆角底），分组视觉结构化；
   组间距 12px 0 16px 保持。
7. **图标背景瑕疵修复**：`_iconToDataUrl` 先扫描 color 位图是否含真实 alpha（0<a<255）；
   含 alpha 的图标保留原 alpha（透明背景不再被 AND mask 逻辑补成不透明色块），
   无 alpha 的经典图标才走"alpha==0 补 255"。
8. **trayit.std 说明**：原版预定义窗口配置库（.std 文本，reg 文件风格），exe 同目录；
   选项页"导入预定义窗口配置"按钮经 `TrayProfileStore::importFromRegFile` 读入（trayit_app.cpp WM_APP+20、
   web_ui.cpp importPredefined 命令同源）。
## 第 12–23 轮 UI 迭代（2026-12-12）

- **12**：aw/win 表 table-layout:fixed + colgroup 默认百分比宽度 + 单元格单行省略；表单标签明确化；fieldset 内边距 14/16/16；opt-grid gap 12/14；小标题去色块、设置项缩进。
- **13**：图标路径说明移入 placeholder；开关重分三组（核心功能 7 / 窗口属性 8 / 匹配与其他 10）。
- **14**：5 个 TAB 加内联 SVG 图标；39 条 tip.* 挂到选项 label title；所有分区标题统一 fieldset+legend；去重复 tip 键。
- **15**：取消修改按钮 + dirty 跟踪；自绘确认模态替换 window.confirm；功能按钮/页眉加 SVG 图标；图标"选择"按钮；透明度改滑杆；托管窗口数置顶。
- **16**：三组 fieldset 改 form-grid（max-content 标签列）；图标选择改系统 PickIconDlg；TrayProfile::iconIndex 持久化（ExtractIconExW 按索引取图）。
- **17**：长标签精简防折行；form-grid 控件 1px 边框 + width:100%；列宽拖动相邻列反向补偿（初版）。
- **18**：页眉品牌图标改真实应用图标（getBootstrap.appIcon，IDI_TRAYIT_APP/IDI_TRAYIT_TRAY 同指 trayit.ico）。
- **19/20**：图标 alpha 判定改"任一非零 alpha 即保留"；列宽改仅列头右缘 6px 分隔线可拖、右列平移；表宽跟随列和（修整行等比缩放反向）；托盘激活三重前台锁（key 解锁 + AttachThreadInput + 300ms 再确认）；窗口控制按钮 SVG 化。自测：dragTest grow:50/0 shrink:-30/0；WM_APP+21 模拟托管单击 fg match=True。
- **21**：品牌图标加白底 chip（canvas 采样证实 PNG alpha 正确，黑底实为深色 header 透出）；WM_APP+23 模拟自身托盘单击自测主窗口前台；自测通过（fg match=True）。
- **22**：列头加竖直分隔线（th+th border-left）；列宽拖动每次 mousedown 快照渲染宽度并同步表宽（修"拖不动/反向"）；日志框/关于框 user-select:text + 右键放行原生菜单（可复制）；探针内置拖动模拟与 logSelect 校验；主窗口 showMainWindow 加 WebUi::bringToFront（三重前台锁）+ 定时器再确认；修定时器 id 冲突（扫描=1，前台再确认改=2，原 case WM_TIMER 提前 return 导致再确认永不触发）。自测：dragTest/logSelect=text/主窗口 fg match=True 全过。
- **23**：全部日志消息首字母大写（15 文件 163 处，ZINFO/ZWARN/ZERROR/ZDEBUG/ZTRACE/ZFATAL 及 _IF 变体）；脚本副作用修复：源文件为 UTF-8 BOM + 混合行尾（CRLF/LF 混用），按行还原原始行尾与编码。
## 第 24 轮（2026-12-12）

- **日志框溢出**：#logSection 加 min-width:0 + overflow:hidden、#logText 加 max-width:100%——fieldset 作为 flex 项此前被 pre 长行（white-space:pre）的 min-content 撑宽超出窗口；长行现在框内横向滚动。探针 logLayout 实测 720 宽下 pre/section/page/main 全部收敛于窗口内。
- **列头拖动垂直不一致**：6px 右缘判定改为每列全高专用拖拽手柄 span.th-resize（right:-4px、宽 9px、top/bottom 0、z-index 6），监听改为表级委托（data-idx）。探针三位置测试 top:50 bottom:50 shrMid:-30 一致。
- **ZTrayIt 自有图标**：重绘 trayit.ico（圆角蓝渐变方块 + 白 Z，PNG 压缩条目 16/24/32/48/64/128/256，修正 ICO 目录偏移两遍写入；rc.exe RC2176 拒绝 32bpp DIB 故改 PNG 条目）。EXE 图标（ExtractAssociatedIcon 采样 left rgb=30,77,190）、header 品牌图标（left a=255,30,77,190）、托盘/任务栏同步更换。
## 第 25 轮（2026-12-12）

- **列头拖动光标/手感**：恢复整表头 col-resize 光标提示；拖拽改为每列全高 span.th-resize 手柄（right:-4px、9px 宽、z-index 6）+ 表级委托监听；探针命中测试 efp=SPAN.th-resize、顶/底/中三位置 +50/+50/-30 一致。
- **图标定稿（用户选 A）**：回退 trayit.ico 为原拼贴图（de1580d 版本），保留白底 chip；自测 EXE 图标采样 corner a=0 / center 白 / mid 灰 与旧版一致，header 品牌图标同采样。
## 第 26/27 轮（2026-12-12）

- **26 列头拖动根因修复**：i18n 应用对带 data-i18n 的 <th> 直接设 textContent，把 th 内的 .th-resize 手柄子元素抹掉（show 触发 pushStrings 后手柄消失 → 有光标无手柄 → 拖不动）。12 个 th 改为内嵌 span 承载 data-i18n。探针 handleAudit resizes=12（show 前后一致）、efp=SPAN.th-resize、三表合成拖动 win:40/shell:-30/aw:±50 全过。
- **26 三表列宽记忆**：winTable/shellTable 接入同一套列宽机制（配置新增 winColWidths/shellColWidths，Ui 节点属性 + bootstrap/setUiPrefs 扩展）。
- **27 页签重构**：选项页签名改"全局"（tab.options 值改）；关于 fieldset 移入全局页（原日志 fieldset 位置，id=aboutSection）；日志独立成 TAB（page-logs，nav 末位带列表图标）；renderAbout 改挂 options 激活。
- 调试设施：switchTab/__mdLog/__mmLog/__switchLog/hoverDbg 日志、clearDbgLogs（WM_APP+25）、WM_APP+24 切活动窗口页（含 flushPendingJs）。
## 第 32 轮（2026-12-12）

- **图标回透明背景**（用户再次确认要透明；白圆角底废弃）。
- **拖拽自动测试方法入文档**：doc/zh_CN/drag_autotest.md（探针矩阵、判定标准、不变量、调试入口）。

## 第 35 轮（860a5c5）：横向滚动条常显 + 缩容器不缩列宽
- 根因：.th-resize 手柄 right:-4px 外伸 4px，表宽==容器宽时 scrollWidth=cw+4，overflow:auto 恒出横向滚动条；改 right:0 内缩后 sw==cw（探针 win 688/688、shell 654/654）。
- fillLastColumn 去掉超宽压缩分支：容器缩小不再压缩列宽（超宽留横向滚动条），仅留白补末列；列宽只随手动拖变。
- 矩阵 c0 偏差=既有规格（中列拖拽末列反向补偿、末列 60 下限）+ 探针污染存档；清 settings.xml 污染属性恢复默认。
- 探针新增 listScroll（三容器 cw/sw/ch/sh/overflowX/tbl 宽）；dragCol/dragTable 改用真实手柄中心坐标。

## 第 36 轮（待提交→本条）：图标回原拼贴图
- 用户引用第 32 轮预览确认原图标才是对的（图形含窗口黑边框）。第 33-35 轮的 flood-fill strip 版把与透明区相连的黑窗框吃掉、底部留黑带，废弃。
- src/trayit.ico 恢复 git 499a826 原版（4bpp+AND mask，1078B）；探针 brandPixel 增加 bottom 采样点（原版：corner a=0 透明、bottom 黑=窗口底边框）。

## 第 37 轮：全局选项分组
- 全局选项页按原版截图分三组（复用 .flag-group/legend 与 pfGroup.* 标题）：核心功能(8 项：单击激活/前台最小化/仅最小化显示图标/Shift 快捷最小化/禁用快速最小化/自身托盘图标/开机自启/合并图标)、窗口属性(4 项：显示句柄/菜单窗口属性/状态监控兜底/不可挂钩额外处理)、匹配与其他(2 项：配置名提示/Shell 图标移除)。
- 探针新增 optCheck（groups=3 checks=14）。

## 第 40 轮：关于框不超窗
- #aboutSection 弹性化（flex 1 1 auto + 内部列布局），#aboutHelp 去固定 220px 改 flex 填充 min 70；.page.active overflow-y:auto 兜底。探针 optFit：page sh==ch（无页滚动条）、aboutH 118 自适应。
## 第 41 轮：列宽记忆闭环
- restoreColWidths 去掉启动压缩（记忆=存档原值，超宽留滚动条）；fillLastColumn 补 data-col-custom 标记并回写存档（fill 结果也记忆）；修复 tableWidths 因缺标记返回空串导致存档被空串抹掉的路径。
- 探针 colMem（applied vs saved）：重启后 saved==上一轮 applied，三表全对。

## 第 42 轮：配置改名保存覆盖原条目
- 根因：saveProfile 仅按 name 定位旧条目，改名=查无此名=新增。
- 修复：JS 传 origName（编辑前 SEL_PROFILE）；_cmdSaveProfile 先按 origName 定位，原地改名+覆盖字段；探针 pfRename（建 __zt1→origName 改名 __zt2→验证旧无新有）oldGone=true newThere=true。
## 第 43 轮：115 浏览器检测不到/无托盘图标`n- 根因1：_applyProfileFieldsFromJson 漏 enabled/showInTray 字段，表单勾选保存不生效（存档 showInTray=0，扫描器跳过）。`n- 根因2：配置 title 模式为建配置时的长标题，活窗口标题已变（云端管理），子串语义不成立→匹配失败；配置 title 置空（app+class 已限域）。`n- 诊断探针 detDiag（managed/active/profiles/actTop/first）+ 扫描器 115F/115W/115E trace；发现 logLevel=info 把 TRAC 全藏（曾误判扫描停摆），诊断后恢复 info。`n- 验证：managed=1，托盘图标 key=group:115CHROME.EXE 注册。
## 第 44 轮：组图标多窗口菜单 + 隐藏窗口可托管 + 托盘诊断`n- 组图标点击：组内 >1 窗口弹菜单选窗口（原版行为）；单窗口保持直接恢复。`n- 扫描门 isManageableTopWindowEx(allowHidden)：隐藏顶层窗口也可托管→115 主窗口（vis=false）进托管，managed=3。`n- showInTray 回 1；新增 getTrayDiag 命令 + 探针 trayDiag（cb 计数/last tick/slots），模拟 self 左键 cb 0→1 验证计数链路。`n- 待用户实机点 shell 图标后读 cb 判定 shell 投递是否正常（用户报 self 图标左右键无响应）。
## 第 45 轮：只托管配置窗口 + 菜单去重`n- 配置 title 模式恢复为建配置时的主窗口长标题（=用户配置的窗口），隐藏窗口放宽后仅主窗口匹配：managed=1[115浏览器主窗口]，传输管理/消息不再进托管与菜单。`n- 托盘菜单去掉"窗口属性(W)..."项（与"托管配置(E)..."重复），只保留托管配置。
## 第 46 轮：docs 目录 + 中文 README + GitHub`n- doc/ 改名 docs/（git mv）；lang about.re 引用同步改 docs/zh_CN/。`n- 新增 readme_zh-CN.md（功能分组+窗口截图示例+构建/配置/文档索引）与 README.md（英文概要+中文链接）；截图 docs/images/shot_options.png、shot_managed.png、tray_menu_example.jpg。`n- 截图工具链：WM_APP+26 切页（__setPage 同步 switchTab）；主窗口隐藏态 -32000/0 尺寸问题：captureBoundsIfVisible 加离屏/坍缩守卫；MainWindow 配置修复 60,40,1280,860。`n- gh repo create cexer/ztrayit --private 并 push。

## 第 47 轮：关于页主页改仓库地址（11821b5）
- 关于页"主页"由 www.trayit.com 改为仓库地址 https://github.com/cexer/ztrayit。

## 第 48 轮：仓库地址可点击 + 仓库公开（ba40f0a）
- 关于页仓库地址做成超链接：新增原生 openUrl 命令走 ShellExecuteW；#aboutRepoLink 点击拦截 + hover 样式。
- gh repo edit cexer/ztrayit --visibility public（用户要求，GitHub 侧操作无提交）。

## 第 49/50 轮：README 命名与互链
- 中文 readme 先改 readme_cn.md，再按通用规则改名 README.zh-CN.md；README.md 为完整英译且首行中文链接；两文件头部互链。

## 第 51 轮：截图按语言分目录 + 英文截图链路修复
- docs/images/ 拆分 zh/ 与 en/：中文三图 git mv 入 zh/，README.zh-CN.md 链接同步改 docs/images/zh/*。
- 英文截图链路根因修复：WM_APP+10~30 调试消息必须发给消息窗口（FindWindow("ZTrayItAppMessageWindow")），主窗口 TAI5_WEBVIEW2_WINDOW_CLASS 不转发 WM_APP；shot1.ps1 枚举主窗口用 EnumWindows 过滤类名（FindWindow 对 TAI5 类名返回 0）；BitBlt 抓屏前最小化前台窗（D3D 合成 surface 不进 PrintWindow）。
- 新增调试日志：WM_APP+26 接收（wParam/webUi 指针）、WebUi::jsSetPage callJs 返回值；探针 switchLog 末位可佐证切页是否生效（activeTabDbg 为探针中途采样，不可作依据）。
- 英文模式（settings.xml language=en）截 Global/Managed Windows 两页入 docs/images/en/；中文 Managed 页重截覆盖旧错图（旧 zh/shot_managed.png 实为选项页）；语言回 zh-CN 重启。
- README.md 图片链接改 docs/images/en/*；托盘菜单示例仅中文 UI，英文 README 注明并引 zh/ 图。
- 截图工具链再修复：桌面 BitBlt 在"隐藏→再显示"周期后抓到旧帧/空白（WebView2 合成面不重绘），改用 PrintWindow(PW_RENDERFULLCONTENT=2) 直抓窗口渲染；且首抓（重启后首次显示周期）才可靠，后续周期空白需重启再抓。pwshot.ps1（temp）固化该方法。
- 语言实时切换消息为 WM_APP+14/15 = 0x800E/0x800F（注意 0x8015 是 WM_APP+21，非 +15）；切换后 ZLangService+TrayConfig::save+pushStrings，settings.xml 同步落盘，无需重启。
- 观察项：早先中文 managed 截图"隐藏"区空行实为 Icon List 数据未渲染所致；重截后图标列表带标签（ZTrayIt / 115 浏览器），中英一致。

## 第 52 轮：CapturePreview 离屏截图（不再弹置顶窗口）
- 用户反馈截图总弹置顶窗口打扰桌面；改用 WebView2 原生 ICoreWebView2::CapturePreview（PNG、异步 handler + IStream）：ZWebWindow2::capturePreviewToFile（_waitHandleWithMessageLoop 等 handler，流写文件）。
- 隐藏态 CapturePreview 输出空图（controller IsVisible=false 不渲染）：WebUi::capturePreview 抓图期间 setBounds(-32000) + show(true, activate=false)（新增 ZWebWindow2::show 第二参数，SW_SHOWNOACTIVATE），抓完 show(false) 还原；窗口尺寸取配置 MainWindow 宽高。桌面零打扰、不激活、不置顶。
- 新入口 WM_APP+31（0x801F）：wParam=页号 0-4，先 jsSetPage 再抓图到 %TEMP%\ztrayit_cap_<n>.png，日志 Debug capture；旧 shot1.ps1/pwshot.ps1（BitBlt/PrintWindow + 弹窗口）退役。
- 验证：隐藏态抓 0 号页 1280x860 完整（zh 选项页），抓后窗口仍隐藏；可见态抓 60791 字节同尺寸。

## 第 53 轮：选项/配置文案不折行（长文案占两列）
- 用户反馈复选框文案折行难看：采用"占两项空间"方案。`.opt-grid` 加 grid-auto-flow:row dense；`label.inline.wide { grid-column: span 2 }`。
- fixWideWraps(root)：渲染后按 .opt-text offsetHeight>26（或 getClientRects>1，flex 项 block 化后 rects 恒 1，故以高度为准）判定折行并加 wide 类；挂载点：renderOptions 末尾、fillProfileForm 末尾、switchTab("options")、showEditor(true)（fillProfileForm 先于 showEditor 执行，隐藏态测不到，须补挂）。
- 探针 wideDbg：opt/pf 两容器 wide/wrap 计数；验证 en opt[wide=6 wrap=0]、pf[wide=1 wrap=0]、zh 全单行；文档截图 en/zh shot_options.png 同步更新。
- 附带修复：WebUi::pushStrings 增加 force 参数——隐藏态切语言（WM_APP+14/15）原先因 !m_visible 直接 return 页面不刷新；capturePreview 离屏显示时 pushStrings(true) 强制推送，ZLangService 监听改 std::bind(&WebUi::pushStrings, this, false)（默认参数不能直接 bind）。

## 第 54 轮：切语言后配置编辑器文案残留英文
- 根因：配置编辑器复选框组为动态渲染（fillProfileForm 内生成），onLangChanged→applyBootstrap 只重渲染选项页/托管/活动/配置列表，不碰编辑器。
- 修复：onLangChanged 内 SEL_PROFILE 非空时 findProfile + fillProfileForm + showEditor(true) 按新语言重渲染（未保存编辑会被存档值覆盖，与切语言重渲染语义一致）。
- 验证：en 开编辑器→切 zh→截图全中文（基本信息/核心功能/窗口属性/匹配与其他/数值与其他），wide 布局保留。

## 第 55 轮：复选框组改 flex 紧凑流（去掉网格空档/交错）
- 用户反馈第 53 轮 wide 占两列方案排版差：行内大空档、跨行交错不对齐（固定 210px 列 + span2 的副作用）。
- 改 .opt-grid 为 flex-wrap 紧凑流：label.inline flex:0 0 auto 按内容宽、.opt-text nowrap 不折行；去掉 grid 列/dense/wide 规则（fixWideWraps/wideDbg 保留作探针，nowrap 后恒 wide=0 wrap=0）。
- 验证：en/zh 选项页与配置编辑器均左起紧凑单行排布、无空档无交错；文档 shot_options.png（en/zh）同步更新。
- 排障记录：一度误判"启动语言"——UQ34 验证轮启动时 settings 为 en（上一轮尾态），首张"中文"截图实为英文页；以日志 Lang service initialized/Config loaded 的 language 字段为准核对。

## 第 56 轮：复选框组恢复列对齐（固定列 + 实测 span）
- 用户反馈 flex 紧凑流"完全没对齐"：要求列对齐。
- 方案：.opt-grid 回到 grid，固定列 repeat(auto-fill, 200px) + dense；fixOptSpans（原 fixWideWraps 改名）按 .opt-text 实测宽度（nowrap 下 offsetWidth 即文本宽）计算 k=ceil((tw+24+10)/210) 设 grid-column: span k——列起点跨行对齐、长文案跨列不折行、空档只剩取整余量。
- 挂载：renderOptions/fillProfileForm 末尾、switchTab("options")、showEditor(true)、window resize（150ms 防抖）；隐藏态 offsetWidth=0 跳过。
- 探针 wideDbg 改报 span 计数：en opt[wide=6 wrap=0]、pf[wide=2 wrap=0]；en/zh 选项页与配置编辑器截图核对：列对齐、全单行；文档 shot_options.png 同步。

## 第 57 轮：组内按文案宽度升序重排（长的放行末）
- 用户反馈：Window & others 看着乱没对齐；Core features 与配置编辑器 Window attributes 要求"长的放一行最后"。
- fixOptSpans 增加前置重排：按 .opt-text 实测宽度升序 stable sort 后 appendChild 回各自 grid（隐藏态 offsetWidth=0 跳过）；短项占前列、长项（span2）落到行末/组末，列起点仍在 200px 网格线上。
- 新增探针 gridDbg：每组每项 left/span/top 相对容器坐标（隐藏态全 0，需可见页测量）。
- 验证：1000 与 1280 宽下 en/zh 选项页、配置编辑器均列对齐+长项行末；文档 shot_options.png（en/zh）更新为排序后布局。
- 记录：用户实机窗口被手动改为 320,83,1280x903（captureBoundsIfVisible 记忆），capturePreview 跟随配置尺寸。

## 第 58 轮：JS 精确逐行排布（行中不留洞）
- 用户反馈：行中段留洞看着空（dense 回填副作用）；要求短项放一行前面、跨列长项最最后、行尾留空可接受。
- fixOptSpans 改为自排布：每 .opt-grid 按 clientWidth 算列数 C=floor((cw+10)/210)；项按文案宽度升序重排 DOM 后逐行放置（gridRow/gridColumn 显式赋值）：行内 col+k-1>C 时顺延下一行（上一行行尾留空），行中不留洞。
- gridDbg 探针改在可见 options 页测量（switchTab 后测再恢复），报 left/gridColumn/top 相对容器坐标。
- 验证：1000 宽 en 选项页与配置编辑器：行中无洞、行尾留空、长项组末；1280 宽文档图更新。

## 第 59 轮：行首必须短项（用户规则：禁"长XX XX"）
- 用户给出每行模式优先级：短短(短)(短) > 短短长 > 短长长；禁止长项开头。
- fixOptSpans 重排：升序打包成行数组后做"行首修复"：某行以 k>1 项开头时，从更前面含短项的行借其末位短项做本行行首（借空则删行），循环至无违规；再行内升序+逐行分配列坐标。
- 验证：1280 宽 en 选项页各组行首均短项（gridDbg 每行首项 span1）；文档 shot_options.png（en/zh）更新。
- 取舍记录：借行首会使上行尾留空（用户接受"行尾看着空没关系"）；C=4/5 且短长混合时上行欠满为禁长开头的必然代价。

## 第 60 轮：列宽 240 + 可见态重排 + 行升级插入
- 用户要求"短 长 X"行改"短 短 长"：列宽 200→240（中等文案 SC/ST 归短项 k=1），k=ceil(itemW/240)、C=floor((cw+10)/250)。
- 根因修复：排布 hook 原先只在隐藏态跑（clientWidth 不可靠→C 偏小）；新增 window.__reflow，capturePreview 显示后与 WebUi::show(true) 后各调一次，可见态重排。
- 行升级加插入分支：行有余量（C-used≥1）时借短项插入凑"短 短 长"；满行才走交换（末位长项腾到有空行）。
- 探针新增 fixDbg（每行 k 模式串 + 升级次数 up=）。
- 宽度硬约束记录：用户实机窗口约 1000px→容器约 950→C=3；"短 短 长"需 4 槽放不下，行保持"短 长"+行尾空；已告知用户加宽窗口或接受。

## 第 61 轮：尾空回填（"还能再放一个为什么是空的"）
- 用户圈出行尾空位：加最终回填 pass——尾有空位（C-used≥1）的行从满行（used==C 且≥2 项）借末位短项补满（插入后行内升序重排，短项仍居长项前）；来源行掏空则跳过；回填后重跑行首修复。
- 验证：800 宽（C=2）各行全满无洞；1000/1280 宽无满行可借时洞保留（数学上无项可补）；用户宽度（C=3、存在满行）时其圈出的洞被补满。
- 文档 shot_options.png（en/zh）更新。

## 第 62 轮：行紧凑（洞集中末行）
- 用户圈前排尾洞：回填只从满行借，无满行时洞留在前排。加行紧凑 pass：前排尾洞从更后行末位借短项补（来源行不掏空），逐行向前传递，洞集中到末行；紧凑后重跑行首修复。
- 验证：1280 宽 en/zh 选项页前排全满、洞仅末行；配置编辑器各前排组全满、末行留洞；用户截图为重启前旧实例，重启后生效。

## 第 63 轮：表格布局收紧横距（列宽按内容自适应）
- 用户圈配置编辑器列间竖条：240px 固定列在短项右侧留大片空白。改 .opt-grid 为 display:table、.opt-row 为 table-row、label 为 table-cell（border-spacing 6px 10px）：列宽=该列最宽项，跨行自动对齐且横距按内容收紧。
- 根因：table 为收缩布局，grid.clientWidth 只剩单格宽 → C 算成 1 每行一项；改由父容器（fieldset）clientWidth-24 计算 C。
- 长项归末列：存在 k>1 项时重分行——长项只放末列（列宽=最宽长项），短项每行至多 C-1 个，避免 en 长文案撑宽中段列造成行中段缝；全短项组（zh）不受影响仍满排 C。
- 行首修复/升级/回填/紧凑各 pass 保留；重建 DOM 时清除 gridRow/gridColumn 内联样式。
- 验证：1280 宽 en/zh 选项页与配置编辑器列对齐（gridDbg 跨行 left 一致）、横距收紧、行首短项、洞仅末行；文档 shot_options.png/shot_managed.png（en/zh）更新。

## 第 64 轮：系统性排版算法（取代逐轮补丁）
- 用户反馈：表格布局全挤一起（列间仅 6px）、右侧整片空（明明还放得下）、要求"系统一点的排版方案"不要老打补丁。
- fixOptSpans 重写为单一算法：列数 C=floor((cw+G)/(wMax+G))（容器按最宽标签能塞下的列数）；升序切行（每行 C 个）；行首长项从前行末位借短项（保留行首规则）；列轨道 grid-template-columns: repeat(C, minmax(min-content,1fr))——min=该列最宽项（跨行对齐），1fr 均分容器余量（铺满宽度、间隙=余量/C 中等）；删除 k/span、行升级、回填、紧凑、长项归末列、px 余量等全部补丁 pass。
- 根因修复：px 轨道方案余量除 (C-1) 却摊到 C 轨道致超宽横向滚动条；改 fr 轨道后 ovfDbg 探针 worst=none 无超宽。
- 探针改造：debugProbe 隐藏态先离屏显示+__reflow 再测（隐藏态宽度不可靠）；新增 ovfDbg（scrollWidth/最宽元素/内层横滚容器 kids 列表）、fixDbg 改报每行宽度明细。
- 验证：1280 宽 zh 选项页/配置编辑器整行铺满、列对齐、间隙约 60px 中等、无横向滚动条；en C=3 行尾 2 项为规则内取舍；文档 shot_options.png/shot_managed.png（en/zh）更新。

## 第 65 轮：统一项宽等宽列（用户：统一项宽就对齐了，长项放末尾）
- 用户截图指同页各分组列位置不一致（各组独立 min-content 轨道）；要求统一项宽、长项放末尾。
- fixOptSpans 改等宽轨道：全页平均文案宽定目标 pitch P=clamp(wAvg+50,150,300)、列数 C=floor((cw+G)/(P+G))、轨道宽 T=(cw-(C-1)G)/C；grid-template-columns: repeat(C, minmax(0,1fr))——同 root 所有分组同一模板→跨组跨行列位置严格对齐、铺满容器；文案宽>T 的项 k=2（span 2）升序排到行末；行首长项借前行末位短项（行首规则保留）；行内按 k 占槽连续放置（洞只在行尾）。
- 验证：1280 宽 zh/en 选项页与配置编辑器各分组列 x 坐标跨组一致、等宽间隙中等、长项行末、无横向滚动条（ovfDbg kids=none）；文档 shot_options.png/shot_managed.png（en/zh）更新。

## 第 66 轮：用户确认排版，按用户当前窗口尺寸重截文档图
- 用户确认"现在可以了"；要求按其当前排版（settings.xml 记忆窗口 1174x912）重截文档图并提交推送。
- 重截 en/zh 选项页与窗口配置页四图（capturePreview 跟随配置尺寸）；删除 docs/images 残留 tmp_en_opts.png。
- 验证：1174 宽等宽列跨组对齐、长项 span2 行末、行首短项；文档图与用户所见一致。

## 第 67 轮：英文文档图重截 + 零宽 label 保护
- 用户要求英文文档图也重截。
- fixOptSpans 加保护：组内存在零宽 label（字符串/布局未就绪）时跳过该组保留上次排布，避免漏排项被 grid 自动放置造成错位；探针 gridDbg/fixDbg 双跑一致性验证通过（en：行 1111/11/12 与 1111/12，列 x 等宽 274 跨行跨组一致）。
- 重截 en/zh 选项页与窗口配置页四图；文档图更新提交。

## 第 68 轮：托盘菜单示例图替换（用户提供干净英文图）
- 用户反馈：readme 托盘菜单示例图还是中文旧图且带红框，提供替换图（英文 UI、无红框）。
- 新图存 docs/images/tray_menu_example.jpg（语言中性路径）；README.md 去掉"Chinese UI"说明改引用新图；README.zh-CN.md 改引用新图；删除旧 docs/images/zh/tray_menu_example.jpg。

## 第 69 轮：中文 readme 恢复中文菜单图（用户提供干净无红框版）
- 用户反馈中文 readme 不应挂英文菜单图；提供干净中文菜单图（无红框）。
- 新中文图存 docs/images/zh/tray_menu_example.jpg；README.zh-CN.md 改引用 zh 路径；en readme 保持引用 docs/images/tray_menu_example.jpg（英文图）。

## 第 70 轮：新全局选项 closeToTray（关闭时只放入托盘不退出应用）
- TrayOptions 增 closeToTray（默认关）；settings.xml Options 节点读写、setOptions/getOptions JSON、导出设置同步；UI 加入"窗口与其他"组（zh/en lang 增 opt./tip. 文案）。
- 行为：主窗口 WM_CLOSE 隐藏后若开启该选项 → TrayItApp::onMainWindowHiddenToTray 置 m_selfPark 并 updateSelfTrayIcon（selfTrayIcon 关时也补自身托盘图标）；主窗口再显示时释放 park 图标；托盘菜单 Exit 仍为真退出。
- 验证：selfTrayIcon=1 关窗→隐藏+park 日志、再显示→release 日志；selfTrayIcon=0 关窗→"Tray icon added: key=self"+park 日志；选项页新复选框上 UI（zh/en 文档图更新）。
- README en/zh 功能列表补该选项说明。

## 第 71 轮：任务栏重建托盘图标 + 退出恢复隐藏窗口
- 问题1：任务栏（explorer）崩溃重启后 ZTrayIt 不重建托盘图标。根因：消息窗为 HWND_MESSAGE（消息专用窗收不到 HWND_BROADCAST 的 TaskbarCreated）。改 _createMessageWindow 为顶层不可见窗（WS_POPUP 无 WS_VISIBLE），TaskbarCreated 广播可达；rebuildAllIcons 改先 _shellDelete 再 _shellAdd（清 shell 残留槽位，合成广播/真实重建均 2/2）。
- 问题2：ZTrayIt 自退出时隐藏中的窗口永远不可见。exitApp 前遍历托管条目：IsWindowVisible=false 者 ShowWindow(SW_RESTORE) 恢复；主窗口隐藏时 show(true) 恢复；新增 WM_APP+32 调试退出消息自测。
- 验证：广播 TaskbarCreated → "Taskbar recreated; rebuilding tray icons" + "rebuilt 2/2"；隐藏托管窗+主窗口后调试退出 → "Exit restore: 1 hidden managed windows shown" + "Exit restore: main window shown"。

## 第 72 轮：重复托盘图标（僵尸）+ 消息窗自愈 + 单实例激活修正
- 用户反馈：任务栏重复 ZTrayIt 图标、其一点击无响应；另报点击无响应/关窗后无图标。
- 排查：活实例日志仅一个 self 图标；重复图标为被 Stop-Process 强杀测试实例留在 shell 的僵尸通知图标（回调窗已死→点击无响应）；NotifyIconSettings 注册表为空不可用于清理。
- 清理：对日志全部历史 msgWnd 值逐个 (hwnd, uID 1-4) NIM_DELETE 清僵尸（命中 1）；活实例 WM_APP+32 干净退出后重启。
- 代码：single_instance activateExisting 不再对消息窗 ShowWindow/置前（0 尺寸顶层窗会露脸），投 WM_APP+12 即返回；新增 watchdog 线程每 3s 检查消息窗存活，缺失时经 web 窗投 WM_APP+33 由主线程 _rebuildMessageWindow（重建消息窗+setCallbackWindow+rebuildAllIcons+重启扫描定时器）；exitApp join watchdog；TrayIconManager 增 setCallbackWindow。

## 第 73 轮：Win98 紧凑界面风格（可切换主题）
- 用户反馈现有 UI 偏 web 风不紧凑，要一版 Win98 紧凑风格、允许自由重排。
- 新增 style98.css 覆盖层（body[data-ui="classic"] 生效）：灰底 #c0c0c0、MS Sans Serif 11px、蚀刻分组框（2px groove）、立体按钮/页签/输入框（outset/inset）、白底列表+3D 表头、经典状态栏/右键菜单/确认框配色；选项页重排为两栏 inline-block（47%）+关于通栏；隐藏页签/按钮图标进一步紧凑。
- 开关：新全局选项 uiClassic（默认关）+ opt.uiClassic/tip.uiClassic 文案；applyUiStyle() 在 applyBootstrap 与 onOptionChanged 成功后切换 body data-ui 并 __reflow；fixOptSpans 间隙 G 按主题取 8/20。
- 配置链：TrayOptions.uiClassic + settings.xml 读写 + getBootstrap/setOptions JSON + 导出设置属性。
- 验证：勾选后整页切换经典风格、两栏紧凑排布正常；文档截图 docs/images/zh/shot_classic.png；双 README 补功能说明。

## 第 74 轮：引入 jdan/98.css 库替代手写 Win98 控件美术
- 用户反馈手写 style98 控件皮肤不完整、不像真 Win98，询问现成库；选定 jdan/98.css（MIT，11.7k★）。
- vendored：src/ui/web/98.css（raw main/style.css，svg-load("./icon/X.svg") 改写为 url("icon/X.svg")）+ 98-LICENSE.txt + fonts/converted/ 4 个 woff/woff2 + icon/ 22 个 svg。
- index.html 在 style.css 与 style98.css 之间挂 <link id="css98" media="none">；applyUiStyle() 按 uiClassic 切 media="all"/"none"。
- 98.css 复选框美术要求 input 与 label 为兄弟节点（input+label::before 画盒子、:checked+label::after 画勾），现有结构为 label>input+span：convertChecks98() 在经典模式把 label 拆为 input + label.x98（for 关联），revertChecks98() 切回 web 时还原；renderOptions/__reflow 钩子自动转换。
- 坑1：fixOptSpans 重排时 grid.innerHTML="" 会清掉转换后的孤儿 input → 清空前暂存 inputMap，放置时先 append input 再 append label 保持相邻（探针 cb98 验证 inp=ok prev=INPUT）。
- 坑2：build.bat 的 xcopy "src\ui\web\*.*" 不拷子目录 → icon/、fonts/ 未进 bin/ui，勾选勾与像素字体 404 → 改 xcopy /E 递归。
- style98.css 删除已被 98.css 接管的控件皮肤（按钮/输入框/分组框边框等），仅保留面色、页签、两栏布局、表格、日志、右键菜单等；body 字体栈加 "Pixelated MS Sans Serif"（98.css @font-face）置前，中文回退雅黑（与真 Win98 中文环境混排一致）。
- 验证：经典模式复选框像素盒子+勾选勾、输入框凹陷/按钮立体/分组框蚀刻、像素字体生效；两栏紧凑布局与 fixOptSpans 等宽轨道不受影响；文档截图 docs/images/zh/shot_classic.png 更新。

## 第 75 轮：经典主题改用 wieslawsoltes/Win98 视觉语言
- 用户反馈 jdan/98.css 效果"不大行"，指定参考 wieslawsoltes/Win98（Win98 SE 浏览器复刻，MIT）。
- vendored styles/classic.css → src/ui/web/w98-classic.css（28841B，单文件、无运行时依赖）+ w98-LICENSE.txt；删除 jdan 98.css/98-LICENSE/fonts/icon 全部 vendored 文件（含 bin/ui 残留）。
- index.html 的 css98 链接改为 cssW98（href=w98-classic.css media=none）；applyUiStyle 按 uiClassic 切 media。
- 复选框不再做 DOM 转换（convertChecks98/revertChecks98 删除）：w98 基础用原生 accent-color:#000 画勾，label 保持原生结构；fixOptSpans 的 input 暂存逻辑保留（无副作用）。
- style98.css 全量重写为 w98 语言：标题栏 navy→#1084d0 渐变+白色粗体、win-btn 用 title-button bevel、页签用 property-tabs 配方（inset -1px 0 #000 / 选中 translateY(1px)）、按钮 win-button 4 层 inset bevel、输入框/下拉 inset 1px 1px #000/-1px -1px #dfdfdf、列表/日志 sunken 4 层、表头 inset bevel、选中行/菜单 hover #000080、确认框/右键菜单 .window/.popup-menu bevel、经典滚动条；保留两栏 47% 布局与 G=8 紧凑间隙。
- w98 基础 html,body{overflow:hidden} 与本页滚动冲突：style98 用 html:has(body[data-ui="classic"]){overflow:auto} + body 高度还原解决。
- 验证：探针 cssW98=all ui=classic accent=rgb(0,0,0)；经典截图标题栏/页签/控件均为 Win98 SE 观感；web 模式回归截图无泄漏；文档截图 docs/images/zh/shot_classic.png 更新。

## 第 76 轮：对齐 live demo 的窗口外框/标题按钮/页签-面板结构
- 用户对照 wieslawsoltes/Win98 live demo 截图指出：窗口边框、关闭等功能按钮与 demo 不一致。
- 窗口外框：body[data-ui=classic] 加 w98 .window 的 4 层 inset bevel（inset -1px -1px #000 / 1px 1px #dfdfdf / -2px -2px #808080 / 2px 2px #fff）+ padding 2px；html 背景改桌面青 #008080。
- 标题按钮：隐藏 svg 字形，改 CSS 像素字形（最小化 6x2 条、最大化 9x8 上边 2px 框、关闭两条 45° 旋转 9x2 条），与 demo .title-button 的 i 元素画法一致；按钮保持 title-button bevel。
- 页签-面板相接：nav padding 8px 8px 0；main 改 w98 .property-panel 配方（margin 0 8px 8px + 4 层 inset bevel），选中页签 translateY(1px) 与面板上沿相接，复现 demo 的结构。
- 验证：经典截图出现窗口外框、像素 _ □ × 标题按钮、页签连接下沉内容面板、经典滚动条；文档截图 docs/images/zh/shot_classic.png 更新。

## 第 77 轮：逐 TAB 排查经典模式异常（外框/焦点态/滚动条/标题按钮/横向溢出）
- 用户逐 TAB 反馈异常：窗口多一层黑边、边框无失焦态区分、最右异常滚动条、顶部关闭等工具按钮异常。
- 外框重做：去掉 body box-shadow 框（随滚动错位、左缘多黑线），改 body::before 固定层（position:fixed inset:0）：上/左 1px #dfdfdf + 内 1px 白、下/右 1px 黑 + 内 1px 灰，与 demo 窗口边缘像素采样一致。
- 焦点态：webview blur/focus 监听切 body.inactive；经典失焦标题栏改 w98 非 active 配方（灰渐变 #808080→#b5b5b5、文字 #c0c0c0）。
- 滚动结构：body 经典态 overflow:hidden + flex 列布局，main flex:1 overflow:auto 承担滚动，消除文档级异常滚动条；html 背景保持桌面青。
- 标题按钮：全局 button 规则 min-height:23px 压过 .win-btn height:14px 导致按钮过高探出标题栏 → .win-btn 补 min-height:14px；像素字形 ::before/::after 同第 76 轮。
- 横向溢出：探针 oxDbg 定位 winScroll 867/846（保存的内联列宽超窄容器）；applyUiStyle 新增 resetColWidthsUi() 切换主题时清 th/col/table 内联宽并 fillLastVisible 重算；style98 加 #winTable/#awTable/#shellTable width:100% !important 兜底。验证 oxDbg=none。
- 验证：5 个 TAB 经典截图复抓（tmp/cap_p0..p4），托管窗口页横向滚动条消失；文档截图 docs/images/zh/shot_classic.png 更新为新一轮 p0。

## 第 78 轮：用户十处标注逐条修正（经典模式）
- 拆外层"全局选项"组：#page-options 首 fieldset display:contents + legend 隐藏；#optChecks 改单列 flex 栈（gap 8px）作网格第一列，运行时占右列首行，关于通栏第二行；两列边缘网格对齐解决参差不齐。
- 工具条去整条背景/边线（.toolbar border 0 background transparent padding 0），只留按钮。
- 列表/日志/profile 列表恢复 Win98 下沉 3D 边框：border-color #808080/#fff + inset 1px 1px #000 / -1px -1px #dfdfdf；列表容器加 2px padding 使表头包进 3D 边框内。
- 横向滚动条始终显示：.page.active overflow-x hidden + .fill-scroll overflow-x hidden；shell 表内联列宽在 applyUiPrefs 后由 resetColWidthsUi 再清（探针 wide=shellBox:966 定位）。
- slider：input[type=range] appearance none + 下沉槽（inset 灰/白）+ 立体滑块（4 层 bevel 10x16）。
- 选中页签与面板分隔线：.tab.active margin-bottom -2px + padding-bottom 8px 覆盖面板上沿。
- 菜单：.ctx-sep 改上灰下白双线带 margin；菜单 bevel 保持窗口级配方。
- Profile 左列套 groupbox：.split-left 蚀刻边框 + 标签行负 margin 压在上边框作 legend。
- 验证：p0 双列对齐、分组连续；p1 无横向滚动条、表头入框；五 TAB 截图随飞书汇报发送；commit 2ffa100。

## 第 79 轮：九处标注再修正（对齐/填底/表头/按钮态/Profile 左列）
- 页签加 3px 顶部圆角（曲线），首标签与面板左沿齐平遮住转角分隔线。
- 面板 bevel 减层（去外黑线，保留灰/白蚀刻对），消除右侧透出的重线。
- 选项页网格改 auto/1fr 行 + stretch：右列运行时底边对齐左列栈底边；关于分组通栏填满底部；中间留白消除。
- 表头减粗：padding 4px→2px。
- 按钮按下态不再改 padding（只换 bevel 阴影），尺寸不变。
- 最大化标题按钮字形缩小到 8x7。
- Profile 左列去 groupbox 与"窗口配置列表"文字：.split-left 透明无边框 + flex 列，列表框直接撑满（下沉 3D 边框保留）。
- 验证：p0 右列底对齐/关于填底/无中间留白；p3 左列直接列表框；commit 见本轮。

## 第 80 轮：最小窗口尺寸/按钮沉底/表头与标题按钮/左右底对齐/TAB 抖动
- 原生：WebUi 初始化 setMinMaxSize(880,637,0,0)；app.js windowCommand setMinMaxSize 同步改 880x637；app_config 默认高度 680→720、加载钳制 400x300→880x637（用户：最小 880x637，默认高度以窗口配置 tab 无滚动条为准）。
- Profile 编辑器按钮行沉底：#profileEditor flex 列 + 末 .toolbar margin-top:auto + justify-flex-end + position:sticky bottom:0（滚动时吸附可视底部）；__pickFirstProfile 调试通道（WM_APP+31 page==3 自动选中首项）便于截图验证。
- 左右底对齐：#optChecks 末组 fieldset flex:1 撑满列底，右列运行时与左列栈底边对齐。
- 顶角透出线：nav margin 0 8px + padding 左 0，首尾标签与面板等宽盖住转角线。
- 最大化标题按钮字形 7x6 居中；.win-btn padding 0 !important 修按下跳尺寸。
- TAB 栏抖动：选中态 font-weight:bold 使文字变宽标签跳变 → 改 normal。
- 验证：p0 底对齐/无抖动观感；p3 按钮行吸附底部、编辑器全分组渲染；commit 见本轮。

## 第 81 轮：侧线透出/壳表右裁/底边对齐根因/resize 重排
- 左右透出线根因：main 面板整圈 inset bevel 在顶角与窗口外框形成双竖线 → 经典模式 main box-shadow:none，仅留窗口外框。
- 壳图标表右边裁切：历史内联列宽使表宽超容器被 overflow-x hidden 裁掉 → renderShellIcons 末尾经典模式调 resetColWidthsUi 清列宽重算。
- 底边 6px 差值根因：.flag-group margin-bottom 6px（网格 gap 之外又多 6px）→ 经典模式 .flag-group margin 0；同时选项页改显式网格放置（左列两组各占一行、运行时跨两行），探针 botL/botR 验证对齐。
- 880x637 初始滚动条问题：编辑器五组+页脚高于最小可视高度属正常溢出；拖拽往返后滚动条不复现系滚动状态陈旧 → window resize 监听重排（__reflow + profiles 页 refreshProfiles(true)）保证滚动条状态即时正确。
- 验证：p0 左右底边齐平、侧线消失；p1 壳表右缘完整；commit 见本轮。

## 第 82 轮：页签 3D 边框恢复/选中态透线/编辑器分组间距/表头留白/按下态/最大化字形
- 页签 3D：恢复凸起 4 层 bevel（inset -1px -1px #000 / 1px 1px #dfdfdf / -2px -2px #808080 / 2px 2px #fff）+ 3px 顶角圆角；两侧透出横线保持移除。
- 选中态：去掉底边线阴影（仅右黑+左上白）+ margin-bottom -3px 塞入面板，分隔线不再透过标签底。
- 点击按下态取消：.tab:active 覆写回未选中 bevel + 原 padding，只留选中/未选中两态（抖动真因）。
- Profile 编辑器分组垂直间距恢复：#pfFlags > fieldset.flag-group margin 0 0 8px（末组 0）；选项页分组仍 margin 0 由网格 gap 控制。
- 表头左上留白：th padding 6px→4px 横向。
- 最大化字形 8x8、left 4 top 3 精确居中于 16x14 按钮。
- 验证：zoom 页签行凸起 bevel + 选中态无缝；p3 编辑器分组间距恢复；commit 见本轮。

## 第 83 轮：tab 控件整体 3D 边框/编辑器分组间距/壳分组右缘
- tab 控件 3D：恢复 main（内容面板）w98 property-panel 4 层 inset bevel——用户所指"tab 控件整个的 3D 边框"即面板整圈蚀刻；首尾标签与面板等宽遮转角、选中态塞入面板不露底线。
- 编辑器垂直间距：#profileEditor 直接 fieldset 与 #pfFlags 之间 margin 0 0 8px（上轮只修了 #pfFlags 内部）。
- 壳图标分组右缘刀切：#shellBox 显式蚀刻边框（border #808080 + 1px 白对）+ max-width/box-sizing 约束 + 表满宽固定布局；1174 宽复抓右缘完整。
- 调试通道：WM_APP+34 debugSetBounds(w,h) 复现宽度相关布局。
- 验证：p0 面板整圈 bevel 恢复且标签无缝相接；p3 五组间距齐整；p1 壳分组右缘完整；commit 见本轮。

## 第 84 轮：分隔线归属 TAB 控件/页签底边去线/壳表满宽
- 分隔线归属：TAB 标签与内容的分隔线改画在 nav（TAB 控件）border-bottom + 0 1px 白影，跨度=控件宽度不超出；main 面板 bevel 去掉顶边线只留侧/底。
- 页签底边误加 3D 去除：.tab bevel 改顶/左白 + 右黑灰、底边不画线（demo 页签底边敞开接分隔线）；选中态仍塞入 nav 底边线。
- 壳表右缘超出：#shellTable colgroup 列宽百分比化 70%/30% !important，任何容器宽度满宽不溢出；1174 复抓右缘完整。
- 验证：p0 分隔线仅 TAB 控件范围、页签底边敞开；p1 壳分组/表右缘完整；commit 见本轮。

## 第 85 轮：最大化字形居中/880x660 无滚动条/分隔线对齐 demo/去侧线/下沉框去白边
- 最大化按钮字形改 flex 居中（.win-btn flex center + ::before static），zoom 确认居中。
- 880x660 窗口配置滚动条：编辑器纵向压缩（fieldset padding 4/6/5、form-row margin 2、opt-grid gap 1）；探针 pfScroll=554/554 无滚动。
- 分隔线对齐 demo：改为面板顶边白 1px（inset 0 1px #fff），nav 不画线；所有页签 margin-bottom -2px 压线、选中态 -3px；zoom 对比 demo 一致（标签右缘黑线接白分隔线）。
- 两侧突出线：main 去掉侧 bevel 只留顶白+底蚀刻。
- groupbox 右下白斑：下沉框（fill-scroll/log-text/profile-list）改单线 border #808080 + inset 1px 1px #000，去掉右/白边组件。
- 验证：z_title 字形居中；z_tabs 分隔线 demo 同款；pfScroll 554/554；commit 见本轮。

## 第 86 轮：透出横线真因=header 底边线；侧 3D 恢复/选中态压线/637 无滚动/字形缩小
- 透出的两条横线真因定位：header border-bottom 1px #808080（此前两轮误归因于面板 bevel）→ 经典模式 header border-bottom 0。
- TAB 控件左右 3D 边框恢复：main 整圈 4 层 bevel（顶/左白灰、底/右黑灰）；header 底边线去除后顶角不再突出。
- 选中标签左右边框突过分隔线：未选中标签 margin-bottom 0（底边=分隔线上沿），选中态 -1px 仅压线 1px。
- 最小高度 637 滚动条：继续纵向压缩（分组 padding 3/5/4、legend line-height 12、brand padding 2、nav padding-top 6、main padding 6）；探针 pfScroll=539/539 无滚动。
- 最大化按钮图标 8x7（flex 居中），放大确认比例与 demo 一致。
- 验证：z86_left/z86_right 侧线恢复且无透出横线、选中态不突线；z_title 字形居中；pfScroll 539/539；commit 见本轮。

## 第 87 轮：内侧灰线去除/分组内垂直 padding 加回
- 内侧多一条灰线 = 面板 bevel 第二层 inset 2px 2px #dfdfdf（白分隔线下又一条灰线）→ main box-shadow 去掉该层，顶/左仅白 1px。
- 分组内垂直 padding 加回：#profileEditor fieldset padding 6px、opt-grid gap 3px、legend line-height 14；637 最小高度由页眉/页签行压缩兜底（nav padding-top 4、main padding 4、tab min-height 22），探针 pfScroll=548/548 仍无滚动条。
- 验证：z87_left 左缘单白线无内侧灰线；z87_group/z87_group2 分组内边距可见；commit 见本轮。

## 第 88 轮：4 列恢复（P 下限回归）+ 组内垂直间距可见
- 用户指出 4 列变 3 列且垂直 padding 无变化：探针 fixDbg 显示 C=3（P 下限 150 使 880 宽退化为 3 列）→ P 改 max(130, min(300, wAvg+40))，C=4 恢复。
- 组内垂直间距：#profileEditor .opt-grid gap 行距 3→6px（肉眼可见）；4 列使行数减半抵消高度，探针 pfScroll=548/548 637 仍无滚动条。
- 验证：fixDbg C=4；cap_p3 四列排布+行距可见；commit 见本轮。

## 第 89 轮：表头左上留白第三次投诉压缩
- 用户三次投诉表头左上留白：链条 = fill-scroll padding 2px + th padding 2px 4px + th 内嵌 1px + 松行高。
- 修正：.fill-scroll padding 1px；th padding 1px 3px + line-height 14px；放大裁切确认标题文字距表头上/左仅 ~3px，与 demo 紧凑度一致。
- 验证：z89_header 放大图；commit 见本轮。

## 第 90 轮：点击标签分隔线抖动/工具栏垂直居中
- 抖动根因：选中态 padding-bottom/margin 变化改变 nav 内容高度，推动面板顶边白线上下移 → nav 固定 height 27px + align-items flex-start，切换时布局高度恒定。
- 工具栏元素垂直中心不对齐（搜索框/窗口拾取复选框/刷新按钮）：.toolbar align-items center + .toolbar label.inline inline-flex 居中 height 22px。
- 验证：z90_toolbar 放大图复选框/标签与输入框垂直居中；commit 见本轮。

## 第 91 轮：选中态侧边在分隔线收口/表右缘末列边线去除
- 选中态侧边向下透过分隔线：侧边从 box-shadow 改到 .tab::before 伪元素绘制（bottom:1px 收口），背景仍压线 1px 遮住分隔线段；放大图确认侧边止于分隔线、选中态下方无线。
- 表格右侧多余线：末列 th/td border-right 去除，右缘保持白底到容器边；放大图确认。
- 验证：z91_tab/z91_right；commit 见本轮。

## 第 92 轮：标签顶部圆角恢复
- 现象：第 91 轮把侧边 bevel 移到 .tab::before 后，伪元素为矩形，侧边直线填掉了标签顶部左右圆角。
- 修复：.tab::before 加 border-radius: 3px 3px 0 0，侧边 bevel 跟随顶部圆角；像素采样确认角部曲线（抗锯齿 blend 像素、bevel 自边内 2-3px 起绘）。
- 验证：z92_corner 放大图；commit 见本轮。

## 第 93 轮：首标签左侧与面板边连接
- 现象：首标签左白线在 col1、面板左缘白线在 col0，且选中标签侧边在分隔线收口留灰缺口， junction 看起来断开。
- 修复：侧边 bevel 左白线改到 col0（与面板左缘同列同色，col1 改 #dfdfdf）；选中标签 ::before bottom:0 穿透分隔线接到面板边。
- 验证：像素采样 x9 白线自标签顶 y23 贯通到 y56+；z93_join 放大图目检连续。

## 第 94 轮：标签左缘改单条白线（同 demo）
- 现象：第 93 轮左缘留了 col1 #dfdfdf 内层灰线，用户对照 demo 指出多余；demo 标签左缘为单条白线直连面板边。
- 修复：.tab::before 左 bevel 只保留 inset 1px 0 #fff，去掉内层灰线。
- 验证：像素采样左缘单白线 x9 自 y23 贯通到 y52+；z94_join 放大图与 demo 连接方式一致。

## 第 95 轮：未选中标签填满 nav 高度、左白线贯通面板边
- 现象：首标签未选中时（如托管窗口页）标签底边不满 nav 内容高（padding 简写抹掉了底 padding），底与面板顶之间留 2px 灰带，左白线断开；demo 中首标签始终与面板边连接。
- 修复：.tab min-height 23px + padding 3px 9px 6px 填满 nav 内容高；::before 侧边 bottom:0 画到标签底，白线紧邻分隔线白行连续；删除选中标签单独 bottom:0 规则。
- 验证：p0/p2 像素采样 x9 白线自标签顶贯通到 y52+ 无缺口；z95_join 放大图目检与 demo 一致。

## 第 96 轮：未选中态分隔线恢复
- 现象：第 95 轮把标签加高到填满 nav 后，未选中标签背景盖住了面板顶分隔线，未选中态看不到分隔线。
- 修复：.tab 锁 line-height:14px 使未选中标签高度恰为 23px（底边止于分隔线上 1px）；选中标签 padding-bottom 10px 加高到盖住分隔线行。
- 验证：p0/p2 采样 y46：未选中下白线可见、选中下被遮；首标签左白线仍贯通；z96_sep 放大图目检。

## 第 97-98 轮（回顾）：README 截图全量更新与隐私抹除
- 97：五 TAB 整窗截图中英两套更新并补全 README 章节；98：活动窗口页中英截图抹掉 webui 群与 Taiko5DX 标题文本。

## 第 99 轮：隐私文本从 git 历史抹除
- 用户指出看变更历史仍能看到旧截图里的隐私标题：d176d67 引入的 shot_activewin 中英 blob 含未抹除版本。
- 处理：reset --hard d176d67 后 checkout 88d52e9 的抹除版 blob 覆盖两文件，commit --amend 折叠第 98 轮（新哈希 c379502），force push；核查 log --all 该路径仅 c379502 一个 commit。
- 其余历史 blob 核查：旧 shot_managed/shot_options/shot_classic 为选项/配置页（115 浏览器配置，无该两标题），tray_menu_example 用户干净图，均无泄漏。
- 备注：GitHub 服务端旧对象在 GC 前仍可能经 API 直达，分支历史与 diff 已不可见。

## 第 100 轮：Win98 控件组件化 + UI 排版层重构（未提交，待审核）
- 新组件库 src/ui/web/w98ui.css：17 个自包含 .w98-* 控件（titlebar/titlebtn(含字形修饰类)/tabstrip/tab/panel/group/sunken/grid/tag/field/check/slider/menu/sep/confirm/statusbar），bevel/字形/尺寸/按下态/禁用态全套集中在组件，body[data-ui="classic"] 门控，web 主题不受影响。
- index.html/app.js 只挂类与排版：全部控件挂组件类；switchTab 重写 className 时保留 w98-tab；生成式标记（选项/配置分组、复选框、删除/还原按钮、状态标签、菜单分隔）同步挂类。
- style98.css 瘦身为：主题外壳（窗口外框/滚动条/选区/失焦灰标题栏）+ 页面排版（选项页网格/间距/溢出/工具条）+ 页面级例外（profile-del 旧 bevel，提升特异性压组件）。
- 逐像素比对（重构前 stash 重截基线 capO_p0..4 vs 重构后 capN_p0..4）：p0/p1/p2/p3 diff=0；p4 掩掉日志文本区后 diff=0（差异仅日志行时间戳内容）。
- 过程修复：replaceAll 弄坏 class 引号；switchTab className 覆盖丢 w98-tab 致页签回 web 蓝；<main> 与 scanInterval 漏挂组件类；profile-del bevel 例外被组件同特异性覆盖需提特异性。
- 状态：未提交（工作区 index.html/app.js/style98.css 修改 + w98ui.css 新增），待用户审核。
- 追加（组件能力层）：新增 src/ui/web/w98ui.js 行为层——类名常量 CLS、控件工厂（group/checkbox/button/tag/sep/el）、页签选中态切换 setTabActive；app.js 生成式标记与 switchTab/ctxMenu 改调 W98.* API，不再手写组件类名；CLS.tab 保留基础类 "tab"（style.css 共享基样式）否则页签排版漂移。
- 复测：五页逐像素 p0-p4 全 0（p4 掩日志文本区）。
- 追加（列表框与窗口组件）：.w98-listbox 完整列表框组件（沉框+行选中态 tr.sel/li.selected，选中态自 .w98-grid/style98 移入）+ W98.listbox()/listItem() 工厂，三张表列表与配置列表挂类；窗口级组件：外框固定层/失焦灰标题栏/滚动条/选区移入 w98ui.css .w98-windowframe 段（body 挂类），标题栏拖动/双击最大化/系统按钮/八边缩放/焦点失焦行为移入 w98ui.js initWindowChrome/setWindowActive，app.js bindWindowChrome 收敛为单 API 调用。
- 复测：五页逐像素全 0。

## 第 102 轮：右键菜单定位修复（丢失基础类）
- 现象：列表右键菜单不弹出、底部出现异常文本：w98ui.js CLS.menu/menuHidden 只含 w98-menu，丢了 style.css .ctx-menu 基础类（position:fixed/z-index/min-width），菜单掉进文档流排在底部。
- 修复：CLS.menu="ctx-menu w98-menu"、menuHidden 同步补基础类。
- 验证：探针 ctxMenuProbe 程序化 showCtxMenu(50,50) → pos=fixed disp=block rect=50,50,170x58（修复前为流式排布）。

## 第 103 轮：TAB 文本垂直居中与按下抖动
- 现象：标签文本不垂直居中（padding-top 3px 偏上）；按下态 padding 变 4px 居中、释放回 3px → 1px 抖动。
- 修复：.w98-tab 改 flex 居中（align-items/justify-content center、padding 0 9px）；按下态 padding 与常态一致（0 9px）零位移；选中标签 padding 6px 9px 对称，文本中心与未选中一致。
- 验证：文本 ink 行中心 33.5/34.5（盒中心 34/33.5）；stash 二分：capO=capR（第102轮无视觉影响）、capR vs capN 仅页签带 y25-47 差异（即居中修复本身）。
- 追加探针：layoutProbe（main/footer/pre/body 几何）便于后续布局排查。

## 第111轮：Riot.js 页内声明式 UI 试点（选项页）
- 用户要求：先推送第100-103轮组件化成果（c7f8743），再基于 Riot 另封装一版页内声明式 UI。
- 引入 src/ui/web/vendor/riot.js（riot+compiler UMD v10.1.7，1,006,698 B，全局 riot）；新增 src/ui/web/riotui.js。
- riot 10 UMD 关键事实：in-DOM 自定义元素不会被自动注册（mount 只查注册表，component() 仅返回工厂不注册）；元素内 <script> 浏览器不执行、其静态标记只作 slot；正确无构建流程 = compileFromString(标签源码) → inject(code, tagName) 注册 → mount(元素, props)。
- 试点实现：riotui.js 内维护 <ztray-options> 标签源码串（声明式模板：{state.*} 表达式、each 循环、<script> export default 生命周期/事件），编译注册后挂到 #page-options 新元素，props={groups, opts, L}；重挂前先 unregister。
- 表达式修正：T 为函数，模板须用调用式 {state.L("key")}（对象下标式渲染为空）。
- 兜底：index.html 的 <ztray-options> 内静态标记恢复第103轮纯文本版（data-i18n），riot 缺失时页面仍按旧路径渲染；style98.css 的 display:contents 透传规则对两条路径同时生效。
- 验证：同会话 A/B（临时移除 vendor 截静态基线 capBase2 vs riot capRiot4）p0/p1 diff=0；p2/p3/p4 差异为跨启动桌面状态噪声（riot3 vs riot4 同样有差异）；p0 另与第103轮基线 capN_p0 diff=0。
- 探针：新增 cbToggle（合成点击首复选框验证 onCheck→setOptions 链路，b=false m=true a=false status=已保存）与 riotDbg2（挂载结果）；optionChecks=16、groups=2、languageOptions=2、logLevelOptions=6，无 probeErr。

## 第112轮：文件分层盘点与 w98-classic.css 死选择器清理
- 用户问 bin\ui 文件哪些可删/哪些通用框架层/哪些业务层。盘点：vendor/（riot v10.1.7 第三方库）、w98ui.css/w98ui.js（控件组件库+行为层）、style.css（基样式+共享基础类 .tab/.ctx-menu）、style98.css（主题外壳+页面排版）、w98-classic.css（Win98 视觉语言基：字体/bevel/表单控件默认/滚动条）、native_bridge.js（原生桥）、riotui.js（riot 集成层，内嵌选项页模板串属业务）为框架/集成层；index.html/app.js 为业务层；w98-LICENSE.txt 为许可证署名保留；bin\ui\vendor_bak 为构建残留（xcopy /E 不清理旧目录）删除。
- 清理 w98-classic.css 死选择器：删除桌面模拟块 8 行（#desktop/#desktop-icons、#windows/.window/.titlebar/.statusbar/.resize-handle、#taskbar/.task-button/.menu-*/.popup-menu/.start-menu/.menu-bar、.dialog-*/.file-dialog/.file-fields、.explorer-*、.property-*/.list-table/.help-*/.welcome-*/.startup/.boot-progress/.shutdown/.toast/.screensaver/.calendar/.clock/.time-properties/.registry/.ie-*/.search-*/.disk-*/.progress-track/.plain-app/.volume-popup/.task-manager-* 及 @media 640 死引用、.ie-toolbar），28.1KB→4.2KB；保留 font-face、:root 变量、base 重置、表单控件默认、fieldset/legend、.toolbar、滚动条、reduced-motion。
- 依据：当前 index.html/app.js 实际类名清单与死块零交集（confirm 用 w98-confirm、状态栏 w98-statusbar、表格 w98-grid、菜单 w98-menu+ctx-menu 基础类）。
- 验证：剪枝前后无探针同条件截图 p0/p1/p3/p4 diff=0；p2 差异为跨启动桌面窗口列表噪声（逐行文本级）；探针 cb98=cssW98=all 正常。
- 备注：带探针截图与无探针截图存在标题栏渐变 ±1 抖动差（探针创建过 ctx-menu 合成层影响 dither），比对基线须同探针条件。

## 第113轮：样式收敛为单套通用 UI 套件 + riot 集成引擎归位
- 用户质询：为何 w98ui/w98-classic/style98 三套并存、通用的是否应收进一套；riotui.js 含业务内容为何称可复用。
- 收敛：w98-classic.css 删除（基座段并入 w98ui.css ① 基座：字体/变量/元素默认/工具条，工具条取 w98-classic 与 style98 覆盖的合并终态，.toolbar button 去掉 padding 以维持与 .w98-btn 的原有胜负关系）；style98.css 纯化为页面排版层（业务）：壳规则（html:has/body 基础）移入 w98ui 基座、.toolbar 覆盖块移入基座；index.html 删除 w98-classic link 与 cssW98 media 开关；app.js applyUiStyle/探针 cb98 同步改为只认 data-ui 与 link 存在性。
- 最终分层：通用=w98ui.css（①基座②组件③窗口级）+w98ui.js（控件工厂/页签/窗口 chrome/riotMount 集成引擎）；业务=index.html/app.js/style98.css/riotui.js（选项页标签源码与钩子）。
- 验证（无探针同条件 vs 第112轮基线 capClean）：p0/p1/p4 diff=0；p3 仅 6x6=32 像素稀疏 AA 差（删除按钮 × 字形边缘，跨启动亚像素级）；p2 为桌面窗口列表噪声；web 主题（uiClassic=0）门控正确（字体/ accent 回归 web 值，无 classic 泄漏），随后恢复 uiClassic=1。
- 遗留：p3 的 32 像素 AA 差未定位到合并因果（同进程内稳定、跨启动存在），视觉上不可见，记录备查。

## 第114轮：文件/类名重命名 + 自定义元素组件化封装
- 用户指令：style98.css→style.css；riotui.js→ui.js；w98ui→zwin98ui（类名 w98→zwin98）；native_bridge→znative_bridge；ztray→ztrayit；业务标记不应再含 class="w98-xxx"，应直接组件 tag（如 <zwin98-listbox>）。
- 文件重命名：style98.css 内容并入 style.css（经典排版段带选择器改写）；riotui.js→ui.js（全局 window.ui）；w98ui.css/js→zwin98ui.css/js（全局 ZW98UI，CLS 常量 zwin98- 前缀）；native_bridge.js→znative_bridge.js；w98-LICENSE.txt→zwin98-LICENSE.txt；riot 标签 ztray-options→ztrayit-options。
- 组件化：index.html 与 riot 模板全部改用自定义元素 tag（zwin98-btn/check/input/select/slider/group/tab/titlebtn/tabstrip/titlebar/panel/listbox/grid/sunken/statusbar/menu/confirm），业务标记零组件类名；JS 生成路径由 ZW98UI 工厂产出带组件类的原生元素，两路径内部元素类名一致；$ 助手经 __inner 解包命中内部原生控件。
- 关键环境事实：本 WebView2 环境 custom element 反应（connectedCallback）不触发（最小 CE 实测不回调），升级改由双通路保证：启动 scanRoot 主动升级已解析宿主 + 全局 MutationObserver 升级后续插入（riot 渲染）；connectedCallback 挂同一函数作双保险。
- 踩坑与修复：① 宿主 tag 非 <table> 时解析器对 colgroup/thead/tbody 等 table 系子标签错置（detached 片段实测 kids=1、tbody 被 foster 出去），zwin98-grid 改为"注类型"（业务写真实 <table>，套件注组件类）；② FORWARD 列表含 "class" 在拼接 kitCls 后覆盖回宿主原值，致内部元素丢组件类——class 移出 FORWARD、observer 合并 kitCls；③ scanRoot 调用位置早于 sunken/statusbar 等 define，静态宿主漏升级（footer 丢盒致 main 高 +24、整页下移）——scanRoot 移至全部 define 之后；④ 标题按钮修饰类 ::before 同时命中宿主自身产生多余蓝框——修饰类 ::before 规则限定 button 后代；⑤ id 转发后从宿主摘除致 CSS #id 规则失配（#aboutSection 网格定位/min-height 失效）——id/style 保留宿主+内部双持有，$ 解包兜底；⑥ riot onMounted 钩子早于 observer 升级致 $("scanInterval") 命中宿主空值——钩子延后一个宏任务。
- 验证（无探针同条件 vs 第113轮基线 capClean）：p1/p4 diff=0；p3 仅既有 32 像素 AA；p2 为桌面窗口列表噪声；p0 残差 11112 像素两处：标题栏带 y3-18（header 高度 45 vs 基线 46 的 1px 差，品牌文本/控件亚像素 AA）与 y593-597 5 行（about pre 底边 11px 高度差）；功能探针全通（optCheck 2/16、cbToggle、footer 610、main 556）。
- 遗留：header 1px 高度差与 about pre 11px 高度差未继续下钻（视觉不可见），记录备查。

## 第115轮：封装边界收尾（legend/内陷框/缩放柄/页签页容器）
- 用户四问：legend 为何单独存在、sunken 为何有 edit 效果、八边缩放柄是否应入套件、page section 为何不封装成组件 tag。
- legend：zwin98-group 改挂 label 属性，套件在内部 fieldset 首子生成 legend（data-i18n=label）；业务标记与 riot 模板删除手写 <legend>；observer 处理 label 后置变更；riot 挂载后 __onRiotOptionsMount 补跑 applyStaticI18n（否则生成式 legend 停留键名）。
- 内陷框：.zwin98-sunken 语义明确为通用 3D 内陷框（bevel+白面、只读容器/预格式化文本）；新增 .zwin98-editbox（同 bevel+白面+user-select:text）与 zwin98-editbox 标签（内部 textarea），编辑语义单独成组件。
- 八边缩放柄：业务标记 8 个 div 删除，改由 zwin98ui.js 套件加载时生成（class window-resize-handle + data-edge），initWindowChrome 仍按类查询。
- 页签页容器：<section class="page"> 改 <zwin98-tabpage> 自类型组件（kitCls="page"），switchTab 的 .page 查询与 className 切换不变；CSS .page/.page.active 类规则继续生效。
- 验证：p0 残差与第114轮持平（11112：标题栏 1px 带 + about 底边 5 行）；p1 21 像素/p3 行带为跨启动状态噪声（Profiles 页目视全对：legend 译文、编辑器填充、按钮态）；p4=0；p2 噪声；探针 switchLog 五页签切换正常、optCheck 2/16、footer/main 几何正常。

## 第116轮：窗口系统按钮组入套件
- 用户指认：index.html 的 span.win-controls + 三个带字形 svg 的 zwin98-titlebtn（min/max/close）仍属业务标记，应入通用套件。
- 处理：zwin98ui.js 加载时生成 win-controls 容器与三个 zwin98-titlebtn（id 沿用 windowMinimize/windowToggleMaximize/windowClose，修饰类、title、像素字形 svg path 全部内置，创建后直接 upgradeHost）；index.html 删除该 span 块；initWindowChrome 按 id 绑定不变。
- 验证：p0 残差 11112→1407（仅标题栏 y4-18 与状态栏 y613-629 稀疏 AA；状态栏差异为探针 cbToggle 写入"已保存" vs 基线空）；handleAudit resizes=12、dragTest 正常、upErr=none。

## 第117轮：系统按钮改由 zwin98-titlebar 的 buttons 属性生成
- 用户指令：按钮是 titlebar 的一部分，应封装在 <zwin98-titlebar> 内，指定 buttons="min|max|close" 属性，而不是加载时生成容器。
- 处理：zwin98ui.js 增加 BTN_DEFS（id/修饰类/title/字形 svg path）与 buildTitleButtons(inner, spec)；zwin98-titlebar 的升级 post 钩子读 buttons 属性（"|" 分隔）在内部 span 末生成 win-controls 容器与 titlebtn 宿主并 upgradeHost；删除第116轮的加载时生成 IIFE；index.html 的 <zwin98-titlebar class="brand"> 加 buttons="min|max|close"。
- 连带修复：BTN_DEFS 为 var 不提升，scanRoot 升级 titlebar 时 post 钩子读不到 → 定义块前移至 makeLegend 之前；web 主题 win-controls 内嵌 titlebar 后失去 flex margin-left:auto 右对齐 → style.css 加 body[data-ui="web"] header{position:relative} 与 .win-controls{position:absolute;top:8px;right:14px}（classic 已有同名规则）。
- 验证：classic p0 残差 1420（与第116轮持平：标题栏 y4-18 AA + 状态栏探针噪声）；upErr=none；tb2 三按钮 824/842/860 就位；web 主题截图系统按钮右对齐正常；探针全通。
