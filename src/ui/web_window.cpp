#include "web_window.h"


#include "log_service.h"
#include "perf_trace.h"
#include <functional>
#include <functional>

#include <set>

// std::bind 占位符（原 ztkhack 依赖 boost/bind 提供全局 _1/_2/_3，这里显式引入）
using namespace std::placeholders;

typedef std::function<void ()> ZVoidFunction;


typedef HRESULT (STDAPICALLTYPE* PfnCreateCoreWebView2EnvironmentWithOptions)(
    PCWSTR browserExecutableFolder,
    PCWSTR userDataFolder,
    ICoreWebView2EnvironmentOptions* environmentOptions,
    ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler* environmentCreatedHandler);

template<class T>
void _releaseCom(T*& p)
{
    if (p)
    {
        p->Release();
        p = NULL;
    }
}

ZString _trimLogText(const ZString& text, size_t maxLen)
{
    if (text.size() <= maxLen)
        return text;
    return text.substr(0, maxLen) + ZTEXT("...(truncated)");
}

static const bool s_webView2TraceLog = false;

class ZComBase
{
public:
    ZComBase()
        : m_refCount(1)
    {
    }

    virtual ~ZComBase()
    {
    }

    ULONG addRef()
    {
        return (ULONG)InterlockedIncrement(&m_refCount);
    }

    ULONG release()
    {
        ULONG ref = (ULONG)InterlockedDecrement(&m_refCount);
        if (!ref)
            delete this;
        return ref;
    }

private:
    LONG m_refCount;
};

// 仅测量开关：ZTRAYIT_WEBVIEW_DEBUG_PORT 设置合法端口时传给 WebView2 远程调试参数；默认完全走原路径（options=NULL）
class ZEnvironmentOptions
    : public ICoreWebView2EnvironmentOptions
    , public ZComBase
{
public:
    explicit ZEnvironmentOptions(LPCWSTR additionalBrowserArguments)
        : m_additionalArgs(additionalBrowserArguments ? additionalBrowserArguments : L"")
        , m_language(L"")
        , m_targetVersion(L"119.0.2151.40")
        , m_allowSso(FALSE)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;
        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown) || IsEqualIID(riid, IID_ICoreWebView2EnvironmentOptions))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef() { return addRef(); }
    ULONG STDMETHODCALLTYPE Release() { return release(); }

    static HRESULT _copyOut(const std::wstring& value, LPWSTR* out)
    {
        if (!out)
            return E_POINTER;
        size_t bytes = (value.size() + 1) * sizeof(wchar_t);
        LPWSTR buf = (LPWSTR)CoTaskMemAlloc(bytes);
        if (!buf)
            return E_OUTOFMEMORY;
        memcpy(buf, value.c_str(), bytes);
        *out = buf;
        return S_OK;
    }

    HRESULT STDMETHODCALLTYPE get_AdditionalBrowserArguments(LPWSTR* value) { return _copyOut(m_additionalArgs, value); }
    HRESULT STDMETHODCALLTYPE put_AdditionalBrowserArguments(LPCWSTR value) { m_additionalArgs = value ? value : L""; return S_OK; }
    HRESULT STDMETHODCALLTYPE get_Language(LPWSTR* value) { return _copyOut(m_language, value); }
    HRESULT STDMETHODCALLTYPE put_Language(LPCWSTR value) { m_language = value ? value : L""; return S_OK; }
    HRESULT STDMETHODCALLTYPE get_TargetCompatibleBrowserVersion(LPWSTR* value) { return _copyOut(m_targetVersion, value); }
    HRESULT STDMETHODCALLTYPE put_TargetCompatibleBrowserVersion(LPCWSTR value) { m_targetVersion = value ? value : L""; return S_OK; }
    HRESULT STDMETHODCALLTYPE get_AllowSingleSignOnUsingOSPrimaryAccount(BOOL* allow) { if (!allow) return E_POINTER; *allow = m_allowSso; return S_OK; }
    HRESULT STDMETHODCALLTYPE put_AllowSingleSignOnUsingOSPrimaryAccount(BOOL allow) { m_allowSso = allow; return S_OK; }

private:
    std::wstring m_additionalArgs;
    std::wstring m_language;
    std::wstring m_targetVersion;
    BOOL m_allowSso;
};

class ZEnvironmentCompletedHandler
    : public ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler
    , public ZComBase
{
public:
    ZEnvironmentCompletedHandler(HANDLE eventHandle)
        : m_eventHandle(eventHandle)
        , m_errorCode(E_FAIL)
        , m_environment(NULL)
    {
    }

    virtual ~ZEnvironmentCompletedHandler()
    {
        _releaseCom(m_environment);
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, ICoreWebView2Environment* createdEnvironment)
    {
        m_errorCode = errorCode;
        if (createdEnvironment)
        {
            createdEnvironment->AddRef();
            m_environment = createdEnvironment;
        }
        SetEvent(m_eventHandle);
        return S_OK;
    }

    HRESULT m_errorCode;
    ICoreWebView2Environment* m_environment;

private:
    HANDLE m_eventHandle;
};

class ZWebWindow2::_ControllerCreatedHandler
    : public ICoreWebView2CreateCoreWebView2ControllerCompletedHandler
    , public ZComBase
{
public:
    _ControllerCreatedHandler(const ZWebWindow2WeakPtr& owner)
        : m_owner(owner)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2CreateCoreWebView2ControllerCompletedHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, ICoreWebView2Controller* createdController)
    {
        ZWebWindow2Ptr owner = m_owner.lock();
        if (owner)
        {
            owner->_onControllerCreated(errorCode, createdController);
        }
        return S_OK;
    }

private:
    ZWebWindow2WeakPtr m_owner;
};

class ZExecuteScriptCompletedHandler
    : public ICoreWebView2ExecuteScriptCompletedHandler
    , public ZComBase
{
public:
    ZExecuteScriptCompletedHandler(HANDLE eventHandle)
        : m_eventHandle(eventHandle)
        , m_errorCode(E_FAIL)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2ExecuteScriptCompletedHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, LPCWSTR resultObjectAsJson)
    {
        m_errorCode = errorCode;
        if (resultObjectAsJson)
            m_resultJson = resultObjectAsJson;
        SetEvent(m_eventHandle);
        return S_OK;
    }

    HRESULT m_errorCode;
    std::wstring m_resultJson;

private:
    HANDLE m_eventHandle;
};

class ZCapturePreviewCompletedHandler
    : public ICoreWebView2CapturePreviewCompletedHandler
    , public ZComBase
{
public:
    ZCapturePreviewCompletedHandler(HANDLE eventHandle)
        : m_eventHandle(eventHandle)
        , m_errorCode(E_FAIL)
        , m_closed(false)
    {
        InitializeCriticalSection(&m_lock);
    }

    ~ZCapturePreviewCompletedHandler()
    {
        EnterCriticalSection(&m_lock);
        if (m_eventHandle)
        {
            CloseHandle(m_eventHandle);
            m_eventHandle = NULL;
        }
        m_closed = true;
        LeaveCriticalSection(&m_lock);
        DeleteCriticalSection(&m_lock);
    }

    // 取消/超时后安全断开 event：后续迟到的 Invoke 不会对已关闭/复用的 HANDLE SetEvent
    void CloseEvent()
    {
        EnterCriticalSection(&m_lock);
        m_closed = true;
        if (m_eventHandle)
        {
            CloseHandle(m_eventHandle);
            m_eventHandle = NULL;
        }
        LeaveCriticalSection(&m_lock);
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2CapturePreviewCompletedHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode)
    {
        EnterCriticalSection(&m_lock);
        m_errorCode = errorCode;
        if (!m_closed && m_eventHandle)
            SetEvent(m_eventHandle);
        LeaveCriticalSection(&m_lock);
        return S_OK;
    }

    HRESULT m_errorCode;

private:
    CRITICAL_SECTION m_lock;
    HANDLE m_eventHandle;
    bool m_closed;
};

class ZExecuteScriptLogOnlyHandler
    : public ICoreWebView2ExecuteScriptCompletedHandler
    , public ZComBase
{
public:
    ZExecuteScriptLogOnlyHandler(const ZString& windowName, const ZString& code)
        : m_windowName(windowName)
        , m_code(code)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2ExecuteScriptCompletedHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, LPCWSTR resultObjectAsJson)
    {
        if (FAILED(errorCode))
        {
            ZERROR(ZTEXT("WebView2(%s) async ExecuteScript callback failed: 0x%08X, code=%s"),
                m_windowName.c_str(),
                errorCode,
                _trimLogText(m_code, 160).c_str());
        }
        else
        {
            ZDEBUG_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) async ExecuteScript callback success, result=%s"),
                m_windowName.c_str(),
                resultObjectAsJson ? _trimLogText(resultObjectAsJson, 160).c_str() : ZTEXT(""));
        }
        return S_OK;
    }

private:
    ZString m_windowName;
    ZString m_code;
};

class ZAddScriptCompletedHandler
    : public ICoreWebView2AddScriptToExecuteOnDocumentCreatedCompletedHandler
    , public ZComBase
{
public:
    ZAddScriptCompletedHandler(HANDLE eventHandle)
        : m_eventHandle(eventHandle)
        , m_errorCode(E_FAIL)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2AddScriptToExecuteOnDocumentCreatedCompletedHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(HRESULT errorCode, LPCWSTR id)
    {
        m_errorCode = errorCode;
        if (id)
            m_scriptId = id;
        if (m_eventHandle)
            SetEvent(m_eventHandle);
        ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2 AddScriptToExecuteOnDocumentCreated callback, hr=0x%08X, scriptId=%s"), m_errorCode, m_scriptId.c_str());
        return S_OK;
    }

    HRESULT m_errorCode;
    std::wstring m_scriptId;

private:
    HANDLE m_eventHandle;
};

class ZWebWindow2::_NavigationStartingHandler
    : public ICoreWebView2NavigationStartingEventHandler
    , public ZComBase
{
public:
    _NavigationStartingHandler(ZWebWindow2* owner)
        : m_owner(owner)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2NavigationStartingEventHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2* sender, ICoreWebView2NavigationStartingEventArgs* args)
    {
        UINT64 id = 0;
        if (m_owner && args && SUCCEEDED(args->get_NavigationId(&id)))
            m_owner->_onNavigationStarting(id);
        else if (m_owner)
        {
            m_owner->m_documentReady = false;
            m_owner->m_navigationObserved = false;
            zperf::mark(L"webview2_navigation_id_unavailable");
            if (!m_owner->m_destroying && m_owner->m_navigationStartingCallback) m_owner->m_navigationStartingCallback();
        }
        return S_OK;
    }

private:
    ZWebWindow2* m_owner;
};

class ZWebWindow2::_DOMContentLoadedHandler
    : public ICoreWebView2DOMContentLoadedEventHandler
    , public ZComBase
{
public:
    _DOMContentLoadedHandler(ZWebWindow2* owner)
        : m_owner(owner)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2DOMContentLoadedEventHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2* sender, ICoreWebView2DOMContentLoadedEventArgs* args)
    {
        UINT64 id = 0;
        if (m_owner && args && SUCCEEDED(args->get_NavigationId(&id)))
            m_owner->_onDocumentReadyCallback(id);
        return S_OK;
    }

private:
    ZWebWindow2* m_owner;
};

class ZWebWindow2::_TitleChangedHandler
    : public ICoreWebView2DocumentTitleChangedEventHandler
    , public ZComBase
{
public:
    _TitleChangedHandler(ZWebWindow2* owner)
        : m_owner(owner)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2DocumentTitleChangedEventHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2* sender, IUnknown* args)
    {
        if (m_owner)
            m_owner->_onTitleChangedCallback();
        return S_OK;
    }

private:
    ZWebWindow2* m_owner;
};

class ZWebWindow2::_WebMessageReceivedHandler
    : public ICoreWebView2WebMessageReceivedEventHandler
    , public ZComBase
{
public:
    _WebMessageReceivedHandler(ZWebWindow2* owner)
        : m_owner(owner)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2WebMessageReceivedEventHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2* sender, ICoreWebView2WebMessageReceivedEventArgs* args)
    {
        if (m_owner)
            m_owner->_onWebMessageReceived(args);
        return S_OK;
    }

private:
    ZWebWindow2* m_owner;
};

class ZWebWindow2::_WindowCloseRequestedHandler
    : public ICoreWebView2WindowCloseRequestedEventHandler
    , public ZComBase
{
public:
    _WindowCloseRequestedHandler(ZWebWindow2* owner)
        : m_owner(owner)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_ICoreWebView2WindowCloseRequestedEventHandler))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE Invoke(ICoreWebView2* sender, IUnknown* args)
    {
        if (m_owner)
            m_owner->_onWindowCloseRequested();
        return S_OK;
    }

private:
    ZWebWindow2* m_owner;
};

