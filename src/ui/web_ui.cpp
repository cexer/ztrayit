#include "web_ui.h"
#include "trayit_app.h"
#include "profiles.h"
#include "managed_windows.h"
#include "window_scanner.h"
#include "process_info.h"
#include "app_config.h"
#include "lang_service.h"
#include "log_service.h"
#include "perf_trace.h"
#include "resource.h"

#include <shellapi.h>
#include <shlwapi.h>
#include <shlobj.h>
#include <commdlg.h>

#include <string>
#include <vector>

static ZString _exeOriginalName(DWORD pid)
{
    HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!h)
        return ZString();
    ZChar path[MAX_PATH + 1] = { 0 };
    DWORD len = MAX_PATH;
    ZString result;
    if (QueryFullProcessImageNameW(h, 0, path, &len))
    {
        ZString full(path);
        size_t pos = full.find_last_of(ZTEXT('\\'));
        result = (pos == ZString::npos) ? full : full.substr(pos + 1);
    }
    CloseHandle(h);
    return result;
}

static ZString _iconToDataUrl(HICON icon);
static ZString _windowIconDataUrl(HWND hwnd);
#include <algorithm>

static const char* kLogLevels[] = { "trace", "debug", "info", "warn", "error", "fatal" };
static const int kLogLevelCount = 6;

static bool useWke = true;

void WebUi::selectEngine(bool wke)
{
    useWke = wke;
    ZINFO(L"UI engine=%s", wke ? L"wke" : L"webview2");
}

WebUi::WebUi()
    : m_app(NULL)
    , m_visible(false)
    , m_langListenerHandle(0)
    , m_inNativeCommand(false)
    , m_showRedeemed(false)
    , m_showRedeemPosted(false)
    , m_showRedeemInFlight(false)
    , m_hiddenRenderStarted(false)
    , m_showTimeoutActive(false)
    , m_shuttingDown(false)
    , m_showPolicy(SHOW_POLICY_PENDING)
    , m_showPolicyId(0)
    , m_contentReady(false)
    , m_showLoadError()
    , m_captureGate(ZTEXT("none"))
    , m_bootPolicyId(0)
    , m_bootCandidate(false)
    , m_bootConfirmed(false)
    , m_bootConsumed(false)
{
}

bool WebUi::initialize(TrayItApp* app)
{
    m_app = app;
    m_visible = false;
    m_langListenerHandle = 0;
    zperf::mark(L"webui_initialize_begin");

    if (useWke)
    {
        m_zion = std::make_unique<ZionHost>();
        if (!m_zion->create([this](const ZString& name, ZJsonHandle args, ZJsonOwned* result) {
                return _onNativeCommand(name, args, result);
            }, [this] { _closeMainWindow(); }))
        {
            ZERROR(L"WKE initialization failed");
            m_zion.reset();
            return false;
        }
        _applyTaskbarIcon();
        if (ZLangService::instance())
            m_langListenerHandle = ZLangService::instance()->addChangeListener(
                std::bind(&WebUi::pushStrings, this, false));
        zperf::mark(L"webui_initialize_done");
        return true;
    }

    ZERROR(L"WebView2 is not supported by this ZionJS build");
    return false;
}

void WebUi::shutdown()
{
    m_shuttingDown = true;
    _cancelShowTimeout();
    m_showRedeemPosted = false;
    if (m_langListenerHandle && ZLangService::instance())
        ZLangService::instance()->removeChangeListener(m_langListenerHandle);
    m_langListenerHandle = 0;

    if (m_window)
    {
        m_window->setNavigationStartingCallback(std::function<void()>());
        m_window->setClosingCallback(ZWebWindowClosingCallback());
        m_window->close();
        m_window.reset();
    }

    if (useWke) m_zion.reset();
    else ZWebWindow2::finalzieEnvironment();
    ZINFO(ZTEXT("Web ui shutdown"));
}

const wchar_t* WebUi::_showPolicyName() const
{
    switch (m_showPolicy)
    {
    case SHOW_POLICY_STARTUP: return L"startup";
    case SHOW_POLICY_FULLLOADED: return L"fullloaded";
    case SHOW_POLICY_ERROR: return L"error";
    default: return L"pending";
    }
}

void WebUi::_beginHiddenRender()
{
    if (m_hiddenRenderStarted || !m_window)
        return;
    m_hiddenRenderStarted = true;
    m_window->setHiddenRender(true);
    zperf::mark(L"show_gate_hidden_render");
    ZINFO(ZTEXT("[ZTshow] hidden render staged (host HWND hidden, controller visible)"));
}

void WebUi::_startShowTimeout()
{
    if (m_showTimeoutActive || !m_app || !m_app->hwndMessage())
        return;
    unsigned timeoutMs = 5000;
    wchar_t buf[32] = { 0 };
    DWORD n = GetEnvironmentVariableW(L"ZTRAYIT_SHOW_TIMEOUT_MS", buf, 31);
    if (n > 0 && n < 31)
    {
        int v = _wtoi(buf);
        if (v >= 100 && v <= 60000)
            timeoutMs = (unsigned)v;
    }
    if (SetTimer(m_app->hwndMessage(), 3, timeoutMs, NULL))
    {
        m_showTimeoutActive = true;
        wchar_t det[64];
        _snwprintf_s(det, _countof(det), _TRUNCATE, L"timeoutMs=%u", timeoutMs);
        zperf::mark(L"show_gate_timeout_armed", det);
    }
}

void WebUi::_cancelShowTimeout()
{
    if (!m_showTimeoutActive)
        return;
    if (m_app && m_app->hwndMessage())
        KillTimer(m_app->hwndMessage(), 3);
    m_showTimeoutActive = false;
}

void WebUi::_showNativeErrorShell(const ZString& message)
{
    if (!m_window)
        return;
    ZString msg = message;
    if (msg.empty())
        msg = ZTEXT("UI failed to load");
    m_window->setErrorShell(msg);
    zperf::mark(L"show_gate_error_shell");
    ZINFO(ZTEXT("[ZTshow] native error shell: %s"), msg.c_str());
}

void WebUi::_scheduleShowRedeem()
{
    if (m_showRedeemPosted)
        return;
    if (!m_app || !m_app->hwndMessage())
    {
        processPendingShow();
        return;
    }
    m_showRedeemPosted = true;
    PostMessageW(m_app->hwndMessage(), WM_APP + 35, 0, 0);
}

void WebUi::_onNavigationStarting()
{
    if (m_shuttingDown || !m_window || (m_app && m_app->exiting())) return;
    m_documentShown = false;
    ++m_showPolicyId;
    m_showPolicy = SHOW_POLICY_PENDING;
    m_contentReady = false;
    m_showRedeemed = false;
    m_showLoadError.clear();
    m_captureGate = ZTEXT("navigation-pending");
    _invalidateBootstrapStrings();
    _cancelShowTimeout();
    m_showRedeemPosted = false;
    m_hiddenRenderStarted = false;
    m_window->hideHostForNavigation();
    m_window->setErrorShell(ZString());
    zperf::mark(L"show_navigation_invalidated");
    if (m_visible && m_app && m_app->hwndMessage()) _scheduleShowRedeem();
}

void WebUi::processPendingShow()
{
    m_showRedeemPosted = false;
    if (!m_window || !m_visible || m_showRedeemed || m_showRedeemInFlight || m_shuttingDown || (m_app && m_app->exiting()))
        return;
    if (m_showPolicy == SHOW_POLICY_PENDING)
    {
        _beginHiddenRender();
        _startShowTimeout();
        return;
    }
    if (m_showPolicy == SHOW_POLICY_STARTUP)
        _redeemShow(false);
    else if (m_showPolicy == SHOW_POLICY_FULLLOADED && m_contentReady)
        _redeemShow(false);
    else if (m_showPolicy == SHOW_POLICY_ERROR)
        _redeemShow(false);
}

void WebUi::checkShowTimeout()
{
    // Win32 SetTimer 是周期定时器：先 KillTimer 并清状态，保证一次性超时
    _cancelShowTimeout();
    if (!m_window || !m_visible || m_showRedeemed)
        return;
    if (m_showPolicy == SHOW_POLICY_PENDING || (m_showPolicy == SHOW_POLICY_FULLLOADED && !m_contentReady))
    {
        ZString lang = ZTEXT("zh_CN");
        if (TrayConfig* cfg = TrayConfig::instance())
            lang = cfg->language();
        bool zh = lang.empty() || lang.find(ZTEXT("zh")) == 0;
        ZString msg = zh ? ZTEXT("界面加载超时，请检查日志后重试") : ZTEXT("UI load timed out; check logs and retry");
        m_showPolicy = SHOW_POLICY_ERROR;
        m_showPolicyId++;
        m_contentReady = false;
        _invalidateBootstrapStrings();
        m_showLoadError = msg;
        m_captureGate = ZTEXT("timeout");
        ZERROR(ZTEXT("[ZTshow] show gate timeout: native error shell fallback"));
        zperf::mark(L"show_gate_timeout");
        _redeemShow(false);
    }
}

