#include "win32_utils.h"
#include "log_service.h"

#if !defined(WIN32_LEAN_AND_MEAN)
#define WIN32_LEAN_AND_MEAN
#endif

#include <map>
#include <cmath>
#include <iostream>

#include <Windows.h>
#include <Psapi.h>
#include <TlHelp32.h>
#include <Shlwapi.h>
#include <CommDlg.h>
#include <iostream>
#include <io.h>
#include <fcntl.h>
#include <ShlObj.h>
#include <winternl.h>

#pragma comment(lib, "Psapi.lib")
#pragma comment(lib, "Wininet.lib")
#pragma comment(lib, "urlmon.lib")
#pragma comment(lib, "Version.lib")


bool zwin32_utils::injectDllToProcess(DWORD pid, const ZString& dllPath)
{
    HANDLE hprocess = OpenProcess(PROCESS_CREATE_THREAD|PROCESS_QUERY_INFORMATION|PROCESS_VM_OPERATION|PROCESS_VM_WRITE|PROCESS_VM_READ, FALSE, pid);
    if (NULL == hprocess)
        return false;

    bool result = false;
    do
    {
        int remoteBufSize = dllPath.size() * 2;
        LPVOID loadLibraryW = (LPVOID)GetProcAddress(GetModuleHandleA("kernel32.dll"), "LoadLibraryW");
        if (!loadLibraryW)
            break;

        LPVOID hremoteBuf = VirtualAllocEx(hprocess, NULL, remoteBufSize, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
        if (!hremoteBuf)
            break;

        if (!WriteProcessMemory(hprocess, hremoteBuf, dllPath.c_str(), remoteBufSize, NULL))
            break;

        HANDLE hremoteThread = CreateRemoteThread(hprocess, NULL, NULL, (LPTHREAD_START_ROUTINE)loadLibraryW, hremoteBuf, 0, NULL);
        if (hremoteThread == NULL)
            break;

        //WaitForSingleObject(hremoteThread, INFINITE);
        VirtualFreeEx(hprocess, hremoteBuf, remoteBufSize, MEM_RELEASE);
        CloseHandle(hremoteThread);

        result = true;
    }
    while (0);

    CloseHandle(hprocess);


    return result;
}

void* zwin32_utils::allocateExecutableMemory(DWORD pid, size_t len)
{
    HANDLE hprocess = OpenProcess(PROCESS_ALL_ACCESS, FALSE, pid);
    if (NULL == hprocess)
        return NULL;

    LPVOID buf = VirtualAllocEx(hprocess, NULL, len, MEM_COMMIT|MEM_RESERVE, PAGE_EXECUTE_READWRITE);
    CloseHandle(hprocess);

    return buf;
}

bool zwin32_utils::findProcessByPath(const ZString& path, ZFoundProcess* found)
{
    class _PathFilter
    {
        ZString m_path;
    public:
        _PathFilter(const ZString& path)
            : m_path(path)
        {}
        void operator()(const ZFoundProcess& process, bool* matchFlag, bool* stopFlag) const
        {
            if (0 == wcsicmp(process.exePath.c_str(), m_path.c_str()))
            {
                *matchFlag = true;
                *stopFlag = true;
            }
        }
    };

    std::vector<ZFoundProcess> foundList;
    if (1 !=findProcessByFilter(_PathFilter(path), &foundList))
        return false;

    *found = foundList[0];
    return true;
}

bool zwin32_utils::findProcessByName(const ZString& name, ZFoundProcess* found)
{
    class _NameFilter
    {
        ZString m_name;
    public:
        _NameFilter(const ZString& name)
            : m_name(name)
        {}
        void operator()(const ZFoundProcess& process, bool* matchFlag, bool* stopFlag) const
        {
            if (0 == wcsicmp(process.exeName.c_str(), m_name.c_str()))
            {
                *matchFlag = true;
                *stopFlag = true;
            }
        }
    };

    std::vector<ZFoundProcess> foundList;
    if (1 !=findProcessByFilter(_NameFilter(name), &foundList))
        return false;

    *found = foundList[0];
    return true;
}

bool zwin32_utils::findProcessByPathOrName(const ZString& pathOrName, ZFoundProcess* found)
{
    if (pathOrName.find_first_of(ZTEXT("/\\")) == pathOrName.npos)
        return findProcessByName(pathOrName, found);
    else
        return findProcessByPath(pathOrName, found);
}

int zwin32_utils::findProcessByFilter(const ZProcessFilter& filter, std::vector<ZFoundProcess>* foundList)
{
	int foundCount = 0;
	HANDLE hProcessSnap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
	if (hProcessSnap != INVALID_HANDLE_VALUE)
	{
		PROCESSENTRY32W pe32 = { 0 };
		pe32.dwSize = sizeof(PROCESSENTRY32W);

		if (Process32First(hProcessSnap, &pe32))
		{
			do
			{
				if (pe32.th32ProcessID != 0)
				{
					ZFoundProcess found;
					found.processId = pe32.th32ProcessID;
					found.parentPid = pe32.th32ParentProcessID;

                #if defined(_DEBUG)
                    if (wcsicmp(pe32.szExeFile, L"Taiko5DX.exe") == 0)
                    {
                        int i= 0;
                        ++i;
                    }
                #endif
					HANDLE hProcess = OpenProcess(PROCESS_QUERY_INFORMATION|PROCESS_VM_READ, FALSE, pe32.th32ProcessID);
					if (hProcess != NULL)
					{
                        found.exePath = zbase_utils::getProcessLocalPath(hProcess);
						CloseHandle(hProcess);
					}
					if (found.exePath.empty())
						found.exePath = pe32.szExeFile;
                    found.exeName = zbase_utils::pathGetFileName(found.exePath, true);
                    found.exeDirectory = zbase_utils::pathGetParent(found.exePath);

					bool matchFlag = false;
					bool stopFlag = false;
					filter(found, &matchFlag, &stopFlag);

					if (matchFlag)
					{
						if (foundList)
							foundList->push_back(found);
						foundCount++;
					}

					if (stopFlag)
						break;
				}

			} while (Process32Next(hProcessSnap, &pe32));
		}
		CloseHandle(hProcessSnap);
	}

	return foundCount;
}

HWND zwin32_utils::findProcessTopWindow(DWORD pid, const ZString& className)
{
    struct WNDINFO 
    { 
        WNDINFO()
        {
            processId = 0;
            foundHwnd = NULL;
        }

        DWORD processId; 
        HWND foundHwnd;
        ZString className;
    };

    struct _ProcessTopWindowFilter
    {
        static BOOL CALLBACK test(HWND hwnd, LPARAM lParam)
        {
            DWORD pid;
            GetWindowThreadProcessId(hwnd, &pid);
            WNDINFO* info = (WNDINFO*)lParam; 
            if(pid != info-> processId)
                return TRUE;

            DWORD style = GetWindowLongW(hwnd, GWL_STYLE);
            if (style & WS_CHILD)
                return TRUE;

            if (!info->className.empty())
            {
                ZChar className[1024] = { 0 };
                GetClassNameW(hwnd, className, 1024);
                if (wcscmp(info->className.c_str(), className))
                    return TRUE;
            }

            HWND hparent = GetParent(hwnd);
            if (hparent && hparent != GetDesktopWindow())
                return TRUE;

            info->foundHwnd = hwnd;
            return FALSE;
        }
    };

    WNDINFO wi;
    wi.processId = pid;
    wi.foundHwnd = NULL;
    wi.className = className;
    EnumWindows(&_ProcessTopWindowFilter::test, (LPARAM)&wi);
    return wi.foundHwnd;
}

DWORD zwin32_utils::findProcessMainThreadIdByCreateTime(DWORD dwProcID)
{
#ifndef MAKEULONGLONG
#define MAKEULONGLONG(ldw, hdw) ((ULONGLONG(hdw) << 32) | ((ldw) & 0xFFFFFFFF))
#endif
   
#ifndef MAXULONGLONG
#define MAXULONGLONG ((ULONGLONG)~((ULONGLONG)0))
#endif

    DWORD dwMainThreadID = 0;
    ULONGLONG ullMinCreateTime = MAXULONGLONG;

    HANDLE hThreadSnap = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
    if (hThreadSnap != INVALID_HANDLE_VALUE) {
        THREADENTRY32 th32 = { 0 };
        th32.dwSize = sizeof(THREADENTRY32);
        for (BOOL r = Thread32First(hThreadSnap, &th32); r; r = Thread32Next(hThreadSnap, &th32)) 
        {
            if (th32.th32OwnerProcessID == dwProcID) 
            {
                HANDLE hThread = OpenThread(THREAD_QUERY_INFORMATION, FALSE, th32.th32ThreadID);
                if (hThread) 
                {
                    FILETIME afTimes[4] = {0};
                    if (GetThreadTimes(hThread, &afTimes[0], &afTimes[1], &afTimes[2], &afTimes[3])) 
                    {
                        ULONGLONG ullTest = MAKEULONGLONG(afTimes[0].dwLowDateTime, afTimes[0].dwHighDateTime);
                        if (ullTest && ullTest < ullMinCreateTime) 
                        {
                            ullMinCreateTime = ullTest;
                            dwMainThreadID = th32.th32ThreadID;
                        }
                    }
                    CloseHandle(hThread);
                }
            }
        }
        CloseHandle(hThreadSnap);
    }

    return dwMainThreadID;
}

int zwin32_utils::messageBoxV(const ZString& title, int flags, const ZChar* fmt, va_list args)
{
    ZChar buf[1024+1] = { 0 };
    zvsnprintf(buf, 1024, fmt, args);
    return MessageBoxW(NULL, buf, title.c_str(), flags|MB_SYSTEMMODAL);
}

int zwin32_utils::messageBoxYesNoF(const ZString& title, const ZChar* fmt, ...)
{
    va_list args;
    va_start(args, fmt);
    int ret = messageBoxV(title, MB_YESNO, fmt, args);
    va_end(args);

    return ret;
}

int zwin32_utils::messageOkF(const ZString& title, const ZChar* fmt, ...)
{
    va_list args;
    va_start(args, fmt);
    int ret = messageBoxV(title, MB_OK, fmt, args);
    va_end(args);

    return ret;
}

int zwin32_utils::errorBoxYesNoF(const ZChar* fmt, ...)
{
    va_list args;
    va_start(args, fmt);
    int ret = messageBoxV(ZTEXT("Error"), MB_ICONWARNING|MB_YESNO, fmt, args);
    va_end(args);

    return ret;
}

int zwin32_utils::errorBoxOkF(const ZChar* fmt, ...)
{
    va_list args;
    va_start(args, fmt);
    int ret = messageBoxV(ZTEXT("Error"), MB_ICONWARNING, fmt, args);
    va_end(args);

    return ret;
}

//结构是这样的:描述\0过滤\0, 最后一项必须是两个\0,
static ZString _allowTypesToFilter(const ZChar* allowedTypes)
{
    ZString typeFilter;

    if (allowedTypes)
    {
        std::vector<ZString> types;
        zbase_utils::splitString(allowedTypes, &types, ZTEXT('|'));

        for (size_t i = 0; i < types.size(); ++i)
        {
            typeFilter.append(types[i]);
            typeFilter.append(1, '\0');

            typeFilter.append(types[i]);
            typeFilter.append(1, '\0');
        }
    }
    else
    {
        typeFilter.append(ZTEXT("*.*"));
        typeFilter.append(1, '\0');
        typeFilter.append(ZTEXT("*.*"));
        typeFilter.append(1, '\0');
    }
    typeFilter.append(1, '\0');    

    return typeFilter;
}

ZString zwin32_utils::askForOpenFileName(const ZString& title, const ZString& initializeDir, const ZChar* allowedTypes)
{
    ZString typeFilter = _allowTypesToFilter(allowedTypes);

    OPENFILENAMEW ofn = { 0 };
    ofn.lStructSize = sizeof(OPENFILENAME);// 确定结构的大小
    ofn.hwndOwner = NULL;// 指定它的父窗口
    // 一般为NULL，表示我们使用的是通用对话框，
    // 当然我们也可以自定义对话框，此时hInstance指示资源的handle。
    ofn.hInstance = NULL;

    // 一般为NULL
    ofn.lpstrCustomFilter = NULL;

    // 一般为0
    ofn.nMaxCustFilter = 0;

    // 指示默认过滤器为第几项
    ofn.nFilterIndex = 0;

    // 用于保存文件的完事路径及文件名
    ofn.lpstrFile = NULL;

    // 指示上面结构的大小
    ofn.nMaxFile = MAX_PATH;

    // 用于保存文件名，不包括路径
    ofn.lpstrFileTitle = NULL;

    // 指示上面结构的大小
    ofn.nMaxFileTitle = MAX_PATH;

    // 指示打开对话框的第一路径，
    // 我发现为NULL时，初始化路径总是“我的文档”。
    ofn.lpstrInitialDir = NULL;

    // 指示对话框的caption, 我们一般为NULL，让系统指示， 当然也可以自己设置。
    ofn.lpstrTitle = NULL;

    // 这个东西在打开保存等有点不同，下面是为了打开而设置的
    // 我们以后会看到保存时此项的设置。
    ofn.Flags = OFN_HIDEREADONLY;

    // 为0就可以了
    ofn.nFileOffset = 0;

    // 为0就可以了
    ofn.nFileExtension = 0;

    // 如果你保存的时候忘记加.txt时，它会自动给你加上。
    ofn.lpstrDefExt = NULL;

    // 为0就可以了
    ofn.lCustData = 0;

    // 为NULL就可以了
    ofn.lpfnHook = NULL;

    // 如果想定制对话框， 下面的就不能为NULL了
    // 但是我们一般为NULL。
    ofn.lpTemplateName = NULL;

    ZChar path[1024+1] = { 0 };
    //zstrncpy(path, initializeDir.c_str(), 1024);
	ZString dirWithBackSlashes = initializeDir;
	zbase_utils::pathEnsureSlashsAreBack(&dirWithBackSlashes);
	ofn.lpstrInitialDir = dirWithBackSlashes.c_str();
    ofn.lpstrFile = path;
    ofn.lpstrFilter = typeFilter.c_str();
    ofn.lpstrTitle = title.c_str();
	ofn.lpstrDefExt = ZTEXT(".txt");
    ofn.Flags= OFN_HIDEREADONLY|OFN_FILEMUSTEXIST|OFN_ENABLESIZING;
    if (!GetOpenFileNameW(&ofn))
        return ZTEXT("");

    return path;
}

ZString zwin32_utils::askForSaveFileName(const ZString& title, const ZString& initializeDir, const ZChar* allowedTypes)
{
	ZString typeFilter = _allowTypesToFilter(allowedTypes);

	OPENFILENAMEW ofn = { 0 };
	ofn.lStructSize = sizeof(OPENFILENAME);// 确定结构的大小
	ofn.hwndOwner = NULL;// 指定它的父窗口
	// 一般为NULL，表示我们使用的是通用对话框，
	// 当然我们也可以自定义对话框，此时hInstance指示资源的handle。
	ofn.hInstance = NULL;

	// 一般为NULL
	ofn.lpstrCustomFilter = NULL;

	// 一般为0
	ofn.nMaxCustFilter = 0;

	// 指示默认过滤器为第几项
	ofn.nFilterIndex = 0;

	// 用于保存文件的完事路径及文件名
	ofn.lpstrFile = NULL;

	// 指示上面结构的大小
	ofn.nMaxFile = MAX_PATH;

	// 用于保存文件名，不包括路径
	ofn.lpstrFileTitle = NULL;

	// 指示上面结构的大小
	ofn.nMaxFileTitle = MAX_PATH;

	// 指示打开对话框的第一路径，
	// 我发现为NULL时，初始化路径总是“我的文档”。
	ofn.lpstrInitialDir = NULL;

	// 指示对话框的caption, 我们一般为NULL，让系统指示， 当然也可以自己设置。
	ofn.lpstrTitle = NULL;

	// 这个东西在打开保存等有点不同，下面是为了打开而设置的
	// 我们以后会看到保存时此项的设置。
	ofn.Flags = OFN_HIDEREADONLY;

	// 为0就可以了
	ofn.nFileOffset = 0;

	// 为0就可以了
	ofn.nFileExtension = 0;

	// 如果你保存的时候忘记加.txt时，它会自动给你加上。
	ofn.lpstrDefExt = NULL;

	// 为0就可以了
	ofn.lCustData = 0;

	// 为NULL就可以了
	ofn.lpfnHook = NULL;

	// 如果想定制对话框， 下面的就不能为NULL了
	// 但是我们一般为NULL。
	ofn.lpTemplateName = NULL;

	ZChar path[1024+1] = { 0 };
	//zstrncpy(path, initializeDir.c_str(), 1024);
	ZString dirWithBackSlashes = initializeDir;
	zbase_utils::pathEnsureSlashsAreBack(&dirWithBackSlashes);
	ofn.lpstrInitialDir = dirWithBackSlashes.c_str();
	ofn.lpstrFile = path;
	ofn.lpstrFilter = typeFilter.c_str();
	ofn.lpstrTitle = title.c_str();
	ofn.lpstrDefExt = ZTEXT(".txt");
	ofn.Flags= OFN_HIDEREADONLY|OFN_ENABLESIZING|OFN_OVERWRITEPROMPT;
	if (!GetSaveFileNameW(&ofn))
		return ZTEXT("");

	return path;
}

int zwin32_utils::askForMultiOpenFileNames(const ZString& title, const ZString& initializeDir, const ZChar* allowedTypes, std::vector<ZString>* paths)
{
    ZString typeFilter = _allowTypesToFilter(allowedTypes);

    OPENFILENAMEW ofn = { 0 };
    ofn.lStructSize = sizeof(OPENFILENAME);// 确定结构的大小
    ofn.hwndOwner = NULL;// 指定它的父窗口
    // 一般为NULL，表示我们使用的是通用对话框，
    // 当然我们也可以自定义对话框，此时hInstance指示资源的handle。
    ofn.hInstance = NULL;

    // 一般为NULL
    ofn.lpstrCustomFilter = NULL;

    // 一般为0
    ofn.nMaxCustFilter = 0;

    // 指示默认过滤器为第几项
    ofn.nFilterIndex = 0;

    // 用于保存文件的完事路径及文件名
    ofn.lpstrFile = NULL;

    // 用于保存文件名，不包括路径
    ofn.lpstrFileTitle = NULL;

    // 指示上面结构的大小
    ofn.nMaxFileTitle = MAX_PATH;

    // 指示打开对话框的第一路径，
    // 我发现为NULL时，初始化路径总是“我的文档”。
    ofn.lpstrInitialDir = NULL;

    // 指示对话框的caption, 我们一般为NULL，让系统指示， 当然也可以自己设置。
    ofn.lpstrTitle = NULL;

    // 这个东西在打开保存等有点不同，下面是为了打开而设置的
    // 我们以后会看到保存时此项的设置。
    ofn.Flags = OFN_HIDEREADONLY;

    // 为0就可以了
    ofn.nFileOffset = 0;

    // 为0就可以了
    ofn.nFileExtension = 0;

    // 如果你保存的时候忘记加.txt时，它会自动给你加上。
    ofn.lpstrDefExt = NULL;

    // 为0就可以了
    ofn.lCustData = 0;

    // 为NULL就可以了
    ofn.lpfnHook = NULL;

    // 如果想定制对话框， 下面的就不能为NULL了
    // 但是我们一般为NULL。
    ofn.lpTemplateName = NULL;

	ZString dirWithBackSlashes = initializeDir;
	zbase_utils::pathEnsureSlashsAreBack(&dirWithBackSlashes);

    ZChar* dirAndNames = new ZChar[1024*500];
	memset(dirAndNames, 0, 1024*500);
    //zstrncpy(dirAndNames, title.c_str(), 1024*500);
	ofn.lpstrInitialDir = dirWithBackSlashes.c_str();
    ofn.lpstrFile = dirAndNames; 
    ofn.nMaxFile = 1024*500;
    ofn.lpstrFilter = typeFilter.c_str();
	ofn.lpstrTitle = title.c_str();
    ofn.lpstrFileTitle = NULL;
    ofn.Flags= OFN_EXPLORER|OFN_HIDEREADONLY|OFN_FILEMUSTEXIST|OFN_ENABLESIZING|OFN_ALLOWMULTISELECT;
    
    int count = 0;
    BOOL ok = GetOpenFileNameW(&ofn);
    if (ok)
    {
        ZString path;
        ZString dir(dirAndNames, ofn.nFileOffset - 1);
        const ZChar* name = dirAndNames + ofn.nFileOffset;
        while (*name)
        {
            path = zbase_utils::pathAppend(dir, name);
            paths->push_back(path);
            name += zstrlen(name) + 1;
        }
    }
    delete [] dirAndNames;

    return count;
}

int CALLBACK BrowseCallbackProc(HWND hwnd, UINT uMsg, LPARAM lParam, LPARAM lpData)
{
	if (uMsg == BFFM_INITIALIZED)
	{
		// 发送消息以设置初始目录
		SendMessage(hwnd, BFFM_SETSELECTION, TRUE, lpData);
	}

	return 0;
}

ZString zwin32_utils::askForDirectory(const ZString& title, const ZString& initializeDir)
{
	BROWSEINFOW bi = { 0 };
	wchar_t buffer[1024 * 4 + 1] = { 0 };

	bi.hwndOwner = NULL;
	bi.pszDisplayName = buffer;
	bi.lpszTitle = title.c_str();
	bi.ulFlags = BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE;

	// 传递初始目录
	bi.lpfn = BrowseCallbackProc;
	bi.lParam = (LPARAM)initializeDir.c_str();

	LPITEMIDLIST pidl = SHBrowseForFolder(&bi);
	if (!pidl)
		return L"";

	SHGetPathFromIDList(pidl, buffer);
	CoTaskMemFree(pidl);

	return ZString(buffer);
}

bool zwin32_utils::loadDataFromResource(int id, const ZChar* type, std::string* data)
{
    HMODULE hModule = currentModuleHandle();
    HRSRC hRsrc = FindResource(hModule, MAKEINTRESOURCE(id), type);
    if (NULL == hRsrc)
        return false;

    DWORD dwSize = SizeofResource(hModule, hRsrc);
    if (0 == dwSize)
        return false;

    HGLOBAL hGlobal = LoadResource(hModule, hRsrc);
    if (NULL == hGlobal)
        return false;

    LPVOID pBuffer = LockResource(hGlobal);
    if (NULL == pBuffer)
        return false;

    data->append((const char*)pBuffer, dwSize);

    UnlockResource(hGlobal);
    //FreeResource(hGlobal);

    return true;
}

extern "C" IMAGE_DOS_HEADER __ImageBase;
HMODULE zwin32_utils::currentModuleHandle()
{
    return (HMODULE)&__ImageBase;
}


bool zwin32_utils::replaceCodeToJmp(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen, const void* jmpToAddr)
{
#pragma pack(1)
    struct _CallAndJmpOpcode
    {
        zuint8_t command;
        zuint32_t offset;
    };
#pragma pack()

    // E9 XX XX XX XX    jmp  jmpToAddr
    // 90                nop
    _CallAndJmpOpcode jmpCode;
    jmpCode.command = 0xE9;
    jmpCode.offset = (const zuint8_t*)jmpToAddr - (toReplaceAddr+sizeof(jmpCode));

    return replaceCode(toReplaceAddr, toReplaceCode, toReplaceLen, (const zuint8_t*)&jmpCode, sizeof(jmpCode));
}

bool zwin32_utils::replaceCodeToJmp64(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen, const void* jmpToAddr)
{
    //68 XX XX XX XX				push LowAddress
    //C7 44 24 04 XX XX XX XX       mov dword ptr ss:[rsp + 4],HighAddress
    //C3                            ret
#pragma pack(1)
    struct _Jmp64Opcode
    {
        _Jmp64Opcode()
        {
            pushCommand = 0x68;
            moveCommand[0] = 0xC7;
            moveCommand[1] = 0x44;
            moveCommand[2] = 0x24;
            moveCommand[3] = 0x04;
            retCommand = 0xC3;
        }
        zuint8_t pushCommand;
        zuint32_t addressLower32bits;
        zuint8_t moveCommand[4];
        zuint32_t addressHight32bits;
        zuint8_t retCommand;
    };
#pragma pack()
    _Jmp64Opcode jmpCode;
    jmpCode.addressLower32bits = LODWORD(((zuint64_t)jmpToAddr));
    jmpCode.addressHight32bits = HIDWORD(((zuint64_t)jmpToAddr));
    return replaceCode(toReplaceAddr, toReplaceCode, toReplaceLen, (const zuint8_t*)&jmpCode, sizeof(jmpCode));
}

bool zwin32_utils::replaceCode(zuint8_t* toReplaceAddr, const char* toReplaceCode, const zuint8_t* newCode, size_t newCodeLen)
{
    if (toReplaceCode && !zbase_utils::matchBytes(toReplaceAddr, toReplaceCode))
    {
        ZString hex = zbase_utils::codePageToWstring(toReplaceCode);
        //zbase_utils::bytesToHexString((const char*)toReplaceCode, toReplaceLen, &hex, ZTEXT(' '));
        ZERROR(ZTEXT("ReplaceCode failed, can't find '%s' at %p"), hex.c_str(), toReplaceAddr);
        DebugBreak();
        return false;
    }
    size_t toReplaceLen = toReplaceCode ? ((strlen(toReplaceCode) + 1) / 3) : newCodeLen;

    HANDLE hprocess = OpenProcess(PROCESS_ALL_ACCESS, FALSE, GetCurrentProcessId());
    if (NULL == hprocess)
        return false;

    zuint8_t* buf = new zuint8_t[toReplaceLen];
    if (!buf)
    {
        ZERROR(ZTEXT("ReplaceCode failed, VirtualAllocEx failed, error=%d, target=%p"), GetLastError(), toReplaceAddr);
        CloseHandle(hprocess);
        return false;
    }

    memcpy(buf, newCode, newCodeLen);
    for (size_t i = newCodeLen; i < toReplaceLen; ++i)
        buf[i] = 0x90; //NOP

    // https://github.com/OALabs/trashdbg/issues/3
    // https://devblogs.microsoft.com/oldnewthing/20181206-00/?p=100415
    // https://www.unknowncheats.me/forum/c-and-c-/194439-writeprocessmemory.html
    DWORD oldProtect = 0;
    if (!VirtualProtectEx(hprocess, toReplaceAddr, toReplaceLen, PAGE_EXECUTE_READWRITE, &oldProtect))
    {
        ZERROR(ZTEXT("ReplaceCode failed, VirtualProtectEx failed, error=%d, target=%p"), GetLastError(), toReplaceAddr);
        CloseHandle(hprocess);
        delete [] buf;
        return false;
    }

    SIZE_T writtenLen = 0;
    BOOL succ = WriteProcessMemory(hprocess, toReplaceAddr, buf, toReplaceLen, &writtenLen);
    if (!succ)
    {
        ZERROR(ZTEXT("ReplaceCode failed, WriteProcessMemory failed, error=%d, target=%p"), GetLastError(), toReplaceAddr);
    }

    delete [] buf;
    VirtualProtectEx(hprocess, toReplaceAddr, toReplaceLen, oldProtect, &oldProtect);
    CloseHandle(hprocess);

    return true;
}

bool zwin32_utils::replaceCodeToJmp(zuint8_t* toReplaceAddr, const char* toReplaceCode, const void* jmpToAddr)
{
#pragma pack(1)
    struct _CallAndJmpOpcode
    {
        zuint8_t command;
        zuint32_t offset;
    };
#pragma pack()

    // E9 XX XX XX XX    jmp  jmpToAddr
    // 90                nop
    _CallAndJmpOpcode jmpCode;
    jmpCode.command = 0xE9;
    jmpCode.offset = (const zuint8_t*)jmpToAddr - (toReplaceAddr+sizeof(jmpCode));

    return replaceCode(toReplaceAddr, toReplaceCode, (const zuint8_t*)&jmpCode, sizeof(jmpCode));
}

bool zwin32_utils::replaceCodeToNop(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen)
{
    static const zuint8_t s_nop[] = { 0x90, 0x90, 0x90, 0x90, 0x90, 0x90 };
    return replaceCode(toReplaceAddr, toReplaceCode, toReplaceLen, s_nop, 1);
}

bool zwin32_utils::replaceCode(zuint8_t* toReplaceAddr, const zuint8_t* toReplaceCode, size_t toReplaceLen, const zuint8_t* newCode, size_t newCodeLen)
{
    if (toReplaceCode && 0 != memcmp(toReplaceAddr, toReplaceCode, toReplaceLen))
    {
        ZString hex;
        zbase_utils::bytesToHexString((const char*)toReplaceCode, toReplaceLen, &hex, ZTEXT(' '));
        ZERROR(ZTEXT("ReplaceCode failed, can't find '%s' at %p"), hex.c_str(), toReplaceAddr);
        DebugBreak();
        return false;
    }

    HANDLE hprocess = OpenProcess(PROCESS_ALL_ACCESS, FALSE, GetCurrentProcessId());
    if (NULL == hprocess)
        return false;

    zuint8_t* buf = new zuint8_t[toReplaceLen];
    if (!buf)
    {
        ZERROR(ZTEXT("ReplaceCode failed, VirtualAllocEx failed, error=%d, target=%p"), GetLastError(), toReplaceAddr);
        CloseHandle(hprocess);
        return false;
    }

    memcpy(buf, newCode, newCodeLen);
    for (size_t i = newCodeLen; i < toReplaceLen; ++i)
        buf[i] = 0x90; //NOP

    // https://github.com/OALabs/trashdbg/issues/3
    // https://devblogs.microsoft.com/oldnewthing/20181206-00/?p=100415
    // https://www.unknowncheats.me/forum/c-and-c-/194439-writeprocessmemory.html
    DWORD oldProtect = 0;
    if (!VirtualProtectEx(hprocess, toReplaceAddr, toReplaceLen, PAGE_EXECUTE_READWRITE, &oldProtect))
    {
        ZERROR(ZTEXT("ReplaceCode failed, VirtualProtectEx failed, error=%d, target=%p"), GetLastError(), toReplaceAddr);
        CloseHandle(hprocess);
        delete [] buf;
        return false;
    }

    SIZE_T writtenLen = 0;
    BOOL succ = WriteProcessMemory(hprocess, toReplaceAddr, buf, toReplaceLen, &writtenLen);
    if (!succ)
    {
        ZERROR(ZTEXT("ReplaceCode failed, WriteProcessMemory failed, error=%d, target=%p"), GetLastError(), toReplaceAddr);
    }

    delete [] buf;
    VirtualProtectEx(hprocess, toReplaceAddr, toReplaceLen, oldProtect, &oldProtect);
    CloseHandle(hprocess);

    return succ;
}

bool zwin32_utils::replaceCodeToJmp64(zuint8_t* toReplaceAddr, const char* toReplaceCode, const void* jmpToAddr)
{
    //68 XX XX XX XX				push LowAddress
    //C7 44 24 04 XX XX XX XX       mov dword ptr ss:[rsp + 4],HighAddress
    //C3                            ret
#pragma pack(1)
    struct _Jmp64Opcode
    {
        _Jmp64Opcode()
        {
            pushCommand = 0x68;
            moveCommand[0] = 0xC7;
            moveCommand[1] = 0x44;
            moveCommand[2] = 0x24;
            moveCommand[3] = 0x04;
            retCommand = 0xC3;
        }
        zuint8_t pushCommand;
        zuint32_t addressLower32bits;
        zuint8_t moveCommand[4];
        zuint32_t addressHight32bits;
        zuint8_t retCommand;
    };
#pragma pack()
    _Jmp64Opcode jmpCode;
    jmpCode.addressLower32bits = LODWORD(((zuint64_t)jmpToAddr));
    jmpCode.addressHight32bits = HIDWORD(((zuint64_t)jmpToAddr));
    return replaceCode(toReplaceAddr, toReplaceCode, (const zuint8_t*)&jmpCode, sizeof(jmpCode));
}

void zwin32_utils::postDelayedTask(HWND hwnd, DWORD ms, const ZVoidFunction& fn)
{
    typedef std::map<UINT,void*> _TimerDataMap;
    static _TimerDataMap s_timerMap;
    class _OneShotTimer
    {
    public:
        _OneShotTimer(HWND hwnd, DWORD ms, const ZVoidFunction& f)
            : m_hwnd(hwnd)
            , m_id(0)
            , m_cb(f)
            , m_ms(ms)
        {
            static UINT_PTR s_timerIdSeed = 2048+1;
            m_id = ++ s_timerIdSeed;
            SetTimer(hwnd, m_id, m_ms, &_OneShotTimer::_staticCall);
            s_timerMap[m_id] = this;
        }

    protected:
        HWND m_hwnd;
        UINT_PTR m_id;
        ZVoidFunction m_cb;
        DWORD m_ms;

        static void CALLBACK _staticCall(HWND hwnd, UINT uMsg, UINT_PTR idEvent, DWORD dwTime)
        {
            _OneShotTimer* pthis = (_OneShotTimer*)s_timerMap[idEvent];
            pthis->_call();
        }

        void _call()
        {
            KillTimer(NULL, m_id);
            s_timerMap.erase(m_id);
            m_cb();
            delete this;
        }
    };

    new _OneShotTimer(hwnd, ms, fn);
}

ZAutoResumeSuspendThread::ZAutoResumeSuspendThread(DWORD tid)
{
    assert(GetCurrentThreadId() != tid);
    assert(tid != 0);

    m_threadId = tid;
    m_hthread = OpenThread(THREAD_SUSPEND_RESUME, FALSE, m_threadId);
    if (m_hthread)
    {
        SuspendThread(m_hthread);
    }
}

ZAutoResumeSuspendThread::~ZAutoResumeSuspendThread()
{
    if (m_hthread)
    {
        ResumeThread(m_hthread);
        CloseHandle(m_hthread);
    }
}

void zwin32_utils::mouseControl(HWND hwnd, DWORD flags, int clientX, int clientY)
{
	int dx = 0;
	int dy = 0;

	if (clientX >= 0 && clientY >= 0)
	{
		POINT pt = { clientX, clientY };
		ClientToScreen(hwnd, &pt);

		int screenW = GetSystemMetrics(SM_CXSCREEN);
		int screenH = GetSystemMetrics(SM_CYSCREEN);

		double scaleX = 65535/screenW;
		double scaleY = 65535/screenH;

		dx = ceilf(pt.x * scaleX);
		dy = ceilf(pt.y * scaleY);

		flags |= MOUSEEVENTF_ABSOLUTE;
	}

    mouse_event(flags, dx, dy, 0, 0);
}

bool zwin32_utils::createConsoleWindow()
{
	int hConHandle;

	long lStdHandle;

	//CONSOLE_SCREEN_BUFFER_INFO coninfo;

	FILE *fp;

	// allocate a console for this app

	AllocConsole();

	// set the screen buffer to be big enough to let us scroll text
    CONSOLE_SCREEN_BUFFER_INFOEX coninfo = { 0 };
    coninfo.cbSize = sizeof(coninfo);
	GetConsoleScreenBufferInfoEx(GetStdHandle(STD_OUTPUT_HANDLE), &coninfo);
	coninfo.dwSize.Y = 500;
    coninfo.dwSize.X = 110;
    coninfo.srWindow.Right = coninfo.srWindow.Left + 100;

    SMALL_RECT wndrect = coninfo.srWindow;
	SetConsoleScreenBufferInfoEx(GetStdHandle(STD_OUTPUT_HANDLE), &coninfo);
    SetConsoleWindowInfo(GetStdHandle(STD_OUTPUT_HANDLE), TRUE, &wndrect);

	// redirect unbuffered STDOUT to the console
	lStdHandle = (long)GetStdHandle(STD_OUTPUT_HANDLE);
	hConHandle = _open_osfhandle(lStdHandle, _O_TEXT);

	fp = _fdopen(hConHandle, "w");
	//*stdout = *fp;
	setvbuf(stdout, NULL, _IONBF, 0);

	// redirect unbuffered STDIN to the console
	lStdHandle = (long)GetStdHandle(STD_INPUT_HANDLE);
	hConHandle = _open_osfhandle(lStdHandle, _O_TEXT);
	fp = _fdopen(hConHandle, "r");
	*stdin = *fp;
	setvbuf(stdin, NULL, _IONBF, 0);

	// redirect unbuffered STDERR to the console
	lStdHandle = (long)GetStdHandle(STD_ERROR_HANDLE);
	hConHandle = _open_osfhandle(lStdHandle, _O_TEXT);
	fp = _fdopen(hConHandle, "w");
	*stderr = *fp;

	setvbuf(stderr, NULL, _IONBF, 0);

	// make cout, wcout, cin, wcin, wcerr, cerr, wclog and clog
	freopen("CON", "w", stdout);
	freopen("CON", "w", stderr);
	freopen("CON", "r", stdin); // Note: "r", not "w".

	// point to console as well
	std::ios::sync_with_stdio();

    return true;
}


bool zwin32_utils::attachOrCreateConsoleWindow()
{
    if (attachConsoleWindow())
        return true;

    if (createConsoleWindow())
        return true;

    return false;
}

bool zwin32_utils::attachConsoleWindow()
{
    if (AttachConsole(ATTACH_PARENT_PROCESS)) 
    {
		freopen("CONOUT$", "w", stdout);
		freopen("CONOUT$", "w", stderr);
        return true;
	}
    return false;
}


bool zwin32_utils::hasRedirectedStdOutput()
{
    HANDLE stdoutHandle = GetStdHandle(STD_OUTPUT_HANDLE);
    HANDLE stderrHandle = GetStdHandle(STD_ERROR_HANDLE);

    DWORD stdoutType = stdoutHandle == NULL || stdoutHandle == INVALID_HANDLE_VALUE ? FILE_TYPE_UNKNOWN : GetFileType(stdoutHandle);
    DWORD stderrType = stderrHandle == NULL || stderrHandle == INVALID_HANDLE_VALUE ? FILE_TYPE_UNKNOWN : GetFileType(stderrHandle);

    return stdoutType == FILE_TYPE_PIPE || stdoutType == FILE_TYPE_DISK ||
        stderrType == FILE_TYPE_PIPE || stderrType == FILE_TYPE_DISK;
}


bool zwin32_utils::bindStdOutputToStdHandles()
{
    bool result = false;
    HANDLE currentProcess = GetCurrentProcess();

    HANDLE stdoutHandle = GetStdHandle(STD_OUTPUT_HANDLE);
    if (stdoutHandle != NULL && stdoutHandle != INVALID_HANDLE_VALUE)
    {
        HANDLE duplicatedHandle = NULL;
        if (DuplicateHandle(currentProcess, stdoutHandle, currentProcess, &duplicatedHandle, 0, TRUE, DUPLICATE_SAME_ACCESS))
        {
            int fd = _open_osfhandle((intptr_t)duplicatedHandle, _O_TEXT);
            if (fd >= 0)
            {
                bool fdMoved = false;
                int stdoutFd = _fileno(stdout);
                if (stdoutFd >= 0 && _dup2(fd, stdoutFd) == 0)
                {
                    fdMoved = true;
                    clearerr(stdout);
                    setvbuf(stdout, NULL, _IONBF, 0);
                    result = true;
                }
                else
                {
                    FILE* fp = _fdopen(fd, "w");
                    if (fp)
                    {
                        fdMoved = true;
                        *stdout = *fp;
                        clearerr(stdout);
                        setvbuf(stdout, NULL, _IONBF, 0);
                        result = true;
                    }
                }

                if (!fdMoved)
                    _close(fd);
            }
            else
            {
                CloseHandle(duplicatedHandle);
            }
        }
    }

    HANDLE stderrHandle = GetStdHandle(STD_ERROR_HANDLE);
    if (stderrHandle != NULL && stderrHandle != INVALID_HANDLE_VALUE)
    {
        HANDLE duplicatedHandle = NULL;
        if (DuplicateHandle(currentProcess, stderrHandle, currentProcess, &duplicatedHandle, 0, TRUE, DUPLICATE_SAME_ACCESS))
        {
            int fd = _open_osfhandle((intptr_t)duplicatedHandle, _O_TEXT);
            if (fd >= 0)
            {
                bool fdMoved = false;
                int stderrFd = _fileno(stderr);
                if (stderrFd >= 0 && _dup2(fd, stderrFd) == 0)
                {
                    fdMoved = true;
                    clearerr(stderr);
                    setvbuf(stderr, NULL, _IONBF, 0);
                    result = true;
                }
                else
                {
                    FILE* fp = _fdopen(fd, "w");
                    if (fp)
                    {
                        fdMoved = true;
                        *stderr = *fp;
                        clearerr(stderr);
                        setvbuf(stderr, NULL, _IONBF, 0);
                        result = true;
                    }
                }

                if (!fdMoved)
                    _close(fd);
            }
            else
            {
                CloseHandle(duplicatedHandle);
            }
        }
    }

    std::ios::sync_with_stdio();
    return result;
}
bool zwin32_utils::loadXmlFromFileOrResource(const ZString& logName, ZXmlDocument* xml, const ZString& path, int resId, bool alertError)
{
    pugi::xml_parse_result result = xml->load_file(path.c_str());
    if (result)
    {
        //ZINFO(ZTEXT("Loaded %s from file"), logName.c_str());
        return true;
    }

    do
    {
        std::string xmlData;
        if (!zwin32_utils::loadDataFromResource(resId, ZTEXT("BIN"), &xmlData))
        {
            result.status = pugi::status_io_error;
            break;
        }

        result = xml->load_buffer(xmlData.data(), xmlData.size());
        if (!result)
        {
            break;
        }

        //ZINFO(ZTEXT("Loaded %s from resource"), logName.c_str());
        return true;
    }
    while (0);

    ZString desc = zbase_utils::codePageToWstring(result.description(), CP_UTF8);
    ZERROR(ZTEXT("Load %s '%s' failed, %s"), logName.c_str(), path.c_str(), desc.c_str());
    
    if (alertError)
        zwin32_utils::errorBoxOkF(ZTEXT("Load %s failed, error%d"), logName.c_str(), GetLastError());

    return false;
}

/*
typedef enum _FILE_INFORMATION_CLASS
{
// end_wdm
    FileDirectoryInformation         = 1,
    FileFullDirectoryInformation,   // 2
    FileBothDirectoryInformation,   // 3
    FileBasicInformation,           // 4  wdm
    FileStandardInformation,        // 5  wdm
    FileInternalInformation,        // 6
    FileEaInformation,              // 7
    FileAccessInformation,          // 8
    FileNameInformation,            // 9
    FileRenameInformation,          // 10
    FileLinkInformation,            // 11
    FileNamesInformation,           // 12
    FileDispositionInformation,     // 13
    FilePositionInformation,        // 14 wdm
    FileFullEaInformation,          // 15
    FileModeInformation,            // 16
    FileAlignmentInformation,       // 17
    FileAllInformation,             // 18
    FileAllocationInformation,      // 19
    FileEndOfFileInformation,       // 20 wdm
    FileAlternateNameInformation,   // 21
    FileStreamInformation,          // 22
    FilePipeInformation,            // 23
    FilePipeLocalInformation,       // 24
    FilePipeRemoteInformation,      // 25
    FileMailslotQueryInformation,   // 26
    FileMailslotSetInformation,     // 27
    FileCompressionInformation,     // 28
    FileObjectIdInformation,        // 29
    FileCompletionInformation,      // 30
    FileMoveClusterInformation,     // 31
    FileQuotaInformation,           // 32
    FileReparsePointInformation,    // 33
    FileNetworkOpenInformation,     // 34
    FileAttributeTagInformation,    // 35
    FileTrackingInformation,        // 36
    FileIdBothDirectoryInformation, // 37
    FileIdFullDirectoryInformation, // 38
    FileValidDataLengthInformation, // 39
    FileShortNameInformation,       // 40
    FileMaximumInformation
// begin_wdm
} FILE_INFORMATION_CLASS, *PFILE_INFORMATION_CLASS;

typedef struct _UNICODE_STRING
{
    USHORT Length;
    USHORT MaximumLength;
#ifdef MIDL_PASS
    [size_is(MaximumLength / 2), length_is((Length) / 2) ] USHORT * Buffer;
#else // MIDL_PASS
    PWSTR  Buffer;
#endif // MIDL_PASS
} UNICODE_STRING, *PUNICODE_STRING;
*/

typedef struct _OBJECT_NAME_INFORMATION
{
    UNICODE_STRING Name;
} OBJECT_NAME_INFORMATION, *POBJECT_NAME_INFORMATION;

typedef NTSTATUS (NTAPI *NtQueryInformationFilePrototype)(
    IN  HANDLE                 FileHandle,
    OUT PIO_STATUS_BLOCK       IoStatusBlock,
    OUT PVOID                  FileInformation,
    IN  DWORD                  Length,
    IN  FILE_INFORMATION_CLASS FileInformationClass);

typedef long (__stdcall* NtQueryObjectPrototype)(
    HANDLE ObjectHandle,
    ULONG ObjectInformationClass,
    PVOID ObjectInformation,
    ULONG ObjectInformationLength,
    PULONG ReturnLength);

//NtQueryInformationFilePrototype NtQueryInformationFile = NULL;
//NtQueryObjectPrototype NtQueryObject = NULL;

ZString zwin32_utils::pathNameFromHandle(HANDLE handle)
{
    //if (!NtQueryInformationFile)
    //{
    //    HMODULE ntdll = LoadLibrary(_T("ntdll.dll"));
    //    NtQueryInformationFile = (NtQueryInformationFilePrototype)GetProcAddress(ntdll, "NtQueryInformationFile");
    //}

    //ZString path;

    //size_t infoSize = sizeof(OBJECT_NAME_INFORMATION) + MAX_PATH * sizeof(WCHAR);
    //POBJECT_NAME_INFORMATION info = (POBJECT_NAME_INFORMATION)malloc(infoSize);
    //if (info != NULL)
    //{
    //    memset(info, 0, infoSize);

    //    NTSTATUS status = -1;
    //    HMODULE hNtdll = NULL;
    //    IO_STATUS_BLOCK IoStatus = { 0 };
    //    status = NtQueryInformationFile(handle, &IoStatus, info, infoSize, FILE_INFORMATION_CLASS(9));
    //    free(info);

    //    if (status == 0)
    //        path.assign(info->Name.Buffer, info->Name.Length);
    //}

    //ZString path;

    //if (!NtQueryObject)
    //{
    //    HMODULE ntdll = LoadLibraryW(ZTEXT("ntdll.dll"));
    //    NtQueryObject = (NtQueryObjectPrototype)GetProcAddress(ntdll, "NtQueryObject");
    //}

    //OBJECT_NAME_INFORMATION name = { 0 };
    //ULONG len = 0;
    //NTSTATUS ret = NtQueryObject(handle, 1 , &name, sizeof(name), &len);
    //if (ret != 0 || len == 0)
    //    return path;

    //OBJECT_NAME_INFORMATION* pname = (POBJECT_NAME_INFORMATION)malloc(len);
    //ret = NtQueryObject(handle, 1, pname, len, &len);
    //free(pname);
    //if (ret != 0)
    //    return path;

    //path.assign(pname->Name.Buffer, pname->Name.Length);
    //return path;

    ZChar pathBuf[1024+1] = { 0 };
    DWORD ret = GetFinalPathNameByHandle(handle, pathBuf, 1024, VOLUME_NAME_NT);
    ZString path = pathNtToDos(pathBuf);

    return path;
}

ZString zwin32_utils::pathNtToDos(const ZString& path)
{
    ZString fixedPath = path;
    if (zbase_utils::startsWith(fixedPath.c_str(), L"\\\\?\\")) 
    {
        fixedPath = fixedPath.substr(4);
    }
    return fixedPath;
}


bool zwin32_utils::waitProcessAlive(const ZString& path, int waitMs, ZFoundProcess* found)
{
    ZClock clock;
    while (clock.elpased() < waitMs)
    {
        ZFoundProcess process; 
        if (zwin32_utils::findProcessByPathOrName(path, &process))
        {
            if (found)
                *found = process;
            return true;
        }

        Sleep(100);
    }

    return false;
}


std::wstring zwin32_utils::readRegString(HKEY root, const ZString& node, const std::wstring& key, const ZString& default_val)
{
	if (NULL == root || node.empty())
		return default_val;

	WCHAR value[1024 * 10 + 1] = { 0 };
	DWORD valueType = REG_SZ;
	DWORD valueBytes = sizeof(value);
	if (ERROR_SUCCESS != SHGetValueW(root, node.c_str(), key.c_str(), &valueType, value, &valueBytes))
		return default_val;

	return value;
}


zuint32_t zwin32_utils::readRegDword(HKEY root, const ZString& node, const ZString& key, zuint32_t default_val)
{
	if (NULL == root || node.empty() || key.empty())
		return default_val;

	DWORD value = 0;
	DWORD valueType = REG_DWORD;
	DWORD valueBytes = sizeof(value);
	if (ERROR_SUCCESS != SHGetValueW(root, node.c_str(), key.c_str(), &valueType, &value, &valueBytes))
		return default_val;

	return value;
}


bool zwin32_utils::writeRegString(HKEY root, const ZString& node, const ZString& key, const ZString& val)
{
	if (NULL == root || node.empty() || key.empty())
		return false;

	if (ERROR_SUCCESS != SHSetValueW(root, node.c_str(), key.c_str(), REG_SZ, val.c_str(), val.size() * sizeof(WCHAR)))
		return false;

	return true;
}


bool zwin32_utils::writeRegDword(HKEY root, const ZString& node, const ZString& key, zuint32_t val)
{
	if (NULL == root || node.empty() || key.empty())
		return false;

	DWORD dwval = val;
	if (ERROR_SUCCESS != SHSetValueW(root, node.c_str(), key.c_str(), REG_DWORD, &dwval, sizeof(dwval)))
		return false;

	return true;
}


bool zwin32_utils::deleteRegKey(HKEY root, const ZString& node, const ZString& key)
{
	if (NULL == root || node.empty() || key.empty())
		return false;

	if (ERROR_SUCCESS != SHDeleteValueW(root, node.c_str(), key.c_str()))
		return false;

	return true;
}


bool zwin32_utils::deleteRegNode(HKEY root, const ZString& node)
{
	if (NULL == root || node.empty())
		return false;

	if (ERROR_SUCCESS != SHDeleteKeyW(root, node.c_str()))
		return false;

	return true;
}

bool zwin32_utils::getNtVersionNumbers(DWORD* dwMajorVer, DWORD* dwMinorVer, DWORD* dwBuildNumber)
{
    BOOL bRet = FALSE;
    static HMODULE hModNtdll = LoadLibraryW(L"ntdll.dll");
    if (hModNtdll)
    {
        typedef void (WINAPI *pfRTLGETNTVERSIONNUMBERS)(DWORD*, DWORD*, DWORD*);
        pfRTLGETNTVERSIONNUMBERS pfRtlGetNtVersionNumbers;
        pfRtlGetNtVersionNumbers = (pfRTLGETNTVERSIONNUMBERS)::GetProcAddress(hModNtdll, "RtlGetNtVersionNumbers");
        if (pfRtlGetNtVersionNumbers)
        {
            pfRtlGetNtVersionNumbers(dwMajorVer, dwMinorVer, dwBuildNumber);
            *dwBuildNumber &= 0x0ffff;
            bRet = TRUE;
        }

        //::FreeLibrary(hModNtdll);
        //hModNtdll = NULL;
    }

    return bRet;
}

bool zwin32_utils::isOsVistaOrLater()
{
    DWORD dwMajorVer = 0, dwMinorVer = 0, dwBuildNumber = 0;
    if (getNtVersionNumbers(&dwMajorVer, &dwMinorVer, &dwBuildNumber))
    {
        if (dwMajorVer >= 6)	// Windows vista or later
            return true;
    }

    return false;
}

bool zwin32_utils::isOsWindows10OrLater()
{
    DWORD dwMajorVer = 0, dwMinorVer = 0, dwBuildNumber = 0;
    if (getNtVersionNumbers(&dwMajorVer, &dwMinorVer, &dwBuildNumber))
    {
        if (dwMajorVer >= 10)	// Windows vista or later
            return true;
    }

    return false;
}


ZString zwin32_utils::getPEFileVersion(const ZString& path, DWORD* ms, DWORD* ls, bool fileVersion)
{
    BYTE  VersionBuffer[8192] = {0};
    DWORD dwVerSize;
    DWORD dwHandle;

    dwVerSize = GetFileVersionInfoSize(path.c_str(), &dwHandle);
    if (dwVerSize == 0 || dwVerSize > (sizeof(VersionBuffer) - 1))
        return ZTEXT("");

    if (GetFileVersionInfo(path.c_str(), 0, dwVerSize, VersionBuffer) == FALSE)
        return ZTEXT("");

    VS_FIXEDFILEINFO* pInfo;
    unsigned int nInfoLen;

    if (VerQueryValue(VersionBuffer, L"\\", (void**)&pInfo, &nInfoLen) == FALSE)
        return ZTEXT("");

    DWORD dwVerMS	= fileVersion ? pInfo->dwFileVersionMS : pInfo->dwProductVersionMS;
    DWORD dwVerLS	= fileVersion ? pInfo->dwFileVersionLS : pInfo->dwProductVersionLS;

    if (ms)
        *ms	= dwVerMS;

    if (ls)
        *ls	= dwVerLS;

    ZString result;
    result = zbase_utils::format1024(ZTEXT("%d.%d.%d.%d"), HIWORD(dwVerMS), LOWORD(dwVerMS), HIWORD(dwVerLS), LOWORD(dwVerLS));
    return result;
}

ZString zwin32_utils::GetSpecialPath(int csidl)
{
    LPITEMIDLIST ppidl = 0;
    SHGetSpecialFolderLocation(0, csidl, &ppidl);
    ZChar path[MAX_PATH+1] = { 0 };
    SHGetPathFromIDListW(ppidl, path);
    CoTaskMemFree(ppidl);
    return path;
}

ZString zwin32_utils::getCurrentModulePEVersion()
{
    ZString path = zbase_utils::currentModulePath();
    ZString version = zwin32_utils::getPEFileVersion(path);
    return version;
}

ZString zwin32_utils::getCurrentProcessPEVersion()
{
	ZString path = zbase_utils::currentProcessPath();
	ZString version = zwin32_utils::getPEFileVersion(path);
	return version;
}

int SundaySearch(const byte* target, int tLen, const char* pattern, int pLen)
{
    const int SHIFT_SIZE= 0x100;
    zuint8_t shiftBuf[SHIFT_SIZE] = { 0 };

    memset(shiftBuf, pLen + 1, SHIFT_SIZE);
    for (int i = 0; pattern[i]; i++) 
        shiftBuf[pattern[i]] = pLen - i;

    for (int i = 0; i < tLen - pLen; i += shiftBuf[target[i + pLen]])
    {
        for (int j = 0; j < pLen; j++)
        {
            if (target[i + j] != pattern[j])
                break;

            if (j == pLen - 1)
                return i;
        }
    }

    return -1;
}

/*
zint64_t zwin32_utils::searchBytesInProcess(HANDLE hProcess, const char* pattern)
{
    const int MEM_SIZE = 1024*10;
    byte mem[MEM_SIZE] = { 0 };
 
    MEMORY_BASIC_INFORMATION mbi = { 0 };
    for (zint64_t curAddress = (zint64_t)hProcess; ; curAddress += mbi.RegionSize)
    {
        VirtualQueryEx(hProcess, (void*)curAddress, &mbi, sizeof(MEMORY_BASIC_INFORMATION));
        if ((zint64_t)mbi.RegionSize <= 0) 
            break;

        if (mbi.State != MEM_COMMIT) 
            continue;

        //if (mbi.Protect != PAGE_READONLY && mbi.Protect != PAGE_READWRITE) 
        //    continue;
 
        for (int memIndex = 0; memIndex < (int)mbi.RegionSize / MEM_SIZE; memIndex++)
        {
            int beginAddress = curAddress + memIndex * MEM_SIZE;
            ReadProcessMemory(hProcess, (void*)(beginAddress), mem, MEM_SIZE, 0);
            int offset = SundaySearch(mem, MEM_SIZE, pattern);
            if (offset >= 0) 
                return beginAddress + offset;
        }
    }
 
    return -1;
}
*/

ZScopedEnsureWritable::ZScopedEnsureWritable(void* ptr, int len) 
{
	_protect(ptr, len);
}

ZScopedEnsureWritable::~ZScopedEnsureWritable()
{
	_unprotect();
}

void ZScopedEnsureWritable::_protect(void* ptr, int len)
{
	m_ptr = ptr;
	m_len = len;
    VirtualProtect(m_ptr, m_len, PAGE_EXECUTE_READWRITE, &m_oldProtect);
}

void ZScopedEnsureWritable::_unprotect()
{
	DWORD oldProtect = 0;
    VirtualProtect(m_ptr, m_len, m_oldProtect, &m_oldProtect);
}
