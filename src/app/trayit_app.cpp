#include "trayit_app.h"
#include "web_ui.h"
#include "app_config.h"
#include "profiles.h"
#include "window_scanner.h"
#include "process_info.h"
#include "log_service.h"
#include "lang_service.h"
#include "resource.h"

#include <shellapi.h>

static TrayItApp* s_app = NULL;

TrayItApp* TrayItApp::instance()
{
    if (!s_app)
        s_app = new TrayItApp();
    return s_app;
}

void TrayItApp::finalizeInstance()
{
    delete s_app;
    s_app = NULL;
}

TrayItApp::TrayItApp()
{
    m_hInstance = NULL;
    m_hwndMessage = NULL;
    m_trayCallbackMessage = WM_APP + 10;
    m_taskbarCreatedMessage = 0;
    m_webUi = NULL;
    m_mainWindowVisible = false;
    m_selfPark = false;
    m_exiting = false;
    m_scanTimerId = 0;
    m_pendingFgHwnd = NULL;
}

TrayItApp::~TrayItApp()
{
    if (m_webUi)
    {
        delete m_webUi;
        m_webUi = NULL;
    }
}

bool TrayItApp::initialize(HINSTANCE hInstance, bool isolatedUi)
{
    m_isolatedUi = isolatedUi;
    m_hInstance = hInstance;

    _createMessageWindow();
    if (!m_hwndMessage)
    {
        ZERROR(ZTEXT("Message window creation failed: err=%u"), GetLastError());
        return false;
    }

    m_taskbarCreatedMessage = RegisterWindowMessageW(ZTEXT("TaskbarCreated"));

    bool overlapOpt = zbase_utils::startupOptEnabled(zbase_utils::ZSTARTUP_OPT_OVERLAP);
    if (overlapOpt)
    {
        ZINFO(ZTEXT("Startup opt: overlap WebUI init before tray/hooks/scanner"));
        m_webUi = new WebUi();
        if (!m_webUi->initialize(this))
        {
            ZWARN(ZTEXT("Web ui initialization failed; tray functionality still available"));
            delete m_webUi;
            m_webUi = NULL;
        }
    }

    m_trayIcons.initialize(m_hwndMessage, m_trayCallbackMessage,
        std::bind(&TrayItApp::_onTrayEvent, this, std::placeholders::_1, std::placeholders::_2));

    _startWatchdog();
    updateSelfTrayIcon();

    TrayManagedWindows::instance()->setSink(this);

    if (!m_isolatedUi && !m_hooks.initialize())
        ZWARN(ZTEXT("Global hooks partially failed; temporary-tray shortcuts may not work"));
    m_hooks.setFinderSink(std::bind(&TrayItApp::_onFinderPick, this, std::placeholders::_1));

    TrayConfig* config = TrayConfig::instance();
    TrayWindowScanner::instance()->setScanIntervalMs(config->scanIntervalMs());
    _startScanTimer();
    if (!m_isolatedUi) TrayWindowScanner::instance()->scanNow();

    applyRunAtStartup(config->options().runAtStartup);

    if (!overlapOpt)
    {
        m_webUi = new WebUi();
        if (!m_webUi->initialize(this))
        {
            ZWARN(ZTEXT("Web ui initialization failed; tray functionality still available"));
            delete m_webUi;
            m_webUi = NULL;
        }
    }

    // 正常启动自动显示主窗口（不再仅驻留托盘；避免隐藏窗口影响 rAF/编译完成）
    if (m_webUi)
    {
        ZINFO(ZTEXT("Startup: showing main window"));
        showMainWindow(true);
    }

    ZINFO(ZTEXT("Ztrayit app initialized: version=%s msgWnd=0x%p"),
        TRAYIT_VERSION_TEXT, m_hwndMessage);
    return true;
}

