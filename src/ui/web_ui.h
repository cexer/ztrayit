#pragma once

// ZionJS owns the desktop window. WebUi dispatches ZTrayIt business commands.
#include "base_utils.h"
#include "json_utils.h"
#include "web_window.h"
#include "zion_host.h"
#include "app_config.h"

#include <vector>
#include <utility>

class TrayItApp;

class WebUi
{
public:
    WebUi();
    static void selectEngine(bool wke);
    bool engineBusy() const { return m_zion && m_zion->busy(); }

    bool initialize(TrayItApp* app);
    void shutdown();

    void show(bool show);
    bool isVisible() const { return m_visible; }
    bool isWindowShown() const { return m_showRedeemed && m_visible; }
    bool isShowDeferred() const { return m_visible && !m_showRedeemed; }
    void processPendingShow();                 // WM_APP+35：消息循环中安全兑现显示/捕获门
    void checkShowTimeout();                   // 主窗口消息窗计时器 3：超时错误壳兜底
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

    enum ShowPolicy
    {
        SHOW_POLICY_PENDING = 0,
        SHOW_POLICY_STARTUP = 1,
        SHOW_POLICY_FULLLOADED = 2,
        SHOW_POLICY_ERROR = 3
    };
    void _onNavigationStarting();
    void _redeemShow(bool calledFromShowRequest);
    void _scheduleShowRedeem();
    void _beginHiddenRender();
    void _startShowTimeout();
    void _cancelShowTimeout();
    void _showNativeErrorShell(const ZString& message);
    const wchar_t* _showPolicyName() const;
    void _closeMainWindow();
    bool m_documentShown = false; // Set only after a successful business UI show.
    bool m_redeemCancelled = false; // Sticky until the current message-pumping call unwinds.
    bool m_showRedeemed;
    bool m_showRedeemPosted;
    bool m_showRedeemInFlight;
    bool m_hiddenRenderStarted;
    bool m_showTimeoutActive;
    bool m_shuttingDown;
    int m_showPolicy;
    unsigned m_showPolicyId;
    bool m_contentReady;
    ZString m_showLoadError;
    ZString m_captureGate;

    // Candidate is confirmed by contentReady and consumed only at first show redeem.
    ZString m_bootLang;
    std::map<ZString, ZString> m_bootStrings;
    unsigned m_bootPolicyId;
    bool m_bootCandidate;
    bool m_bootConfirmed;
    bool m_bootConsumed;
    bool _consumeBootstrapStrings();
    void _invalidateBootstrapStrings();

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

    std::unique_ptr<ZionHost> m_zion;
    ZWebWindow2Ptr m_window;
    TrayItApp* m_app;
    bool m_visible;
    long m_langListenerHandle;
};