#include "base_utils.h"
#include "log_service.h"

extern "C"
{
#include "md5.h"
};

#include <algorithm>
#include <ctime>
#include <cerrno>
#include <cstdarg>
#include <sys/timeb.h>

#if defined(_WIN32) || defined(_WIN64)
#include <LMErr.h>
#include <Psapi.h>
#include <ShlObj.h>
#include <Shlwapi.h>
#pragma comment(lib, "Shlwapi.lib")
#pragma comment(lib, "psapi.lib")
#endif

#include <MLang.h>
#include <MMSystem.h>
#pragma comment(lib, "Winmm.lib")

#include <winnetwk.h> // 需要链接 Mpr.lib
#pragma comment(lib, "Mpr.lib") // 必须链接这个库

#if !defined(ZTAI5_DISABLE_OPENCC)
#include "opencc.h"
    #if defined(_WIN64)
        #pragma comment(lib, "opencc64.lib")
    #else
        #pragma comment(lib, "opencc.lib")
    #endif
#endif //#if !defined(ZTAI5_DISABLE_OPENCC)


int zbase_utils::validateRange(int val, int min, int max)
{
    if (val < min)
        val = min;
    if (val > max)
        val = max;
    return val;
}

bool zbase_utils::setClipboardText(const ZString& text)
{
    HGLOBAL memory = GlobalAlloc(
        GMEM_MOVEABLE,
        (text.size() + 1) * sizeof(ZChar));
    if (!memory)
        return false;

    void* data = GlobalLock(memory);
    if (!data)
    {
        GlobalFree(memory);
        return false;
    }
    memcpy(data, text.c_str(), (text.size() + 1) * sizeof(ZChar));
    GlobalUnlock(memory);

    bool success = false;
    if (OpenClipboard(NULL))
    {
        success = EmptyClipboard()
            && SetClipboardData(CF_UNICODETEXT, memory) != NULL;
        CloseClipboard();
    }

    // SetClipboardData 成功后由系统接管内存；失败时仍由调用方释放。
    if (!success)
        GlobalFree(memory);
    return success;
}

const ZChar* zbase_utils::skipStart(const ZChar* string, const ZChar* start)
{
    const ZChar* p1 = string;
    const ZChar* p2 = start;
    
    while (*p1 && *p2 && *p1 == *p2)
    {
        ++ p1;
        ++ p2;
    }

    if (!*p2)
        return p1;
    else
        return NULL;
}


const ZChar* zbase_utils::skipSpacesAndCrlfs(const ZChar* string, int* crlfCount)
{
    const ZChar* p = string;
    while (*p)
    {
        const ZChar* x = skipCrlfs(p, crlfCount);
        if (x != p)
        {
            p = x;
        }
        else if (!zisspace(*p))
        {
            break;
        }
        else
        {
            ++ p;
        }
    }

    return p;
}


const ZChar* zbase_utils::skipCrlfs(const ZChar* string, int* crlfCount)
{
    const ZChar* p = string;
    while (*p)
    {
        bool isNewLine = false;
        if (*p == ZTEXT('\r') && *(p+1) == ZTEXT('\n')) // Windows
        {
            isNewLine = true;
            p += 2;
        }
        else if (*p == ZTEXT('\r') && *(p+1) != ZTEXT('\n')) // Mac
        {
            isNewLine = true;
            p += 1;
        }
        else if (*p == ZTEXT('\n')) // Linux
        {
            isNewLine = true;
            p += 1;
        }

        if (isNewLine)
        {
            if (crlfCount)
                *crlfCount += 1;
        }
        else
        {
            break;
        }
    }

    return p;
}

const ZChar* zbase_utils::skipSpaces(const ZChar* string)
{
    const ZChar* p = string;
    while (*p)
    {
        if (!zisspace(*p))
            break;
        ++ p;
    }

    return p;
}

const ZChar* zbase_utils::skipAnyOf(const ZChar* string, const ZChar* skips)
{
    const ZChar* p = string;
    while (*p)
    {
        if (!zstrchr(skips, *p))
            break;
        ++ p;
    }

    return p;
}


const ZChar* zbase_utils::skipAnyOf(const ZChar* string, bool (*skip)(ZChar c))
{
    const ZChar* p = string;
    while (*p)
    {
        if (!skip(*p))
            break;
        ++ p;
    }

    return p;
}

bool zbase_utils::startsWith(const ZChar* string, const ZChar* start, bool ignoreCase)
{
    size_t len = zstrlen(start);
    if (ignoreCase)
        return 0 == zstrnicmp(string, start, len);
    else
        return 0 == zstrncmp(string, start, len);
}


bool zbase_utils::startsWith(const ZChar* string, const ZString& start, bool ignoreCase /*= false*/)
{
    size_t len = start.size();
    if (ignoreCase)
        return 0 == zstrnicmp(string, start.c_str(), len);
    else
        return 0 == zstrncmp(string, start.c_str(), len);
}

bool zbase_utils::startsWithAnyOf(const ZChar* string, const ZChar* starts)
{
    if (!*string)
        return false;
    
    if (zstrchr(starts, *string))
        return true;

    return false;
}

bool zbase_utils::endsWith(const ZChar* string, size_t length, const ZChar* end)
{
    size_t endLen = zstrlen(end);
    if (length < endLen)
        return false;

    const ZChar* test = string + (length - endLen);
    if (0 == zstrncmp(test, end, endLen))
        return true;

    return false;
}


bool zbase_utils::endsWith(const ZString& string, const ZString& end)
{
    size_t endLen = end.size();
    if (string.size() < endLen)
        return false;

    const ZChar* test = string.data() + (string.size() - endLen);
    if (0 == zstrncmp(test, end.c_str(), endLen))
        return true;

    return false;
}

bool zbase_utils::endsWith(const ZString& string, const ZChar* end)
{
    return endsWith(string.c_str(), string.size(), end);
}

bool zbase_utils::endsWithAnyOf(const ZChar* string, size_t length, const ZChar* ends)
{
    if (!*string)
        return false;

    const ZChar* stringEnd = string + length - 1;
    if (zstrchr(ends, *stringEnd))
        return true;

    return false;
}

bool zbase_utils::endsWithAnyOf(const ZString& string, const ZChar* ends)
{
    return endsWithAnyOf(string.c_str(), string.size(), ends);
}

ZString zbase_utils::trimLeft(const ZChar* string, const ZChar* trims)
{    
    const ZChar* p = string;
    while (*p)
    {
        if (!zstrchr(trims, *p))
            break;
        ++p;
    }
 
    ZString ret;
    if (*p)
        ret.assign(p);

    return ret;
}


ZString zbase_utils::trimRight(const ZChar* string, size_t length, const ZChar* trims)
{
    const ZChar* b = string;
    const ZChar* e = string + length;
    const ZChar* p = e - 1;
    while (p >= b)
    {
        if (!zstrchr(trims, *p))
            break;
        --p;
    }

    ZString ret;
    if (p < e)
        ret.assign(b, p - b);

    return ret;
}

ZString& zbase_utils::trimRight(ZString* string, const ZChar* trims)
{
    while (!string->empty())
    {
        if (!zstrchr(trims, *string->rbegin()))
            break;

        string->resize(string->size() - 1);
    }

    return *string;
}

ZString zbase_utils::trimRight(const ZString& string, const ZChar* trims)
{
    return trimRight(string.c_str(), string.size(), trims);
}

ZString zbase_utils::trim(const ZChar* string, size_t length, const ZChar* trims)
{
    const ZChar* b = string;
    const ZChar* e = string + length;
    const ZChar* beg = b;
    while (beg < e)
    {
        if (!zstrchr(trims, *beg))
            break;
        ++beg;
    }
    const ZChar* end = e - 1;
    while (end >= b)
    {
        if (!zstrchr(trims, *end))
            break;
        --end;
    }

    ZString ret;
    if (beg <= end)
        ret.assign(beg, end - beg + 1);

    return ret;
}

ZString zbase_utils::extractBetween(const ZChar* string, size_t length, const ZChar* opener, const ZChar* closer)
{
    ZString ret;

    const ZChar* b = string;
    const ZChar* e = string + length;

    const ZChar* beg = zstrstr(b, opener);
    if (!beg)
        return ret;
    beg += zstrlen(opener);
    if (beg >= e)
        return ret;

    const ZChar* end = zstrstr(beg, closer);
    if (!end)
        return ret;

    ret.assign(beg, end - beg);

    return ret;
}


ZString zbase_utils::toLower(const ZString& from)
{
    ZString to = from;
    toLower(&to);
    return to;
}


ZString& zbase_utils::toLower(ZString* s)
{
    for (size_t i = 0; i < s->size(); ++i)
    {
        ZChar& c = (*s)[i];
        if (c >= ZTEXT('A') && c <= ZTEXT('Z'))
            c = ZTEXT('a') + c - ZTEXT('A');
    }
    return *s;
}

ZString zbase_utils::toUpper(const ZString& from)
{
    ZString to = from;
    toUpper(&to);
    return to;
}


ZString zbase_utils::repeat(const ZChar* string, int n)
{
	ZString s;
	for (int i = 0; i < n; ++i)
		s.append(string);
	return s;
}

ZString& zbase_utils::toUpper(ZString* s)
{
    for (size_t i = 0; i < s->size(); ++i)
    {
        ZChar& c = (*s)[i];
        if (c >= ZTEXT('a') && c <= ZTEXT('z'))
            c = ZTEXT('A') + c - ZTEXT('a');
    }
    return *s;
}

