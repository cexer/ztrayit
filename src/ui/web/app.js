// trayit 主窗口逻辑：选项 / 托管窗口 / Profile 编辑器 / 日志
(function () {
    "use strict";

    var BOOT = null;
    var WINDOWS = [];
    var PROFILES = [];
    var SHELL_ICONS = [];
    var SHELL_ENABLED = true;
    var SEL_PROFILE = null;
    /* 右键菜单走套件实例（外部点击/失焦关闭按实例管理）。 */
    var MENU = null;
    function menu() {
        if (!MENU) MENU = ZW98UI.menuController($("contextMenu"));
        return MENU;
    }
    var ACTIVE_TAB = "options";
    var LOG_TIMER = null;

    var OPTION_KEYS = [
        "singleClickActivate", "minimizeWhenForeground", "showIconOnlyWhenMinimized",
        "useProfileNameAsTooltip", "showWindowHandler", "shiftInsteadOfCtrl",
        "selfTrayIcon", "runAtStartup", "groupIcons", "disableQuickMinimize",
        "windowAttributesMenu", "statusMonitorFallback", "unhookableExtraProcessing",
        "shellIconsRemoval", "closeToTray", "uiClassic"
    ];

    var OPT_GROUPS = [
        { label: "pfGroup.basic", keys: ["singleClickActivate", "minimizeWhenForeground", "showIconOnlyWhenMinimized", "shiftInsteadOfCtrl", "disableQuickMinimize", "selfTrayIcon", "runAtStartup", "groupIcons"] },
        { label: "optGroup.winOther", keys: ["showWindowHandler", "windowAttributesMenu", "statusMonitorFallback", "unhookableExtraProcessing", "useProfileNameAsTooltip", "shellIconsRemoval", "closeToTray", "uiClassic"] }
    ];

    var PROFILE_FLAG_KEYS = [
        "enabled", "showInTray", "startMinimized", "startMaximized", "startHidden",
        "setAttrsOnStart", "topmost", "layered", "transparencyEnabled", "handleSdi",
        "safeMode", "unhookableExtra", "compat64Bit", "statusMonitorFallback",
        "onlyWindowsWithChildren", "lockSettings", "useProfileNameAsTooltip",
        "complexityEnabled", "dominant", "hideTaskbarAlways", "usePolling",
        "titleMatch", "classMatch", "iconFromProfile", "locked"
    ];

    var FLAG_GROUPS = [
        { label: "pfGroup.basic", keys: ["enabled", "showInTray", "startMinimized", "startMaximized", "startHidden", "hideTaskbarAlways", "transparencyEnabled"] },
        { label: "pfGroup.window", keys: ["setAttrsOnStart", "topmost", "layered", "handleSdi", "safeMode", "unhookableExtra", "compat64Bit", "statusMonitorFallback"] },
        { label: "pfGroup.other", keys: ["titleMatch", "classMatch", "onlyWindowsWithChildren", "complexityEnabled", "dominant", "lockSettings", "locked", "usePolling", "useProfileNameAsTooltip", "iconFromProfile"] }
    ];

    function $(id) {
        var e = document.getElementById(id);
        return (e && e.__inner) ? e.__inner : e;
    }
    function call(name, args) { return window.callNative(name, args || {}); }
    /* 状态栏视图已迁 ui 层；app 只提供委托入口。 */
    function setStatus(msg) {
        if (window.setStatus) window.setStatus(msg);
    }

    // 窗口尺寸变化后重排网格/列宽/编辑器，保证滚动条状态即时正确
    window.addEventListener("resize", function () {
        __reflow();
        try {
            if (typeof ACTIVE_TAB !== "undefined" && ACTIVE_TAB === "profiles") refreshProfiles(true);
        } catch (eR) { }
    });

    // 失焦态/窗口 chrome 能力已入 zwin98ui.js（ZW98UI.initWindowChrome）

    // 主题切换后清除保存的内联列宽并按新容器宽度重算，避免横向溢出滚动条
    // 领域入口收普通数据（不依赖 Event/Element/this）；ui 层读 DOM 后传入。
    function onLanguageChange(language) {
        var r = call("setLanguage", { language: language });
        if (r && r.ok) setStatus(T("msg.saved"));
    }

    function onLogLevelChange(level) {
        var r = call("setLogLevel", { level: level });
        if (r && r.ok) {
            setStatus(T("msg.saved"));
            if (BOOT) BOOT.logLevel = r.minLevel || level;
        }
    }

    function onRepoLinkClick(e) {
        e.preventDefault();
        call("openUrl", { url: e.currentTarget.getAttribute("href") });
    }

    function onImportPredef() {
        var r = call("importPredefined", {});
        var msg = T("msg.imported");
        setStatus(msg.replace("%d", String((r && r.imported) || 0)));
        refreshProfiles(true);
    }

    function onExportSettings() {
        var r = call("exportSettings", {});
        setStatus((r && r.ok) ? T("msg.exported") : T("msg.loadFailed"));
    }

    function onUninstall() {
        showConfirm(T("msg.confirmUninstall"), function () {
            var r = call("uninstall", {});
            setStatus((r && r.ok) ? T("msg.uninstalled") : T("msg.loadFailed"));
        });
    }

    /* riot 重挂后对新节点补绑与填充（元素每次挂载都是新的，不会重复绑定） */
    function onOptionChanged(optionData, scanIntervalMs) {
        var o = optionData || {};
        var args = { options: o };
        if (typeof scanIntervalMs === "number" && !isNaN(scanIntervalMs)) args.scanIntervalMs = scanIntervalMs;
        var r = call("setOptions", args);
        if (r && r.ok) {
            setStatus(T("msg.saved"));
            applyUiStyle();
            if (BOOT) {
                for (var k in o) { if (BOOT.options) BOOT.options[k] = o[k]; }
                if (typeof scanIntervalMs === "number" && !isNaN(scanIntervalMs)) BOOT.scanIntervalMs = scanIntervalMs;
            }
        }
    }

    /* 运行时下拉的 DOM 构建已迁 ui 层（视图职责）；app 只保留委托入口。 */
    function renderRuntimeSelects() {
        if (window.renderRuntimeSelects) window.renderRuntimeSelects();
    }

    // ---------- 托管窗口页 ----------
    function refreshWindows() {
        var r = call("getManagedWindows");
        WINDOWS = (r && r.windows) || [];
        renderWindows();

        var sr = call("getShellIcons");
        SHELL_ICONS = (sr && sr.icons) || [];
        SHELL_ENABLED = !!(sr && sr.enabled);
        renderShellIcons();
    }

    /* 托盘图标列表的 DOM 构建已迁 ui 层（视图职责）；app 只提供领域数据与委托入口。 */
    function renderShellIcons() {
        if (window.renderShellIcons) window.renderShellIcons();
    }

    function refreshShellOnly() {
        var sr = call("getShellIcons");
        SHELL_ICONS = (sr && sr.icons) || [];
        renderShellIcons();
    }

    // ---------- 自定义右键菜单（屏蔽网页默认菜单） ----------
    /* 右键菜单：领域入口收普通行数据、返回普通菜单项（不依赖 Event/Element/this）。
       ui 层读 tr → 普通 rowData，调 contextMenuItems 得菜单项，选中后调 contextMenuAction。 */
    function contextMenuItems(row) {
        if (!row) return [];
        var items = [];
        var t = row.table;
        if (t === "awRows") {
            items.push({ table: t, label: T("btn.restore"), action: "restore", hwnd: row.hwnd });
            items.push({ table: t, label: T("btn.minimizeWin"), action: "minimize", hwnd: row.hwnd });
            items.push({ table: t, label: T("btn.closeWin"), action: "close", hwnd: row.hwnd });
            items.push({ sep: true });
            if (row.managed && row.profile) items.push({ table: t, label: T("btn.editProfile"), action: "openProfile", profile: row.profile });
            else {
                items.push({ table: t, label: T("btn.manageWin"), action: "manageWindow", hwnd: row.hwnd });
                items.push({ table: t, label: T("btn.configWin"), action: "configWindow", hwnd: row.hwnd });
            }
        } else if (t === "winRows") {
            items.push({ table: t, label: T("btn.restore"), action: "restore", hwnd: row.hwnd });
            if (!row.hidden) items.push({ table: t, label: T("btn.hideWin"), action: "hide", hwnd: row.hwnd });
            items.push({ table: t, label: T("btn.closeWin"), action: "close", hwnd: row.hwnd });
            if (row.profile) {
                items.push({ sep: true });
                items.push({ table: t, label: T("btn.showInTray") + (row.showTray ? " ✓" : ""), action: "toggleShowTray", profile: row.profile, value: !row.showTray });
                items.push({ table: t, label: T("btn.editProfile"), action: "openProfile", profile: row.profile });
            }
        } else if (t === "shellRows" && row.iconKey) {
            items.push({ table: t, label: row.hidden ? T("btn.showIcon") : T("btn.hideIcon"), action: "toggleShellIcon", iconKey: row.iconKey, hidden: !row.hidden });
        }
        return items;
    }
    function contextMenuAction(item) {
        if (!item || item.sep) return;
        switch (item.action) {
            case "restore": case "minimize": case "close": case "hide":
                call("windowAction", { hwnd: item.hwnd, action: item.action });
                if (item.table === "winRows") refreshWindows(); else refreshActiveLater();
                break;
            case "openProfile": call("openProfile", { name: item.profile }); break;
            case "manageWindow": { var r = call("manageWindow", { hwnd: item.hwnd }); if (r && r.ok) { refreshWindows(); refreshActiveLater(); } } break;
            case "configWindow": { var r2 = call("manageWindow", { hwnd: item.hwnd }); if (r2 && r2.ok && r2.profileName) call("openProfile", { name: r2.profileName }); refreshWindows(); } break;
            case "toggleShowTray": call("toggleProfile", { name: item.profile, field: "showInTray", value: item.value }); refreshWindows(); break;
            case "toggleShellIcon": call("setShellIconHidden", { iconKey: item.iconKey, hidden: item.hidden }); refreshShellOnly(); break;
        }
    }

    function refreshActiveLater() {
        if (ACTIVE_TAB === "activewin") setTimeout(refreshActiveWindows, 250);
    }

    // ---------- 无边框窗口 chrome：窗口实例由 ui 层创建并注入原生适配 ----------
    function bindWindowChrome() {
        if (window.initWindowChrome) window.initWindowChrome();
    }

    /* 布局度量/列宽持久化（splitWidthNow/tableWidths/awColWidthsValue/saveUiPrefs/
       restoreColWidths）的 DOM 测量已移至 ui.js（window.*）；app.js 只编排调用。 */

    /* 托管窗口列表的 DOM 构建已迁 ui 层（视图职责）；app 只提供领域数据与委托入口。
       通用单元格（td.clip / img.icon16）归套件 ZW98UI.gridCell/iconCell。 */
    function renderWindows() {
        if (window.renderWindows) window.renderWindows();
    }

    // ---------- 活动窗口页 ----------
    var ACTIVE_WINDOWS = [];

    function refreshActiveWindows() {
        var r = call("getActiveWindows");
        ACTIVE_WINDOWS = (r && r.windows) || [];
        renderActiveWindows();
    }

    /* 活动窗口列表的 DOM 构建已迁 ui 层；app 只提供领域数据与委托入口。 */
    function renderActiveWindows() {
        if (window.renderActiveWindows) window.renderActiveWindows();
    }

    // ---------- 关于页 ----------
    /* 关于页版本号的 DOM 写入已迁 ui 层；app 只提供领域数据与委托入口。 */
    function renderAbout() {
        if (window.renderAbout) window.renderAbout();
    }

    // ---------- Profile 页 ----------
    function refreshProfiles(keepSelection) {
        var r = call("getProfiles");
        PROFILES = (r && r.profiles) || [];
        renderProfileList();
        if (keepSelection && SEL_PROFILE) selectProfile(SEL_PROFILE, true);
    }

    /* Profile 列表的 DOM 构建已迁 ui 层；app 只提供领域数据与委托入口。 */
    function renderProfileList() {
        if (window.renderProfileList) window.renderProfileList();
    }

    function findProfile(name) {
        for (var i = 0; i < PROFILES.length; i++) {
            if (PROFILES[i].name === name) return PROFILES[i];
        }
        return null;
    }

    function selectProfile(name, keepForm) {
        SEL_PROFILE = name;
        var p = findProfile(name);
        renderProfileList();
        if (!p) { showEditor(false); return; }
        if (!keepForm) fillProfileForm(p);
        showEditor(true);
        if (!keepForm) snapshotForm();
    }

    /* 编辑器可见性视图已迁 ui 层；app 只提供委托入口。 */
    function showEditor(show) {
        if (window.showEditor) window.showEditor(show);
    }

    /* Profile 表单读写已迁 ui 层（经组件值接口）；app 只提供领域数据与委托入口。 */
    function fillProfileForm(p) {
        if (window.fillProfileForm) window.fillProfileForm(p);
    }

    function readProfileForm() {
        if (window.readProfileForm) return window.readProfileForm();
        return { name: "", appName: "", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0 };
    }

    function saveProfile(profileData) {
        var p = profileData || {};
        if (!p.name) { setStatus(T("msg.nameRequired")); return; }
        if (!p.appName) { setStatus(T("msg.appNameRequired")); return; }
        var orig = SEL_PROFILE;
        var r = call("saveProfile", { profile: p, origName: orig || "" });
        if (r && r.ok) {
            setStatus(T("msg.saved"));
            SEL_PROFILE = p.name;
            refreshProfiles(true);
            if (window.syncFormSnapshot) window.syncFormSnapshot();
        } else {
            setStatus((r && r.error) || T("msg.loadFailed"));
        }
    }

    var FORM_SNAPSHOT = "";
    function setFormSnapshot(json) { FORM_SNAPSHOT = json; }
    function snapshotForm() {
        if (window.syncFormSnapshot) window.syncFormSnapshot();
        updateEditorButtons();
    }

    /* 按钮脏态视图已迁 ui 层；app 只提供委托入口与 FORM_SNAPSHOT 领域状态。 */
    function updateEditorButtons() {
        if (window.updateEditorButtons) window.updateEditorButtons();
    }

    function revertProfile() {
        if (SEL_PROFILE) selectProfile(SEL_PROFILE, false);
        else fillProfileForm({ name: "", appName: "", classPattern: "", titlePattern: "", iconPath: "", complexity: 0, transparency: 0, windowCount: 0 });
        snapshotForm();
    }

    function showConfirm(msg, cb) {
        ZW98UI.showConfirmOn($("confirmDialog"), msg, {
            labels: { ok: T("btn.ok"), cancel: T("btn.cancel") },
            onResult: function (nm) { if (nm === "ok" && cb) cb(); }
        });
    }
    function hideConfirm() {
        ZW98UI.hideConfirmOn($("confirmDialog"));
    }

    function deleteProfile() {
        if (!SEL_PROFILE) return;
        var name = SEL_PROFILE;
        showConfirm(T("msg.confirmDelete"), function () {
            call("deleteProfile", { name: name });
            if (SEL_PROFILE === name) { SEL_PROFILE = null; }
            showEditor(false);
            refreshProfiles(false);
            refreshWindows();
        });
    }

    // ---------- 日志页 ----------
    function logLineClass(line) {
        var m = line.match(/\[(TRACE|DEBUG|INFO|WARN|ERROR|FATAL)\]/);
        if (!m) return "";
        switch (m[1]) {
            case "TRACE":
            case "DEBUG": return "lg-dim";
            case "INFO": return "lg-info";
            case "WARN": return "lg-warn";
            default: return "lg-err";
        }
    }

    /* 日志渲染已迁 ui 层（领域数据经 Z().logs()，行级映射经 Z().logLineClass）；
       app 只提供领域数据与委托入口。 */
    function refreshLogs() {
        if (window.refreshLogs) window.refreshLogs();
    }

    function startStopLogTimer() {
        if (LOG_TIMER) { clearInterval(LOG_TIMER); LOG_TIMER = null; }
        if ($("autoRefreshChk").checked) {
            LOG_TIMER = setInterval(refreshLogs, 2000);
        }
    }

    // ---------- Tab 切换 ----------
    function clearDbgLogs() {
        window.__mdLog = [];
        window.__switchLog = [];
        window.__mmLog = [];
    }

    // ---------- 启动 ----------
    function applyBootstrap() {
        ZI18N.init(BOOT.strings || {});
        ZI18N.apply();
        window.applyBrand();   /* version/brandIcon DOM 归 ui */
        applyUiStyle();
        renderOptions();
        renderRuntimeSelects();
        refreshWindows();
        refreshActiveWindows();
        refreshProfiles(false);
        renderAbout();
        if (ACTIVE_TAB === "logs") refreshLogs();
    }

    // ---------- 业务 API：供 ui.js 桥接/编排层调用（数据读写/原生调用/业务渲染） ----------
    window.ZAPP = {
        T: T,
        boot: function () { return BOOT; },
        optGroups: function () { return OPT_GROUPS; },
        activeTab: function () { return ACTIVE_TAB; },
        setActiveTab: function (n) { ACTIVE_TAB = n; },
        renderRuntimeSelects: renderRuntimeSelects,
        renderAbout: renderAbout,
        refreshWindows: refreshWindows,
        refreshProfiles: refreshProfiles,
        refreshActiveWindows: refreshActiveWindows,
        refreshLogs: refreshLogs,
        onLanguageChange: onLanguageChange,
        onLogLevelChange: onLogLevelChange,
        onOptionChanged: onOptionChanged,
        onRepoLinkClick: onRepoLinkClick,
        onImportPredef: onImportPredef,
        onExportSettings: onExportSettings,
        onUninstall: onUninstall,
        saveUiPrefs: function () { return window.saveUiPrefs(); },
        restoreColWidths: function (t, w) { return window.restoreColWidths(t, w); },
        /* 原生桥接：ui 层窗口实例/视图渲染经此调用领域。探针所需的 $/menu/
           tableWidths/awColWidthsValue/fillProfileForm/showConfirm/hideConfirm 等
           DOM 耦合表面不再暴露于 ZAPP，改由 __installProbe(ctx) 仅开发时注入。 */
        call: call,
        /* ui 层视图渲染所需的领域数据/操作表面（ui 经语义组件值/事件 + 此领域 API 桥接）。 */
        shellIcons: function () { return SHELL_ICONS; },
        brand: function () { return { version: BOOT.version || "", appIcon: BOOT.appIcon || "" }; },
        shellEnabled: function () { return SHELL_ENABLED; },
        refreshShellOnly: refreshShellOnly,
        windows: function () { return WINDOWS; },
        activeWindows: function () { return ACTIVE_WINDOWS; },
        profiles: function () { return PROFILES; },
        flagGroups: function () { return FLAG_GROUPS; },
        selProfile: function () { return SEL_PROFILE; },
        setSelProfile: function (n) { SEL_PROFILE = n; },
        findProfile: findProfile,
        selectProfile: selectProfile,
        showEditor: showEditor,
        snapshotForm: snapshotForm,
        updateEditorButtons: updateEditorButtons,
        setStatus: setStatus,
        logLineClass: logLineClass,
        /* 领域操作封装原生调用+刷新；ui 只提供事件参数。 */
        restoreWindow: function (hwnd) { call("restoreWindow", { hwnd: hwnd }); refreshWindows(); },
        deleteProfileByName: function (name) { call("deleteProfile", { name: name }); },
        setShellIconHidden: function (iconKey, hidden) { call("setShellIconHidden", { iconKey: iconKey, hidden: hidden }); refreshShellOnly(); },
        logs: function (count) { return call("getLogs", { count: count || 300 }); },
        showConfirm: showConfirm,
        hideConfirm: hideConfirm,
        /* ui 层事件接线/视图状态所需的领域编排表面。 */
        saveProfile: saveProfile,
        deleteProfile: deleteProfile,
        revertProfile: revertProfile,
        startStopLogTimer: startStopLogTimer,
        formSnapshot: function () { return FORM_SNAPSHOT; },
        setFormSnapshot: setFormSnapshot,
        contextMenuItems: contextMenuItems,
        contextMenuAction: contextMenuAction,
        menu: menu
    };

    window.onAllReady(function () {
        BOOT = call("getBootstrap");
        applyBootstrap();
        bindWindowChrome();
        menu().autoHide();
        var splitCtrl = ZW98UI.splitterController($("splitDivider"));
        if (splitCtrl) splitCtrl.onResize = function () { window.saveUiPrefs(); };
        applyUiPrefs();
        refreshLogs();
        fillLastVisible();
        window.addEventListener("resize", function () {
            setTimeout(function () {
                fillLastVisible();
                ZW98UI.fixOptSpans($("optChecks"));
                ZW98UI.fixOptSpans($("pfFlags"));
            }, 150);
        });

        // tab 点击由套件组件响应并发 zwin98-tabselect，ui.js 接领域动作。

        /* 事件接线已迁 ui 层（window.bindAppEvents）：经语义组件事件 + 领域 API 桥接，
           app 只供领域编排与原生调用。空安全绑定在 ui 层处理首次挂载时序。 */
        if (window.bindAppEvents) window.bindAppEvents();
    });

    // ---------- 调试探针：实现已移至 probe.js；仅开发开关下安装并注入闭包上下文 ----------
    if (window.__ZTRAYIT_DEV && window.__installProbe) {
        window.__installProbe({
        $: $, call: call, menu: menu, tableWidths: window.tableWidths,
        awColWidthsValue: window.awColWidthsValue, fillProfileForm: fillProfileForm,
            showConfirm: showConfirm, hideConfirm: hideConfirm,
            activeTab: function () { return ACTIVE_TAB; },
            boot: function () { return BOOT; }
        });
    }

    // ---------- 原生 → 页面事件 ----------


    window.defineJsCall("onNewProfileFromWindow", function (data) {
        if (!data) return;
        switchTab("profiles");
        SEL_PROFILE = null;
        var lis = $("profileList").querySelectorAll("li");
        for (var i = 0; i < lis.length; i++) lis[i].className = "";
        $("profileEditor").removeAttribute("visible");
        $("profileEmpty").setAttribute("visible", "false");
        $("pfName").value = data.appName || "";
        $("pfAppName").value = data.appName || "";
        $("pfClassPattern").value = data.className || "";
        $("pfTitlePattern").value = data.title || "";
        $("pfIconPath").value = "";
        var cbs = $("pfFlags").querySelectorAll("input[type=checkbox]");
        for (var j = 0; j < cbs.length; j++) cbs[j].checked = false;
        $("pfComplexity").value = 0;
        ZW98UI.setSlider($("pfTransparency"), 0);
        $("pfIconIndex").value = "0";
        $("pfWindowCount").textContent = "0";
        showEditor(true);
        snapshotForm();
        $("pfAppName").focus();
    });

    window.defineJsCall("onLangChanged", function (data) {
        if (!data) return;
        // 先更新 BOOT 数据，applyBootstrap 会用 BOOT.strings 调 ZI18N.init
        if (BOOT)
        {
            BOOT.strings = data.strings || {};
            BOOT.language = data.language;
        }
        applyBootstrap();
        // 配置编辑器是动态渲染：切语言后按当前语言重渲染复选框组
        if (SEL_PROFILE) {
            var pLang = findProfile(SEL_PROFILE);
            if (pLang) {
                fillProfileForm(pLang);
                showEditor(true);
            }
        }
    });

    window.defineJsCall("onWindowsChanged", function () {
        if (ACTIVE_TAB === "windows") setTimeout(refreshWindows, 0);
    });

    window.defineJsCall("onOpenProfile", function (data) {
        if (!data || !data.name) return;
        setTimeout(function () {
            switchTab("profiles");
            refreshProfiles(false);
            selectProfile(data.name);
        }, 0);
    });

    window.defineJsCall("onFinderPick", function (data) {
        if (!data) return;
        var rows = document.querySelectorAll("#awRows tr");
        for (var i = 0; i < rows.length; i++) {
            var match = (rows[i].getAttribute("data-hwnd") === String(data.hwnd));
            rows[i].className = match ? "picked" : "";
            if (match) rows[i].scrollIntoView({ block: "center" });
        }
        setStatus((data.title || data.className || "") + " " + (data.hwnd ? "" : ""));
    });
})();
