#include "profiles.h"
#include "pattern_match.h"
#include "log_service.h"
#include "xml_utils.h"
#include <Objbase.h>
#include <cwctype>

static TrayProfileStore* s_profileStore = NULL;

TrayProfileStore* TrayProfileStore::instance()
{
    if (!s_profileStore)
        s_profileStore = new TrayProfileStore();
    return s_profileStore;
}

void TrayProfileStore::finalizeInstance()
{
    if (s_profileStore)
    {
        s_profileStore->saveIfDirty();
        delete s_profileStore;
        s_profileStore = NULL;
    }
}

TrayProfileStore::TrayProfileStore()
{
    m_dirty = false;
}

TrayProfileStore::~TrayProfileStore()
{
}

bool TrayProfile::matchesWindow(const ZString& className, const ZString& title) const
{
    // 匹配开关（Options bit0/bit3）：关闭时对应模式不参与过滤
    bool classOk = !classMatchEnabled || zpattern::matchClass(className, classPattern);
    bool titleOk = !titleMatchEnabled || zpattern::matchTitle(title, titlePattern);
    return classOk && titleOk;
}

// ---------------------------------------------------------------------------
// 加载/保存
// ---------------------------------------------------------------------------

bool TrayProfileStore::load(const ZString& path)
{
    m_storePath = path;
    m_profiles.clear();

    if (!zbase_utils::pathExists(path))
    {
        ZINFO(ZTEXT("Profiles file '%s' not found, start empty"), path.c_str());
        return true;
    }

    ZXmlDocument doc;
    pugi::xml_parse_result parseResult = doc.load_file(path.c_str());
    if (!parseResult)
    {
        ZERROR(ZTEXT("Profiles file '%s' parse failed: %s"), path.c_str(), parseResult.description());
        return false;
    }

    ZXmlNode rootNode = doc.child(ZTEXT("Profiles"));
    if (!rootNode)
    {
        ZWARN(ZTEXT("Profiles file '%s' has no Profiles root"), path.c_str());
        return true;
    }

    int loaded = 0;
    for (ZXmlNode node = rootNode.first_child(); node; node = node.next_sibling())
    {
        if (ZString(node.name()) != ZTEXT("Profile"))
            continue;
        TrayProfile profile;
        if (_readProfileFromXml(node, &profile))
        {
            m_profiles.push_back(profile);
            loaded++;
        }
    }

    m_dirty = false;
    ZINFO(ZTEXT("Profiles loaded from '%s': %d"), path.c_str(), loaded);
    return true;
}

