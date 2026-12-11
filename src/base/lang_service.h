#pragma once

// 多语言服务：语言文件为 exe 同目录 lang\<语言名>.xml，运行时可切换、免重启。
// XML 格式：
//   <Lang name="zh-CN" displayName="简体中文">
//     <Strings>
//       <S key="menu.restore">还原窗口</S>
//       ...
//     </Strings>
//   </Lang>
// T(key) 未命中时返回 key 本身并记 WARN，保证界面永远有可见文案。

#include "base_utils.h"

#include <vector>
#include <map>
#include <functional>

class ZLangService
{
public:
    // 初始化：langDirectory 为语言文件目录；defaultLanguage 为默认语言名（如 L"zh-CN"）
    static bool initializeInstance(const ZString& langDirectory, const ZString& defaultLanguage);
    static void finalizeInstance();
    static ZLangService* instance();

    // 当前语言名
    ZString currentLanguage() const;
    // 目录中全部可用语言（按 displayName 排序），元素为语言名
    bool listAvailableLanguages(std::vector<ZString>* languages) const;
    // 语言显示名（如 "简体中文"），取不到时返回语言名本身
    ZString languageDisplayName(const ZString& language) const;

    // 切换语言：加载对应 XML 并触发监听器；成功返回 true
    bool setLanguage(const ZString& language);

    // 语言切换监听（UI 刷新用）；在调用 setLanguage 的线程上回调
    typedef std::function<void (const ZString& language)> ZLangChangedListener;
    long addChangeListener(const ZLangChangedListener& listener);
    bool removeChangeListener(long handle);

    // 取文案；未命中返回 key 本身
    const ZChar* T(const ZChar* key) const;
    // 取文案并格式化（printf 风格）
    ZString format(const ZChar* key, ...) const;
    // 导出当前语言全部文案（WebUI 多语言渲染用）
    void dumpStrings(std::map<ZString, ZString>* out) const;

    // 文案条目总数（调试/统计用）
    int stringCount() const;

protected:
    ZLangService();
    ~ZLangService();

    bool _loadLanguageFile(const ZString& language, std::map<ZString, ZString>* strings, ZString* displayName);
    void _notifyChanged();

    ZString m_langDirectory;
    ZString m_currentLanguage;
    std::map<ZString, ZString> m_currentStrings;
    std::map<ZString, ZString> m_displayNames;     // language -> displayName
    mutable ZMutex m_mutex;

    std::map<long, ZLangChangedListener> m_listeners;
    long m_nextListenerHandle;
};

// 常用宏：界面/菜单文案取值
#define ZT(key) (::ZLangService::instance() ? ::ZLangService::instance()->T(key) : (key))
#define ZTF(key, ...) (::ZLangService::instance() ? ::ZLangService::instance()->format(key, ##__VA_ARGS__) : ZString(key))