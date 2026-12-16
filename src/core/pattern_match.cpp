#include "pattern_match.h"

#include <cwctype>
#include <vector>

namespace zpattern
{

// 迭代回溯通配符匹配：* 贪婪吃任意段，失配时回到最近一个 * 重试
static bool _wildcardMatchRaw(const ZChar* s, const ZChar* p)
{
    const ZChar* ss = NULL;
    const ZChar* pp = NULL;

    /* 经典回溯通配：循环条件仅看 *s；模式提前耗尽时靠 ss 回溯分支推进
       （旧条件 *s && *p 使纯 "*" / 尾随 * 模式对非空文本恒假） */
    while (*s)
    {
        if (*p == ZTEXT('?') || towlower(*s) == towlower(*p))
        {
            ++s;
            ++p;
        }
        else if (*p == ZTEXT('*'))
        {
            pp = p;
            ++p;
            ss = s;
        }
        else if (ss)
        {
            s = ++ss;
            p = pp + 1;
        }
        else
        {
            return false;
        }
    }

    while (*p == ZTEXT('*'))
        ++p;

    return !*s && !*p;
}

bool wildcardMatch(const ZString& text, const ZString& pattern)
{
    if (pattern.empty())
        return text.empty();
    return _wildcardMatchRaw(text.c_str(), pattern.c_str());
}

bool matchTitle(const ZString& title, const ZString& pattern)
{
    if (pattern.empty())
        return true;

    std::vector<ZString> alternatives;
    zbase_utils::splitString(pattern.c_str(), &alternatives, ZTEXT('|'));

    for (size_t i = 0; i < alternatives.size(); ++i)
    {
        ZString alt = alternatives[i];
        if (alt.empty())
            continue;

        bool negated = false;
        if (alt[0] == ZTEXT('^'))
        {
            negated = true;
            alt = alt.substr(1);
        }
        if (alt.empty())
            continue;

        // 子串语义等价于 *候选* 全匹配
        ZString wrapped;
        wrapped += ZTEXT('*');
        wrapped += alt;
        wrapped += ZTEXT('*');

        bool hit = _wildcardMatchRaw(title.c_str(), wrapped.c_str());
        if (negated)
            hit = !hit;

        if (hit)
            return true;
    }

    return false;
}

bool matchClass(const ZString& className, const ZString& pattern)
{
    if (pattern.empty())
        return true;
    return _wildcardMatchRaw(className.c_str(), pattern.c_str());
}

} // namespace zpattern