void TrayItApp::run()
{
    MSG msg;
    while (GetMessageW(&msg, NULL, 0, 0) > 0)
    {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
}

void TrayItApp::exitApp()
{
    if (m_exiting)
        return;
    if (m_webUi && m_webUi->engineBusy())
    {
        // A native file picker can pump an exit message inside a WKE call.
        SetTimer(m_hwndMessage, 4, 50, nullptr);
        return;
    }
    m_exiting = true;

    ZINFO(ZTEXT("Ztrayit exit requested"));

    // 退出前把隐藏中的托管窗口与主窗口恢复到任务栏（托盘图标消失后否则永远不可见）
    {
        std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->allEntries();
        int restored = 0;
        for (size_t i = 0; i < entries.size(); ++i)
        {
            HWND hwnd = entries[i]->hwnd;
            if (hwnd && IsWindow(hwnd) && !IsWindowVisible(hwnd))
            {
                ShowWindow(hwnd, SW_RESTORE);
                restored++;
            }
        }
        ZINFO(ZTEXT("Exit restore: %d hidden managed windows shown"), restored);
    }
    if (m_webUi && !m_mainWindowVisible)
    {
        m_webUi->show(true);
        m_mainWindowVisible = true;
        ZINFO(ZTEXT("Exit restore: main window shown"));
    }

    if (m_webUi)
        m_webUi->shutdown();

    m_hooks.shutdown();
    m_trayIcons.shutdown();
    TrayManagedWindows::instance()->clearAll(false);

    TrayConfig::instance()->save();
    TrayProfileStore::instance()->saveIfDirty();

    if (m_scanTimerId)
    {
        KillTimer(m_hwndMessage, m_scanTimerId);
        m_scanTimerId = 0;
    }
    if (m_hwndMessage)
    {
        DestroyWindow(m_hwndMessage);
        m_hwndMessage = NULL;
    }
    if (m_watchdog.joinable())
        m_watchdog.join();

    PostQuitMessage(0);
}

void TrayItApp::_createMessageWindow()
{
    ZString suffix = zbase_utils::testInstanceSuffix();
    ZString className = ZString(ZTEXT("ZTrayItAppMessageWindow")) + (suffix.empty() ? ZString() : (ZString(ZTEXT("_")) + suffix));
    WNDCLASSEXW wc = { 0 };
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = _messageWndProc;
    wc.hInstance = m_hInstance;
    wc.hIcon = LoadIconW(m_hInstance, MAKEINTRESOURCEW(IDI_TRAYIT_APP));
    wc.lpszClassName = className.c_str();
    if (!RegisterClassExW(&wc))
    {
        ZERROR(ZTEXT("Message window class register failed: err=%u"), GetLastError());
        return;
    }

    // 顶层不可见窗口：HWND_MESSAGE 收不到 TaskbarCreated 广播（任务栏崩溃重建后靠它重建托盘图标）
    m_hwndMessage = CreateWindowExW(0, className.c_str(), ZTEXT(""),
        WS_POPUP, 0, 0, 0, 0, NULL, NULL, m_hInstance, this);
}

void TrayItApp::_startWatchdog()
{
    m_watchdog = std::thread([this]
    {
        while (!m_exiting)
        {
            for (int i = 0; i < 6 && !m_exiting; ++i)
                Sleep(500);
            if (m_exiting)
                break;
            if (m_hwndMessage && !IsWindow(m_hwndMessage))
                m_hwndMessage = NULL;
            if (!m_hwndMessage)
            {
                HWND web = m_webUi ? m_webUi->nativeHwnd() : NULL;
                if (web && IsWindow(web))
                    ZINFO(ZTEXT("Watchdog: message window missing, requesting rebuild"));
                PostMessageW(web ? web : m_hwndMessage, WM_APP + 33, 0, 0);
            }
        }
    });
}

void TrayItApp::_rebuildMessageWindow()
{
    _createMessageWindow();
    if (!m_hwndMessage)
        return;
    m_trayIcons.setCallbackWindow(m_hwndMessage);
    m_trayIcons.rebuildAllIcons();
    _startScanTimer();
    ZWARN(ZTEXT("Message window rebuilt (watchdog self-heal): hwnd=0x%p"), (void*)m_hwndMessage);
}

void TrayItApp::_startScanTimer()
{
    if (m_isolatedUi) return;
    if (m_scanTimerId)
        KillTimer(m_hwndMessage, m_scanTimerId);
    m_scanTimerId = SetTimer(m_hwndMessage, 1, TrayWindowScanner::instance()->scanIntervalMs(), NULL);
}

void TrayItApp::_stopScanTimer()
{
    if (m_scanTimerId)
    {
        KillTimer(m_hwndMessage, m_scanTimerId);
        m_scanTimerId = 0;
    }
}

LRESULT CALLBACK TrayItApp::_messageWndProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    TrayItApp* pSelf = NULL;
    if (message == WM_NCCREATE)
    {
        CREATESTRUCTW* cs = (CREATESTRUCTW*)lParam;
        pSelf = (TrayItApp*)cs->lpCreateParams;
        if (pSelf)
            SetWindowLongPtrW(hwnd, GWLP_USERDATA, (LONG_PTR)pSelf);
    }
    else
    {
        pSelf = (TrayItApp*)GetWindowLongPtrW(hwnd, GWLP_USERDATA);
    }
    if (pSelf)
        return pSelf->_onMessage(hwnd, message, wParam, lParam);
    return DefWindowProcW(hwnd, message, wParam, lParam);
}

