#include "global_hooks.h"
#include "window_scanner.h"
#include "managed_windows.h"
#include "app_config.h"
#include "log_service.h"

// Windows 头文件里的钩子结构（避免依赖 <windowsx.h>）
#ifndef HTMINBUTTON
#define HTMINBUTTON 3
#endif

GlobalHooks* GlobalHooks::s_instance = NULL;

GlobalHooks::GlobalHooks()
    : m_mouseHook(NULL)
    , m_mouseLLHook(NULL)
    , m_destroyHook(NULL)
    , m_minimizeHook(NULL)
    , m_finderMode(false)
{
    s_instance = this;
}

void GlobalHooks::setFinderMode(bool on)
{
    m_finderMode = on;
    ZINFO(ZTEXT("Finder mode %s"), on ? "enabled" : "disabled");
}

bool GlobalHooks::initialize()
{
    // 1) 全局鼠标钩子：优先 WH_MOUSE（EXE 模块 + threadId=0）；
    //    失败则退到 WH_MOUSE_LL（底层鼠标钩子，无需 DLL，坐标自行命中测试）
    m_mouseHook = SetWindowsHookExW(WH_MOUSE, _mouseProc, GetModuleHandleW(NULL), 0);
    if (m_mouseHook)
    {
        ZINFO(ZTEXT("Global mouse hook installed (WH_MOUSE): ctrl/shift + minimize"));
    }
    else
    {
        ZWARN(ZTEXT("Global mouse hook WH_MOUSE failed: err=%u; falling back to WH_MOUSE_LL"), GetLastError());
        m_mouseLLHook = SetWindowsHookExW(WH_MOUSE_LL, _mouseLLProc, GetModuleHandleW(NULL), 0);
        if (m_mouseLLHook)
            ZINFO(ZTEXT("Global mouse hook installed (WH_MOUSE_LL): ctrl/shift + minimize"));
        else
            ZWARN(ZTEXT("Global mouse hook WH_MOUSE_LL also FAILED: err=%u"), GetLastError());
    }

    // 2) 窗口销毁事件：托管窗口被销毁时立即清理图标
    m_destroyHook = SetWinEventHook(EVENT_OBJECT_DESTROY, EVENT_OBJECT_DESTROY,
        NULL, _winEventProc, 0, 0, WINEVENT_OUTOFCONTEXT);
    if (m_destroyHook)
        ZINFO(ZTEXT("Win event hook installed (EVENT_OBJECT_DESTROY)"));
    else
        ZWARN(ZTEXT("Win event hook FAILED: err=%u"), GetLastError());

    // 3) 最小化开始事件：托管窗口最小化后立即隐藏（消除扫描周期延迟）
    m_minimizeHook = SetWinEventHook(EVENT_SYSTEM_MINIMIZESTART, EVENT_SYSTEM_MINIMIZESTART,
        NULL, _winEventProc, 0, 0, WINEVENT_OUTOFCONTEXT);
    if (m_minimizeHook)
        ZINFO(ZTEXT("Win event hook installed (EVENT_SYSTEM_MINIMIZESTART)"));
    else
        ZWARN(ZTEXT("Minimize win event hook FAILED: err=%u"), GetLastError());

    return m_mouseHook != NULL || m_mouseLLHook != NULL || m_destroyHook != NULL;
}

void GlobalHooks::shutdown()
{
    if (m_mouseHook)
    {
        UnhookWindowsHookEx(m_mouseHook);
        m_mouseHook = NULL;
        ZINFO(ZTEXT("Global mouse hook (WH_MOUSE) removed"));
    }
    if (m_mouseLLHook)
    {
        UnhookWindowsHookEx(m_mouseLLHook);
        m_mouseLLHook = NULL;
        ZINFO(ZTEXT("Global mouse hook (WH_MOUSE_LL) removed"));
    }
    if (m_destroyHook)
    {
        UnhookWinEvent(m_destroyHook);
        m_destroyHook = NULL;
        ZINFO(ZTEXT("Win event hook removed"));
    }
    if (m_minimizeHook)
    {
        UnhookWinEvent(m_minimizeHook);
        m_minimizeHook = NULL;
        ZINFO(ZTEXT("Minimize win event hook removed"));
    }
}

HWND GlobalHooks::_hitTestMinimizeButton(POINT screenPt, bool requireModifier)
{
    // 修饰键判定：选项 shiftInsteadOfCtrl 决定用 Shift 还是 Ctrl
    if (requireModifier)
    {
        bool shiftMode = TrayConfig::instance()->options().shiftInsteadOfCtrl;
        BOOL modifierDown = shiftMode
            ? (GetAsyncKeyState(VK_SHIFT) & 0x8000)
            : (GetAsyncKeyState(VK_CONTROL) & 0x8000);
        if (!modifierDown)
            return NULL;
    }

    HWND hwnd = WindowFromPoint(screenPt);
    if (!hwnd || !IsWindow(hwnd))
        return NULL;

    HWND root = GetAncestor(hwnd, GA_ROOT);
    if (!root || !IsWindow(root))
        return NULL;

    // 排除自身窗口
    DWORD pid = 0;
    GetWindowThreadProcessId(root, &pid);
    if (pid == GetCurrentProcessId())
        return NULL;

    // 命中测试：点是否在最小化按钮上
    LRESULT hit = SendMessageTimeoutW(root, WM_NCHITTEST, 0,
        MAKELPARAM(screenPt.x, screenPt.y), SMTO_ABORTIFHUNG, 60, NULL);
    if (hit == HTMINBUTTON)
        return root;

    return NULL;
}

