#pragma once

#include "zinttypes.h"

#include <string>
#include <cstdlib>
#include <cassert>
#include <cstddef>
#include <cstdarg>
#include <vector>
#include <map>

#if defined(_WIN64)
typedef zuint64_t zaddr_t;
#else
typedef zuint32_t zaddr_t;
#endif

#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <windowsx.h>

#if !defined(CP_UTF16LE)
#define CP_UTF16LE 1200
#endif

#if !defined(CP_UTF16BE)
#define CP_UTF16BE 1201
#endif

typedef wchar_t ZChar;
typedef std::wstring ZString;
typedef std::map<ZString,ZString> ZStringMap;

#define ZUNUSED_PARAMETER(x) (void)(x)

#define zsnprintf _snwprintf
#define zisspace iswspace
#define zisdigit iswdigit
#define zstrnicmp wcsnicmp
#define zstricmp wcsicmp
#define zstrncmp wcsncmp
#define zstrlen wcslen
#define zvsnprintf _vsnwprintf
#define zfprintf fwprintf
#define zisalnum iswalnum
#define zisxdigit iswxdigit
#define zfopen _wfopen
#define zstrncpy wcsncpy
#define zstrchr wcschr
#define zstrstr wcsstr
#define zgetenv _wgetenv
#define zstrcmp wcscmp
#define zstrtoi _wtoi
#define zstrtol wcstol
#define zstrtof _wtof
#define ZTEXT(x) L ## x
#define zmin2(a, b) ((a) < (b) ? (a) : (b))
#define zisasciifl(a) ((a) >= ZTEXT(' ') && (a) <= ZTEXT('~'))// 半角 ASCII 可打印字符 (半角英文/符号 0x20 ~ 0x7E)
#define zisasciifu(a) ((a) >= ZTEXT('　') && (a) <= ZTEXT('～'))// 全角 ASCII 可打印字符 (全角英文/符号)
#define zisnumf(a) ((a) >= ZTEXT('０') && (a) <= ZTEXT('９'))// 全角数字 ０～９
#define zislowletterf(a) ((a) >= ZTEXT('ａ') && (a) <= ZTEXT('ｚ'))// 全角小写字母 a～z
#define zisupletterf(a) ((a) >= ZTEXT('Ａ') && (a) <= ZTEXT('Ｚ'))// 全角大写字母 A～Z
#define zisasciilf(a) (zisasciifl(a) || zisasciifu(a))
#define zisalnumf(a) (zisnumf(a) || zisasciilf(a))

#define QWORD ULONGLONG

//template<class T>
//inline const T* zstrhas(const T* b, const T* e, const T* ends)
//{
//    const T* p = b;
//    while (p < e)
//    {
//        if (const T* r = zstrchr(ends, *p))
//            return r;
//    }
//    return NULL;
//}

#if !defined(LODWORD)
#define LODWORD(_qw)    ((DWORD)(_qw))
#define HIDWORD(_qw)    ((DWORD)(((_qw) >> 32) & 0xffffffff))
#endif

#define ZDCHECK(cond) assert(cond)

