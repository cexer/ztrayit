#include "managed_windows.h"
#include "process_info.h"
#include "log_service.h"

#include <Objbase.h>

static TrayManagedWindows* s_managedWindows = NULL;

TrayManagedWindows* TrayManagedWindows::instance()
{
    if (!s_managedWindows)
        s_managedWindows = new TrayManagedWindows();
    return s_managedWindows;
}

void TrayManagedWindows::finalizeInstance()
{
    if (s_managedWindows)
    {
        delete s_managedWindows;
        s_managedWindows = NULL;
    }
}

TrayManagedWindows::TrayManagedWindows()
{
    m_sink = NULL;
    m_nextGuidSeed = 0;
}

TrayManagedWindows::~TrayManagedWindows()
{
    for (size_t i = 0; i < m_entries.size(); ++i)
    {
        ManagedWindowEntry* entry = m_entries[i];
        if (entry->icon)
            DestroyIcon(entry->icon);
        delete entry;
    }
    m_entries.clear();
}

void TrayManagedWindows::setSink(IManagedWindowsSink* sink)
{
    m_sink = sink;
}

ManagedWindowEntry* TrayManagedWindows::findByHwnd(HWND hwnd)
{
    for (size_t i = 0; i < m_entries.size(); ++i)
    {
        if (m_entries[i]->hwnd == hwnd)
            return m_entries[i];
    }
    return NULL;
}

std::vector<ManagedWindowEntry*> TrayManagedWindows::findByApp(const ZString& appNameUpper)
{
    std::vector<ManagedWindowEntry*> result;
    for (size_t i = 0; i < m_entries.size(); ++i)
    {
        if (m_entries[i]->appName == appNameUpper)
            result.push_back(m_entries[i]);
    }
    return result;
}

std::vector<ManagedWindowEntry*> TrayManagedWindows::findByProfile(const ZString& profileName)
{
    std::vector<ManagedWindowEntry*> result;
    for (size_t i = 0; i < m_entries.size(); ++i)
    {
        if (m_entries[i]->profileName == profileName)
            result.push_back(m_entries[i]);
    }
    return result;
}

std::vector<ManagedWindowEntry*> TrayManagedWindows::allEntries()
{
    return m_entries;
}

ManagedWindowEntry* TrayManagedWindows::_createEntry()
{
    ManagedWindowEntry* entry = new ManagedWindowEntry();

    // 每窗口唯一 GUID（修复原版按进程路径缓存 GUID 导致的图标互踩）
    GUID guid = { 0 };
    if (SUCCEEDED(CoCreateGuid(&guid)))
    {
        ZChar guidText[64] = { 0 };
        if (StringFromGUID2(guid, guidText, 63) > 0)
            entry->iconGuid = guidText;
    }
    if (entry->iconGuid.empty())
    {
        // GUID 服务异常时退化为句柄派生的伪 GUID，保证键唯一
        entry->iconGuid = zbase_utils::format1024(ZTEXT("{00000000-0000-0000-0000-%08X%08X}"),
            (unsigned)m_nextGuidSeed++, (unsigned)GetCurrentThreadId());
    }

    m_entries.push_back(entry);
    return entry;
}

ManagedWindowEntry* TrayManagedWindows::registerWindow(HWND hwnd, TrayProfile* profile, bool temporary)
{
    if (!hwnd || !profile)
        return NULL;

    ManagedWindowEntry* existing = findByHwnd(hwnd);
    if (existing)
    {
        // 已托管：更新关联（可能用户换了 Profile 或从临时转常驻）
        existing->profileName = profile->name;
        existing->temporary = temporary;
        if (m_sink)
            m_sink->onManagedWindowsChanged();
        ZTRACE(ZTEXT("managed window already registered: hwnd=0x%p profile=%s"), hwnd, profile->name.c_str());
        return existing;
    }

    ManagedWindowEntry* entry = _createEntry();
    entry->hwnd = hwnd;
    entry->profileName = profile->name;
    entry->temporary = temporary;

    DWORD pid = 0;
    ZString className;
    ZString title;
    zprocess_info::getWindowInfo(hwnd, &pid, &className, &title);
    entry->processId = pid;
    entry->className = className;
    entry->title = title;

    ZString appNameUpper;
    if (pid && zprocess_info::getProcessExeNameUpper(pid, &appNameUpper))
        entry->appName = appNameUpper;

    // 缓存窗口图标（大图标优先）
    entry->icon = zprocess_info::getWindowIconLarge(hwnd);

    ZINFO(ZTEXT("managed window registered: hwnd=0x%p pid=%u app=%s profile=%s temporary=%d guid=%s"),
        hwnd, pid, entry->appName.c_str(), profile->name.c_str(), temporary ? 1 : 0, entry->iconGuid.c_str());

    if (m_sink)
        m_sink->onManagedWindowAdded(entry);

    return entry;
}

void TrayManagedWindows::_removeEntryAt(size_t index, bool byUser)
{
    ManagedWindowEntry* entry = m_entries[index];
    if (m_sink)
        m_sink->onManagedWindowRemoving(entry, byUser);

    m_entries.erase(m_entries.begin() + index);

    ZINFO(ZTEXT("managed window removed: hwnd=0x%p app=%s profile=%s byUser=%d"),
        entry->hwnd, entry->appName.c_str(), entry->profileName.c_str(), byUser ? 1 : 0);

    if (entry->icon)
        DestroyIcon(entry->icon);
    delete entry;
}

bool TrayManagedWindows::unregisterWindow(HWND hwnd, bool byUser)
{
    for (size_t i = 0; i < m_entries.size(); ++i)
    {
        if (m_entries[i]->hwnd == hwnd)
        {
            _removeEntryAt(i, byUser);
            return true;
        }
    }
    return false;
}

int TrayManagedWindows::cleanupDeadWindows()
{
    int removed = 0;
    for (size_t i = 0; i < m_entries.size(); )
    {
        ManagedWindowEntry* entry = m_entries[i];
        if (!entry->hwnd || !IsWindow(entry->hwnd))
        {
            _removeEntryAt(i, false);
            removed++;
        }
        else
        {
            ++i;
        }
    }
    if (removed > 0 && m_sink)
        m_sink->onManagedWindowsChanged();
    return removed;
}

bool TrayManagedWindows::onWindowDestroyed(HWND hwnd)
{
    for (size_t i = 0; i < m_entries.size(); ++i)
    {
        if (m_entries[i]->hwnd == hwnd)
        {
            // 窗口已销毁：立即清理（修复原版僵尸图标——不等下一轮扫描）
            _removeEntryAt(i, false);
            if (m_sink)
                m_sink->onManagedWindowsChanged();
            return true;
        }
    }
    return false;
}

bool TrayManagedWindows::syncWindowTitle(HWND hwnd, const ZString& title)
{
    ManagedWindowEntry* entry = findByHwnd(hwnd);
    if (!entry)
        return false;
    if (entry->title == title)
        return false;

    entry->title = title;
    ZTRACE(ZTEXT("managed window title changed: hwnd=0x%p title=%s"), hwnd, title.c_str());
    if (m_sink)
        m_sink->onManagedWindowsChanged();
    return true;
}

void TrayManagedWindows::clearAll(bool byUser)
{
    for (size_t i = 0; i < m_entries.size(); )
        _removeEntryAt(i, byUser);
}