bool TrayProfileStore::_readProfileFromXml(ZXmlNode node, TrayProfile* profile) const
{
    if (!profile)
        return false;

    ZXmlAttribute nameAttr = node.attribute(ZTEXT("name"));
    const ZChar* name = nameAttr.as_string();
    if (!name || !*name)
        return false;

    profile->name = name;
    profile->appName = node.attribute(ZTEXT("app")).as_string(ZTEXT(""));
    profile->classPattern = node.attribute(ZTEXT("class")).as_string(ZTEXT(""));
    profile->titlePattern = node.attribute(ZTEXT("title")).as_string(ZTEXT(""));
    profile->iconPath = node.attribute(ZTEXT("iconPath")).as_string(ZTEXT(""));
    profile->iconIndex = node.attribute(ZTEXT("iconIndex")).as_int(0);
    profile->iconGuid = node.attribute(ZTEXT("guid")).as_string(ZTEXT(""));
    profile->createdAt = node.attribute(ZTEXT("createdAt")).as_string(ZTEXT(""));

    ZXmlAttribute enabledAttr = node.attribute(ZTEXT("enabled"));
    profile->enabled = enabledAttr.as_string() ? enabledAttr.as_bool(true) : true;
    profile->showInTray = node.attribute(ZTEXT("showInTray")).as_bool(false);
    profile->startMinimized = node.attribute(ZTEXT("startMinimized")).as_bool(false);
    profile->startMaximized = node.attribute(ZTEXT("startMaximized")).as_bool(false);
    profile->startHidden = node.attribute(ZTEXT("startHidden")).as_bool(false);
    profile->locked = node.attribute(ZTEXT("locked")).as_bool(false);
    profile->dominant = node.attribute(ZTEXT("dominant")).as_bool(false);
    profile->hideTaskbarAlways = node.attribute(ZTEXT("hideTaskbarAlways")).as_bool(false);
    profile->usePolling = node.attribute(ZTEXT("usePolling")).as_bool(false);
    profile->titleMatchEnabled = node.attribute(ZTEXT("titleMatch")).as_bool(true);
    profile->classMatchEnabled = node.attribute(ZTEXT("classMatch")).as_bool(true);
    profile->iconFromProfile = node.attribute(ZTEXT("iconFromProfile")).as_bool(false);
    profile->transparencyEnabled = node.attribute(ZTEXT("transparencyEnabled")).as_bool(false);
    profile->setAttrsOnStart = node.attribute(ZTEXT("setAttrsOnStart")).as_bool(false);
    profile->handleSdi = node.attribute(ZTEXT("handleSdi")).as_bool(false);
    profile->safeMode = node.attribute(ZTEXT("safeMode")).as_bool(false);
    profile->unhookableExtra = node.attribute(ZTEXT("unhookableExtra")).as_bool(false);
    profile->compat64Bit = node.attribute(ZTEXT("compat64Bit")).as_bool(true);
    profile->statusMonitorFallback = node.attribute(ZTEXT("statusMonitorFallback")).as_bool(false);
    profile->layered = node.attribute(ZTEXT("layered")).as_bool(false);
    profile->topmost = node.attribute(ZTEXT("topmost")).as_bool(false);
    profile->onlyWindowsWithChildren = node.attribute(ZTEXT("onlyChildren")).as_bool(false);
    profile->lockSettings = node.attribute(ZTEXT("lockSettings")).as_bool(false);
    profile->useProfileNameAsTooltip = node.attribute(ZTEXT("useProfileNameTooltip")).as_bool(false);
    profile->complexityEnabled = node.attribute(ZTEXT("complexityEnabled")).as_bool(false);
    profile->complexity = node.attribute(ZTEXT("complexity")).as_int(0);
    profile->transparency = node.attribute(ZTEXT("transparency")).as_int(0);

    if (profile->transparency < 0 || profile->transparency > 9)
        profile->transparency = 0;

    return true;
}

