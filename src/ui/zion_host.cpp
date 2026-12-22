#include "zion_host.h"
#include "app_config.h"
#include "log_service.h"
#include "perf_trace.h"
#include <zionjs.h>
#include <commctrl.h>
#include <algorithm>

struct ZionHost::State {
    ZionJSWindow* window = nullptr;
    HWND hwnd = nullptr;
    Dispatch dispatch;
    std::function<void()> close;
    std::string reply;
    bool ready = false, busy = false, firstShow = true;

    static LRESULT CALLBACK proc(HWND h, UINT msg, WPARAM wp, LPARAM lp, UINT_PTR, DWORD_PTR context) {
        auto& self = *reinterpret_cast<State*>(context);
        if (msg == WM_CLOSE) {
            if (!self.busy) self.close();
            return 0;
        }
        return DefSubclassProc(h,msg,wp,lp);
    }

    static const char* __cdecl call(ZionJSWindow*, const char* method, const char* json, void* context) {
        auto& self = *static_cast<State*>(context);
        if (self.busy) return nullptr;
        self.busy = true;
        struct Reset { bool& busy; ~Reset() { busy = false; } } reset{self.busy};
        ZJsonOwned args, result;
        args.fromStringUtf8(json);
        if (!args.isObject()) return nullptr;
        auto name = zbase_utils::codePageToWstring(method, CP_UTF8);
        if (name == L"appReady") {
            self.ready = true;
            ZINFO(L"ZionJS application ready");
            return "{}";
        }
        if (name == L"probeResult" && zperf::enabled()) {
            ZINFO(L"WKE controls=%s",args.stringValue("controls").c_str());
            ZINFO(L"Probe ok=1 result=%s",args.stringValue("result").c_str());
            return "{}";
        }
        if (!self.dispatch(name,args,&result) && !result.isObject())
            result.createObjectIfNull().setBool("ok",false);
        self.reply = result.createObjectIfNull().toStringUtf8();
        return self.reply.c_str();
    }

    static void __cdecl log(int level,const char*,int,const char* message,void*) {
        auto text = zbase_utils::codePageToWstring(message,CP_UTF8);
        if (level >= ZIONJS_LOG_ERROR) ZERROR(L"ZionJS %s",text.c_str());
        else if (level == ZIONJS_LOG_WARNING) ZWARN(L"ZionJS %s",text.c_str());
        else ZINFO(L"ZionJS %s",text.c_str());
    }
};

ZionHost::ZionHost() : s(new State) {}
ZionHost::~ZionHost() {
    if (s->hwnd) RemoveWindowSubclass(s->hwnd,State::proc,1);
    if (s->window) zionjsDestroyWindow(s->window);
    zionjsSetLogOptions(nullptr);
}

bool ZionHost::create(Dispatch dispatch, std::function<void()> close) {
    s->dispatch = std::move(dispatch);
    s->close = std::move(close);
    ZionJSLogOptions logs{ZIONJS_LOG_INFO,State::log,nullptr};
    if (zionjsGetVersion()!=ZIONJS_ABI_VERSION || !zionjsSetLogOptions(&logs)) return false;
    ZionJSWindowOptions options{sizeof(ZionJSWindowOptions),"ui/app.xml",State::call,s.get(),nullptr};
    s->window = zionjsCreateWindow(&options);
    if (!s->window) {
        ZERROR(L"ZionJS create failed: %hs",zionjsGetLastError());
        return false;
    }
    s->hwnd = static_cast<HWND>(zionjsGetHwnd(s->window));
    if (!s->hwnd || !SetWindowSubclass(s->hwnd,State::proc,1,reinterpret_cast<DWORD_PTR>(s.get()))) return false;
    auto cfg = TrayConfig::instance();
    int x = cfg->mainWindowX(), y = cfg->mainWindowY();
    RECT initial{};
    GetWindowRect(s->hwnd,&initial);
    int w = std::max(int(initial.right-initial.left),cfg->mainWindowWidth());
    int h = std::max(int(initial.bottom-initial.top),cfg->mainWindowHeight());
    RECT bounds{x,y,x+w,y+h};
    if ((x == -1 && y == -1) || !MonitorFromRect(&bounds,MONITOR_DEFAULTTONULL)) {
        x = (GetSystemMetrics(SM_CXSCREEN)-w)/2;
        y = (GetSystemMetrics(SM_CYSCREEN)-h)/2;
    }
    SetWindowPos(s->hwnd,nullptr,x,y,w,h,SWP_NOACTIVATE|SWP_NOZORDER);
    ZINFO(L"ZionJS app.xml cache=%hs file=app.html",zionjsGetCacheState(s->window));
    return true;
}

HWND ZionHost::hwnd() const { return s->hwnd; }
bool ZionHost::ready() const { return s->ready; }
bool ZionHost::busy() const { return s->busy; }
void ZionHost::show(bool visible) {
    if (!visible) ShowWindow(hwnd(),SW_HIDE);
    else if (!zionjsShowWindow(s->window)) ZERROR(L"ZionJS show failed: %hs",zionjsGetLastError());
    else if (s->firstShow) {
        s->firstShow = false;
        if (zionjsIsDevToolsEnabled() && !zionjsOpenDevTools(s->window))
            ZWARN(L"ZionJS inspector could not open: %hs",zionjsGetLastError());
    }
}
void ZionHost::push(const char* name, const std::string& json) {
    if (!zionjsPostToWeb(s->window,name,json.c_str()))
        ZWARN(L"ZionJS post %hs failed: %hs",name,zionjsGetLastError());
}
void ZionHost::probe() { if (zperf::enabled()) push("probe","{}"); }