LRESULT TrayItApp::_onMessage(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    switch (message)
    {
    case WM_TIMER:
        if (wParam == 4)
        {
            KillTimer(hwnd, 4);
            exitApp();
            return 0;
        }
        if ((UINT_PTR)wParam == 1)
        {
            TrayWindowScanner::instance()->scanNow();
            if (m_webUi)
                m_webUi->captureBoundsIfVisible();
            TrayConfig::instance()->saveIfDirty();
            return 0;
        }
        if ((UINT_PTR)wParam == 2)
        {
            KillTimer(m_hwndMessage, 2);
            HWND h = m_pendingFgHwnd;
            m_pendingFgHwnd = NULL;
            if (h && IsWindow(h))
            {
                SetForegroundWindow(h);
                BringWindowToTop(h);
            }
            return 0;
        }
        if ((UINT_PTR)wParam == 3)
        {
            if (m_webUi)
                m_webUi->checkShowTimeout();
            return 0;
        }
        break;

    case WM_COMMAND:
        _onTrayMenuCommand(LOWORD(wParam));
        return 0;

    default:
        break;
    }

    if (message == m_trayCallbackMessage)
    {
        m_trayIcons.onCallbackMessage(wParam, lParam);
        return 0;
    }

    if (message == WM_APP + 11)
    {
        // 调试/桥接入口：wParam=目标窗口 hwnd → 直接注入临时进托盘请求
        // （WH_MOUSE 全局钩子在 Win10/11 需要 DLL，本环境走 WH_MOUSE_LL；
        //   自动化测试无真实鼠标输入时用此入口驱动临时进托盘流程）
        TrayWindowScanner::instance()->requestTemporaryTray((HWND)wParam);
        return 0;
    }

    if (message == WM_APP + 12)
    {
        // 第二实例启动时经单实例机制投递：显示主窗口
        ZINFO(ZTEXT("Activation request from second instance; showing main window"));
        showMainWindow(true);
        return 0;
    }

    if (message == WM_APP + 13)
    {
        // 调试入口：拉取页面渲染状态写日志
        if (m_webUi)
            m_webUi->debugProbe();
        return 0;
    }

    if (message == WM_APP + 14 || message == WM_APP + 15)
    {
        // 调试入口：切换界面语言（14=en_US，15=zh_CN），验证运行时多语言链路
        ZString lang = (message == WM_APP + 14) ? ZTEXT("en_US") : ZTEXT("zh_CN");
        if (ZLangService::instance() && ZLangService::instance()->setLanguage(lang))
        {
            lang = ZLangService::instance()->currentLanguage();
            TrayConfig::instance()->setLanguage(lang);
            TrayConfig::instance()->save();
            if (m_webUi)
                m_webUi->pushStrings();
            ZINFO(ZTEXT("Debug language switched to %s"), lang.c_str());
        }
        else
        {
            ZWARN(ZTEXT("Debug language switch failed: %s"), lang.c_str());
        }
        return 0;
    }

    if (message == WM_APP + 16 || message == WM_APP + 17 || message == WM_APP + 18)
    {
        // 调试入口：对全部托管窗口执行菜单命令（16=隐藏 17=关闭 18=Place in Tray 开关）
        m_menuWindowHwnds.clear();
        std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->allEntries();
        for (size_t i = 0; i < entries.size(); ++i)
            m_menuWindowHwnds.push_back(entries[i]->hwnd);
        int cmd = (message == WM_APP + 16) ? IDM_HIDE
                : (message == WM_APP + 17) ? IDM_CLOSE
                : IDM_TOGGLE_TRAY;
        ZINFO(ZTEXT("Debug menu command %d on %d windows"), cmd, (int)m_menuWindowHwnds.size());
        _onTrayMenuCommand(cmd);
        return 0;
    }

    if (message == WM_APP + 19)
    {
        // 调试入口：切换库中第一个 Profile 的 showInTray（无托管窗口时也可用）
        std::vector<TrayProfile>& all = TrayProfileStore::instance()->profiles();
        if (!all.empty())
        {
            all[0].showInTray = !all[0].showInTray;
            TrayProfileStore::instance()->markDirty();
            TrayProfileStore::instance()->save();
            ZINFO(ZTEXT("Debug toggle place-in-tray: profile=%s showInTray=%d"),
                all[0].name.c_str(), all[0].showInTray ? 1 : 0);
            applyOptionsChanged();
        }
        return 0;
    }

    if (message == WM_APP + 20)
    {
        // 调试入口：导入 exe 同目录 trayit.std 预定义 Profile
        ZString path = zbase_utils::currentModuleSubPath(ZTEXT("trayit.std"));
        int n = TrayProfileStore::instance()->importFromRegFile(path);
        ZINFO(ZTEXT("Debug import predefined: %d profiles from %s"), n, path.c_str());
        return 0;
    }

    if (message == WM_APP + 30)
    {
        // 延迟推送：原生命令返回后的消息循环迭代里 flush 页面推送
        if (m_webUi)
            m_webUi->flushPendingJs();
        return 0;
    }

    if (message == WM_APP + 35)
    {
        // show 门控：原生命令返回后的消息循环迭代里安全兑现（CapturePreview/ShowWindow/callJs）
        if (m_webUi)
            m_webUi->processPendingShow();
        return 0;
    }

    if (message == WM_APP + 32)
    {
        // 调试：退出（自测退出恢复隐藏窗口用）
        ZINFO(ZTEXT("Debug exit requested"));
        exitApp();
        return 0;
    }

    if (message == WM_APP + 33)
    {
        // watchdog：消息窗缺失时主线程自愈重建
        _rebuildMessageWindow();
        return 0;
    }

    if (message == WM_APP + 21)
    {
        // 调试：模拟第一个托管窗口托盘图标单击（自测前台激活用）
        std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->allEntries();
        if (!entries.empty())
        {
            ZString key = _iconKeyForEntry(entries[0]);
            _onTrayEvent(key, TrayIconManager::TRAY_EVENT_CLICK);
            ZINFO(ZTEXT("Debug tray click simulated: key=%s"), key.c_str());
        }
        else
            ZWARN(ZTEXT("Debug tray click: no managed entries"));
        return 0;
    }

    if (message == WM_APP + 23)
    {
        // 调试：模拟自身托盘图标单击（自测主窗口前台激活用）
        _onTrayEvent(ZTEXT("self"), TrayIconManager::TRAY_EVENT_CLICK);
        ZINFO(ZTEXT("Debug self tray click simulated: visible=%d"),
            mainWindowVisible() ? 1 : 0);
        return 0;
    }

    if (message == WM_APP + 24)
    {
        // 调试：切换到活动窗口页（真实鼠标拖动自测用）
        if (m_webUi)
        {
            m_webUi->showPage(ZTEXT("activewin"));
            m_webUi->flushPendingJs();
        }
        return 0;
    }

    if (message == WM_APP + 25)
    {
        // 调试：清空页面事件日志（真实鼠标自测用）
        if (m_webUi)
            m_webUi->jsClearDbgLogs();
        return 0;
    }

    if (message == WM_APP + 26)
    {
        // 调试：切换指定页截图用：wParam 0=选项 1=托管 2=活动 3=配置 4=日志
        ZINFO(ZTEXT("Debug WM_APP+26 received: wParam=%d webUi=%p"), (int)wParam, (void*)m_webUi);
        if (m_webUi && wParam < 5)
        {
            m_webUi->jsSetPage((int)wParam);
        }
        return 0;
    }

    if (message == WM_APP + 34)
    {
        // 调试：改主窗口尺寸（wParam=宽 lParam=高）复现宽度相关布局问题
        if (m_webUi)
            m_webUi->debugSetBounds((int)(int)wParam, (int)(int)lParam);
        return 0;
    }

    if (message == WM_APP + 31)
    {
        // 调试：WebView2 CapturePreview 截图：wParam=页号 0-4，窗口可保持隐藏不弹出
        int page = (int)wParam;
        if (m_webUi && page >= 0 && page < 5)
            m_webUi->jsSetPage(page);
        if (m_webUi && page == 3)
            m_webUi->pickFirstProfile();
        ZString tmpPath;
        {
            wchar_t buf[MAX_PATH] = { 0 };
            if (GetTempPathW(MAX_PATH, buf))
            {
                wchar_t suffix[32] = { 0 };
                swprintf_s(suffix, 32, L"%d", page);
                tmpPath = ZString(buf) + ZTEXT("ztrayit_cap_") + ZString(suffix) + ZTEXT(".png");
            }
        }
        bool ok = (m_webUi && !tmpPath.empty()) ? m_webUi->capturePreview(tmpPath) : false;
        ZINFO(ZTEXT("Debug capture page=%d ok=%d path=%s"), page, ok ? 1 : 0, tmpPath.c_str());
        return 0;
    }

    if (m_taskbarCreatedMessage && message == m_taskbarCreatedMessage)
    {
        ZINFO(ZTEXT("Taskbar recreated; rebuilding tray icons"));
        m_trayIcons.rebuildAllIcons();
        return 0;
    }

    if (message == WM_DESTROY)
    {
        _stopScanTimer();
        KillTimer(m_hwndMessage, 2);
        return 0;
    }

    return DefWindowProcW(hwnd, message, wParam, lParam);
}

