// 开发期轻量启动计时（默认关闭）：仅当进程环境变量 ZTRAYIT_PERF_TRACE 非空且非 "0" 时生效。
// 原生时钟域：QueryPerformanceCounter 相对 WinMain 入口的毫秒数（zperf::resetStart）。
// 不改变产品行为；未开启时所有入口提前返回。
#pragma once

#include "log_service.h"

#include <windows.h>
#include <cstdarg>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>

namespace zperf {

inline bool enabled()
{
    static const bool v = []() {
        const char* s = std::getenv("ZTRAYIT_PERF_TRACE");
        return s && s[0] && !(s[0] == '0' && s[1] == '\0');
    }();
    return v;
}

inline LONGLONG& startQpc()
{
    static LONGLONG v = 0;
    return v;
}

inline LONGLONG& qpcFreq()
{
    static LONGLONG v = 0;
    return v;
}

inline void resetStart()
{
    LARGE_INTEGER f, c;
    QueryPerformanceFrequency(&f);
    QueryPerformanceCounter(&c);
    qpcFreq() = f.QuadPart;
    startQpc() = c.QuadPart;
}

inline double nowMs()
{
    if (qpcFreq() == 0 || startQpc() == 0)
        resetStart();
    LARGE_INTEGER c;
    QueryPerformanceCounter(&c);
    return double(c.QuadPart - startQpc()) * 1000.0 / double(qpcFreq());
}

inline double epochMs()
{
    FILETIME ft;
    GetSystemTimePreciseAsFileTime(&ft);
    ULARGE_INTEGER u;
    u.LowPart = ft.dwLowDateTime;
    u.HighPart = ft.dwHighDateTime;
    return double(u.QuadPart) / 10000.0 - 11644473600000.0;
}

inline std::vector<std::wstring>& pending()
{
    static std::vector<std::wstring> v;
    return v;
}

inline void emitLine(const std::wstring& line)
{
    if (ZLogger* logger = ZLogService::instance())
        logger->info(L"%s", line.c_str());
    else
        pending().push_back(line);
}

inline void flush()
{
    if (!enabled())
        return;
    ZLogger* logger = ZLogService::instance();
    if (!logger)
        return;
    std::vector<std::wstring>& p = pending();
    for (size_t i = 0; i < p.size(); ++i)
        logger->info(L"%s", p[i].c_str());
    p.clear();
}

inline void mark(const wchar_t* stage, const wchar_t* detail = L"")
{
    if (!enabled())
        return;
    wchar_t buf[1024];
    if (detail && detail[0])
        _snwprintf_s(buf, _countof(buf), _TRUNCATE, L"[ZTperf] native %ls tMs=%.3f epochMs=%.3f %ls", stage, nowMs(), epochMs(), detail);
    else
        _snwprintf_s(buf, _countof(buf), _TRUNCATE, L"[ZTperf] native %ls tMs=%.3f epochMs=%.3f", stage, nowMs(), epochMs());
    emitLine(buf);
}

} // namespace zperf