ZString zbase_utils::extractBetween(const ZChar* string, size_t length, ZChar opener, ZChar closer)
{
    ZString ret;
    
    const ZChar* b = string;
    const ZChar* e = string + length;

    const ZChar* beg = zstrchr(b, opener);
    if (!beg)
        return ret;
    beg += 1;
    if (beg >= e)
        return ret;

    const ZChar* end = zstrchr(beg, closer);
    if (!end)
        return ret;
    ret.assign(beg, end - beg);

    return ret;
}

//inline int hex2int(ZChar d) 
//{
//    return (d) <= ZTEXT('9') ? ((d) - ZTEXT('0')) : ((d) - ZTEXT('a') + 10);
//}

inline int hex2int(ZChar d) 
{
    return (d & 0x1f) + ((d >> 6) * 0x19) - 0x10;
}

inline int hex2int(unsigned char d) 
{
    return (d & 0x1f) + ((d >> 6) * 0x19) - 0x10;
}

bool zbase_utils::hexStringToBytes(const ZChar* string, std::string* bytes)
{
    const ZChar* p = string;
    while (*p)
    {
        ZChar a = *(p);
        ZChar b = *(p+1);
        if (!b)
            return false;

        unsigned char byte = (hex2int(a) << 4) | hex2int(b);
        bytes->push_back(byte);

        p += 2;
    }

    return true;
}

bool zbase_utils::hexStringToBytes(const char* string, size_t len, std::string* bytes)
{
    const unsigned char* p = (const unsigned char*)string;
    const unsigned char* e = p + len;
    while (p < e)
    {
        unsigned char a = *(p);
        unsigned char b = *(p+1);
        if (!b)
            return false;

        unsigned char byte = (hex2int(a) << 4) | hex2int(b);
        bytes->push_back(byte);

        p += 2;
    }

    return true;
}

zuint8_t zbase_utils::hexStringToByte(const ZChar* string)
{
    if (!string || !*string)
        return 0;

    ZChar a = *(string);
    ZChar b = *(string + 1);
    if (!b)
        return 0;

    zuint8_t byte = (hex2int(a) << 4) | hex2int(b);
    return byte;
}

void zbase_utils::bytesToHexString(const char* bytes, size_t len, ZString* string, ZChar splitByte)
{
    if (len == 0)
        return;

    string->resize(len * 2 + 1);
    if (splitByte)
        string->resize(string->size() + (len - 1));

    ZChar* pout = (ZChar*)string->data();

    unsigned char* pin = (unsigned char*)bytes;

    const ZChar* hex = ZTEXT("0123456789ABCDEF");
    for(size_t i = 0; i < len; ++i)
    {
        if (i != 0 && splitByte)
        {
            pout[0] = splitByte;
            pout[1] = hex[(*(pin+i)>>4) & 0xF];
            pout[2] = hex[ *(pin+i)     & 0xF];
            pout +=3; 
        }
        else
        {
            pout[0] = hex[(*(pin+i)>>4) & 0xF];
            pout[1] = hex[ *(pin+i)     & 0xF];
            pout +=2;
        }
    }
    (*string)[string->size() - 1] = 0;
    string->resize(string->size() - 1);
}

void zbase_utils::splitString(const ZChar* string, std::vector<ZString>* result, ZChar splitter)
{
    const ZChar* start = string;
    const ZChar* p = string;
    while (*p)
    {
        if (*p == splitter)
        {
            result->push_back(ZString(start, p - start));
            start = p + 1;
        }
        ++ p;
    }
    if (*start)
        result->push_back(start);
}


void zbase_utils::splitIntString(const ZChar* string, std::vector<int>* result, ZChar splitter)
{
    std::vector<ZString> strs;
    splitString(string, &strs, splitter);

    for (size_t i = 0; i < strs.size(); ++i)
        result->push_back(zstrtoi(strs[i].c_str()));
}

ZString zbase_utils::joinIntString(const std::vector<int>& ints, ZChar seperator)
{
    ZString result;
    for (size_t i = 0; i < ints.size(); ++i)
    {
        if (i != 0 && seperator)
            result.append(1, seperator);

        result += zbase_utils::format1024(ZTEXT("%d"), ints[i]);
    }

    return result;
}


bool zbase_utils::contains(const std::vector<ZString>& strs, const ZString& test)
{
    for (int i = 0; i < strs.size(); ++i)
    {
        if (strs[i] == test)
            return true;
    }
    return false;
}

ZString zbase_utils::joinIntString(const std::map<int,int>& ints, ZChar seperator)
{
    ZString string;
    std::map<int,int>::const_iterator it = ints.begin();
    for (; it != ints.end(); ++it)
    {
        string += zbase_utils::format1024(ZTEXT("%d:%d"), it->first, it->second);
        if (seperator)
            string.append(1, seperator);
    }    
    if (!string.empty())
        string.resize(string.size() - 1);

    return string;
}

void zbase_utils::splitIntString(const ZChar* string, std::map<int,int>* result, ZChar splitter)
{
    std::vector<ZString> kvList;
    zbase_utils::splitString(string, &kvList, splitter);
    if (kvList.empty())
        return;

    std::vector<ZString> kv;
    for (size_t i = 0; i < kvList.size(); ++i)
    {
        kv.clear();
        zbase_utils::splitString(kvList[i].c_str(), &kv, ZTEXT(':'));
        if (kv.size() != 2)
            continue;
        int k = _wtoi(kv[0].c_str());
        int v = _wtoi(kv[1].c_str());
        (*result)[k] = v;
    }
}

bool zbase_utils::isInteger(const ZChar* string)
{
    if (!*string)
        return false;

    const ZChar* p = string;
    if (*p == ZTEXT('-') || *p == ZTEXT('+'))
        ++ p;

    for (; *p; ++p)
    {
        if (!zisdigit(*p))
            return false;
    }

    return true;
}


bool zbase_utils::isIntegerHex(const ZChar* string)
{
    if (!*string)
        return false;

    const ZChar* p = string;
    for (; *p; ++p)
    {
        if (!zisxdigit(*p))
            return false;
    }

    return true;
}

bool zbase_utils::hasHexPrefix(const ZChar* s)
{
    if (!s)
        return false;
    if (*s == ZTEXT('0') && *(s + 1) == ZTEXT('x'))
        return true;
    return false;
}


bool zbase_utils::hasColorPrefix(const ZChar* string)
{
    return *string == ZTEXT('#');
}

bool zbase_utils::isNumber(const ZChar* string)
{
    const ZChar* p = string;
    if (!*p)
        return false;

    if (*p == ZTEXT('-') || *p == ZTEXT('+'))
        ++ p;

    for (; *p; ++p)
    {
        if (!zisdigit(*p) && *p != ZTEXT('.'))
            return false;
    }

    return true;
}

double zbase_utils::stringToDouble(const ZChar* string)
{
    ZChar fixed[100] = {0};
    ZChar* r = fixed;
    const ZChar* p = string;
    while (*p)
    {
        if (*p >= ZTEXT('０') && *p <= ZTEXT('９'))
            *r = ZTEXT('0') + (*p - ZTEXT('０'));
        else
            *r = *p;
        ++ p;
        ++ r;
    }
    return zstrtof(fixed);
}

int zbase_utils::stringToInt(const ZChar* s)
{
    if (!s)
        return 0;
    if (*s == ZTEXT('0') && *(s + 1) == ZTEXT('x'))
        return zstrtol(s + 2, NULL, 16);
    else if (*s == ZTEXT('#'))
        return zstrtol(s + 1, NULL, 16);
    else
        return zstrtoi(s);
}

size_t zbase_utils::replaceAll(ZString* string, const ZChar* from, const ZChar* to, bool left_token, bool right_token)
{
    static ZString s_from;
    s_from = from;
    return replaceAll(string, s_from, to, left_token, right_token);
}

size_t zbase_utils::replaceAll(ZString* string, const ZString& from, const ZChar* to, bool left_token, bool right_token)
{
    size_t n = 0;
    size_t p = 0;
    size_t toLen = zstrlen(to);
    size_t fromLen = from.size();

    while (true)
    {
        p = string->find(from, p);
        if (p >= string->length() || p == string->npos)
            break;

        bool beforeIsTokenEdge = false;
        bool afterIsTokenEdge = false;
        if (left_token)
        {
            ZChar beforeChar = 0;
            if (p > 0)
                beforeChar = string->at(p - 1);
            if (!beforeChar || beforeChar <= 127 || beforeChar == ZTEXT('　'))
                beforeIsTokenEdge = true;
        }
        if (right_token)
        {
            ZChar afterChar = 0;
            if (p + fromLen < string->length())
                afterChar = string->at(p + fromLen);

            if (!afterChar || afterChar <= 127 || afterChar == ZTEXT('　'))
                afterIsTokenEdge = true;
        }

        if ((!left_token || beforeIsTokenEdge) && 
            (!right_token || afterIsTokenEdge))
        {
            string->replace(p, fromLen, to, toLen);
            n += 1;
            p += toLen;
        }
        else
        {
            p += fromLen;
        }
    }
    return n;
}

std::string zbase_utils::format1024(const char* fmt, ...)
{
    std::string str;
    va_list args;
    va_start(args, fmt);
    vformat1024(&str, fmt, args);
    va_end(args);
    return str;
}

