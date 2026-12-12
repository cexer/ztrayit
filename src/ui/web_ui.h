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

class TrayItApp;

class WebUi
{
public:
    WebUi();

    bool initialize(TrayItApp* app);
    void shutdown();

    void show(bool show);
    bool isVisible() const { return m_visible; }

    void pushStrings();                        // 语言切换 → 页面刷新文案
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

    // 无边框窗口：剥离原生标题栏/边框（chrome 由页面自绘，ztkhack 原理）
    void _applyFramelessStyle();
    // 任务栏按钮图标（WM_SETICON + 类图标）
    void _applyTaskbarIcon();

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