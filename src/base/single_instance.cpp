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
        ZINFO(ZTEXT("Another instance already running, activating its window (class=%s)"), windowClassName.c_str());
        activateExisting(windowClassName);
        return false;
    }

    ZINFO(ZTEXT("Single instance acquired: %s"), mutexName.c_str());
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
        ZWARN(ZTEXT("Existing instance window not found (class=%s)"), windowClassName.c_str());
        return false;
    }

    // 目标类是消息窗（顶层不可见）：不能对它 ShowWindow/置前（0 尺寸窗会露脸），
    // 投 WM_APP+12 由应用层自己显示主窗口
    ZINFO(ZTEXT("Activating existing instance window (hwnd=0x%p, post WM_APP+12)"), hwnd);
    PostMessageW(hwnd, WM_APP + 12, 0, 0);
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