void WebUi::_redeemShow(bool calledFromShowRequest)
{
    if (!m_window || m_showRedeemed || !m_visible || m_showPolicy == SHOW_POLICY_PENDING)
        return;
    if (m_showRedeemInFlight)
    {
        ZINFO(ZTEXT("[ZTshow] redeem re-entry ignored (capture/prep in progress)"));
        return;
    }
    if (m_shuttingDown || (m_app && m_app->exiting()))
        return;
    m_redeemCancelled = false;
    m_showRedeemInFlight = true;
    ZWebWindow2Ptr guard = m_window;
    int policyAtStart = m_showPolicy;
    unsigned idAtStart = m_showPolicyId;

    auto basicValid = [&](const wchar_t* stage, bool checkPolicy) -> bool {
        bool ok = !m_redeemCancelled && !m_shuttingDown && !(m_app && m_app->exiting())
            && m_window && m_window.get() == guard.get()
            && m_visible && !m_showRedeemed;
        if (ok && checkPolicy)
            ok = (m_showPolicy == policyAtStart && m_showPolicyId == idAtStart);
        if (ok)
        {
            HWND h = guard->nativeWindow();
            if (!h || !IsWindow(h))
                ok = false;
        }
        if (!ok)
        {
            ZINFO(ZTEXT("[ZTshow] redeem aborted at %ls (visible=%d policy=%s id=%u expectedPolicy=%ls expectedId=%u shuttingDown=%d exiting=%d)"),
                stage, m_visible ? 1 : 0, _showPolicyName(), m_showPolicyId,
                policyAtStart == SHOW_POLICY_STARTUP ? L"startup" : (policyAtStart == SHOW_POLICY_FULLLOADED ? L"fullloaded" : L"error"),
                idAtStart, m_shuttingDown ? 1 : 0, (m_app && m_app->exiting()) ? 1 : 0);
            zperf::mark(L"show_gate_redeem_aborted", stage);
        }
        return ok;
    };
    auto abortRedeem = [&](const wchar_t* stage, bool checkPolicy) {
        (void)stage; (void)checkPolicy;
        m_showRedeemInFlight = false;
        if (m_visible && m_window && !m_shuttingDown && !(m_app && m_app->exiting()) && !m_showRedeemed)
        {
            HWND h = m_window->nativeWindow();
            if (h && IsWindow(h) && (m_showPolicy == SHOW_POLICY_STARTUP || (m_showPolicy == SHOW_POLICY_FULLLOADED && m_contentReady) || m_showPolicy == SHOW_POLICY_ERROR
                || (m_showPolicy == SHOW_POLICY_PENDING && !m_hiddenRenderStarted)))
                _scheduleShowRedeem();
        }
    };

    if (policyAtStart != SHOW_POLICY_ERROR)
    {
        // A hide while waiting for contentReady also turns the controller off.
        _beginHiddenRender();
        if (!basicValid(L"controller-ready", true))
        {
            abortRedeem(L"controller-ready", true);
            return;
        }
    }

    if (policyAtStart == SHOW_POLICY_ERROR)
    {
        _cancelShowTimeout();
        ZString msg = m_showLoadError.empty() ? ZString(ZTEXT("UI failed to load")) : m_showLoadError;
        _applyFramelessStyle();
        _applyTaskbarIcon();
        if (!basicValid(L"error-prep", true))
        {
            abortRedeem(L"error-prep", true);
            return;
        }
        _showNativeErrorShell(msg);
        guard->showErrorShell(!calledFromShowRequest);
        if (!basicValid(L"after-error-show", true))
        {
            abortRedeem(L"after-error-show", true);
            return;
        }
        m_showRedeemed = true;
        m_bootConsumed = true;
        _invalidateBootstrapStrings();
        m_captureGate = ZTEXT("error-shell");
        zperf::mark(L"show_gate_redeem", L"policy=error captureGate=error-shell");
        ZINFO(ZTEXT("[ZTshow] redeem error shell"));
        m_showRedeemInFlight = false;
        if (!calledFromShowRequest && m_app)
            m_app->onWebUiShowRedeemed();
        return;
    }

    // 样式/图标/文案/__reflow 都会改变 DOM 或客户区几何，必须先于 CapturePreview 门完成；
    // 这些同步 callJs 会泵消息，返回后逐点复核取消/退出/策略/token/window。
    _applyFramelessStyle();
    _applyTaskbarIcon();
    if (!basicValid(L"after-style", true))
    {
        abortRedeem(L"after-style", true);
        return;
    }
    if (!_consumeBootstrapStrings())
        pushStrings();
    if (!basicValid(L"after-pushStrings", true))
    {
        abortRedeem(L"after-pushStrings", true);
        return;
    }
    guard->callJs("__reflow", NULL, NULL);
    if (!basicValid(L"after-reflow", true))
    {
        abortRedeem(L"after-reflow", true);
        return;
    }

    wchar_t gateMode[4] = { 0 };
    const bool bypass = policyAtStart == SHOW_POLICY_FULLLOADED
        && GetEnvironmentVariableW(L"ZTRAYIT_TEST_SHOW_CAPTURE_GATE", gateMode, _countof(gateMode)) == 3
        && ZString(gateMode) == ZTEXT("off");
    if (m_documentShown)
    {
        m_captureGate = ZTEXT("same-document");
        zperf::mark(L"show_gate_restore");
    }
    else if (bypass)
    {
        m_captureGate = ZTEXT("bypassed-experiment");
        zperf::mark(L"show_gate_capture_bypassed", L"explicit off");
        if (!basicValid(L"after-bypass", true))
        {
            abortRedeem(L"after-bypass", true);
            return;
        }
    }
    else if (policyAtStart == SHOW_POLICY_FULLLOADED)
    {
        m_captureGate = ZTEXT("pending");
        zperf::mark(L"show_gate_capture_begin");
        std::vector<unsigned char> png;
        bool okShot = false;
        {
            wchar_t failFlag[8] = { 0 };
            DWORD failLen = GetEnvironmentVariableW(L"ZTRAYIT_TEST_CAPTURE_FAIL", failFlag, 7);
            if (failLen > 0 && failFlag[0] == L'1')
                okShot = false;
            else
                okShot = guard->capturePreviewBytes(&png);
        }
        wchar_t det[256];
        _snwprintf_s(det, _countof(det), _TRUNCATE, L"policy=fullloaded ok=%d bytes=%llu", okShot ? 1 : 0, (unsigned long long)png.size());
        zperf::mark(L"show_gate_capture_end", det);
        // capture 会泵消息：返回后必须复核 desired/窗口/策略/token/退出，再决定是否显示
        if (!basicValid(L"after-capture", true))
        {
            if (m_captureGate == ZTEXT("pending")) m_captureGate = ZTEXT("aborted");
            abortRedeem(L"after-capture", true);
            return;
        }
        if (!okShot || png.empty())
        {
            m_captureGate = ZTEXT("fail");
            ZERROR(ZTEXT("[ZTshow] capture gate failed; showing native error shell instead of revealing blank window"));
            zperf::mark(L"show_gate_capture_fail");
            _cancelShowTimeout();
            m_showPolicy = SHOW_POLICY_ERROR;
            m_showPolicyId++;
            m_contentReady = false;
            _invalidateBootstrapStrings();
            ZString lang = ZTEXT("zh_CN");
            if (TrayConfig* cfg = TrayConfig::instance())
                lang = cfg->language();
            bool zh = lang.empty() || lang.find(ZTEXT("zh")) == 0;
            m_showLoadError = zh ? ZTEXT("界面渲染确认失败，请检查日志后重试") : ZTEXT("UI render verification failed; check logs and retry");
            _applyFramelessStyle();
            _applyTaskbarIcon();
            if (!basicValid(L"capture-fail-prep", false) || m_showPolicy != SHOW_POLICY_ERROR)
            {
                abortRedeem(L"capture-fail-prep", false);
                return;
            }
            _showNativeErrorShell(m_showLoadError);
            guard->showErrorShell(!calledFromShowRequest);
            if (!basicValid(L"after-failure-show", false) || m_showPolicy != SHOW_POLICY_ERROR)
            {
                abortRedeem(L"after-failure-show", false);
                return;
            }
            m_showRedeemed = true;
            m_bootConsumed = true;
            _invalidateBootstrapStrings();
            zperf::mark(L"show_gate_redeem", L"policy=error captureGate=fail");
            ZINFO(ZTEXT("[ZTshow] redeem error shell after capture failure"));
            m_showRedeemInFlight = false;
            if (!calledFromShowRequest && m_app)
                m_app->onWebUiShowRedeemed();
            return;
        }
        m_captureGate = ZTEXT("ok");
        ZINFO(ZTEXT("[ZTshow] capture gate ok=%d bytes=%llu"), okShot ? 1 : 0, (unsigned long long)png.size());
        {
            wchar_t savePath[1024] = { 0 };
            DWORD saveLen = GetEnvironmentVariableW(L"ZTRAYIT_SHOW_GATE_PNG", savePath, 1023);
            if (saveLen > 0 && saveLen < 1023)
            {
                HANDLE fh = CreateFileW(savePath, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
                if (fh != INVALID_HANDLE_VALUE)
                {
                    DWORD written = 0;
                    WriteFile(fh, png.data(), (DWORD)png.size(), &written, NULL);
                    CloseHandle(fh);
                }
            }
        }
    }
    else
    {
        m_captureGate = ZTEXT("none");
    }

    if (!basicValid(L"before-show", true))
    {
        abortRedeem(L"before-show", true);
        return;
    }
    _cancelShowTimeout();
    guard->show(true);
    if (!basicValid(L"after-show", true))
    {
        if (!m_visible && m_window == guard) guard->show(false);
        abortRedeem(L"after-show", true);
        return;
    }
    if (!IsWindowVisible(guard->nativeWindow()))
    {
        m_showRedeemInFlight = false;
        return;
    }
    m_documentShown = true;
    m_showRedeemed = true;
    m_bootConsumed = true;
    _invalidateBootstrapStrings();
    m_showRedeemInFlight = false;
    wchar_t det2[256];
    _snwprintf_s(det2, _countof(det2), _TRUNCATE, L"policy=%s contentReady=%d captureGate=%s", _showPolicyName(), m_contentReady ? 1 : 0, m_captureGate.c_str());
    zperf::mark(L"webui_show_redeem", det2);
    zperf::mark(L"show_gate_redeem", det2);
    ZINFO(ZTEXT("[ZTshow] redeem window %ls"), det2);
    if (!calledFromShowRequest && m_app)
        m_app->onWebUiShowRedeemed();
}

void WebUi::_closeMainWindow()
{
    if (!m_visible || m_shuttingDown) return;
    if (m_app)
    {
        m_app->showMainWindow(false);
        if (!m_visible) m_app->onMainWindowHiddenToTray();
    }
    else show(false);
}

void WebUi::show(bool show)
{
    if (m_zion)
    {
        if (!show) captureBoundsIfVisible();
        bool resume = show && !m_visible && m_documentShown;
        m_visible = m_showRedeemed = show;
        m_documentShown |= show;
        m_zion->show(show);
        if (resume) { pushStrings(); pushWindowsChanged(); }
        ZINFO(L"WKE show=%d", show);
        return;
    }
    if (!m_window)
        return;

    ZINFO(ZTEXT("WebUi::show(%d) m_visible=%d policy=%s redeemed=%d"), show ? 1 : 0, m_visible ? 1 : 0, _showPolicyName(), m_showRedeemed ? 1 : 0);
    if (show)
    {
        zperf::mark(L"webui_show");
        m_visible = true;
        if (m_showRedeemInFlight) return;
        TrayConfig* config = TrayConfig::instance();
        int x = config->mainWindowX();
        int y = config->mainWindowY();
        int w = config->mainWindowWidth();
        int h = config->mainWindowHeight();
        ZINFO(ZTEXT("WebUi show bounds x=%d y=%d w=%d h=%d"), x, y, w, h);
        if (x != -1 || y != -1)
            m_window->setBounds(x, y, w, h);
        else
            m_window->moveToCenter();
        if (!m_visible)
            return;
        bool resolved = (m_showPolicy == SHOW_POLICY_STARTUP)
            || (m_showPolicy == SHOW_POLICY_FULLLOADED && m_contentReady)
            || (m_showPolicy == SHOW_POLICY_ERROR);
        if (resolved)
        {
            // TrayItApp brings an already shown window to the foreground.
            if (!m_showRedeemed && !m_showRedeemInFlight) _redeemShow(true);
        }
        else
        {
            // initial show request is staged until policy declaration (startup) / contentReady (fullloaded)
            m_showRedeemed = false;
            _beginHiddenRender();
            _startShowTimeout();
            wchar_t det[128];
            _snwprintf_s(det, _countof(det), _TRUNCATE, L"policy=%s", _showPolicyName());
            zperf::mark(L"show_gate_deferred", det);
            ZINFO(ZTEXT("[ZTshow] show deferred policy=%s"), _showPolicyName());
        }
    }
    else
    {
        bool wasRedeemed = m_showRedeemed;
        if (wasRedeemed && m_visible)
            captureBoundsIfVisible();
        m_visible = false;
        if (m_showRedeemInFlight)
        {
            m_redeemCancelled = true;
            if (m_captureGate == ZTEXT("pending")) m_captureGate = ZTEXT("aborted");
        }
        _cancelShowTimeout();
        m_showRedeemPosted = false;
        m_showRedeemed = false;
        m_hiddenRenderStarted = false;
        if (wasRedeemed) m_window->show(false);
        else m_window->setHiddenRender(false);
    }
}

HWND WebUi::nativeHwnd() const
{
    if (m_zion) return m_zion->hwnd();
    return m_window ? m_window->nativeWindow() : NULL;
}

void WebUi::bringToFront()
{
    HWND hwnd = nativeHwnd();
    if (!hwnd)
        return;

    // 三重前台锁：解锁按键 + AttachThreadInput + 置顶（300ms 再确认由 TrayItApp 定时器补）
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
}

void WebUi::captureBoundsIfVisible()
{
    if (!nativeHwnd() || !m_visible || !m_showRedeemed) return;
    RECT bounds{};
    if (m_zion)
    {
        if (IsIconic(nativeHwnd()) || IsZoomed(nativeHwnd()) || !GetWindowRect(nativeHwnd(), &bounds)) return;
    }
    else bounds = m_window->bounds();
    // 隐藏态遗留的 -32000 离屏位置/坍缩尺寸不入库，避免污染下次 show 的 setBounds
    int bw = bounds.right - bounds.left;
    int bh = bounds.bottom - bounds.top;
    if (bounds.left <= -32000 || bounds.top <= -32000 || bw < 200 || bh < 150)
        return;
    TrayConfig::instance()->setMainWindowPosition(bounds.left, bounds.top);
    TrayConfig::instance()->setMainWindowSize(bw, bh);
}

void WebUi::_invalidateBootstrapStrings()
{
    m_bootCandidate = false;
    m_bootConfirmed = false;
    m_bootStrings.clear();
}

bool WebUi::_consumeBootstrapStrings()
{
    wchar_t enabled[4] = { 0 };
    GetEnvironmentVariableW(L"ZTRAYIT_P0_DEDUP", enabled, _countof(enabled));
    if (enabled[0] != L'1' || m_showRedeemed || m_bootConsumed
        || !m_bootCandidate || !m_bootConfirmed || !m_contentReady
        || m_bootPolicyId != m_showPolicyId || !ZLangService::instance())
        return false;
    // Consume before any possible message pumping; normal/forced pushes never confirm delivery.
    m_bootConsumed = true;
    std::map<ZString, ZString> all;
    ZLangService::instance()->dumpStrings(&all);
    if (m_bootLang != ZLangService::instance()->currentLanguage() || all != m_bootStrings)
    {
        _invalidateBootstrapStrings();
        return false;
    }
    zperf::mark(L"show_gate_pushstrings_skip", L"bootstrap-confirmed-once");
    return true;
}

void WebUi::pushStrings(bool force)
{
    _invalidateBootstrapStrings();
    if ((!m_window && !m_zion) || (!m_visible && !force) || !ZLangService::instance())
        return;

    ZJsonOwned payload;
    payload.createObjectIfNull();
    payload.setString("language", ZLangService::instance()->currentLanguage());

    ZJsonOwned strings;
    strings.createObjectIfNull();
    std::map<ZString, ZString> all;
    ZLangService::instance()->dumpStrings(&all);
    for (std::map<ZString, ZString>::const_iterator it = all.begin(); it != all.end(); ++it)
        strings.setString(it->first.c_str(), it->second);
    payload.setField("strings", strings.detach());

    _pushToJs("onLangChanged", &payload);
}

void WebUi::pushWindowsChanged()
{
    if ((!m_window && !m_zion) || !m_visible)
        return;
    _pushToJs("onWindowsChanged", NULL);
}

void WebUi::openProfileEditor(const ZString& profileName)
{
    if ((!m_window && !m_zion) || !m_visible)
        return;
    ZJsonOwned payload;
    payload.createObjectIfNull();
    payload.setString("name", profileName);
    _pushToJs("onOpenProfile", &payload);
}

void WebUi::jsClearDbgLogs()
{
    if (m_window)
        m_window->callJs("clearDbgLogs", NULL, NULL);
}

void WebUi::jsSetPage(int idx)
{
    if (!m_window)
    {
        ZWARN(ZTEXT("Debug jsSetPage: no web window"));
        return;
    }
    ZJsonOwned payload;
    payload.createObjectIfNull();
    payload.setInt("i", idx);
        bool ok = m_window->callJs("__setPage", payload, NULL);
        ZINFO(ZTEXT("Debug jsSetPage(%d) callJs ok=%d"), idx, ok ? 1 : 0);
    }

    void WebUi::pickFirstProfile()
    {
        if (m_window)
            m_window->callJs("__pickFirstProfile", NULL, NULL);
    }

    void WebUi::debugSetBounds(int w, int h)
    {
        if (!m_window || w < 100 || h < 100)
            return;
        TrayConfig* config = TrayConfig::instance();
        int x = config ? config->mainWindowX() : -1;
        int y = config ? config->mainWindowY() : -1;
        if (x == -1 || y == -1)
        {
            x = -32000;
            y = -32000;
        }
        m_window->setBounds(x, y, w, h);
        ZINFO(ZTEXT("Debug setBounds %dx%d"), w, h);
    }

bool WebUi::capturePreview(const ZString& path)
{
    if (!m_window)
        return false;

    // 隐藏态 CapturePreview 输出空图：抓图期间把主窗口移到屏外保持 controller 可见（不激活不置顶），抓完还原
    bool wasVisible = m_visible;
    if (!wasVisible)
    {
        TrayConfig* config = TrayConfig::instance();
        int w = config ? config->mainWindowWidth() : 0;
        int h = config ? config->mainWindowHeight() : 0;
        if (w < 200 || h < 150)
        {
            w = 1280;
            h = 860;
        }
        m_window->setBounds(-32000, -32000, w, h);
        m_window->show(true, false);
        pushStrings(true);
        Sleep(600);
        // 可见态重排复选框网格（隐藏态 clientWidth 不可靠）
        m_window->callJs("__reflow", NULL, NULL);
        Sleep(300);
    }

    bool ok = m_window->capturePreviewToFile(path);

    if (!wasVisible)
        m_window->show(false);

    return ok;
}

void WebUi::showPage(const ZString& page)
{
    if (!m_window && !m_zion)
        return;
    ZJsonOwned payload;
    payload.createObjectIfNull();
    payload.setString("page", page);
    _pushToJs("onSwitchPage", &payload);
}

void WebUi::debugProbe()
{
    if (m_zion) { m_zion->probe(); return; }
    if (!m_window)
    {
        ZWARN(ZTEXT("Probe: web window unavailable"));
        return;
    }
    // 隐藏态布局宽度不可靠：探针期间离屏显示，测完还原
    bool wasVisible = m_visible;
    if (!wasVisible)
    {
        TrayConfig* config = TrayConfig::instance();
        int w = config ? config->mainWindowWidth() : 0;
        int h = config ? config->mainWindowHeight() : 0;
        if (w < 200 || h < 150)
        {
            w = 1280;
            h = 860;
        }
        m_window->setBounds(-32000, -32000, w, h);
        m_window->show(true, false);
        pushStrings(true);
        Sleep(600);
        m_window->callJs("__reflow", NULL, NULL);
        Sleep(300);
    }
    ZJsonOwned result;
    bool ok = m_window->callJs("__probe", NULL, &result);
    if (!wasVisible)
        m_window->show(false);
    ZINFO(ZTEXT("Probe ok=%d result=%s"), ok ? 1 : 0,
        result.toString().c_str());
}

// ==================== 命令分发 ====================

bool WebUi::_onNativeCommand(const ZString& name, ZJsonHandle args, ZJsonOwned* result)
{
    m_inNativeCommand = true;
    bool ok = _dispatchNativeCommand(name, args, result);
    m_inNativeCommand = false;
    // flush 放到消息循环下一迭代（WM_APP+30）：避免同步 hostObject 未闭环期间再同步 callJs
    if (!m_pendingJsCalls.empty() && m_app && m_app->hwndMessage())
        PostMessageW(m_app->hwndMessage(), WM_APP + 30, 0, 0);
    return ok;
}

void WebUi::flushPendingJs()
{
    _flushPendingJsCalls();
}

void WebUi::_pushToJs(const char* func, ZJsonOwned* payload)
{
    if (m_zion)
    {
        m_zion->push(func, payload ? payload->toStringUtf8() : "{}");
        return;
    }
    if (!m_window)
        return;

    if (!m_inNativeCommand)
    {
        if (payload)
            m_window->callJs(func, *payload, NULL);
        else
            m_window->callJs(func, NULL, NULL);
        return;
    }

    std::pair<std::string, std::string> item;
    item.first = func;
    if (payload)
        item.second = payload->toStringUtf8();
    m_pendingJsCalls.push_back(item);
}

void WebUi::_flushPendingJsCalls()
{
    if (!m_window || m_pendingJsCalls.empty())
        return;

    std::vector<std::pair<std::string, std::string> > pending = m_pendingJsCalls;
    m_pendingJsCalls.clear();
    for (size_t i = 0; i < pending.size(); ++i)
    {
        ZJsonOwned payload;
        payload.fromStringUtf8(pending[i].second);
        m_window->callJs(pending[i].first.c_str(), payload, NULL);
    }
}

bool WebUi::_dispatchNativeCommand(const ZString& name, ZJsonHandle args, ZJsonOwned* result)
{
    ZTRACE(ZTEXT("Web command: %s"), name.c_str());

    if (name == ZTEXT("ping"))
    {
        if (result) result->createObjectIfNull().setBool("ok", true);
        return true;
    }
    if (name == ZTEXT("getBootstrap"))       return _cmdGetBootstrap(args, result);
    if (name == ZTEXT("setOptions"))         return _cmdSetOptions(args, result);
    if (name == ZTEXT("setLanguage"))        return _cmdSetLanguage(args, result);
    if (name == ZTEXT("getManagedWindows"))  return _cmdGetManagedWindows(args, result);
    if (name == ZTEXT("getShellIcons"))      return _cmdGetShellIcons(args, result);
    if (name == ZTEXT("setShellIconHidden")) return _cmdSetShellIconHidden(args, result);
    if (name == ZTEXT("windowAction"))       return _cmdWindowAction(args, result);
    if (name == ZTEXT("openProfile"))        return _cmdOpenProfile(args, result);
    if (name == ZTEXT("manageWindow"))       return _cmdManageWindow(args, result);
    if (name == ZTEXT("newProfileFromWindow")) return _cmdNewProfileFromWindow(args, result);
    if (name == ZTEXT("getWindowState"))     return _cmdGetWindowState(args, result);
    if (name == ZTEXT("windowCommand"))      return _cmdWindowCommand(args, result);
    if (name == ZTEXT("restoreWindow"))      return _cmdRestoreWindow(args, result);
    if (name == ZTEXT("getProfiles"))        return _cmdGetProfiles(args, result);
    if (name == ZTEXT("saveProfile"))        return _cmdSaveProfile(args, result);
    if (name == ZTEXT("deleteProfile"))      return _cmdDeleteProfile(args, result);
    if (name == ZTEXT("toggleProfile"))      return _cmdToggleProfile(args, result);
    if (name == ZTEXT("getLogs"))            return _cmdGetLogs(args, result);
    if (name == ZTEXT("setLogLevel"))        return _cmdSetLogLevel(args, result);
    if (name == ZTEXT("getActiveWindows"))   return _cmdGetActiveWindows(args, result);
    if (name == ZTEXT("setUiPrefs"))         return _cmdSetUiPrefs(args, result);
    if (name == ZTEXT("getTrayDiag"))        return _cmdGetTrayDiag(args, result);
    if (name == ZTEXT("chooseIconFile"))     return _cmdChooseIconFile(args, result);
    if (name == ZTEXT("setFinderMode"))      return _cmdSetFinderMode(args, result);
    /* r230: 页面加载阶段计时上报（[ZT] 前缀入日志）。 */
    if (name == ZTEXT("pageLog"))
    {
        ZString text = args.stringValue("text");
        ZINFO(ZTEXT("%s"), text.c_str());
        if (zperf::enabled() && text.find(ZTEXT("[ZTperf] page")) == 0)
        {
            HWND hwnd = nativeHwnd();
            wchar_t detail[256];
            _snwprintf_s(detail, _countof(detail), _TRUNCATE, L"hwndDpi=%d", hwnd ? GetDpiForWindow(hwnd) : 0);
            zperf::mark(L"page_stable_received", detail);
        }
        if (result)
        {
            result->createObjectIfNull();
            result->setBool("ok", true);
        }
        return true;
    }
    if (name == ZTEXT("regenerateProfileGuid")) return _cmdRegenerateProfileGuid(args, result);
    if (name == ZTEXT("importPredefined"))   return _cmdImportPredefined(args, result);
    if (name == ZTEXT("exportSettings"))     return _cmdExportSettings(args, result);
    if (name == ZTEXT("uninstall"))          return _cmdUninstall(args, result);

    if (name == ZTEXT("exitApp"))
    {
        if (m_app && m_zion) PostMessageW(m_app->hwndMessage(), WM_APP + 32, 0, 0);
        else if (m_app) m_app->exitApp();
        if (result) result->createObjectIfNull().setBool("ok", true);
        return true;
    }

    if (name == ZTEXT("openUrl"))
    {
        ZString url = args.stringValue("url");
        bool ok = false;
        if (!url.empty())
        {
            HINSTANCE r = ShellExecuteW(NULL, ZTEXT("open"), url.c_str(), NULL, NULL, SW_SHOWNORMAL);
            ok = (INT_PTR)r > 32;
        }
        if (result) result->createObjectIfNull().setBool("ok", ok);
        return true;
    }

    if (name == ZTEXT("openLogFolder"))
    {
        bool ok = false;
        ZString logPath = ZLOG_PATH;
        if (!logPath.empty())
        {
            ZString dir = zbase_utils::pathGetParent(logPath);
            if (!dir.empty() && zbase_utils::pathExists(dir))
            {
                HINSTANCE shellResult = ShellExecuteW(NULL, ZTEXT("open"), dir.c_str(), NULL, NULL, SW_SHOWNORMAL);
                ok = (INT_PTR)shellResult > 32;
            }
        }
        if (result)
        {
            result->createObjectIfNull();
            result->setBool("ok", ok);
        }
        return ok;
    }

    ZWARN(ZTEXT("Unknown web command: %s"), name.c_str());
    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", false);
        result->setString("error", name);
    }
    return false;
}

