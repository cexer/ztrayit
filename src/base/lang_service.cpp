#include "lang_service.h"
#include "log_service.h"
#include "xml_utils.h"

#include <algorithm>

static ZLangService* s_langService = NULL;

bool ZLangService::initializeInstance(const ZString& langDirectory, const ZString& defaultLanguage)
{
    if (s_langService)
        return true;

    ZLangService* p = new ZLangService();
    p->m_langDirectory = zbase_utils::pathEnsureDirectoryLastSlash(langDirectory);
    p->m_nextListenerHandle = 1;

    // 扫描语言目录，登记每个语言文件的显示名
    WIN32_FIND_DATAW findData = { 0 };
    ZString searchPath = p->m_langDirectory + ZTEXT("*.xml");
    HANDLE hFind = FindFirstFileW(searchPath.c_str(), &findData);
    if (hFind != INVALID_HANDLE_VALUE)
    {
        for (;;)
        {
            ZString fileName = findData.cFileName;
            if (fileName != L"." && fileName != L"..")
            {
                ZString language = zbase_utils::pathGetFileName(fileName, false);
                ZString displayName;
                std::map<ZString, ZString> dummy;
                if (p->_loadLanguageFile(language, &dummy, &displayName))
                    p->m_displayNames[language] = displayName.empty() ? language : displayName;
            }
            if (!FindNextFileW(hFind, &findData))
                break;
        }
        FindClose(hFind);
    }

    // An in-place upgrade can leave both generations in the language directory.
    if (p->m_displayNames.count(L"zh_CN")) p->m_displayNames.erase(L"zh-CN");
    if (p->m_displayNames.count(L"en_US")) p->m_displayNames.erase(L"en");
    if (!p->setLanguage(defaultLanguage))
    {
        delete p;
        return false;
    }

    ZINFO(ZTEXT("Lang service initialized, language=%s, strings=%d, dir=%s"),
        p->m_currentLanguage.c_str(), (int)p->m_currentStrings.size(), p->m_langDirectory.c_str());

    s_langService = p;
    return true;
}

void ZLangService::finalizeInstance()
{
    delete s_langService;
    s_langService = NULL;
}

ZLangService* ZLangService::instance()
{
    return s_langService;
}

ZLangService::ZLangService()
{
    m_nextListenerHandle = 1;
}

ZLangService::~ZLangService()
{
}

// 加载 lang\<language>.xml；成功时填充 strings/displayName 并返回 true
bool ZLangService::_loadLanguageFile(const ZString& language, std::map<ZString, ZString>* strings, ZString* displayName)
{
    ZString path = zbase_utils::pathAppend(m_langDirectory, language + ZTEXT(".xml"));
    if (!zbase_utils::pathExists(path))
        return false;

    ZXmlDocument doc;
    pugi::xml_parse_result parseResult = doc.load_file(path.c_str());
    if (!parseResult)
    {
        ZWARN(ZTEXT("Lang file '%s' parse failed: %s"), path.c_str(), parseResult.description());
        return false;
    }

    ZXmlNode rootNode = doc;
    ZXmlNode langNode = (ZString(rootNode.name()) == ZTEXT("Lang")) ? rootNode : rootNode.child(ZTEXT("Lang"));
    if (!langNode)
        langNode = rootNode;

    // displayName 属性
    ZXmlAttribute displayAttr = langNode.attribute(ZTEXT("displayName"));
    if (displayName && displayAttr.as_string() && *displayAttr.as_string())
        *displayName = displayAttr.as_string();

    ZXmlNode stringsNode = langNode.child(ZTEXT("Strings"));
    if (!stringsNode)
        stringsNode = langNode;

    int count = 0;
    for (ZXmlNode node = stringsNode.first_child(); node; node = node.next_sibling())
    {
        if (ZString(node.name()) != ZTEXT("S"))
            continue;
        ZXmlAttribute keyAttr = node.attribute(ZTEXT("key"));
        const ZChar* key = keyAttr.as_string();
        if (!key || !*key)
            continue;
        ZString value;
        for (ZXmlNode textNode = node.first_child(); textNode; textNode = textNode.next_sibling())
        {
            if (textNode.type() == pugi::node_pcdata)
                value += textNode.value();
        }
        (*strings)[key] = value;
        count++;
    }

    if (count == 0)
    {
        ZWARN(ZTEXT("Lang file '%s' contains no strings"), path.c_str());
        return false;
    }

    return true;
}

ZString ZLangService::currentLanguage() const
{
    ZLockGuard guard(&m_mutex);
    return m_currentLanguage;
}

