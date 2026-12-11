#include "log_service.h"
#include "win32_utils.h"

#include <cstdlib>
#include <cstdio>
#include <ctime>
#include <list>
#include <clocale>
#include <utility>


static ZLogger* s_defaultLog = NULL;

bool writeConsoleMessage(const ZChar* msg)
{
#if defined(_WIN32) || defined(_WIN64)
    // HANDLE output = GetStdHandle(STD_OUTPUT_HANDLE);
    // if (output != NULL && output != INVALID_HANDLE_VALUE)
    // {
    //     std::string bytes;
    //     DWORD outputType = GetFileType(output);
    //     UINT outputCodePage = outputType == FILE_TYPE_CHAR ? GetConsoleOutputCP() : CP_UTF8;
    //     if (outputCodePage == 0)
    //         outputCodePage = CP_ACP;
    //     zbase_utils::wstringToCodePage(msg, &bytes, outputCodePage);
    //     if (!bytes.empty())
    //     {
    //         DWORD written = 0;
    //         if (WriteFile(output, bytes.data(), (DWORD)bytes.size(), &written, NULL))
    //             return true;
    //     }
    // }

    wprintf(L"%s", msg);
#else
    printf("%s", msg);
#endif
    return true;
}

void ZLogService::initializeInstance(const ZString& logDirectory, const ZString& moduleName, const ZString& switchEnv)
{
    if (s_defaultLog)
        return;
    s_defaultLog = new ZLogger(logDirectory, moduleName, switchEnv);
}

void ZLogService::finalizeInstance()
{
    delete s_defaultLog;
}

ZLogger* ZLogService::instance()
{
    return s_defaultLog;
}

ZLogger::ZLogger(const ZString& logDirectory, const ZString& moduleName, const ZString& switchEnv)
{
    m_enableDebugLog = true;
	m_logFd = NULL;
    // trayit 是托盘程序：默认不写控制台，由 --log-console 显式开启
    m_enableConsole = false;
    m_errorAsWarning = false;
    m_minLevel = LOG_LEVEL_INFO;
    m_ringTotal = 0;
    m_nextObserverHandle = 1;

    _initAll(logDirectory, moduleName, switchEnv);
}

ZLogger::~ZLogger()
{
    _uninitAll();
}

bool ZLogger::enableConsole(bool e)
{
    m_enableConsole = e;
#if (_DEBUG)
    if (e)
    {
        setlocale(LC_CTYPE, "");
    }
#endif
    return true;
}

bool ZLogger::errorAsWarning() const
{
    return m_errorAsWarning;
}

void ZLogger::setErrorAsWarning(bool e)
{
    m_errorAsWarning = e;
}

bool ZLogger::reopenFile(const ZString& path)
{
    m_logDirectory = zbase_utils::pathGetParent(path);
    m_moduleName = zbase_utils::pathGetFileName(path, true);
    m_logDate.clear();

	ZString dateString = zbase_utils::localDatetimeString().substr(0, 10);

    return _reopenLogFileNoLock(dateString, 3);
}

void ZLogger::_writeLogFileNoLock(const ZChar* fmt, ...)
{
    if (!m_logFd && !m_enableConsole)
        return;

	ZString timeString = zbase_utils::localDatetimeString();
	ZString tidString = zbase_utils::currentThreadIdString();
	ZString pidString = m_processId;

	if (tidString.size() < 8)
		tidString.insert(tidString.begin(), 8 - tidString.size(), ZTEXT('0'));

	if (pidString.size() < 8)
		pidString.insert(pidString.begin(), 8 - pidString.size(), ZTEXT('0'));

    static ZChar* s_msg = new ZChar[1024*10+1];
	va_list args;
	va_start(args, fmt);
	zvsnprintf(s_msg, 1024*10, fmt, args);
	va_end(args);
	s_msg[1024*10] = 0;

    static ZChar* s_fullMsg = new ZChar[1024*11+1];
	zsnprintf(s_fullMsg, 1024*11, ZTEXT("%s [%s][%s:%s] %s\n"), timeString.c_str(), ZTEXT("INFO"),
        pidString.c_str(), tidString.c_str(), s_msg);

    if (m_logFd)
    {
        std::string utf8Msg;
        zbase_utils::wstringToCodePage(s_fullMsg, &utf8Msg, CP_UTF8);
        fwrite(utf8Msg.c_str(), utf8Msg.size(), 1, m_logFd);
        fflush(m_logFd);
    }

    if (m_enableConsole)
    {
        writeConsoleMessage(s_fullMsg);
    }
}

