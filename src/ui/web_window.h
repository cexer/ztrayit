#pragma once

#include "base_utils.h"
#include "json_utils.h"
#include <functional>
#include <memory>
#include <memory>
#include <memory>
#include <vector>

#ifndef DEFINE_ENUM_FLAG_OPERATORS
#define DEFINE_ENUM_FLAG_OPERATORS(ENUMTYPE) \
extern "C++" { \
inline ENUMTYPE operator |(ENUMTYPE a, ENUMTYPE b) { return (ENUMTYPE)(((int)a) | ((int)b)); } \
inline ENUMTYPE& operator |=(ENUMTYPE& a, ENUMTYPE b) { a = a | b; return a; } \
inline ENUMTYPE operator &(ENUMTYPE a, ENUMTYPE b) { return (ENUMTYPE)(((int)a) & ((int)b)); } \
inline ENUMTYPE& operator &=(ENUMTYPE& a, ENUMTYPE b) { a = a & b; return a; } \
inline ENUMTYPE operator ~(ENUMTYPE a) { return (ENUMTYPE)(~((int)a)); } \
inline ENUMTYPE operator ^(ENUMTYPE a, ENUMTYPE b) { return (ENUMTYPE)(((int)a) ^ ((int)b)); } \
inline ENUMTYPE& operator ^=(ENUMTYPE& a, ENUMTYPE b) { a = a ^ b; return a; } \
}
#endif

// WebView2.h 依赖 basetyps.h 的 interface 宏，WIN32_LEAN_AND_MEAN 下需显式引入 COM 基础头
#include <unknwn.h>
#include "WebView2.h"

#include <map>

typedef std::function<void()> ZWebWindowClosedCallback;
typedef std::function<void(bool* shouldCancel)> ZWebWindowClosingCallback;
typedef std::function<void (ZJsonHandle argument, ZJsonOwned* result)> ZWebFunctionCallback;
typedef std::function<void (const ZString& name, ZJsonHandle args, ZJsonOwned* result)> ZWebCallNativeCallback;

class ZWebWindow2;
typedef std::shared_ptr<ZWebWindow2> ZWebWindow2Ptr;
typedef std::weak_ptr<ZWebWindow2> ZWebWindow2WeakPtr;