namespace zbase_utils
{

int validateRange(int val, int min, int max);

// string
const ZChar* skipStart(const ZChar* string, const ZChar* start);
const ZChar* skipSpacesAndCrlfs(const ZChar* string, int* crlfCount = NULL);
const ZChar* skipCrlfs(const ZChar* string, int* crlfCount = NULL);
const ZChar* skipSpaces(const ZChar* string);
const ZChar* skipAnyOf(const ZChar* string, const ZChar* skips);
const ZChar* skipAnyOf(const ZChar* string, bool (*skip)(ZChar c));

bool startsWith(const ZChar* string, const ZChar* start, bool ignoreCase = false);
bool setClipboardText(const ZString& text);
bool startsWith(const ZChar* string, const ZString& start, bool ignoreCase = false);
bool startsWithAnyOf(const ZChar* string, const ZChar* starts);
bool endsWith(const ZChar* string, size_t length, const ZChar* end);
bool endsWith(const ZString& string, const ZChar* end);
bool endsWith(const ZString& string, const ZString& end);
bool endsWithAnyOf(const ZChar* string, size_t length, const ZChar* ends);
bool endsWithAnyOf(const ZString& string, const ZChar* ends);
bool isInteger(const ZChar* string);
bool isIntegerHex(const ZChar* string);
bool hasHexPrefix(const ZChar* string);
bool hasColorPrefix(const ZChar* string);
bool isNumber(const ZChar* string);
double stringToDouble(const ZChar* string);
int stringToInt(const ZChar* string);;

size_t replaceAll(ZString* string, const ZChar* from, const ZChar* to, bool left_token = false, bool right_token = false);
size_t replaceAll(ZString* string, const ZString& from, const ZChar* to, bool left_token = false, bool right_token = false);


ZString trimLeft(const ZChar* string, const ZChar* trims);
ZString trimRight(const ZChar* string, size_t length, const ZChar* trims);
ZString trimRight(const ZString& string, const ZChar* trims);
ZString& trimRight(ZString* string, const ZChar* trims);
ZString trim(const ZChar* string, size_t length, const ZChar* trims);
ZString extractBetween(const ZChar* string, size_t length, const ZChar* opener, const ZChar* closer);
ZString extractBetween(const ZChar* string, size_t length, ZChar opener, ZChar closer);

ZString toLower(const ZString& from);
ZString& toLower(ZString* from);

ZString toUpper(const ZString& from);
ZString& toUpper(ZString* from);

ZString repeat(const ZChar* string, int n);

zuint8_t hexStringToByte(const ZChar* string);
bool hexStringToBytes(const ZChar* string, std::string* bytes);
bool hexStringToBytes(const char* string, size_t len, std::string* bytes);
void bytesToHexString(const char* bytes, size_t len, ZString* string, ZChar splitter);
void splitString(const ZChar* string, std::vector<ZString>* result, ZChar splitter);

void splitIntString(const ZChar* string, std::vector<int>* result, ZChar splitter);
ZString joinIntString(const std::vector<int>& ints, ZChar seperator);

void splitIntString(const ZChar* string, std::map<int,int>* result, ZChar splitter);
ZString joinIntString(const std::map<int,int>& ints, ZChar seperator);
bool contains(const std::vector<ZString>& strs, const ZString& test);


std::wstring format1024(const wchar_t* fmt, ...);
std::string format1024(const char* fmt, ...);
std::wstring vformat1024(const wchar_t* fmt, va_list args);
std::string vformat1024(const char* fmt, va_list args);

std::wstring& format1024(std::wstring* str, const wchar_t* fmt, ...);
std::wstring& vformat1024(std::wstring* str, const wchar_t* fmt, va_list args);
std::string& format1024(std::string* str, const char* fmt, ...);
std::string& vformat1024(std::string* str, const char* fmt, va_list args);

std::string stripUtf8Bom(const std::string& text);
size_t codePageToWstring(const std::string& mbs, std::wstring* wcs, int codepage = CP_ACP);
size_t codePageToWstring(const char* mbs, int mbsLen, std::wstring* wcs, int codepage = CP_ACP);
size_t codePageToWstringStrict(const std::string& mbs, std::wstring* wcs, int codepage);
size_t codePageToWstringStrict(const char* mbs, int mbsLen, std::wstring* wcs, int codepage);
size_t wstringToCodePage(const std::wstring& wcs, std::string* mbs, int codepage = CP_ACP);
std::wstring codePageToWstring(const std::string& mbs, int codepage = CP_ACP);
std::string wstringToCodePage(const std::wstring& wcs, int codepage = CP_ACP);

std::wstring chineseSimpleToTranditional(const std::wstring& wcs);
std::wstring chineseTranditionalToSimple(const std::wstring& wcs);

#if !defined(ZTAI5_DISABLE_OPENCC)
std::wstring chineseSimpleToTranditionalOpenCC(const std::wstring& wcs);
std::wstring chineseTranditionalToSimpleOpenCC(const std::wstring& wcs);
#endif //#if !defined(ZTAI5_DISABLE_OPENCC)

std::wstring japaneseHiraganaToHalfKatakana(const std::wstring& from);
std::string japaneseHiraganaToHalfKatakanaCodepage(const std::wstring& from, int codepage = 932);

std::wstring japaneseKatakanaToFullHiragana(const std::wstring& from);
std::string japaneseKatakanaToFullHiraganaCodepage(const std::wstring& from, int codepage = 932);

// time
zint64_t microsecondsTick();
zint64_t millisecondsSinceEpoch();
ZString utcSecondsToDatetimeString(time_t utcSeconds, bool includeMs, unsigned short ms);
ZString utcSecondsToDatetimeFileName(time_t utcSeconds, bool includeMs, unsigned short ms);
ZString localDatetimeString(bool includeMs = true);
ZString localDatetimeFileName(bool includeMs = true);
bool pathGetTimes(const ZString& path, zuint64_t * createTime, zuint64_t * modifyTime, zuint64_t* accessTime);

// thread
zuint64_t currentThreadId();
ZString currentThreadIdString();

// process
zuint32_t currentProcessId();
ZString currentProcessIdString();
ZString idProcessPath(zuint32_t pid);
ZString currentProcessPath();
ZString currentProcessSubPath(const ZString& subPath);
ZString currentModulePath();
ZString currentModuleDirectory();
ZString currentModuleSubPath(const ZString& subPath);
// 受控测试实例后缀：仅 ZTRAYIT_TEST_INSTANCE_SUFFIX 非空且为 [A-Za-z0-9_-]{1,32} 时返回，否则空（正常路径完全不变）
ZString testInstanceSuffix();
// r276 启动 A/B 开关：ZTRAYIT_STARTUP_OPT
// 未设置/空 = 默认 bg+overlap(5)；显式 0 = 完全回退原始行为；也可用位值或 bg/shell/overlap/all 逗号名精确指定
// shell(2) 仅显式可选，不随默认开启
enum {
    ZSTARTUP_OPT_BG = 1,
    ZSTARTUP_OPT_SHELL = 2,
    ZSTARTUP_OPT_OVERLAP = 4,
    ZSTARTUP_OPT_DEFAULT = 5
};
unsigned startupOptFlags();
inline bool startupOptEnabled(unsigned bit) { return (startupOptFlags() & bit) != 0; }
ZString getProcessLocalPath(HANDLE hProcess);

// error
int lastSystemErrorCode();
ZString codeErrorMessage(int error);

// filesystem
ZString pathEnsureDirectoryLastSlash(const ZString& dir);
ZString& pathEnsureDirectoryLastSlash(ZString* dir);
ZChar pathSlashCharactor();
bool isPathSlashCharactor(ZChar c);
ZString pathSlashString();
ZString pathGetTempPath(bool unique, const ZString& prefix, const ZString& suffix = ZTEXT(""));

ZString pathGetParent(const ZString& path);
ZString pathGetFileName(const ZString& path, bool withExtension = true);
ZString pathGetExtension(const ZString& path);
bool pathIsAbsolute(const ZString& path);

bool pathIsDirectory(const ZString& path);
bool pathCreateDirectory(const ZString& dir);
bool pathRename(const ZString& from, const ZString& to);
bool pathCreateDirectoryRecursive(const ZString& dir);
ZString pathAppend(const ZString& dir, const ZString& node);
ZString pathAppend(const ZString& dir, const ZString& node1, const ZString& node2);
ZString pathAppend(const ZString& dir, const ZString& node1, const ZString& node2, const ZString& node3);
ZString pathNormalize(const ZString& path, bool tolower = false);
ZString pathWithDifferentExtension(const ZString& path, const ZString& ext);

ZString pathGetSubPath(const ZString& path, const ZString& root, bool* gotSubPath);

ZString& pathEnsureSlashsAreBack(ZString* path);
ZString pathEnsureSlashsAreBack(const ZString& path);

ZString& pathEnsureSlashsAreForward(ZString* path);
ZString pathEnsureSlashsAreForward(const ZString& path);

bool pathExists(const ZString& path);


bool fileDelete(const ZString& path);
//bool readFile(const char* path, std::string* data);
bool fileRead(const ZChar* path, std::string* data);
bool fileRead(const ZString& path, std::string* data);
bool fileReadN(const ZChar* path, int offset, void* data, size_t len);
bool fileReadN(const ZString& path, int offset, void* data, size_t len);
bool fileReadToWString(const ZString& path, ZString* wstr, int expectedCodepage = -1, int* actualCodepage = NULL);
bool fileReadToWString(const ZChar* path, ZString* wstr, int expectedCodepage = -1, int* actualCodepage = NULL);
int fileGetSize(const ZString& path);
bool fileGetTimes(const ZString& path, zuint64_t* createTime, zuint64_t* modifyTime, zuint64_t* accessTime);
zuint64_t fileGetModifyTime(const ZString& path);
zuint64_t currentFileTime();

int detectCodepage(const char* data, size_t len, int defaultCodepae = CP_ACP);

bool fileWrite(const ZString& path, const std::string& data);
bool fileWrite(const ZString& path, const void* data, size_t len);
bool fileAppend(const ZString& path, const void* data, size_t len);
bool fileWriteWStringToMultiBytesFile(const ZString& path, const ZString& wstr, int codepage = CP_UTF8);

bool envGetSwitch(const char* name, bool defaultValue = false);
ZString envGetString(const char* name, const ZString& defaultName = ZTEXT(""));

bool matchBytes(zuint8_t* bytes, const char* pattern);

int randBetween(int minv, int maxv);

ZString calcFileMd5(const ZString& path);

bool versionStringSplit(const ZChar* lpVersion, zuint16_t* v1, zuint16_t *v2, zuint16_t* v3, zuint16_t* v4);
int versionStringCompare(const ZChar* lpVersion1, const ZChar* lpVersion2);

bool bitGet(const void* byteArray, int byteCount, int index);
bool bitSet(void* byteArray, int byteCount, int index, bool v);

};//namespace zbase_utils


