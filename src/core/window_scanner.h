#pragma once

// 窗口扫描器：周期性枚举顶层窗口 → 匹配 Profile → 注册/同步/清理托管窗口。
// 对应原版 TrayIt_BackgroundScan + 清理逻辑，改进点：
// - 进程路径 64 位安全（zprocess_info）
// - 死窗口即时清理由 WinEventHook 触发（global_hooks），扫描兜底
// - 临时进托盘请求队列（Ctrl/Shift+最小化，由 global_hooks 投递）

#include "base_utils.h"
#include "managed_windows.h"

#include <vector>

class TrayWindowScanner
{
public:
    static TrayWindowScanner* instance();
    static void finalizeInstance();

    // 立即执行一轮完整扫描（主线程调用）
    void scanNow();

    // 扫描间隔（毫秒），应用层从配置同步
    void setScanIntervalMs(int ms);
    int scanIntervalMs() const { return m_scanIntervalMs; }

    // 全局钩子投递：用户在hwnd上按Ctrl/Shift点了最小化按钮，等待其进入最小化状态
    void requestTemporaryTray(HWND hwnd);
    // 立即同步单个托管窗口（最小化事件驱动，绕开扫描周期延迟）
    bool syncNow(HWND hwnd);
    // 立即按 Profile 匹配登记单个窗口（活动窗口列表"放入托盘"用）
    bool discoverNow(HWND hwnd);
    size_t pendingTemporaryCount() const { return m_pendingTemporary.size(); }

protected:
    TrayWindowScanner();
    ~TrayWindowScanner();

    struct PendingTemporary
    {
        HWND hwnd;
        DWORD tick;
    };

    struct _EnumContext
    {
        TrayWindowScanner* scanner;
        std::map<DWORD, ZString>* appNameCache;
        int scannedCount;
        int discoveredCount;
    };

    // EnumWindows 静态转发（静态成员可访问本类 protected 方法）
    static bool _enumForwarder(HWND hwnd, LPARAM lParam);

    void _scanPass();
    bool _handleDiscoveredWindow(HWND hwnd, std::map<DWORD, ZString>& appNameCache);
    bool _syncManagedEntry(ManagedWindowEntry* entry, const TrayProfile* profile);
    void _processPendingTemporary();
    void _pruneUnmanaged();

    // 应用 Profile 窗口属性（topmost/layered/transparency/startMinimized）
    void _applyProfileAttributes(ManagedWindowEntry* entry, const TrayProfile& profile);
    static void _applyLayeredStyle(HWND hwnd, bool enable, int transparency);
    static int _countChildWindows(HWND hwnd);

    int m_scanIntervalMs;
    std::vector<PendingTemporary> m_pendingTemporary;
    static const DWORD PENDING_TEMPORARY_MAX_AGE_MS = 8000;
};