#pragma once

// 进程/窗口信息查询（核心层基础能力，不含业务判断）：
// - 64 位安全的进程路径解析（原版 SNAPMODULE 在 32 位下查不到 64 位进程，这里修复）
// - 窗口 → pid/类名/标题
// - 顶层窗口枚举

#include "base_utils.h"

namespace zprocess_info
{
    // 取进程完整路径（优先 QueryFullProcessImageNameW，失败回退快照枚举）
    bool getProcessPath(DWORD processId, ZString* path);

    // 取进程 exe 文件名并转大写（原版 Profile 的 App 匹配键格式，如 NOTEPAD.EXE）
    bool getProcessExeNameUpper(DWORD processId, ZString* exeNameUpper);

    // 取窗口 pid/类名/标题（标题为空表示无标题窗口）
    bool getWindowInfo(HWND hwnd, DWORD* processId, ZString* className, ZString* title);

    // 顶层可见窗口枚举回调；返回 false 终止枚举
    typedef bool (*EnumTopWindowProc)(HWND hwnd, LPARAM lParam);
    void enumTopLevelWindows(EnumTopWindowProc proc, LPARAM lParam);

    // 窗口是否"可被管理"：可见、顶层、非 DWM cloaked、非自身工具窗口
    bool isManageableTopWindow(HWND hwnd, HWND selfExemptHwnd);

    // allowHidden=true 时跳过可见性检查（隐藏顶层窗口也可被托管）
    bool isManageableTopWindowEx(HWND hwnd, HWND selfExemptHwnd, bool allowHidden);

    // 取窗口图标（大图标优先，回退类图标/程序默认图标）；返回的 HICON 需要调用方 DestroyIcon
    HICON getWindowIconLarge(HWND hwnd);
}