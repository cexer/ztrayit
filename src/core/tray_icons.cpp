#include "tray_icons.h"
#include "log_service.h"

#include <shellapi.h>
#include <algorithm>

TrayIconManager::TrayIconManager()
    : m_callbackWindow(NULL)
    , m_callbackMessage(0)
    , m_nextSlotId(1)
    , m_initialized(false)
    , m_cbCount(0)
    , m_lastCbTick(0)
{
}

bool TrayIconManager::initialize(HWND callbackWindow, UINT callbackMessage, const ZTrayEventSink& sink)
{
    if (m_initialized)
        return true;

    m_callbackWindow = callbackWindow;
    m_callbackMessage = callbackMessage;
    m_sink = sink;
    m_nextSlotId = 1;
    m_initialized = true;

    ZINFO(ZTEXT("Tray icon manager initialized: callbackWnd=0x%p msg=0x%04X"), callbackWindow, callbackMessage);
    return true;
}

void TrayIconManager::shutdown()
{
    removeAllIcons();
    m_initialized = false;
    ZINFO(ZTEXT("Tray icon manager shutdown"));
}

TrayIconManager::Slot* TrayIconManager::_findSlotByKey(const ZString& iconKey)
{
    for (size_t i = 0; i < m_slots.size(); ++i)
    {
        if (m_slots[i]->key == iconKey)
            return m_slots[i];
    }
    return NULL;
}

TrayIconManager::Slot* TrayIconManager::_findSlotById(UINT slotId)
{
    for (size_t i = 0; i < m_slots.size(); ++i)
    {
        if (m_slots[i]->id == slotId)
            return m_slots[i];
    }
    return NULL;
}

TrayIconManager::Slot* TrayIconManager::_allocSlot(const ZString& iconKey)
{
    Slot* slot = new Slot();
    slot->id = m_nextSlotId++;
    slot->key = iconKey;
    slot->icon = NULL;
    slot->hovering = false;
    slot->hidden = false;
    m_slots.push_back(slot);
    return slot;
}

bool TrayIconManager::hasIcon(const ZString& iconKey) const
{
    return const_cast<TrayIconManager*>(this)->_findSlotByKey(iconKey) != NULL;
}

bool TrayIconManager::_shellAdd(Slot* slot)
{
    NOTIFYICONDATAW nid = { 0 };
    nid.cbSize = sizeof(nid);
    nid.hWnd = m_callbackWindow;
    nid.uID = slot->id;
    nid.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
    nid.uCallbackMessage = m_callbackMessage;
    nid.hIcon = slot->icon ? slot->icon : NULL;
    wcsncpy(nid.szTip, slot->tooltip.c_str(), 127);
    nid.szTip[127] = 0;
    // NIF_STATE 始终携带：NIM_MODIFY 不带 NIF_STATE 时 NIS_HIDDEN 不会清除
    nid.uFlags |= NIF_STATE;
    nid.dwStateMask = NIS_HIDDEN;
    nid.dwState = slot->hidden ? NIS_HIDDEN : 0;

    BOOL ok = Shell_NotifyIconW(NIM_ADD, &nid);
    ZTRACE(ZTEXT("Tray NIM_ADD key=%s uID=%u ok=%d err=%u"),
        slot->key.c_str(), slot->id, ok ? 1 : 0, ok ? 0 : GetLastError());
    return ok != FALSE;
}

bool TrayIconManager::_shellModify(Slot* slot)
{
    NOTIFYICONDATAW nid = { 0 };
    nid.cbSize = sizeof(nid);
    nid.hWnd = m_callbackWindow;
    nid.uID = slot->id;
    nid.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP;
    nid.uCallbackMessage = m_callbackMessage;
    nid.hIcon = slot->icon ? slot->icon : NULL;
    wcsncpy(nid.szTip, slot->tooltip.c_str(), 127);
    nid.szTip[127] = 0;
    nid.uFlags |= NIF_STATE;
    nid.dwStateMask = NIS_HIDDEN;
    nid.dwState = slot->hidden ? NIS_HIDDEN : 0;

    BOOL ok = Shell_NotifyIconW(NIM_MODIFY, &nid);
    ZTRACE(ZTEXT("Tray NIM_MODIFY key=%s uID=%u ok=%d"), slot->key.c_str(), slot->id, ok ? 1 : 0);
    return ok != FALSE;
}

bool TrayIconManager::_shellDelete(Slot* slot)
{
    NOTIFYICONDATAW nid = { 0 };
    nid.cbSize = sizeof(nid);
    nid.hWnd = m_callbackWindow;
    nid.uID = slot->id;
    nid.uFlags = NIF_MESSAGE;
    nid.uCallbackMessage = m_callbackMessage;

    BOOL ok = Shell_NotifyIconW(NIM_DELETE, &nid);
    ZTRACE(ZTEXT("Tray NIM_DELETE key=%s uID=%u ok=%d"), slot->key.c_str(), slot->id, ok ? 1 : 0);
    return ok != FALSE;
}

bool TrayIconManager::addOrUpdateIcon(const ZString& iconKey, HICON icon, const ZString& tooltip)
{
    if (!m_initialized || iconKey.empty())
        return false;

    Slot* slot = _findSlotByKey(iconKey);
    bool created = false;
    if (!slot)
    {
        slot = _allocSlot(iconKey);
        created = true;
    }

    slot->icon = icon;
    slot->tooltip = tooltip;
    if (slot->tooltip.size() > 127)
        slot->tooltip.resize(127);

    bool ok = created ? _shellAdd(slot) : _shellModify(slot);
    if (ok)
    {
        ZINFO_IF(!created, ZTEXT("Tray icon updated: key=%s uID=%u"), iconKey.c_str(), slot->id);
        if (created)
            ZINFO(ZTEXT("Tray icon added: key=%s uID=%u tooltip=%s"), iconKey.c_str(), slot->id, slot->tooltip.c_str());
    }
    else if (created)
    {
        // 添加失败：释放槽位，避免留下幽灵记录
        m_slots.erase(std::find(m_slots.begin(), m_slots.end(), slot));
        delete slot;
        ZERROR(ZTEXT("Tray icon add failed: key=%s"), iconKey.c_str());
    }
    return ok;
}

