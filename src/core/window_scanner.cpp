#include "window_scanner.h"
#include "process_info.h"
#include "profiles.h"
#include "app_config.h"
#include "log_service.h"

static TrayWindowScanner* s_scanner = NULL;

TrayWindowScanner* TrayWindowScanner::instance()
{
    if (!s_scanner)
        s_scanner = new TrayWindowScanner();
    return s_scanner;
}

void TrayWindowScanner::finalizeInstance()
{
    delete s_scanner;
    s_scanner = NULL;
}

TrayWindowScanner::TrayWindowScanner()
{
    m_scanIntervalMs = 3000;
}

TrayWindowScanner::~TrayWindowScanner()
{
}

void TrayWindowScanner::setScanIntervalMs(int ms)
{
    if (ms < 500)
        ms = 500;
    if (ms > 60000)
        ms = 60000;
    m_scanIntervalMs = ms;
}

void TrayWindowScanner::requestTemporaryTray(HWND hwnd)
{
    if (!hwnd || !IsWindow(hwnd))
        return;

    DWORD now = GetTickCount();
    for (size_t i = 0; i < m_pendingTemporary.size(); ++i)
    {
        if (m_pendingTemporary[i].hwnd == hwnd)
        {
            m_pendingTemporary[i].tick = now;
            ZTRACE(ZTEXT("Temporary tray request refreshed: hwnd=0x%p"), hwnd);
            return;
        }
    }

    PendingTemporary pending;
    pending.hwnd = hwnd;
    pending.tick = now;
    m_pendingTemporary.push_back(pending);
    ZINFO(ZTEXT("Temporary tray requested: hwnd=0x%p (waiting minimize)"), hwnd);
}

void TrayWindowScanner::scanNow()
{
    _scanPass();
}

bool TrayWindowScanner::_enumForwarder(HWND hwnd, LPARAM lParam)
{
    _EnumContext* ctx = (_EnumContext*)lParam;
    if (!ctx || !ctx->scanner)
        return true;
    ctx->scannedCount++;
    return ctx->scanner->_handleDiscoveredWindow(hwnd, *ctx->appNameCache);
}

void TrayWindowScanner::_scanPass()
{
    DWORD beginTick = GetTickCount();

    _EnumContext ctx;
    ctx.scanner = this;
    ctx.appNameCache = new std::map<DWORD, ZString>();
    ctx.scannedCount = 0;
    ctx.discoveredCount = 0;

    zprocess_info::enumTopLevelWindows(_enumForwarder, (LPARAM)&ctx);

    _processPendingTemporary();
    TrayManagedWindows::instance()->cleanupDeadWindows();
    _pruneUnmanaged();

    int cacheCount = (int)ctx.appNameCache->size();
    delete ctx.appNameCache;

    ZTRACE(ZTEXT("Scan pass done in %u ms: scanned=%d cached=%d managed=%d pending=%d"),
        GetTickCount() - beginTick, ctx.scannedCount, cacheCount,
        (int)TrayManagedWindows::instance()->count(), (int)m_pendingTemporary.size());
}

bool TrayWindowScanner::_handleDiscoveredWindow(HWND hwnd, std::map<DWORD, ZString>& appNameCache)
{
    DWORD pid = 0;
    GetWindowThreadProcessId(hwnd, &pid);
    if (pid == GetCurrentProcessId())
        return true;

    if (!zprocess_info::isManageableTopWindowEx(hwnd, NULL, true))
    {
        ZString appDbg;
        std::map<DWORD, ZString>::const_iterator itDbg = appNameCache.find(pid);
        if (itDbg != appNameCache.end()) appDbg = itDbg->second;
        else if (zprocess_info::getProcessExeNameUpper(pid, &appDbg)) { appNameCache[pid] = appDbg; }
        if (appDbg.find(ZTEXT("115CHROME")) != ZString::npos)
            ZTRACE(ZTEXT("115F hwnd=%p app=%s"), (void*)hwnd, appDbg.c_str());
        return true;
    }

    // exe 文件名（大写），同一进程本轮扫描只解析一次
    ZString appNameUpper;
    std::map<DWORD, ZString>::const_iterator cacheIt = appNameCache.find(pid);
    if (cacheIt != appNameCache.end())
    {
        appNameUpper = cacheIt->second;
    }
    else
    {
        if (!zprocess_info::getProcessExeNameUpper(pid, &appNameUpper))
            appNameUpper.clear();
        appNameCache[pid] = appNameUpper;
    }
    if (appNameUpper.empty())
    {
        ZTRACE(ZTEXT("115E hwnd=%p pid=%u app-empty"), (void*)hwnd, (unsigned)pid);
        return true;
    }

    ZString className;
    ZString title;
    zprocess_info::getWindowInfo(hwnd, NULL, &className, &title);

    if (appNameUpper.find(ZTEXT("115CHROME")) != ZString::npos)
        ZTRACE(ZTEXT("115W hwnd=%p class=%s title=%s manageable=%d"), (void*)hwnd, className.c_str(), title.c_str(), (int)zprocess_info::isManageableTopWindow(hwnd, NULL));

    TrayProfileStore* store = TrayProfileStore::instance();
    TrayProfile* profile = store->findForWindow(appNameUpper, className, title);
    if (!profile)
        return true;
    if (!profile->enabled || !profile->showInTray)
        return true;

    // "仅对有子窗口的窗口建托盘图标"过滤
    if (profile->onlyWindowsWithChildren && !GetWindow(hwnd, GW_CHILD))
        return true;

    // 复杂度过滤［推定语义：子窗口数超过阈值则跳过］
    if (profile->complexityEnabled && profile->complexity > 0)
    {
        int childCount = _countChildWindows(hwnd);
        if (childCount > profile->complexity)
            return true;
    }

    TrayManagedWindows* managed = TrayManagedWindows::instance();
    ManagedWindowEntry* entry = managed->findByHwnd(hwnd);
    if (!entry)
    {
        entry = managed->registerWindow(hwnd, profile, false);
        if (entry)
        {
            // sink 已在 registerWindow 内回调（应用层加图标/tooltip）
            _applyProfileAttributes(entry, *profile);
        }
        return true;
    }

    return _syncManagedEntry(entry, profile);
}