void WebUi::_fillOptionsJson(ZJsonOwned* out, const TrayOptions& o)
{
    out->setBool("singleClickActivate", o.singleClickActivate);
    out->setBool("minimizeWhenForeground", o.minimizeWhenForeground);
    out->setBool("showIconOnlyWhenMinimized", o.showIconOnlyWhenMinimized);
    out->setBool("useProfileNameAsTooltip", o.useProfileNameAsTooltip);
    out->setBool("showWindowHandler", o.showWindowHandler);
    out->setBool("shiftInsteadOfCtrl", o.shiftInsteadOfCtrl);
    out->setBool("selfTrayIcon", o.selfTrayIcon);
    out->setBool("runAtStartup", o.runAtStartup);
    out->setBool("groupIcons", o.groupIcons);
    out->setBool("disableQuickMinimize", o.disableQuickMinimize);
    out->setBool("windowAttributesMenu", o.windowAttributesMenu);
    out->setBool("statusMonitorFallback", o.statusMonitorFallback);
    out->setBool("unhookableExtraProcessing", o.unhookableExtraProcessing);
    out->setBool("shellIconsRemoval", o.shellIconsRemoval);
    out->setBool("closeToTray", o.closeToTray);
    out->setString("uiTheme", o.uiTheme);
}

// Use the same file-name grammar as ZionJS.theme and window.readTheme.
static std::vector<ZString> availableThemes()
{
    std::vector<ZString> names;
    WIN32_FIND_DATAW file{};
    const auto pattern = zbase_utils::currentModuleSubPath(L"zionjs\\themes\\*.css");
    HANDLE search = FindFirstFileW(pattern.c_str(), &file);
    if (search == INVALID_HANDLE_VALUE)
        return names;
    do {
        if (file.dwFileAttributes & (FILE_ATTRIBUTE_DIRECTORY | FILE_ATTRIBUTE_REPARSE_POINT))
            continue;
        ZString name(file.cFileName);
        if (name.size() <= 4 || _wcsicmp(name.c_str() + name.size() - 4, L".css") != 0)
            continue;
        name.resize(name.size() - 4);
        if (name.find_first_not_of(L"abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-") == ZString::npos)
            names.push_back(name);
    } while (FindNextFileW(search, &file));
    FindClose(search);
    std::sort(names.begin(), names.end());
    return names;
}

