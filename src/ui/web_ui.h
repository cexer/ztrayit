#pragma once

// WebUI：WebView2 主窗口（选项/托管窗口/Profile 编辑器/日志）+ JS 桥接命令分发。
// 页面协议（沿用 ztkhack）：
//   页面 → 原生：window.native.callNative(JSON.stringify({name, args})) 同步返回 JSON 字符串
//   原生 → 页面：callJs("onXxx", jsonPayload, NULL)，页面函数收到 JSON 字符串需自行 parse
//   就绪握手：页面 window.onNativeReady / window.onAllReady

#include "base_utils.h"
#include "json_utils.h"
#include "web_window.h"
#include "app_config.h"

#include <vector>
#include <utility>

class TrayItApp;

class WebUi
{
public:
    WebUi();

    bool initialize(TrayItApp* app);
    void shutdown();

    void show(bool show);
    bool isVisible() const { return m_visible; }
    HWND nativeHwnd() const;                   // 主窗口句柄（前台激活用）
    void bringToFront();                       // 主窗口提到前台（三重前台锁）

    void pushStrings(bool force = false);      // 语言切换 → 页面刷新文案（force=隐藏态也推）
    void jsClearDbgLogs();                      // 调试：清空页面事件日志
    void jsSetPage(int idx);                    // 调试/截图：同步切页（__setPage）
    void pickFirstProfile();                    // 调试/截图：选中 Profile 首项（__pickFirstProfile）
    void debugSetBounds(int w, int h);          // 调试：改主窗口尺寸（WM_APP+34）
    bool capturePreview(const ZString& path);   // WebView2 CapturePreview 抓当前页为 PNG
    void pushWindowsChanged();                 // 托管窗口变化通知（页面自行拉取）
    void pushFinderPick(HWND hwnd);            // Finder Tool 拾取结果推送
    void openProfileEditor(const ZString& profileName);
    // 托盘菜单/外部触发：主窗口跳转指定页签（options/windows/activewin/profiles/logs/about）
    void showPage(const ZString& page);
    // 主窗口可见时捕获当前大小/位置到配置（供"记住上次窗口"）
    void captureBoundsIfVisible();
    void debugProbe();                         // 调试：拉取页面渲染状态写入日志

protected:
    bool _onNativeCommand(const ZString& name, ZJsonHandle args, ZJsonOwned* result);
    bool _dispatchNativeCommand(const ZString& name, ZJsonHandle args, ZJsonOwned* result);

    // 无边框窗口：剥离原生标题栏/边框（chrome 由页面自绘，ztkhack 原理）
    void _applyFramelessStyle();
    // 任务栏按钮图标（WM_SETICON + 类图标）
    void _applyTaskbarIcon();

    // 原生命令执行期间的页面推送改为延迟到命令返回后同步执行：
    // 渲染进程正阻塞在同源 callNative 中等待返回，此时同步 callJs 会循环等待超时（卡死 30s）
    bool m_inNativeCommand;
    std::vector<std::pair<std::string, std::string> > m_pendingJsCalls;
    void _pushToJs(const char* func, ZJsonOwned* payload);
    void _flushPendingJsCalls();

public:
    // 由 WM_APP+30 触发：在消息循环空闲迭代里 flush 延迟推送
    void flushPendingJs();

    bool _cmdGetBootstrap(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdSetOptions(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdSetLanguage(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdGetManagedWindows(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdGetShellIcons(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdSetShellIconHidden(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdWindowAction(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdOpenProfile(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdManageWindow(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdNewProfileFromWindow(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdGetWindowState(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdWindowCommand(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdRestoreWindow(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdGetProfiles(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdSaveProfile(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdDeleteProfile(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdToggleProfile(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdGetLogs(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdSetLogLevel(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdGetActiveWindows(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdSetUiPrefs(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdGetTrayDiag(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdChooseIconFile(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdSetFinderMode(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdRegenerateProfileGuid(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdImportPredefined(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdExportSettings(ZJsonHandle args, ZJsonOwned* result);
    bool _cmdUninstall(ZJsonHandle args, ZJsonOwned* result);

    void _fillOptionsJson(ZJsonOwned* out, const TrayOptions& options);

    ZWebWindow2Ptr m_window;
    TrayItApp* m_app;
    bool m_visible;
    long m_langListenerHandle;
};