void ZLogger::_deleteOldLogsNoLock(int deleteDays)
{
    if (deleteDays <= 0)
        return;

	time_t nowUtcSeconds = ::time(NULL);
	int oneDaySeconds = 60 * 60 * 24;

	ZString logDate;
	ZChar logPath[1024 + 1] = { 0 };

	time_t logDateUtcSeconds = nowUtcSeconds - oneDaySeconds * 5;
	for (int i = 0; i < deleteDays; ++i)
	{
		logDate = zbase_utils::utcSecondsToDatetimeString(logDateUtcSeconds, false, 0).substr(0, 10);
		zsnprintf(logPath, 1024, ZTEXT("%s%s-%s.log"), m_logDirectory.c_str(), m_moduleName.c_str(), logDate.c_str());

		if (zbase_utils::pathExists(logPath))
		{
			_writeLogFileNoLock(ZTEXT("Delete old log file '%s'"), logPath);
			zbase_utils::fileDelete(logPath);
		}

		logDateUtcSeconds -= oneDaySeconds;
	}
}

bool ZLogger::_reopenLogFileNoLock(const ZString& date, int deleteOldLogDays)
{
    if (m_logDate != date)
    {
        m_logDate = date;

	    if (m_logFd)
	    {
		    fclose(m_logFd);
		    m_logFd = NULL;
	    }
    }

    if (!m_logFd)
    {
	    ZChar logPath[1024 + 1] = { 0 };
	    zsnprintf(logPath, 1024, ZTEXT("%s%s-%s.log"), m_logDirectory.c_str(), m_moduleName.c_str(), m_logDate.c_str());

        // 批处理会反复启动进程，同一天的日志必须追加，避免覆盖其他文件的编译记录。
	    m_logFd = zfopen(logPath, ZTEXT("ab"));
	    m_logPath = logPath;

	    _deleteOldLogsNoLock(deleteOldLogDays);
    }

	return NULL != m_logFd;
}

bool ZLogger::_initAll(const ZString& logDirectory, const ZString& moduleName, const ZString& switchEnv)
{
	m_moduleName = moduleName;
	m_processId = zbase_utils::currentProcessIdString();

	if (!zbase_utils::pathExists(logDirectory))
		zbase_utils::pathCreateDirectoryRecursive(logDirectory);
	m_logDirectory = zbase_utils::pathEnsureDirectoryLastSlash(logDirectory);

	m_switchEnv = switchEnv;
    m_switchFile = zbase_utils::format1024(ZTEXT("%s%s.log.on"), m_logDirectory.c_str(), m_moduleName.c_str());

	if (zbase_utils::pathExists(m_switchFile) || zgetenv(switchEnv.c_str()))
	{
		m_enableDebugLog = true;
		// 开关文件/环境变量存在时放开到最详细级别，方便现场排查
		m_minLevel = LOG_LEVEL_TRACE;
	}

	return true;
}

void ZLogger::_uninitAll()
{
	ZLockGuard guard(&m_mutex);
	if (m_logFd)
    {
		fclose(m_logFd);
		m_logFd = NULL;
	}
}

