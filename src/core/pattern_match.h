#pragma once

// 窗口匹配模式（对应原版 Profile 的标题/类名匹配规则）：
// - 大小写不敏感
// - '*' 匹配任意长度（含空），'?' 匹配单个字符
// - 标题模式支持 '|' 分隔的多个候选，命中其一即匹配
// - 标题模式以 '^' 开头表示取反（候选不命中才算匹配）
// - 标题模式为"子串语义"：标题中存在与模式匹配的任意子串即算命中
//   （实现上等价于把每个候选包成 *候选* 后做全匹配）
// - 类名模式为全匹配语义：空模式 = 不限制

#include "base_utils.h"

namespace zpattern
{
    // 通配符全匹配（大小写不敏感，支持 * 和 ?）
    bool wildcardMatch(const ZString& text, const ZString& pattern);

    // 标题模式匹配；pattern 为空表示不限制（恒真）
    bool matchTitle(const ZString& title, const ZString& pattern);

    // 类名模式匹配；pattern 为空表示不限制（恒真）
    bool matchClass(const ZString& className, const ZString& pattern);
}