class ZWebWindow2::_ScriptHostObject
    : public IDispatch
    , public ZComBase
{
public:
    class ZHostFunctionDispatch
        : public IDispatch
        , public ZComBase
    {
    public:
        ZHostFunctionDispatch(ZWebWindow2* owner, DISPID targetDispId)
            : m_owner(owner)
            , m_targetDispId(targetDispId)
        {
        }

        HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
        {
            if (!ppvObject)
                return E_POINTER;

            *ppvObject = NULL;
            if (IsEqualIID(riid, IID_IUnknown)
                || IsEqualIID(riid, IID_IDispatch))
            {
                *ppvObject = this;
                AddRef();
                return S_OK;
            }
            return E_NOINTERFACE;
        }

        ULONG STDMETHODCALLTYPE AddRef()
        {
            return addRef();
        }

        ULONG STDMETHODCALLTYPE Release()
        {
            return release();
        }

        HRESULT STDMETHODCALLTYPE GetTypeInfoCount(UINT* pctinfo)
        {
            if (!pctinfo)
                return E_POINTER;
            *pctinfo = 0;
            return S_OK;
        }

        HRESULT STDMETHODCALLTYPE GetTypeInfo(UINT iTInfo, LCID lcid, ITypeInfo** ppTInfo)
        {
            if (ppTInfo)
                *ppTInfo = NULL;
            return E_NOTIMPL;
        }

        HRESULT STDMETHODCALLTYPE GetIDsOfNames(REFIID riid, LPOLESTR* rgszNames, UINT cNames, LCID lcid, DISPID* rgDispId)
        {
            if (!rgDispId || cNames == 0)
                return E_INVALIDARG;

            for (UINT i = 0; i < cNames; ++i)
                rgDispId[i] = DISPID_VALUE;
            return S_OK;
        }

        HRESULT STDMETHODCALLTYPE Invoke(
            DISPID dispIdMember,
            REFIID riid,
            LCID lcid,
            WORD wFlags,
            DISPPARAMS* pDispParams,
            VARIANT* pVarResult,
            EXCEPINFO* pExcepInfo,
            UINT* puArgErr)
        {
            if (!m_owner)
                return E_FAIL;

            if (!(wFlags & DISPATCH_METHOD) || dispIdMember != DISPID_VALUE)
                return DISP_E_MEMBERNOTFOUND;

            std::string argumentString;
            if (pDispParams && pDispParams->cArgs > 0)
            {
                VARIANTARG* value = &pDispParams->rgvarg[0];
                VARIANT temp;
                VariantInit(&temp);
                if (FAILED(VariantChangeType(&temp, value, 0, VT_BSTR)))
                {
                    VariantClear(&temp);
                    return DISP_E_TYPEMISMATCH;
                }
                if (temp.bstrVal)
                {
                    std::wstring valueW = temp.bstrVal;
                    argumentString = zbase_utils::wstringToCodePage(valueW, CP_UTF8);
                }
                VariantClear(&temp);
            }

            ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) host function invoke dispid=%d arg=%s"),
                m_owner->debugName().c_str(),
                (int)m_targetDispId,
                _trimLogText(zbase_utils::codePageToWstring(argumentString, CP_UTF8), 240).c_str());

            std::string resultString;
            if (!m_owner->_invokeJsFunction(m_targetDispId, argumentString, &resultString))
            {
                ZERROR(ZTEXT("WebView2(%s) host function dispatch failed, dispid=%d"),
                    m_owner->debugName().c_str(),
                    (int)m_targetDispId);
                return DISP_E_MEMBERNOTFOUND;
            }

            if (pVarResult)
            {
                std::wstring resultW = zbase_utils::codePageToWstring(resultString, CP_UTF8);
                VariantInit(pVarResult);
                pVarResult->vt = VT_BSTR;
                pVarResult->bstrVal = SysAllocStringLen(resultW.c_str(), (UINT)resultW.size());
                ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) host function result=%s"),
                    m_owner->debugName().c_str(),
                    _trimLogText(resultW, 240).c_str());
            }

            return S_OK;
        }

    private:
        ZWebWindow2* m_owner;
        DISPID m_targetDispId;
    };

    _ScriptHostObject(ZWebWindow2* owner)
        : m_owner(owner)
    {
    }

    HRESULT STDMETHODCALLTYPE QueryInterface(REFIID riid, void** ppvObject)
    {
        if (!ppvObject)
            return E_POINTER;

        *ppvObject = NULL;
        if (IsEqualIID(riid, IID_IUnknown)
            || IsEqualIID(riid, IID_IDispatch))
        {
            *ppvObject = this;
            AddRef();
            return S_OK;
        }
        return E_NOINTERFACE;
    }

    ULONG STDMETHODCALLTYPE AddRef()
    {
        return addRef();
    }

    ULONG STDMETHODCALLTYPE Release()
    {
        return release();
    }

    HRESULT STDMETHODCALLTYPE GetTypeInfoCount(UINT* pctinfo)
    {
        if (!pctinfo)
            return E_POINTER;
        *pctinfo = 0;
        return S_OK;
    }

    HRESULT STDMETHODCALLTYPE GetTypeInfo(UINT iTInfo, LCID lcid, ITypeInfo** ppTInfo)
    {
        if (ppTInfo)
            *ppTInfo = NULL;
        return E_NOTIMPL;
    }

    HRESULT STDMETHODCALLTYPE GetIDsOfNames(REFIID riid, LPOLESTR* rgszNames, UINT cNames, LCID lcid, DISPID* rgDispId)
    {
        if (!m_owner || !rgszNames || !rgDispId || cNames == 0)
            return E_INVALIDARG;

        for (UINT i = 0; i < cNames; ++i)
        {
            std::wstring nameW = rgszNames[i] ? rgszNames[i] : L"";
            std::string name = zbase_utils::wstringToCodePage(nameW, CP_UTF8);

            DISPID dispId = 0;
            if (!m_owner->_findJsFunctionDispId(name, &dispId))
                return DISP_E_UNKNOWNNAME;
            rgDispId[i] = dispId;
        }

        return S_OK;
    }

    HRESULT STDMETHODCALLTYPE Invoke(
        DISPID dispIdMember,
        REFIID riid,
        LCID lcid,
        WORD wFlags,
        DISPPARAMS* pDispParams,
        VARIANT* pVarResult,
        EXCEPINFO* pExcepInfo,
        UINT* puArgErr)
    {
        if (!m_owner)
            return E_FAIL;

        if ((wFlags & DISPATCH_PROPERTYGET) && pVarResult)
        {
            ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) host property get dispid=%d"), m_owner->debugName().c_str(), (int)dispIdMember);
            VariantInit(pVarResult);
            pVarResult->vt = VT_DISPATCH;
            pVarResult->pdispVal = new ZHostFunctionDispatch(m_owner, dispIdMember);
            return S_OK;
        }

        if (!(wFlags & DISPATCH_METHOD))
            return DISP_E_MEMBERNOTFOUND;

        std::string argumentString;
        if (pDispParams && pDispParams->cArgs > 0)
        {
            VARIANTARG* value = &pDispParams->rgvarg[0];
            VARIANT temp;
            VariantInit(&temp);
            if (FAILED(VariantChangeType(&temp, value, 0, VT_BSTR)))
            {
                VariantClear(&temp);
                return DISP_E_TYPEMISMATCH;
            }
            if (temp.bstrVal)
            {
                std::wstring valueW = temp.bstrVal;
                argumentString = zbase_utils::wstringToCodePage(valueW, CP_UTF8);
            }
            VariantClear(&temp);
        }

        ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) host direct invoke dispid=%d arg=%s"),
            m_owner->debugName().c_str(),
            (int)dispIdMember,
            _trimLogText(zbase_utils::codePageToWstring(argumentString, CP_UTF8), 240).c_str());

        std::string resultString;
        if (!m_owner->_invokeJsFunction(dispIdMember, argumentString, &resultString))
        {
            ZERROR(ZTEXT("WebView2(%s) host direct dispatch failed, dispid=%d"),
                m_owner->debugName().c_str(),
                (int)dispIdMember);
            return DISP_E_MEMBERNOTFOUND;
        }
        std::wstring resultW = zbase_utils::codePageToWstring(resultString, CP_UTF8);

        if (pVarResult)
        {
            VariantInit(pVarResult);
            pVarResult->vt = VT_BSTR;
            pVarResult->bstrVal = SysAllocStringLen(resultW.c_str(), (UINT)resultW.size());
        }

        ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) host direct result=%s"),
            m_owner->debugName().c_str(),
            _trimLogText(resultW, 240).c_str());

        return S_OK;
    }

private:
    ZWebWindow2* m_owner;
};

static std::set<ZWebWindow2Ptr> s_webWindows2;
static DWORD s_mainThreadId2 = 0;
static bool s_messageLoopQuitFlag2 = false;

static ICoreWebView2Environment* s_webViewEnvironment2 = NULL;
static bool s_environmentInitialized2 = false;
static bool s_comInitialized2 = false;
static DWORD s_environmentThreadId2 = 0;
static HMODULE s_webView2LoaderModule = NULL;
static LPCWSTR s_webView2WindowClass = L"TAI5_WEBVIEW2_WINDOW_CLASS";

inline bool _currentIsMainThread2()
{
    return s_mainThreadId2 == GetCurrentThreadId();
}

void _ensureThreadMessageQueue()
{
    MSG msg = { 0 };
    PeekMessageW(&msg, NULL, WM_USER, WM_USER, PM_NOREMOVE);
}

