// cexer@qq.com
#pragma once

#include "base_utils.h"

#include <cstdarg>
#include <cstdio>
#include <string>
#include <vector>
#include <deque>
#include <map>
#include <functional>


// 日志级别：TRACE 最详细（逐事件明细），FATAL 最严重
// 运行时通过 setMinLevelByName（命令行 --log-level）控制最低输出级别
enum ELogLevel
{
    LOG_LEVEL_TRACE = 0,
    LOG_LEVEL_DEBUG = 1,
    LOG_LEVEL_INFO,
    LOG_LEVEL_WARN,
    LOG_LEVEL_ERROR,
    LOG_LEVEL_FATAL
};


class ZLogger
{
public:
    ZLogger(const ZString& logDirectory, const ZString& moduleName, const ZString& switchEnv);
   ~ZLogger();

    bool enableConsole(bool e);
    // 只给反编译探测解析临时使用：探测内部错误降级为 WARN，正式路径仍按 ERROR 记录。
    bool errorAsWarning() const;
    void setErrorAsWarning(bool e);

    // 运行时最低日志级别：低于该级别的日志直接丢弃（命令行 --log-level 控制）
    void setMinLevel(ELogLevel level);
    ELogLevel minLevel() const;
    bool setMinLevelByName(const ZChar* name);
    ZString minLevelName() const;

    bool reopenFile(const ZString& path);

    void writef(ELogLevel level, const ZChar* fmt, ...);
    void write(ELogLevel level, const ZChar* msg);
    void writev(ELogLevel level, const ZChar* fmt, va_list args);
    void trace(const ZChar* fmt, ...);
    void debug(const ZChar* fmt, ...);
    void info(const ZChar* fmt, ...);
    void warn(const ZChar* fmt, ...);
    void error(const ZChar* fmt, ...);
    void fatal(const ZChar* fmt, ...);

    void writeIf(bool cond, ELogLevel level, const ZChar* fmt, ...);
    void writevIf(bool cond, ELogLevel level, const ZChar* fmt, va_list args);
    void traceIf(bool cond, const ZChar* fmt, ...);
    void debugIf(bool cond, const ZChar* fmt, ...);
    void infoIf(bool cond, const ZChar* fmt, ...);
    void warnIf(bool cond, const ZChar* fmt, ...);
    void errorIf(bool cond, const ZChar* fmt, ...);
    void fatalIf(bool cond, const ZChar* fmt, ...);

    // 日志观察者：UI 日志页订阅新增日志行；回调发生在写日志的线程上，订阅方自行切线程
    typedef std::function<void (ELogLevel level, const ZString& line)> ZLogObserver;
    long addObserver(const ZLogObserver& observer);
    bool removeObserver(long handle);
    // 取最近 count 条日志用于初始渲染；返回本批日志的起始序号（配合 logTotalCount 做增量拉取）
    long getRecentLogs(int count, std::vector<ZString>* lines) const;
    long logTotalCount() const;

    ZString filePath() const;

protected:
    void _writeLogFileNoLock(const ZChar* fmt, ...);
    void _deleteOldLogsNoLock(int delete_days);
    bool _reopenLogFileNoLock(const ZString& date, int delete_old_log_days);

    bool _initAll(const ZString& logDirectory, const ZString& moduleName, const ZString& switchEnv);
    void _uninitAll();
    void _writeLog(ELogLevel level, const ZChar* msg);
    void _notifyRingAndObservers(ELogLevel level, const ZString& line);

    static const int RING_CAPACITY = 4096;

    bool m_enableDebugLog;
	mutable ZMutex m_mutex;
	FILE* m_logFd;
	ZString m_processId;
	ZString m_logPath;
	ZString m_logDirectory;
	ZString m_switchPath;
	ZString m_moduleName;
	ZString m_logDate;
    ZString m_switchEnv;
    ZString m_switchFile;
    bool m_enableConsole;
    bool m_errorAsWarning;
    ELogLevel m_minLevel;

    mutable ZMutex m_ringMutex;
    std::deque<ZString> m_ringLines;
    long m_ringTotal;
    std::map<long, ZLogObserver> m_observers;
    long m_nextObserverHandle;
};


class ZLogService
{
public:
    static void initializeInstance(const ZString& logDirectory, const ZString& moduleName = ZTEXT(""), const ZString& switchEnv = ZTEXT(""));
    static void finalizeInstance();
    static ZLogger* instance();
};


#define ZTRACE ::ZLogService::instance()->trace
#define ZERROR ::ZLogService::instance()->error
#define ZINFO  ::ZLogService::instance()->info
#define ZDEBUG ::ZLogService::instance()->debug
#define ZWARN  ::ZLogService::instance()->warn
#define ZFATAL ::ZLogService::instance()->fatal

#define ZTRACE_IF ::ZLogService::instance()->traceIf
#define ZERROR_IF ::ZLogService::instance()->errorIf
#define ZINFO_IF  ::ZLogService::instance()->infoIf
#define ZDEBUG_IF ::ZLogService::instance()->debugIf
#define ZWARN_IF  ::ZLogService::instance()->warnIf
#define ZFATAL_IF ::ZLogService::instance()->fatalIf

#define ZLOG_PATH (::ZLogService::instance()->filePath())