class ZWebWindow2
    : public ZNoncopyable
    , public std::enable_shared_from_this<ZWebWindow2>
{
public:
    static bool initializeEnvironment();
    static bool ensureEnvironmentInitialized();
    static void finalzieEnvironment();
    static ZWebWindow2Ptr createOne(const ZString& name);

    static void breakMessageLoop();
    static int runMessageLoop();

    static void embedMessageLoop();
    static void unembedMessageLoop();

public:
    void setBounds(int x, int y, int w, int h);
    RECT bounds() const;

    void moveToCenter();
    void show(bool b, bool activate = true);
    void loadUrl(const ZString& url);
    void loadFile(const ZString& path);
    void close();
    void beginManualMove();
    void beginManualResize(int hitTest);
    void setMinMaxSize(int minWidth, int minHeight, int maxWidth, int maxHeight);
    HWND nativeWindow() const;
    const ZString& debugName() const;

    void setClosedCallback(const ZWebWindowClosedCallback& callback);
    void setClosingCallback(const ZWebWindowClosingCallback& callback);
    void setJsFunctionCallback(const std::string& name, const ZWebFunctionCallback& callback);
    void setNativeCommandCallback(const ZWebCallNativeCallback& callback);
    void setNavigationStartingCallback(const std::function<void()>& callback) { m_navigationStartingCallback = callback; }

    bool isDocumentReady() const { return m_documentReady; }
    void hideHostForNavigation();
    bool tracksDocumentNavigation() const { return m_navigationStartingRegistered; }
    bool callJs(const std::string& func, const ZJsonHandle& arguments, ZJsonOwned* result);
    bool capturePreviewToFile(const ZString& path);
    void runJs(const ZString& code);

    void repaintIfNeeded();
    void relayoutIfNeeded();
    void showDevTools(const ZString& inspectorHtmlPath);
    void setWaitingAppearance(bool enabled, COLORREF bkColor, bool shell, const ZString& shellTitle, const ZString& shellText);
    void setInitialUiHint(bool classic, const ZString& bgHex);
    void setHiddenRender(bool visible);
    void showErrorShell(bool activate);
    void setErrorShell(const ZString& text);
    bool capturePreviewBytes(std::vector<unsigned char>* outPng);

protected:
    ZWebWindow2(const ZString& name);
    ~ZWebWindow2();
    static void _deleteThis(ZWebWindow2* p);

protected:
    class _ControllerCreatedHandler;
    class _DOMContentLoadedHandler;
    class _NavigationStartingHandler;
    class _TitleChangedHandler;
    class _WebMessageReceivedHandler;
    class _WindowCloseRequestedHandler;
    class _ScriptHostObject;
    static LRESULT CALLBACK _windowProcEntry(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);
    static LRESULT CALLBACK _moveResizeGhostWindowProcEntry(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);

    void _ensureControllerCreated();
    void _onControllerCreated(HRESULT errorCode, ICoreWebView2Controller* createdController);
    void _configureWebView();
    void _bindJsObject();
    void _updateControllerBounds();
    void _flushPendingScripts();
    bool _executeScriptSync(const ZString& code, std::wstring* resultJson);
    ZString _buildFileUrl(const ZString& path) const;
    void _onNavigationStarting(unsigned long long navigationId);
    void _onDocumentReadyCallback(unsigned long long navigationId);
    ZString _documentNavigationToken() const;
    bool _acceptsDocumentCommand(const ZString& token) const;
    bool _registerWindowClassWithProc();
    bool _registerMoveResizeGhostWindowClass();
    LRESULT _windowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);
    LRESULT _moveResizeGhostWindowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);
    void _ensureMoveResizeGhostWindow();
    void _updateMoveResizeGhostWindow(const RECT& rc);
    void _updateManualMove();
    void _endManualMove(bool releaseCapture);
    void _updateManualResize();
    void _endManualResize(bool releaseCapture);
    void _onWebMessageReceived(ICoreWebView2WebMessageReceivedEventArgs* args);
    bool _onWindowClosingCallback();
    void _onWindowDestroyCallback();
    void _onTitleChangedCallback();
    void _onWindowCloseRequested();

    void _jsCallNativeCallback(ZJsonHandle arguments, ZJsonOwned* result);
    bool _findJsFunctionDispId(const std::string& name, DISPID* dispId) const;
    bool _invokeJsFunction(DISPID dispId, const std::string& argumentString, std::string* resultString) const;

    typedef std::map<std::string, ZWebFunctionCallback> _JsFunctionMap;
    typedef std::map<std::string, DISPID> _JsFunctionDispIdMap;
    typedef std::map<DISPID, std::string> _JsDispIdNameMap;

    ICoreWebView2Controller* m_controller;
    ICoreWebView2Controller2* m_controller2;
    ICoreWebView2Controller3* m_controller3;
    ICoreWebView2* m_webview;
    ICoreWebView2_2* m_webview2;
    IDispatch* m_hostObject;

    unsigned long long m_activeNavigationId = 0; // SDK NavigationId, not a second counter
    bool m_navigationObserved = false;
    bool m_navigationStartingRegistered = false;
    EventRegistrationToken m_navigationStartingToken;
    std::function<void()> m_navigationStartingCallback;
    EventRegistrationToken m_domContentLoadedToken;
    EventRegistrationToken m_titleChangedToken;
    EventRegistrationToken m_webMessageReceivedToken;
    EventRegistrationToken m_windowCloseRequestedToken;

    _JsFunctionMap m_jsFunctions;
    _JsFunctionDispIdMap m_jsFunctionDispIds;
    _JsDispIdNameMap m_jsDispIdNames;
    DISPID m_nextDispId;

    HWND m_hwnd;
    HWND m_moveResizeGhostHwnd;
    ZString m_name;
    ZString m_pendingUrl;
    std::vector<ZString> m_pendingScripts;

    bool m_destroying;
    bool m_destroyNotified;
    bool m_controllerCreating;
    bool m_documentReady;
    bool m_visible;
    bool m_waitBgEnabled;
    bool m_waitShellEnabled;
    bool m_errorShellEnabled;
    COLORREF m_waitBkColor;
    ZString m_waitShellTitle;
    ZString m_waitShellText;
    ZString m_errorShellText;
    bool m_initialUiHintSet;
    bool m_initialUiClassic;
    ZString m_initialUiBgHex;
    bool m_manualMoveActive;
    bool m_manualMoveGhostShown;
    bool m_manualResizeActive;
    bool m_manualResizeGhostShown;
    int m_manualResizeHitTest;
    POINT m_manualResizeStartCursor;
    RECT m_manualResizeStartRect;
    RECT m_manualResizeCurrentRect;
    POINT m_manualMoveStartCursor;
    RECT m_manualMoveStartRect;
    RECT m_manualMoveCurrentRect;
    SIZE m_minTrackSize;
    SIZE m_maxTrackSize;

    ZWebWindowClosedCallback m_closedCallback;
    ZWebWindowClosingCallback m_closingCallback;
    ZWebCallNativeCallback m_callNativeCallback;
};

class ZWebWindowCrossThread2;
typedef std::shared_ptr<ZWebWindowCrossThread2> ZWebWindowCrossThread2Ptr;
typedef std::weak_ptr<ZWebWindowCrossThread2> ZWebWindowCrossThread2WeakPtr;

class ZWebWindowCrossThread2
    : public ZNoncopyable
    , public std::enable_shared_from_this<ZWebWindowCrossThread2>
{
public:
    static bool initializeEnvironment(HWND uiThreadMessageWindow);
    static bool ensureEnvironmentInitialized(HWND uiThreadMessageWindow);
    static void finalzieEnvironment();
    static ZWebWindowCrossThread2Ptr createOne(const ZString& name);

public:
    void setBounds(int x, int y, int w, int h);
    RECT bounds() const;
    void moveToCenter();
    void show(bool b);
    void loadUrl(const ZString& url);
    void loadFile(const ZString& path);
    void close();
    void beginManualMove();
    void beginManualResize(int hitTest);
    void setMinMaxSize(int minWidth, int minHeight, int maxWidth, int maxHeight);
    HWND nativeWindow() const;
    void setCallbackDispatchToUiThread(bool dispatchToUiThread);

    void setClosedCallback(const ZWebWindowClosedCallback& callback);
    void setClosingCallback(const ZWebWindowClosingCallback& callback);
    void setJsFunctionCallback(const std::string& name, const ZWebFunctionCallback& callback);
    void setNativeCommandCallback(const ZWebCallNativeCallback& callback);

    void callJs(const std::string& func, const ZJsonHandle& arguments, ZJsonOwned* result);
    void runJs(const ZString& code);

    void repaintIfNeeded();
    void relayoutIfNeeded();
    void showDevTools(const ZString& inspectorHtmlPath);

protected:
    ZWebWindowCrossThread2(const ZString& name);
    ~ZWebWindowCrossThread2();
    static void _deleteThis(ZWebWindowCrossThread2* p);
    void _createWebWindow(const ZString& name);

    ZWebWindow2Ptr m_webWindow;
    bool m_callbackDispatchToUiThread;
};