DWORD _waitHandleWithMessageLoop(HANDLE eventHandle, DWORD timeoutMs)
{
    DWORD startTick = GetTickCount();

    while (true)
    {
        DWORD waitMs = timeoutMs;
        if (timeoutMs != INFINITE)
        {
            DWORD elapsed = GetTickCount() - startTick;
            if (elapsed >= timeoutMs)
                return WAIT_TIMEOUT;
            waitMs = timeoutMs - elapsed;
        }

        DWORD waitRet = MsgWaitForMultipleObjects(1, &eventHandle, FALSE, waitMs, QS_ALLINPUT);
        if (waitRet == WAIT_OBJECT_0)
            return WAIT_OBJECT_0;

        if (waitRet == WAIT_TIMEOUT)
            return WAIT_TIMEOUT;

        if (waitRet == WAIT_OBJECT_0 + 1)
        {
            MSG msg = { 0 };
            while (PeekMessageW(&msg, NULL, 0, 0, PM_REMOVE))
            {
                if (msg.message == WM_QUIT)
                {
                    PostQuitMessage((int)msg.wParam);
                    return WAIT_ABANDONED;
                }
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
        }
    }
}

void _appendHex4(std::wstring& out, unsigned int value)
{
    static const wchar_t* s_hex = L"0123456789ABCDEF";
    out += s_hex[(value >> 12) & 0xF];
    out += s_hex[(value >> 8) & 0xF];
    out += s_hex[(value >> 4) & 0xF];
    out += s_hex[value & 0xF];
}

std::wstring _toJsStringLiteral(const std::wstring& value)
{
    std::wstring out;
    out.reserve(value.size() + 16);
    out += L"\"";

    for (size_t i = 0; i < value.size(); ++i)
    {
        wchar_t ch = value[i];
        switch (ch)
        {
        case L'\\': out += L"\\\\"; break;
        case L'"': out += L"\\\""; break;
        case L'\r': out += L"\\r"; break;
        case L'\n': out += L"\\n"; break;
        case L'\t': out += L"\\t"; break;
        case L'\b': out += L"\\b"; break;
        case L'\f': out += L"\\f"; break;
        default:
            if (ch < 0x20 || ch == 0x2028 || ch == 0x2029)
            {
                out += L"\\u";
                _appendHex4(out, (unsigned int)ch);
            }
            else
            {
                out += ch;
            }
            break;
        }
    }

    out += L"\"";
    return out;
}

std::wstring _utf8ToJsStringLiteral(const std::string& value)
{
    return _toJsStringLiteral(zbase_utils::codePageToWstring(value, CP_UTF8));
}

bool _hasUrlScheme(const ZString& value)
{
    return value.find(ZTEXT("://")) != ZString::npos;
}

const wchar_t* _webView2MoveResizeGhostWindowClassName()
{
    return L"TAIKOU5_WEBVIEW2_MOVE_RESIZE_GHOST";
}

void _updateMoveResizeGhostRegion(HWND hwnd, int width, int height)
{
    int border = 3;
    HRGN outer = NULL;
    HRGN inner = NULL;

    if (!hwnd || width <= 0 || height <= 0)
        return;
    if (width <= border * 2 || height <= border * 2)
    {
        SetWindowRgn(hwnd, NULL, TRUE);
        return;
    }

    outer = CreateRectRgn(0, 0, width, height);
    inner = CreateRectRgn(border, border, width - border, height - border);
    CombineRgn(outer, outer, inner, RGN_DIFF);
    DeleteObject(inner);
    SetWindowRgn(hwnd, outer, TRUE);
}

enum
{
    Z_WEB_MOVE_RESIZE_HIT_NONE = 0
};

static HWND s_webThreadMessageWindow2 = NULL;
static DWORD s_webThreadId2 = 0;

static HWND s_uiThreadMessageWindow2 = NULL;
static DWORD s_uiThreadId2 = 0;

static LPCWSTR s_webThreadWindowClass2 = L"TAI5_WEBVIEW2_THREAD_WINDOW_CLASS";
static UINT s_runTaskMessage2 = RegisterWindowMessageW(ZTEXT("TAI5_RUN_TASK_MESSAGE"));

static HANDLE s_webThreadReadyEvent2 = CreateEventW(NULL, TRUE, FALSE, NULL);

LRESULT CALLBACK _webThreadMessageHandler2(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    if (message == s_runTaskMessage2)
    {
        ZVoidFunction* f = (ZVoidFunction*)wParam;
        (*f)();
        if (lParam)
            delete f;
        return 0;
    }

    switch (message)
    {
    case WM_CREATE:
        return 0;
    case WM_PAINT:
        {
            PAINTSTRUCT ps = { 0 };
            BeginPaint(hwnd, &ps);
            EndPaint(hwnd, &ps);
        }
        return 0;
    case WM_CLOSE:
        return 0;
    case WM_DESTROY:
        PostQuitMessage(0);
        return 0;
    }

    return DefWindowProcW(hwnd, message, wParam, lParam);
}

static void _postAsyncTask2(HWND hwnd, const ZVoidFunction& cb)
{
    assert(hwnd);
    PostMessageW(hwnd, s_runTaskMessage2, (WPARAM)new ZVoidFunction(cb), 1);
}

static LRESULT _runSyncTask2(HWND hwnd, const ZVoidFunction& cb)
{
    assert(hwnd);
    return SendMessageW(hwnd, s_runTaskMessage2, (WPARAM)&cb, 0);
}

static void _postAsyncTaskToUiThread2(const ZVoidFunction& cb)
{
    _postAsyncTask2(s_uiThreadMessageWindow2, cb);
}

static void _postAsyncTaskToWebThread2(const ZVoidFunction& cb)
{
    _postAsyncTask2(s_webThreadMessageWindow2, cb);
}

static LRESULT _runSyncTaskInUiThread2(const ZVoidFunction& cb)
{
    return _runSyncTask2(s_uiThreadMessageWindow2, cb);
}

static LRESULT _runSyncTaskInWebThread2(const ZVoidFunction& cb)
{
    return _runSyncTask2(s_webThreadMessageWindow2, cb);
}

bool _createWebThreadMessageHandler2()
{
    WNDCLASSEXW wndclass = { 0 };
    wndclass.cbSize = sizeof(wndclass);
    wndclass.style = CS_HREDRAW | CS_VREDRAW;
    wndclass.lpfnWndProc = _webThreadMessageHandler2;
    wndclass.cbClsExtra = 0;
    wndclass.cbWndExtra = 0;
    wndclass.hInstance = NULL;
    wndclass.hIcon = LoadIconW(NULL, IDI_APPLICATION);
    wndclass.hCursor = LoadCursorW(NULL, IDC_ARROW);
    wndclass.hbrBackground = (HBRUSH)GetStockObject(WHITE_BRUSH);
    wndclass.lpszMenuName = NULL;
    wndclass.lpszClassName = s_webThreadWindowClass2;
    RegisterClassExW(&wndclass);

    s_webThreadMessageWindow2 = CreateWindowExW(
        0,
        s_webThreadWindowClass2,
        s_webThreadWindowClass2,
        WS_OVERLAPPEDWINDOW & (~WS_VISIBLE),
        CW_USEDEFAULT,
        CW_USEDEFAULT,
        CW_USEDEFAULT,
        CW_USEDEFAULT,
        NULL,
        NULL,
        NULL,
        NULL);

    return 0 != IsWindow(s_webThreadMessageWindow2);
}

static DWORD WINAPI _webThread2(void* param)
{
    ZWebWindow2::ensureEnvironmentInitialized();
    _createWebThreadMessageHandler2();
    SetEvent(s_webThreadReadyEvent2);
    ZWebWindow2::runMessageLoop();
    return 0;
}

static bool _isWebThread2()
{
    return GetCurrentThreadId() == s_webThreadId2;
}

static bool _isUIThread2()
{
    return GetCurrentThreadId() == s_uiThreadId2;
}

bool ZWebWindow2::initializeEnvironment()
{
    if (s_environmentInitialized2)
        return true;

    zperf::mark(L"webview2_env_begin");
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2 initializeEnvironment begin, thread=%u"), GetCurrentThreadId());

    s_mainThreadId2 = GetCurrentThreadId();
    s_environmentThreadId2 = GetCurrentThreadId();
    _ensureThreadMessageQueue();

    HRESULT hr = CoInitializeEx(NULL, COINIT_APARTMENTTHREADED);
    if (SUCCEEDED(hr) || hr == S_FALSE)
    {
        s_comInitialized2 = true;
    }
    else if (hr != RPC_E_CHANGED_MODE)
    {
        ZERROR(ZTEXT("WebView2 CoInitializeEx failed: 0x%08X"), hr);
        return false;
    }

    // WebView2 用户数据目录：%Temp%\ztrayit\webview2-data（不污染 exe 目录）；受控测试后缀隔离数据目录
    ZChar tempPath[MAX_PATH + 1] = { 0 };
    GetTempPathW(MAX_PATH, tempPath);
    ZString webDataSub = ZTEXT("ztrayit\\webview2-data");
    ZString testSuffix = zbase_utils::testInstanceSuffix();
    if (!testSuffix.empty())
        webDataSub += ZString(ZTEXT("-")) + testSuffix;
    ZString userDataFolder = zbase_utils::pathAppend(ZString(tempPath), webDataSub);
    zbase_utils::pathCreateDirectoryRecursive(userDataFolder);
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2 userDataFolder=%s"), userDataFolder.c_str());
    ZINFO(ZTEXT("[ZTtest] isolation suffix=%s udf=%s"), testSuffix.c_str(), userDataFolder.c_str());

    if (!s_webView2LoaderModule)
    {
    #if defined(_WIN64)
        ZString loaderPath = zbase_utils::currentModuleSubPath(ZTEXT("WebView2Loader64.dll"));
    #else
        ZString loaderPath = zbase_utils::currentModuleSubPath(ZTEXT("WebView2Loader.dll"));
    #endif
        ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2 try load loader from module path: %s"), loaderPath.c_str());
        s_webView2LoaderModule = LoadLibraryW(loaderPath.c_str());
    }
    if (!s_webView2LoaderModule)
    {
        ZERROR(ZTEXT("LoadLibraryW(WebView2Loader.dll) failed, error=%u"), GetLastError());
        return false;
    }
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2 loader loaded, module=%p"), s_webView2LoaderModule);

    PfnCreateCoreWebView2EnvironmentWithOptions createEnvironment =
        (PfnCreateCoreWebView2EnvironmentWithOptions)GetProcAddress(
            s_webView2LoaderModule,
            "CreateCoreWebView2EnvironmentWithOptions");
    if (!createEnvironment)
    {
        ZERROR(ZTEXT("GetProcAddress(CreateCoreWebView2EnvironmentWithOptions) failed, error=%u"), GetLastError());
        return false;
    }
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2 loader proc resolved"));

    HANDLE eventHandle = CreateEventW(NULL, TRUE, FALSE, NULL);
    if (!eventHandle)
        return false;

    zperf::mark(L"webview2_env_create_begin");
    ZEnvironmentCompletedHandler* handler = new ZEnvironmentCompletedHandler(eventHandle);
    ZEnvironmentOptions* testOptions = NULL;
    {
        wchar_t portBuf[16] = { 0 };
        DWORD portLen = GetEnvironmentVariableW(L"ZTRAYIT_WEBVIEW_DEBUG_PORT", portBuf, 16);
        if (portLen > 0 && portLen < 16)
        {
            bool digitsOnly = true;
            for (DWORD i = 0; i < portLen; ++i)
            {
                if (portBuf[i] < L'0' || portBuf[i] > L'9') { digitsOnly = false; break; }
            }
            int port = digitsOnly ? _wtoi(portBuf) : 0;
            if (digitsOnly && port >= 1 && port <= 65535)
            {
                wchar_t argsBuf[128];
                _snwprintf_s(argsBuf, _countof(argsBuf), _TRUNCATE, L"--remote-debugging-port=%d --remote-allow-origins=*", port);
                testOptions = new ZEnvironmentOptions(argsBuf);
                ZINFO(ZTEXT("WebView2 test debug port enabled: %d"), port);
            }
        }
    }
    hr = createEnvironment(NULL, userDataFolder.c_str(), testOptions, handler);
    if (FAILED(hr))
    {
        if (testOptions)
            testOptions->Release();
        handler->Release();
        CloseHandle(eventHandle);
        ZERROR(ZTEXT("CreateCoreWebView2EnvironmentWithOptions failed: 0x%08X"), hr);
        return false;
    }

    DWORD waitRet = _waitHandleWithMessageLoop(eventHandle, 1000 * 30);
    CloseHandle(eventHandle);
    if (testOptions)
        testOptions->Release();

    if (waitRet != WAIT_OBJECT_0 || FAILED(handler->m_errorCode) || !handler->m_environment)
    {
        HRESULT errorCode = handler->m_errorCode;
        handler->Release();
        ZERROR(ZTEXT("CreateCoreWebView2Environment wait failed: 0x%08X, wait=%u"), errorCode, waitRet);
        return false;
    }

    s_webViewEnvironment2 = handler->m_environment;
    handler->m_environment = NULL;
    handler->Release();

    s_environmentInitialized2 = true;
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2 initializeEnvironment success, env=%p"), s_webViewEnvironment2);
    zperf::mark(L"webview2_env_ready");
    return true;
}

bool ZWebWindow2::ensureEnvironmentInitialized()
{
    if (s_environmentInitialized2)
        return true;
    return initializeEnvironment();
}

void ZWebWindow2::finalzieEnvironment()
{
    _releaseCom(s_webViewEnvironment2);
    s_environmentInitialized2 = false;

    if (s_webView2LoaderModule)
    {
        FreeLibrary(s_webView2LoaderModule);
        s_webView2LoaderModule = NULL;
    }

    if (s_comInitialized2 && GetCurrentThreadId() == s_environmentThreadId2)
    {
        CoUninitialize();
        s_comInitialized2 = false;
    }
}

ZWebWindow2Ptr ZWebWindow2::createOne(const ZString& name)
{
    ZWebWindow2Ptr p(new ZWebWindow2(name), _deleteThis);
    s_webWindows2.insert(p);
    p->_ensureControllerCreated();
    return p;
}

void ZWebWindow2::breakMessageLoop()
{
    s_messageLoopQuitFlag2 = true;
    if (s_mainThreadId2)
        PostThreadMessageW(s_mainThreadId2, WM_QUIT, 0, 0);
}

int ZWebWindow2::runMessageLoop()
{
    s_messageLoopQuitFlag2 = false;

    MSG msg = { 0 };
    while (GetMessageW(&msg, NULL, 0, 0))
    {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
        if (s_messageLoopQuitFlag2)
            break;
    }

    return 0;
}

void ZWebWindow2::embedMessageLoop()
{
}

void ZWebWindow2::unembedMessageLoop()
{
}

ZWebWindow2::ZWebWindow2(const ZString& name)
    : m_controller(NULL)
    , m_controller2(NULL)
    , m_controller3(NULL)
    , m_webview(NULL)
    , m_webview2(NULL)
    , m_hostObject(NULL)
    , m_nextDispId(1)
    , m_hwnd(NULL)
    , m_moveResizeGhostHwnd(NULL)
    , m_name(name)
    , m_pendingUrl()
    , m_destroying(false)
    , m_destroyNotified(false)
    , m_controllerCreating(false)
    , m_documentReady(false)
    , m_visible(false)
    , m_waitBgEnabled(false)
    , m_waitShellEnabled(false)
    , m_errorShellEnabled(false)
    , m_waitBkColor(RGB(245, 246, 248))
    , m_waitShellTitle(L"ZTrayIt")
    , m_waitShellText(L"")
    , m_errorShellText(L"")
    , m_initialUiHintSet(false)
    , m_initialUiClassic(true)
    , m_initialUiBgHex(L"#c0c0c0")
    , m_manualMoveActive(false)
    , m_manualMoveGhostShown(false)
    , m_manualResizeActive(false)
    , m_manualResizeGhostShown(false)
    , m_manualResizeHitTest(Z_WEB_MOVE_RESIZE_HIT_NONE)
{
    ZeroMemory(&m_navigationStartingToken, sizeof(m_navigationStartingToken));
    ZeroMemory(&m_domContentLoadedToken, sizeof(m_domContentLoadedToken));
    ZeroMemory(&m_titleChangedToken, sizeof(m_titleChangedToken));
    ZeroMemory(&m_webMessageReceivedToken, sizeof(m_webMessageReceivedToken));
    ZeroMemory(&m_windowCloseRequestedToken, sizeof(m_windowCloseRequestedToken));
    ZeroMemory(&m_manualResizeStartCursor, sizeof(m_manualResizeStartCursor));
    ZeroMemory(&m_manualResizeStartRect, sizeof(m_manualResizeStartRect));
    ZeroMemory(&m_manualResizeCurrentRect, sizeof(m_manualResizeCurrentRect));
    ZeroMemory(&m_manualMoveStartCursor, sizeof(m_manualMoveStartCursor));
    ZeroMemory(&m_manualMoveStartRect, sizeof(m_manualMoveStartRect));
    ZeroMemory(&m_manualMoveCurrentRect, sizeof(m_manualMoveCurrentRect));
    m_minTrackSize.cx = 0;
    m_minTrackSize.cy = 0;
    m_maxTrackSize.cx = 0;
    m_maxTrackSize.cy = 0;

    setJsFunctionCallback("callNative", std::bind(&ZWebWindow2::_jsCallNativeCallback, this, _1, _2));
}

ZWebWindow2::~ZWebWindow2()
{
    if (m_hwnd && IsWindow(m_hwnd))
        DestroyWindow(m_hwnd);

    _releaseCom(m_hostObject);
    _releaseCom(m_webview2);
    _releaseCom(m_webview);
    _releaseCom(m_controller3);
    _releaseCom(m_controller2);
    _releaseCom(m_controller);
}

LRESULT CALLBACK ZWebWindow2::_windowProcEntry(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    ZWebWindow2* pthis = (ZWebWindow2*)GetWindowLongPtrW(hwnd, GWLP_USERDATA);
    if (message == WM_NCCREATE)
    {
        CREATESTRUCTW* cs = (CREATESTRUCTW*)lParam;
        pthis = (ZWebWindow2*)cs->lpCreateParams;
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, (LONG_PTR)pthis);
    }
    return pthis ? pthis->_windowProc(hwnd, message, wParam, lParam) : DefWindowProcW(hwnd, message, wParam, lParam);
}