std::wstring zbase_utils::format1024(const wchar_t* fmt, ...)
{
    std::wstring str;
    va_list args;
    va_start(args, fmt);
    vformat1024(&str, fmt, args);
    va_end(args);
    return str;
}

std::wstring& zbase_utils::format1024(std::wstring* str, const wchar_t* fmt, ...)
{
    va_list args;
    va_start(args, fmt);
    ZChar buf[1024] = { 0 };
    _vsnwprintf(buf, 1023, fmt, args);
    va_end(args);
    str->append(buf);
    return *str;
}

std::string& zbase_utils::format1024(std::string* str, const char* fmt, ...)
{
    va_list args;
    va_start(args, fmt);
    char buf[1024] = { 0 };
    _vsnprintf(buf, 1023, fmt, args);
    va_end(args);
    str->append(buf);
    return *str;
}


std::wstring zbase_utils::vformat1024(const wchar_t* fmt, va_list args)
{
    ZChar buf[1024] = { 0 };
    _vsnwprintf(buf, 1023, fmt, args);
    return buf;
}

std::wstring& zbase_utils::vformat1024(std::wstring* str, const wchar_t* fmt, va_list args)
{
    ZChar buf[1024] = { 0 };
    _vsnwprintf(buf, 1023, fmt, args);
    str->append(buf);
    return *str;
}

std::string zbase_utils::vformat1024(const char* fmt, va_list args)
{
    char buf[1024] = { 0 };
    _vsnprintf(buf, 1023, fmt, args);
    return buf;
}

std::string& zbase_utils::vformat1024(std::string* str, const char* fmt, va_list args)
{
    char buf[1024] = { 0 };
    _vsnprintf(buf, 1023, fmt, args);
    str->append(buf);
    return *str;
}

std::string zbase_utils::stripUtf8Bom(const std::string& text)
{
    if (text.size() >= 3 &&
        (unsigned char)text[0] == 0xEF &&
        (unsigned char)text[1] == 0xBB &&
        (unsigned char)text[2] == 0xBF)
    {
        return text.substr(3);
    }

    return text;
}

size_t zbase_utils::codePageToWstring(const std::string& mbs, std::wstring* wcs, int codepage)
{
    return codePageToWstring(mbs.data(), mbs.size(), wcs, codepage);
}

size_t zbase_utils::codePageToWstringStrict(const std::string& mbs, std::wstring* wcs, int codepage)
{
    return codePageToWstringStrict(mbs.data(), mbs.size(), wcs, codepage);
}

std::string zbase_utils::wstringToCodePage(const std::wstring& wcs, int codepage /*= CP_ACP*/)
{
    std::string str;
    wstringToCodePage(wcs, &str, codepage);
    return str;
}

size_t zbase_utils::codePageToWstring(const char* mbs, int mbsLen, std::wstring* wcs, int codepage)
{
    if (!mbs || mbsLen <= 0)
        return 0;

    int need_len = MultiByteToWideChar(codepage, 0, mbs, mbsLen, NULL, 0);
    if (need_len <= 0)
        return 0;

    size_t old_len = wcs->size();
    wcs->resize(old_len + need_len + 1);

    wchar_t* buf = (wchar_t*)wcs->data() + old_len;
    int len = MultiByteToWideChar(codepage, 0, mbs, mbsLen, buf, need_len);
    if (len <= 0)
    {
        wcs->resize(old_len);
        return 0;
    }

    if (len >= need_len)
        len = need_len;
    buf[len] = 0;
    wcs->resize(old_len + len);

    return len;
}

size_t zbase_utils::codePageToWstringStrict(const char* mbs, int mbsLen, std::wstring* wcs, int codepage)
{
    if (!mbs || mbsLen <= 0)
        return 0;

    // 用严格模式验证输入字节，避免 UTF-8 探测把非法序列静默替换后当成成功。
    int need_len = MultiByteToWideChar(codepage, MB_ERR_INVALID_CHARS, mbs, mbsLen, NULL, 0);
    if (need_len <= 0)
        return 0;

    size_t old_len = wcs->size();
    wcs->resize(old_len + need_len + 1);

    wchar_t* buf = (wchar_t*)wcs->data() + old_len;
    int len = MultiByteToWideChar(codepage, MB_ERR_INVALID_CHARS, mbs, mbsLen, buf, need_len);
    if (len <= 0)
    {
        wcs->resize(old_len);
        return 0;
    }

    if (len >= need_len)
        len = need_len;
    buf[len] = 0;
    wcs->resize(old_len + len);

    return len;
}

// https://blog.csdn.net/littlefang/article/details/43964773
std::wstring zbase_utils::chineseSimpleToTranditional(const std::wstring& wcs)
{
    std::wstring out(wcs.size() * 2, L'0');
    wchar_t* buf = (wchar_t*)out.data();

    WORD languageID = MAKELANGID(LANG_CHINESE, SUBLANG_CHINESE_SIMPLIFIED);
    LCID locale = MAKELCID(languageID, SORT_CHINESE_PRCP);
    int ret = LCMapStringW(locale,
        LCMAP_TRADITIONAL_CHINESE,
        wcs.c_str(),
        wcs.size(),
        buf,
        out.size());
    
    out.resize(ret);
    return out;
}

std::wstring zbase_utils::chineseTranditionalToSimple(const std::wstring& wcs)
{
    std::wstring out(wcs.size() * 2, L'0');
    wchar_t* buf = (wchar_t*)out.data();

    WORD languageID = MAKELANGID(LANG_CHINESE, SUBLANG_CHINESE_SIMPLIFIED);
    LCID locale = MAKELCID(languageID, SORT_CHINESE_PRCP);
    int ret = LCMapStringW(locale,
        LCMAP_SIMPLIFIED_CHINESE,
        wcs.c_str(),
        wcs.size(),
        buf,
        out.size());
    
    out.resize(ret);
    return out;
}

#if !defined(ZTAI5_DISABLE_OPENCC)
struct _OpenCC
{
    _OpenCC(const ZChar* configName)
    {
        //ZString dllPath = zbase_utils::currentModuleSubPath(ZTEXT("opencc.dll"));
        //LoadLibraryW(dllPath.c_str());

        ZChar dllDirectory[1024+1] = { 0 };
        GetDllDirectoryW(1024, dllDirectory);

        ZString moduleDir = zbase_utils::currentModuleSubPath(ZTEXT(""));
        SetDllDirectoryW(moduleDir.c_str());

        ZString path = zbase_utils::currentModuleSubPath(configName);
        m_opencc = opencc_open_w(path.c_str());
        if ((opencc_t)-1 == m_opencc)
        {
          if (const char* p = opencc_error())
          {
            ZString error = zbase_utils::codePageToWstring(p, CP_UTF8);
            ZERROR(ZTEXT("Opencc_open('%s') failed, error=%s"), path.c_str(), error.c_str());
          }
        }
        SetDllDirectoryW(dllDirectory);
    }

    ~_OpenCC()
    {
        //opencc_close(m_opencc);
        m_opencc = NULL;
    }

    operator opencc_t() const
    {
        return m_opencc;
    }

    opencc_t m_opencc;
};

std::wstring zbase_utils::chineseSimpleToTranditionalOpenCC(const std::wstring& s)
{
    static _OpenCC s_opencc(ZTEXT("opencc\\s2tw.json"));

    std::string sUtf8;
    wstringToCodePage(s, &sUtf8, CP_UTF8);

    std::string twUtf8(sUtf8.size() * 2, '\0');
    size_t twLen = opencc_convert_utf8_to_buffer(s_opencc, sUtf8.c_str(), sUtf8.size(), (char*)twUtf8.data());
    if (twLen == 0 || twLen == -1)
      return s;
    twUtf8.resize(twLen);

    ZString tw = codePageToWstring(twUtf8, CP_UTF8);
    return tw;
}


std::wstring zbase_utils::chineseTranditionalToSimpleOpenCC(const std::wstring& tw)
{
    static _OpenCC s_opencc(ZTEXT("opencc\\t2s.json"));

    std::string twUtf8;
    wstringToCodePage(tw, &twUtf8, CP_UTF8);

    std::string sUtf8(twUtf8.size() * 2, '\0');
    size_t sLen = opencc_convert_utf8_to_buffer(s_opencc, twUtf8.c_str(), twUtf8.size(), (char*)sUtf8.data());
    if (sLen == 0 || sLen == -1)
      return tw;
    sUtf8.resize(sLen);

    std::wstring s = codePageToWstring(sUtf8, CP_UTF8);
    return s;
}
#endif //#if !defined(ZTAI5_DISABLE_OPENCC)


// 手动将半角平假名转换为半角片假名
wchar_t HiraganaToKatakana(wchar_t hiragana)
{
    if (hiragana >= 0xFF66 && hiragana <= 0xFF9D)
        return hiragana + 0x60;

    return hiragana;
}

std::wstring zbase_utils::japaneseHiraganaToHalfKatakana(const std::wstring& from)
{
    int bufferSize = LCMapStringW(LOCALE_SYSTEM_DEFAULT, LCMAP_HALFWIDTH|LCMAP_KATAKANA, from.c_str(), from.size(), NULL, 0);

    std::wstring to;
    to.resize(bufferSize + 1);

    // 分配半角字符缓冲区
    wchar_t* toBuf = (wchar_t*)to.c_str();

    // 执行全角到半角的转换
    LCMapStringW(LOCALE_SYSTEM_DEFAULT, LCMAP_HALFWIDTH|LCMAP_KATAKANA, from.c_str(), from.size(), toBuf, bufferSize);

    //// 将半角平假名转换为半角片假名
    //for (int i = 0; halfBuf[i] != 0; i++)
    //    halfBuf[i] = HiraganaToKatakana(halfBuf[i]);

    to = to.c_str();
    return to;    
}


