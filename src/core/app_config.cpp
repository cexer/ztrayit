#include "app_config.h"
#include <zionjs.h>
#include <cstring>
#include "log_service.h"
#include "xml_utils.h"

static ZString defaultUiLanguage()
{
    const char* name = zionjsGetOSLanguage();
    return !strncmp(name, "zh_", 3) || !strcmp(name, "zh") ? L"zh_CN" : L"en_US";
}

static TrayConfig* s_config = NULL;

TrayConfig* TrayConfig::instance()
{
    if (!s_config)
        s_config = new TrayConfig();
    return s_config;
}

void TrayConfig::finalizeInstance()
{
    if (s_config)
    {
        s_config->saveIfDirty();
        delete s_config;
        s_config = NULL;
    }
}

TrayConfig::TrayConfig()
{
    m_mainWindowX = -1;
    m_mainWindowY = -1;
    m_mainWindowW = 960;
    m_mainWindowH = 680;
    m_splitWidth = 300;
    m_scanIntervalMs = 3000;
    m_logLevel = ZTEXT("info");
    m_language = defaultUiLanguage();
    m_dirty = false;
    m_firstRun = false;
    _applyDefaults();
}

TrayConfig::~TrayConfig()
{
}

void TrayConfig::_applyDefaults()
{
    m_options = TrayOptions();
    if (m_language.empty())
        m_language = defaultUiLanguage();
}

bool TrayConfig::_readBoolAttr(ZXmlNode node, const ZChar* name, bool defaultValue)
{
    if (!node)
        return defaultValue;
    ZXmlAttribute attr = node.attribute(name);
    const ZChar* text = attr.as_string();
    if (!text || !*text)
        return defaultValue;
    ZString value = text;
    if (value == ZTEXT("1") || value == ZTEXT("true") || value == ZTEXT("yes"))
        return true;
    if (value == ZTEXT("0") || value == ZTEXT("false") || value == ZTEXT("no"))
        return false;
    ZWARN(ZTEXT("Config attr '%s' has invalid bool value '%s', fallback to %d"),
        name, value.c_str(), defaultValue ? 1 : 0);
    return defaultValue;
}

