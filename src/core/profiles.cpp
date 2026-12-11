#include "profiles.h"
#include "pattern_match.h"
#include "log_service.h"
#include "xml_utils.h"

#include <Objbase.h>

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
    return zpattern::matchClass(className, classPattern)
        && zpattern::matchTitle(title, titlePattern);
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
        ZINFO(ZTEXT("profiles file '%s' not found, start empty"), path.c_str());
        return true;
    }

    ZXmlDocument doc;
    pugi::xml_parse_result parseResult = doc.load_file(path.c_str());
    if (!parseResult)
    {
        ZERROR(ZTEXT("profiles file '%s' parse failed: %s"), path.c_str(), parseResult.description());
        return false;
    }

    ZXmlNode rootNode = doc.child(ZTEXT("Profiles"));
    if (!rootNode)
    {
        ZWARN(ZTEXT("profiles file '%s' has no Profiles root"), path.c_str());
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
    ZINFO(ZTEXT("profiles loaded from '%s': %d"), path.c_str(), loaded);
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
    profile->iconGuid = node.attribute(ZTEXT("guid")).as_string(ZTEXT(""));
    profile->createdAt = node.attribute(ZTEXT("createdAt")).as_string(ZTEXT(""));

    ZXmlAttribute enabledAttr = node.attribute(ZTEXT("enabled"));
    profile->enabled = enabledAttr.as_string() ? enabledAttr.as_bool(true) : true;
    profile->showInTray = node.attribute(ZTEXT("showInTray")).as_bool(false);
    profile->startMinimized = node.attribute(ZTEXT("startMinimized")).as_bool(false);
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
    node.append_attribute(ZTEXT("guid")).set_value(profile.iconGuid.c_str());
    node.append_attribute(ZTEXT("createdAt")).set_value(profile.createdAt.c_str());

    node.append_attribute(ZTEXT("enabled")).set_value(profile.enabled ? 1 : 0);
    node.append_attribute(ZTEXT("showInTray")).set_value(profile.showInTray ? 1 : 0);
    node.append_attribute(ZTEXT("startMinimized")).set_value(profile.startMinimized ? 1 : 0);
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
        ZERROR(ZTEXT("profiles save skipped: path not set"));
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
        ZERROR(ZTEXT("profiles save to '%s' failed"), m_storePath.c_str());
        return false;
    }

    m_dirty = false;
    ZDEBUG(ZTEXT("profiles saved to '%s': %d"), m_storePath.c_str(), (int)m_profiles.size());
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
    for (size_t i = 0; i < m_profiles.size(); ++i)
    {
        TrayProfile& profile = m_profiles[i];
        if (!profile.enabled)
            continue;
        if (profile.appName != appNameUpper)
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
        ZTRACE(ZTEXT("profile matched: '%s' for app=%s class=%s"),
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

    ZINFO(ZTEXT("profile created: '%s' app=%s class=%s guid=%s"),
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
    ZINFO(ZTEXT("profile added: '%s'"), profile.name.c_str());
    return true;
}

bool TrayProfileStore::deleteProfile(const ZString& name)
{
    int index = indexOfName(name);
    if (index < 0)
        return false;

    m_profiles.erase(m_profiles.begin() + index);
    m_dirty = true;
    ZINFO(ZTEXT("profile deleted: '%s'"), name.c_str());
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