std::string zbase_utils::japaneseHiraganaToHalfKatakanaCodepage(const std::wstring& from, int codepage)
{
    std::wstring to = japaneseHiraganaToHalfKatakana(from);
    std::string toA = wstringToCodePage(to, codepage);
    return toA;
}


std::wstring zbase_utils::japaneseKatakanaToFullHiragana(const std::wstring& from)
{
    int bufferSize = LCMapStringW(LOCALE_SYSTEM_DEFAULT, LCMAP_FULLWIDTH|LCMAP_HIRAGANA, from.c_str(), from.size(), NULL, 0);

    std::wstring to;
    to.resize(bufferSize + 1);

    // 分配半角字符缓冲区
    wchar_t* toBuf = (wchar_t*)to.c_str();

    // 执行全角到半角的转换
    LCMapStringW(LOCALE_SYSTEM_DEFAULT, LCMAP_FULLWIDTH|LCMAP_HIRAGANA, from.c_str(), from.size(), toBuf, bufferSize);

    //// 将半角平假名转换为半角片假名
    //for (int i = 0; halfBuf[i] != 0; i++)
    //    halfBuf[i] = HiraganaToKatakana(halfBuf[i]);

    to = to.c_str();
    return to;    
}

std::string zbase_utils::japaneseKatakanaToFullHiraganaCodepage(const std::wstring& from, int codepage /*= 932*/)
{
    std::wstring to = japaneseKatakanaToFullHiragana(from);
    std::string toA = wstringToCodePage(to, codepage);
    return toA;
}

size_t zbase_utils::wstringToCodePage(const std::wstring& wcs, std::string* mbs, int codepage)
{
    if (wcs.empty())
        return 0;

    int need_len = WideCharToMultiByte(codepage, 0, wcs.data(), wcs.length(), NULL, 0, NULL, NULL);
    if (need_len <= 0)
        return 0;

    size_t old_len = mbs->size();
    mbs->resize(old_len + need_len + 1);

    char* buf = (char*)mbs->data() + old_len;
    int len = WideCharToMultiByte(codepage, 0, wcs.data(), wcs.length(), buf, need_len, NULL, NULL);
    if (len <= 0)
    {
        mbs->resize(old_len);
        return 0;
    }

    if (len >= need_len)
        len = need_len;
    buf[len] = 0;
    mbs->resize(old_len + len);

    return len;
}


std::wstring zbase_utils::codePageToWstring(const std::string& mbs, int codepage)
{
    std::wstring wstr;
    codePageToWstring(mbs, &wstr, codepage);
    return wstr;
}

zint64_t zbase_utils::microsecondsTick()
{
#if defined(_WIN32) || defined(_WIN64)
    LARGE_INTEGER ticksPerSecond = { 0 };
    LARGE_INTEGER ticks = { 0 };
    if (!ticksPerSecond.QuadPart)
        QueryPerformanceFrequency(&ticksPerSecond);
    QueryPerformanceCounter(&ticks);
    ULONGLONG microseconds = (ticks.QuadPart * 1000 * 1000) / ticksPerSecond.QuadPart;
    return microseconds;
#else
    struct timeval tv;
    gettimeofday(&tv, NULL);
    cint64_t ts = (uint64_t)tv.tv_sec * 1000 * 1000 + tv.tv_usec;
    return ts;
#endif
}

zint64_t zbase_utils::millisecondsSinceEpoch()
{
    timeb tb = { 0, 0, 0, 0 };
    ftime(&tb);

    zint64_t ms = tb.time;
    ms *= 1000;
    ms += tb.millitm;

    return ms;
}

ZString zbase_utils::utcSecondsToDatetimeString(time_t utcSeconds, bool includeMs, unsigned short ms)
{
    struct tm tv;

#if defined(_WIN32) || defined(_WIN32)
    localtime_s(&tv, &utcSeconds);
#else
    localtime_r(&utcSeconds, &tv);
#endif

    ZString ret = zbase_utils::format1024(ZTEXT("%04d-%02d-%02d %02d:%02d:%02d.%03d"),
        tv.tm_year + 1900,
        tv.tm_mon + 1,
        tv.tm_mday,
        tv.tm_hour,
        tv.tm_min,
        tv.tm_sec,
        ms);

    if (!includeMs)
        ret.resize(19);

    return ret;
}


ZString zbase_utils::utcSecondsToDatetimeFileName(time_t utcSeconds, bool includeMs, unsigned short ms)
{
    struct tm tv;

#if defined(_WIN32) || defined(_WIN32)
    localtime_s(&tv, &utcSeconds);
#else
    localtime_r(&utcSeconds, &tv);
#endif

    ZString ret = zbase_utils::format1024(ZTEXT("%04d-%02d-%02d %02d.%02d.%02d.%03d"),
        tv.tm_year + 1900,
        tv.tm_mon + 1,
        tv.tm_mday,
        tv.tm_hour,
        tv.tm_min,
        tv.tm_sec,
        ms);

    if (!includeMs)
        ret.resize(19);

    return ret;
}

ZString zbase_utils::localDatetimeString(bool includeMs) 
{
    timeb tb = { 0, 0, 0, 0 };
    ftime(&tb);
    return utcSecondsToDatetimeString(tb.time, includeMs, tb.millitm);
}




ZString zbase_utils::localDatetimeFileName(bool includeMs /*= true*/)
{
    timeb tb = { 0, 0, 0, 0 };
    ftime(&tb);
    return utcSecondsToDatetimeFileName(tb.time, includeMs, tb.millitm);
}


zuint64_t dateTimeFromFileTime(const FILETIME& t)
{
    ULARGE_INTEGER ui = { 0 }; 
    ui.LowPart   = t.dwLowDateTime; 
    ui.HighPart  = t.dwHighDateTime; 
    ui.QuadPart -= 116444736000000000;
    ui.QuadPart /= 10;

    return ui.QuadPart;
}

zuint64_t zbase_utils::currentFileTime()
{
    FILETIME t = { 0 };
    GetSystemTimeAsFileTime(&t);
    return dateTimeFromFileTime(t);
}

bool zbase_utils::pathGetTimes(const ZString& path, zuint64_t * createTime, zuint64_t * modifyTime, zuint64_t* accessTime)
{
    WIN32_FILE_ATTRIBUTE_DATA data = { 0 };
    if (FALSE == GetFileAttributesExW(path.c_str(), GetFileExInfoStandard, &data))
        return false;

    if (accessTime)
        *accessTime = dateTimeFromFileTime(data.ftLastAccessTime);
    if (createTime)
        *createTime =  dateTimeFromFileTime(data.ftCreationTime);
    if (modifyTime)
        *modifyTime = dateTimeFromFileTime(data.ftLastWriteTime);
    return true;
}


// taken from spdlog
zuint64_t zbase_utils::currentThreadId()
{
#ifdef _WIN32
    return ::GetCurrentThreadId();
#elif __linux__
#if defined(__ANDROID__) && defined(__ANDROID_API__) && (__ANDROID_API__ < 21)
#   define SYS_gettid __NR_gettid
#endif
    return static_cast<size_t>(syscall(SYS_gettid));
#elif __FreeBSD__
    long tid;
    thr_self(&tid);
    return static_cast<size_t>(tid);
#elif __APPLE__
    cuint64_t tid = 0;
    pthread_threadid_np(NULL, &tid);
    return tid;
#else // Default to standard C++11 (other Unix)
#   error "zbase_utils::currentThreadId not implemented"
#endif
}


ZString zbase_utils::currentThreadIdString()
{
    return format1024(ZTEXT("%llu"), currentThreadId());
}


zuint32_t zbase_utils::currentProcessId()
{
#if defined(_WIN32) || defined(_WIN64)
    return GetCurrentProcessId();
#else
    return getpid();
#endif
}

ZString zbase_utils::currentProcessIdString()
{
    return format1024(ZTEXT("%llu"), currentProcessId());
}

// 辅助：不区分大小写的字符串前缀匹配
bool StartsWithIgnoreCase(const std::wstring& str, const std::wstring& prefix) {
    if (str.length() < prefix.length()) return false;
    return _wcsnicmp(str.c_str(), prefix.c_str(), prefix.length()) == 0;
}