void TrayProfileStore::_writeProfileToXml(ZXmlNode parent, const TrayProfile& profile) const
{
    ZXmlNode node = parent.append_child(ZTEXT("Profile"));
    node.append_attribute(ZTEXT("name")).set_value(profile.name.c_str());
    node.append_attribute(ZTEXT("app")).set_value(profile.appName.c_str());
    node.append_attribute(ZTEXT("class")).set_value(profile.classPattern.c_str());
    node.append_attribute(ZTEXT("title")).set_value(profile.titlePattern.c_str());
    node.append_attribute(ZTEXT("iconPath")).set_value(profile.iconPath.c_str());
    node.append_attribute(ZTEXT("iconIndex")).set_value(profile.iconIndex);
    node.append_attribute(ZTEXT("guid")).set_value(profile.iconGuid.c_str());
    node.append_attribute(ZTEXT("createdAt")).set_value(profile.createdAt.c_str());

    node.append_attribute(ZTEXT("enabled")).set_value(profile.enabled ? 1 : 0);
    node.append_attribute(ZTEXT("showInTray")).set_value(profile.showInTray ? 1 : 0);
    node.append_attribute(ZTEXT("startMinimized")).set_value(profile.startMinimized ? 1 : 0);
    node.append_attribute(ZTEXT("startMaximized")).set_value(profile.startMaximized ? 1 : 0);
    node.append_attribute(ZTEXT("startHidden")).set_value(profile.startHidden ? 1 : 0);
    node.append_attribute(ZTEXT("locked")).set_value(profile.locked ? 1 : 0);
    node.append_attribute(ZTEXT("dominant")).set_value(profile.dominant ? 1 : 0);
    node.append_attribute(ZTEXT("hideTaskbarAlways")).set_value(profile.hideTaskbarAlways ? 1 : 0);
    node.append_attribute(ZTEXT("usePolling")).set_value(profile.usePolling ? 1 : 0);
    node.append_attribute(ZTEXT("titleMatch")).set_value(profile.titleMatchEnabled ? 1 : 0);
    node.append_attribute(ZTEXT("classMatch")).set_value(profile.classMatchEnabled ? 1 : 0);
    node.append_attribute(ZTEXT("iconFromProfile")).set_value(profile.iconFromProfile ? 1 : 0);
    node.append_attribute(ZTEXT("transparencyEnabled")).set_value(profile.transparencyEnabled ? 1 : 0);
    node.append_attribute(ZTEXT("setAttrsOnStart")).set_value(profile.setAttrsOnStart ? 1 : 0);
    node.append_attribute(ZTEXT("handleSdi")).set_value(profile.handleSdi ? 1 : 0);
    node.append_attribute(ZTEXT("safeMode")).set_value(profile.safeMode ? 1 : 0);
    node.append_attribute(ZTEXT("unhookableExtra")).set_value(profile.unhookableExtra ? 1 : 0);
    node.append_attribute(ZTEXT("compat64Bit")).set_value(profile.compat64Bit ? 1 : 0);
    node.append_attribute(ZTEXT("statusMonitorFallback")).set_value(profile.statusMonitorFallback ? 1 : 0);
    node.append_attribute(ZTEXT("layered")).set_value(profile.layered ? 1 : 0);
    node.append_attribute(ZTEXT("topmost")).set_value(profile.topmost ? 1 : 0);
    node.append_attribute(ZTEXT("onlyChildren")).set_value(profile.onlyWindowsWithChildren ? 1 : 0);
    node.append_attribute(ZTEXT("lockSettings")).set_value(profile.lockSettings ? 1 : 0);
    node.append_attribute(ZTEXT("useProfileNameTooltip")).set_value(profile.useProfileNameAsTooltip ? 1 : 0);
    node.append_attribute(ZTEXT("complexityEnabled")).set_value(profile.complexityEnabled ? 1 : 0);
    node.append_attribute(ZTEXT("complexity")).set_value(profile.complexity);
    node.append_attribute(ZTEXT("transparency")).set_value(profile.transparency);
}

bool TrayProfileStore::save()
{
    if (m_storePath.empty())
    {
        ZERROR(ZTEXT("Profiles save skipped: path not set"));
        return false;
    }

    ZXmlDocument doc;
    doc.append_child(pugi::node_declaration).append_attribute(ZTEXT("version"))
        .set_value(ZTEXT("1.0"));
    ZXmlNode root = doc.append_child(ZTEXT("Profiles"));
    root.append_attribute(ZTEXT("version")).set_value(ZTEXT("1"));

    for (size_t i = 0; i < m_profiles.size(); ++i)
        _writeProfileToXml(root, m_profiles[i]);

    ZString dir = zbase_utils::pathGetParent(m_storePath);
    if (!dir.empty() && !zbase_utils::pathExists(dir))
        zbase_utils::pathCreateDirectoryRecursive(dir);

    bool saved = doc.save_file(m_storePath.c_str(), ZTEXT("  "));
    if (!saved)
    {
        ZERROR(ZTEXT("Profiles save to '%s' failed"), m_storePath.c_str());
        return false;
    }

    m_dirty = false;
    ZDEBUG(ZTEXT("Profiles saved to '%s': %d"), m_storePath.c_str(), (int)m_profiles.size());
    return true;
}

bool TrayProfileStore::saveIfDirty()
{
    if (!m_dirty)
        return true;
    return save();
}

// ---------------------------------------------------------------------------
// 查询/修改
// ---------------------------------------------------------------------------

int TrayProfileStore::indexOfName(const ZString& name) const
{
    for (size_t i = 0; i < m_profiles.size(); ++i)
    {
        if (m_profiles[i].name == name)
            return (int)i;
    }
    return -1;
}