inline void znoop(...){}

class ZNoncopyable
{
protected:
    ZNoncopyable(){}
private:
    ZNoncopyable(const ZNoncopyable&);
    ZNoncopyable& operator=(const ZNoncopyable&);
};


class IAbstruct
{
public:
    virtual ~IAbstruct() = 0;
};
inline IAbstruct::~IAbstruct(){}


class ILockable
    : public IAbstruct
{
public:
    virtual void lock() = 0;
    virtual void unlock() = 0;
};

class ZMutexData;
class ZMutex
    : public ZNoncopyable
    , public ILockable
{
public:
    ZMutex();
   ~ZMutex();
    void lock();
    void unlock();

protected:
    ZMutexData* m_d;
};


class ZLockGuard
    : public ZNoncopyable
{
public:
    ZLockGuard(ILockable* l, bool lockCondition = true);
   ~ZLockGuard();

    bool isLocked() const;
    void disableUnlock();
    void enableUnlock(bool b);

protected:
    ILockable* m_target;
    bool m_locked;
    bool m_enableUnlock;
};


class ZFlagGuard
	: public ZNoncopyable
{
public:
	ZFlagGuard(bool* b, bool v)
		: m_ptr(b)
	{
		m_oldValue = *m_ptr;
		*m_ptr = v;
	}

	~ZFlagGuard()
	{
		*m_ptr = m_oldValue;
	}

protected:
	bool m_oldValue;
	bool* m_ptr;
};

