// cexer@qq.com
#pragma once

#include "base_utils.h"

#include <cstdarg>
#include <cstdio>
#include <string>


enum ELogLevel
{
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

    bool reopenFile(const ZString& path);

    void writef(ELogLevel level, const ZChar* fmt, ...);
    void write(ELogLevel level, const ZChar* msg);
    void writev(ELogLevel level, const ZChar* fmt, va_list args);
    void debug(const ZChar* fmt, ...);
    void info(const ZChar* fmt, ...);
    void warn(const ZChar* fmt, ...);
    void error(const ZChar* fmt, ...);
    void fatal(const ZChar* fmt, ...);

    void writeIf(bool cond, ELogLevel level, const ZChar* fmt, ...);
    void writevIf(bool cond, ELogLevel level, const ZChar* fmt, va_list args);
    void debugIf(bool cond, const ZChar* fmt, ...);
    void infoIf(bool cond, const ZChar* fmt, ...);
    void warnIf(bool cond, const ZChar* fmt, ...);
    void errorIf(bool cond, const ZChar* fmt, ...);
    void fatalIf(bool cond, const ZChar* fmt, ...);

    ZString filePath() const;

protected:
    void _writeLogFileNoLock(const ZChar* fmt, ...);
    void _deleteOldLogsNoLock(int delete_days);
    bool _reopenLogFileNoLock(const ZString& date, int delete_old_log_days);

    bool _initAll(const ZString& logDirectory, const ZString& moduleName, const ZString& switchEnv);
    void _uninitAll();
    void _writeLog(ELogLevel level, const ZChar* msg);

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
};


class ZLogService
{
public:
    static void initializeInstance(const ZString& logDirectory, const ZString& moduleName = ZTEXT(""), const ZString& switchEnv = ZTEXT(""));
    static void finalizeInstance();
    static ZLogger* instance();
};

#define ZERROR ::ZLogService::instance()->error
#define ZINFO  ::ZLogService::instance()->info
#define ZDEBUG ::ZLogService::instance()->debug
#define ZWARN  ::ZLogService::instance()->warn
#define ZFATAL ::ZLogService::instance()->fatal

#define ZERROR_IF ::ZLogService::instance()->errorIf
#define ZINFO_IF  ::ZLogService::instance()->infoIf
#define ZDEBUG_IF ::ZLogService::instance()->debugIf
#define ZWARN_IF  ::ZLogService::instance()->warnIf
#define ZFATAL_IF ::ZLogService::instance()->fatalIf

#define ZLOG_PATH (::ZLogService::instance()->filePath())