bool WebUi::_cmdGetBootstrap(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);
    _invalidateBootstrapStrings();
    zperf::mark(L"native_bootstrap_begin");
    if (!result)
        return true;

    result->createObjectIfNull();
    result->setBool("ok", true);
    result->setString("version", TRAYIT_VERSION_TEXT);
    ZTRACE(ZTEXT("Bootstrap: version ok"));

    ZLangService* lang = ZLangService::instance();
    TrayConfig* config = TrayConfig::instance();

    result->setString("language", lang ? lang->currentLanguage() : ZString());
    ZTRACE(ZTEXT("Bootstrap: language ok"));

    // 可用语言列表
    ZJsonOwned languages;
    languages.createArrayIfNull();
    ZTRACE(ZTEXT("Bootstrap: languages array created"));
    if (lang)
    {
        std::vector<ZString> available;
        bool listed = lang->listAvailableLanguages(&available);
        ZTRACE(ZTEXT("Bootstrap: listAvailableLanguages listed=%d count=%d"), listed ? 1 : 0, (int)available.size());
        for (size_t i = 0; i < available.size(); ++i)
        {
            ZJsonOwned item;
            item.createObjectIfNull();
            item.setString("name", available[i]);
            ZString displayName = lang->languageDisplayName(available[i]);
            ZTRACE(ZTEXT("Bootstrap: display name resolved: %s"), displayName.c_str());
            item.setString("displayName", displayName);
            ZTRACE(ZTEXT("Bootstrap: item strings set"));
            languages.addField(item.detach());
            ZTRACE(ZTEXT("Bootstrap: language item %d ok: %s"), (int)i, available[i].c_str());
        }
    }
    result->setField("languages", languages.detach());

    ZJsonOwned themes;
    themes.createArrayIfNull();
    for (const auto& name : availableThemes())
        themes.addString(name);
    result->setField("themes", themes.detach());
    ZTRACE(ZTEXT("Bootstrap: languages ok"));

    // 全部文案
    ZJsonOwned strings;
    strings.createObjectIfNull();
    if (lang)
    {
        std::map<ZString, ZString> all;
        lang->dumpStrings(&all);
        for (std::map<ZString, ZString>::const_iterator it = all.begin(); it != all.end(); ++it)
            strings.setString(it->first.c_str(), it->second);
        if (!m_showRedeemed && !m_contentReady && !m_bootConsumed && m_window && m_window->tracksDocumentNavigation())
        {
            m_bootLang = lang->currentLanguage();
            m_bootStrings = all;
            m_bootPolicyId = m_showPolicyId;
            m_bootCandidate = true;
            zperf::mark(L"native_p0_boot_snapshot");
        }
    }
    result->setField("strings", strings.detach());
    ZTRACE(ZTEXT("Bootstrap: strings ok"));

    // 当前选项
    ZJsonOwned options;
    options.createObjectIfNull();
    _fillOptionsJson(&options, config->options());
    result->setField("options", options.detach());
    ZTRACE(ZTEXT("Bootstrap: options ok"));

    result->setString("logLevel", ZLogService::instance() ? ZLogService::instance()->minLevelName() : ZTEXT("info"));
    ZJsonOwned levels;
    levels.createArrayIfNull();
    for (int i = 0; i < kLogLevelCount; ++i)
        levels.addStringUtf8(kLogLevels[i]);
    result->setField("logLevels", levels.detach());

    result->setInt("scanIntervalMs", config->scanIntervalMs());
    result->setString("logFilePath", ZLOG_PATH);

    ZJsonOwned uiPrefs;
    uiPrefs.createObjectIfNull();
    uiPrefs.setInt("splitWidth", config->splitWidth());
    uiPrefs.setString("awColWidths", config->awColWidths());
    uiPrefs.setString("winColWidths", config->winColWidths());
    uiPrefs.setString("shellColWidths", config->shellColWidths());
    result->setField("uiPrefs", uiPrefs.detach());

    result->setString("appIcon",
        _iconToDataUrl((HICON)LoadIconW(GetModuleHandleW(NULL), MAKEINTRESOURCEW(IDI_TRAYIT_APP))));

    ZTRACE(ZTEXT("Bootstrap: done"));
    zperf::mark(L"native_bootstrap_done");

    return true;
}

bool WebUi::_cmdSetUiPrefs(ZJsonHandle args, ZJsonOwned* result)
{
    TrayConfig* config = TrayConfig::instance();

    ZString awColWidths = args.stringValue("awColWidths");
    ZString winColWidths = args.stringValue("winColWidths");
    ZString shellColWidths = args.stringValue("shellColWidths");
    int splitWidth = args.intValue("splitWidth", config->splitWidth());
    if (splitWidth >= 180 && splitWidth <= 600)
        config->setSplitWidth(splitWidth);
    config->setAwColWidths(awColWidths);
    config->setWinColWidths(winColWidths);
    config->setShellColWidths(shellColWidths);
    config->saveIfDirty();

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", true);
    }
    return true;
}

bool WebUi::_cmdGetTrayDiag(ZJsonHandle args, ZJsonOwned* result)
{
    if (!result)
        return true;
    result->createObjectIfNull();
    TrayIconManager* tm = m_app ? m_app->trayIcons() : NULL;
    result->setInt("cbCount", tm ? (int)tm->cbCount() : -1);
    result->setInt("lastCbTick", tm ? (int)tm->lastCbTick() : -1);
    ZJsonOwned slots;
    slots.createArrayIfNull();
    if (tm)
    {
        ZString key;
        ZString tip;
        bool hidden = false;
        for (size_t i = 0; i < tm->iconCount(); ++i)
        {
            ZJsonOwned item;
            item.createObjectIfNull();
            if (tm->getSlotInfo(i, &key, &tip, &hidden))
            {
                item.setString("key", key);
                item.setString("tooltip", tip);
                item.setBool("hidden", hidden);
            }
            slots.addField(item.detach());
        }
    }
    result->setField("slots", slots.detach());
    result->setBool("ok", true);
    return true;
}

bool WebUi::_cmdChooseIconFile(ZJsonHandle args, ZJsonOwned* result)
{
    // 系统"更改图标"弹框（shell32 PickIconDlg）：文件 + 图标索引
    ZString current = args.stringValue("current");

    ZChar buf[MAX_PATH] = { 0 };
    if (!current.empty())
        lstrcpynW(buf, current.c_str(), MAX_PATH);
    else
    {
        ZChar sysDir[MAX_PATH] = { 0 };
        UINT dirLen = GetSystemDirectoryW(sysDir, MAX_PATH);
        if (dirLen > 0 && dirLen < MAX_PATH)
            lstrcpynW(buf, sysDir, MAX_PATH);
    }

    int iconIndex = 0;
    HWND owner = nativeHwnd();
    int ret = PickIconDlg(owner, buf, MAX_PATH, &iconIndex);
    bool ok = ret != 0;

    ZString chosen;
    if (ok && buf[0])
        chosen = buf;

    ZINFO(ZTEXT("Pick icon dlg: ok=%d path=%s index=%d"), ok ? 1 : 0, chosen.c_str(), iconIndex);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok && !chosen.empty());
        result->setString("path", chosen);
        result->setInt("iconIndex", iconIndex);
    }
    return ok && !chosen.empty();
}

bool WebUi::_cmdSetOptions(ZJsonHandle args, ZJsonOwned* result)
{
    TrayConfig* config = TrayConfig::instance();
    TrayOptions& o = config->options();
    const TrayOptions previous = o;

    ZJsonHandle in = args.objectValue("options");
    if (in)
    {
        if (in.field("uiTheme"))
        {
            const auto name = in.stringValue("uiTheme");
            const auto themes = availableThemes();
            if (std::find(themes.begin(), themes.end(), name) == themes.end())
            {
                if (result) { result->createObjectIfNull(); result->setBool("ok", false); }
                return true;
            }
            o.uiTheme = name;
        }
        o.singleClickActivate       = in.boolValue("singleClickActivate", o.singleClickActivate);
        o.minimizeWhenForeground    = in.boolValue("minimizeWhenForeground", o.minimizeWhenForeground);
        o.showIconOnlyWhenMinimized = in.boolValue("showIconOnlyWhenMinimized", o.showIconOnlyWhenMinimized);
        o.useProfileNameAsTooltip   = in.boolValue("useProfileNameAsTooltip", o.useProfileNameAsTooltip);
        o.showWindowHandler         = in.boolValue("showWindowHandler", o.showWindowHandler);
        o.shiftInsteadOfCtrl        = in.boolValue("shiftInsteadOfCtrl", o.shiftInsteadOfCtrl);
        o.selfTrayIcon              = in.boolValue("selfTrayIcon", o.selfTrayIcon);
        o.runAtStartup              = in.boolValue("runAtStartup", o.runAtStartup);
        o.groupIcons                = in.boolValue("groupIcons", o.groupIcons);
        o.disableQuickMinimize      = in.boolValue("disableQuickMinimize", o.disableQuickMinimize);
        o.windowAttributesMenu      = in.boolValue("windowAttributesMenu", o.windowAttributesMenu);
        o.statusMonitorFallback     = in.boolValue("statusMonitorFallback", o.statusMonitorFallback);
        o.unhookableExtraProcessing = in.boolValue("unhookableExtraProcessing", o.unhookableExtraProcessing);
        o.shellIconsRemoval         = in.boolValue("shellIconsRemoval", o.shellIconsRemoval);
        o.closeToTray               = in.boolValue("closeToTray", o.closeToTray);
    }

    const int previousInterval = config->scanIntervalMs();
    int scanInterval = args.intValue("scanIntervalMs", previousInterval);
    if (scanInterval > 0)
        config->setScanIntervalMs(scanInterval);

    if (!config->save())
    {
        o = previous;
        config->setScanIntervalMs(previousInterval);
        if (result) { result->createObjectIfNull(); result->setBool("ok", false); }
        return true;
    }
    if (m_app)
        m_app->applyOptionsChanged();

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", true);
    }
    return true;
}

