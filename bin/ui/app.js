// trayit 主窗口逻辑：选项 / 托管窗口 / Profile 编辑器 / 日志
(function () {
    "use strict";

    var BOOT = null;
    var WINDOWS = [];
    var PROFILES = [];
    var SHELL_ICONS = [];
    var SHELL_ENABLED = true;
    var SEL_PROFILE = null;
    /* 右键菜单/窗口 chrome/排版/确认 均归 ui（composition root）；app 不持 UI 全局委托。 */
    var ACTIVE_TAB = "options";
    var LOG_TIMER = null;

    var OPTION_KEYS = [
        "singleClickActivate", "minimizeWhenForeground", "showIconOnlyWhenMinimized",
        "useProfileNameAsTooltip", "showWindowHandler", "shiftInsteadOfCtrl",
        "selfTrayIcon", "runAtStartup", "groupIcons", "disableQuickMinimize",
        "windowAttributesMenu", "statusMonitorFallback", "unhookableExtraProcessing",
        "shellIconsRemoval", "closeToTray"
    ];

    var OPT_GROUPS = [
        { label: "profile-group.basic", keys: ["singleClickActivate", "minimizeWhenForeground", "showIconOnlyWhenMinimized", "shiftInsteadOfCtrl", "disableQuickMinimize", "selfTrayIcon", "runAtStartup", "groupIcons"] },
        { label: "option-group.window-other", keys: ["showWindowHandler", "windowAttributesMenu", "statusMonitorFallback", "unhookableExtraProcessing", "useProfileNameAsTooltip", "shellIconsRemoval", "closeToTray"] }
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
        { label: "profile-group.basic", keys: ["enabled", "showInTray", "startMinimized", "startMaximized", "startHidden", "hideTaskbarAlways", "transparencyEnabled"] },
        { label: "profile-group.window", keys: ["setAttrsOnStart", "topmost", "layered", "handleSdi", "safeMode", "unhookableExtra", "compat64Bit", "statusMonitorFallback"] },
        { label: "profile-group.other", keys: ["titleMatch", "classMatch", "onlyWindowsWithChildren", "complexityEnabled", "dominant", "lockSettings", "locked", "usePolling", "useProfileNameAsTooltip", "iconFromProfile"] }
    ];

    /* app 不再持 $/__inner：DOM 读取归 ui（window.__uiGet 仅供探针注入表面）。 */
    function call(name, args) { return window.callNative(name, args || {}); }
    /* 领域事件：app 发布普通数据变化；ui 订阅后做视图编排（app 不反向调 window.render*）。 */
    var DOMSUB = {};
    window.__subErrors = [];
    function emitD(evt, data) {
        var l = DOMSUB[evt] || [];
        for (var i = 0; i < l.length; i++) {
            try { l[i](data); } catch (e) {
                /* 订阅者错误不静默吞掉：统一上报 + 记录供测试断言。 */
                console.error("ztrayit subscriber error [" + evt + "]", e);
                window.__subErrors.push(evt + ": " + ((e && e.message) || e));
            }
        }
    }
    function subscribeD(evt, cb) { (DOMSUB[evt] = DOMSUB[evt] || []).push(cb); }
    /* 状态栏视图已迁 ui 层；app 只提供委托入口。 */
    function setStatus(msg) { emitD("status", msg); }

    /* 窗口尺寸变化重排归 ui（startupOrchestrate 订阅 resize）。 */

    // 失焦态/窗口 chrome 能力已入 zuinative.js（ZUI.initWindowChrome）

    // 主题切换后清除保存的内联列宽并按新容器宽度重算，避免横向溢出滚动条
    // 领域入口收普通数据（不依赖 Event/Element/this）；ui 层读 DOM 后传入。
    function onLanguageChange(language) {
        var r = call("setLanguage", { language: language });
        if (r && r.ok) setStatus(T("message.saved"));
    }

    function onLogLevelChange(level) {
        var r = call("setLogLevel", { level: level });
        if (r && r.ok) {
            setStatus(T("message.saved"));
            if (BOOT) BOOT.logLevel = r.minLevel || level;
        }
    }

    function onRepoLinkClick(href) {
        call("openUrl", { url: href || "" });
    }

    function onImportPredef() {
        var r = call("importPredefined", {});
        var msg = T("message.imported");
        setStatus(msg.replace("%d", String((r && r.imported) || 0)));
        refreshProfiles(true);
    }

    function onExportSettings() {
        var r = call("exportSettings", {});
        setStatus((r && r.ok) ? T("message.exported") : T("message.load-failed"));
    }

    /* 卸载确认交互归 ui（按钮→ui 确认→回调领域卸载）；app 为纯领域操作。 */
    function onUninstall() {
        var r = call("uninstall", {});
        setStatus((r && r.ok) ? T("message.uninstalled") : T("message.load-failed"));
    }

    /* riot 重挂后对新节点补绑与填充（元素每次挂载都是新的，不会重复绑定） */
    function onOptionChanged(optionData, scanIntervalMs) {
        var o = optionData || {};
        var args = { options: o };
        if (typeof scanIntervalMs === "number" && !isNaN(scanIntervalMs)) args.scanIntervalMs = scanIntervalMs;
        var r = call("setOptions", args);
        if (r && r.ok) {
            setStatus(T("message.saved"));
            /* 先提交全部领域状态，再发布事件（订阅者在事件中读到新状态）。 */
            if (BOOT) {
                for (var k in o) { if (BOOT.options) BOOT.options[k] = o[k]; }
                if (typeof scanIntervalMs === "number" && !isNaN(scanIntervalMs)) BOOT.scanIntervalMs = scanIntervalMs;
            }
            emitD("theme");   /* ui 订阅后 applyUiStyle（主题/排版归 ui） */
        }
    }

    /* 运行时下拉的 DOM 构建已迁 ui 层（视图职责）；app 只保留委托入口。 */
    function renderRuntimeSelects() {
        emitD("runtime");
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
        emitD("shell");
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
        if (t === "active-window-rows") {
            items.push({ table: t, label: T("button.restore"), action: "restore", hwnd: row.hwnd });
            items.push({ table: t, label: T("button.minimize-window"), action: "minimize", hwnd: row.hwnd });
            items.push({ table: t, label: T("button.close-window"), action: "close", hwnd: row.hwnd });
            items.push({ sep: true });
            if (row.managed && row.profile) items.push({ table: t, label: T("button.edit-profile"), action: "openProfile", profile: row.profile });
            else {
                items.push({ table: t, label: T("button.manage-window"), action: "manageWindow", hwnd: row.hwnd });
                items.push({ table: t, label: T("button.config-window"), action: "configWindow", hwnd: row.hwnd });
            }
        } else if (t === "window-rows") {
            items.push({ table: t, label: T("button.restore"), action: "restore", hwnd: row.hwnd });
            if (!row.hidden) items.push({ table: t, label: T("button.hide-window"), action: "hide", hwnd: row.hwnd });
            items.push({ table: t, label: T("button.close-window"), action: "close", hwnd: row.hwnd });
            if (row.profile) {
                items.push({ sep: true });
                items.push({ table: t, label: T("button.show-in-tray") + (row.showTray ? " ✓" : ""), action: "toggleShowTray", profile: row.profile, value: !row.showTray });
                items.push({ table: t, label: T("button.edit-profile"), action: "openProfile", profile: row.profile });
            }
        } else if (t === "shell-rows" && row.iconKey) {
            items.push({ table: t, label: row.hidden ? T("button.show-icon") : T("button.hide-icon"), action: "toggleShellIcon", iconKey: row.iconKey, hidden: !row.hidden });
        }
        return items;
    }
    function contextMenuAction(item) {
        if (!item || item.sep) return;
        switch (item.action) {
            case "restore": case "minimize": case "close": case "hide":
                call("windowAction", { hwnd: item.hwnd, action: item.action });
                if (item.table === "window-rows") refreshWindows(); else refreshActiveLater();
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

    // ---------- 无边框窗口 chrome：窗口实例由 ui 层（composition root）创建并注入原生适配 ----------

    /* 布局度量/列宽持久化（splitWidthNow/tableWidths/awColWidthsValue/saveUiPrefs/
       restoreColWidths）的 DOM 测量已移至 ui.js（window.*）；app.js 只编排调用。 */

    /* 托管窗口列表的 DOM 构建已迁 ui 层（视图职责）；app 只提供领域数据与委托入口。
       通用单元格（td.clip / img.icon16）归套件 ZUI.gridCell/iconCell。 */
    function renderWindows() {
        emitD("windows");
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
        emitD("activewin");
    }

    // ---------- 关于页 ----------
    /* 关于页版本号的 DOM 写入已迁 ui 层；app 只提供领域数据与委托入口。 */
    function renderAbout() {
        emitD("about");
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
        emitD("profiles");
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

    function showEditor(show) { emitD("editor", show); }

    /* Profile 表单读写已迁 ui 层（经组件值接口）；app 只提供领域数据与委托入口。 */
    function fillProfileForm(p) {
        emitD("profile", p);
    }

    function saveProfile(profileData) {
        var p = profileData || {};
        if (!p.name) { setStatus(T("message.name-required")); return; }
        if (!p.appName) { setStatus(T("message.app-name-required")); return; }
        var orig = SEL_PROFILE;
        var r = call("saveProfile", { profile: p, origName: orig || "" });
        if (r && r.ok) {
            setStatus(T("message.saved"));
            SEL_PROFILE = p.name;
            refreshProfiles(true);
            emitD("form");
        } else {
            setStatus((r && r.error) || T("message.load-failed"));
        }
    }

    var FORM_SNAPSHOT = "";
    function setFormSnapshot(json) { FORM_SNAPSHOT = json; }
    function snapshotForm() { emitD("form"); }

    /* 表单脏态/快照视图归 ui：app 发 "form" 事件，ui 订阅后更新按钮与快照。 */
    function updateEditorButtons() { emitD("form"); }

    function revertProfile() {
        if (SEL_PROFILE) selectProfile(SEL_PROFILE, false);
        else emitD("profile", { name: "", appName: "", classPattern: "", titlePattern: "", iconPath: "", complexity: 0, transparency: 0, windowCount: 0 });
        snapshotForm();
    }

    /* 确认对话框交互归 ui（删除按钮→ui 确认→回调领域删除）；app.deleteProfile 为纯领域操作。 */
    function deleteProfile(name) {
        var nm = name || SEL_PROFILE;
        if (!nm) return null;
        var r = call("deleteProfile", { name: nm });
        if (r && r.ok) {
            if (SEL_PROFILE === nm) SEL_PROFILE = null;
            emitD("editor", false);
            refreshProfiles(false);
            refreshWindows();
        } else {
            setStatus((r && r.error) || T("message.load-failed"));
        }
        return r;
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
    function refreshLogs() { emitD("logs"); }

    function startStopLogTimer(enabled) {
        if (LOG_TIMER) { clearInterval(LOG_TIMER); LOG_TIMER = null; }
        if (enabled) {
            LOG_TIMER = setInterval(refreshLogs, 2000);
        }
    }

    // ---------- Tab 切换 ----------
    function clearDbgLogs() {
        window.__mdLog = [];
        window.__switchLog = [];
        window.__mmLog = [];
    }

    // ---------- 启动（DOM-free：只加载数据+发事件；渲染/主题/i18n-apply/排版归 ui 订阅者） ----------
    function applyBootstrap() {
        ZI18N.init(BOOT.strings || {});   /* 纯数据 i18n 字典（不扫 DOM） */
        emitD("i18n");                    /* ui 订阅后 ZI18N.apply（扫 DOM） */
        emitD("theme");                   /* ui 订阅后 applyUiStyle */
        emitD("options");                 /* ui 订阅后 renderOptions */
        emitD("runtime");
        refreshWindows(); refreshActiveWindows(); refreshProfiles(false);
        emitD("about");
        emitD("logs");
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
        initialize: initialize,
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
        subscribe: subscribeD,
        /* ui 层事件接线/视图状态所需的领域编排表面。 */
        saveProfile: saveProfile,
        deleteProfile: deleteProfile,
        revertProfile: revertProfile,
        startStopLogTimer: startStopLogTimer,
        formSnapshot: function () { return FORM_SNAPSHOT; },
        setFormSnapshot: setFormSnapshot,
        contextMenuItems: contextMenuItems,
        contextMenuAction: contextMenuAction
    };

    /* app 只加载/保存数据、更新状态、发事件；启动编排由 ui（composition root）驱动：
       ui 先注册领域订阅，再调用 initialize()（加载 bootstrap → 发事件 → ui 订阅者渲染）。 */
    function initialize() {
        BOOT = call("getBootstrap");
        applyBootstrap();
    }

    // ---------- 调试探针：实现已移至 probe.js；仅开发开关下安装并注入闭包上下文 ----------
    if (window.__ZTRAYIT_DEV && window.__installProbe) {
        window.__installProbe({
        $: window.__uiGet, call: call, menu: function () { return window.ensureMenuCtrl(); }, tableWidths: window.tableWidths,
        awColWidthsValue: window.awColWidthsValue, fillProfileForm: fillProfileForm,
            showConfirm: function (m, cb) { return window.showConfirmMsg(m, cb); },
            hideConfirm: function () { return window.hideConfirmMsg(); },
            activeTab: function () { return ACTIVE_TAB; },
            boot: function () { return BOOT; }
        });
    }

    // ---------- 原生 → 页面事件 ----------


    window.defineJsCall("onNewProfileFromWindow", function (data) {
        if (!data) return;
        emitD("navigate", { tab: "profiles" });   /* 导航意图事件；ui 订阅切页 */
        SEL_PROFILE = null;
        emitD("newProfile", data);
        showEditor(true);
        emitD("form");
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
            emitD("navigate", { tab: "profiles" });   /* 导航意图事件；ui 订阅切页 */
            refreshProfiles(false);
            selectProfile(data.name);
        }, 0);
    });

    window.defineJsCall("onFinderPick", function (data) {
        if (!data) return;
        emitD("finderPick", data);
        setStatus((data.title || data.className || ""));
    });
})();
