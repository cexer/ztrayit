#pragma once

// 单实例保障：命名互斥体 + 主窗口类名查找。
// 第二个实例启动时 tryAcquire 返回 false，并尽力激活已有实例的主窗口。

#include "base_utils.h"

class ZSingleInstance
{
public:
    // 尝试抢占单实例锁。
    // mutexName：互斥体名（如 L"Local\\TrayItSingleInstance"）
    // windowClassName：已有实例主窗口类名，失败时用于查找并激活
    // 返回 true = 本实例是第一个；false = 已有实例（已尝试激活它）
    bool tryAcquire(const ZString& mutexName, const ZString& windowClassName);

    // 激活已有实例主窗口（恢复+置前）；找不到窗口返回 false
    static bool activateExisting(const ZString& windowClassName);

    void release();

    bool owned() const { return m_hMutex != NULL; }

protected:
    ZString m_mutexName;
    HANDLE m_hMutex;
};