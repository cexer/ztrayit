    test("fixed_initial_navigation_and_ready_gate",[]{WebUi u;u.wireNavigation();u.m_visible=false;u.m_showPolicy=WebUi::SHOW_POLICY_PENDING;u.m_showPolicyId=0;u.m_window->ready=false;u.m_window->navigation();require(u.m_showPolicyId==1&&!u.m_contentReady&&!u.m_showRedeemed&&!u.m_showRedeemPosted,"initial nav hidden intent");require(!command(u,L"setShowPolicy").bools["ok"]&&!command(u,L"showLoadError").bools["ok"],"pre DCL commands blocked");u.m_window->ready=true;command(u,L"setShowPolicy");require(u.m_showPolicyId==2,"new returned policy");});
    test("fixed_old_ready_after_navigation",[]{WebUi u;u.wireNavigation();candidateReady(u);unsigned old=u.m_showPolicyId;u.m_window->ready=false;u.m_window->navigation();require(!command(u,L"contentReady",old).bools["ok"],"old ready pending reject");u.m_window->ready=true;command(u,L"setShowPolicy");require(!command(u,L"contentReady",old).bools["ok"],"old ready reject after declaration");});
    test("fixed_pending_prep_repost_after_inflight",[]{WebUi u;u.wireNavigation();candidateReady(u);auto w=u.m_window;w->onCapture=[&]{w->ready=false;w->navigation();u.processPendingShow();};u._redeemShow(false);require(!w->shown&&!u.m_showRedeemInFlight&&u.m_showRedeemPosted,"old capture abort and pending repost");u.processPendingShow();require(u.m_hiddenRenderStarted&&u.m_showTimeoutActive&&!w->shown,"pending only prepares");});
    test("fixed_cancel_no_resurrection",[]{WebUi u;u.wireNavigation();candidateReady(u);auto w=u.m_window;w->ready=false;w->navigation();u.show(false);u.processPendingShow();require(!u.m_visible&&!u.m_hiddenRenderStarted&&!u.m_showTimeoutActive&&!w->shown,"cancel respected");});
    test("fixed_shown_navigation",[]{WebUi u;u.wireNavigation();candidateReady(u);u._redeemShow(false);auto w=u.m_window;w->ready=false;w->navigation();require(u.m_visible&&!u.m_showRedeemed&&!u.m_contentReady&&w->hidden==1&&u.m_bootConsumed,"hide preserve intent and consumption");});
    test("sdk_dcl_late_context",[]{ZWebWindow2 w;int calls=0;w.m_callNativeCallback=[&](const ZString&,ZJsonHandle,ZJsonOwned*){calls++;};w._onNavigationStarting(41);w._onDocumentReadyCallback(40);require(!w.m_documentReady&&w.injected.empty(),"old DCL ignored");w._onDocumentReadyCallback(41);require(w.m_documentReady&&w._acceptsDocumentCommand(L"41"),"current DCL ready");w._onNavigationStarting(42);require(!w.m_documentReady&&!w._acceptsDocumentCommand(L"41"),"Starting actually clears ready");w._onDocumentReadyCallback(41);require(!w.m_documentReady,"late DCL rejected");w._onDocumentReadyCallback(42);for(auto command:{L"setShowPolicy",L"showLoadError",L"contentReady"}){ZJsonHandle args;args.strings["name"]=L"windowCommand";args.strings["command"]=command;args.strings["navigationId"]=L"41";ZJsonOwned result;int prior=calls;w._jsCallNativeCallback(args,&result);require(!result.bools["ok"]&&calls==prior,"late old context blocked after new DCL");args.strings["navigationId"]=L"42";w._jsCallNativeCallback(args,&result);}require(calls==3,"current only forwarded");});
    test("sdk_redirect_shutdown_background",[]{ZWebWindow2 w;w._onNavigationStarting(7);w._onNavigationStarting(7);w._onDocumentReadyCallback(7);require(w.m_documentReady,"redirect SDK id");w.setErrorShell(L"error");w.setErrorShell(L"");require(!w.m_errorShellEnabled&&!w.m_waitBgEnabled&&w.m_waitShellEnabled&&w.m_waitBkColor==123,"normal bg preserved");w.m_destroying=true;w._onNavigationStarting(8);w._onDocumentReadyCallback(7);require(!w._acceptsDocumentCommand(L"7"),"destroyed blocked");});
    test("gate_invalid_defaults_to_capture",[]{
        for(auto v:{L"",L"on",L"OFF",L"off!",L"0"}) {
            gateMode=v; WebUi u; candidateReady(u); u._redeemShow(false);
            require(u.m_window->captures==1 && u.m_captureGate==L"ok","default capture required");
        }
    });
    test("gate_explicit_off",[]{
        gateMode=L"off"; WebUi u; candidateReady(u); u._redeemShow(false);
        require(!u.m_window->captures && u.m_window->shown==1 && u.m_window->reflows==1
            && u.m_captureGate==L"bypassed-experiment" && !count(L"show_gate_capture_end"),"off must not fake capture");
    });
    test("gate_off_cancel",[]{
        gateMode=L"off"; WebUi u; candidateReady(u);
        u.m_window->onReflow=[&]{u.show(false);}; u._redeemShow(false);
        require(!u.m_window->shown && !u.m_showRedeemInFlight,"cancel before bypass");
    });
    test("gate_off_startup",[]{
        gateMode=L"off"; WebUi u; command(u,L"setShowPolicy",1,L"startup");u.processPendingShow();
        require(u.m_window->shown && u.m_captureGate==L"none" && !count(L"show_gate_capture_bypassed"),"startup unchanged");
    });

    test("tray_self_click_menu_and_rapid_restore",[]{
        WebUi u; candidateReady(u); u._redeemShow(false); auto w=u.m_window;
        require(u.m_documentShown && w->captures==1,"initial capture");
        w->captureOk=false;
        for(int i=0;i<8;i++){
            u._closeMainWindow();
            require(u.app.parked && !u.isWindowShown() && !w->controller,"close must park");
            if(i==1){
                u.app._onTrayEvent(L"self",TrayIconManager::TRAY_EVENT_RIGHT_CLICK);
                u.app._onTrayMenuCommand(TrayItApp::IDM_OPTIONS);
                require(u.app.menus==1 && u.targetPage==L"options","menu options");
            }else u.app._onTrayEvent(L"self",TrayIconManager::TRAY_EVENT_CLICK);
            require(u.isWindowShown() && !u.app.parked && w->controller && w->captures==1 && !w->errorShown,"restore without capture");
        }
        require(w->langCalls==8 && w->reflows==9,"restore sync");
    });
    test("wke_self_tray_reopen_and_repeat",[]{
        WebUi u; u.useWke=true; u.m_wke.reset(new FakeWke);
        u.show(false);
        for (auto event: {TrayIconManager::TRAY_EVENT_CLICK, TrayIconManager::TRAY_EVENT_CLICK,
                          TrayIconManager::TRAY_EVENT_DOUBLE_CLICK, TrayIconManager::TRAY_EVENT_CLICK}) {
            u.app._onTrayEvent(L"self",event);
            require(u.isWindowShown() && u.app.m_mainWindowVisible, "tray should show WKE");
        }
        require(u.m_wke->shows==4 && u.m_wke->hides==1, "only explicit hide may hide WKE");
        u.app._onTrayEvent(L"self",TrayIconManager::TRAY_EVENT_RIGHT_CLICK);
        require(u.app.menus==1 && u.m_wke->shows==4 && u.m_wke->hides==1,"right click only opens menu");
    });
    test("self_tray_always_activates",[]{
        WebUi u; candidateReady(u); u.show(true);
        for(auto event : {TrayIconManager::TRAY_EVENT_CLICK, TrayIconManager::TRAY_EVENT_DOUBLE_CLICK, TrayIconManager::TRAY_EVENT_CLICK}){
            u.app._onTrayEvent(L"self",event);
            require(u.isWindowShown() && u.app.m_mainWindowVisible && !u.app.parked,"self click must never hide");
        }
    });
    test("tray_hide_while_waiting_then_ready",[]{
        WebUi u;u.show(true);u.show(false);candidateReady(u);
        require(!u.m_window->controller,"cancel hidden");
        u.app._onTrayEvent(L"self",TrayIconManager::TRAY_EVENT_CLICK);
        require(u.m_documentShown && u.m_window->captures==1,"first show still protected");
    });
    test("tray_hide_show_inside_failed_capture",[]{
        WebUi u;candidateReady(u);auto w=u.m_window;w->captureOk=false;
        w->onCapture=[&]{u.show(false);u.show(true);u.processPendingShow();};
        u._redeemShow(false);
        require(u.m_showRedeemPosted && !u.m_documentShown && !w->errorShown && u.m_captureGate==L"aborted","stale failure ignored");
        w->onCapture={};w->captureOk=true;u.processPendingShow();
        require(w->captures==2 && w->shown==1 && u.m_documentShown,"reposted first show");
    });
    test("tray_navigation_requires_fresh_capture",[]{
        WebUi u;u.wireNavigation();candidateReady(u);u._redeemShow(false);
        auto w=u.m_window;w->navigation();
        require(!u.m_documentShown,"navigation resets document");
        command(u,L"setShowPolicy");command(u,L"contentReady",u.m_showPolicyId);
        w->captureOk=false;u.processPendingShow();
        require(!u.m_documentShown && w->captures==2 && w->errorShown==1 && u.m_captureGate==L"fail","genuine failure shows error shell");
        u.show(false);u.show(true);
        require(w->errorShown==2 && !u.m_documentShown,"error shell never counts as business show");
    });
    test("tray_cancel_during_restore_sync",[]{
        WebUi u;candidateReady(u);u._redeemShow(false);u.show(false);auto w=u.m_window;
        w->onLanguage=[&]{u.show(false);u.show(true);};
        u.show(true);require(!u.isWindowShown() && u.m_showRedeemPosted,"cancel reentry");
        w->onLanguage={};u.processPendingShow();
        require(u.isWindowShown() && w->captures==1 && w->shown==2,"restore once");
    });