bool WebUi::_cmdSetLanguage(ZJsonHandle args, ZJsonOwned* result)
{
    ZString language = args.stringValue("language");
    bool ok = false;
    if (!language.empty() && ZLangService::instance())
        ok = ZLangService::instance()->setLanguage(language);

    if (ok)
    {
        TrayConfig::instance()->setLanguage(ZLangService::instance()->currentLanguage());
        TrayConfig::instance()->save();
        pushStrings();
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

bool WebUi::_cmdGetManagedWindows(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);
    if (!result)
        return true;

    result->createObjectIfNull();
    result->setBool("ok", true);

    ZJsonOwned windows;
    windows.createArrayIfNull();

    std::vector<ManagedWindowEntry*> entries = TrayManagedWindows::instance()->allEntries();
    for (size_t i = 0; i < entries.size(); ++i)
    {
        ManagedWindowEntry* entry = entries[i];
        ZJsonOwned item;
        item.createObjectIfNull();
        item.setDouble("hwnd", (double)(INT_PTR)entry->hwnd);
        item.setString("title", entry->title);
        DWORD entryPid = 0;
        GetWindowThreadProcessId(entry->hwnd, &entryPid);
        ZString appDisplay = entryPid ? _exeOriginalName(entryPid) : ZString();
        item.setString("appName", appDisplay.empty() ? entry->appName : appDisplay);
        item.setString("profileName", entry->profileName);
        item.setString("iconGuid", entry->iconGuid);
        item.setBool("hidden", entry->hidden);
        item.setBool("temporary", entry->temporary);
        item.setBool("iconPending", entry->iconPending);
        item.setString("icon", entry->icon ? _iconToDataUrl(entry->icon) : _windowIconDataUrl(entry->hwnd));
        TrayProfile* entryProfile = TrayProfileStore::instance()->findByName(entry->profileName);
        item.setBool("showInTray", entryProfile ? entryProfile->showInTray : true);
        windows.addField(item.detach());
    }

    result->setField("windows", windows.detach());
    result->setInt("total", (int)entries.size());
    return true;
}

bool WebUi::_cmdGetShellIcons(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);
    if (!result)
        return true;

    result->createObjectIfNull();
    result->setBool("ok", true);
    result->setBool("enabled", TrayConfig::instance()->options().shellIconsRemoval);

    ZJsonOwned icons;
    icons.createArrayIfNull();

    TrayIconManager* tray = m_app ? m_app->trayIcons() : NULL;
    if (tray)
    {
        for (size_t i = 0; i < tray->iconCount(); ++i)
        {
            ZString key, tooltip;
            bool hidden = false;
            if (tray->getSlotInfo(i, &key, &tooltip, &hidden))
            {
                ZJsonOwned item;
                item.createObjectIfNull();
                item.setString("iconKey", key);
                item.setString("tooltip", tooltip);
                item.setBool("hidden", hidden);
                icons.addField(item.detach());
            }
        }
    }

    result->setField("icons", icons.detach());
    return true;
}