// ==================== IManagedWindowsSink ====================

void TrayItApp::onManagedWindowAdded(ManagedWindowEntry* entry)
{
    if (!entry)
        return;
    _syncEntryIcon(entry);
    if (m_webUi)
        m_webUi->pushWindowsChanged();
}

void TrayItApp::onManagedWindowRemoving(ManagedWindowEntry* entry, bool byUser)
{
    if (!entry)
        return;

    const TrayOptions& opt = TrayConfig::instance()->options();
    ZString iconKey = _iconKeyForEntry(entry);

    if (opt.groupIcons && !entry->appName.empty())
    {
        // 分组图标：同应用还有其他窗口则移交给它，否则删除
        std::vector<ManagedWindowEntry*> others = TrayManagedWindows::instance()->findByApp(entry->appName);
        ManagedWindowEntry* next = NULL;
        for (size_t i = 0; i < others.size(); ++i)
        {
            if (others[i]->hwnd != entry->hwnd)
            {
                next = others[i];
                break;
            }
        }
        if (next && m_trayIcons.hasIcon(iconKey))
            m_trayIcons.addOrUpdateIcon(iconKey, next->icon, _buildTooltip(next));
        else if (m_trayIcons.hasIcon(iconKey))
            m_trayIcons.removeIcon(iconKey);
    }
    else if (m_trayIcons.hasIcon(iconKey))
    {
        m_trayIcons.removeIcon(iconKey);
    }

    if (m_webUi)
        m_webUi->pushWindowsChanged();
}

void TrayItApp::onManagedWindowsChanged()
{
    _updateAllTooltips();

    const TrayOptions& opt = TrayConfig::instance()->options();
    if (opt.showIconOnlyWhenMinimized)
    {
        // 隐藏状态可能翻转（最小化进托盘/用户还原），逐条目重算图标可见性
        std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->allEntries();
        for (size_t i = 0; i < entries.size(); ++i)
            _syncEntryIcon(entries[i]);
    }

    if (m_webUi)
        m_webUi->pushWindowsChanged();
}

// ==================== 主窗口 ====================

void TrayItApp::showMainWindow(bool show)
{
    if (!m_webUi)
    {
        ZWARN(ZTEXT("Main window show requested but web ui unavailable"));
        return;
    }
    // 先提交 desired 状态：show() 内同步 callJs/capture 会泵消息，可能嵌套 show(false)/exit；
    // 返回后不得用外层旧参数覆盖嵌套产生的新状态。
    m_mainWindowVisible = show;
    if (!show && m_pendingFgHwnd && m_pendingFgHwnd == m_webUi->nativeHwnd())
    {
        KillTimer(m_hwndMessage, 2);
        m_pendingFgHwnd = NULL;
    }
    m_webUi->show(show);
    if (show && m_mainWindowVisible && m_webUi->isWindowShown())
        onWebUiShowRedeemed();
}

void TrayItApp::onWebUiShowRedeemed()
{
    if (!m_webUi || !m_mainWindowVisible || !m_webUi->isWindowShown())
        return;
    if (m_selfPark)
    {
        m_selfPark = false;
        updateSelfTrayIcon();
        ZINFO(ZTEXT("Self park icon released: main window shown"));
    }
    // 主窗口自身也要真正到前台（前台锁三重 + 300ms 再确认）
    HWND hwnd = m_webUi->nativeHwnd();
    m_webUi->bringToFront();
    if (hwnd)
    {
        m_pendingFgHwnd = hwnd;
        SetTimer(m_hwndMessage, 2, 300, NULL);
    }
}

bool TrayItApp::mainWindowVisible() const
{
    return m_webUi ? m_webUi->isVisible() : false;
}

void TrayItApp::onMainWindowHiddenToTray()
{
    const TrayOptions& opt = TrayConfig::instance()->options();
    if (!opt.closeToTray || m_selfPark)
        return;
    m_selfPark = true;
    updateSelfTrayIcon();
    ZINFO(ZTEXT("closeToTray: main window hidden, self tray icon parked"));
}

// ==================== 托管窗口操作 ====================