ZString zbase_utils::getProcessLocalPath(HANDLE hProcess) {
    wchar_t buffer[MAX_PATH+1] = { 0 };
    DWORD size = MAX_PATH;

    // 1. 获取 Win32 格式路径 (尝试让系统自己解决)
    // flag=0 会尝试返回 DOS 路径 (E:\...), 如果成功直接返回
    if (QueryFullProcessImageNameW(hProcess, 0, buffer, &size)) {
        std::wstring path = buffer;
        // 如果系统直接给了 E:\... 这种格式，直接收工
        if (path.length() > 2 && path[1] == L':') {
            return path;
        }
    }

    // 2. 如果上面失败或返回了 UNC (\\IP\Share\...)，我们需要手动映射
    // 重新获取 Native 路径以防万一
    size = MAX_PATH;
    if (!QueryFullProcessImageNameW(hProcess, PROCESS_NAME_NATIVE, buffer, &size)) {
        return L"";
    }
    std::wstring nativePath = buffer; // e.g., \Device\Mup\192.168.3.100\e\Game.exe

    // 3. 处理网络路径 (\Device\Mup\...)
    std::wstring uncPath;
    if (StartsWithIgnoreCase(nativePath, L"\\Device\\Mup\\")) {
        // 转换为标准 UNC: \\192.168.3.100\e\Game.exe
        uncPath = L"\\" + nativePath.substr(11);
    }
    // 4. 处理本地路径 (\Device\HarddiskVolumeX\...)
    else {
        // 之前的 QueryDosDevice 逻辑依然适用于本地盘，这里略过，
        // 假设重点解决网络盘问题
    }

    if (!uncPath.empty()) {
        // 遍历所有盘符 A-Z
        DWORD drives = GetLogicalDrives();
        for (wchar_t drive = L'A'; drive <= L'Z'; ++drive) {
            if (drives & (1 << (drive - L'A'))) {
                wchar_t driveStr[] = { drive, L':', 0 };
                wchar_t remoteName[MAX_PATH] = { 0 };
                DWORD remoteSize = MAX_PATH;

                // 核心：查询该盘符连接到了哪里
                DWORD result = WNetGetConnectionW(driveStr, remoteName, &remoteSize);
                if (result == NO_ERROR) {
                    // remoteName 应该是 \\192.168.3.100\e
                    std::wstring sRemote = remoteName;

                    // 检查 UNC 路径是否以这个共享路径开头
                    if (StartsWithIgnoreCase(uncPath, sRemote)) {
                        // 匹配成功！替换头部
                        // uncPath: \\192.168.3.100\e\Game.exe
                        // sRemote: \\192.168.3.100\e
                        // Result:  E:\Game.exe

                        // 注意处理斜杠：如果 sRemote 结尾没有斜杠，要小心
                        std::wstring relative = uncPath.substr(sRemote.length());
                        return std::wstring(driveStr) + relative;
                    }
                }
            }
        }
        // 如果没找到映射盘符，这就真的是一个纯 UNC 路径，只能返回原始 UNC
        return uncPath;
    }

    return nativePath;
}

int main() {
    // 你的测试逻辑...
    return 0;
}

/*
// 获取进程的本地文件路径（自动将内核路径转换为盘符路径）
ZString zbase_utils::getProcessLocalPath(HANDLE hProcess) {

    wchar_t localPath[MAX_PATH + 1] = { 0 };
    //if (GetModuleFileNameExW(hProcess, NULL, localPath, MAX_PATH))
    //{
    //    if (0 != wcsncmp(localPath, L"\\\\", 2))
    //        return localPath;
    //}
    // flag=0 会尝试返回 DOS 路径 (E:\...), 如果成功直接返回
    DWORD size = MAX_PATH;
    if (QueryFullProcessImageNameW(hProcess, 0, localPath, &size)) {
        std::wstring path = localPath;
        // 如果系统直接给了 E:\... 这种格式，直接收工
        if (path.length() > 2 && path[1] == L':') {
            return path;
        }
    }

    wchar_t devicePath[MAX_PATH + 1] = { 0 };
    // 1. 获取原生内核路径 (格式: \Device\HarddiskVolumeX\Path\To\File.exe)
    // 注意：使用 PROCESS_NAME_NATIVE 标志
    if (!QueryFullProcessImageNameW(hProcess, PROCESS_NAME_NATIVE, devicePath, &size)) {
        return L"";
    }
    std::wstring sDevicePath = devicePath;

    // 2. 获取所有盘符 (C:\, D:\, E:\ ...)
    wchar_t drives[512] = { 0 };
    if (!GetLogicalDriveStringsW(511, drives)) {
        return L"";
    }

    // 3. 遍历盘符，找到匹配的设备名
    wchar_t* pDrive = drives;
    while (*pDrive) {
        // 去掉反斜杠，变成 "C:" 格式
        std::wstring driveName = pDrive;
        if (*driveName.rbegin() == L'\\')
            driveName.resize(driveName.size() - 1);

        // 查询该盘符对应的内核设备名 (如 "C:" -> "\Device\HarddiskVolume1")
        wchar_t targetPath[MAX_PATH] = { 0 };
        if (QueryDosDeviceW(driveName.c_str(), targetPath, MAX_PATH)) {
            std::wstring sTargetPath = targetPath;

            // 4. 比对：如果进程路径以该设备名开头
            if (sDevicePath.find(sTargetPath) == 0) {
                // 替换头部：把 "\Device\HarddiskVolumeX" 换成 "C:"
                return driveName + sDevicePath.substr(sTargetPath.length());
            }
        }

        // 移动到下一个盘符
        pDrive += wcslen(pDrive) + 1;
    }

    // 如果没找到匹配的盘符（极少见），返回原始内核路径
    return sDevicePath;
}
*/


ZString zbase_utils::idProcessPath(zuint32_t pid)
{
    ZString path;

#if defined(_WIN32) || defined(_WIN64)
    HANDLE handle = OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, FALSE, pid);
    WCHAR buf[2048 + 1] = { 0 };
    if (NULL != handle) 
    {
        path = getProcessLocalPath(handle);
        CloseHandle(handle);
    }
#elif defined(__APPLE__)
    char buf[2048 + 1] = { 0 };
    ::proc_pidpath(pid, buf, 2048);
    path = buf;
#else // __LINUX
    char proc_exe[1024];
    sprintf(proc_exe, "/proc/%d/exe", pid);

    char buf[2048 + 1] = { 0 };
    ::readlink(proc_exe, buf, 2048);
    path = buf;
#endif

    return path;
}


ZString zbase_utils::currentProcessPath()
{
    return idProcessPath(currentProcessId());
}

#if defined(_WIN32) || defined(_WIN64)
extern "C" IMAGE_DOS_HEADER __ImageBase;
#else
static void __dummy_function()
{
	if (time(NULL) == 0)
        ::printf("wont_printf");
}
#endif //#if defined(_WIN32) || defined(_WIN64)


ZString zbase_utils::currentProcessSubPath(const ZString& subPath)
{
    ZString dir = pathGetParent(currentProcessPath());
    ZString path = pathAppend(dir, subPath);
    return path;
}

ZString zbase_utils::currentModulePath()
{
#if defined(_WIN32) || defined(_WIN64)
	WCHAR buf[1024*2 + 1] = { 0 };
	GetModuleFileNameW((HMODULE)&__ImageBase, buf, 1024*2);
    return buf;
#else//#elif defined(__APPLE__)
	Dl_info info = { "", NULL, "", NULL };
	int ret = ::dladdr((const void*)&__dummy_function, &info);
	if (ret && info.dli_fname)
		path = info.dli_fname;
    return path;
#endif
}

ZString zbase_utils::currentModuleDirectory()
{
    ZString modulePath = currentModulePath();
    return pathGetParent(modulePath);
}

ZString zbase_utils::currentModuleSubPath(const ZString& subPath)
{
    ZString dir = currentModuleDirectory();
    ZString path = pathAppend(dir, subPath);
    return path;
}

ZString zbase_utils::testInstanceSuffix()
{
    wchar_t buf[64] = { 0 };
    DWORD n = GetEnvironmentVariableW(L"ZTRAYIT_TEST_INSTANCE_SUFFIX", buf, 63);
    if (n == 0 || n >= 63)
        return ZString();
    ZString s(buf);
    if (s.empty() || s.size() > 32)
        return ZString();
    for (size_t i = 0; i < s.size(); ++i)
    {
        wchar_t c = s[i];
        bool ok = (c >= L'a' && c <= L'z') || (c >= L'A' && c <= L'Z') || (c >= L'0' && c <= L'9') || c == L'-' || c == L'_';
        if (!ok)
            return ZString();
    }
    return s;
}

unsigned zbase_utils::startupOptFlags()
{
    wchar_t buf[128] = { 0 };
    DWORD n = GetEnvironmentVariableW(L"ZTRAYIT_STARTUP_OPT", buf, 127);
    if (n == 0 || n >= 127)
        return ZSTARTUP_OPT_DEFAULT;
    ZString s(buf);
    if (s.empty())
        return ZSTARTUP_OPT_DEFAULT;
    bool numeric = true;
    for (size_t i = 0; i < s.size(); ++i)
    {
        if (s[i] < L'0' || s[i] > L'9') { numeric = false; break; }
    }
    if (numeric)
        return (unsigned)_wtoi(s.c_str());
    unsigned flags = 0;
    size_t i = 0;
    while (i < s.size())
    {
        while (i < s.size() && (s[i] == L',' || s[i] == L';' || s[i] == L' ' || s[i] == L'\t'))
            i++;
        size_t j = i;
        while (j < s.size() && s[j] != L',' && s[j] != L';' && s[j] != L' ' && s[j] != L'\t')
            j++;
        if (j > i)
        {
            ZString tok = s.substr(i, j - i);
            for (size_t k = 0; k < tok.size(); ++k)
            {
                if (tok[k] >= L'A' && tok[k] <= L'Z')
                    tok[k] = (wchar_t)(tok[k] - L'A' + L'a');
            }
            if (tok == ZTEXT("bg")) flags |= ZSTARTUP_OPT_BG;
            else if (tok == ZTEXT("shell")) flags |= ZSTARTUP_OPT_SHELL;
            else if (tok == ZTEXT("overlap")) flags |= ZSTARTUP_OPT_OVERLAP;
            else if (tok == ZTEXT("all")) flags |= (ZSTARTUP_OPT_BG | ZSTARTUP_OPT_SHELL | ZSTARTUP_OPT_OVERLAP);
        }
        i = j;
    }
    return flags;
}