bool WebUi::_cmdSetShellIconHidden(ZJsonHandle args, ZJsonOwned* result)
{
    ZString iconKey = args.stringValue("iconKey");
    bool hidden = args.boolValue("hidden", false);

    bool ok = false;
    if (!iconKey.empty() && m_app)
    {
        m_app->setShellIconHiddenState(iconKey, hidden);
        ok = true;
        pushWindowsChanged();
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

bool WebUi::_cmdWindowAction(ZJsonHandle args, ZJsonOwned* result)
{
    double hwndValue = args.floatValue("hwnd", 0);
    HWND hwnd = (HWND)(INT_PTR)hwndValue;
    ZString action = args.stringValue("action");

    bool ok = false;
    if (m_app && hwnd)
        ok = m_app->windowAction(hwnd, action);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

bool WebUi::_cmdOpenProfile(ZJsonHandle args, ZJsonOwned* result)
{
    ZString name = args.stringValue("name");
    bool ok = false;
    if (!name.empty())
    {
        openProfileEditor(name);
        ok = true;
    }
    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

bool WebUi::_cmdManageWindow(ZJsonHandle args, ZJsonOwned* result)
{
    double hwndValue = args.floatValue("hwnd", 0);
    HWND hwnd = (HWND)(INT_PTR)hwndValue;

    bool ok = false;
    ZString profileName;
    if (m_app && hwnd)
    {
        profileName = m_app->manageWindowNow(hwnd);
        ok = !profileName.empty();
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
        result->setString("profileName", profileName);
    }
    return ok;
}

bool WebUi::_cmdNewProfileFromWindow(ZJsonHandle args, ZJsonOwned* result)
{
    if (!m_window && !m_zion)
        return true;

    ZJsonOwned payload;
    payload.createObjectIfNull();
    payload.setString("appName", args.stringValue("appName"));
    payload.setString("className", args.stringValue("className"));
    payload.setString("title", args.stringValue("title"));
    _pushToJs("onNewProfileFromWindow", &payload);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", true);
    }
    return true;
}

void WebUi::_applyFramelessStyle()
{
    if (!m_window)
        return;
    HWND hwnd = m_window->nativeWindow();
    if (!hwnd || !IsWindow(hwnd))
        return;

    RECT windowRect = { 0 };
    RECT clientRect = { 0 };
    LONG_PTR style = GetWindowLongPtrW(hwnd, GWL_STYLE);
    LONG_PTR exStyle = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    LONG_PTR newStyle = style & ~(WS_CAPTION | WS_BORDER | WS_DLGFRAME | WS_SYSMENU | WS_THICKFRAME);
    LONG_PTR newExStyle = exStyle & ~(WS_EX_DLGMODALFRAME | WS_EX_CLIENTEDGE | WS_EX_STATICEDGE | WS_EX_WINDOWEDGE);

    GetWindowRect(hwnd, &windowRect);
    GetClientRect(hwnd, &clientRect);
    int clientWidth = clientRect.right - clientRect.left;
    int clientHeight = clientRect.bottom - clientRect.top;

    if (newStyle != style)
        SetWindowLongPtrW(hwnd, GWL_STYLE, newStyle);
    if (newExStyle != exStyle)
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, newExStyle);

    SetWindowPos(hwnd, NULL, windowRect.left, windowRect.top, clientWidth, clientHeight,
        SWP_FRAMECHANGED | SWP_NOZORDER | SWP_NOACTIVATE);
    ZINFO(ZTEXT("Frameless window style applied: style=0x%llX"), (unsigned long long)newStyle);
}

void WebUi::_applyTaskbarIcon()
{
    HWND hwnd = nativeHwnd();
    if (!hwnd || !IsWindow(hwnd))
        return;
    HICON icon = LoadIconW(GetModuleHandleW(NULL), MAKEINTRESOURCEW(IDI_TRAYIT_APP));
    if (!icon)
    {
        ZWARN(ZTEXT("Taskbar icon: load failed"));
        return;
    }
    SendMessageW(hwnd, WM_SETICON, ICON_BIG, (LPARAM)icon);
    SendMessageW(hwnd, WM_SETICON, ICON_SMALL, (LPARAM)icon);
    SetClassLongPtrW(hwnd, GCLP_HICON, (LPARAM)icon);
    SetClassLongPtrW(hwnd, GCLP_HICONSM, (LPARAM)icon);
    ZINFO(ZTEXT("Window icon set (taskbar button)"));
}

bool WebUi::_cmdGetWindowState(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);
    if (!result)
        return true;

    HWND hwnd = nativeHwnd();
    bool alive = hwnd && IsWindow(hwnd);

    result->createObjectIfNull();
    result->setBool("visible", m_visible);
    result->setBool("minimized", alive ? IsIconic(hwnd) != FALSE : false);
    result->setBool("maximized", alive ? IsZoomed(hwnd) != FALSE : false);
    result->setBool("frameless", true);
    result->setString("showPolicy", _showPolicyName());
    result->setInt("showPolicyId", (int)m_showPolicyId);
    result->setBool("contentReady", m_zion ? m_zion->ready() : m_contentReady);
    result->setBool("showDeferred", isShowDeferred());
    result->setBool("showRedeemed", m_showRedeemed);
    result->setBool("documentShown", m_documentShown);
    result->setString("showLoadError", m_showLoadError);
    result->setString("captureGate", m_captureGate);
    return true;
}

bool WebUi::_cmdWindowCommand(ZJsonHandle args, ZJsonOwned* result)
{
    ZString command = args.stringValue("command");
    HWND hwnd = nativeHwnd();
    bool ok = false;
    if ((command == ZTEXT("setShowPolicy") || command == ZTEXT("contentReady") || command == ZTEXT("showLoadError"))
        && (m_shuttingDown || !m_window || !m_window->isDocumentReady()))
    {
        if (result) { result->createObjectIfNull(); result->setBool("ok", false); result->setString("error", ZTEXT("document not ready")); }
        return true;
    }

    if (command == ZTEXT("setShowPolicy"))
    {
        if (result)
            result->createObjectIfNull();
        ZString showat = args.stringValue("showat");
        int newPolicy = -1;
        if (showat == ZTEXT("startup")) newPolicy = SHOW_POLICY_STARTUP;
        else if (showat == ZTEXT("fullloaded")) newPolicy = SHOW_POLICY_FULLLOADED;
        if (newPolicy < 0)
        {
            ZWARN(ZTEXT("[ZTshow] setShowPolicy invalid showat=%s"), showat.c_str());
            if (result)
            {
                result->setBool("ok", false);
                result->setString("error", ZTEXT("invalid showat"));
            }
            return true;
        }
        bool changed = (m_showPolicy != newPolicy);
        if (changed)
        {
            m_showPolicy = newPolicy;
            m_showPolicyId++;
            m_contentReady = false;
            _invalidateBootstrapStrings();
            ZINFO(ZTEXT("[ZTshow] setShowPolicy showat=%s policyId=%u changed=1"), showat.c_str(), m_showPolicyId);
            wchar_t det[128];
            _snwprintf_s(det, _countof(det), _TRUNCATE, L"showat=%ls policyId=%u", showat.c_str(), m_showPolicyId);
            zperf::mark(L"show_policy_declared", det);
            if (m_visible && !m_showRedeemed)
            {
                if (newPolicy == SHOW_POLICY_STARTUP)
                    _scheduleShowRedeem();
                else
                {
                    _beginHiddenRender();
                    _startShowTimeout();
                }
            }
        }
        else
        {
            ZINFO(ZTEXT("[ZTshow] setShowPolicy showat=%s policyId=%u changed=0 (idempotent)"), showat.c_str(), m_showPolicyId);
        }
        if (result)
        {
            result->setBool("ok", true);
            result->setString("showat", showat);
            result->setInt("policyId", (int)m_showPolicyId);
            result->setBool("contentReady", m_zion ? m_zion->ready() : m_contentReady);
            result->setBool("deferred", isShowDeferred());
            result->setBool("shown", m_showRedeemed);
        }
        return true;
    }
    if (command == ZTEXT("contentReady"))
    {
        if (result)
            result->createObjectIfNull();
        if (m_showPolicy != SHOW_POLICY_FULLLOADED)
        {
            ZWARN(ZTEXT("[ZTshow] contentReady rejected: no fullloaded policy (policy=%s)"), _showPolicyName());
            if (result)
            {
                result->setBool("ok", false);
                result->setString("error", ZTEXT("no fullloaded policy"));
            }
            return true;
        }
        int pid = args.intValue("policyId", -1);
        if (pid <= 0)
        {
            ZWARN(ZTEXT("[ZTshow] contentReady rejected: policyId required"));
            if (result)
            {
                result->setBool("ok", false);
                result->setString("error", ZTEXT("policyId required"));
            }
            return true;
        }
        if ((unsigned)pid != m_showPolicyId)
        {
            ZWARN(ZTEXT("[ZTshow] contentReady rejected: policyId mismatch got=%d expected=%u"), pid, m_showPolicyId);
            if (result)
            {
                result->setBool("ok", false);
                result->setString("error", ZTEXT("policyId mismatch"));
                result->setInt("expected", (int)m_showPolicyId);
            }
            return true;
        }
        bool duplicate = m_contentReady;
        if (!m_contentReady)
        {
            m_contentReady = true;
            if (m_bootCandidate && m_bootPolicyId == m_showPolicyId && !m_bootConsumed)
            {
                m_bootConfirmed = true;
                zperf::mark(L"native_p0_boot_confirmed");
            }
            ZINFO(ZTEXT("[ZTshow] contentReady accepted policyId=%u"), m_showPolicyId);
            wchar_t det[64];
            _snwprintf_s(det, _countof(det), _TRUNCATE, L"policyId=%u", m_showPolicyId);
            zperf::mark(L"show_content_ready", det);
            if (m_visible && !m_showRedeemed)
                _scheduleShowRedeem();
        }
        if (result)
        {
            result->setBool("ok", true);
            result->setBool("accepted", true);
            result->setBool("duplicate", duplicate);
            result->setInt("policyId", (int)m_showPolicyId);
            result->setBool("shown", m_showRedeemed);
            result->setBool("deferred", isShowDeferred());
        }
        return true;
    }
    if (command == ZTEXT("showLoadError"))
    {
        if (result)
            result->createObjectIfNull();
        ZString message = args.stringValue("message");
        if (message.empty())
            message = ZTEXT("UI failed to load");
        ZERROR(ZTEXT("[ZTshow] showLoadError: %s"), message.c_str());
        m_showPolicy = SHOW_POLICY_ERROR;
        m_showPolicyId++;
        m_contentReady = false;
        _invalidateBootstrapStrings();
        m_showLoadError = message;
        m_captureGate = ZTEXT("load-error");
        zperf::mark(L"show_load_error");
        if (m_visible && !m_showRedeemed)
            _scheduleShowRedeem();
        if (result)
        {
            result->setBool("ok", true);
            result->setBool("shown", m_showRedeemed);
            result->setString("error", message);
            result->setBool("deferred", isShowDeferred());
        }
        return true;
    }

    if (m_zion && hwnd)
    {
        UINT action = 0;
        if (command == L"minimize") action = SC_MINIMIZE;
        if (command == L"maximize") action = SC_MAXIMIZE;
        if (command == L"restore") action = SC_RESTORE;
        if (command == L"toggleMaximize") action = IsZoomed(hwnd) ? SC_RESTORE : SC_MAXIMIZE;
        if (command == L"close") action = SC_CLOSE;
        ok = action && PostMessageW(hwnd, WM_SYSCOMMAND, action, 0);
    }
    else if (m_window && hwnd && IsWindow(hwnd))
    {
        if (command == ZTEXT("minimize"))
            ShowWindow(hwnd, SW_MINIMIZE);
        else if (command == ZTEXT("maximize"))
            ShowWindow(hwnd, SW_MAXIMIZE);
        else if (command == ZTEXT("restore"))
            ShowWindow(hwnd, SW_RESTORE);
        else if (command == ZTEXT("toggleMaximize"))
            ShowWindow(hwnd, IsZoomed(hwnd) ? SW_RESTORE : SW_MAXIMIZE);
        else if (command == ZTEXT("close"))
            _closeMainWindow();
        else if (command == ZTEXT("dragMove"))
            m_window->beginManualMove();
        else if (command == ZTEXT("startResize"))
        {
            ZString edge = args.stringValue("edge");
            int hit = HTLEFT;
            if (edge == ZTEXT("right")) hit = HTRIGHT;
            else if (edge == ZTEXT("top")) hit = HTTOP;
            else if (edge == ZTEXT("bottom")) hit = HTBOTTOM;
            else if (edge == ZTEXT("topLeft")) hit = HTTOPLEFT;
            else if (edge == ZTEXT("topRight")) hit = HTTOPRIGHT;
            else if (edge == ZTEXT("bottomLeft")) hit = HTBOTTOMLEFT;
            else if (edge == ZTEXT("bottomRight")) hit = HTBOTTOMRIGHT;
            m_window->beginManualResize(hit);
        }
        else if (command == ZTEXT("setMinMaxSize"))
        {
            m_window->setMinMaxSize(args.intValue("minWidth", 0), args.intValue("minHeight", 0),
                args.intValue("maxWidth", 0), args.intValue("maxHeight", 0));
        }
        else
        {
            ZWARN(ZTEXT("Unknown window command: %s"), command.c_str());
        }
        ok = true;
    }
    else
    {
        ZWARN(ZTEXT("Window command without window: %s"), command.c_str());
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

bool WebUi::_cmdRestoreWindow(ZJsonHandle args, ZJsonOwned* result)
{
    double hwndValue = args.floatValue("hwnd", 0);
    HWND hwnd = (HWND)(INT_PTR)hwndValue;

    bool ok = false;
    if (hwnd && m_app)
    {
        m_app->restoreManagedWindow(hwnd);
        ok = true;
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

static void _fillProfileJson(ZJsonOwned* item, const TrayProfile& p, int windowCount)
{
    item->setString("name", p.name);
    item->setString("appName", p.appName);
    item->setString("classPattern", p.classPattern);
    item->setString("titlePattern", p.titlePattern);
    item->setString("iconPath", p.iconPath);
    item->setInt("iconIndex", p.iconIndex);
    item->setString("iconGuid", p.iconGuid);
    item->setString("createdAt", p.createdAt);
    item->setBool("enabled", p.enabled);
    item->setBool("showInTray", p.showInTray);
    item->setBool("startMinimized", p.startMinimized);
    item->setBool("startMaximized", p.startMaximized);
    item->setBool("startHidden", p.startHidden);
    item->setBool("locked", p.locked);
    item->setBool("dominant", p.dominant);
    item->setBool("hideTaskbarAlways", p.hideTaskbarAlways);
    item->setBool("usePolling", p.usePolling);
    item->setBool("titleMatch", p.titleMatchEnabled);
    item->setBool("classMatch", p.classMatchEnabled);
    item->setBool("iconFromProfile", p.iconFromProfile);
    item->setBool("transparencyEnabled", p.transparencyEnabled);
    item->setBool("setAttrsOnStart", p.setAttrsOnStart);
    item->setBool("handleSdi", p.handleSdi);
    item->setBool("safeMode", p.safeMode);
    item->setBool("unhookableExtra", p.unhookableExtra);
    item->setBool("compat64Bit", p.compat64Bit);
    item->setBool("statusMonitorFallback", p.statusMonitorFallback);
    item->setBool("layered", p.layered);
    item->setBool("topmost", p.topmost);
    item->setBool("onlyWindowsWithChildren", p.onlyWindowsWithChildren);
    item->setBool("lockSettings", p.lockSettings);
    item->setBool("useProfileNameAsTooltip", p.useProfileNameAsTooltip);
    item->setBool("complexityEnabled", p.complexityEnabled);
    item->setInt("complexity", p.complexity);
    item->setInt("transparency", p.transparency);
    item->setInt("windowCount", windowCount);
}

bool WebUi::_cmdGetProfiles(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);
    if (!result)
        return true;

    result->createObjectIfNull();
    result->setBool("ok", true);

    TrayProfileStore* store = TrayProfileStore::instance();
    TrayManagedWindows* managed = TrayManagedWindows::instance();

    ZJsonOwned profiles;
    profiles.createArrayIfNull();
    const std::vector<TrayProfile>& all = store->profiles();
    for (size_t i = 0; i < all.size(); ++i)
    {
        ZJsonOwned item;
        item.createObjectIfNull();
        _fillProfileJson(&item, all[i], (int)managed->findByProfile(all[i].name).size());
        profiles.addField(item.detach());
    }

    result->setField("profiles", profiles.detach());
    result->setInt("total", (int)all.size());
    return true;
}

static void _applyProfileFieldsFromJson(TrayProfile* p, ZJsonHandle json)
{
    ZString appName = json.stringValue("appName");
    if (!appName.empty())
        p->appName = appName;
    p->classPattern = json.stringValue("classPattern");
    p->titlePattern = json.stringValue("titlePattern");
    p->iconPath = json.stringValue("iconPath");
    p->iconIndex = json.intValue("iconIndex", p->iconIndex);

    p->startMinimized = json.boolValue("startMinimized", p->startMinimized);
    p->showInTray = json.boolValue("showInTray", p->showInTray);
    p->enabled = json.boolValue("enabled", p->enabled);
    p->startMaximized = json.boolValue("startMaximized", p->startMaximized);
    p->startHidden = json.boolValue("startHidden", p->startHidden);
    p->locked = json.boolValue("locked", p->locked);
    p->dominant = json.boolValue("dominant", p->dominant);
    p->hideTaskbarAlways = json.boolValue("hideTaskbarAlways", p->hideTaskbarAlways);
    p->usePolling = json.boolValue("usePolling", p->usePolling);
    p->titleMatchEnabled = json.boolValue("titleMatch", p->titleMatchEnabled);
    p->classMatchEnabled = json.boolValue("classMatch", p->classMatchEnabled);
    p->iconFromProfile = json.boolValue("iconFromProfile", p->iconFromProfile);
    p->transparencyEnabled = json.boolValue("transparencyEnabled", p->transparencyEnabled);
    p->setAttrsOnStart = json.boolValue("setAttrsOnStart", p->setAttrsOnStart);
    p->handleSdi = json.boolValue("handleSdi", p->handleSdi);
    p->safeMode = json.boolValue("safeMode", p->safeMode);
    p->unhookableExtra = json.boolValue("unhookableExtra", p->unhookableExtra);
    p->compat64Bit = json.boolValue("compat64Bit", p->compat64Bit);
    p->statusMonitorFallback = json.boolValue("statusMonitorFallback", p->statusMonitorFallback);
    p->layered = json.boolValue("layered", p->layered);
    p->topmost = json.boolValue("topmost", p->topmost);
    p->onlyWindowsWithChildren = json.boolValue("onlyWindowsWithChildren", p->onlyWindowsWithChildren);
    p->lockSettings = json.boolValue("lockSettings", p->lockSettings);
    p->useProfileNameAsTooltip = json.boolValue("useProfileNameAsTooltip", p->useProfileNameAsTooltip);
    p->complexityEnabled = json.boolValue("complexityEnabled", p->complexityEnabled);
    p->complexity = json.intValue("complexity", p->complexity);
    p->transparency = json.intValue("transparency", p->transparency);
    if (p->transparency < 0) p->transparency = 0;
    if (p->transparency > 9) p->transparency = 9;
}

bool WebUi::_cmdSaveProfile(ZJsonHandle args, ZJsonOwned* result)
{
    TrayProfileStore* store = TrayProfileStore::instance();
    ZJsonHandle profileJson = args.objectValue("profile");

    bool ok = false;
    ZString error;
    ZString savedName;

    if (profileJson)
    {
        ZString name = profileJson.stringValue("name");
        savedName = name;
        // 改名保存：按编辑前的配置名定位旧条目，原地改名覆盖
        ZString orig = args.stringValue("origName");
        TrayProfile* existing = NULL;
        if (!orig.empty())
            existing = store->findByName(orig);
        if (!existing && !name.empty())
            existing = store->findByName(name);

        if (existing)
        {
            if (!name.empty())
                existing->name = name;
            _applyProfileFieldsFromJson(existing, profileJson);
            store->markDirty();
            ok = store->save();
        }
        else if (!name.empty())
        {
            TrayProfile profile;
            profile.name = name;
            _applyProfileFieldsFromJson(&profile, profileJson);
            if (profile.appName.empty())
            {
                // 新建必填应用名
                error = ZTEXT("appName required");
            }
            else
            {
                ok = store->addProfile(profile);
                if (ok)
                    ok = store->save();
            }
        }
        else
        {
            error = ZTEXT("name required");
        }
    }
    else
    {
        error = ZTEXT("profile object required");
    }

    if (ok && m_app)
        m_app->applyProfileChange(savedName);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
        if (!error.empty())
            result->setString("error", error);
    }
    return ok;
}

bool WebUi::_cmdDeleteProfile(ZJsonHandle args, ZJsonOwned* result)
{
    ZString name = args.stringValue("name");
    bool ok = !name.empty() && TrayProfileStore::instance()->deleteProfile(name);
    if (ok)
    {
        TrayProfileStore::instance()->save();
        if (m_app)
            m_app->applyProfileChange(name);
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

bool WebUi::_cmdToggleProfile(ZJsonHandle args, ZJsonOwned* result)
{
    ZString name = args.stringValue("name");
    ZString field = args.stringValue("field");
    bool value = args.boolValue("value", false);

    TrayProfile* profile = name.empty() ? NULL : TrayProfileStore::instance()->findByName(name);
    bool ok = false;

    if (profile)
    {
        if (field == ZTEXT("enabled"))
            profile->enabled = value;
        else if (field == ZTEXT("showInTray"))
            profile->showInTray = value;
        else
            ok = false;

        if (!ok)
        {
            TrayProfileStore::instance()->markDirty();
            ok = TrayProfileStore::instance()->save();
            if (ok && m_app)
                m_app->applyProfileChange(name);
        }
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
    }
    return ok;
}

bool WebUi::_cmdGetLogs(ZJsonHandle args, ZJsonOwned* result)
{
    if (!result)
        return true;

    int count = args.intValue("count", 200);
    if (count < 1) count = 1;
    if (count > 2000) count = 2000;

    ZLogger* logger = ZLogService::instance();

    result->createObjectIfNull();
    result->setBool("ok", logger != NULL);

    ZJsonOwned lines;
    lines.createArrayIfNull();
    long total = 0;
    if (logger)
    {
        std::vector<ZString> recent;
        logger->getRecentLogs(count, &recent);
        for (size_t i = 0; i < recent.size(); ++i)
            lines.addString(recent[i]);
        total = logger->logTotalCount();
    }

    result->setField("lines", lines.detach());
    result->setInt("total", (int)total);
    result->setString("logFilePath", logger ? logger->filePath() : ZString());
    result->setString("minLevel", logger ? logger->minLevelName() : ZString());
    return true;
}

bool WebUi::_cmdSetLogLevel(ZJsonHandle args, ZJsonOwned* result)
{
    ZString level = args.stringValue("level");
    bool ok = false;

    ZLogger* logger = ZLogService::instance();
    if (logger && !level.empty() && logger->setMinLevelByName(level.c_str()))
    {
        TrayConfig::instance()->setLogLevel(logger->minLevelName());
        TrayConfig::instance()->save();
        ok = true;
        ZINFO(ZTEXT("Log level changed to %s"), logger->minLevelName().c_str());
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
        result->setString("minLevel", logger ? logger->minLevelName() : ZString());
    }
    return ok;
}
// ==================== 活动窗口列表 / Finder / 导入导出 / 卸载 ====================

void WebUi::pushFinderPick(HWND hwnd)
{
    if ((!m_window && !m_zion) || !m_visible || !hwnd)
        return;

    ZString title;
    ZString className;
    DWORD pid = 0;
    zprocess_info::getWindowInfo(hwnd, &pid, &className, &title);

    ZJsonOwned payload;
    payload.createObjectIfNull();
    payload.setDouble("hwnd", (double)(INT_PTR)hwnd);
    payload.setString("title", title);
    payload.setString("className", className);
    _pushToJs("onFinderPick", &payload);
}

struct _ActiveWindowsContext
{
    ZJsonOwned* windows;
    std::map<DWORD, ZString> appNameCache;
    int count;
};

static const char* _B64_ALPHABET =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

static ZString _base64Encode(const unsigned char* data, size_t len)
{
    ZString out;
    out.reserve(((len + 2) / 3) * 4);
    size_t i = 0;
    while (i + 3 <= len)
    {
        unsigned v = ((unsigned)data[i] << 16) | ((unsigned)data[i + 1] << 8) | (unsigned)data[i + 2];
        out.push_back((ZChar)_B64_ALPHABET[(v >> 18) & 63]);
        out.push_back((ZChar)_B64_ALPHABET[(v >> 12) & 63]);
        out.push_back((ZChar)_B64_ALPHABET[(v >> 6) & 63]);
        out.push_back((ZChar)_B64_ALPHABET[v & 63]);
        i += 3;
    }
    if (i + 1 == len)
    {
        unsigned v = (unsigned)data[i] << 16;
        out.push_back((ZChar)_B64_ALPHABET[(v >> 18) & 63]);
        out.push_back((ZChar)_B64_ALPHABET[(v >> 12) & 63]);
        out.push_back((ZChar)'=');
        out.push_back((ZChar)'=');
    }
    else if (i + 2 == len)
    {
        unsigned v = ((unsigned)data[i] << 16) | ((unsigned)data[i + 1] << 8);
        out.push_back((ZChar)_B64_ALPHABET[(v >> 18) & 63]);
        out.push_back((ZChar)_B64_ALPHABET[(v >> 12) & 63]);
        out.push_back((ZChar)_B64_ALPHABET[(v >> 6) & 63]);
        out.push_back((ZChar)'=');
    }
    return out;
}

static unsigned long _crc32Calc(const unsigned char* data, size_t len)
{
    static unsigned long table[256];
    static bool tableInit = false;
    if (!tableInit)
    {
        for (unsigned i = 0; i < 256; ++i)
        {
            unsigned c = i;
            for (int k = 0; k < 8; ++k)
                c = (c & 1) ? (0xEDB88320UL ^ (c >> 1)) : (c >> 1);
            table[i] = c;
        }
        tableInit = true;
    }
    unsigned long crc = 0xFFFFFFFFUL;
    for (size_t i = 0; i < len; ++i)
        crc = table[(crc ^ data[i]) & 0xFF] ^ (crc >> 8);
    return crc ^ 0xFFFFFFFFUL;
}

static void _putU32BE(std::vector<unsigned char>* out, unsigned long x)
{
    out->push_back((unsigned char)((x >> 24) & 0xFF));
    out->push_back((unsigned char)((x >> 16) & 0xFF));
    out->push_back((unsigned char)((x >> 8) & 0xFF));
    out->push_back((unsigned char)(x & 0xFF));
}

static void _putU16LE(std::vector<unsigned char>* out, unsigned x)
{
    out->push_back((unsigned char)(x & 0xFF));
    out->push_back((unsigned char)((x >> 8) & 0xFF));
}

static void _pngChunk(std::vector<unsigned char>* out, const char* type, const std::vector<unsigned char>& data)
{
    _putU32BE(out, (unsigned long)data.size());
    size_t typePos = out->size();
    out->insert(out->end(), type, type + 4);
    out->insert(out->end(), data.begin(), data.end());
    std::vector<unsigned char> crcBuf(out->begin() + typePos, out->end());
    _putU32BE(out, _crc32Calc(&crcBuf[0], crcBuf.size()));
}

// 窗口小图标 → RGBA → PNG(stored deflate) → base64 data URL
static HICON _processFileIcon(DWORD pid)
{
    if (!pid)
        return NULL;
    HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!h)
        return NULL;
    ZChar path[MAX_PATH + 1] = { 0 };
    DWORD len = MAX_PATH;
    HICON result = NULL;
    if (QueryFullProcessImageNameW(h, 0, path, &len))
    {
        SHFILEINFOW sfi;
        memset(&sfi, 0, sizeof(sfi));
        if (SHGetFileInfoW(path, 0, &sfi, sizeof(sfi), SHGFI_ICON | SHGFI_SMALLICON))
            result = sfi.hIcon;
    }
    CloseHandle(h);
    return result;
}

static ZString _iconToDataUrl(HICON icon)
{
    if (!icon)
        return ZString();

    ICONINFO info;
    memset(&info, 0, sizeof(info));
    if (!GetIconInfo(icon, &info))
        return ZString();

    BITMAP bmColor;
    memset(&bmColor, 0, sizeof(bmColor));
    int w = 0, h = 0;
    if (info.hbmColor)
    {
        GetObjectW(info.hbmColor, sizeof(bmColor), &bmColor);
        w = bmColor.bmWidth;
        h = bmColor.bmHeight;
    }
    if (w <= 0 || h <= 0 || w > 256 || h > 256)
    {
        if (info.hbmColor) DeleteObject(info.hbmColor);
        if (info.hbmMask) DeleteObject(info.hbmMask);
        return ZString();
    }

    HDC screen = GetDC(NULL);
    std::vector<unsigned char> pixels((size_t)w * h * 4, 0);
    BITMAPINFO bmiColor;
    memset(&bmiColor, 0, sizeof(bmiColor));
    bmiColor.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
    bmiColor.bmiHeader.biWidth = w;
    bmiColor.bmiHeader.biHeight = -h;
    bmiColor.bmiHeader.biPlanes = 1;
    bmiColor.bmiHeader.biBitCount = 32;
    GetDIBits(screen, info.hbmColor, 0, h, pixels.data(), &bmiColor, DIB_RGB_COLORS);

    int mw = 0, mh = 0;
    if (info.hbmMask)
    {
        BITMAP bmMask;
        memset(&bmMask, 0, sizeof(bmMask));
        GetObjectW(info.hbmMask, sizeof(bmMask), &bmMask);
        mw = bmMask.bmWidth;
        mh = bmMask.bmHeight / 2;
    }
    std::vector<unsigned char> mask;
    int maskStride = 0;
    if (info.hbmMask && mw > 0 && mh > 0)
    {
        maskStride = ((mw + 31) / 32) * 4;
        // GDI 对单色源做 1bpp GetDIBits 时会越界多写，缓冲与 BITMAPINFO 均留余量放堆上
        mask.assign((size_t)maskStride * mh + 64, 0);
        BITMAPINFO* bmiMask = (BITMAPINFO*)calloc(1, sizeof(BITMAPINFO) + 2 * sizeof(RGBQUAD));
        if (bmiMask)
        {
            bmiMask->bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
            bmiMask->bmiHeader.biWidth = mw;
            bmiMask->bmiHeader.biHeight = -mh;
            bmiMask->bmiHeader.biPlanes = 1;
            bmiMask->bmiHeader.biBitCount = 1;
            GetDIBits(screen, info.hbmMask, 0, mh, mask.data(), bmiMask, DIB_RGB_COLORS);
            free(bmiMask);
        }
    }
    ReleaseDC(NULL, screen);

    // AND mask 置透明；无 alpha 信息时补 255
    // 含非零 alpha 即视为带 alpha 通道（含硬透明 0/255 图标），保留原 alpha
    bool hasAlpha = false;
    for (size_t i = 3; i < pixels.size(); i += 4)
    {
        if (pixels[i] != 0)
        {
            hasAlpha = true;
            break;
        }
    }
    for (int y = 0; y < h; ++y)
    {
        for (int x = 0; x < w; ++x)
        {
            size_t p = ((size_t)y * w + x) * 4;
            bool transparent = false;
            if (maskStride > 0 && mw > 0 && y < mh && x < mw)
            {
                const unsigned char* row = &mask[(size_t)y * maskStride];
                transparent = (row[x >> 3] & (0x80 >> (x & 7))) != 0;
            }
            if (transparent)
            {
                pixels[p] = 0; pixels[p + 1] = 0; pixels[p + 2] = 0; pixels[p + 3] = 0;
            }
            else if (!hasAlpha && pixels[p + 3] == 0)
            {
                pixels[p + 3] = 255;
            }
        }
    }

    if (info.hbmColor) DeleteObject(info.hbmColor);
    if (info.hbmMask) DeleteObject(info.hbmMask);

    // PNG：IHDR + IDAT(stored deflate) + IEND
    std::vector<unsigned char> png;
    png.push_back(0x89); png.push_back('P'); png.push_back('N'); png.push_back('G');
    png.push_back(0x0D); png.push_back(0x0A); png.push_back(0x1A); png.push_back(0x0A);
    std::vector<unsigned char> ihdr;
    _putU32BE(&ihdr, (unsigned long)w);
    _putU32BE(&ihdr, (unsigned long)h);
    ihdr.push_back(8);  // bit depth
    ihdr.push_back(6);  // RGBA
    ihdr.push_back(0);
    ihdr.push_back(0);
    ihdr.push_back(0);
    _pngChunk(&png, "IHDR", ihdr);

    std::vector<unsigned char> raw;
    raw.reserve((size_t)h * (1 + w * 4));
    for (int y = 0; y < h; ++y)
    {
        raw.push_back(0);
        for (int x = 0; x < w; ++x)
        {
            size_t p = ((size_t)y * w + x) * 4;
            raw.push_back(pixels[p + 2]);
            raw.push_back(pixels[p + 1]);
            raw.push_back(pixels[p]);
            raw.push_back(pixels[p + 3]);
        }
    }
    std::vector<unsigned char> idat;
    idat.push_back(0x78);
    idat.push_back(0x01);
    size_t off = 0;
    while (off < raw.size())
    {
        size_t blk = raw.size() - off;
        if (blk > 65535)
            blk = 65535;
        bool last = (off + blk >= raw.size());
        idat.push_back(last ? 1 : 0);
        _putU16LE(&idat, (unsigned)blk);
        _putU16LE(&idat, (unsigned)~blk);
        idat.insert(idat.end(), raw.begin() + off, raw.begin() + off + blk);
        off += blk;
    }
    unsigned long adlerA = 1, adlerB = 0;
    for (size_t i = 0; i < idat.size(); ++i)
    {
        adlerA = (adlerA + idat[i]) % 65521;
        adlerB = (adlerB + adlerA) % 65521;
    }
    _putU32BE(&idat, (adlerB << 16) | adlerA);
    _pngChunk(&png, "IDAT", idat);
    std::vector<unsigned char> empty;
    _pngChunk(&png, "IEND", empty);

    ZString b64 = _base64Encode(&png[0], png.size());
    return ZTEXT("data:image/png;base64,") + b64;
}

static ZString _windowIconDataUrl(HWND hwnd)
{
    // WM_GETICON → 类小图标 → 类大图标 → 进程 exe 文件图标
    HICON icon = NULL;
    DWORD_PTR res = 0;
    SendMessageTimeoutW(hwnd, WM_GETICON, ICON_SMALL, 0, SMTO_ABORTIFHUNG, 100, &res);
    icon = (HICON)res;
    if (!icon)
        icon = (HICON)GetClassLongPtrW(hwnd, GCLP_HICONSM);
    if (!icon)
        icon = (HICON)GetClassLongPtrW(hwnd, GCLP_HICON);
    if (!icon)
    {
        DWORD pid = 0;
        GetWindowThreadProcessId(hwnd, &pid);
        icon = _processFileIcon(pid);
    }
    return _iconToDataUrl(icon);
}

static bool _collectActiveWindow(HWND hwnd, LPARAM lParam)
{
    _ActiveWindowsContext* ctx = (_ActiveWindowsContext*)lParam;
    if (!ctx || !ctx->windows)
        return true;

    DWORD pid = 0;
    GetWindowThreadProcessId(hwnd, &pid);
    if (pid == GetCurrentProcessId())
        return true;
    if (!zprocess_info::isManageableTopWindow(hwnd, NULL))
        return true;

    ZString className;
    ZString title;
    zprocess_info::getWindowInfo(hwnd, NULL, &className, &title);

    ZString appName;
    std::map<DWORD, ZString>::const_iterator cached = ctx->appNameCache.find(pid);
    if (cached != ctx->appNameCache.end())
    {
        appName = cached->second;
    }
    else
    {
        if (!zprocess_info::getProcessExeNameUpper(pid, &appName))
            appName.clear();
        ctx->appNameCache[pid] = appName;
    }
    ZString appDisplay = _exeOriginalName(pid);
    if (appDisplay.empty())
        appDisplay = appName;

    RECT rc;
    GetWindowRect(hwnd, &rc);

    ZJsonOwned item;
    item.createObjectIfNull();
    item.setDouble("hwnd", (double)(INT_PTR)hwnd);
    item.setString("title", title);
    item.setString("className", className);
    item.setString("appName", appDisplay);
    item.setInt("pid", (int)pid);
    item.setInt("x", rc.left);
    item.setInt("y", rc.top);
    item.setInt("w", rc.right - rc.left);
    item.setInt("h", rc.bottom - rc.top);
    item.setString("handler", zbase_utils::format1024(ZTEXT("(0x%p)"), hwnd));
    ManagedWindowEntry* managedEntry = TrayManagedWindows::instance()->findByHwnd(hwnd);
    item.setBool("managed", managedEntry != NULL);
    if (managedEntry)
        item.setString("profileName", managedEntry->profileName);
    item.setString("icon", _windowIconDataUrl(hwnd));
    ctx->windows->addField(item.detach());
    ctx->count++;
    return true;
}

bool WebUi::_cmdGetActiveWindows(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);
    if (!result)
        return true;

    result->createObjectIfNull();
    result->setBool("ok", true);

    ZJsonOwned windows;
    windows.createArrayIfNull();

    _ActiveWindowsContext ctx;
    ctx.windows = &windows;
    ctx.count = 0;
    zprocess_info::enumTopLevelWindows(_collectActiveWindow, (LPARAM)&ctx);

    result->setField("windows", windows.detach());
    result->setInt("total", ctx.count);
    return true;
}

bool WebUi::_cmdSetFinderMode(ZJsonHandle args, ZJsonOwned* result)
{
    bool on = args.boolValue("on", false);
    if (m_app)
        m_app->setFinderMode(on);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", true);
    }
    return true;
}

bool WebUi::_cmdRegenerateProfileGuid(ZJsonHandle args, ZJsonOwned* result)
{
    ZString name = args.stringValue("name");
    ZString newGuid;
    bool ok = !name.empty() && TrayProfileStore::instance()->regenerateGuid(name, &newGuid);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
        result->setString("guid", newGuid);
    }
    return ok;
}

bool WebUi::_cmdImportPredefined(ZJsonHandle args, ZJsonOwned* result)
{
    ZString path = args.stringValue("path");
    if (path.empty())
        path = zbase_utils::currentModuleSubPath(ZTEXT("trayit.std"));

    int imported = TrayProfileStore::instance()->importFromRegFile(path);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", imported > 0);
        result->setInt("imported", imported);
        result->setString("path", path);
    }
    return imported > 0;
}