bool TrayConfig::load(const ZString& path)
{
    m_configPath = path;

    _applyDefaults();
    m_language = defaultUiLanguage();
    m_logLevel = ZTEXT("info");
    m_mainWindowX = -1;
    m_mainWindowY = -1;
    m_mainWindowW = 960;
    m_mainWindowH = 720;
    m_splitWidth = 300;
    m_awColWidths.clear();
    m_winColWidths.clear();
    m_shellColWidths.clear();
    m_scanIntervalMs = 3000;

    if (!zbase_utils::pathExists(path))
    {
        ZINFO(ZTEXT("Config file '%s' not found, use defaults"), path.c_str());
        m_firstRun = true;
        return true;
    }

    ZXmlDocument doc;
    pugi::xml_parse_result parseResult = doc.load_file(path.c_str());
    if (!parseResult)
    {
        ZERROR(ZTEXT("Config file '%s' parse failed: %s (offset %u)"),
            path.c_str(), parseResult.description(), parseResult.offset);
        return false;
    }

    ZXmlNode root = doc.child(ZTEXT("TrayItConfig"));
    if (!root)
    {
        ZWARN(ZTEXT("Config file '%s' has no TrayItConfig root, use defaults"), path.c_str());
        return true;
    }

    ZXmlNode optionsNode = root.child(ZTEXT("Options"));
    m_options.singleClickActivate = _readBoolAttr(optionsNode, ZTEXT("singleClickActivate"), m_options.singleClickActivate);
    m_options.minimizeWhenForeground = _readBoolAttr(optionsNode, ZTEXT("minimizeWhenForeground"), m_options.minimizeWhenForeground);
    m_options.showIconOnlyWhenMinimized = _readBoolAttr(optionsNode, ZTEXT("showIconOnlyWhenMinimized"), m_options.showIconOnlyWhenMinimized);
    m_options.useProfileNameAsTooltip = _readBoolAttr(optionsNode, ZTEXT("useProfileNameAsTooltip"), m_options.useProfileNameAsTooltip);
    m_options.showWindowHandler = _readBoolAttr(optionsNode, ZTEXT("showWindowHandler"), m_options.showWindowHandler);
    m_options.shiftInsteadOfCtrl = _readBoolAttr(optionsNode, ZTEXT("shiftInsteadOfCtrl"), m_options.shiftInsteadOfCtrl);
    m_options.selfTrayIcon = _readBoolAttr(optionsNode, ZTEXT("selfTrayIcon"), m_options.selfTrayIcon);
    m_options.runAtStartup = _readBoolAttr(optionsNode, ZTEXT("runAtStartup"), m_options.runAtStartup);
    m_options.groupIcons = _readBoolAttr(optionsNode, ZTEXT("groupIcons"), m_options.groupIcons);
    m_options.disableQuickMinimize = _readBoolAttr(optionsNode, ZTEXT("disableQuickMinimize"), m_options.disableQuickMinimize);
    m_options.windowAttributesMenu = _readBoolAttr(optionsNode, ZTEXT("windowAttributesMenu"), m_options.windowAttributesMenu);
    m_options.statusMonitorFallback = _readBoolAttr(optionsNode, ZTEXT("statusMonitorFallback"), m_options.statusMonitorFallback);
    m_options.unhookableExtraProcessing = _readBoolAttr(optionsNode, ZTEXT("unhookableExtraProcessing"), m_options.unhookableExtraProcessing);
    m_options.closeToTray = _readBoolAttr(optionsNode, ZTEXT("closeToTray"), m_options.closeToTray);
    m_options.uiTheme = optionsNode.attribute(ZTEXT("uiTheme")).as_string();
    if (m_options.uiTheme.empty())
        m_options.uiTheme = _readBoolAttr(optionsNode, ZTEXT("uiClassic"), true)
            ? ZTEXT("win98") : ZTEXT("default");
    m_options.shellIconsRemoval = _readBoolAttr(optionsNode, ZTEXT("shellIconsRemoval"), m_options.shellIconsRemoval);

    m_shellHiddenIcons.clear();
    ZXmlNode shellNode = root.child(ZTEXT("ShellIcons"));
    ZXmlNode hiddenNode = shellNode.child(ZTEXT("Hidden"));
    for (ZXmlNode item = hiddenNode.first_child(); item; item = item.next_sibling())
    {
        ZXmlAttribute keyAttr = item.attribute(ZTEXT("key"));
        if (keyAttr.as_string() && *keyAttr.as_string())
            m_shellHiddenIcons.push_back(ZString(keyAttr.as_string()));
    }

    // <Ui><MainWindow x y w h/></Ui>；splitWidth/awColWidths 为 Ui 属性
    ZXmlNode uiNode = root.child(ZTEXT("Ui"));
    ZXmlNode mwNode = uiNode.child(ZTEXT("MainWindow"));
    ZXmlAttribute xAttr = mwNode.attribute(ZTEXT("x"));
    if (xAttr.as_string() && *xAttr.as_string())
        m_mainWindowX = xAttr.as_int(m_mainWindowX);
    ZXmlAttribute yAttr = mwNode.attribute(ZTEXT("y"));
    if (yAttr.as_string() && *yAttr.as_string())
        m_mainWindowY = yAttr.as_int(m_mainWindowY);
    ZXmlAttribute wAttr = mwNode.attribute(ZTEXT("w"));
    if (wAttr.as_string() && *wAttr.as_string())
        m_mainWindowW = wAttr.as_int(m_mainWindowW);
    ZXmlAttribute hAttr = mwNode.attribute(ZTEXT("h"));
    if (hAttr.as_string() && *hAttr.as_string())
        m_mainWindowH = hAttr.as_int(m_mainWindowH);
    // 用户要求最小 880x660
    if (m_mainWindowW < 880)
        m_mainWindowW = 880;
    if (m_mainWindowH < 660)
        m_mainWindowH = 660;

    ZXmlAttribute swAttr = uiNode.attribute(ZTEXT("splitWidth"));
    if (swAttr.as_string() && *swAttr.as_string())
        m_splitWidth = swAttr.as_int(m_splitWidth);
    if (m_splitWidth < 180)
        m_splitWidth = 180;
    if (m_splitWidth > 600)
        m_splitWidth = 600;

    ZXmlAttribute awAttr = uiNode.attribute(ZTEXT("awColWidths"));
    if (awAttr.as_string() && *awAttr.as_string())
        m_awColWidths = ZString(awAttr.as_string());

    ZXmlAttribute winAttr = uiNode.attribute(ZTEXT("winColWidths"));
    if (winAttr.as_string() && *winAttr.as_string())
        m_winColWidths = ZString(winAttr.as_string());

    ZXmlAttribute shellAttr = uiNode.attribute(ZTEXT("shellColWidths"));
    if (shellAttr.as_string() && *shellAttr.as_string())
        m_shellColWidths = ZString(shellAttr.as_string());

    ZXmlNode scanNode = root.child(ZTEXT("Scan"));
    ZXmlAttribute intervalAttr = scanNode.attribute(ZTEXT("intervalMs"));
    if (intervalAttr.as_string() && *intervalAttr.as_string())
        m_scanIntervalMs = intervalAttr.as_int(m_scanIntervalMs);
    if (m_scanIntervalMs < 500)
        m_scanIntervalMs = 500;

    ZXmlNode generalNode = root.child(ZTEXT("General"));
    ZXmlAttribute langAttr = generalNode.attribute(ZTEXT("language"));
    if (langAttr.as_string() && *langAttr.as_string())
        m_language = langAttr.as_string();
    // Legacy settings used the old XML basenames.
    if (m_language == L"zh-CN") m_language = L"zh_CN";
    else if (m_language == L"en") m_language = L"en_US";
    ZXmlAttribute logAttr = generalNode.attribute(ZTEXT("logLevel"));
    if (logAttr.as_string() && *logAttr.as_string())
        m_logLevel = logAttr.as_string();

    m_dirty = false;
    ZINFO(ZTEXT("Config loaded from '%s': language=%s logLevel=%s scan=%dms groupIcons=%d selfTrayIcon=%d"),
        path.c_str(), m_language.c_str(), m_logLevel.c_str(), m_scanIntervalMs,
        m_options.groupIcons ? 1 : 0, m_options.selfTrayIcon ? 1 : 0);
    return true;
}