TrayProfile* TrayProfileStore::findByName(const ZString& name)
{
    int index = indexOfName(name);
    return index >= 0 ? &(m_profiles[index]) : NULL;
}

TrayProfile* TrayProfileStore::findForWindow(const ZString& appNameUpper, const ZString& className, const ZString& title)
{
    // 第一遍：主导 Profile（Options bit8）优先
    for (size_t i = 0; i < m_profiles.size(); ++i)
    {
        TrayProfile& profile = m_profiles[i];
        if (!profile.enabled || !profile.dominant)
            continue;
        if (!zpattern::wildcardMatch(appNameUpper, zbase_utils::toUpper(profile.appName)))
            continue;
        if (profile.matchesWindow(className, title))
            return &profile;
    }
    for (size_t i = 0; i < m_profiles.size(); ++i)
    {
        TrayProfile& profile = m_profiles[i];
        if (!profile.enabled || profile.dominant)
            continue;
        if (!zpattern::wildcardMatch(appNameUpper, zbase_utils::toUpper(profile.appName)))
            continue;
        if (profile.matchesWindow(className, title))
            return &profile;
    }
    return NULL;
}

bool TrayProfileStore::isValidGuidString(const ZString& guid)
{
    if (guid.size() < 38 || guid[0] != ZTEXT('{') || guid[guid.size() - 1] != ZTEXT('}'))
        return false;
    GUID parsed = { 0 };
    return SUCCEEDED(IIDFromString(guid.c_str(), &parsed));
}

ZString TrayProfileStore::uniqueDefaultName(const ZString& appNameUpper) const
{
    // 默认名 = exe 文件名（去扩展名）；重名时追加 (2)、(3)...
    ZString base = appNameUpper;
    size_t dot = base.find_last_of(ZTEXT('.'));
    if (dot != ZString::npos && dot > 0)
        base = base.substr(0, dot);
    if (base.empty())
        base = appNameUpper;

    ZString candidate = base;
    int suffix = 2;
    while (indexOfName(candidate) >= 0)
    {
        candidate = zbase_utils::format1024(ZTEXT("%s (%d)"), base.c_str(), suffix);
        suffix++;
    }
    return candidate;
}

TrayProfile* TrayProfileStore::findOrCreateForWindow(const ZString& appNameUpper, const ZString& className, const ZString& title, bool makePersistent)
{
    TrayProfile* existing = findForWindow(appNameUpper, className, title);
    if (existing)
    {
        ZTRACE(ZTEXT("Profile matched: '%s' for app=%s class=%s"),
            existing->name.c_str(), appNameUpper.c_str(), className.c_str());
        return existing;
    }

    // 新建 Profile（原版 HandleMenuCommand 语义）
    TrayProfile profile;
    profile.appName = appNameUpper;

    // MFC 应用：类名形如 "Afx:xxxx"，用 "Afx:*" 模式覆盖同类窗口
    if (zbase_utils::startsWith(className.c_str(), ZTEXT("Afx:")))
        profile.classPattern = ZTEXT("Afx:*");
    else
        profile.classPattern = className;

    profile.name = uniqueDefaultName(appNameUpper);
    profile.createdAt = zbase_utils::localDatetimeString(false);
    profile.enabled = true;
    profile.showInTray = makePersistent;

    // 生成 GUID
    GUID guid = { 0 };
    if (FAILED(CoCreateGuid(&guid)))
    {
        ZERROR(ZTEXT("CoCreateGuid failed for new profile '%s'"), profile.name.c_str());
        return NULL;
    }
    ZChar guidText[64] = { 0 };
    if (StringFromGUID2(guid, guidText, 63) == 0)
    {
        ZERROR(ZTEXT("StringFromGUID2 failed for new profile '%s'"), profile.name.c_str());
        return NULL;
    }
    profile.iconGuid = guidText;

    m_profiles.push_back(profile);
    m_dirty = true;

    ZINFO(ZTEXT("Profile created: '%s' app=%s class=%s guid=%s"),
        profile.name.c_str(), profile.appName.c_str(), profile.classPattern.c_str(), profile.iconGuid.c_str());

    return &(m_profiles.back());
}