bool WebUi::_cmdExportSettings(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);

    wchar_t szFile[MAX_PATH] = { 0 };
    wcsncpy(szFile, ZTEXT("ztrayit-export.xml"), MAX_PATH - 1);

    OPENFILENAMEW ofn;
    ZeroMemory(&ofn, sizeof(ofn));
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = nativeHwnd();
    ofn.lpstrFilter = ZTEXT("XML (*.xml)\0*.xml\0All Files (*.*)\0*.*\0");
    ofn.lpstrFile = szFile;
    ofn.nMaxFile = MAX_PATH;
    ofn.lpstrDefExt = ZTEXT("xml");
    ofn.Flags = OFN_OVERWRITEPROMPT;

    bool ok = GetSaveFileNameW(&ofn) != FALSE;
    ZString chosen;

    if (ok)
    {
        chosen = szFile;

        TrayConfig* config = TrayConfig::instance();
        TrayProfileStore* store = TrayProfileStore::instance();

        ZXmlDocument doc;
        doc.append_child(pugi::node_declaration).append_attribute(ZTEXT("version"))
            .set_value(ZTEXT("1.0"));
        ZXmlNode root = doc.append_child(ZTEXT("ZTrayItExport"));
        root.append_attribute(ZTEXT("version")).set_value(ZTEXT("1"));

        ZXmlNode configNode = root.append_child(ZTEXT("Config"));
        configNode.append_attribute(ZTEXT("language")).set_value(config->language().c_str());
        configNode.append_attribute(ZTEXT("logLevel")).set_value(config->logLevel().c_str());
        configNode.append_attribute(ZTEXT("scanIntervalMs")).set_value(config->scanIntervalMs());
        configNode.append_attribute(ZTEXT("mainWindowX")).set_value(config->mainWindowX());
        configNode.append_attribute(ZTEXT("mainWindowY")).set_value(config->mainWindowY());
        const TrayOptions& opt = config->options();
        configNode.append_attribute(ZTEXT("singleClickActivate")).set_value(opt.singleClickActivate ? 1 : 0);
        configNode.append_attribute(ZTEXT("minimizeWhenForeground")).set_value(opt.minimizeWhenForeground ? 1 : 0);
        configNode.append_attribute(ZTEXT("showIconOnlyWhenMinimized")).set_value(opt.showIconOnlyWhenMinimized ? 1 : 0);
        configNode.append_attribute(ZTEXT("useProfileNameAsTooltip")).set_value(opt.useProfileNameAsTooltip ? 1 : 0);
        configNode.append_attribute(ZTEXT("showWindowHandler")).set_value(opt.showWindowHandler ? 1 : 0);
        configNode.append_attribute(ZTEXT("shiftInsteadOfCtrl")).set_value(opt.shiftInsteadOfCtrl ? 1 : 0);
        configNode.append_attribute(ZTEXT("selfTrayIcon")).set_value(opt.selfTrayIcon ? 1 : 0);
        configNode.append_attribute(ZTEXT("runAtStartup")).set_value(opt.runAtStartup ? 1 : 0);
        configNode.append_attribute(ZTEXT("groupIcons")).set_value(opt.groupIcons ? 1 : 0);
        configNode.append_attribute(ZTEXT("disableQuickMinimize")).set_value(opt.disableQuickMinimize ? 1 : 0);
        configNode.append_attribute(ZTEXT("windowAttributesMenu")).set_value(opt.windowAttributesMenu ? 1 : 0);
        configNode.append_attribute(ZTEXT("statusMonitorFallback")).set_value(opt.statusMonitorFallback ? 1 : 0);
        configNode.append_attribute(ZTEXT("unhookableExtraProcessing")).set_value(opt.unhookableExtraProcessing ? 1 : 0);
        configNode.append_attribute(ZTEXT("closeToTray")).set_value(opt.closeToTray ? 1 : 0);
        configNode.append_attribute(ZTEXT("uiTheme")).set_value(opt.uiTheme.c_str());

        ZXmlNode profilesNode = root.append_child(ZTEXT("Profiles"));
        const std::vector<TrayProfile>& all = store->profiles();
        for (size_t i = 0; i < all.size(); ++i)
            store->_writeProfileToXml(profilesNode, all[i]);

        ok = doc.save_file(chosen.c_str(), ZTEXT("  ")) != FALSE;
        ZINFO_IF(ok, ZTEXT("Settings exported to '%s'"), chosen.c_str());
    }

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", ok);
        result->setString("path", chosen);
    }
    return ok;
}

bool WebUi::_cmdUninstall(ZJsonHandle args, ZJsonOwned* result)
{
    UNREFERENCED_PARAMETER(args);

    int removed = 0;
    ZString cfgPath = TrayConfig::instance()->configPath();
    ZString profPath = TrayProfileStore::instance()->storePath();

    if (!cfgPath.empty() && zbase_utils::pathExists(cfgPath) && DeleteFileW(cfgPath.c_str()))
        removed++;
    if (!profPath.empty() && zbase_utils::pathExists(profPath) && DeleteFileW(profPath.c_str()))
        removed++;

    ZINFO(ZTEXT("Uninstall: removed %d settings files"), removed);

    if (result)
    {
        result->createObjectIfNull();
        result->setBool("ok", true);
        result->setInt("removed", removed);
    }
    return true;
}
