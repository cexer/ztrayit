#include "log_service.h"
#include "win32_utils.h"

#include <cstdlib>
#include <cstdio>
#include <ctime>
#include <list>
#include <clocale>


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
    m_enableConsole = true;
    m_errorAsWarning = false;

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
		m_enableDebugLog = true;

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
	bool isError = (level >= LOG_LEVEL_ERROR);
	if (!m_enableDebugLog && !isError)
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
#if defined(_DEBUG)
    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_DEBUG, fmt, args);
    va_end(args);
#endif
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
#if defined(_DEBUG)
    if (!cond)
        return;

    va_list args;;
    va_start(args, fmt);
    writev(LOG_LEVEL_DEBUG, fmt, args);
    va_end(args);
#endif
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