LRESULT CALLBACK ZWebWindow2::_moveResizeGhostWindowProcEntry(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    ZWebWindow2* pthis = (ZWebWindow2*)GetWindowLongPtrW(hwnd, GWLP_USERDATA);
    if (message == WM_NCCREATE)
    {
        CREATESTRUCTW* cs = (CREATESTRUCTW*)lParam;
        pthis = (ZWebWindow2*)cs->lpCreateParams;
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, (LONG_PTR)pthis);
    }
    return pthis ? pthis->_moveResizeGhostWindowProc(hwnd, message, wParam, lParam) : DefWindowProcW(hwnd, message, wParam, lParam);
}

bool ZWebWindow2::_registerWindowClassWithProc()
{
    static bool s_registered = false;
    if (s_registered)
        return true;

    WNDCLASSEXW wndclass = { 0 };
    wndclass.cbSize = sizeof(wndclass);
    wndclass.style = CS_HREDRAW | CS_VREDRAW;
    wndclass.lpfnWndProc = _windowProcEntry;
    wndclass.cbClsExtra = 0;
    wndclass.cbWndExtra = 0;
    wndclass.hInstance = NULL;
    wndclass.hIcon = LoadIconW(NULL, IDI_APPLICATION);
    wndclass.hCursor = LoadCursorW(NULL, IDC_ARROW);
    wndclass.hbrBackground = (HBRUSH)(COLOR_WINDOW + 1);
    wndclass.lpszMenuName = NULL;
    wndclass.lpszClassName = s_webView2WindowClass;

    if (!RegisterClassExW(&wndclass))
    {
        DWORD error = GetLastError();
        if (error != ERROR_CLASS_ALREADY_EXISTS)
            return false;
    }

    s_registered = true;
    return true;
}

bool ZWebWindow2::_registerMoveResizeGhostWindowClass()
{
    static bool s_registered = false;
    WNDCLASSW wndclass = { 0 };
    if (s_registered)
        return true;

    wndclass.style = CS_HREDRAW | CS_VREDRAW;
    wndclass.lpfnWndProc = _moveResizeGhostWindowProcEntry;
    wndclass.hInstance = GetModuleHandleW(NULL);
    wndclass.hCursor = LoadCursorW(NULL, IDC_ARROW);
    wndclass.hbrBackground = (HBRUSH)GetStockObject(BLACK_BRUSH);
    wndclass.lpszClassName = _webView2MoveResizeGhostWindowClassName();
    if (!RegisterClassW(&wndclass) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS)
        return false;
    s_registered = true;
    return true;
}

LRESULT ZWebWindow2::_moveResizeGhostWindowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    switch (message)
    {
    case WM_NCCREATE:
        return TRUE;
    case WM_GETMINMAXINFO:
        {
            MINMAXINFO* mmi = (MINMAXINFO*)lParam;
            if (mmi)
            {
                if (m_minTrackSize.cx > 0)
                    mmi->ptMinTrackSize.x = m_minTrackSize.cx;
                if (m_minTrackSize.cy > 0)
                    mmi->ptMinTrackSize.y = m_minTrackSize.cy;
                if (m_maxTrackSize.cx > 0)
                    mmi->ptMaxTrackSize.x = m_maxTrackSize.cx;
                if (m_maxTrackSize.cy > 0)
                    mmi->ptMaxTrackSize.y = m_maxTrackSize.cy;
                return 0;
            }
        }
        break;
    case WM_MOUSEMOVE:
        if (GetCapture() == hwnd)
        {
            _updateManualMove();
            _updateManualResize();
            return 0;
        }
        break;
    case WM_LBUTTONUP:
        if (GetCapture() == hwnd)
        {
            _endManualMove(true);
            _endManualResize(true);
            return 0;
        }
        break;
    case WM_CAPTURECHANGED:
    case WM_CANCELMODE:
        _endManualMove(false);
        _endManualResize(false);
        break;
    case WM_NCDESTROY:
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
        break;
    }

    return DefWindowProcW(hwnd, message, wParam, lParam);
}

LRESULT ZWebWindow2::_windowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam)
{
    switch (message)
    {
    case WM_NCCREATE:
        return TRUE;
    case WM_ERASEBKGND:
        if (m_waitBgEnabled || m_errorShellEnabled)
        {
            HDC hdc = (HDC)wParam;
            RECT rc = { 0 };
            GetClientRect(hwnd, &rc);
            HBRUSH brush = CreateSolidBrush(m_waitBgEnabled ? m_waitBkColor : (m_initialUiClassic ? RGB(192, 192, 192) : RGB(245, 246, 248)));
            if (brush)
            {
                FillRect(hdc, &rc, brush);
                DeleteObject(brush);
            }
            return 1;
        }
        break;
    case WM_PAINT:
        if (m_waitBgEnabled || m_errorShellEnabled)
        {
            PAINTSTRUCT ps;
            HDC hdc = BeginPaint(hwnd, &ps);
            RECT rc = { 0 };
            GetClientRect(hwnd, &rc);
            HBRUSH brush = CreateSolidBrush(m_waitBgEnabled ? m_waitBkColor : (m_initialUiClassic ? RGB(192, 192, 192) : RGB(245, 246, 248)));
            if (brush)
            {
                FillRect(hdc, &rc, brush);
                DeleteObject(brush);
            }
            if ((m_waitShellEnabled || m_errorShellEnabled) && rc.right > 80 && rc.bottom > 40)
            {
                RECT bar = { 0, 0, rc.right, 26 };
                COLORREF titleBg = m_initialUiClassic ? RGB(0, 0, 128) : RGB(40, 44, 52);
                HBRUSH tb = CreateSolidBrush(titleBg);
                if (tb)
                {
                    FillRect(hdc, &bar, tb);
                    DeleteObject(tb);
                }
                int savedMode = SetBkMode(hdc, TRANSPARENT);
                HFONT font = CreateFontW(-14, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
                    OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Microsoft YaHei UI");
                HFONT oldFont = (HFONT)SelectObject(hdc, font ? font : GetStockObject(DEFAULT_GUI_FONT));
                SetTextColor(hdc, RGB(255, 255, 255));
                RECT tr = { 10, 3, rc.right - 10, 24 };
                DrawTextW(hdc, m_waitShellTitle.c_str(), -1, &tr, DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS);
                HFONT bodyFont = CreateFontW(-13, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE, DEFAULT_CHARSET,
                    OUT_DEFAULT_PRECIS, CLIP_DEFAULT_PRECIS, CLEARTYPE_QUALITY, DEFAULT_PITCH | FF_DONTCARE, L"Microsoft YaHei UI");
                if (bodyFont)
                    SelectObject(hdc, bodyFont);
                if (m_errorShellEnabled)
                {
                    SetTextColor(hdc, RGB(176, 0, 32));
                    RECT brc = { 18, 42, rc.right - 18, rc.bottom - 12 };
                    DrawTextW(hdc, m_errorShellText.c_str(), -1, &brc, DT_CENTER | DT_VCENTER | DT_WORDBREAK);
                }
                else
                {
                    SetTextColor(hdc, m_initialUiClassic ? RGB(0, 0, 0) : RGB(34, 34, 34));
                    RECT brc = { 12, 34, rc.right - 12, rc.bottom - 8 };
                    DrawTextW(hdc, m_waitShellText.c_str(), -1, &brc, DT_CENTER | DT_VCENTER | DT_WORDBREAK);
                }
                if (bodyFont)
                {
                    SelectObject(hdc, font ? font : GetStockObject(DEFAULT_GUI_FONT));
                    DeleteObject(bodyFont);
                }
                if (oldFont)
                    SelectObject(hdc, oldFont);
                if (font)
                    DeleteObject(font);
                SetBkMode(hdc, savedMode);
                HPEN pen = CreatePen(PS_SOLID, 1, m_initialUiClassic ? RGB(0, 0, 0) : RGB(58, 65, 80));
                if (pen)
                {
                    HPEN oldPen = (HPEN)SelectObject(hdc, pen);
                    HBRUSH oldBrush = (HBRUSH)SelectObject(hdc, GetStockObject(NULL_BRUSH));
                    Rectangle(hdc, rc.left, rc.top, rc.right, rc.bottom);
                    SelectObject(hdc, oldBrush);
                    SelectObject(hdc, oldPen);
                    DeleteObject(pen);
                }
            }
            EndPaint(hwnd, &ps);
            return 0;
        }
        break;
    case WM_GETMINMAXINFO:
        {
            MINMAXINFO* mmi = (MINMAXINFO*)lParam;
            if (mmi)
            {
                if (m_minTrackSize.cx > 0)
                    mmi->ptMinTrackSize.x = m_minTrackSize.cx;
                if (m_minTrackSize.cy > 0)
                    mmi->ptMinTrackSize.y = m_minTrackSize.cy;
                if (m_maxTrackSize.cx > 0)
                    mmi->ptMaxTrackSize.x = m_maxTrackSize.cx;
                if (m_maxTrackSize.cy > 0)
                    mmi->ptMaxTrackSize.y = m_maxTrackSize.cy;
                return 0;
            }
        }
        break;
    case WM_MOUSEMOVE:
        if (GetCapture() == hwnd)
        {
            _updateManualMove();
            _updateManualResize();
            return 0;
        }
        break;
    case WM_LBUTTONUP:
        if (GetCapture() == hwnd)
        {
            _endManualMove(true);
            _endManualResize(true);
            return 0;
        }
        break;
    case WM_CAPTURECHANGED:
    case WM_CANCELMODE:
        _endManualMove(false);
        _endManualResize(false);
        break;
    case WM_SIZE:
        /* r230: 首次客户区尺寸确定 = "resize 完成" 的 native 基线。 */
        {
            static bool s_r230FirstSize = false;
            if (!s_r230FirstSize)
            {
                s_r230FirstSize = true;
                ZINFO(ZTEXT("[ZT] first-resize-native %dx%d"), LOWORD(lParam), HIWORD(lParam));
            }
        }
    case WM_MOVE:
        relayoutIfNeeded();
        break;
    case WM_CLOSE:
        if (!_onWindowClosingCallback())
            return 0;
        break;
    case WM_DESTROY:
        _onWindowDestroyCallback();
        return 0;
    case WM_NCDESTROY:
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
        break;
    }

    return DefWindowProcW(hwnd, message, wParam, lParam);
}

void ZWebWindow2::_deleteThis(ZWebWindow2* p)
{
    delete p;
}

void ZWebWindow2::_ensureControllerCreated()
{
    if (m_controller || m_controllerCreating)
    {
        ZDEBUG_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) ensureControllerCreated skipped, controller=%p creating=%d"), m_name.c_str(), m_controller, m_controllerCreating);
        return;
    }

    if (!ensureEnvironmentInitialized())
    {
        ZERROR(ZTEXT("WebView2(%s) ensureEnvironmentInitialized failed"), m_name.c_str());
        return;
    }

    if (!_registerWindowClassWithProc())
    {
        ZERROR(ZTEXT("WebView2(%s) register window class failed"), m_name.c_str());
        return;
    }

    if (!m_hwnd)
    {
        m_hwnd = CreateWindowExW(
            0,
            s_webView2WindowClass,
            m_name.c_str(),
            WS_OVERLAPPEDWINDOW,
            CW_USEDEFAULT,
            CW_USEDEFAULT,
            100,
            100,
            NULL,
            NULL,
            NULL,
            this);
        ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) CreateWindowExW hwnd=%p"), m_name.c_str(), m_hwnd);
    }

    if (!m_hwnd)
    {
        ZERROR(ZTEXT("WebView2(%s) create host window failed, error=%u"), m_name.c_str(), GetLastError());
        return;
    }

    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) begin CreateCoreWebView2Controller, hwnd=%p visible=%d pendingUrl=%s"),
        m_name.c_str(),
        m_hwnd,
        m_visible,
        _trimLogText(m_pendingUrl, 180).c_str());
    zperf::mark(L"webview2_controller_create_begin");
    _ControllerCreatedHandler* handler = new _ControllerCreatedHandler(shared_from_this());
    HRESULT hr = s_webViewEnvironment2->CreateCoreWebView2Controller(m_hwnd, handler);
    handler->Release();
    if (FAILED(hr))
    {
        ZERROR(ZTEXT("CreateCoreWebView2Controller failed: 0x%08X"), hr);
        return;
    }

    m_controllerCreating = true;
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) CreateCoreWebView2Controller request posted"), m_name.c_str());
}