ZString zbase_utils::pathEnsureDirectoryLastSlash(const ZString& dir)
{
    ZString fixed = dir;
    pathEnsureDirectoryLastSlash(&fixed);
    return fixed;
}

ZString& zbase_utils::pathEnsureDirectoryLastSlash(ZString* dir)
{
    bool isEmpty = dir->empty();
    if (isEmpty)
        return *dir;

    size_t len = dir->size();
    ZChar slash = zbase_utils::pathSlashCharactor();
    ZChar last = (*dir)[len - 1];
    if (last != slash)
        dir->push_back(slash);

    return *dir;
}

ZChar zbase_utils::pathSlashCharactor() 
{
#if defined(_WIN32) || defined(_WIN64)
    return ZTEXT('\\');
#else
    return '/';
#endif
}


bool zbase_utils::isPathSlashCharactor(ZChar c)
{
#if defined(_WIN32) || defined(_WIN64)
    return c == ZTEXT('\\') || c == ZTEXT('/');
#else
    return c == ZTEXT('/');
#endif
}

ZString zbase_utils::pathSlashString() 
{
    return ZString(1, pathSlashCharactor()); 
}

ZString zbase_utils::pathGetTempPath(bool unique, const ZString& prefix, const ZString& suffix)
{
    ZChar dir[1024+1] = { 0 };
    DWORD len = GetTempPathW(1024, dir);
    if (len > 1024 || len == 0)
        return ZTEXT("");

    zuint64_t totalMs = zbase_utils::millisecondsSinceEpoch();
    ZString uniqueString;
    if (unique || prefix.empty())
        uniqueString = zbase_utils::utcSecondsToDatetimeFileName(totalMs / 1000, false, 0);

    ZString fileName = prefix;
    if (!fileName.empty() && !uniqueString.empty())
    {
         fileName += ZTEXT("-");
         fileName += uniqueString;
    }
    fileName += suffix;

    ZString path = zbase_utils::pathAppend(dir, fileName);

    return path;
}

ZString zbase_utils::pathGetParent(const ZString& path) 
{
    if (path.empty())
        return ZTEXT("");

    const ZChar* b = path.c_str();
    const ZChar* e = b + path.size();
    const ZChar* p = e;

	//Skip last slash
	if (!*p || isPathSlashCharactor(*p) && p >= b)
		-- p;
	if (!*p || isPathSlashCharactor(*p) && p >= b)
		-- p;
	if (p < b)
		return ZTEXT("");

    ZChar slash = zbase_utils::pathSlashCharactor();
    while (p >= b && !isPathSlashCharactor(*p))
        --p;

    if (p <= b)
        return ZTEXT("");

    ZString dir(b, p - b + 1);
    return dir;
}


ZString zbase_utils::pathGetFileName(const ZString& path, bool withExtension)
{
    if (path.empty())
        return ZTEXT("");

    const ZChar* b = path.c_str();
    const ZChar* e = b + path.size();
    const ZChar* p = e - 1;
    if (isPathSlashCharactor(*p))
    {
        -- e;
        -- p;
    }

    ZChar slash = zbase_utils::pathSlashCharactor();
    while (p >= b && !isPathSlashCharactor(*p))
        --p;

    ZString name;
    if (p <= b)
        name = path;
    else
        name.assign(p + 1, e - p - 1);

    if (!withExtension)
    {
        ZString nameWithExtension;
        size_t x = name.find_last_of(ZTEXT('.'));
        if (x != name.npos)
            nameWithExtension = name.substr(0, x);
        else
            nameWithExtension = name;
        return nameWithExtension;
    }
    else
    {
        return name;
    }
}


ZString zbase_utils::pathGetExtension(const ZString& path)
{
    if (path.empty())
        return ZTEXT("");

    const ZChar* b = path.c_str();
    const ZChar* e = b + path.size();
    const ZChar* p = e;

    ZChar slash = zbase_utils::pathSlashCharactor();
    while (p >= b && !isPathSlashCharactor(*p))
        --p;

    size_t slashPos = p - b;
    if (p <= b)
        slashPos = path.npos;

    ZString extension;
    size_t dotPos = path.find_last_of(ZTEXT('.'));
    if (dotPos != path.npos && (slashPos == path.npos || dotPos > slashPos))
        extension = path.substr(dotPos);

    return extension;
}

bool zbase_utils::pathIsAbsolute(const ZString& path)
{
    if (path.empty())
        return false;

    if (path[0] == ZTEXT('.'))
        return false;

    if (path[0] == ZTEXT('/'))
        return true;

    if (path.size() >= 3 && path[1] == ZTEXT(':'))
        return true;

    ZChar buf[10] = { 0 };
    zstrncpy(buf, path.c_str(), 10);
    if (zstrchr(buf, ZTEXT(':')))
        return true;

    return false;
}


bool zbase_utils::pathIsDirectory(const ZString& path)
{
    return PathIsDirectoryW(path.c_str());
}

bool zbase_utils::pathCreateDirectory(const ZString& dir) 
{
#if defined(WIN32) || defined(_WIN32)
    int r = ::_wmkdir(dir.c_str());
#else
    int r = ::mkdir(dir.c_str(), 0777);
#endif

    if (r != 0 && errno != EEXIST)
        return false;

    return true;
}


bool zbase_utils::pathRename(const ZString& from, const ZString& to)
{
    return TRUE == MoveFileW(from.c_str(), to.c_str());
}

#if !defined(_WIN32) && !defined(_WIN64)
//https://gist.github.com/JonathonReinhart/8c0d90191c38af2dcadb102c4e202950
int mkdir_p(const char *path)
{
    if (!path || !path[0])
        return -1;

    /* Adapted from http://stackoverflow.com/a/2336245/119527 */
    const size_t len = strlen(path);
    char _path[MAX_PATH];
    char *p;

    errno = 0;

    /* Copy string so its mutable */
    if (len > sizeof(_path) - 1) {
        errno = ENAMETOOLONG;
        return -1;
    }
    strcpy(_path, path);

    /* Iterate the string */
    for (p = _path + 1; *p; p++) {
        if (*p == '/') {
            /* Temporarily truncate */
            *p = '\0';

            if (::mkdir(_path, 0777) != 0) {
                if (errno != EEXIST)
                    return -1;
            }

            *p = '/';
        }
    }

    if (::mkdir(_path, 0777) != 0) {
        if (errno != EEXIST)
            return -1;
    }

    return 0;
}
#endif //#if !defined(_WIN32) && !defined(_WIN64)


bool zbase_utils::pathCreateDirectoryRecursive(const ZString& dir)
{
#if defined(_WIN32) || defined(_WIN64)
	ZString dirFixed = zbase_utils::pathEnsureSlashsAreBack(dir);
    int error = SHCreateDirectoryExW(NULL, dirFixed.c_str(), NULL);
#else
    mkdir_p(dir.c_str());
#endif
    return pathIsDirectory(dir);
}

ZString zbase_utils::pathAppend(const ZString& dir, const ZString& node)
{
    ZString path = zbase_utils::pathEnsureDirectoryLastSlash(dir);
    path += node;
    return path;
}

ZString zbase_utils::pathNormalize(const ZString& path, bool tolower)
{
    ZChar buf[1024+1] = { 0 };
    PathCanonicalizeW(buf, path.c_str());

    ZString normalPath = buf;
    if (tolower)
        zbase_utils::toLower(&normalPath);

    return normalPath;
}

ZString zbase_utils::pathWithDifferentExtension(const ZString& path, const ZString& ext)
{
    ZString dir = zbase_utils::pathGetParent(path);
    ZString name = zbase_utils::pathGetFileName(path);
    ZString nameNoExt = zbase_utils::pathGetFileName(name, false);
    ZString ret = zbase_utils::format1024(ZTEXT("%s%s%s"), dir.c_str(), nameNoExt.c_str(), ext.c_str());
    return ret;
}


ZString zbase_utils::pathGetSubPath(const ZString& path, const ZString& relativeTo, bool* gotSubPath)
{
	if (gotSubPath)
		*gotSubPath = false;

	//ZString pathFixed = path;
	//pathEnsureSlashsAreBack(&pathFixed);

	//ZString relativeToFixed = relativeTo;
	//pathEnsureSlashsAreBack(&relativeToFixed);

	const ZString& pathFixed = path;
	const ZString& relativeToFixed = relativeTo;

	if (0 != zstrnicmp(pathFixed.c_str(), relativeToFixed.c_str(), relativeToFixed.size()))
		return path;

	if (gotSubPath)
		*gotSubPath = true;
	return pathFixed.substr(relativeToFixed.size());
}

ZString& zbase_utils::pathEnsureSlashsAreBack(ZString* path)
{
    for (size_t i = 0; i < path->size(); ++i)
    {
        if ((*path)[i] == ZTEXT('/'))
            (*path)[i] = ZTEXT('\\');
    }
    return *path;
}


ZString zbase_utils::pathEnsureSlashsAreBack(const ZString& path)
{
    ZString ret = path;
    pathEnsureSlashsAreBack(&ret);
    return ret;
}

ZString& zbase_utils::pathEnsureSlashsAreForward(ZString* path)
{
    for (size_t i = 0; i < path->size(); ++i)
    {
        if ((*path)[i] == ZTEXT('\\'))
            (*path)[i] = ZTEXT('/');
    }
    return *path;
}


