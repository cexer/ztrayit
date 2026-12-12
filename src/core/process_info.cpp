#include "process_info.h"
#include "log_service.h"

#include <TlHelp32.h>
#include <Psapi.h>
#include <shellapi.h>
#include <dwmapi.h>
#include <cwctype>

namespace zprocess_info
{

bool getProcessPath(DWORD processId, ZString* path)
{
    if (!path)
        return false;
    path->clear();
    if (processId == 0)
        return false;

    // 优先：受限查询权限即可读路径，且天然支持 64 位进程
    HANDLE hProcess = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, processId);
    if (hProcess)
    {
        ZChar buffer[MAX_PATH + 1] = { 0 };
        DWORD size = MAX_PATH;
        if (QueryFullProcessImageNameW(hProcess, 0, buffer, &size) && size > 0)
        {
            CloseHandle(hProcess);
            *path = buffer;
            return true;
        }
        CloseHandle(hProcess);
    }

    // 回退：进程快照枚举（对同位进程仍有效）
    HANDLE hSnapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (hSnapshot == INVALID_HANDLE_VALUE)
        return false;

    PROCESSENTRY32W entry = { 0 };
    entry.dwSize = sizeof(entry);
    bool found = false;
    if (Process32FirstW(hSnapshot, &entry))
    {
        for (;;)
        {
            if (entry.th32ProcessID == processId)
            {
                // 快照里只有文件名，需要借助模块枚举补全路径
                HANDLE hModSnap = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, processId);
                if (hModSnap != INVALID_HANDLE_VALUE)
                {
                    MODULEENTRY32W modEntry = { 0 };
                    modEntry.dwSize = sizeof(modEntry);
                    if (Module32FirstW(hModSnap, &modEntry))
                        *path = modEntry.szExePath;
                    else
                        *path = entry.szExeFile;
                    CloseHandle(hModSnap);
                }
                else
                {
                    *path = entry.szExeFile;
                }
                found = !path->empty();
                break;
            }
            if (!Process32NextW(hSnapshot, &entry))
                break;
        }
    }
    CloseHandle(hSnapshot);

    if (found)
        ZTRACE(ZTEXT("Process path resolved via snapshot fallback: pid=%u path=%s"), processId, path->c_str());
    return found;
}

bool getProcessExeNameUpper(DWORD processId, ZString* exeNameUpper)
{
    if (!exeNameUpper)
        return false;

    ZString path;
    if (!getProcessPath(processId, &path))
        return false;

    size_t pos = path.find_last_of(ZTEXT("\\/"));
    ZString name = (pos == ZString::npos) ? path : path.substr(pos + 1);
    if (name.empty())
        return false;

    *exeNameUpper = name;
    for (size_t i = 0; i < exeNameUpper->size(); ++i)
        (*exeNameUpper)[i] = (ZChar)towupper((WCHAR)(*exeNameUpper)[i]);
    return true;
}

bool getWindowInfo(HWND hwnd, DWORD* processId, ZString* className, ZString* title)
{
    if (!hwnd || !IsWindow(hwnd))
        return false;

    DWORD pid = 0;
    GetWindowThreadProcessId(hwnd, &pid);
    if (processId)
        *processId = pid;

    if (className)
    {
        ZChar buffer[512] = { 0 };
        GetClassNameW(hwnd, buffer, 511);
        *className = buffer;
    }

    if (title)
    {
        int len = GetWindowTextLengthW(hwnd);
        if (len > 0 && len < 4096)
        {
            ZString buffer;
            buffer.resize(len + 1);
            GetWindowTextW(hwnd, &buffer[0], len + 1);
            buffer.resize(len);
            *title = buffer;
        }
        else
        {
            title->clear();
        }
    }

    return true;
}

void enumTopLevelWindows(EnumTopWindowProc proc, LPARAM lParam)
{
    if (!proc)
        return;

    // EnumWindows 回调需要静态转发；枚举在主线程进行，用静态暂存传参
    static EnumTopWindowProc s_proc = NULL;
    static LPARAM s_lParam = 0;
    s_proc = proc;
    s_lParam = lParam;

    struct _Context
    {
        static BOOL CALLBACK _cb(HWND hwnd, LPARAM lParam)
        {
            ZUNUSED_PARAMETER(lParam);
            if (!s_proc)
                return TRUE;
            return s_proc(hwnd, s_lParam) ? TRUE : FALSE;
        }
    };

    EnumWindows(_Context::_cb, 0);
    s_proc = NULL;
}

bool isManageableTopWindow(HWND hwnd, HWND selfExemptHwnd)
{
    return isManageableTopWindowEx(hwnd, selfExemptHwnd, false);
}

bool isManageableTopWindowEx(HWND hwnd, HWND selfExemptHwnd, bool allowHidden)
{
    if (!hwnd || !IsWindow(hwnd))
        return false;
    if (hwnd == selfExemptHwnd || hwnd == GetDesktopWindow())
        return false;
    if (!allowHidden && !IsWindowVisible(hwnd))
        return false;

    // 排除 DWM cloaked 窗口（UWP 挂起实例、隐藏虚拟桌面窗口等）
    DWORD cloaked = 0;
    HRESULT hr = DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, &cloaked, sizeof(cloaked));
    if (SUCCEEDED(hr) && cloaked)
        return false;

    // 排除工具窗口/无主窗口风格中明显不可交互的：WS_EX_TOOLWINDOW 且无标题
    LONG_PTR exStyle = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    if ((exStyle & WS_EX_TOOLWINDOW) && GetWindowTextLengthW(hwnd) == 0)
        return false;

    // 必须有 pid（枚举阶段已过滤，这里双保险）
    DWORD pid = 0;
    GetWindowThreadProcessId(hwnd, &pid);
    return pid != 0;
}

HICON getWindowIconLarge(HWND hwnd)
{
    if (!hwnd || !IsWindow(hwnd))
        return NULL;

    // 大图标优先
    HICON icon = (HICON)SendMessageW(hwnd, WM_GETICON, ICON_BIG, 0);
    if (!icon)
        icon = (HICON)GetClassLongPtrW(hwnd, GCLP_HICONSM);
    if (!icon)
        icon = (HICON)GetClassLongPtrW(hwnd, GCLP_HICON);
    if (!icon)
    {
        // 回退：从进程 exe 提取
        DWORD pid = 0;
        GetWindowThreadProcessId(hwnd, &pid);
        ZString path;
        if (pid && getProcessPath(pid, &path) && !path.empty())
        {
            HICON large = NULL;
            UINT extracted = ExtractIconExW(path.c_str(), 0, &large, NULL, 1);
            if (extracted > 0 && large)
                icon = large;
        }
    }

    if (icon)
    {
        // WM_GETICON/类图标的所有权属于窗口，复制一份交给调用方释放
        HICON copy = CopyIcon(icon);
        if (copy)
            return copy;
    }
    return icon;
}

} // namespace zprocess_info