void ZWebWindow2::_onControllerCreated(HRESULT hr, ICoreWebView2Controller* createdController)
{
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) controller callback, hr=0x%08X controller=%p hwnd=%p destroying=%d"),
        m_name.c_str(), hr, createdController, m_hwnd, m_destroying);
    m_controllerCreating = false;
    if (m_destroying || !m_hwnd || !IsWindow(m_hwnd))
    {
        ZERROR(ZTEXT("WebView2(%s) controller callback ignored, hwnd invalid or destroying"), m_name.c_str());
        return;
    }

    if (FAILED(hr) || !createdController)
    {
        ZERROR(ZTEXT("CreateCoreWebView2Controller callback failed: 0x%08X"), hr);
        return;
    }

    if (m_controller)
    {
        ZDEBUG_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) controller already assigned, ignore duplicate callback"), m_name.c_str());
        return;
    }

    createdController->AddRef();
    m_controller = createdController;

    m_controller->QueryInterface(IID_ICoreWebView2Controller2, (void**)&m_controller2);
    m_controller->QueryInterface(IID_ICoreWebView2Controller3, (void**)&m_controller3);
    if (m_waitBgEnabled && m_controller2)
    {
        COREWEBVIEW2_COLOR bgColor;
        bgColor.A = 255;
        bgColor.R = GetRValue(m_waitBkColor);
        bgColor.G = GetGValue(m_waitBkColor);
        bgColor.B = GetBValue(m_waitBkColor);
        HRESULT hrBg = m_controller2->put_DefaultBackgroundColor(bgColor);
        wchar_t det[160];
        _snwprintf_s(det, _countof(det), _TRUNCATE, L"a=255 r=%d g=%d b=%d hr=0x%08X", (int)bgColor.R, (int)bgColor.G, (int)bgColor.B, hrBg);
        zperf::mark(L"webview2_default_bg_set", det);
        ZINFO(ZTEXT("WebView2(%s) DefaultBackgroundColor %s"), m_name.c_str(), det);
    }
    // 测试用 DPI 模拟（仅进程环境变量 ZTRAYIT_TEST_RASTER_SCALE 设置时生效）：
    // 只调整 WebView2 RasterizationScale，不修改系统缩放/DPI/注册表，也不代表 WM_DPICHANGED。
    if (m_controller3)
    {
        wchar_t scaleBuf[64] = { 0 };
        DWORD scaleLen = GetEnvironmentVariableW(L"ZTRAYIT_TEST_RASTER_SCALE", scaleBuf, 64);
        if (scaleLen > 0 && scaleLen < 64)
        {
            wchar_t* endPtr = NULL;
            double testScale = wcstod(scaleBuf, &endPtr);
            while (endPtr && (*endPtr == L' ' || *endPtr == L'\t' || *endPtr == L'\r' || *endPtr == L'\n'))
                endPtr++;
            if (endPtr && endPtr != scaleBuf && *endPtr == 0 && testScale >= 0.25 && testScale <= 4.0)
            {
                m_controller3->put_ShouldDetectMonitorScaleChanges(FALSE);
                HRESULT hrScale = m_controller3->put_RasterizationScale(testScale);
                wchar_t det[128];
                _snwprintf_s(det, _countof(det), _TRUNCATE, L"requested=%.4f hr=0x%08X", testScale, hrScale);
                zperf::mark(L"test_raster_scale_apply", det);
            }
        }
    }

    hr = m_controller->get_CoreWebView2(&m_webview);
    if (FAILED(hr) || !m_webview)
    {
        ZERROR(ZTEXT("Get_CoreWebView2 failed: 0x%08X"), hr);
        return;
    }
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) get_CoreWebView2 success, webview=%p"), m_name.c_str(), m_webview);

    m_webview->QueryInterface(IID_ICoreWebView2_2, (void**)&m_webview2);

    _configureWebView();
    _bindJsObject();
    _updateControllerBounds();

    m_controller->put_IsVisible(m_visible ? TRUE : FALSE);
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) controller ready, set visible=%d"), m_name.c_str(), m_visible);
    {
        wchar_t detail[256];
        int dpi = m_hwnd ? GetDpiForWindow(m_hwnd) : 0;
        double rasterScale = 0.0;
        BOOL detectMonitor = FALSE;
        if (m_controller3)
        {
            m_controller3->get_RasterizationScale(&rasterScale);
            m_controller3->get_ShouldDetectMonitorScaleChanges(&detectMonitor);
        }
        _snwprintf_s(detail, _countof(detail), _TRUNCATE, L"hwndDpi=%d rasterizationScale=%.4f detectMonitorScale=%d", dpi, rasterScale, (int)detectMonitor);
        zperf::mark(L"webview2_controller_ready", detail);
    }
    if (!m_pendingUrl.empty())
    {
        ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) navigate pending url=%s"), m_name.c_str(), _trimLogText(m_pendingUrl, 180).c_str());
        m_webview->Navigate(m_pendingUrl.c_str());
        zperf::mark(L"webview2_navigate_issued");
    }
}

void ZWebWindow2::_configureWebView()
{
    if (!m_webview)
        return;

    ICoreWebView2Settings* settings = NULL;
    if (SUCCEEDED(m_webview->get_Settings(&settings)) && settings)
    {
        ICoreWebView2Settings9* settings9 = NULL;
        settings->put_IsScriptEnabled(TRUE);
        settings->put_IsWebMessageEnabled(TRUE);
        settings->put_AreDefaultScriptDialogsEnabled(TRUE);
        settings->put_IsStatusBarEnabled(FALSE);
        settings->put_AreDevToolsEnabled(TRUE);
        if (SUCCEEDED(settings->QueryInterface(IID_ICoreWebView2Settings9, (void**)&settings9)) && settings9)
        {
            HRESULT hrNonClient = settings9->put_IsNonClientRegionSupportEnabled(TRUE);
            ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) non-client region support hr=0x%08X"), m_name.c_str(), hrNonClient);
            settings9->Release();
        }
        settings->Release();
    }

    if (m_webview2)
    {
        ICoreWebView2DOMContentLoadedEventHandler* handler = new _DOMContentLoadedHandler(this);
        m_webview2->add_DOMContentLoaded(handler, &m_domContentLoadedToken);
        handler->Release();
    }

    {
        ICoreWebView2DocumentTitleChangedEventHandler* handler = new _TitleChangedHandler(this);
        m_webview->add_DocumentTitleChanged(handler, &m_titleChangedToken);
        _NavigationStartingHandler* navigationHandler = new _NavigationStartingHandler(this);
        m_navigationStartingRegistered = SUCCEEDED(m_webview->add_NavigationStarting(navigationHandler, &m_navigationStartingToken));
        navigationHandler->Release();
        handler->Release();
    }

    {
        ICoreWebView2WindowCloseRequestedEventHandler* handler = new _WindowCloseRequestedHandler(this);
        m_webview->add_WindowCloseRequested(handler, &m_windowCloseRequestedToken);
        handler->Release();
    }
}

void ZWebWindow2::_bindJsObject()
{
    if (!m_webview)
        return;

    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) bindJsObject begin"), m_name.c_str());

    if (!m_hostObject)
        m_hostObject = new _ScriptHostObject(this);

    VARIANT objectVar;
    VariantInit(&objectVar);
    objectVar.vt = VT_DISPATCH;
    objectVar.pdispVal = m_hostObject;
    if (objectVar.pdispVal)
        objectVar.pdispVal->AddRef();
    HRESULT hostHr = m_webview->AddHostObjectToScript(L"native", &objectVar);
    VariantClear(&objectVar);
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) AddHostObjectToScript hr=0x%08X"), m_name.c_str(), hostHr);

    std::wstring bootstrapCode;
    if (zperf::enabled())
        bootstrapCode += L"window.__ZTRAYIT_PERF=true;";
    if (m_initialUiHintSet)
    {
        bootstrapCode += m_initialUiClassic ? L"window.__ZTRAYIT_INITIAL_UI=\"classic\";" : L"window.__ZTRAYIT_INITIAL_UI=\"default\";";
        bootstrapCode += L"window.__ZTRAYIT_INITIAL_BG=";
        bootstrapCode += _toJsStringLiteral(std::wstring(m_initialUiBgHex.c_str()));
        bootstrapCode += L";";
    }
#if (_DEBUG)
    /* 开发开关：debug 构建置位，使 index.html 加载/安装调试探针；release 产品不置位。 */
    bootstrapCode += L"window.__ZTRAYIT_DEV=true;";
#endif
    bootstrapCode +=
        L"(function(){"
        L"var __z_native_ready_called = false, __z_document_ticket = null;"
        L"function __z_try_bind_native(){"
        L"try{"
        L"if (window.chrome && chrome.webview && chrome.webview.hostObjects && chrome.webview.hostObjects.sync && chrome.webview.hostObjects.sync.native) {"
        L"window.native = chrome.webview.hostObjects.sync.native;"
        L"if ((!__z_native_ready_called) && __z_document_ticket !== null && typeof window.onNativeReady === 'function') { __z_native_ready_called = window.onNativeReady(__z_document_ticket) === true; }"
        L"return __z_native_ready_called;"
        L"}"
        L"}catch(e){}"
        L"return false;"
        L"}"
        L"window.__ztNativeDocumentReady = function(ticket){"
        L"if (typeof ticket !== 'string' || !/^[0-9]{1,20}$/.test(ticket)) return false;"
        L"if (__z_document_ticket !== null && __z_document_ticket !== ticket) return false;"
        L"__z_document_ticket = ticket; return __z_try_bind_native();"
        L"};"
        L"if (!__z_try_bind_native()) {"
        L"var __z_retry_count = 0;"
        L"var __z_retry_timer = setInterval(function(){"
        L"__z_retry_count++;"
        L"if (__z_try_bind_native() || __z_retry_count > 200) clearInterval(__z_retry_timer);"
        L"}, 50);"
        L"}"
        L"document.addEventListener('DOMContentLoaded', function(){"
        L"__z_try_bind_native();"
        L"setTimeout(__z_try_bind_native, 0);"
        L"setTimeout(__z_try_bind_native, 100);"
        L"setTimeout(__z_try_bind_native, 500);"
        L"}, false);"
        L"})();";
    ZAddScriptCompletedHandler* handler = new ZAddScriptCompletedHandler(NULL);
    HRESULT hr = m_webview->AddScriptToExecuteOnDocumentCreated(bootstrapCode.c_str(), handler);
    if (FAILED(hr))
        ZERROR(ZTEXT("WebView2(%s) AddScriptToExecuteOnDocumentCreated failed immediately: 0x%08X"), m_name.c_str(), hr);
    else
        ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) AddScriptToExecuteOnDocumentCreated requested"), m_name.c_str());
    handler->Release();
}

void ZWebWindow2::_updateControllerBounds()
{
    if (!m_controller || !m_hwnd || !IsWindow(m_hwnd))
        return;

    RECT rc = { 0 };
    GetClientRect(m_hwnd, &rc);
    m_controller->put_Bounds(rc);
}

bool ZWebWindow2::capturePreviewToFile(const ZString& path)
{
    if (!m_webview)
        return false;

    HANDLE eventHandle = CreateEventW(NULL, TRUE, FALSE, NULL);
    if (!eventHandle)
        return false;

    ZCapturePreviewCompletedHandler* handler = new ZCapturePreviewCompletedHandler(eventHandle);
    IStream* stream = NULL;
    HGLOBAL mem = GlobalAlloc(GMEM_MOVEABLE, 0);
    if (!mem || FAILED(CreateStreamOnHGlobal(mem, TRUE, &stream)))
    {
        if (mem)
            GlobalFree(mem);
        handler->CloseEvent();
        handler->Release();
        ZERROR(ZTEXT("WebView2(%s) CapturePreview stream create failed"), m_name.c_str());
        return false;
    }

    HRESULT hr = m_webview->CapturePreview(COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG, stream, handler);
    if (SUCCEEDED(hr))
    {
        DWORD waitRet = _waitHandleWithMessageLoop(eventHandle, 10000);
        hr = (waitRet == WAIT_OBJECT_0) ? handler->m_errorCode : HRESULT_FROM_WIN32(ERROR_TIMEOUT);
    }

    handler->CloseEvent();
    handler->Release();

    if (FAILED(hr))
    {
        ZERROR(ZTEXT("WebView2(%s) CapturePreview failed: 0x%08X"), m_name.c_str(), hr);
        stream->Release();
        return false;
    }

    bool ok = false;
    HANDLE file = CreateFileW(path.c_str(), GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
    if (file != INVALID_HANDLE_VALUE)
    {
        LARGE_INTEGER pos;
        pos.QuadPart = 0;
        if (SUCCEEDED(stream->Seek(pos, STREAM_SEEK_SET, NULL)))
        {
            char buf[65536];
            ULONG cb = 0;
            while (SUCCEEDED(stream->Read(buf, sizeof(buf), &cb)) && cb > 0)
            {
                DWORD written = 0;
                WriteFile(file, buf, cb, &written, NULL);
            }
            ok = true;
        }
        CloseHandle(file);
    }
    stream->Release();

    ZINFO(ZTEXT("Debug CapturePreview(%s) ok=%d"), path.c_str(), ok ? 1 : 0);
    return ok;
}

bool ZWebWindow2::_executeScriptSync(const ZString& code, std::wstring* resultJson)
{
    if (!m_webview)
    {
        ZERROR(ZTEXT("WebView2(%s) ExecuteScript skipped, webview is null, code=%s"), m_name.c_str(), _trimLogText(code, 160).c_str());
        return false;
    }

    HANDLE eventHandle = CreateEventW(NULL, TRUE, FALSE, NULL);
    if (!eventHandle)
        return false;

    ZExecuteScriptCompletedHandler* handler = new ZExecuteScriptCompletedHandler(eventHandle);
    HRESULT hr = m_webview->ExecuteScript(code.c_str(), handler);
    if (FAILED(hr))
    {
        handler->Release();
        CloseHandle(eventHandle);
        ZERROR(ZTEXT("WebView2(%s) ExecuteScript failed immediately: 0x%08X, code=%s"), m_name.c_str(), hr, _trimLogText(code, 160).c_str());
        return false;
    }

    DWORD waitRet = _waitHandleWithMessageLoop(eventHandle, 1000 * 30);
    CloseHandle(eventHandle);

    bool ok = (waitRet == WAIT_OBJECT_0) && SUCCEEDED(handler->m_errorCode);
    if (ok && resultJson)
        *resultJson = handler->m_resultJson;
    if (!ok)
    {
        ZERROR(ZTEXT("WebView2(%s) ExecuteScript wait failed, wait=%u hr=0x%08X, code=%s"),
            m_name.c_str(),
            waitRet,
            handler->m_errorCode,
            _trimLogText(code, 160).c_str());
    }
    else
    {
        ZDEBUG_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) ExecuteScript success, result=%s"),
            m_name.c_str(),
            _trimLogText(handler->m_resultJson, 160).c_str());
    }

    handler->Release();
    return ok;
}