bool TrayWindowScanner::syncNow(HWND hwnd)
{
    if (!hwnd)
        return false;
    ManagedWindowEntry* entry = TrayManagedWindows::instance()->findByHwnd(hwnd);
    if (!entry)
        return false;
    const TrayProfile* profile = TrayProfileStore::instance()->findByName(entry->profileName);
    if (!profile)
        return false;
    return _syncManagedEntry(entry, profile);
}

bool TrayWindowScanner::discoverNow(HWND hwnd)
{
    if (!hwnd || !IsWindow(hwnd))
        return false;
    std::map<DWORD, ZString> appNameCache;
    return _handleDiscoveredWindow(hwnd, appNameCache);
}

bool TrayWindowScanner::_syncManagedEntry(ManagedWindowEntry* entry, const TrayProfile* profile)
{
    if (!entry || !profile)
        return true;

    // 标题同步（tooltip/列表用）
    ZString title;
    ZString className;
    zprocess_info::getWindowInfo(entry->hwnd, NULL, &className, &title);
    TrayManagedWindows::instance()->syncWindowTitle(entry->hwnd, title);

    // 最小化 → 从任务栏隐藏（托盘图标代表它，省任务栏空间）
    // Safe Mode（Options bit10）：不隐藏窗口本身
    if (IsIconic(entry->hwnd) && !entry->hidden)
    {
        if (profile && profile->safeMode)
        {
            ZTRACE(ZTEXT("Managed window iconic but safe-mode: keep visible: hwnd=0x%p"), entry->hwnd);
        }
        else
        {
            ShowWindow(entry->hwnd, SW_HIDE);
            entry->hidden = true;
            ZTRACE(ZTEXT("Managed window minimized to tray: hwnd=0x%p"), entry->hwnd);
            IManagedWindowsSink* sink = TrayManagedWindows::instance()->sink();
            if (sink)
                sink->onManagedWindowsChanged();
        }
    }

    return true;
}

void TrayWindowScanner::_processPendingTemporary()
{
    if (m_pendingTemporary.empty())
        return;

    DWORD now = GetTickCount();
    TrayProfileStore* store = TrayProfileStore::instance();
    TrayManagedWindows* managed = TrayManagedWindows::instance();

    for (size_t i = 0; i < m_pendingTemporary.size(); )
    {
        PendingTemporary pending = m_pendingTemporary[i];

        if (now - pending.tick > PENDING_TEMPORARY_MAX_AGE_MS || !IsWindow(pending.hwnd))
        {
            ZTRACE(ZTEXT("Temporary tray request expired: hwnd=0x%p"), pending.hwnd);
            m_pendingTemporary.erase(m_pendingTemporary.begin() + i);
            continue;
        }

        if (!IsIconic(pending.hwnd))
        {
            // 还没最小化，继续等待
            ++i;
            continue;
        }

        // 已最小化：临时托管（已托管窗口只补隐藏动作，不改变常驻/临时属性）
        DWORD pid = 0;
        ZString className;
        ZString title;
        zprocess_info::getWindowInfo(pending.hwnd, &pid, &className, &title);

        ZString appNameUpper;
        if (pid && zprocess_info::getProcessExeNameUpper(pid, &appNameUpper))
        {
            ManagedWindowEntry* entry = managed->findByHwnd(pending.hwnd);

            if (entry)
            {
                if (!entry->hidden)
                {
                    ShowWindow(entry->hwnd, SW_HIDE);
                    entry->hidden = true;
                    ZTRACE(ZTEXT("Temporary tray: already managed, hidden: hwnd=0x%p"), entry->hwnd);
                    if (managed->sink())
                        managed->sink()->onManagedWindowsChanged();
                }
            }
            else
            {
                TrayProfile* profile = store->findForWindow(appNameUpper, className, title);
                if (!profile)
                    profile = store->findOrCreateForWindow(appNameUpper, className, title, false);

                if (profile)
                {
                    entry = managed->registerWindow(pending.hwnd, profile, true);
                    if (entry && !entry->hidden)
                    {
                        ShowWindow(entry->hwnd, SW_HIDE);
                        entry->hidden = true;
                        entry->temporary = true;
                        ZINFO(ZTEXT("Temporary tray applied: hwnd=0x%p app=%s profile=%s"),
                            entry->hwnd, entry->appName.c_str(), profile->name.c_str());
                    }
                }
            }
        }

        m_pendingTemporary.erase(m_pendingTemporary.begin() + i);
    }
}