bool TrayProfileStore::addProfile(const TrayProfile& profile)
{
    if (profile.name.empty())
        return false;
    if (indexOfName(profile.name) >= 0)
        return false;

    m_profiles.push_back(profile);
    m_dirty = true;
    ZINFO(ZTEXT("Profile added: '%s'"), profile.name.c_str());
    return true;
}

bool TrayProfileStore::deleteProfile(const ZString& name)
{
    int index = indexOfName(name);
    if (index < 0)
        return false;

    m_profiles.erase(m_profiles.begin() + index);
    m_dirty = true;
    ZINFO(ZTEXT("Profile deleted: '%s'"), name.c_str());
    return true;
}

bool TrayProfileStore::renameProfile(const ZString& oldName, const ZString& newName)
{
    TrayProfile* profile = findByName(oldName);
    if (!profile || newName.empty() || newName == oldName)
        return false;
    if (indexOfName(newName) >= 0)
        return false;

    profile->name = newName;
    m_dirty = true;
    return true;
}

bool TrayProfileStore::regenerateGuid(const ZString& name, ZString* newGuid)
{
    TrayProfile* profile = findByName(name);
    if (!profile)
        return false;

    GUID guid = { 0 };
    if (FAILED(CoCreateGuid(&guid)))
        return false;

    ZChar guidText[64] = { 0 };
    if (StringFromGUID2(guid, guidText, 63) == 0)
        return false;

    profile->iconGuid = guidText;
    m_dirty = true;
    if (newGuid)
        *newGuid = guidText;
    return true;
}
// ---------------------------------------------------------------------------
// 预定义 Profile 导入（原版 trayit!.std：.reg 格式 + Options 位串）
// ---------------------------------------------------------------------------

static void _trimInPlace(ZString* s)
{
    size_t b = s->find_first_not_of(ZTEXT(" \t\r\n"));
    if (b == ZString::npos)
    {
        s->clear();
        return;
    }
    size_t e = s->find_last_not_of(ZTEXT(" \t\r\n"));
    *s = s->substr(b, e - b + 1);
}

// 解析 "Key"="value" 行
static bool _parseRegValue(const ZString& line, ZString* key, ZString* value)
{
    size_t q1 = line.find(ZTEXT('"'));
    if (q1 == ZString::npos)
        return false;
    size_t q2 = line.find(ZTEXT('"'), q1 + 1);
    if (q2 == ZString::npos)
        return false;
    *key = line.substr(q1 + 1, q2 - q1 - 1);

    size_t eq = line.find(ZTEXT('='), q2);
    if (eq == ZString::npos)
        return false;
    size_t q3 = line.find(ZTEXT('"'), eq);
    if (q3 == ZString::npos)
        return false;
    size_t q4 = line.find(ZTEXT('"'), q3 + 1);
    if (q4 == ZString::npos)
        q4 = line.size();
    *value = line.substr(q3 + 1, q4 - q3 - 1);
    return true;
}

// Options 位串 → Profile 字段（legend 见 trayit!.std 头部注释）
static void _applyOptionsBits(TrayProfile* p, const ZString& bitsText)
{
    std::vector<ZString> parts;
    size_t pos = 0;
    while (pos < bitsText.size())
    {
        size_t sp = bitsText.find(ZTEXT(' '), pos);
        if (sp == ZString::npos)
            sp = bitsText.size();
        ZString tok = bitsText.substr(pos, sp - pos);
        _trimInPlace(&tok);
        if (!tok.empty())
            parts.push_back(tok);
        pos = sp + 1;
    }

    for (size_t i = 0; i < parts.size() && i < 19; ++i)
    {
        bool v = (parts[i] == ZTEXT("1"));
        switch (i)
        {
        case 0:  p->titleMatchEnabled = v; break;
        case 2:  p->startMinimized = v; break;
        case 3:  p->classMatchEnabled = v; break;
        case 4:  p->startHidden = v; break;
        case 5:  p->enabled = !v; break;
        case 6:  p->locked = v; break;
        case 7:  p->handleSdi = v; break;
        case 8:  p->dominant = v; break;
        case 9:  p->hideTaskbarAlways = v; break;
        case 10: p->safeMode = v; break;
        case 11: p->onlyWindowsWithChildren = v; break;
        case 13: p->useProfileNameAsTooltip = v; break;
        case 14: p->iconFromProfile = v; break;
        case 15: p->usePolling = v; break;
        case 16: p->setAttrsOnStart = v; break;
        case 17: p->topmost = v; break;
        case 18: p->transparencyEnabled = v; break;
        default: break;
        }
    }
}