ZString ZWebWindow2::_buildFileUrl(const ZString& path) const
{
    if (_hasUrlScheme(path))
        return path;

    ZString normalized = path;
    for (size_t i = 0; i < normalized.size(); ++i)
    {
        if (normalized[i] == L'\\')
            normalized[i] = L'/';
    }

    if (normalized.size() > 1 && normalized[1] == L':')
        return ZTEXT("file:///") + normalized;

    return ZTEXT("file://") + normalized;
}

void ZWebWindow2::setBounds(int x, int y, int w, int h)
{
    if (!m_hwnd)
        return;

    if (x < 0 && y < 0)
    {
        RECT rc = { 0 };
        HWND hparent = GetParent(m_hwnd);
        if (hparent)
            GetWindowRect(hparent, &rc);
        else
            SystemParametersInfo(SPI_GETWORKAREA, 0, (PVOID)&rc, 0);

        x = rc.left + (rc.right - rc.left - w) / 2;
        y = rc.top + (rc.bottom - rc.top - h) / 2;
    }

    SetWindowPos(m_hwnd, NULL, x, y, w, h, SWP_NOZORDER | SWP_FRAMECHANGED | SWP_DRAWFRAME);
    _updateControllerBounds();
}

RECT ZWebWindow2::bounds() const
{
    RECT rc = { 0 };
    if (m_hwnd)
        GetWindowRect(m_hwnd, &rc);
    return rc;
}

void ZWebWindow2::moveToCenter()
{
    RECT rc = bounds();
    setBounds(-1, -1, rc.right - rc.left, rc.bottom - rc.top);
}

void ZWebWindow2::show(bool b, bool activate)
{
    m_visible = b;
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) show(%d), hwnd=%p controller=%p"), m_name.c_str(), b, m_hwnd, m_controller);
    _ensureControllerCreated();

    if (!m_hwnd)
        return;

    ShowWindow(m_hwnd, b ? (activate ? SW_SHOW : SW_SHOWNOACTIVATE) : SW_HIDE);
    if (m_controller)
        m_controller->put_IsVisible(b ? TRUE : FALSE);
}

void ZWebWindow2::loadUrl(const ZString& url)
{
    m_pendingUrl = url;
    m_documentReady = false;
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) loadUrl=%s"), m_name.c_str(), _trimLogText(url, 200).c_str());
    _ensureControllerCreated();

    if (m_webview)
        m_webview->Navigate(url.c_str());
}

void ZWebWindow2::loadFile(const ZString& path)
{
    ZString finalUrl = _buildFileUrl(path);
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) loadFile path=%s finalUrl=%s"),
        m_name.c_str(),
        _trimLogText(path, 180).c_str(),
        _trimLogText(finalUrl, 200).c_str());
    loadUrl(finalUrl);
}

void ZWebWindow2::close()
{
    if (m_hwnd && IsWindow(m_hwnd) && !m_destroying)
        DestroyWindow(m_hwnd);
}

static UINT _resizeCursorId(int hitTest)
{
    switch (hitTest)
    {
    case HTLEFT: case HTRIGHT: return (UINT)(INT_PTR)IDC_SIZEWE;
    case HTTOP: case HTBOTTOM: return (UINT)(INT_PTR)IDC_SIZENS;
    case HTTOPLEFT: case HTBOTTOMRIGHT: return (UINT)(INT_PTR)IDC_SIZENWSE;
    case HTTOPRIGHT: case HTBOTTOMLEFT: return (UINT)(INT_PTR)IDC_SIZENESW;
    }
    return (UINT)(INT_PTR)IDC_ARROW;
}

void ZWebWindow2::beginManualMove()
{
    if (!m_hwnd || !IsWindow(m_hwnd))
        return;
    /* r225: 命令经异步桥到达时手势可能已结束（mouseup 先于 begin 处理），
       否则 ghost 捕获卡死：后续任意鼠标移动都触发 move/resize。 */
    if (!(GetAsyncKeyState(VK_LBUTTON) & 0x8000))
        return;

    GetCursorPos(&m_manualMoveStartCursor);
    GetWindowRect(m_hwnd, &m_manualMoveStartRect);
    m_manualMoveCurrentRect = m_manualMoveStartRect;
    _ensureMoveResizeGhostWindow();
    /* r229: 点击即出现 move 框太早；ghost 延迟到实际移动超阈值才显示。 */
    m_manualMoveGhostShown = false;
    m_manualMoveActive = true;
    ZINFO(ZTEXT("R225 beginMove"));
    SetCapture(m_moveResizeGhostHwnd ? m_moveResizeGhostHwnd : m_hwnd);
    SetCursor(LoadCursorW(NULL, IDC_SIZEALL));
}

void ZWebWindow2::_ensureMoveResizeGhostWindow()
{
    if (m_moveResizeGhostHwnd && IsWindow(m_moveResizeGhostHwnd))
        return;
    if (!_registerMoveResizeGhostWindowClass())
        return;

    m_moveResizeGhostHwnd = CreateWindowExW(
        WS_EX_TOOLWINDOW | WS_EX_TOPMOST,
        _webView2MoveResizeGhostWindowClassName(),
        L"",
        WS_POPUP,
        0, 0, 0, 0,
        NULL,
        NULL,
        GetModuleHandleW(NULL),
        this);
}

void ZWebWindow2::_updateMoveResizeGhostWindow(const RECT& rc)
{
    int width = rc.right - rc.left;
    int height = rc.bottom - rc.top;
    if (!m_moveResizeGhostHwnd || !IsWindow(m_moveResizeGhostHwnd))
        return;

    SetWindowPos(
        m_moveResizeGhostHwnd,
        HWND_TOPMOST,
        rc.left,
        rc.top,
        width,
        height,
        SWP_NOACTIVATE | SWP_SHOWWINDOW);
    _updateMoveResizeGhostRegion(m_moveResizeGhostHwnd, width, height);
    RedrawWindow(m_moveResizeGhostHwnd, NULL, NULL, RDW_INVALIDATE | RDW_ERASE | RDW_UPDATENOW);
}

void ZWebWindow2::beginManualResize(int hitTest)
{
    if (!m_hwnd || !IsWindow(m_hwnd))
        return;

    m_manualResizeHitTest = hitTest;
    if (m_manualResizeHitTest != HTLEFT &&
        m_manualResizeHitTest != HTRIGHT &&
        m_manualResizeHitTest != HTTOP &&
        m_manualResizeHitTest != HTBOTTOM &&
        m_manualResizeHitTest != HTTOPLEFT &&
        m_manualResizeHitTest != HTTOPRIGHT &&
        m_manualResizeHitTest != HTBOTTOMLEFT &&
        m_manualResizeHitTest != HTBOTTOMRIGHT)
        return;
    if (!(GetAsyncKeyState(VK_LBUTTON) & 0x8000))
        return;

    GetCursorPos(&m_manualResizeStartCursor);
    GetWindowRect(m_hwnd, &m_manualResizeStartRect);
    m_manualResizeCurrentRect = m_manualResizeStartRect;
    _ensureMoveResizeGhostWindow();
    /* r229: ghost 延迟到实际移动超阈值才显示（点击边柄不应出现框）。 */
    m_manualResizeGhostShown = false;
    m_manualResizeActive = true;
    ZINFO(ZTEXT("R225 beginResize hit=%d"), hitTest);
    SetCapture(m_moveResizeGhostHwnd ? m_moveResizeGhostHwnd : m_hwnd);
    /* r226: 捕获转移到 ghost 后 WM_SETCURSOR 亦随捕获走，拖动期间显式设置对应尺寸光标。 */
    SetCursor(LoadCursorW(NULL, MAKEINTRESOURCEW(_resizeCursorId(hitTest))));
}

void ZWebWindow2::setMinMaxSize(int minWidth, int minHeight, int maxWidth, int maxHeight)
{
    m_minTrackSize.cx = minWidth > 0 ? minWidth : 0;
    m_minTrackSize.cy = minHeight > 0 ? minHeight : 0;
    m_maxTrackSize.cx = maxWidth > 0 ? maxWidth : 0;
    m_maxTrackSize.cy = maxHeight > 0 ? maxHeight : 0;
}

HWND ZWebWindow2::nativeWindow() const
{
    return m_hwnd;
}

const ZString& ZWebWindow2::debugName() const
{
    return m_name;
}

void ZWebWindow2::setClosedCallback(const ZWebWindowClosedCallback& callback)
{
    m_closedCallback = callback;
}

void ZWebWindow2::setClosingCallback(const ZWebWindowClosingCallback& callback)
{
    m_closingCallback = callback;
}

void ZWebWindow2::setJsFunctionCallback(const std::string& name, const ZWebFunctionCallback& callback)
{
    m_jsFunctions[name] = callback;

    _JsFunctionDispIdMap::iterator it = m_jsFunctionDispIds.find(name);
    if (it == m_jsFunctionDispIds.end())
    {
        DISPID dispId = m_nextDispId++;
        m_jsFunctionDispIds[name] = dispId;
        m_jsDispIdNames[dispId] = name;
    }
}

void ZWebWindow2::setNativeCommandCallback(const ZWebCallNativeCallback& callback)
{
    m_callNativeCallback = callback;
}

bool ZWebWindow2::_findJsFunctionDispId(const std::string& name, DISPID* dispId) const
{
    if (!dispId)
        return false;

    _JsFunctionDispIdMap::const_iterator it = m_jsFunctionDispIds.find(name);
    if (it == m_jsFunctionDispIds.end())
        return false;

    *dispId = it->second;
    return true;
}

bool ZWebWindow2::_invokeJsFunction(DISPID dispId, const std::string& argumentString, std::string* resultString) const
{
    _JsDispIdNameMap::const_iterator nameIt = m_jsDispIdNames.find(dispId);
    if (nameIt == m_jsDispIdNames.end())
        return false;

    _JsFunctionMap::const_iterator callbackIt = m_jsFunctions.find(nameIt->second);
    if (callbackIt == m_jsFunctions.end())
        return false;

    ZJsonOwned argumentJson;
    if (!argumentString.empty())
        argumentJson.fromStringUtf8(argumentString);

    ZJsonOwned resultJson;
    callbackIt->second(argumentJson, &resultJson);

    if (resultString)
    {
        *resultString = resultJson.toStringUtf8();
        if (resultString->empty())
            *resultString = "null";
    }
    return true;
}

bool ZWebWindow2::callJs(const std::string& func, const ZJsonHandle& arguments, ZJsonOwned* result)
{
    std::wstring script = L"(function(){";
    script += L"var __z_fn = window[";
    script += _utf8ToJsStringLiteral(func);
    script += L"];";
    script += L"if (typeof __z_fn !== 'function') return null;";
    script += L"var __z_arg = undefined;";

    if (arguments)
    {
        std::string argString = arguments.toStringUtf8();
        script += L"__z_arg = ";
        script += _utf8ToJsStringLiteral(argString);
        script += L";";
    }

    script += L"return JSON.stringify(__z_fn(__z_arg));";
    script += L"})();";

    std::wstring resultJson;
    if (!_executeScriptSync(script.c_str(), result ? &resultJson : NULL))
        return false;

    if (result)
    {
        std::string outerJson = zbase_utils::wstringToCodePage(resultJson, CP_UTF8);
        ZJsonOwned outer;
        outer.fromStringUtf8(outerJson);
        if (!outer.isString())
            return false;

        std::string resultString = outer.asStringUtf8();
        result->fromStringUtf8(resultString);
    }

    return true;
}

void ZWebWindow2::_flushPendingScripts()
{
    if (!m_webview || !m_documentReady || m_pendingScripts.empty())
        return;

    std::vector<ZString> pending = m_pendingScripts;
    m_pendingScripts.clear();

    for (size_t i = 0; i < pending.size(); ++i)
        runJs(pending[i]);
}