bool TrayConfig::save()
{
    if (m_configPath.empty())
    {
        ZERROR(ZTEXT("Config save skipped: path not set"));
        return false;
    }

    // 整树重写：结构简单，避免增量更新带来的节点漂移
    ZXmlDocument doc;
    doc.append_child(pugi::node_declaration).append_attribute(ZTEXT("version"))
        .set_value(ZTEXT("1.0"));
    ZXmlNode root = doc.append_child(ZTEXT("TrayItConfig"));
    root.append_attribute(ZTEXT("version")).set_value(ZTEXT("1"));

    ZXmlNode optionsNode = root.append_child(ZTEXT("Options"));
    const TrayOptions& o = m_options;
    optionsNode.append_attribute(ZTEXT("singleClickActivate")).set_value(o.singleClickActivate ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("minimizeWhenForeground")).set_value(o.minimizeWhenForeground ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("showIconOnlyWhenMinimized")).set_value(o.showIconOnlyWhenMinimized ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("useProfileNameAsTooltip")).set_value(o.useProfileNameAsTooltip ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("showWindowHandler")).set_value(o.showWindowHandler ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("shiftInsteadOfCtrl")).set_value(o.shiftInsteadOfCtrl ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("selfTrayIcon")).set_value(o.selfTrayIcon ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("runAtStartup")).set_value(o.runAtStartup ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("groupIcons")).set_value(o.groupIcons ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("disableQuickMinimize")).set_value(o.disableQuickMinimize ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("windowAttributesMenu")).set_value(o.windowAttributesMenu ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("statusMonitorFallback")).set_value(o.statusMonitorFallback ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("unhookableExtraProcessing")).set_value(o.unhookableExtraProcessing ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("closeToTray")).set_value(o.closeToTray ? 1 : 0);
    optionsNode.append_attribute(ZTEXT("uiTheme")).set_value(o.uiTheme.c_str());
    optionsNode.append_attribute(ZTEXT("shellIconsRemoval")).set_value(o.shellIconsRemoval ? 1 : 0);

    ZXmlNode uiNode = root.append_child(ZTEXT("Ui"));
    uiNode.append_attribute(ZTEXT("splitWidth")).set_value(m_splitWidth);
    if (!m_awColWidths.empty())
        uiNode.append_attribute(ZTEXT("awColWidths")).set_value(m_awColWidths.c_str());
    if (!m_winColWidths.empty())
        uiNode.append_attribute(ZTEXT("winColWidths")).set_value(m_winColWidths.c_str());
    if (!m_shellColWidths.empty())
        uiNode.append_attribute(ZTEXT("shellColWidths")).set_value(m_shellColWidths.c_str());
    ZXmlNode mwNode = uiNode.append_child(ZTEXT("MainWindow"));
    mwNode.append_attribute(ZTEXT("x")).set_value(m_mainWindowX);
    mwNode.append_attribute(ZTEXT("y")).set_value(m_mainWindowY);
    mwNode.append_attribute(ZTEXT("w")).set_value(m_mainWindowW);
    mwNode.append_attribute(ZTEXT("h")).set_value(m_mainWindowH);

    ZXmlNode scanNode = root.append_child(ZTEXT("Scan"));
    scanNode.append_attribute(ZTEXT("intervalMs")).set_value(m_scanIntervalMs);

    ZXmlNode generalNode = root.append_child(ZTEXT("General"));
    generalNode.append_attribute(ZTEXT("language")).set_value(m_language.c_str());
    generalNode.append_attribute(ZTEXT("logLevel")).set_value(m_logLevel.c_str());

    if (!m_shellHiddenIcons.empty())
    {
        ZXmlNode shellNode = root.append_child(ZTEXT("ShellIcons"));
        ZXmlNode hiddenNode = shellNode.append_child(ZTEXT("Hidden"));
        for (size_t i = 0; i < m_shellHiddenIcons.size(); ++i)
            hiddenNode.append_child(ZTEXT("Item"))
                .append_attribute(ZTEXT("key")).set_value(m_shellHiddenIcons[i].c_str());
    }

    // 保证目录存在
    ZString dir = zbase_utils::pathGetParent(m_configPath);
    if (!dir.empty() && !zbase_utils::pathExists(dir))
        zbase_utils::pathCreateDirectoryRecursive(dir);

    bool saved = doc.save_file(m_configPath.c_str(), ZTEXT("  "));
    if (!saved)
    {
        ZERROR(ZTEXT("Config save to '%s' failed"), m_configPath.c_str());
        return false;
    }

    m_dirty = false;
    ZDEBUG(ZTEXT("Config saved to '%s'"), m_configPath.c_str());
    return true;
}