LRESULT CALLBACK GlobalHooks::_mouseProc(int code, WPARAM wParam, LPARAM lParam)
{
    if (code >= 0)
    {
        CWPSTRUCT* cwp = (CWPSTRUCT*)lParam;
        if (cwp && cwp->hwnd && cwp->wParam == HTMINBUTTON)
        {
            if (wParam == WM_NCLBUTTONDOWN || wParam == WM_NCLBUTTONDBLCLK)
            {
                // 系统已完成命中测试（wParam==HTMINBUTTON 即最小化按钮），只需查修饰键
                bool shiftMode = TrayConfig::instance()->options().shiftInsteadOfCtrl;
                BOOL modifierDown = shiftMode
                    ? (GetAsyncKeyState(VK_SHIFT) & 0x8000)
                    : (GetAsyncKeyState(VK_CONTROL) & 0x8000);
                if (modifierDown)
                {
                    HWND target = cwp->hwnd;
                    DWORD pid = 0;
                    GetWindowThreadProcessId(target, &pid);
                    // 仅处理他人进程的顶层窗口
                    if (pid != GetCurrentProcessId() && GetAncestor(target, GA_ROOT) == target)
                    {
                        ZTRACE(ZTEXT("Minimize with modifier: hwnd=0x%p"), target);
                        TrayWindowScanner::instance()->requestTemporaryTray(target);
                    }
                }
            }
            else if (wParam == WM_NCRBUTTONUP || wParam == WM_NCRBUTTONDOWN)
            {
                // 最小化按钮右键 → 临时进托盘（无修饰键）［推定：Welcome"右键最小化按钮"用法］
                DWORD pid = 0;
                GetWindowThreadProcessId(cwp->hwnd, &pid);
                if (pid != GetCurrentProcessId() && GetAncestor(cwp->hwnd, GA_ROOT) == cwp->hwnd)
                {
                    ZTRACE(ZTEXT("Minimize button right-click: hwnd=0x%p"), cwp->hwnd);
                    TrayWindowScanner::instance()->requestTemporaryTray(cwp->hwnd);
                }
            }
        }
    }
    return CallNextHookEx(NULL, code, wParam, lParam);
}

LRESULT CALLBACK GlobalHooks::_mouseLLProc(int code, WPARAM wParam, LPARAM lParam)
{
    if (code >= 0 && (wParam == WM_LBUTTONDOWN || wParam == WM_LBUTTONDBLCLK))
    {
        MSLLHOOKSTRUCT* ms = (MSLLHOOKSTRUCT*)lParam;
        if (ms)
        {
            // Finder Tool 拾取：左键点中他人窗口 → 回调应用层
            GlobalHooks* self = s_instance;
            if (self && self->m_finderMode && self->m_finderSink)
            {
                HWND pick = WindowFromPoint(ms->pt);
                if (pick && IsWindow(pick))
                {
                    DWORD pickPid = 0;
                    GetWindowThreadProcessId(pick, &pickPid);
                    if (pickPid != GetCurrentProcessId())
                        self->m_finderSink(pick);
                }
            }

            HWND target = _hitTestMinimizeButton(ms->pt, true);
            if (target)
            {
                ZTRACE(ZTEXT("Minimize with modifier (LL): hwnd=0x%p"), target);
                TrayWindowScanner::instance()->requestTemporaryTray(target);
            }
        }
    }
    else if (code >= 0 && wParam == WM_RBUTTONUP)
    {
        MSLLHOOKSTRUCT* ms = (MSLLHOOKSTRUCT*)lParam;
        if (ms)
        {
            // 最小化按钮右键 → 临时进托盘（无修饰键）
            HWND target = _hitTestMinimizeButton(ms->pt, false);
            if (target)
            {
                ZTRACE(ZTEXT("Minimize button right-click (LL): hwnd=0x%p"), target);
                TrayWindowScanner::instance()->requestTemporaryTray(target);
            }
        }
    }
    return CallNextHookEx(NULL, code, wParam, lParam);
}

void CALLBACK GlobalHooks::_winEventProc(HWINEVENTHOOK hook, DWORD event, HWND hwnd,
    LONG idObject, LONG idChild, DWORD idEventThread, DWORD dwmsEventTime)
{
    UNREFERENCED_PARAMETER(hook);
    UNREFERENCED_PARAMETER(idObject);
    UNREFERENCED_PARAMETER(idChild);
    UNREFERENCED_PARAMETER(idEventThread);
    UNREFERENCED_PARAMETER(dwmsEventTime);

    if (event == EVENT_OBJECT_DESTROY && hwnd && IsWindow(hwnd))
    {
        TrayManagedWindows::instance()->onWindowDestroyed(hwnd);
    }
    else if (event == EVENT_SYSTEM_MINIMIZESTART && hwnd && IsWindow(hwnd))
    {
        TrayWindowScanner::instance()->syncNow(hwnd);
    }
}