ZString zbase_utils::pathEnsureSlashsAreForward(const ZString& path)
{
    ZString ret = path;
    pathEnsureSlashsAreForward(&ret);
    return ret;
}

bool zbase_utils::pathExists(const ZString& path)
{
    if (path.empty())
        return false;

#if defined(_WIN32) || defined(_WIN64)
    return TRUE == PathFileExistsW(path.c_str());
#else
    return ::access(path.c_str(), 4) == 0;
#endif
}


bool zbase_utils::fileDelete(const ZString& path)
{
#if defined(_WIN32) || defined(_WIN64)
    return TRUE == DeleteFileW(path.c_str());
#else
    return ::remove(path.c_str()) == 0;
#endif
}

//bool zbase_utils::readFile(const char* f, std::string* data)
//{
//    FILE* fp = fopen(f, "r+b");
//    if (!fp)
//        return false;
//
//    fseek(fp, 0, SEEK_END);
//    long len = ftell(fp);
//    if (len < 0)
//    {
//        fclose(fp);
//        return false;
//    }
//    fseek(fp, 0, SEEK_SET);
//    
//    if (len > 0)
//    {
//        size_t oldSize = data->size();
//        data->resize(oldSize + len  + 1);
//        (*data)[oldSize + len] = 0;
//
//        char* buf = (char*)data->data();
//        fread(buf, len, 1, fp);
//        fclose(fp);
//
//        data->resize(oldSize + len);
//    }
//
//    return true;
//}


bool zbase_utils::fileRead(const ZChar* path, std::string* data)
{
    FILE* fp = _wfopen(path, ZTEXT("rb"));
    if (!fp)
        return false;

    fseek(fp, 0, SEEK_END);
    long len = ftell(fp);
    if (len < 0)
    {
        fclose(fp);
        return false;
    }
    fseek(fp, 0, SEEK_SET);
    
    if (len > 0)
    {
        size_t oldSize = data->size();
        data->resize(oldSize + len  + 1);
        (*data)[oldSize + len] = 0;

        char* buf = (char*)data->data();
        fread(buf, len, 1, fp);
        data->resize(oldSize + len);
    }
    fclose(fp);

    return true;
}

bool zbase_utils::fileReadN(const ZChar* path, int offset, void* data, size_t need)
{
    if (offset < 0)
        return false;

    if (need < 0)
        return false;

    FILE* fp = _wfopen(path, ZTEXT("rb"));
    if (!fp)
        return false;

    fseek(fp, 0, SEEK_END);
    long len = ftell(fp);
    if (len < offset + need)
    {
        fclose(fp);
        return false;
    }
    fseek(fp, offset, SEEK_SET);
    
    bool success = false;
    if (len > 0)
        success = (1 == fread(data, need, 1, fp));

    fclose(fp);

    return success;
}


bool zbase_utils::fileReadN(const ZString& path, int offset, void* data, size_t len)
{
    return fileReadN(path.c_str(), offset, data, len);
}

bool zbase_utils::fileRead(const ZString& path, std::string* data)
{
    //std::string pathA = zbase_utils::wstringToCodePage(path);
    return fileRead(path.c_str(), data);
}

bool zbase_utils::fileReadToWString(const ZString& path, ZString* wstr, int expectedCodepage, int* actualCodepage)
{
    return fileReadToWString(path.c_str(), wstr, expectedCodepage, actualCodepage);
}


int zbase_utils::fileGetSize(const ZString& path)
{
    FILE* fp = _wfopen(path.c_str(), ZTEXT("r+b"));
    if (!fp)
        return -1;

    fseek(fp, 0, SEEK_END);
    long len = ftell(fp);
    fclose(fp);

    return len;
}

zuint64_t _dateTimeFromFileTime(const FILETIME& t)
{
    ULARGE_INTEGER ui = { 0 }; 
    ui.LowPart   = t.dwLowDateTime; 
    ui.HighPart  = t.dwHighDateTime; 
    ui.QuadPart -= 116444736000000000;
    ui.QuadPart /= 10;

    return ui.QuadPart;
}
bool zbase_utils::fileGetTimes(const ZString& path, zuint64_t* createTime, zuint64_t* modifyTime, zuint64_t* accessTime)
{
    if (accessTime)
        *accessTime = 0;
    if (createTime)
        *createTime = 0;
    if (modifyTime)
        *modifyTime = 0;

    WIN32_FILE_ATTRIBUTE_DATA data = { 0 };
    if (FALSE == GetFileAttributesExW(path.c_str(), GetFileExInfoStandard, &data))
        return false;

    if (accessTime)
        *accessTime = _dateTimeFromFileTime(data.ftLastAccessTime);
    if (createTime)
        *createTime = _dateTimeFromFileTime(data.ftCreationTime);
    if (modifyTime)
        *modifyTime =  _dateTimeFromFileTime(data.ftLastWriteTime);

    return true;
}

zuint64_t zbase_utils::fileGetModifyTime(const ZString& path)
{
    zuint64_t modifyTime = 0;
    zbase_utils::fileGetTimes(path, NULL, &modifyTime, NULL);
    return modifyTime;
}

int zbase_utils::detectCodepage(const char* data, size_t len, int defaultCodepae)
{
    int codepage = defaultCodepae;

    ::CoInitializeEx(NULL,COINIT_MULTITHREADED); // init COM

    IMultiLanguage2* pIMultiLanguage2 = NULL;
    HRESULT hr = CoCreateInstance(CLSID_CMultiLanguage, NULL, CLSCTX_INPROC_SERVER, IID_IMultiLanguage2, (void**)&pIMultiLanguage2);
    if (hr == S_OK)  
    {
        DetectEncodingInfo encoding[10] =  { 0 };
        INT dataSize = len;
        INT scores = 10;
        hr = pIMultiLanguage2->DetectInputCodepage(MLDETECTCP_NONE, 0, (CHAR*)data,  &dataSize, encoding, &scores);  
        if (hr == S_OK)
            codepage = encoding[0].nCodePage;
        pIMultiLanguage2->Release(); 
    }
    ::CoUninitialize();

    return codepage;
}

bool zbase_utils::fileWrite(const ZString& path, const std::string& data)
{
    return fileWrite(path, data.data(), data.size());
}


bool zbase_utils::fileAppend(const ZString& path, const void* data, size_t len)
{
    FILE* fp = zfopen(path.c_str(), ZTEXT("a+b"));
    if (!fp)
        return false;
    
    size_t written = fwrite(data, len, 1, fp);
    fclose(fp);

    if (data && len && written != 1)
        return false;

    return true;
}

bool zbase_utils::fileWrite(const ZString& path, const void* data, size_t len)
{
    FILE* fp = zfopen(path.c_str(), ZTEXT("wb"));
    if (!fp)
        return false;
    
    size_t written = fwrite(data, len, 1, fp);
    fclose(fp);

    if (data && len && written != 1)
        return false;

    return true;
}

bool zbase_utils::fileWriteWStringToMultiBytesFile(const ZString& path, const ZString& wstr, int codepage)
{
    std::string str = zbase_utils::wstringToCodePage(wstr, codepage);
    return fileWrite(path, str);
}

bool zbase_utils::envGetSwitch(const char* name, bool defaultValue)
{
    const char* p = getenv(name);
    if (!p || !*p)
        return defaultValue;

    if (0 == strcmp(p, "0") || 0 == strcmp(p, "false") || 0 == strcmp(p, "no"))
        return false;

    return true;
}


ZString zbase_utils::envGetString(const char* name, const ZString& defaultValue)
{
    const char* p = getenv(name);
    if (!p || !*p)
        return defaultValue;

    ZString r = zbase_utils::codePageToWstring(p, CP_ACP);
    return r;
}

static bool FHexCharValid(char c)
{
	if (c >= '0' && c <= '9' ||
		c >= 'A' && c <= 'F' ||
		c >= 'a' && c <= 'f' ||
		c == '?')
		return true;
	else
		return false;
}

static bool FHexDecoder(const char* Src, unsigned char* Dec)
{
	char HighC, LowC;	
    int i = 0;
	HighC = Src[i * 2], LowC = Src[i * 2 + 1];
	if (!FHexCharValid(LowC) || !FHexCharValid(HighC))
		return false;

	HighC -= '0';
	if (HighC > 9) HighC -= 7;
	if (HighC > 0xf) HighC -= 0x20;
	
    LowC -= '0';
	if (LowC > 9) LowC -= 7;
	if (LowC > 0xf) LowC -= 0x20;

	*Dec = (HighC << 4) | LowC;

	return true;
}

bool zbase_utils::matchBytes(zuint8_t* bytes, const char* pattern)
{
    const char* p = pattern;
    const zuint8_t* a = bytes;
    while (*p)
    {
        if (isspace(*p))
        {
            ++ p;
        }
        else if (*p == '?')
        {
            ++ p;
            if (*p == '?')
                ++ p;
            ++ a;
        }
        else
        {
            zuint8_t hex = 0;
            if (!FHexDecoder(p, &hex))
                return false;
            if (*a != hex)
                return false;

            a += 1;
            p += 2;
        }
    }

    return true;
}

int zbase_utils::randBetween(int minv, int maxv)
{
    return minv + rand() % (maxv - minv + 1);
}

