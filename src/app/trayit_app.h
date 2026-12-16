#pragma once

// trayit 应用层：消息窗口 + 托盘图标编排 + 右键菜单 + 窗口恢复 + WebUI 桥接。
// 职责边界：本类不直接读写配置字段含义（TrayConfig/TrayProfileStore 提供数据），
// 只负责把核心层事件（注册/移除/变化/托盘点击）翻译成 UI 副作用。

#include "base_utils.h"
#include "managed_windows.h"
#include "tray_icons.h"
#include "global_hooks.h"

#include <thread>

class WebUi;

class TrayItApp : public IManagedWindowsSink
{
public:
    static TrayItApp* instance();
    static void finalizeInstance();

    bool initialize(HINSTANCE hInstance, bool isolatedUi = false);
    void run();               // 消息循环（阻塞）
    void exitApp();           // 清理 + PostQuitMessage
    bool exiting() const { return m_exiting; }

    HINSTANCE hInstance() const { return m_hInstance; }
    HWND messageWindow() const { return m_hwndMessage; }
    TrayIconManager* trayIcons() { return &m_trayIcons; }
    HWND hwndMessage() const { return m_hwndMessage; }
    WebUi* webUi() const { return m_webUi; }

    // ---- IManagedWindowsSink ----
    virtual void onManagedWindowAdded(ManagedWindowEntry* entry);
    virtual void onManagedWindowRemoving(ManagedWindowEntry* entry, bool byUser);
    virtual void onManagedWindowsChanged();

    // ---- 主窗口 ----
    void showMainWindow(bool show);
    void onWebUiShowRedeemed();             // show 门控兑现后前台激活/自身图标状态落地
    bool mainWindowVisible() const;
    // closeToTray 开启时主窗口隐藏后自身托盘图标常驻（放入托盘）
    void onMainWindowHiddenToTray();

    // ---- 托管窗口操作 ----
    void restoreManagedWindow(HWND hwnd);
    void minimizeManagedWindow(HWND hwnd);

    // ---- 选项变更落地（自身图标/自启/扫描间隔/全部托管图标重建）----
    void applyOptionsChanged();
    void updateSelfTrayIcon();

    // Profile 保存/切换后即时落地：启用+放入托盘→重建托管图标；否则解除托管
    void applyProfileChange(const ZString& profileName);

    // ---- Shell Icons 清理（NIS_HIDDEN 列表应用/切换）----
    void applyShellIconsOption();
    void setShellIconHiddenState(const ZString& iconKey, bool hidden);

    // ---- 窗口操作（WebUI 右键菜单）：restore/minimize/hide/close ----
    bool windowAction(HWND hwnd, const ZString& action);

    // 活动窗口列表"放入托盘"：匹配 Profile 登记托管；无匹配则按窗口新建配置再登记
    ZString manageWindowNow(HWND hwnd);

    // Finder Tool：开启后左键拾取他人窗口 → 推送页面高亮
    void setFinderMode(bool on);

    // 开机自启：HKCU Run 键
    void applyRunAtStartup(bool enable);

protected:
    TrayItApp();
    ~TrayItApp();

    enum AppMenuIds
    {
        IDM_WIN_BASE = 100,       // +i：还原第 i 个托管窗口
        IDM_OPTIONS = 200,
        IDM_EXIT = 201,
        IDM_WINDOW_ATTRIBUTES = 202,
        IDM_HIDE = 203,           // 隐藏全部受影响窗口
        IDM_CLOSE = 204,          // 关闭全部受影响窗口
        IDM_TOGGLE_TRAY = 205,    // Place in System Tray 开关（首窗口 Profile）
        IDM_EDIT_PROFILE = 206    // 编辑 Profile
    };

    static LRESULT CALLBACK _messageWndProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);
    LRESULT _onMessage(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);

    void _createMessageWindow();
    void _startScanTimer();
    void _stopScanTimer();
    // 消息窗意外销毁时自愈：重建消息窗 + 托盘回调窗重置 + 全量重加图标
    void _rebuildMessageWindow();
    void _startWatchdog();

    // 托盘事件路由（TrayIconManager sink）
    void _onTrayEvent(const ZString& iconKey, TrayIconManager::TrayEvent event);
    void _showTrayMenu(const ZString& iconKey);
    void _onTrayMenuCommand(int commandId);
    void _onFinderPick(HWND hwnd);

    // iconKey 解析
    ZString _iconKeyForEntry(const ManagedWindowEntry* entry) const;
    std::vector<HWND> _hwndsOfIconKey(const ZString& iconKey) const;

    // 图标/tooltip 策略
    ZString _buildTooltip(const ManagedWindowEntry* entry) const;
    void _syncEntryIcon(ManagedWindowEntry* entry);
    void _updateAllTooltips();
    void _applyShellHiddenToIcon(const ZString& iconKey);

    HINSTANCE m_hInstance;
    HWND m_hwndMessage;
    UINT m_trayCallbackMessage;
    UINT m_taskbarCreatedMessage;
    TrayIconManager m_trayIcons;
    GlobalHooks m_hooks;
    WebUi* m_webUi;
    bool m_mainWindowVisible;
    bool m_selfPark;                 // closeToTray park：自身托盘图标常驻
    bool m_exiting;
    bool m_isolatedUi = false;
    UINT_PTR m_scanTimerId;
    HWND m_pendingFgHwnd;         // 托盘激活后 300ms 再确认前台（恢复动画竞态）
    std::vector<HWND> m_menuWindowHwnds;
    std::thread m_watchdog;       // 周期检查消息窗存活（自愈）
};