void ZWebWindow2::runJs(const ZString& code)
{
    if (!m_webview || !m_documentReady)
    {
        m_pendingScripts.push_back(code);
        _ensureControllerCreated();
        return;
    }

    ZExecuteScriptLogOnlyHandler* handler = new ZExecuteScriptLogOnlyHandler(m_name, code);
    HRESULT hr = m_webview->ExecuteScript(code.c_str(), handler);
    handler->Release();
    if (FAILED(hr))
    {
        ZERROR(ZTEXT("WebView2(%s) runJs ExecuteScript failed immediately: 0x%08X, code=%s"),
            m_name.c_str(),
            hr,
            _trimLogText(code, 160).c_str());
    }
}

void ZWebWindow2::repaintIfNeeded()
{
    if (m_hwnd)
        InvalidateRect(m_hwnd, NULL, FALSE);
}

void ZWebWindow2::setWaitingAppearance(bool enabled, COLORREF bkColor, bool shell, const ZString& shellTitle, const ZString& shellText)
{
    m_waitBgEnabled = enabled;
    m_waitBkColor = bkColor;
    m_waitShellEnabled = shell;
    m_waitShellTitle = shellTitle;
    m_waitShellText = shellText;
    if (m_hwnd && IsWindow(m_hwnd))
        InvalidateRect(m_hwnd, NULL, TRUE);
}

void ZWebWindow2::setInitialUiHint(bool classic, const ZString& bgHex)
{
    m_initialUiHintSet = true;
    m_initialUiClassic = classic;
    m_initialUiBgHex = bgHex;
}

void ZWebWindow2::setHiddenRender(bool visible)
{
    m_visible = visible;
    _ensureControllerCreated();
    if (!m_hwnd)
        return;
    if (visible)
    {
        // host HWND stays hidden; keep controller visible so page scripts/layout can advance
        if (m_controller)
            m_controller->put_IsVisible(TRUE);
    }
    else
    {
        ShowWindow(m_hwnd, SW_HIDE);
        if (m_controller)
            m_controller->put_IsVisible(FALSE);
    }
}

void ZWebWindow2::showErrorShell(bool activate)
{
    m_visible = false;
    _ensureControllerCreated();
    if (m_controller)
        m_controller->put_IsVisible(FALSE);
    if (m_hwnd)
    {
        ShowWindow(m_hwnd, activate ? SW_SHOW : SW_SHOWNOACTIVATE);
        InvalidateRect(m_hwnd, NULL, TRUE);
        UpdateWindow(m_hwnd);
    }
}

void ZWebWindow2::setErrorShell(const ZString& text)
{
    m_errorShellEnabled = !text.empty();
    m_errorShellText = text;
    if (m_hwnd && IsWindow(m_hwnd)) InvalidateRect(m_hwnd, NULL, TRUE);
}

void ZWebWindow2::hideHostForNavigation()
{
    if (m_hwnd && IsWindow(m_hwnd)) ShowWindow(m_hwnd, SW_HIDE);
}

bool ZWebWindow2::capturePreviewBytes(std::vector<unsigned char>* outPng)
{
    if (outPng)
        outPng->clear();
    if (!m_webview || !outPng)
        return false;
    HANDLE eventHandle = CreateEventW(NULL, TRUE, FALSE, NULL);
    if (!eventHandle)
        return false;
    ZCapturePreviewCompletedHandler* handler = new ZCapturePreviewCompletedHandler(eventHandle);
    IStream* stream = NULL;
    HGLOBAL mem = GlobalAlloc(GMEM_MOVEABLE, 0);
    if (!mem || FAILED(CreateStreamOnHGlobal(mem, TRUE, &stream)))
    {
        if (mem)
            GlobalFree(mem);
        handler->CloseEvent();
        handler->Release();
        return false;
    }
    HRESULT hr = m_webview->CapturePreview(COREWEBVIEW2_CAPTURE_PREVIEW_IMAGE_FORMAT_PNG, stream, handler);
    if (SUCCEEDED(hr))
    {
        DWORD waitRet = _waitHandleWithMessageLoop(eventHandle, 5000);
        hr = (waitRet == WAIT_OBJECT_0) ? handler->m_errorCode : HRESULT_FROM_WIN32(ERROR_TIMEOUT);
    }
    handler->CloseEvent();
    handler->Release();
    if (FAILED(hr))
    {
        ZWARN(ZTEXT("WebView2(%s) CapturePreview gate failed: 0x%08X"), m_name.c_str(), hr);
        stream->Release();
        return false;
    }
    bool ok = false;
    LARGE_INTEGER pos;
    pos.QuadPart = 0;
    if (SUCCEEDED(stream->Seek(pos, STREAM_SEEK_SET, NULL)))
    {
        char buf[65536];
        ULONG cb = 0;
        while (SUCCEEDED(stream->Read(buf, sizeof(buf), &cb)) && cb > 0)
        {
            outPng->insert(outPng->end(), buf, buf + cb);
            ok = true;
        }
    }
    stream->Release();
    return ok && !outPng->empty();
}

void ZWebWindow2::relayoutIfNeeded()
{
    _updateControllerBounds();
    if (m_controller)
        m_controller->NotifyParentWindowPositionChanged();
}

void ZWebWindow2::_updateManualMove()
{
    POINT current = { 0 };
    int dx = 0;
    int dy = 0;

    if (!m_manualMoveActive || !m_hwnd || !IsWindow(m_hwnd))
        return;
    if (!(GetAsyncKeyState(VK_LBUTTON) & 0x8000))
    {
        _endManualMove(true);
        return;
    }

    GetCursorPos(&current);
    dx = current.x - m_manualMoveStartCursor.x;
    dy = current.y - m_manualMoveStartCursor.y;

    /* r229: 阈值内不显示 ghost（纯点击不进入可见 move 状态）。 */
    if (!m_manualMoveGhostShown)
    {
        if (abs(dx) + abs(dy) < 3)
            return;
        m_manualMoveGhostShown = true;
        ZINFO(ZTEXT("R229 ghostMove"));
    }

    m_manualMoveCurrentRect = m_manualMoveStartRect;
    OffsetRect(&m_manualMoveCurrentRect, dx, dy);
    _updateMoveResizeGhostWindow(m_manualMoveCurrentRect);
}

void ZWebWindow2::_endManualMove(bool releaseCaptureFlag)
{
    RECT rc = m_manualMoveCurrentRect;
    HWND captureHwnd = GetCapture();
    if (!m_manualMoveActive)
        return;
    m_manualMoveActive = false;
    m_manualMoveGhostShown = false;
    ZINFO(ZTEXT("R225 endMove"));
    if (releaseCaptureFlag && (captureHwnd == m_hwnd || captureHwnd == m_moveResizeGhostHwnd))
        ReleaseCapture();
    if (m_moveResizeGhostHwnd && IsWindow(m_moveResizeGhostHwnd))
        ShowWindow(m_moveResizeGhostHwnd, SW_HIDE);
    if (m_hwnd && IsWindow(m_hwnd))
    {
        SetWindowPos(
            m_hwnd,
            NULL,
            rc.left,
            rc.top,
            0,
            0,
            SWP_NOZORDER | SWP_NOACTIVATE | SWP_NOSIZE);
    }
}

void ZWebWindow2::_updateManualResize()
{
    POINT current = { 0 };
    RECT rc = m_manualResizeStartRect;
    int dx = 0;
    int dy = 0;
    int minWidth = m_minTrackSize.cx > 0 ? m_minTrackSize.cx : 0;
    int minHeight = m_minTrackSize.cy > 0 ? m_minTrackSize.cy : 0;
    int maxWidth = m_maxTrackSize.cx > 0 ? m_maxTrackSize.cx : 0;
    int maxHeight = m_maxTrackSize.cy > 0 ? m_maxTrackSize.cy : 0;

    if (!m_manualResizeActive || !m_hwnd || !IsWindow(m_hwnd))
        return;
    /* r225 自愈：按钮已释放却仍 active（捕获/消息路由丢失 mouseup）则立即收尾。 */
    if (!(GetAsyncKeyState(VK_LBUTTON) & 0x8000))
    {
        _endManualResize(true);
        return;
    }

    GetCursorPos(&current);
    dx = current.x - m_manualResizeStartCursor.x;
    dy = current.y - m_manualResizeStartCursor.y;

    /* r229: 阈值内不显示 ghost（纯点击边柄不应出现框）。 */
    if (!m_manualResizeGhostShown)
    {
        if (abs(dx) + abs(dy) < 3)
            return;
        m_manualResizeGhostShown = true;
        ZINFO(ZTEXT("R229 ghostResize"));
    }

    if (m_manualResizeHitTest == HTLEFT || m_manualResizeHitTest == HTTOPLEFT || m_manualResizeHitTest == HTBOTTOMLEFT)
        rc.left += dx;
    if (m_manualResizeHitTest == HTRIGHT || m_manualResizeHitTest == HTTOPRIGHT || m_manualResizeHitTest == HTBOTTOMRIGHT)
        rc.right += dx;
    if (m_manualResizeHitTest == HTTOP || m_manualResizeHitTest == HTTOPLEFT || m_manualResizeHitTest == HTTOPRIGHT)
        rc.top += dy;
    if (m_manualResizeHitTest == HTBOTTOM || m_manualResizeHitTest == HTBOTTOMLEFT || m_manualResizeHitTest == HTBOTTOMRIGHT)
        rc.bottom += dy;

    if (minWidth > 0 && rc.right - rc.left < minWidth)
    {
        if (m_manualResizeHitTest == HTLEFT || m_manualResizeHitTest == HTTOPLEFT || m_manualResizeHitTest == HTBOTTOMLEFT)
            rc.left = rc.right - minWidth;
        else
            rc.right = rc.left + minWidth;
    }
    if (minHeight > 0 && rc.bottom - rc.top < minHeight)
    {
        if (m_manualResizeHitTest == HTTOP || m_manualResizeHitTest == HTTOPLEFT || m_manualResizeHitTest == HTTOPRIGHT)
            rc.top = rc.bottom - minHeight;
        else
            rc.bottom = rc.top + minHeight;
    }

    if (maxWidth > 0 && rc.right - rc.left > maxWidth)
    {
        if (m_manualResizeHitTest == HTLEFT || m_manualResizeHitTest == HTTOPLEFT || m_manualResizeHitTest == HTBOTTOMLEFT)
            rc.left = rc.right - maxWidth;
        else
            rc.right = rc.left + maxWidth;
    }
    if (maxHeight > 0 && rc.bottom - rc.top > maxHeight)
    {
        if (m_manualResizeHitTest == HTTOP || m_manualResizeHitTest == HTTOPLEFT || m_manualResizeHitTest == HTTOPRIGHT)
            rc.top = rc.bottom - maxHeight;
        else
            rc.bottom = rc.top + maxHeight;
    }

    m_manualResizeCurrentRect = rc;
    _updateMoveResizeGhostWindow(m_manualResizeCurrentRect);
}

void ZWebWindow2::_endManualResize(bool releaseCaptureFlag)
{
    RECT rc = m_manualResizeCurrentRect;
    HWND captureHwnd = GetCapture();
    if (!m_manualResizeActive)
        return;
    m_manualResizeActive = false;
    m_manualResizeGhostShown = false;
    ZINFO(ZTEXT("R225 endResize"));
    m_manualResizeHitTest = Z_WEB_MOVE_RESIZE_HIT_NONE;
    if (releaseCaptureFlag && (captureHwnd == m_hwnd || captureHwnd == m_moveResizeGhostHwnd))
        ReleaseCapture();

    if (m_moveResizeGhostHwnd && IsWindow(m_moveResizeGhostHwnd))
        ShowWindow(m_moveResizeGhostHwnd, SW_HIDE);
    if (m_hwnd && IsWindow(m_hwnd))
    {
        SetWindowPos(
            m_hwnd,
            NULL,
            rc.left,
            rc.top,
            rc.right - rc.left,
            rc.bottom - rc.top,
            SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
        RedrawWindow(m_hwnd, NULL, NULL, RDW_INVALIDATE | RDW_ERASE | RDW_ALLCHILDREN);
    }
}

void ZWebWindow2::showDevTools(const ZString& inspectorHtmlPath)
{
    if (m_webview)
        m_webview->OpenDevToolsWindow();
}


void ZWebWindow2::_onNavigationStarting(unsigned long long navigationId)
{
    if (m_destroying) return;
    m_documentReady = false;
    m_activeNavigationId = navigationId;
    m_navigationObserved = true;
    wchar_t detail[64] = { 0 };
    _snwprintf_s(detail, _countof(detail), _TRUNCATE, L"sdkNavigationId=%llu", navigationId);
    zperf::mark(L"webview2_navigation_start", detail);
    if (m_navigationStartingCallback) m_navigationStartingCallback();
}

ZString ZWebWindow2::_documentNavigationToken() const
{
    wchar_t token[32] = { 0 };
    _snwprintf_s(token, _countof(token), _TRUNCATE, L"%llu", m_activeNavigationId);
    return ZString(token);
}

bool ZWebWindow2::_acceptsDocumentCommand(const ZString& token) const
{
    return !m_destroying && m_documentReady && m_navigationObserved
        && !token.empty() && token == _documentNavigationToken();
}

void ZWebWindow2::_onDocumentReadyCallback(unsigned long long navigationId)
{
    if (m_destroying || !m_navigationObserved || navigationId != m_activeNavigationId)
    {
        zperf::mark(L"webview2_stale_dcl_ignored");
        return;
    }
    m_documentReady = true;
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) document ready"), m_name.c_str());
    zperf::mark(L"webview2_domcontentloaded");
    runJs(
        ZTEXT("(function(){")
        ZTEXT("try{ if ((!window.native) && window.chrome && chrome.webview && chrome.webview.hostObjects && chrome.webview.hostObjects.sync && chrome.webview.hostObjects.sync.native) window.native = chrome.webview.hostObjects.sync.native; }catch(e){}")
        + ZString(ZTEXT("try{ if (typeof window.__ztNativeDocumentReady === 'function') window.__ztNativeDocumentReady('")) + _documentNavigationToken()
        + ZTEXT("'); }catch(e){ try{ if(window.console&&console.error) console.error(e); }catch(e2){} }")
        + ZTEXT("})();"));
    zperf::mark(L"webview2_on_native_ready_injected");
    _flushPendingScripts();
}