ZString zbase_utils::calcFileMd5(const ZString& path)
{
    MD5_CTX ctx;
    MD5_Init(&ctx);

    int fileSize = zbase_utils::fileGetSize(path);
    if (fileSize <= 0)
        return ZTEXT("");

    FILE* fp = _wfopen(path.c_str(), L"rb");
    if (!fp)
        return ZTEXT("");

    int bufSize = 1024*1024*2;
    char* buf = new char[bufSize];

    int leftSize = fileSize;
    while (leftSize)
    {
        int readSize = leftSize;
        if (readSize > bufSize)
            readSize = bufSize;

        int n = fread(buf, readSize, 1, fp);
        if (n != 1)
            break;

        leftSize -= readSize;
        MD5_Update(&ctx, buf, readSize);
    }

    delete [] buf;
    fclose(fp);

    if (leftSize)
        return ZTEXT("");

    unsigned char result[16] = { 0 };
    MD5_Final(result, &ctx);

    ZString resultString;
    zbase_utils::bytesToHexString((const char*)result, 16, &resultString, ZTEXT('\0'));
    return resultString;
}

bool zbase_utils::fileReadToWString(const ZChar* path, ZString* wstr, int expectedCodepage, int* actualCodepage)
{
    size_t wstrOldSize = wstr->size();

    std::string data;
    if (!fileRead(path, &data))
        return false;

    if (data.size() >= 2 && 
        (unsigned char)data[0] == 0xFF && 
        (unsigned char)data[1] == 0xFE) // FF FE
    {
        if (actualCodepage) 
            *actualCodepage = CP_UTF16LE;
        wstr->append((const wchar_t*)(data.data() + 2), (data.size()-2)/2);
    }
    else if (data.size() >= 3 && 
        (unsigned char)data[0] == 0xEF && 
        (unsigned char)data[1] == 0xBB &&
        (unsigned char)data[2] == 0xBF)//EF BB BF
    {
        if (actualCodepage) 
            *actualCodepage = CP_UTF8;
        zbase_utils::codePageToWstring(data.data() + 3, wstr, CP_UTF8);
    }
    else
    {
        if (expectedCodepage < 0)
            expectedCodepage = zbase_utils::detectCodepage(data.data(), data.size(), CP_ACP);

        if (actualCodepage) 
            *actualCodepage = expectedCodepage;
        zbase_utils::codePageToWstring(data, wstr, expectedCodepage);
    }

    return true;
}

int zbase_utils::lastSystemErrorCode()
{
#if defined(WIN32) || defined(_WIN32)
    return GetLastError();
#else
    return errno;
#endif
}

ZString zbase_utils::codeErrorMessage(int error)
{
#if defined(_WIN32) || defined(_WIN64)
    DWORD dwFormatFlags =
        FORMAT_MESSAGE_ALLOCATE_BUFFER |
        FORMAT_MESSAGE_FROM_SYSTEM |
        FORMAT_MESSAGE_IGNORE_INSERTS;

    HMODULE hModule = NULL;
    if (error >= NERR_BASE && error <= MAX_NERR)
    {
        hModule = LoadLibraryExA("netmsg.dll", NULL, LOAD_LIBRARY_AS_DATAFILE);
        if (hModule != NULL)
            dwFormatFlags |= FORMAT_MESSAGE_FROM_HMODULE;
    }

    LPWSTR lpMsgBuf = NULL;
    DWORD dwRet = FormatMessageW(
        dwFormatFlags,
        hModule,
        DWORD(error),
        MAKELANGID(LANG_NEUTRAL, SUBLANG_DEFAULT), // Default language
        (LPWSTR)&lpMsgBuf,
        0,
        NULL);

    if (dwRet == 0 || !lpMsgBuf || !lpMsgBuf[0])
    {
        if (lpMsgBuf)
            LocalFree(lpMsgBuf);
        return zbase_utils::format1024(ZTEXT("Unknown Win32 Error(%d)"), error);
    }

    std::wstring result = lpMsgBuf;
    LocalFree(lpMsgBuf);

    while (!result.empty())
    {
        WCHAR c = result[result.size() - 1];
        if (c == L'\r' || c == L'\n')
            break;
        result.resize(result.size() - 1);
    }
    
    return result;
#else
    char buf[1024+1] = { 0 };
    strerror_r(error, buf, 1024);
    buf[1024] = 0;
    return buf;
#endif
}

ZString zbase_utils::pathAppend(const ZString& dir, const ZString& node1, const ZString& node2, const ZString& node3)
{
    return pathAppend(pathAppend(dir, node1, node2), node3);
}

ZString zbase_utils::pathAppend(const ZString& dir, const ZString& node1, const ZString& node2)
{
    return pathAppend(pathAppend(dir, node1), node2);
}


bool zbase_utils::versionStringSplit(const ZChar* lpVersion, zuint16_t* v1, zuint16_t *v2, zuint16_t* v3, zuint16_t* v4)
{
    if (v1) *v1 = 0;
    if (v2) *v2 = 0;
    if (v3) *v3 = 0;
    if (v4) *v4 = 0;

    if (lpVersion == NULL)
        return false;

    ZChar splitter = ZTEXT(',');
    if (!zstrchr(lpVersion, splitter) &&
         zstrchr(lpVersion, ZTEXT('.')))
    {
         splitter = ZTEXT('.');
    }

    std::vector<ZString> vs;
    zbase_utils::splitString(lpVersion, &vs, splitter);

    if (vs.size() >= 1)
        *v1 = zstrtoi(vs[0].c_str());
    if (vs.size() >= 2)
        *v2 = zstrtoi(vs[1].c_str());
    if (vs.size() >= 3)
        *v3 = zstrtoi(vs[2].c_str());
    if (vs.size() >= 4)
        *v4 = zstrtoi(vs[3].c_str());

    return true;
}

int zbase_utils::versionStringCompare(const ZChar* lpVersion1, const ZChar* lpVersion2)
{
    zuint16_t a1, a2, a3, a4;
    zuint16_t b1, b2, b3, b4;

    versionStringSplit(lpVersion1, &a1, &a2, &a3, &a4);
    versionStringSplit(lpVersion2, &b1, &b2, &b3, &b4);

    zuint64_t va = 0;
    zuint64_t vb = 0;
    zuint16_t* pa = (zuint16_t*)&va;
    pa[3] = a1;
    pa[2] = a2;
    pa[1] = a3;
    pa[0] = a4;
    zuint16_t* pb = (zuint16_t*)&vb;
    pb[3] = b1;
    pb[2] = b2;
    pb[1] = b3;
    pb[0] = b4;

    if (va < vb)
        return -1;
    if (va == vb)
        return 0;
    else
        return 1;
}


bool zbase_utils::bitGet(const void* byteArray, int byteCount, int index)
{
	int byteIndex = index / 8;
    int bitIndex = index % 8;
	if (byteIndex < 0 || (byteCount > 0 && byteIndex >= byteCount))
		return false;

	const BYTE* byte = (const BYTE*)byteArray + byteIndex;
	bool v = ((*byte) >> bitIndex) & 0x01;
	return v;
}


bool zbase_utils::bitSet(void* byteArray, int byteCount, int index, bool v)
{
	int byteIndex = index / 8;
    int bitIndex = index % 8;
	if (byteIndex < 0 || (byteCount > 0 && byteIndex >= byteCount))
		return false;

	BYTE* byte = (BYTE*)byteArray + byteIndex;
    if (v)
        *byte |= (zuint8_t)(1 << bitIndex);
    else
        *byte &= (zuint8_t)(~(1 << bitIndex));

	return true;
}

class ZMutexData
{
public:
    ZMutexData()
    {
        InitializeCriticalSection(&m_cs);
    }

   ~ZMutexData()
    {
        DeleteCriticalSection(&m_cs);
    }

    void lock()
    {
        EnterCriticalSection(&m_cs);
    }

    void unlock()
    {
        LeaveCriticalSection(&m_cs);
    }
protected:
    CRITICAL_SECTION m_cs;
};

ZMutex::ZMutex()
{
    m_d = new ZMutexData();
}

ZMutex::~ZMutex()
{
    delete m_d;
}

void ZMutex::lock()
{
    m_d->lock();
}

void ZMutex::unlock()
{
    m_d->unlock();
}


ZLockGuard::ZLockGuard(ILockable* l, bool lockCondition)
    : m_target(l)
    , m_enableUnlock(true)
{
    if (lockCondition)
    {
        if (m_target)
        {
            m_target->lock();
            m_locked = true;
        }
    }
}

ZLockGuard::~ZLockGuard()
{
    if (m_enableUnlock && m_locked && m_target)
    {
        m_target->unlock();
        m_locked = false;
    }
}


bool ZLockGuard::isLocked() const
{
    return m_locked;
}

void ZLockGuard::disableUnlock()
{
    m_enableUnlock = false;
}

void ZLockGuard::enableUnlock(bool b)
{
    m_enableUnlock = b;
}

ZClock::ZClock(bool start)
{
    m_startMicroseconds = 0;
    if (start)
        restart();
}

bool ZClock::isRunning() const
{
    return m_startMicroseconds != 0;
}

DWORD ZClock::elpased() const
{
    return elpasedMicroseconds() / 1000;
}

zint64_t ZClock::elpasedMicroseconds() const
{
	if (m_startMicroseconds == 0)
		return 0;

    return zbase_utils::microsecondsTick() - m_startMicroseconds;
}

void ZClock::restart()
{
    m_startMicroseconds = zbase_utils::microsecondsTick();
}

void ZClock::stop()
{
	m_startMicroseconds = 0;
}
