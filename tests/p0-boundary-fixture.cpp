// Offline dependency fixture only. Production methods are inserted verbatim by the runner.
// No Win32/COM, XML/config persistence, real HWND, browser or screen APIs are linked.
#include <string>
#include <map>
#include <vector>
#include <memory>
#include <functional>
#include <algorithm>
#include <iostream>
#include <stdexcept>
#include <cwchar>
#include <cstdint>
#define ZTEXT(x) L##x
#define ZINFO(...) ((void)0)
#define ZERROR(...) ((void)0)
#define ZWARN(...) ((void)0)
#define ZTRACE(...) ((void)0)
using ZString=std::wstring;
using DWORD=unsigned long;
using HWND=intptr_t;
using HANDLE=intptr_t;
const HANDLE INVALID_HANDLE_VALUE=-1;
const int GENERIC_WRITE=1,CREATE_ALWAYS=2,FILE_ATTRIBUTE_NORMAL=0;
static ZString gateMode;
static bool dedup=true, captureFail=false;
DWORD GetEnvironmentVariableW(const wchar_t* key,wchar_t* out,DWORD size) {
    if (ZString(key)==L"ZTRAYIT_TEST_SHOW_CAPTURE_GATE") {
        if (gateMode.size() < size) wcscpy_s(out,size,gateMode.c_str());
        return (DWORD)gateMode.size();
    }
    bool one=std::wstring(key)==L"ZTRAYIT_P0_DEDUP" ? dedup : (std::wstring(key)==L"ZTRAYIT_TEST_CAPTURE_FAIL" && captureFail);
    if(!one){if(size)out[0]=0;return 0;} if(size>1){out[0]=L'1';out[1]=0;} return 1;
}
bool IsWindowVisible(HWND h){return h!=0;}
bool IsWindow(HWND h){return h!=0;}
HANDLE CreateFileW(const wchar_t*,int,int,void*,int,int,void*){return INVALID_HANDLE_VALUE;}
bool WriteFile(HANDLE,const void*,DWORD,DWORD*,void*){return false;}
bool CloseHandle(HANDLE){return true;}
namespace zperf {static std::vector<std::wstring> marks; void mark(const wchar_t* name,const wchar_t* =L""){marks.push_back(name);} }
struct ZJsonOwned;
struct ZJsonHandle {
    std::map<std::string,std::wstring> strings;
    std::map<std::string,int> ints;
    ZString stringValue(const char* key)const{auto i=strings.find(key);return i==strings.end()?L"":i->second;}
    int intValue(const char* key,int fallback=0)const{auto i=ints.find(key);return i==ints.end()?fallback:i->second;}
};
struct ZJsonOwned:ZJsonHandle {
    std::map<std::string,bool> bools;
    ZJsonOwned(){} ZJsonOwned(std::nullptr_t){}
    ZJsonOwned& createObjectIfNull(){return *this;}
    void setBool(const char* k,bool v){bools[k]=v;}
    void setInt(const char* k,int v){ints[k]=v;}
    void setString(const char* k,const ZString& v){strings[k]=v;}
    void setString(const wchar_t*,const ZString&){}
    void setField(const char*,ZJsonOwned){}
    ZJsonOwned detach(){return *this;}
    std::string toStringUtf8()const{return "{}";}
    void fromStringUtf8(const std::string&){}
};
struct ZLangService {
    ZString lang=L"zh-CN";
    std::map<ZString,ZString> dict{{L"label",L"\u4e00"}};
    static ZLangService* instance(){static ZLangService s;return &s;}
    ZString currentLanguage()const{return lang;}
    void dumpStrings(std::map<ZString,ZString>* out)const{*out=dict;}
    bool setLanguage(const ZString& v){lang=v;dict[L"label"]=(v==L"en"?L"English":L"\u4e00");return true;}
    void removeChangeListener(long){}
};
struct TrayConfig {
    ZString lang=L"zh-CN";int saves=0;
    static TrayConfig* instance(){static TrayConfig c;return &c;}
    ZString language()const{return lang;}
    void setLanguage(const ZString& l){lang=l;}
    void save(){saves++;}
    int mainWindowX()const{return 0;} int mainWindowY()const{return 0;}
    int mainWindowWidth()const{return 891;} int mainWindowHeight()const{return 661;}
};
struct WebUi;
struct TrayIconManager { enum TrayEvent{TRAY_EVENT_CLICK,TRAY_EVENT_DOUBLE_CLICK,TRAY_EVENT_RIGHT_CLICK}; };
struct TrayItApp {
    bool leaving=false,m_mainWindowVisible=true,parked=false;
    HWND m_pendingFgHwnd=0,m_hwndMessage=1;
    WebUi* m_webUi=nullptr;
    int redeemed=0,menus=0;
    enum { IDM_OPTIONS=200 };
    bool exiting()const{return leaving;}
    void onWebUiShowRedeemed(){redeemed++;parked=false;}
    void onMainWindowHiddenToTray(){parked=true;}
    void _showTrayMenu(const ZString&){menus++;}
    void _onTrayEvent(const ZString&,TrayIconManager::TrayEvent);
    void _onTrayMenuCommand(int);
    void showMainWindow(bool);bool mainWindowVisible()const;
};
void KillTimer(HWND,int){}
using ZWebWindowClosingCallback=std::function<void(bool*)>;
struct FakeWindow {
    bool tracks=true,jsOk=true,closed=false;int shown=0,errorShown=0,captures=0,langCalls=0,reflows=0;
    std::function<void()> navigation,closeProbe,onLanguage,onReflow,onCapture;
    bool tracksDocumentNavigation()const{return tracks;}
    HWND nativeWindow()const{return closed?0:1;}
    void setNavigationStartingCallback(std::function<void()> f){navigation=f;}
    void setClosingCallback(ZWebWindowClosingCallback){}
    void close(){if(closeProbe)closeProbe();closed=true;}
    bool callJs(const std::string& fn,ZJsonOwned,ZJsonOwned*){
        if(fn=="onLangChanged"){langCalls++;if(onLanguage)onLanguage();}
        if(fn=="__reflow"){reflows++;if(onReflow)onReflow();}
        return jsOk;
    }
    bool capturePreviewBytes(std::vector<unsigned char>* png){captures++;if(!controller)throw std::runtime_error("capture while controller hidden");if(onCapture)onCapture();if(!captureOk)return false;png->push_back(1);return true;}
    void show(bool v){controller=v;if(v)shown++;}
    void showErrorShell(bool){errorShown++;}
    bool controller=false,captureOk=true;
    void setHiddenRender(bool v){controller=v;}
    void setBounds(int,int,int,int){}
    void moveToCenter(){}
};
using ZWebWindow2Ptr=std::shared_ptr<FakeWindow>;
struct ZWebWindow2 {static void finalzieEnvironment(){}};
struct FakeWke {
    int shows=0, hides=0;
    void push(const char*,const std::string&) {}
    void show(bool visible) { if (visible) ++shows; else ++hides; }
    bool ready() const { return true; }
};
struct WebUi {
    bool useWke=false;
    std::unique_ptr<FakeWke> m_wke;
    void pushWindowsChanged() {}
    enum {SHOW_POLICY_PENDING,SHOW_POLICY_STARTUP,SHOW_POLICY_FULLLOADED,SHOW_POLICY_ERROR};
    TrayItApp app;
    WebUi(){app.m_webUi=this;}
    bool isWindowShown()const{return m_visible && m_showRedeemed;}
    bool isVisible()const{return m_visible;}
    HWND nativeHwnd()const{return m_window->nativeWindow();}
    ZString targetPage;
    void showPage(const ZString& page){targetPage=page;}
    TrayItApp* m_app=&app;
    ZWebWindow2Ptr m_window=std::make_shared<FakeWindow>();
    bool m_visible=true,m_inNativeCommand=false,m_showRedeemed=false,m_showRedeemPosted=false,m_showRedeemInFlight=false,m_hiddenRenderStarted=false,m_showTimeoutActive=false,m_shuttingDown=false;
    long m_langListenerHandle=0;int m_showPolicy=SHOW_POLICY_FULLLOADED;unsigned m_showPolicyId=1;
    bool m_contentReady=false,m_documentShown=false,m_redeemCancelled=false;
    ZString m_showLoadError,m_captureGate=L"none",m_bootLang;
    std::map<ZString,ZString> m_bootStrings;
    unsigned m_bootPolicyId=0;bool m_bootCandidate=false,m_bootConfirmed=false,m_bootConsumed=false;
    std::vector<std::pair<std::string,std::string>> m_pendingJsCalls;
    int schedules=0,styleCalls=0;std::function<void()> onStyle;
    void _invalidateBootstrapStrings();bool _consumeBootstrapStrings();
    void pushStrings(bool force=false);void _pushToJs(const char*,ZJsonOwned*);void _flushPendingJsCalls();
    bool _cmdWindowCommand(ZJsonHandle,ZJsonOwned*);bool _cmdSetLanguage(ZJsonHandle,ZJsonOwned*);
    void _redeemShow(bool);void show(bool);void shutdown();const wchar_t* _showPolicyName()const;
    bool isShowDeferred()const{return m_visible&&!m_showRedeemed;}
    void _scheduleShowRedeem(){schedules++;}
    void _cancelShowTimeout(){m_showTimeoutActive=false;}
    void _startShowTimeout(){m_showTimeoutActive=true;}
    void _beginHiddenRender();void _closeMainWindow();
    void _applyFramelessStyle(){styleCalls++;if(onStyle)onStyle();}
    void _applyTaskbarIcon(){}
    void _showNativeErrorShell(const ZString&){}
    void captureBoundsIfVisible(){}
    void bootstrapCandidate(){
        _invalidateBootstrapStrings();
        auto* lang=ZLangService::instance();std::map<ZString,ZString> all;lang->dumpStrings(&all);
        /* CANDIDATE */
    }
    void wireNavigation(){/* NAVIGATION */}
};
/* PRODUCTION_METHODS */
static int count(const wchar_t* name){return (int)std::count(zperf::marks.begin(),zperf::marks.end(),name);}
static ZJsonOwned command(WebUi& u,const wchar_t* name,int id=1,const wchar_t* policy=L"fullloaded"){
    ZJsonHandle args;args.strings["command"]=name;args.strings["showat"]=policy;args.ints["policyId"]=id;
    ZJsonOwned result;u._cmdWindowCommand(args,&result);return result;
}
static void candidateReady(WebUi& u){u.bootstrapCandidate();command(u,L"contentReady",u.m_showPolicyId);}
static void require(bool pass,const char* why){if(!pass)throw std::runtime_error(why);}
static int passed=0;
static void test(const char* name,const std::function<void()>& run){
    gateMode.clear();dedup=true;captureFail=false;zperf::marks.clear();ZLangService::instance()->lang=L"zh-CN";
    ZLangService::instance()->dict={{L"label",L"\u4e00"}};
    run();passed++;std::cout<<"PASS "<<name<<"\n";
}
int main(){try{
    test("baseline_once",[]{WebUi u;candidateReady(u);u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==1&&u.m_window->langCalls==0&&u.m_window->shown==1,"first redeem must skip once and show");u.show(false);u.show(true);require(count(L"show_gate_pushstrings_skip")==1&&u.m_window->langCalls==1,"second show must use ordinary push");});
    test("setLanguage_command_control_flow_mock_service",[]{WebUi u;candidateReady(u);ZJsonHandle args;args.strings["language"]=L"en";ZJsonOwned result;require(u._cmdSetLanguage(args,&result),"setLanguage must succeed in fixture");require(ZLangService::instance()->lang==L"en"&&!u.m_bootCandidate&&!u.m_bootConfirmed&&u.m_window->langCalls==1,"actual command must invalidate and push");u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"language switch must not skip");});
    test("language_changed_without_listener",[]{WebUi u;candidateReady(u);ZLangService::instance()->lang=L"en";u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0&&u.m_window->langCalls==1,"different language with identical dictionary must not skip");});
    test("ordinary_push_success_never_confirms",[]{WebUi u;candidateReady(u);u.pushStrings();command(u,L"contentReady");require(!u.m_bootCandidate&&!u.m_bootConfirmed&&count(L"native_p0_boot_confirmed")==1,"successful ordinary push plus duplicate ready must not reconfirm");u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"successful ordinary push must not enable skip");});
    test("same_language_high_unicode_change",[]{WebUi u;candidateReady(u);ZLangService::instance()->dict[L"label"]=L"\u4f00";u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0&&u.m_window->langCalls==1,"same low byte Unicode change must not compare equal");});
    test("dictionary_key_removed",[]{WebUi u;candidateReady(u);ZLangService::instance()->dict.clear();u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"dictionary size/content change must not skip");});
    test("force_even_hidden",[]{WebUi u;candidateReady(u);u.m_visible=false;u.pushStrings(true);require(u.m_window->langCalls==1&&!u.m_bootCandidate&&!u.m_bootConfirmed,"force must keep original hidden push");u.show(true);require(count(L"show_gate_pushstrings_skip")==0,"force must not backfill confirmation");});
    test("ordinary_push_sync_failure",[]{WebUi u;candidateReady(u);u.m_window->jsOk=false;u.pushStrings();require(!u.m_bootCandidate&&!u.m_bootConfirmed,"failed callJs must not confirm");u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"ordinary failed push must not create skip");});
    test("ordinary_push_queue_then_flush",[]{WebUi u;candidateReady(u);u.m_inNativeCommand=true;u.pushStrings();require(u.m_pendingJsCalls.size()==1&&!u.m_bootConfirmed&&!u.m_bootCandidate,"queued ordinary push must invalidate");u.m_inNativeCommand=false;u._flushPendingJsCalls();require(u.m_pendingJsCalls.empty()&&!u.m_bootConfirmed,"flush must not backfill confirmation");u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"queue/flush must not enable skip");});
    test("duplicate_ready_and_same_policy",[]{WebUi u;candidateReady(u);unsigned id=u.m_showPolicyId;int scheduled=u.schedules;auto r=command(u,L"contentReady",id);command(u,L"setShowPolicy",id);require(r.bools["duplicate"]&&u.m_showPolicyId==id&&u.schedules==scheduled&&count(L"native_p0_boot_confirmed")==1,"repeat ready/policy must be idempotent");u._redeemShow(false);command(u,L"contentReady",id);require(count(L"show_gate_pushstrings_skip")==1&&count(L"native_p0_boot_confirmed")==1,"repeat ready cannot restore consumed candidate");});
    test("policy_change_and_stale_ready",[]{WebUi u;candidateReady(u);command(u,L"setShowPolicy",1,L"startup");command(u,L"setShowPolicy",1,L"fullloaded");auto r=command(u,L"contentReady",1);require(!r.bools["ok"]&&!u.m_bootCandidate&&!u.m_contentReady,"stale policy ready must reject");command(u,L"contentReady",u.m_showPolicyId);u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"new policy without bootstrap cannot skip");});
    test("navigation_before_ready",[]{WebUi u;u.wireNavigation();u.bootstrapCandidate();u.m_window->navigation();command(u,L"contentReady");u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"navigated candidate must not confirm");});
    test("navigation_after_ready_conservative_reload",[]{WebUi u;u.wireNavigation();candidateReady(u);u.m_window->navigation();u.bootstrapCandidate();command(u,L"contentReady");u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"reload cannot reuse old confirmed snapshot");});
    test("untracked_navigation_disables_candidate",[]{WebUi u;u.m_window->tracks=false;candidateReady(u);u._redeemShow(false);require(count(L"show_gate_pushstrings_skip")==0,"failed navigation registration must fail closed");});
    test("cancel_during_style",[]{WebUi u;candidateReady(u);auto window=u.m_window;u.onStyle=[&]{u.show(false);};u._redeemShow(false);require(!window->shown&&!window->captures&&!u.m_showRedeemInFlight&&count(L"show_gate_pushstrings_skip")==0,"cancel after style must stop before skip/capture");});
    test("cancel_after_skip_during_reflow",[]{WebUi u;candidateReady(u);auto window=u.m_window;window->onReflow=[&]{u.show(false);};u._redeemShow(false);require(!window->shown&&!window->captures&&!u.m_showRedeemInFlight,"cancel after skip must not reveal");window->onReflow={};u.show(true);require(count(L"show_gate_pushstrings_skip")==1&&window->langCalls==1,"retry after cancel must not consume twice");});
    test("cancel_during_capture",[]{WebUi u;candidateReady(u);auto w=u.m_window;w->onCapture=[&]{u.show(false);};u._redeemShow(false);require(!w->shown&&u.m_captureGate==L"aborted"&&!u.m_showRedeemInFlight,"capture reentry cancel must not show");});
    test("policy_change_during_capture",[]{WebUi u;candidateReady(u);auto w=u.m_window;w->onCapture=[&]{command(u,L"setShowPolicy",1,L"startup");};u._redeemShow(false);require(!w->shown&&u.m_captureGate==L"aborted"&&!u.m_showRedeemInFlight,"old policy cannot reveal after capture");});
    test("load_error_during_capture",[]{WebUi u;candidateReady(u);auto w=u.m_window;w->onCapture=[&]{command(u,L"showLoadError");};u._redeemShow(false);require(!w->shown&&u.m_captureGate==L"load-error"&&!u.m_showRedeemInFlight,"error during capture must abort old redeem");w->onCapture={};u._redeemShow(false);require(w->errorShown==1&&!w->shown,"error re-redeem must select error shell");});
    test("exit_intent_during_capture",[]{WebUi u;candidateReady(u);auto w=u.m_window;w->onCapture=[&]{u.app.leaving=true;};u._redeemShow(false);require(!w->shown&&!w->errorShown&&!u.m_showRedeemInFlight,"exit intent during capture must not reveal or reschedule");});
    test("explicit_load_error",[]{WebUi u;candidateReady(u);command(u,L"showLoadError");u._redeemShow(false);require(u.m_window->errorShown==1&&!u.m_window->shown&&!u.m_window->captures&&count(L"show_gate_pushstrings_skip")==0,"load error must use native error shell");});
    test("capture_failure_after_skip",[]{WebUi u;candidateReady(u);captureFail=true;u._redeemShow(false);require(u.m_window->errorShown==1&&!u.m_window->shown&&u.m_bootConsumed&&u.m_captureGate==L"fail","capture failure must not bypass error shell");});
    test("shutdown_before_redeem",[]{WebUi u;u.wireNavigation();candidateReady(u);auto w=u.m_window;w->closeProbe=[&]{require(!w->navigation,"shutdown must clear captured-this callback before close");};u.shutdown();u._redeemShow(false);require(u.m_shuttingDown&&!u.m_window&&w->closed&&!w->shown&&count(L"show_gate_pushstrings_skip")==0,"shutdown prevents redeem");});
    test("shutdown_during_reflow",[]{WebUi u;u.wireNavigation();candidateReady(u);auto w=u.m_window;w->onReflow=[&]{u.shutdown();};u._redeemShow(false);require(!w->shown&&!w->captures&&!u.m_showRedeemInFlight,"in-flight shutdown must abort guarded redeem");});
    std::cout<<"P0_BOUNDARY_OFFLINE_PASS cases="<<passed<<"\n";return 0;
}catch(const std::exception& e){std::cerr<<"FAIL "<<e.what()<<"\n";return 1;}}
