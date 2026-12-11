#pragma once

#include "base_utils.h"
#include "xml_utils.h"
#include "boost/function.hpp"

struct ZFoundProcess
{
    ZFoundProcess()
    {
        clear();
    }

    void clear()
    {
        parentPid = 0;
        processId = 0;
        exeName.clear();
        exePath.clear();
        exeDirectory.clear();
    }

    bool isValid() const
    {
        return processId != 0;
    }

	DWORD processId;
	DWORD parentPid;
	ZString exeName;
	ZString exePath;
	ZString exeDirectory;
};

typedef boost::function<
    void (const ZFoundProcess& process, bool* matchFlag, bool* stopFlag)
> ZProcessFilter;

typedef boost::function<void ()> ZVoidFunction;
typedef boost::function<void (int)> ZIntFunction;

namespace zwin32_utils
{


bool injectDllToProcess(DWORD pid, const ZString& dllPath);
void* allocateExecutableMemory(DWORD pid, size_t len);

bool findProcessByPath(const ZString& path, ZFoundProcess* found);
bool findProcessByName(const ZString& path, ZFoundProcess* found);
bool findProcessByPathOrName(const ZString& pathOrName, ZFoundProcess* found);

int findProcessByFilter(const ZProcessFilter& filter, std::vector<ZFoundProcess>* foundList);
HWND findProcessTopWindow(DWORD pid, const ZString& className = ZTEXT(""));
DWORD findProcessMainThreadIdByCreateTime(DWORD pid);

int messageBoxV(const ZString& title, int flags, const ZChar* textFmt, va_list args);
int messageBoxYesNoF(const ZString& title, const ZChar* textFmt, ...);
int messageOkF(const ZString& title, const ZChar* textFmt, ...);
int errorBoxYesNoF(const ZChar* textFmt, ...);
int errorBoxOkF(const ZChar* textFmt, ...);

ZString askForOpenFileName(const ZString& title, const ZString& initializeDir, const ZChar* allowedTypes);
ZString askForSaveFileName(const ZString& title, const ZString& initializeDir, const ZChar* allowedTypes);
int askForMultiOpenFileNames(const ZString& title, const ZString& initializeDir, const ZChar* allowedTypes, std::vector<ZString>* paths);
ZString askForDirectory(const ZString& title, const ZString& initializeDir);

bool loadDataFromResource(int id, const ZChar* type, std::string* data);

HMODULE currentModuleHandle();

bool replaceCodeToJmp(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen, const void* jmpToAddr);
bool replaceCodeToJmp64(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen, const void* jmpToAddr);
bool replaceCodeToNop(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen);
bool replaceCode(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen, const zuint8_t* newCode, size_t newCodeLen);

bool replaceCodeToJmp(zuint8_t* toReplaceAddr, const char* toReplaceCode, const void* jmpToAddr);
bool replaceCodeToJmp64(zuint8_t* toReplaceAddr, const char* toReplaceCode, const void* jmpToAddr);
bool replaceCode(zuint8_t* toReplaceAddr, const char* toReplaceCode, const zuint8_t* newCode, size_t newCodeLen);

void postDelayedTask(HWND hwnd, DWORD ms, const ZVoidFunction& fn);

void mouseControl(HWND hwnd, DWORD flags, int clientX, int clientY);
bool createConsoleWindow();
bool attachOrCreateConsoleWindow();
bool attachConsoleWindow();
bool hasRedirectedStdOutput();
bool bindStdOutputToStdHandles();

bool loadXmlFromFileOrResource(const ZString& logName, ZXmlDocument* xml, const ZString& path, int resId, bool alertError);

ZString pathNameFromHandle(HANDLE handle);
ZString pathNtToDos(const ZString& path);

bool waitProcessAlive(const ZString& path, int waitMs, ZFoundProcess* found = NULL);

ZString readRegString(HKEY root, const ZString& node, const ZString& key, const ZString& defaultVal);
zuint32_t readRegDword(HKEY root, const ZString& node, const ZString& key, zuint32_t defaultVal);
bool writeRegString(HKEY root, const ZString& node, const ZString& key, const ZString& val);
bool writeRegDword(HKEY root, const ZString& node, const ZString& key, zuint32_t val);
bool deleteRegKey(HKEY root, const ZString& node, const ZString& key);
bool deleteRegNode(HKEY root, const ZString& node);

bool getNtVersionNumbers(DWORD* dwMajorVer, DWORD* dwMinorVer, DWORD* dwBuildNumber);
bool isOsVistaOrLater();
bool isOsWindows10OrLater();

ZString getPEFileVersion(const ZString& path, DWORD* ms = NULL, DWORD* ls = NULL, bool fileVersion = true);

ZString GetSpecialPath(int csidl);

ZString getCurrentModulePEVersion();
ZString getCurrentProcessPEVersion();

/*
zint64_t searchBytesInProcess(HANDLE hProcess, const char* pattern);
*/

};//namespace zwin32_utils


struct ZAutoResumeSuspendThread
    : public ZNoncopyable
{
    ZAutoResumeSuspendThread(DWORD tid);
   ~ZAutoResumeSuspendThread();

protected:
    DWORD m_threadId;
    HANDLE m_hthread;
};


struct ZScopedEnsureWritable
{
	template<class T>
	ZScopedEnsureWritable(T* ptr)
	{
		_protect(ptr, sizeof(*ptr));
	}

    ZScopedEnsureWritable(void* ptr, int len);
   ~ZScopedEnsureWritable();

protected:
	void _protect(void* ptr, int len);
	void _unprotect();

    void* m_ptr;
    int m_len;
    DWORD m_oldProtect;
};

struct ZLoadDelayedDll
{
	ZLoadDelayedDll(const ZChar* dllName)
	{
		ZString dllPath = zbase_utils::currentModuleSubPath(dllName);
		LoadLibraryW(dllPath.c_str());
	}
};