void ZLogger::_writeLog(ELogLevel level, const ZChar* msg)
{
	// 运行时级别过滤：低于最低级别的日志直接丢弃（--log-level 控制）
	if (level < m_minLevel)
		return;

	if (!msg)
		return;

	ZString timeString = zbase_utils::localDatetimeString();
	ZString tidString = zbase_utils::currentThreadIdString();
	ZString pidString = m_processId;

	if (tidString.size() < 8)
		tidString.insert(tidString.begin(), 8 - tidString.size(), ZTEXT('0'));

	if (pidString.size() < 8)
		pidString.insert(pidString.begin(), 8 - pidString.size(), ZTEXT('0'));

	const ZChar* levelString = ZTEXT("INFO");
	switch (level)
	{
	case LOG_LEVEL_TRACE:
		levelString = ZTEXT("TRAC");
		break;
	case LOG_LEVEL_INFO:
		levelString = ZTEXT("INFO");
		break;
	case LOG_LEVEL_DEBUG:
		levelString = ZTEXT("DEBG");
		break;
	case LOG_LEVEL_WARN:
		levelString = ZTEXT("WARN");
		break;
	case LOG_LEVEL_ERROR:
		levelString = ZTEXT("ERRO");
		break;
	case LOG_LEVEL_FATAL:
		levelString = ZTEXT("FATL");
		break;
	default:
		levelString = ZTEXT("INFO");
	}

	ZChar stackMsg[1024*2 + 1] = { 0 };
	int ret = zsnprintf(stackMsg, 1024*2, ZTEXT("%s [%s][%8s:%8s] %s\n"),
		timeString.c_str(),
		levelString,
		pidString.c_str(),
		tidString.c_str(),
		msg);
    stackMsg[1024*2] = 0;

    const ZChar* msgPtr = stackMsg;
    size_t msgLen = ret;
    ZString fullMsg;
    while (ret < 0)
    {
        if (fullMsg.empty())
            fullMsg.resize(2048 + 1);
        else
            fullMsg.resize(fullMsg.size() * 2 + 1);
        ret = zsnprintf((ZChar*)fullMsg.data(), fullMsg.size() - 1, ZTEXT("%s [%s][%8s:%8s] %s\n"),
		timeString.c_str(),
		levelString,
		pidString.c_str(),
		tidString.c_str(),
		msg);

        msgPtr = fullMsg.c_str();
        msgLen = ret;
    }
    if (msgPtr == fullMsg.c_str())
        fullMsg.resize(msgLen);

    ZString dateString = timeString.substr(0, 10);

    ZLockGuard guard(&m_mutex);
    _reopenLogFileNoLock(dateString, 30);
    if (m_logFd)
    {
        std::string utf8Msg;
        zbase_utils::wstringToCodePage(msgPtr, &utf8Msg, CP_UTF8);
        fwrite(utf8Msg.c_str(), utf8Msg.size(), 1, m_logFd);
        fflush(m_logFd);
    }

    if (m_enableConsole)
    {
        //if (level >= LOG_LEVEL_ERROR)
        //{
        //#if defined(_WIN32) || defined(_WIN64)
        //    fwprintf(stderr, L"%s\n", msgPtr);
        //#else
        //    fprintf(stderr, "%s\n", msgPtr);
        //#endif
        //}
        //else
        //{
            writeConsoleMessage(msgPtr);
        //}
    }

    // 环形缓冲 + 观察者通知（UI 日志页增量拉取用）
    _notifyRingAndObservers(level, msgPtr);
}

void ZLogger::writef(ELogLevel level, const ZChar* fmt, ...)
{
    va_list args;;
    va_start(args, fmt);
    writev(level, fmt, args);
    va_end(args);
}

void ZLogger::write(ELogLevel level, const ZChar* msg)
{
    return writef(level, ZTEXT("%s"), msg);
}

void ZLogger::writev(ELogLevel level, const ZChar* fmt, va_list args)
{
    static ZChar* s_msg = new ZChar[1024*10+1];
    zvsnprintf(s_msg, 1024*10, fmt, args);
    s_msg[1024*10] = 0;

    _writeLog(level, s_msg);
}

void ZLogger::debug(const ZChar* fmt, ...)
{
    // 级别过滤在 _writeLog 内按 m_minLevel 运行时判定，不再按 _DEBUG 编译期裁剪，
    // 这样 release 构建也能用 --log-level=debug 打开详细日志
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_DEBUG, fmt, args);
    va_end(args);
}

void ZLogger::info(const ZChar* fmt, ...)
{
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_INFO, fmt, args);
    va_end(args);
}

void ZLogger::warn(const ZChar* fmt, ...)
{
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_WARN, fmt, args);
    va_end(args);
}

void ZLogger::error(const ZChar* fmt, ...)
{
    va_list args;;
    va_start(args, fmt);
    writev(m_errorAsWarning ? LOG_LEVEL_WARN : LOG_LEVEL_ERROR, fmt, args);
    va_end(args);
}

void ZLogger::fatal(const ZChar* fmt, ...)
{
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_FATAL, fmt, args);
    va_end(args);
}

void ZLogger::writeIf(bool cond, ELogLevel level, const ZChar* fmt, ...)
{
    if (!cond)
        return;

    va_list args;;
    va_start(args, fmt);
    writev(level, fmt, args);
    va_end(args);
}

void ZLogger::writevIf(bool cond, ELogLevel level, const ZChar* fmt, va_list args)
{
    if (!cond)
        return;

    ZChar msg[1024*2+1];
    zvsnprintf(msg, 1024*2, fmt, args);
    msg[1024*2] = 0;

    _writeLog(level, msg);
}

void ZLogger::debugIf(bool cond, const ZChar* fmt, ...)
{
    if (!cond)
        return;

    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_DEBUG, fmt, args);
    va_end(args);
}

void ZLogger::infoIf(bool cond, const ZChar* fmt, ...)
{
    if (!cond)
        return;
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_INFO, fmt, args);
    va_end(args);
}

void ZLogger::warnIf(bool cond, const ZChar* fmt, ...)
{
    if (!cond)
        return;
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_WARN, fmt, args);
    va_end(args);
}