int TrayProfileStore::importFromRegFile(const ZString& path)
{
    ZString content;
    if (!zbase_utils::fileReadToWString(path, &content))
    {
        ZERROR(ZTEXT("Predefined import: read failed: %s"), path.c_str());
        return 0;
    }

    int imported = 0;
    TrayProfile cur;
    bool has = false;

    size_t pos = 0;
    while (pos <= content.size())
    {
        size_t nl = content.find(ZTEXT('\n'), pos);
        ZString line = (nl == ZString::npos) ? content.substr(pos) : content.substr(pos, nl - pos);
        pos = (nl == ZString::npos) ? content.size() + 1 : nl + 1;

        _trimInPlace(&line);
        if (line.empty() || line[0] == ZTEXT('#'))
            continue;

        if (line[0] == ZTEXT('['))
        {
            if (has && !cur.name.empty())
            {
                ZString name = cur.name;
                if (indexOfName(name) >= 0)
                {
                    int n = 2;
                    ZString candidate = name;
                    while (indexOfName(candidate) >= 0 && n < 200)
                        candidate = name + ZTEXT("_") + zbase_utils::format1024(ZTEXT("%d"), n++);
                    cur.name = candidate;
                }
                if (addProfile(cur))
                    imported++;
            }

            cur = TrayProfile();
            has = true;

            // 取键名：最后一个 '\' 之后、']' 之前
            size_t last = line.find_last_of(ZTEXT('\\'));
            if (last != ZString::npos && last + 2 < line.size())
                cur.name = line.substr(last + 1, line.size() - last - 2);
            _trimInPlace(&cur.name);
            if (cur.name == ZTEXT("Profiles"))
                cur.name.clear();   // 根块，无具体 profile
            continue;
        }

        if (!has || line[0] != ZTEXT('"'))
            continue;

        ZString key, value;
        if (!_parseRegValue(line, &key, &value))
            continue;

        if (key == ZTEXT("Class"))
            cur.classPattern = value;
        else if (key == ZTEXT("App"))
        {
            size_t b = 0;
            while (b < value.size() && value[b] == ZTEXT('\\'))
                ++b;
            for (size_t i = b; i < value.size(); ++i)
                value[i] = (ZChar)towupper(value[i]);
            cur.appName = value.substr(b);
        }
        else if (key == ZTEXT("Title"))
            cur.titlePattern = value;
        else if (key == ZTEXT("Name"))
            cur.name = value;
        else if (key == ZTEXT("Icon"))
            cur.iconPath = value;
        else if (key == ZTEXT("Guid"))
            cur.iconGuid = value;
        else if (key == ZTEXT("Complexity"))
            cur.complexity = _wtoi(value.c_str());
        else if (key == ZTEXT("Transparency"))
            cur.transparency = _wtoi(value.c_str());
        else if (key == ZTEXT("Options"))
            _applyOptionsBits(&cur, value);
    }

    if (has && !cur.name.empty())
    {
        ZString name = cur.name;
        if (indexOfName(name) >= 0)
        {
            int n = 2;
            ZString candidate = name;
            while (indexOfName(candidate) >= 0 && n < 200)
                candidate = name + ZTEXT("_") + zbase_utils::format1024(ZTEXT("%d"), n++);
            cur.name = candidate;
        }
        if (addProfile(cur))
            imported++;
    }

    if (imported > 0)
    {
        save();
        ZINFO(ZTEXT("Predefined profiles imported: %d from '%s'"), imported, path.c_str());
    }
    return imported;
}