bool ZLangService::listAvailableLanguages(std::vector<ZString>* languages) const
{
    if (!languages)
        return false;

    ZLockGuard guard(&m_mutex);
    ZTRACE(ZTEXT("Lang: listAvailableLanguages locked"));
    languages->clear();
    for (std::map<ZString, ZString>::const_iterator it = m_displayNames.begin(); it != m_displayNames.end(); ++it)
        languages->push_back(it->first);
    ZTRACE(ZTEXT("Lang: listAvailableLanguages collected %d"), (int)languages->size());

    // 按显示名排序，界面列表更自然
    std::sort(languages->begin(), languages->end(), [this](const ZString& a, const ZString& b)
    {
        std::map<ZString, ZString>::const_iterator ia = m_displayNames.find(a);
        std::map<ZString, ZString>::const_iterator ib = m_displayNames.find(b);
        ZString da = (ia != m_displayNames.end()) ? ia->second : a;
        ZString db = (ib != m_displayNames.end()) ? ib->second : b;
        return da < db;
    });
    ZTRACE(ZTEXT("Lang: listAvailableLanguages sorted"));
    return true;
}

ZString ZLangService::languageDisplayName(const ZString& language) const
{
    ZLockGuard guard(&m_mutex);
    ZTRACE(ZTEXT("Lang: languageDisplayName locked: %s"), language.c_str());
    std::map<ZString, ZString>::const_iterator it = m_displayNames.find(language);
    ZTRACE(ZTEXT("Lang: languageDisplayName found=%d"), (it != m_displayNames.end()) ? 1 : 0);
    if (it != m_displayNames.end() && !it->second.empty())
        return it->second;
    return language;
}

bool ZLangService::setLanguage(const ZString& language)
{
    std::map<ZString, ZString> newStrings;
    ZString displayName;
    ZString selected = language;
    {
        ZLockGuard guard(&m_mutex);
        if (!m_displayNames.count(selected))
            selected = L"en_US";
    }
    if (selected != language)
        ZWARN(L"Unknown language '%s', using en_US", language.c_str());
    if (!_loadLanguageFile(selected, &newStrings, &displayName))
    {
        if (selected == L"en_US") {
            ZERROR(L"Language en_US unavailable");
            return false;
        }
        ZWARN(L"Cannot load language '%s', using en_US", selected.c_str());
        selected = L"en_US";
        newStrings.clear();
        displayName.clear();
        if (!_loadLanguageFile(selected, &newStrings, &displayName))
            return false;
    }

    const auto count = newStrings.size();
    {
        ZLockGuard guard(&m_mutex);
        m_currentStrings.swap(newStrings);
        m_currentLanguage = selected;
        if (!displayName.empty())
            m_displayNames[selected] = displayName;
    }
    ZINFO(L"Language switched to '%s', strings=%d", selected.c_str(), (int)count);
    _notifyChanged();
    return true;
}

long ZLangService::addChangeListener(const ZLangChangedListener& listener)
{
    ZLockGuard guard(&m_mutex);
    long handle = m_nextListenerHandle++;
    m_listeners[handle] = listener;
    return handle;
}

bool ZLangService::removeChangeListener(long handle)
{
    ZLockGuard guard(&m_mutex);
    return m_listeners.erase(handle) > 0;
}

void ZLangService::_notifyChanged()
{
    std::vector<ZLangChangedListener> snapshot;
    {
        ZLockGuard guard(&m_mutex);
        for (std::map<long, ZLangChangedListener>::const_iterator it = m_listeners.begin(); it != m_listeners.end(); ++it)
            snapshot.push_back(it->second);
    }
    for (size_t i = 0; i < snapshot.size(); ++i)
    {
        if (snapshot[i])
            snapshot[i](m_currentLanguage);
    }
}

const ZChar* ZLangService::T(const ZChar* key) const
{
    if (!key)
        return ZTEXT("");

    ZLockGuard guard(&m_mutex);
    std::map<ZString, ZString>::const_iterator it = m_currentStrings.find(key);
    if (it != m_currentStrings.end())
        return it->second.c_str();

    return key;
}

ZString ZLangService::format(const ZChar* key, ...) const
{
    ZString text = T(key);
    // 注意：text 指向 map 内部，加锁复制一份再格式化，避免格式化过程中语言切换导致悬空
    ZString snapshot = text;

    va_list args;
    va_start(args, key);
    ZString result = zbase_utils::vformat1024(snapshot.c_str(), args);
    va_end(args);
    return result;
}

int ZLangService::stringCount() const
{
    ZLockGuard guard(&m_mutex);
    return (int)m_currentStrings.size();
}

void ZLangService::dumpStrings(std::map<ZString, ZString>* out) const
{
    if (!out)
        return;
    ZLockGuard guard(&m_mutex);
    *out = m_currentStrings;
}