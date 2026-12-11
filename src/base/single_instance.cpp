#include "single_instance.h"
#include "log_service.h"

bool ZSingleInstance::tryAcquire(const ZString& mutexName, const ZString& windowClassName)
{
    m_mutexName = mutexName;
    m_hMutex = CreateMutexW(NULL, FALSE, mutexName.c_str());
    if (!m_hMutex)
    {
        ZERROR(ZTEXT("CreateMutex(%s) failed, error=%u"), mutexName.c_str(), GetLastError());
        // 创建失败时不阻塞启动，按第一实例处理
        return true;
    }

    DWORD err = GetLastError();
    if (err == ERROR_ALREADY_EXISTS)
    {
        ZINFO(ZTEXT("another instance already running, activating its window (class=%s)"), windowClassName.c_str());
        activateExisting(windowClassName);
        return false;
    }

    ZINFO(ZTEXT("single instance acquired: %s"), mutexName.c_str());
    return true;
}

bool ZSingleInstance::activateExisting(const ZString& windowClassName)
{
    HWND hwnd = FindWindowW(windowClassName.c_str(), NULL);
    if (!hwnd)
        // 消息窗口（HWND_MESSAGE 父）不在顶层查找范围，单独枚举
        hwnd = FindWindowExW(HWND_MESSAGE, NULL, windowClassName.c_str(), NULL);
    if (!hwnd || !IsWindow(hwnd))
    {
        ZWARN(ZTEXT("existing instance window not found (class=%s)"), windowClassName.c_str());
        return false;
    }

    // 消息窗口无法直接 show/置前：发自定义消息由应用层显示主窗口
    //（trayit 约定 WM_APP+12 = 显示主窗口；普通顶层窗口收到该消息时
    //  DefWindowProc 会忽略，无副作用）
    ZINFO(ZTEXT("activating existing instance window (hwnd=0x%p, post WM_APP+12)"), hwnd);
    PostMessageW(hwnd, WM_APP + 12, 0, 0);

    if (GetParent(hwnd) == HWND_MESSAGE)
        return true;

    // 已有实例可能把主窗口最小化/隐藏进了托盘，这里恢复并置前
    WINDOWPLACEMENT wp = { 0 };
    wp.length = sizeof(wp);
    if (GetWindowPlacement(hwnd, &wp) && wp.showCmd == SW_SHOWMINIMIZED)
        ShowWindow(hwnd, SW_RESTORE);
    else
        ShowWindow(hwnd, SW_SHOWNORMAL);

    SetForegroundWindow(hwnd);
    SetWindowPos(hwnd, HWND_TOP, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW);
    return true;
}

void ZSingleInstance::release()
{
    if (m_hMutex)
    {
        ReleaseMutex(m_hMutex);
        CloseHandle(m_hMutex);
        m_hMutex = NULL;
    }
}