class ZClock
{
public:
    ZClock(bool start = true);

    bool isRunning() const;
    DWORD elpased() const;
    zint64_t elpasedMicroseconds() const;
    void restart();
	void stop();

protected:
    zint64_t m_startMicroseconds;
};

template<class T>
struct ZPtrCreatorNew
{
    T* operator()()
    {
        return new T();
    }
};

template<class T>
struct ZPtrDeleterDelete
{
    void operator()(T* p)
    {
        delete p;
    }
};

template<
    class T,
    class Creater=ZPtrCreatorNew<T>, 
    class Deleter=ZPtrDeleterDelete<T>
>
class ZThreadSpecificPtr
{
public:
    ZThreadSpecificPtr()
    {
        m_tls = TlsAlloc();
    }

   ~ZThreadSpecificPtr()
    {
        TlsFree(m_tls);
    }

    T* operator->()
    {
        return _ensureCreated();
    }

    T& operator*()
    {
        return *_ensureCreated();
    }

protected:
    T* _ensureCreated()
    {
        T* p = (T*)TlsGetValue(m_tls);
        if (!p)
        {
            Creater c;
            p = c();
            TlsSetValue(m_tls, p);
        }
        return p;
    }
    DWORD m_tls;
};


template<class T>
class ZAutoReleasePtr
{
    T* m_p;
public:
    ZAutoReleasePtr(T* p = NULL)
        : m_p(p)
    {}

   ~ZAutoReleasePtr()
    {
        release();
    }

    //ZAutoReleasePtr& operator=(T* p)
    //{
    //    if (m_p != p)
    //    {
    //        release();
    //        m_p = p;
    //    }
    //}

    T** operator&()
    {
        return &m_p;
    }

    T* operator->()
    {
        return m_p;
    }

    operator T*()
    {
        return m_p;
    }

    void reset()
    {
        m_p = NULL;
    }

    void release()
    {
        if (m_p)
            m_p->Release();
        m_p = NULL;
    }

    T* detach()
    {
        T* p = m_p;
        m_p = NULL;
        return p;
    }
};