void ZWebWindow2::_onWebMessageReceived(ICoreWebView2WebMessageReceivedEventArgs* args)
{
    if (!args)
        return;

    LPWSTR message = NULL;
    HRESULT hr = args->TryGetWebMessageAsString(&message);
    if (FAILED(hr) || !message)
    {
        ZERROR(ZTEXT("WebView2(%s) TryGetWebMessageAsString failed: 0x%08X"), m_name.c_str(), hr);
        return;
    }

    ZString messageText = message;
    CoTaskMemFree(message);
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) webMessage=%s"), m_name.c_str(), _trimLogText(messageText, 300).c_str());
}

bool ZWebWindow2::_onWindowClosingCallback()
{
    bool shouldCancel = false;
    if (m_closingCallback)
        m_closingCallback(&shouldCancel);

    ZDEBUG_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) closing: %d"), m_name.c_str(), !shouldCancel);
    return !shouldCancel;
}

void ZWebWindow2::_onWindowDestroyCallback()
{
    if (m_destroyNotified)
        return;

    m_destroyNotified = true;
    m_destroying = true;
    m_documentReady = false;
    m_pendingScripts.clear();

    ZDEBUG_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) destroy"), m_name.c_str());

    m_navigationStartingCallback = std::function<void()>();
    if (m_webview)
    {
        if (m_navigationStartingRegistered)
        {
            m_webview->remove_NavigationStarting(m_navigationStartingToken);
            m_navigationStartingRegistered = false;
        }
        m_webview->remove_DocumentTitleChanged(m_titleChangedToken);
        m_webview->remove_WindowCloseRequested(m_windowCloseRequestedToken);
        m_webview->RemoveHostObjectFromScript(L"native");
    }

    m_navigationStartingRegistered = false;
    if (m_webview2)
        m_webview2->remove_DOMContentLoaded(m_domContentLoadedToken);

    if (m_controller)
        m_controller->Close();

    _releaseCom(m_hostObject);
    _releaseCom(m_webview2);
    _releaseCom(m_webview);
    _releaseCom(m_controller3);
    _releaseCom(m_controller2);
    _releaseCom(m_controller);

    if (m_closedCallback)
        m_closedCallback();

    m_hwnd = NULL;
    s_webWindows2.erase(shared_from_this());
}

void ZWebWindow2::_onTitleChangedCallback()
{
    if (!m_webview || !m_hwnd)
        return;

    LPWSTR title = NULL;
    if (SUCCEEDED(m_webview->get_DocumentTitle(&title)) && title)
    {
        SetWindowTextW(m_hwnd, title);
        CoTaskMemFree(title);
    }
}

void ZWebWindow2::_onWindowCloseRequested()
{
    if (m_hwnd)
        PostMessageW(m_hwnd, WM_CLOSE, 0, 0);
}

void ZWebWindow2::_jsCallNativeCallback(ZJsonHandle arguments, ZJsonOwned* result)
{
    if (!m_callNativeCallback)
    {
        ZERROR(ZTEXT("WebView2(%s) native callback missing"), m_name.c_str());
        return;
    }

    ZString name = arguments.stringValue("name");
    ZJsonHandle args = arguments.objectValue("args");
    if (name == ZTEXT("windowCommand"))
    {
        ZString command = args.stringValue("command");
        if ((command == ZTEXT("setShowPolicy") || command == ZTEXT("contentReady") || command == ZTEXT("showLoadError"))
            && !_acceptsDocumentCommand(arguments.stringValue("navigationId")))
        {
            if (result) { result->createObjectIfNull(); result->setBool("ok", false); result->setString("error", ZTEXT("stale or unready document")); }
            zperf::mark(L"native_stale_document_command_rejected");
            return;
        }
    }
    // 通用桥接只记录调用名，不记录可能包含密钥等敏感信息的参数和结果。
    ZINFO_IF(s_webView2TraceLog, ZTEXT("WebView2(%s) _jsCallNativeCallback name=%s"),
        m_name.c_str(),
        name.c_str());
    m_callNativeCallback(name, args, result);
}

bool ZWebWindowCrossThread2::initializeEnvironment(HWND uiThreadMessageWindow)
{
    assert(!s_webThreadId2);
    if (s_webThreadId2)
        return false;

    s_uiThreadMessageWindow2 = uiThreadMessageWindow;
    s_uiThreadId2 = GetCurrentThreadId();
    CreateThread(NULL, 0, &_webThread2, NULL, 0, &s_webThreadId2);

    DWORD timeoutMs = 1000 * 3;
#if defined(_DEBUG)
    timeoutMs = 1000 * 30;
#endif
    WaitForSingleObject(s_webThreadReadyEvent2, timeoutMs);
    return true;
}

bool ZWebWindowCrossThread2::ensureEnvironmentInitialized(HWND uiThreadMessageWindow)
{
    if (s_webThreadId2)
        return true;
    return initializeEnvironment(uiThreadMessageWindow);
}

void ZWebWindowCrossThread2::finalzieEnvironment()
{
    if (s_webThreadMessageWindow2)
        _postAsyncTaskToWebThread2(std::bind(&DestroyWindow, s_webThreadMessageWindow2));
}

ZWebWindowCrossThread2Ptr ZWebWindowCrossThread2::createOne(const ZString& name)
{
    return ZWebWindowCrossThread2Ptr(new ZWebWindowCrossThread2(name), &ZWebWindowCrossThread2::_deleteThis);
}

void ZWebWindowCrossThread2::setBounds(int x, int y, int w, int h)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::setBounds, this, x, y, w, h));
        return;
    }

    if (m_webWindow)
        m_webWindow->setBounds(x, y, w, h);
}

RECT ZWebWindowCrossThread2::bounds() const
{
    if (m_webWindow)
        return m_webWindow->bounds();

    RECT rc = { 0 };
    return rc;
}

void ZWebWindowCrossThread2::moveToCenter()
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::moveToCenter, this));
        return;
    }

    if (m_webWindow)
        m_webWindow->moveToCenter();
}

void ZWebWindowCrossThread2::show(bool b)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::show, this, b));
        return;
    }

    if (m_webWindow)
        m_webWindow->show(b);
}

void ZWebWindowCrossThread2::loadUrl(const ZString& url)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::loadUrl, this, url));
        return;
    }

    if (m_webWindow)
        m_webWindow->loadUrl(url);
}

void ZWebWindowCrossThread2::loadFile(const ZString& path)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::loadFile, this, path));
        return;
    }

    if (m_webWindow)
        m_webWindow->loadFile(path);
}

void ZWebWindowCrossThread2::close()
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::close, this));
        return;
    }

    if (m_webWindow)
        m_webWindow->close();
}

void ZWebWindowCrossThread2::beginManualMove()
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::beginManualMove, this));
        return;
    }

    if (m_webWindow)
        m_webWindow->beginManualMove();
}

void ZWebWindowCrossThread2::beginManualResize(int hitTest)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::beginManualResize, this, hitTest));
        return;
    }

    if (m_webWindow)
        m_webWindow->beginManualResize(hitTest);
}

void ZWebWindowCrossThread2::setMinMaxSize(int minWidth, int minHeight, int maxWidth, int maxHeight)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::setMinMaxSize, this, minWidth, minHeight, maxWidth, maxHeight));
        return;
    }

    if (m_webWindow)
        m_webWindow->setMinMaxSize(minWidth, minHeight, maxWidth, maxHeight);
}

HWND ZWebWindowCrossThread2::nativeWindow() const
{
    return m_webWindow ? m_webWindow->nativeWindow() : NULL;
}

void ZWebWindowCrossThread2::setCallbackDispatchToUiThread(bool dispatchToUiThread)
{
    m_callbackDispatchToUiThread = dispatchToUiThread;
}

static void _closedCallbackDispatch2(const ZWebWindowClosedCallback& callback)
{
    _runSyncTaskInUiThread2(callback);
}

static void _closingCallbackDispatch2(const ZWebWindowClosingCallback& callback, bool* shouldCancel)
{
    _runSyncTaskInUiThread2(std::bind(callback, shouldCancel));
}

static void _jsFunctionCallback2(const ZWebFunctionCallback& callback, ZJsonHandle argument, ZJsonOwned* result)
{
    _runSyncTaskInUiThread2(std::bind(callback, argument, result));
}

static void _nativeCommandCallback2(const ZWebCallNativeCallback& callback, const ZString& name, ZJsonHandle args, ZJsonOwned* result)
{
    _runSyncTaskInUiThread2(std::bind(callback, name, args, result));
}

void ZWebWindowCrossThread2::setClosedCallback(const ZWebWindowClosedCallback& callback)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::setClosedCallback, this, callback));
        return;
    }

    if (m_webWindow)
    {
        ZWebWindowClosedCallback callbackDispatch = m_callbackDispatchToUiThread
            ? std::bind(&_closedCallbackDispatch2, callback)
            : callback;
        m_webWindow->setClosedCallback(callbackDispatch);
    }
}

void ZWebWindowCrossThread2::setClosingCallback(const ZWebWindowClosingCallback& callback)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::setClosingCallback, this, callback));
        return;
    }

    if (m_webWindow)
    {
        ZWebWindowClosingCallback callbackDispatch = m_callbackDispatchToUiThread
            ? std::bind(&_closingCallbackDispatch2, callback, _1)
            : callback;
        m_webWindow->setClosingCallback(callbackDispatch);
    }
}

void ZWebWindowCrossThread2::setJsFunctionCallback(const std::string& name, const ZWebFunctionCallback& callback)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::setJsFunctionCallback, this, name, callback));
        return;
    }

    if (m_webWindow)
    {
        ZWebFunctionCallback callbackDispatch = m_callbackDispatchToUiThread
            ? std::bind(&_jsFunctionCallback2, callback, _1, _2)
            : callback;
        m_webWindow->setJsFunctionCallback(name, callbackDispatch);
    }
}

void ZWebWindowCrossThread2::setNativeCommandCallback(const ZWebCallNativeCallback& callback)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::setNativeCommandCallback, this, callback));
        return;
    }

    if (m_webWindow)
    {
        ZWebCallNativeCallback callbackDispatch = m_callbackDispatchToUiThread
            ? std::bind(&_nativeCommandCallback2, callback, _1, _2, _3)
            : callback;
        m_webWindow->setNativeCommandCallback(callbackDispatch);
    }
}

void ZWebWindowCrossThread2::callJs(const std::string& func, const ZJsonHandle& arguments, ZJsonOwned* result)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::callJs, this, func, arguments, result));
        return;
    }

    if (m_webWindow)
        m_webWindow->callJs(func, arguments, result);
}

void ZWebWindowCrossThread2::runJs(const ZString& code)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::runJs, this, code));
        return;
    }

    if (m_webWindow)
        m_webWindow->runJs(code);
}

void ZWebWindowCrossThread2::repaintIfNeeded()
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::repaintIfNeeded, this));
        return;
    }

    if (m_webWindow)
        m_webWindow->repaintIfNeeded();
}

void ZWebWindowCrossThread2::relayoutIfNeeded()
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::relayoutIfNeeded, this));
        return;
    }

    if (m_webWindow)
        m_webWindow->relayoutIfNeeded();
}

void ZWebWindowCrossThread2::showDevTools(const ZString& inspectorHtmlPath)
{
    if (!m_webWindow || !_isWebThread2())
    {
        _postAsyncTaskToWebThread2(std::bind(&ZWebWindowCrossThread2::showDevTools, this, inspectorHtmlPath));
        return;
    }

    if (m_webWindow)
        m_webWindow->showDevTools(inspectorHtmlPath);
}

ZWebWindowCrossThread2::ZWebWindowCrossThread2(const ZString& name)
    : m_webWindow(NULL)
    , m_callbackDispatchToUiThread(true)
{
    if (_isWebThread2())
        _createWebWindow(name);
    else
        _runSyncTaskInWebThread2(std::bind(&ZWebWindowCrossThread2::_createWebWindow, this, name));
}

ZWebWindowCrossThread2::~ZWebWindowCrossThread2()
{
}

void ZWebWindowCrossThread2::_deleteThis(ZWebWindowCrossThread2* p)
{
    delete p;
}

void ZWebWindowCrossThread2::_createWebWindow(const ZString& name)
{
    m_webWindow = ZWebWindow2::createOne(name);
}