void TrayItApp::restoreManagedWindow(HWND hwnd)
{
    if (!hwnd || !IsWindow(hwnd))
        return;

    TrayManagedWindows* managed = TrayManagedWindows::instance();
    ManagedWindowEntry* entry = managed->findByHwnd(hwnd);
    if (!entry)
        return;

    // 托盘点击激活：恢复 + 真正提到前台（前台锁三重：key 解锁 + AttachThreadInput + 300ms 再确认）
    if (IsIconic(hwnd))
        ShowWindow(hwnd, SW_RESTORE);
    else
        ShowWindow(hwnd, SW_SHOW);

    keybd_event(VK_MENU, 0, KEYEVENTF_KEYUP, 0);
    HWND fg = GetForegroundWindow();
    DWORD fgThread = fg ? GetWindowThreadProcessId(fg, NULL) : 0;
    DWORD curThread = GetCurrentThreadId();
    if (fgThread && fgThread != curThread)
        AttachThreadInput(curThread, fgThread, TRUE);
    SetForegroundWindow(hwnd);
    SetWindowPos(hwnd, HWND_TOP, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    BringWindowToTop(hwnd);
    if (fgThread && fgThread != curThread)
        AttachThreadInput(curThread, fgThread, FALSE);

    m_pendingFgHwnd = hwnd;
    SetTimer(m_hwndMessage, 2, 300, NULL);
    ZINFO(ZTEXT("Tray activate window: hwnd=0x%p iconic=%d"), hwnd, IsIconic(hwnd) ? 1 : 0);

    entry->hidden = false;

    ZINFO(ZTEXT("Restore managed window: hwnd=0x%p temporary=%d"), hwnd, entry->temporary ? 1 : 0);

    if (entry->temporary)
        managed->unregisterWindow(hwnd, true);   // sink 移除图标
    else
        _syncEntryIcon(entry);
}

void TrayItApp::minimizeManagedWindow(HWND hwnd)
{
    if (hwnd && IsWindow(hwnd) && !IsIconic(hwnd))
        ShowWindow(hwnd, SW_MINIMIZE);
}

// ==================== 选项变更 ====================

void TrayItApp::applyOptionsChanged()
{
    TrayConfig* config = TrayConfig::instance();
    const TrayOptions& opt = config->options();

    updateSelfTrayIcon();
    applyRunAtStartup(opt.runAtStartup);

    TrayWindowScanner::instance()->setScanIntervalMs(config->scanIntervalMs());
    _startScanTimer();

    // 分组/仅最小化显示等策略变化 → 全量重算图标
    std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->allEntries();
    for (size_t i = 0; i < entries.size(); ++i)
        _syncEntryIcon(entries[i]);

    if (!m_isolatedUi) applyShellIconsOption();

    ZINFO(ZTEXT("Options applied: groupIcons=%d showOnlyMinimized=%d selfTray=%d runAtStartup=%d"),
        opt.groupIcons ? 1 : 0, opt.showIconOnlyWhenMinimized ? 1 : 0,
        opt.selfTrayIcon ? 1 : 0, opt.runAtStartup ? 1 : 0);
}

void TrayItApp::applyProfileChange(const ZString& profileName)
{
    if (profileName.empty())
        return;

    TrayProfile* profile = TrayProfileStore::instance()->findByName(profileName);
    bool want = profile && profile->enabled && profile->showInTray;

    TrayManagedWindows* managed = TrayManagedWindows::instance();
    std::vector<ManagedWindowEntry*> entries = managed->allEntries();
    int synced = 0, unmanaged = 0;
    for (size_t i = 0; i < entries.size(); ++i)
    {
        ManagedWindowEntry* entry = entries[i];
        if (entry->profileName != profileName)
            continue;
        if (want)
        {
            _syncEntryIcon(entry);
            if (!entry->hidden && IsWindow(entry->hwnd))
            {
                ShowWindow(entry->hwnd, SW_HIDE);
                entry->hidden = true;
                ZTRACE(ZTEXT("Profile change: placed in tray now: hwnd=0x%p"), entry->hwnd);
            }
            ++synced;
        }
        else
        {
            if (entry->hidden && IsWindow(entry->hwnd))
            {
                ShowWindow(entry->hwnd, IsIconic(entry->hwnd) ? SW_RESTORE : SW_SHOW);
                entry->hidden = false;
                ZTRACE(ZTEXT("Profile change: restored to taskbar: hwnd=0x%p"), entry->hwnd);
            }
            if (managed->unregisterWindow(entry->hwnd, false))
                ++unmanaged;
        }
    }

    // 重新启用后立刻全量重扫登记，不必等下一个扫描周期
    if (want && !m_isolatedUi)
        TrayWindowScanner::instance()->scanNow();

    ZINFO(ZTEXT("Profile change applied: name=%s wantManaged=%d iconSynced=%d unmanaged=%d"),
        profileName.c_str(), want ? 1 : 0, synced, unmanaged);
}

void TrayItApp::applyShellIconsOption()
{
    TrayConfig* config = TrayConfig::instance();
    const std::vector<ZString>& hidden = config->shellHiddenIcons();
    const bool enabled = config->options().shellIconsRemoval;
    for (size_t i = 0; i < hidden.size(); ++i)
        m_trayIcons.setIconHidden(hidden[i], enabled);
    ZINFO(ZTEXT("Shell icons removal applied: enabled=%d hiddenKeys=%u"),
        enabled ? 1 : 0, (unsigned)hidden.size());
}

void TrayItApp::setShellIconHiddenState(const ZString& iconKey, bool hidden)
{
    TrayConfig* config = TrayConfig::instance();
    config->setShellIconHidden(iconKey, hidden);
    config->save();
    if (config->options().shellIconsRemoval)
        m_trayIcons.setIconHidden(iconKey, hidden);
}

void TrayItApp::_applyShellHiddenToIcon(const ZString& iconKey)
{
    TrayConfig* config = TrayConfig::instance();
    if (config->options().shellIconsRemoval && config->isShellIconHidden(iconKey))
        m_trayIcons.setIconHidden(iconKey, true);
}

bool TrayItApp::windowAction(HWND hwnd, const ZString& action)
{
    if (!hwnd || !IsWindow(hwnd) || action.empty())
        return false;

    ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(hwnd);

    if (action == ZTEXT("restore"))
    {
        ShowWindow(hwnd, SW_RESTORE);
        if (entry)
            entry->hidden = false;
    }
    else if (action == ZTEXT("minimize"))
    {
        ShowWindow(hwnd, SW_MINIMIZE);
    }
    else if (action == ZTEXT("hide"))
    {
        ShowWindow(hwnd, SW_HIDE);
        if (entry)
            entry->hidden = true;
    }
    else if (action == ZTEXT("close"))
    {
        PostMessageW(hwnd, WM_CLOSE, 0, 0);
    }
    else
    {
        ZWARN(ZTEXT("Window action unknown: %s"), action.c_str());
        return false;
    }

    ZINFO(ZTEXT("Window action %s: hwnd=0x%p managed=%d"),
        action.c_str(), hwnd, entry ? 1 : 0);

    if (entry && TrayManagedWindows::instance()->sink())
        TrayManagedWindows::instance()->sink()->onManagedWindowsChanged();
    return true;
}

ZString TrayItApp::manageWindowNow(HWND hwnd)
{
    if (!hwnd || !IsWindow(hwnd))
        return ZString();

    ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(hwnd);
    if (!entry)
    {
        TrayWindowScanner::instance()->discoverNow(hwnd);
        entry = TrayManagedWindows::instance()->findByHwnd(hwnd);
    }

    if (!entry)
    {
        // 无匹配配置：按窗口信息（进程名/类名/标题）新建窗口配置再登记
        DWORD pid = 0;
        ZString className;
        ZString title;
        zprocess_info::getWindowInfo(hwnd, &pid, &className, &title);
        ZString appNameUpper;
        if (pid && zprocess_info::getProcessExeNameUpper(pid, &appNameUpper))
        {
            TrayProfileStore* store = TrayProfileStore::instance();
            if (!store->findByName(appNameUpper))
            {
                TrayProfile profile;
                profile.name = appNameUpper;
                profile.appName = appNameUpper;
                profile.classPattern = className;
                profile.titlePattern = title;
                profile.enabled = true;
                profile.showInTray = true;
                if (store->addProfile(profile))
                    store->save();
            }
            TrayWindowScanner::instance()->discoverNow(hwnd);
            entry = TrayManagedWindows::instance()->findByHwnd(hwnd);
        }
    }

    if (!entry)
    {
        ZWARN(ZTEXT("Manage window failed: hwnd=0x%p"), hwnd);
        return ZString();
    }

    if (!entry->hidden && IsWindow(entry->hwnd))
    {
        ShowWindow(entry->hwnd, SW_HIDE);
        entry->hidden = true;
        ZTRACE(ZTEXT("Manage window now: placed in tray: hwnd=0x%p"), entry->hwnd);
    }

    ZINFO(ZTEXT("Manage window now: hwnd=0x%p profile=%s"), hwnd, entry->profileName.c_str());
    if (TrayManagedWindows::instance()->sink())
        TrayManagedWindows::instance()->sink()->onManagedWindowsChanged();
    return entry->profileName;
}

void TrayItApp::setFinderMode(bool on)
{
    m_hooks.setFinderMode(on);
}

void TrayItApp::_onFinderPick(HWND hwnd)
{
    if (m_webUi)
        m_webUi->pushFinderPick(hwnd);
}

void TrayItApp::updateSelfTrayIcon()
{
    const TrayOptions& opt = TrayConfig::instance()->options();
    if (opt.selfTrayIcon || m_selfPark)
    {
        HICON icon = LoadIconW(m_hInstance, MAKEINTRESOURCEW(IDI_TRAYIT_TRAY));
        m_trayIcons.addOrUpdateIcon(ZTEXT("self"), icon, ZT(ZTEXT("tooltip.self")));
        _applyShellHiddenToIcon(ZTEXT("self"));
    }
    else if (m_trayIcons.hasIcon(ZTEXT("self")))
    {
        m_trayIcons.removeIcon(ZTEXT("self"));
    }
}

void TrayItApp::applyRunAtStartup(bool enable)
{
    if (m_isolatedUi) return;
    HKEY hKey = NULL;
    LONG rc = RegCreateKeyExW(HKEY_CURRENT_USER,
        ZTEXT("Software\\Microsoft\\Windows\\CurrentVersion\\Run"),
        0, NULL, 0, KEY_SET_VALUE, NULL, &hKey, NULL);
    if (rc != ERROR_SUCCESS)
    {
        ZWARN(ZTEXT("Open Run key failed: rc=%ld"), rc);
        return;
    }

    if (enable)
    {
        ZString exe = zbase_utils::currentModulePath();
        ZString value = ZTEXT("\"") + exe + ZTEXT("\"");
        rc = RegSetValueExW(hKey, ZTEXT("TrayIt"), 0, REG_SZ,
            (const BYTE*)value.c_str(), (DWORD)((value.size() + 1) * sizeof(ZChar)));
        ZINFO_IF(rc == ERROR_SUCCESS, ZTEXT("Run at startup enabled: %s"), value.c_str());
    }
    else
    {
        rc = RegDeleteValueW(hKey, ZTEXT("TrayIt"));
        ZINFO_IF(rc == ERROR_SUCCESS || rc == ERROR_FILE_NOT_FOUND, ZTEXT("Run at startup disabled"));
    }

    RegCloseKey(hKey);
}

// ==================== 托盘事件 ====================

void TrayItApp::_onTrayEvent(const ZString& iconKey, TrayIconManager::TrayEvent event)
{
    ZTRACE(ZTEXT("Tray event: key=%s event=%d"), iconKey.c_str(), (int)event);

    if (iconKey == ZTEXT("self"))
    {
        if (event == TrayIconManager::TRAY_EVENT_CLICK || event == TrayIconManager::TRAY_EVENT_DOUBLE_CLICK)
            showMainWindow(true);
        else if (event == TrayIconManager::TRAY_EVENT_RIGHT_CLICK)
            _showTrayMenu(iconKey);
        return;
    }

    std::vector<HWND> hwnds = _hwndsOfIconKey(iconKey);
    if (hwnds.empty())
        return;

    if (event == TrayIconManager::TRAY_EVENT_RIGHT_CLICK)
    {
        _showTrayMenu(iconKey);
        return;
    }

    // 组内多窗口：点击弹菜单选窗口（原版 TrayIt 行为）
    if (hwnds.size() > 1)
    {
        _showTrayMenu(iconKey);
        return;
    }

    const TrayOptions& opt = TrayConfig::instance()->options();

    if (event == TrayIconManager::TRAY_EVENT_CLICK && !opt.singleClickActivate)
        return;   // 等双击

    if (event != TrayIconManager::TRAY_EVENT_CLICK && event != TrayIconManager::TRAY_EVENT_DOUBLE_CLICK)
        return;

    HWND hwnd = hwnds[0];
    ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(hwnd);
    if (!entry)
        return;

    // 前台时点图标 → 最小化（minimizeWhenForeground 且未禁用快速最小化）
    if (opt.minimizeWhenForeground && !opt.disableQuickMinimize
        && IsWindowVisible(hwnd) && !IsIconic(hwnd) && GetForegroundWindow() == hwnd)
    {
        ZTRACE(ZTEXT("Foreground window minimized by tray icon click: hwnd=0x%p"), hwnd);
        ShowWindow(hwnd, SW_MINIMIZE);
        return;
    }

    restoreManagedWindow(hwnd);
}

void TrayItApp::_showTrayMenu(const ZString& iconKey)
{
    m_menuWindowHwnds.clear();
    if (iconKey != ZTEXT("self"))
        m_menuWindowHwnds = _hwndsOfIconKey(iconKey);

    HMENU menu = CreatePopupMenu();
    if (!menu)
        return;

    for (size_t i = 0; i < m_menuWindowHwnds.size(); ++i)
    {
        ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(m_menuWindowHwnds[i]);
        ZString label;
        if (entry)
        {
            label = entry->title.empty() ? entry->appName : entry->title;
            if (label.size() > 60)
                label = label.substr(0, 59) + ZTEXT("…");
            if (entry->temporary)
                label += ZTEXT(" *");
        }
        else
        {
            label = ZT(ZTEXT("menu.restore"));
        }
        AppendMenuW(menu, MF_STRING, IDM_WIN_BASE + (UINT)i, label.c_str());
    }

    if (!m_menuWindowHwnds.empty())
    {
        AppendMenuW(menu, MF_SEPARATOR, 0, NULL);

        // 组语义：Hide/Close/开关 作用于全部受影响窗口（对应原版组操作）
        bool hiddenAll = true;
        for (size_t i = 0; i < m_menuWindowHwnds.size(); ++i)
        {
            ManagedWindowEntry* e = TrayManagedWindows::instance()->findByHwnd(m_menuWindowHwnds[i]);
            bool hid = (e && e->hidden) || !IsWindowVisible(m_menuWindowHwnds[i]);
            if (!hid)
            {
                hiddenAll = false;
                break;
            }
        }
        if (!hiddenAll)
            AppendMenuW(menu, MF_STRING, IDM_HIDE, ZT(ZTEXT("menu.hide")));
        AppendMenuW(menu, MF_STRING, IDM_CLOSE, ZT(ZTEXT("menu.close")));

        ManagedWindowEntry* firstEntry = TrayManagedWindows::instance()->findByHwnd(m_menuWindowHwnds[0]);
        TrayProfile* firstProfile = firstEntry
            ? TrayProfileStore::instance()->findByName(firstEntry->profileName)
            : NULL;
        UINT toggleFlags = MF_STRING;
        if (firstProfile && firstProfile->showInTray)
            toggleFlags |= MF_CHECKED;
        AppendMenuW(menu, toggleFlags, IDM_TOGGLE_TRAY, ZT(ZTEXT("menu.place-in-tray")));

        AppendMenuW(menu, MF_STRING, IDM_EDIT_PROFILE, ZT(ZTEXT("menu.edit-profile")));
    }

    AppendMenuW(menu, MF_STRING, IDM_OPTIONS, ZT(ZTEXT("menu.options")));
    AppendMenuW(menu, MF_SEPARATOR, 0, NULL);
    AppendMenuW(menu, MF_STRING, IDM_EXIT, ZT(ZTEXT("menu.exit")));

    POINT pt;
    GetCursorPos(&pt);
    SetForegroundWindow(m_hwndMessage);
    TrackPopupMenu(menu, TPM_RIGHTBUTTON | TPM_BOTTOMALIGN, pt.x, pt.y, 0, m_hwndMessage, NULL);
    PostMessageW(m_hwndMessage, WM_NULL, 0, 0);
    DestroyMenu(menu);
}

void TrayItApp::_onTrayMenuCommand(int commandId)
{
    switch (commandId)
    {
    case IDM_OPTIONS:
        showMainWindow(true);
        if (m_webUi)
            m_webUi->showPage(ZTEXT("options"));
        return;

    case IDM_EXIT:
        exitApp();
        return;

    case IDM_WINDOW_ATTRIBUTES:
        if (!m_menuWindowHwnds.empty())
        {
            ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(m_menuWindowHwnds[0]);
            showMainWindow(true);
            if (m_webUi && entry)
                m_webUi->openProfileEditor(entry->profileName);
        }
        return;

    case IDM_HIDE:
        for (size_t i = 0; i < m_menuWindowHwnds.size(); ++i)
        {
            ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(m_menuWindowHwnds[i]);
            if (entry && IsWindow(entry->hwnd) && !entry->hidden)
            {
                ShowWindow(entry->hwnd, SW_HIDE);
                entry->hidden = true;
                ZINFO(ZTEXT("Menu hide: hwnd=0x%p"), entry->hwnd);
            }
        }
        if (TrayManagedWindows::instance()->sink())
            TrayManagedWindows::instance()->sink()->onManagedWindowsChanged();
        return;

    case IDM_CLOSE:
        for (size_t i = 0; i < m_menuWindowHwnds.size(); ++i)
        {
            if (IsWindow(m_menuWindowHwnds[i]))
            {
                ZINFO(ZTEXT("Menu close: hwnd=0x%p"), m_menuWindowHwnds[i]);
                PostMessageW(m_menuWindowHwnds[i], WM_CLOSE, 0, 0);
            }
        }
        return;

    case IDM_TOGGLE_TRAY:
        if (!m_menuWindowHwnds.empty())
        {
            ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(m_menuWindowHwnds[0]);
            TrayProfile* profile = entry
                ? TrayProfileStore::instance()->findByName(entry->profileName)
                : NULL;
            if (profile)
            {
                profile->showInTray = !profile->showInTray;
                TrayProfileStore::instance()->markDirty();
                TrayProfileStore::instance()->save();
                ZINFO(ZTEXT("Menu toggle place-in-tray: profile=%s showInTray=%d"),
                    profile->name.c_str(), profile->showInTray ? 1 : 0);
                applyOptionsChanged();
            }
        }
        return;

    case IDM_EDIT_PROFILE:
        if (!m_menuWindowHwnds.empty())
        {
            ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(m_menuWindowHwnds[0]);
            showMainWindow(true);
            if (m_webUi && entry)
                m_webUi->openProfileEditor(entry->profileName);
        }
        return;

    default:
        break;
    }

    if (commandId >= IDM_WIN_BASE &&
        commandId < IDM_WIN_BASE + (int)m_menuWindowHwnds.size())
    {
        restoreManagedWindow(m_menuWindowHwnds[commandId - IDM_WIN_BASE]);
    }
}

// ==================== 图标策略 ====================

ZString TrayItApp::_iconKeyForEntry(const ManagedWindowEntry* entry) const
{
    if (!entry)
        return ZString();

    const TrayOptions& opt = TrayConfig::instance()->options();
    if (opt.groupIcons && !entry->appName.empty())
        return ZTEXT("group:") + entry->appName;

    return ZTEXT("win:") + zbase_utils::format1024(ZTEXT("%llu"),
        (unsigned long long)(INT_PTR)entry->hwnd);
}

std::vector<HWND> TrayItApp::_hwndsOfIconKey(const ZString& iconKey) const
{
    std::vector<HWND> result;

    if (iconKey.compare(0, 4, ZTEXT("win:")) == 0)
    {
        ZString num = iconKey.substr(4);
        unsigned long long v = _wcstoui64(num.c_str(), NULL, 16);
        HWND hwnd = (HWND)(INT_PTR)v;
        if (hwnd && IsWindow(hwnd))
            result.push_back(hwnd);
        return result;
    }

    if (iconKey.compare(0, 6, ZTEXT("group:")) == 0)
    {
        ZString appName = iconKey.substr(6);
        std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->findByApp(appName);
        for (size_t i = 0; i < entries.size(); ++i)
            result.push_back(entries[i]->hwnd);
        return result;
    }

    return result;
}

ZString TrayItApp::_buildTooltip(const ManagedWindowEntry* entry) const
{
    if (!entry)
        return ZString();

    const TrayOptions& opt = TrayConfig::instance()->options();

    ZString base;
    TrayProfile* profile = TrayProfileStore::instance()->findByName(entry->profileName);
    if (opt.useProfileNameAsTooltip && profile && !profile->name.empty())
        base = profile->name;
    else if (!entry->title.empty())
        base = entry->title;
    else
        base = entry->appName;

    if (opt.showWindowHandler)
        base += zbase_utils::format1024(ZTEXT(" (0x%p)"), entry->hwnd);

    return base;
}

void TrayItApp::_syncEntryIcon(ManagedWindowEntry* entry)
{
    if (!entry || !entry->hwnd)
        return;

    const TrayOptions& opt = TrayConfig::instance()->options();
    ZString iconKey = _iconKeyForEntry(entry);
    bool have = m_trayIcons.hasIcon(iconKey);

    bool showIcon = true;
    if (opt.showIconOnlyWhenMinimized)
        showIcon = entry->hidden || IsIconic(entry->hwnd);

    if (!showIcon)
    {
        if (have)
            m_trayIcons.removeIcon(iconKey);
        entry->iconPending = !have;
        return;
    }

    entry->iconPending = false;

    // 图标选择：Profile 自带图标（Options bit14）优先，其次窗口图标
    HICON icon = entry->icon;
    TrayProfile* profile = TrayProfileStore::instance()->findByName(entry->profileName);
    if (profile && profile->iconFromProfile && !profile->iconPath.empty())
    {
        static std::map<ZString, HICON> s_profileIconCache;
        ZString cacheKey = profile->iconPath + ZTEXT("|") + zbase_utils::format1024(ZTEXT("%d"), profile->iconIndex);
        std::map<ZString, HICON>::const_iterator cached = s_profileIconCache.find(cacheKey);
        if (cached != s_profileIconCache.end())
        {
            icon = cached->second;
        }
        else
        {
            HICON loaded = NULL;
            if (profile->iconIndex > 0)
            {
                HICON hLarge = NULL, hSmall = NULL;
                ExtractIconExW(profile->iconPath.c_str(), profile->iconIndex, &hLarge, &hSmall, 1);
                loaded = hLarge;
            }
            else
                loaded = (HICON)LoadImageW(NULL, profile->iconPath.c_str(), IMAGE_ICON,
                    0, 0, LR_LOADFROMFILE | LR_DEFAULTSIZE);
            if (loaded)
            {
                s_profileIconCache[cacheKey] = loaded;
                icon = loaded;
            }
        }
    }

    m_trayIcons.addOrUpdateIcon(iconKey, icon, _buildTooltip(entry));
    _applyShellHiddenToIcon(iconKey);
}

void TrayItApp::_updateAllTooltips()
{
    std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->allEntries();
    for (size_t i = 0; i < entries.size(); ++i)
    {
        ManagedWindowEntry* entry = entries[i];
        ZString iconKey = _iconKeyForEntry(entry);
        if (m_trayIcons.hasIcon(iconKey))
            m_trayIcons.updateTooltip(iconKey, _buildTooltip(entry));
    }
}