void TrayIconManager::updateTooltip(const ZString& iconKey, const ZString& tooltip)
{
    Slot* slot = _findSlotByKey(iconKey);
    if (!slot)
        return;

    ZString clamped = tooltip;
    if (clamped.size() > 127)
        clamped.resize(127);
    if (slot->tooltip == clamped)
        return;

    slot->tooltip = clamped;
    _shellModify(slot);
}

void TrayIconManager::updateIconImage(const ZString& iconKey, HICON icon)
{
    Slot* slot = _findSlotByKey(iconKey);
    if (!slot)
        return;
    slot->icon = icon;
    _shellModify(slot);
}

void TrayIconManager::setIconHidden(const ZString& iconKey, bool hidden)
{
    Slot* slot = _findSlotByKey(iconKey);
    if (!slot || slot->hidden == hidden)
        return;
    slot->hidden = hidden;
    _shellModify(slot);
    ZINFO(ZTEXT("Tray icon hidden state: key=%s hidden=%d"), iconKey.c_str(), hidden ? 1 : 0);
}

bool TrayIconManager::getSlotInfo(size_t index, ZString* key, ZString* tooltip, bool* hidden) const
{
    if (index >= m_slots.size())
        return false;
    const Slot* slot = m_slots[index];
    if (key)
        *key = slot->key;
    if (tooltip)
        *tooltip = slot->tooltip;
    if (hidden)
        *hidden = slot->hidden;
    return true;
}

void TrayIconManager::removeIcon(const ZString& iconKey)
{
    Slot* slot = _findSlotByKey(iconKey);
    if (!slot)
        return;

    _shellDelete(slot);
    for (size_t i = 0; i < m_slots.size(); ++i)
    {
        if (m_slots[i] == slot)
        {
            m_slots.erase(m_slots.begin() + i);
            break;
        }
    }
    delete slot;
    ZINFO(ZTEXT("Tray icon removed: key=%s"), iconKey.c_str());
}

void TrayIconManager::removeAllIcons()
{
    for (size_t i = 0; i < m_slots.size(); ++i)
    {
        _shellDelete(m_slots[i]);
        delete m_slots[i];
    }
    m_slots.clear();
}

void TrayIconManager::rebuildAllIcons()
{
    // 任务栏重建后所有图标丢失：先删（清掉 shell 残留槽位/合成广播场景）再全量重加
    int okCount = 0;
    for (size_t i = 0; i < m_slots.size(); ++i)
    {
        _shellDelete(m_slots[i]);
        if (_shellAdd(m_slots[i]))
            okCount++;
    }
    ZINFO(ZTEXT("Tray icons rebuilt after taskbar recreation: %d/%d"), okCount, (int)m_slots.size());
}

TrayIconManager::TrayEvent TrayIconManager::_normalizeEvent(LPARAM lParam, Slot* slot)
{
    // Shell_NotifyIcon 回调的 lParam 是标准鼠标消息码
    switch (lParam)
    {
    case WM_LBUTTONDBLCLK:
        return TRAY_EVENT_DOUBLE_CLICK;
    case WM_LBUTTONUP:
        if (slot)
            slot->hovering = false;
        return TRAY_EVENT_CLICK;
    case WM_RBUTTONUP:
    case WM_RBUTTONDOWN:
        if (slot)
            slot->hovering = false;
        return TRAY_EVENT_RIGHT_CLICK;
    case WM_MOUSEMOVE:
        if (slot && !slot->hovering)
        {
            slot->hovering = true;
            return TRAY_EVENT_HOVER_BEGIN;
        }
        return TRAY_EVENT_NONE;
    default:
        return TRAY_EVENT_NONE;
    }
}

void TrayIconManager::onCallbackMessage(WPARAM wParam, LPARAM lParam)
{
    m_cbCount++;
    m_lastCbTick = GetTickCount();
    ZTRACE(ZTEXT("Tray cb entry: wParam=%u lParam=%u"), (UINT)wParam, (UINT)lParam);
    Slot* slot = _findSlotById((UINT)wParam);
    if (!slot)
    {
        ZWARN(ZTEXT("Tray callback for unknown slot uID=%u"), (UINT)wParam);
        return;
    }

    TrayEvent event = _normalizeEvent(lParam, slot);
    if (event == TRAY_EVENT_NONE)
        return;

    ZTRACE(ZTEXT("Tray event: key=%s uID=%u event=%d lParam=0x%llX"),
        slot->key.c_str(), slot->id, (int)event, (unsigned long long)lParam);

    if (m_sink)
        m_sink(slot->key, event);
}

ZString TrayIconManager::iconKeyOfSlot(UINT slotId) const
{
    Slot* slot = const_cast<TrayIconManager*>(this)->_findSlotById(slotId);
    return slot ? slot->key : ZString();
}

UINT TrayIconManager::slotIdOfIconKey(const ZString& iconKey) const
{
    Slot* slot = const_cast<TrayIconManager*>(this)->_findSlotByKey(iconKey);
    return slot ? slot->id : 0;
}