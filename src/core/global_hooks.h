#pragma once

// 全局钩子层：
// 1) WH_MOUSE 全局钩子（EXE 模块句柄 + threadId=0，键鼠钩子允许不依赖 DLL）
//    检测 Ctrl/Shift + 最小化按钮点击 → 投递临时进托盘请求（对应原版快捷键语义）
// 2) WinEventHook(EVENT_OBJECT_DESTROY) 即时清理死窗口（修复原版僵尸图标）

#include "base_utils.h"

#include <functional>

class GlobalHooks
{
public:
    GlobalHooks();

    bool initialize();
    void shutdown();

    bool mouseHookInstalled() const { return m_mouseHook != NULL; }
    bool destroyHookInstalled() const { return m_destroyHook != NULL; }
    bool minimizeHookInstalled() const { return m_minimizeHook != NULL; }

    // Finder Tool：开启后左键点击任意他人窗口时回调 sink（对应原版"拖过目标窗口"拾取）
    typedef std::function<void (HWND pickedHwnd)> ZFinderSink;
    void setFinderMode(bool on);
    bool finderMode() const { return m_finderMode; }
    void setFinderSink(const ZFinderSink& sink) { m_finderSink = sink; }

protected:
    static LRESULT CALLBACK _mouseProc(int code, WPARAM wParam, LPARAM lParam);
    static LRESULT CALLBACK _mouseLLProc(int code, WPARAM wParam, LPARAM lParam);
    static void CALLBACK _winEventProc(HWINEVENTHOOK hook, DWORD event, HWND hwnd,
        LONG idObject, LONG idChild, DWORD idEventThread, DWORD dwmsEventTime);

    // Ctrl/Shift+最小化按钮判定（两个钩子共用）；返回要投递请求的顶层窗口
    // requireModifier=false 用于"最小化按钮右键"路径（无修饰键）
    static HWND _hitTestMinimizeButton(POINT screenPt, bool requireModifier);

    HHOOK m_mouseHook;
    HHOOK m_mouseLLHook;
    HWINEVENTHOOK m_destroyHook;
    HWINEVENTHOOK m_minimizeHook;
    bool m_finderMode;
    ZFinderSink m_finderSink;

    // 静态钩子回调访问实例（单 TrayItApp 持有单 GlobalHooks）
    static GlobalHooks* s_instance;
};