void TrayWindowScanner::_pruneUnmanaged()
{
    // Profile 被删除/禁用/取消"放入托盘"的已托管窗口 → 解除托管（图标由 sink 移除）
    TrayProfileStore* store = TrayProfileStore::instance();
    TrayManagedWindows* managed = TrayManagedWindows::instance();

    std::vector<ManagedWindowEntry*> entries = managed->allEntries();
    for (size_t i = 0; i < entries.size(); ++i)
    {
        ManagedWindowEntry* entry = entries[i];
        TrayProfile* profile = store->findByName(entry->profileName);

        bool keep = false;
        if (profile && profile->enabled)
        {
            if (profile->showInTray)
                keep = true;
            else if (entry->temporary)
                keep = true;
        }

        if (!keep)
        {
            ZINFO(ZTEXT("Pruning managed window: hwnd=0x%p profile=%s (missing/disabled/unchecked)"),
                entry->hwnd, entry->profileName.c_str());
            managed->unregisterWindow(entry->hwnd, false);
        }
    }
}

void TrayWindowScanner::_applyProfileAttributes(ManagedWindowEntry* entry, const TrayProfile& profile)
{
    if (!entry || !entry->hwnd)
        return;

    HWND hwnd = entry->hwnd;

    if (profile.setAttrsOnStart)
    {
        if (profile.topmost && !entry->attrTopmostApplied)
        {
            SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
            entry->attrTopmostApplied = true;
        }
        if ((profile.layered || profile.transparency > 0) && !entry->attrLayeredApplied)
        {
            _applyLayeredStyle(hwnd, true, profile.transparency);
            entry->attrLayeredApplied = true;
            entry->attrTransparencyApplied = profile.transparency;
        }
    }

    if (profile.startMinimized && !IsIconic(hwnd) && !IsWindowVisible(hwnd))
        ShowWindow(hwnd, SW_MINIMIZE);
    else if (profile.startMaximized && !IsIconic(hwnd))
        ShowWindow(hwnd, SW_MAXIMIZE);

    // On Start: Hide Window（Options bit4）：注册后直接隐藏进托盘
    if (profile.startHidden && !entry->hidden && IsWindowVisible(hwnd))
    {
        ShowWindow(hwnd, SW_HIDE);
        entry->hidden = true;
        ZTRACE(ZTEXT("Start-hidden applied: hwnd=0x%p"), hwnd);
    }
}

void TrayWindowScanner::_applyLayeredStyle(HWND hwnd, bool enable, int transparency)
{
    if (!hwnd)
        return;

    // 与原版一致：动态取址 SetLayeredWindowAttributes，避免静态导入依赖
    typedef BOOL (WINAPI *PFN_SetLayeredWindowAttributes)(HWND, COLORREF, BYTE, DWORD);
    static PFN_SetLayeredWindowAttributes s_setLayered = NULL;
    static bool s_resolved = false;
    if (!s_resolved)
    {
        HMODULE user32 = GetModuleHandleW(ZTEXT("user32.dll"));
        if (!user32)
            user32 = LoadLibraryW(ZTEXT("user32.dll"));
        if (user32)
            s_setLayered = (PFN_SetLayeredWindowAttributes)GetProcAddress(user32, "SetLayeredWindowAttributes");
        s_resolved = true;
    }

    LONG_PTR exStyle = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    if (enable)
    {
        if (!(exStyle & WS_EX_LAYERED))
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exStyle | WS_EX_LAYERED);

        if (s_setLayered)
        {
            int t = transparency;
            if (t < 0) t = 0;
            if (t > 9) t = 9;
            // 档位 0=不透明 … 9=高度透明
            BYTE alpha = (BYTE)(255 * (10 - t) / 10);
            s_setLayered(hwnd, 0, alpha, LWA_ALPHA);
            ZTRACE(ZTEXT("Layered style applied: hwnd=0x%p transparency=%d alpha=%u"), hwnd, t, alpha);
        }
    }
    else
    {
        if ((exStyle & WS_EX_LAYERED) && s_setLayered)
        {
            s_setLayered(hwnd, 0, 255, LWA_ALPHA);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exStyle & ~WS_EX_LAYERED);
        }
    }
}

int TrayWindowScanner::_countChildWindows(HWND hwnd)
{
    // 统计全部后代窗口数量（上限 512 防深树）
    struct _Counter
    {
        static BOOL CALLBACK _cb(HWND child, LPARAM lParam)
        {
            int* count = (int*)lParam;
            (*count)++;
            return *count < 512;
        }
    };

    int count = 0;
    EnumChildWindows(hwnd, _Counter::_cb, (LPARAM)&count);
    return count;
}