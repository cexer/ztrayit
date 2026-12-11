#pragma once

// 托管窗口注册表：记录所有被 trayit 接管（进托盘）的窗口及其状态。
// 对应原版 g_ManagedWindows 数组，改进点：
// - 每个窗口持有唯一 GUID（不再按进程路径共享，修复同进程多窗口图标互踩）
// - 显式事件回调（sink），由应用层编排托盘图标/UI 副作用，本模块保持纯数据+通知

#include "base_utils.h"
#include "profiles.h"

#include <vector>
#include <functional>

struct ManagedWindowEntry
{
    HWND hwnd;
    DWORD processId;
    ZString appName;        // exe 文件名（大写）
    ZString title;          // 最近一次标题（tooltip/列表用）
    ZString className;
    ZString profileName;    // 关联 Profile 名
    ZString iconGuid;       // 本窗口唯一 GUID 字符串
    HICON icon;             // 缓存图标（entry 持有，移除时销毁）

    bool hidden;            // 当前已隐藏进托盘
    bool temporary;         // 临时进托盘（Ctrl+最小化触发；恢复即解除托管）
    bool iconAdded;         // 托盘图标已添加
    bool iconPending;       // 图标待添加（仅最小化显示模式下等最小化事件）

    // 已应用的窗口属性（用于校验/还原）
    bool attrTopmostApplied;
    bool attrLayeredApplied;
    int  attrTransparencyApplied;

    ManagedWindowEntry()
    {
        reset();
    }

    void reset()
    {
        hwnd = NULL;
        processId = 0;
        icon = NULL;
        hidden = false;
        temporary = false;
        iconAdded = false;
        iconPending = false;
        attrTopmostApplied = false;
        attrLayeredApplied = false;
        attrTransparencyApplied = 0;
    }
};

// 托管窗口事件接收者（应用层实现）
class IManagedWindowsSink
{
public:
    virtual ~IManagedWindowsSink() {}

    // 新窗口注册完成：应用层据此添加托盘图标/应用窗口属性/刷新 UI
    virtual void onManagedWindowAdded(ManagedWindowEntry* entry) = 0;
    // 窗口即将移除：byUser=true 用户主动解除，false 窗口销毁/清理
    virtual void onManagedWindowRemoving(ManagedWindowEntry* entry, bool byUser) = 0;
    // 任意状态变化（标题更新/隐藏状态变化）：应用层刷新 UI/tooltip
    virtual void onManagedWindowsChanged() = 0;
};

class TrayManagedWindows
{
public:
    static TrayManagedWindows* instance();
    static void finalizeInstance();

    void setSink(IManagedWindowsSink* sink);
    IManagedWindowsSink* sink() const { return m_sink; }

    ManagedWindowEntry* findByHwnd(HWND hwnd);
    std::vector<ManagedWindowEntry*> findByApp(const ZString& appNameUpper);
    std::vector<ManagedWindowEntry*> findByProfile(const ZString& profileName);
    std::vector<ManagedWindowEntry*> allEntries();
    size_t count() const { return m_entries.size(); }

    // 注册新托管窗口；profile 必须非空；temporary=true 表示 Ctrl+最小化临时托管
    ManagedWindowEntry* registerWindow(HWND hwnd, TrayProfile* profile, bool temporary);

    // 解除托管：销毁缓存图标并通知 sink；窗口已死时跳过 IsWindow 检查
    bool unregisterWindow(HWND hwnd, bool byUser);

    // 清理死窗口（IsWindow 失败即移除），返回清理数量
    int cleanupDeadWindows();

    // WinEventHook EVENT_OBJECT_DESTROY 回调入口：托管则立即清理，返回是否托管过
    bool onWindowDestroyed(HWND hwnd);

    // 标题同步：窗口标题变化时更新 entry（返回是否变化）
    bool syncWindowTitle(HWND hwnd, const ZString& title);

    void clearAll(bool byUser);

protected:
    TrayManagedWindows();
    ~TrayManagedWindows();

    ManagedWindowEntry* _createEntry();
    void _removeEntryAt(size_t index, bool byUser);

    IManagedWindowsSink* m_sink;
    std::vector<ManagedWindowEntry*> m_entries;
    UINT m_nextGuidSeed;
};