bool TrayConfig::saveIfDirty()
{
    if (!m_dirty)
        return true;
    return save();
}

void TrayConfig::setLanguage(const ZString& language)
{
    if (m_language != language)
    {
        m_language = language;
        m_dirty = true;
    }
}

void TrayConfig::setLogLevel(const ZString& logLevel)
{
    if (m_logLevel != logLevel)
    {
        m_logLevel = logLevel;
        m_dirty = true;
    }
}

bool TrayConfig::isShellIconHidden(const ZString& iconKey) const
{
    for (size_t i = 0; i < m_shellHiddenIcons.size(); ++i)
    {
        if (m_shellHiddenIcons[i] == iconKey)
            return true;
    }
    return false;
}

void TrayConfig::setShellIconHidden(const ZString& iconKey, bool hidden)
{
    if (iconKey.empty())
        return;

    bool present = isShellIconHidden(iconKey);
    if (present == hidden)
        return;

    if (hidden)
        m_shellHiddenIcons.push_back(iconKey);
    else
    {
        for (size_t i = 0; i < m_shellHiddenIcons.size(); ++i)
        {
            if (m_shellHiddenIcons[i] == iconKey)
            {
                m_shellHiddenIcons.erase(m_shellHiddenIcons.begin() + i);
                break;
            }
        }
    }
    m_dirty = true;
    ZINFO(ZTEXT("Shell icon hidden list: key=%s hidden=%d count=%u"),
        iconKey.c_str(), hidden ? 1 : 0, (unsigned)m_shellHiddenIcons.size());
}

void TrayConfig::setMainWindowPosition(int x, int y)
{
    if (m_mainWindowX != x || m_mainWindowY != y)
    {
        m_mainWindowX = x;
        m_mainWindowY = y;
        m_dirty = true;
    }
}

void TrayConfig::setMainWindowSize(int w, int h)
{
    if (w < 400 || h < 300)
        return;
    if (m_mainWindowW != w || m_mainWindowH != h)
    {
        m_mainWindowW = w;
        m_mainWindowH = h;
        m_dirty = true;
    }
}

void TrayConfig::setSplitWidth(int w)
{
    if (w < 180)
        w = 180;
    if (w > 600)
        w = 600;
    if (m_splitWidth != w)
    {
        m_splitWidth = w;
        m_dirty = true;
    }
}

void TrayConfig::setAwColWidths(const ZString& widths)
{
    if (m_awColWidths != widths)
    {
        m_awColWidths = widths;
        m_dirty = true;
    }
}

void TrayConfig::setWinColWidths(const ZString& widths)
{
    if (m_winColWidths != widths)
    {
        m_winColWidths = widths;
        m_dirty = true;
    }
}

void TrayConfig::setShellColWidths(const ZString& widths)
{
    if (m_shellColWidths != widths)
    {
        m_shellColWidths = widths;
        m_dirty = true;
    }
}

void TrayConfig::setScanIntervalMs(int ms)
{
    if (ms < 500)
        ms = 500;
    if (m_scanIntervalMs != ms)
    {
        m_scanIntervalMs = ms;
        m_dirty = true;
    }
}