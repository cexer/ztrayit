def adapt(template, methods, method, root):
    template=template.replace('#define ZINFO(...)', '#define ZINFO_IF(...) ((void)0)\n#define TRUE 1\n#define ZINFO(...)')
    template=template.replace('bool IsWindow(HWND h)', 'void InvalidateRect(HWND,void*,int){}\nint ShowWindow(HWND,int){return 0;}\nconst int SW_HIDE=0;\nbool IsWindow(HWND h)')
    template=template.replace('    int intValue(', '    ZJsonHandle objectValue(const char*)const{return *this;}\n    int intValue(')
    template=template.replace('    bool tracksDocumentNavigation()', '    bool ready=true;int hidden=0;ZString error;\n    bool isDocumentReady()const{return ready;}\n    void hideHostForNavigation(){hidden++;}\n    void setErrorShell(const ZString& s){error=s;}\n    bool tracksDocumentNavigation()')
    template=template.replace('    void _invalidateBootstrapStrings();', '    void _onNavigationStarting();void processPendingShow();\n    void _invalidateBootstrapStrings();')
    template=template.replace('struct ZWebWindow2 {static void finalzieEnvironment(){}};', r'''struct ZWebWindow2 {
        static void finalzieEnvironment(){}
        bool m_destroying=false,m_documentReady=false,m_navigationObserved=false;
        unsigned long long m_activeNavigationId=0; HWND m_hwnd=1;
        bool m_errorShellEnabled=false,m_waitBgEnabled=false,m_waitShellEnabled=true; int m_waitBkColor=123;
        ZString m_errorShellText;std::function<void()> m_navigationStartingCallback;
        std::function<void(const ZString&,ZJsonHandle,ZJsonOwned*)> m_callNativeCallback;
        std::vector<ZString> injected;int flushes=0;
        void runJs(const ZString& s){injected.push_back(s);}void _flushPendingScripts(){flushes++;}
        void _onNavigationStarting(unsigned long long);void _onDocumentReadyCallback(unsigned long long);
        ZString _documentNavigationToken()const;bool _acceptsDocumentCommand(const ZString&)const;
        void _jsCallNativeCallback(ZJsonHandle,ZJsonOwned*);void setErrorShell(const ZString&);void hideHostForNavigation();
    };''')
    template=template.replace('bool IsWindow(HWND h)', 'static int postedMessages=0;const unsigned WM_APP=0x8000;bool PostMessageW(HWND,unsigned,int,int){postedMessages++;return true;}\nbool IsWindow(HWND h)')
    template=template.replace('struct TrayItApp {', 'struct TrayItApp { HWND hwndMessage()const{return 99;}')
    template=template.replace('void _scheduleShowRedeem(){schedules++;}', 'void _scheduleShowRedeem();')
    template=template.replace('int scheduled=u.schedules', 'int scheduled=postedMessages').replace('u.schedules==scheduled', 'postedMessages==scheduled')
    window_source=(root/'src/ui/web_window.cpp').read_text(encoding='utf-8-sig')
    for signature in ['void ZWebWindow2::_onNavigationStarting(', 'void ZWebWindow2::_onDocumentReadyCallback(', 'ZString ZWebWindow2::_documentNavigationToken()', 'bool ZWebWindow2::_acceptsDocumentCommand(', 'void ZWebWindow2::_jsCallNativeCallback(', 'void ZWebWindow2::setErrorShell(', 'void ZWebWindow2::hideHostForNavigation()']:
        methods.append(method(window_source,signature))
    methods.append(method((root/'src/ui/web_ui.cpp').read_text(encoding='utf-8-sig'),'void WebUi::_scheduleShowRedeem()'))
    ui=(root/'src/ui/web_ui.cpp').read_text(encoding='utf-8-sig')
    app=(root/'src/app/trayit_app.cpp').read_text(encoding='utf-8-sig')
    for signature in ('void WebUi::_beginHiddenRender()', 'void WebUi::_closeMainWindow()'):
        methods.append(method(ui,signature))
    for signature in ('void TrayItApp::showMainWindow(', 'bool TrayItApp::mainWindowVisible() const'):
        methods.append(method(app,signature))
    methods.append(method(app,'void TrayItApp::_onTrayEvent(').split('    std::vector<HWND> hwnds')[0]+'}')
    methods.append(method(app,'void TrayItApp::_onTrayMenuCommand(').split('    case IDM_EXIT:')[0]+'}}')
    assert '_closeMainWindow();' in method(ui,'bool WebUi::initialize(')
    assert 'else if (command == ZTEXT("close"))\n            _closeMainWindow();' in ui
    cases=(root/'tests/navigation-fixed-cases.cpp').read_text(encoding='utf-8')
    return template.replace('    std::cout<<"P0_BOUNDARY_OFFLINE_PASS cases="',cases+'\n    std::cout<<"NAVIGATION_FIXED_OFFLINE_PASS cases="')