void ZLogger::errorIf(bool cond, const ZChar* fmt, ...)
{
    if (!cond)
        return;
    va_list args;;
    va_start(args, fmt);
    writev(m_errorAsWarning ? LOG_LEVEL_WARN : LOG_LEVEL_ERROR, fmt, args);
    va_end(args);
}

void ZLogger::fatalIf(bool cond, const ZChar* fmt, ...)
{
    if (!cond)
        return;
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_FATAL, fmt, args);
    va_end(args);
}

ZString ZLogger::filePath() const
{
    ZString path;
    {
        ZLockGuard guard(&m_mutex);
        path = m_logPath;
    }

    return path;
}

// ---------------------------------------------------------------------------
// trayit 扩展：TRACE 级别、运行时级别控制、日志环形缓冲与观察者
// ---------------------------------------------------------------------------

void ZLogger::trace(const ZChar* fmt, ...)
{
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_TRACE, fmt, args);
    va_end(args);
}

void ZLogger::traceIf(bool cond, const ZChar* fmt, ...)
{
    if (!cond)
        return;

    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_TRACE, fmt, args);
    va_end(args);
}

void ZLogger::setMinLevel(ELogLevel level)
{
    m_minLevel = level;
}

ELogLevel ZLogger::minLevel() const
{
    return m_minLevel;
}

bool ZLogger::setMinLevelByName(const ZChar* name)
{
    if (!name || !*name)
        return false;

    if (zstricmp(name, ZTEXT("trace")) == 0) { m_minLevel = LOG_LEVEL_TRACE; return true; }
    if (zstricmp(name, ZTEXT("debug")) == 0) { m_minLevel = LOG_LEVEL_DEBUG; return true; }
    if (zstricmp(name, ZTEXT("info")) == 0) { m_minLevel = LOG_LEVEL_INFO; return true; }
    if (zstricmp(name, ZTEXT("warn")) == 0 || zstricmp(name, ZTEXT("warning")) == 0) { m_minLevel = LOG_LEVEL_WARN; return true; }
    if (zstricmp(name, ZTEXT("error")) == 0) { m_minLevel = LOG_LEVEL_ERROR; return true; }
    if (zstricmp(name, ZTEXT("fatal")) == 0) { m_minLevel = LOG_LEVEL_FATAL; return true; }
    return false;
}

ZString ZLogger::minLevelName() const
{
    switch (m_minLevel)
    {
    case LOG_LEVEL_TRACE: return ZTEXT("trace");
    case LOG_LEVEL_DEBUG: return ZTEXT("debug");
    case LOG_LEVEL_INFO: return ZTEXT("info");
    case LOG_LEVEL_WARN: return ZTEXT("warn");
    case LOG_LEVEL_ERROR: return ZTEXT("error");
    case LOG_LEVEL_FATAL: return ZTEXT("fatal");
    }
    return ZTEXT("info");
}

long ZLogger::addObserver(const ZLogObserver& observer)
{
    ZLockGuard guard(&m_ringMutex);
    long handle = m_nextObserverHandle++;
    m_observers[handle] = observer;
    return handle;
}

bool ZLogger::removeObserver(long handle)
{
    ZLockGuard guard(&m_ringMutex);
    return m_observers.erase(handle) > 0;
}

long ZLogger::getRecentLogs(int count, std::vector<ZString>* lines) const
{
    ZLockGuard guard(&m_ringMutex);
    if (!lines)
        return m_ringTotal;

    lines->clear();
    if (count <= 0)
        count = RING_CAPACITY;
    int take = (int)m_ringLines.size();
    if (take > count)
        take = count;
    long startIndex = m_ringTotal - (long)take;
    for (size_t i = m_ringLines.size() - take; i < m_ringLines.size(); ++i)
        lines->push_back(m_ringLines[i]);
    return startIndex;
}

long ZLogger::logTotalCount() const
{
    ZLockGuard guard(&m_ringMutex);
    return m_ringTotal;
}

void ZLogger::_notifyRingAndObservers(ELogLevel level, const ZString& line)
{
    // 先入环形缓冲并快照观察者，再在锁外回调，避免观察者内部再写日志时长时间持锁
    std::vector<std::pair<long, ZLogObserver> > snapshot;
    {
        ZLockGuard guard(&m_ringMutex);
        m_ringTotal++;
        m_ringLines.push_back(line);
        while ((int)m_ringLines.size() > RING_CAPACITY)
            m_ringLines.pop_front();
        for (std::map<long, ZLogObserver>::const_iterator it = m_observers.begin(); it != m_observers.end(); ++it)
            snapshot.push_back(*it);
    }

    for (size_t i = 0; i < snapshot.size(); ++i)
    {
        if (snapshot[i].second)
            snapshot[i].second(level, line);
    }
}
