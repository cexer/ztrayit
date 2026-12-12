#pragma once

// 托盘图标管理：Shell_NotifyIconW 封装 + 槽位表 + 消息路由。
// 修复原版僵尸图标问题：删除按槽位 uID 直接 NIM_DELETE，不再依赖 GUID/路径反查。
//
// iconKey 约定：
//   L"self"                trayit 自身图标
//   L"group:<APPNAME>"     分组图标（分组模式，每应用一个）
//   L"win:<hwnd十进制>"     单窗口图标（非分组模式）

#include "base_utils.h"

#include <vector>
#include <functional>

class TrayIconManager
{
public:
    // 托盘图标事件（把原始鼠标消息归一化）
    enum TrayEvent
    {
        TRAY_EVENT_NONE = 0,
        TRAY_EVENT_CLICK,          // 左键单击/双击都先发 CLICK，双击再发 DOUBLE_CLICK
        TRAY_EVENT_DOUBLE_CLICK,
        TRAY_EVENT_RIGHT_CLICK,    // 右键按下/抬起
        TRAY_EVENT_HOVER_BEGIN     // 鼠标进入图标区域
    };

    typedef std::function<void (const ZString& iconKey, TrayEvent event)> ZTrayEventSink;

    TrayIconManager();

    // 初始化：callbackWindow 接收托盘回调消息（wParam=槽位uID，lParam=鼠标消息）
    bool initialize(HWND callbackWindow, UINT callbackMessage, const ZTrayEventSink& sink);
    // 退出：删除全部图标
    void shutdown();

    bool hasIcon(const ZString& iconKey) const;
    // 添加或更新图标；icon 为 NULL 时用 Shell 默认图标；tooltip 截断到 127 字符
    bool addOrUpdateIcon(const ZString& iconKey, HICON icon, const ZString& tooltip);
    void updateTooltip(const ZString& iconKey, const ZString& tooltip);
    void updateIconImage(const ZString& iconKey, HICON icon);
    // Shell Icons 清理：NIS_HIDDEN 显示/隐藏单个图标（原版 sub_40C1EA 语义）
    void setIconHidden(const ZString& iconKey, bool hidden);
    // 可靠删除（修复僵尸图标的核心：按 uID 直接 NIM_DELETE）
    void removeIcon(const ZString& iconKey);
    void removeAllIcons();

    // 任务栏重建（TaskbarCreated）后全量重加图标
    void rebuildAllIcons();

    // 窗口过程转发托盘回调消息
    void onCallbackMessage(WPARAM wParam, LPARAM lParam);

    ZString iconKeyOfSlot(UINT slotId) const;
    UINT slotIdOfIconKey(const ZString& iconKey) const;
    size_t iconCount() const { return m_slots.size(); }
    // 诊断：shell 回调到达计数与最近一次 tick
    UINT cbCount() const { return m_cbCount; }
    DWORD lastCbTick() const { return m_lastCbTick; }
    // 供 UI 枚举：第 index 个槽位的 key/tooltip/hidden
    bool getSlotInfo(size_t index, ZString* key, ZString* tooltip, bool* hidden) const;
    HWND callbackWindow() const { return m_callbackWindow; }
    void setCallbackWindow(HWND hwnd) { m_callbackWindow = hwnd; }

protected:
    struct Slot
    {
        UINT id;
        ZString key;
        HICON icon;       // 借用不持有
        ZString tooltip;
        bool hovering;
        bool hidden;      // NIS_HIDDEN：Shell Icons 清理置位
    };

    Slot* _findSlotByKey(const ZString& iconKey);
    Slot* _findSlotById(UINT slotId);
    Slot* _allocSlot(const ZString& iconKey);
    bool _shellAdd(Slot* slot);
    bool _shellModify(Slot* slot);
    bool _shellDelete(Slot* slot);
    TrayEvent _normalizeEvent(LPARAM lParam, Slot* slot);

    HWND m_callbackWindow;
    UINT m_callbackMessage;
    ZTrayEventSink m_sink;
    std::vector<Slot*> m_slots;
    UINT m_nextSlotId;
    bool m_initialized;
    UINT m_cbCount;
    DWORD m_lastCbTick;
};