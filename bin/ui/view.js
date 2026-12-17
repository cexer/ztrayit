// ES5 presentation for the in-process engine. All application data and actions use ZAPP.
(function (z) {
    "use strict";
    var page = byId("page");
    var tabs = ZionJSTemplate.tabStrip(byId("tabs"), page, T, show);
    var dialog = ZionJSTemplate.confirmDialog(byId("overlay"), T);
    var draft = null, snapshot = "", search = "", picked = null, autoLog = false, finder = false;
    var refreshTimer, intentTimer;
    function byId(id) { return document.getElementById(id); }
    function hide(node, hidden) {
        if (hidden) node.setAttribute("hidden", "hidden");
        else node.removeAttribute("hidden");
    }
    function status(text) { byId("status").textContent = text || ""; }
    function kebab(s) { return s.replace(/[A-Z]/g, function (x) { return "-" + x.toLowerCase(); }); }
    function check(input, checked, fn) {
        input.checked = !!checked;
        input.onchange = function () { fn(input.checked); };
    }
    function flags(parent, values, option) {
        Array.prototype.forEach.call(parent.querySelectorAll("input[key]"), function (input) {
            var key = input.name;
            var token = key === "setAttrsOnStart" ? "set-attributes-on-start" : kebab(key);
            input.parentNode.title = ZI18N.has("tip." + token) ? T("tip." + token) : input.parentNode.textContent;
            check(input, values[key], function (checked) {
                if (option) saveOption(key, checked, input);
                else { draft[key] = checked; updateButtons(); }
            });
        });
    }
    function saveOption(key, checked, box) {
        var change = {};
        change[key] = checked;
        z.onOptionChanged(change, z.boot().scanIntervalMs);
        box.checked = !!z.boot().options[key];
        if (box.checked !== checked) status(T("message.load-failed"));
    }
    function applyTheme() {
        var boot = z.boot(), name = boot.options.uiTheme;
        if ((boot.themes || []).indexOf(name) < 0) name = "win98";
        if (document.body.className !== name) {
            try { ZionJS.theme(name); }
            catch (error) {
                console.error("Cannot apply theme", name, error);
                if (document.body.className !== "win98") ZionJS.theme("win98");
            }
        }
        ZionJSTemplate.syncWindow(z.boot().language);
        ZuiLayout.refresh();
    }
    function options() {
        var boot = z.boot();
        flags(page, boot.options, true);
        ZionJSTemplate.setOptions(byId("language"), boot.languages, boot.language, z.onLanguageChange);
        var picker = byId("theme");
        var themes = (boot.themes || []).map(function (name) {
            var key = "theme." + name;
            return {name:name, displayName:ZI18N.has(key) ? T(key) : name};
        });
        ZionJSTemplate.setOptions(picker, themes, document.body.className, function (name) {
            var previous = document.body.className;
            if (name === previous) return;
            try {
                ZionJS.theme(name);
                z.onOptionChanged({uiTheme:name});
                if (boot.options.uiTheme === name) return;
                ZionJS.theme(previous);
            } catch (error) {
                console.error("Cannot select theme", name, error);
            }
            picker.value = previous;
            status(T("message.load-failed"));
        });
        ZionJSTemplate.setOptions(byId("level"), boot.logLevels, boot.logLevel, z.onLogLevelChange);
        var interval = byId("interval");
        interval.value = boot.scanIntervalMs;
        interval.onchange = function () {
            var ms = Number(interval.value);
            if (ms > 0 && ms <= 2147483647 && ms === Math.floor(ms)) z.onOptionChanged({}, ms);
            interval.value = boot.scanIntervalMs;
        };
        byId("export-settings").onclick = z.onExportSettings;
        byId("uninstall").onclick = function () { dialog.show(T("message.confirm-uninstall"), z.onUninstall); };
        byId("version").textContent = boot.version;
        byId("repo").onclick = function () { z.onRepoLinkClick(this.textContent); };
    }
    function persistWidth(key,value) {
        var prefs = z.boot().uiPrefs || {};
        var next = {awColWidths:prefs.awColWidths || "", winColWidths:prefs.winColWidths || "",
                    shellColWidths:prefs.shellColWidths || ""};
        if (prefs.splitWidth) next.splitWidth = prefs.splitWidth;
        next[key] = value;
        z.setUiPrefs(next);
    }
    function widths(host) {
        return (z.boot().uiPrefs || {})[host.getAttribute("widths")];
    }
    function renderWindows() {
        var active = z.activeTab() === "activewin";
        var host = byId(active ? "active" : "managed");
        if (!host) return;
        var windows = active ? z.activeWindows() : z.windows();
        var records = windows.filter(function (w) {
            return !active || !search || [w.title, w.appName, w.className].join(" ").toLowerCase().indexOf(search.toLowerCase()) >= 0;
        }).map(function (w) {
            return {hwnd:w.hwnd, title:w.title, icon:w.icon, appName:w.appName, className:w.className,
                profileName:w.profileName, hasProfile:!!w.profileName && (!active || !!w.managed), handler:w.handler, hidden:w.hidden, managed:w.managed,
                showTray:w.showInTray, state:T(w.hidden ? "status.hidden" : "status.visible"),
                position:w.x + "," + w.y + " " + w.w + "x" + w.h};
        });
        ZionJSTemplate.rows(host, records, {
            widths:widths(host), onColumnResize:persistWidth, selectable:true,
            decorate:function (row,w) {
                row.setAttribute("window-handle", String(w.hwnd));
                if (active && w.managed) row.className = "managed";
            },
            selected:function (w) { return active && w.hwnd === picked; },
            command:function (action,w) { if (action === "restore") z.restoreWindow(w.hwnd); },
            choose:function (action,w) {
                z.contextMenuAction({action:action,table:active ? "active-window-rows" : "window-rows",
                    hwnd:w.hwnd,profile:w.profileName,value:!w.showTray});
            }
        });
    }
    function renderShell() {
        var host = byId("icons");
        if (!host) return;
        var records = z.shellIcons().map(function (icon) {
            return {tooltip:icon.tooltip || icon.iconKey, iconKey:icon.iconKey, hidden:icon.hidden};
        });
        ZionJSTemplate.rows(host,records,{
            widths:widths(host), onColumnResize:persistWidth, selectable:true,
            command:function (action,icon,checked) {
                if (action === "toggleShellIcon") z.setShellIconHidden(icon.iconKey,checked);
            },
            choose:function (action,icon) {
                if (icon.iconKey) z.contextMenuAction({action:action,iconKey:icon.iconKey,hidden:!icon.hidden});
            }
        });
    }
    function windows() {
        byId("refresh-managed").onclick = z.refreshWindows;
        z.refreshWindows();
    }
    function activewin() {
        var filter = byId("filter");
        filter.value = search;
        filter.oninput = function () { search = filter.value; renderWindows(); };
        byId("finder").title = T("label.finder-hint");
        check(byId("finder"), finder, function (checked) {
            finder = checked;
            z.call("setFinderMode", {on:checked});
        });
        byId("refresh-active").onclick = z.refreshActiveWindows;
        z.refreshActiveWindows();
    }
    function renderLogs() {
        var box = byId("log-text");
        if (!box) return;
        var result = z.logs(300);
        byId("meta").textContent = T("label.minimum-level") + ": " + (result.minLevel || "") + "    " + T("label.log-file") + ": " + (result.logFilePath || "");
        // The ring buffer includes the logger's terminator. Keep embedded newlines.
        box.textContent = result.lines ? result.lines.map(function (line) {
            return String(line == null ? "" : line).replace(/(?:\r\n|\r|\n)$/, "");
        }).join("\n") : result.text || "";
        box.scrollTop = box.scrollHeight;
    }
    function logs() {
        check(byId("auto-log"), autoLog, function (value) {
            autoLog = value; z.startStopLogTimer(value);
        });
        byId("refresh-log").onclick = renderLogs;
        byId("open-log").onclick = function () { z.call("openLogFolder"); };
        renderLogs();
        z.startStopLogTimer(autoLog);
    }
    function updateButtons() {
        if (!byId("save")) return;
        var changed = draft && JSON.stringify(draft) !== snapshot;
        byId("save").disabled = byId("revert").disabled = !changed;
        byId("delete").disabled = !z.selProfile();
    }
    function beginForm(data) {
        draft = JSON.parse(JSON.stringify(data || {}));
        snapshot = JSON.stringify(draft);
        editor();
        ZuiLayout.refresh();
    }
    function editor() {
        var panel = byId("editor");
        if (!panel) return;
        hide(byId("empty-form"), !!draft);
        hide(byId("profile-form"), !draft);
        if (!draft) {
            updateButtons();
            return;
        }
        Array.prototype.forEach.call(panel.querySelectorAll("[field]"), function (input) {
            var key = input.getAttribute("field");
            var numeric = key === "transparency" || key === "complexity";
            input.title = T("tip.profile." + kebab(key));
            var value = draft[key] == null ? (numeric ? 0 : "") : draft[key];
            ZionJSTemplate.bindValue(input, value, function (current) {
                draft[key] = numeric ? Number(current) : current;
                updateButtons();
            });
        });
        byId("browse").onclick = function () {
            var icon = byId("profile-icon-path");
            var r = z.call("chooseIconFile", {current:icon.value});
            if (!r.ok) return;
            draft.iconIndex = r.iconIndex || 0;
            icon.value = r.path;
            icon.oninput();
        };
        flags(panel, draft, false);
        updateButtons();
    }
    function profileList() {
        var list = byId("profile-list");
        if (!list) return;
        var records = z.profiles().map(function (p) {
            return {name:p.name, label:p.name + " (" + (p.windowCount || 0) + ")"};
        });
        function command(action, item) {
            if (action === "edit") z.selectProfile(item.name);
            if (action === "delete") dialog.show(T("message.confirm-delete") + " " + item.name, function () { z.deleteProfile(item.name); });
        }
        ZionJSTemplate.rows(list,records,{
            command:command,
            selected:function (item) { return z.selProfile() === item.name; },
            choose:command
        });
    }
    var releaseSplit;
    function profiles() {
        byId("new").onclick = function () {
            z.setSelProfile(null);
            profileList();
            beginForm({name:"",appName:"",enabled:true,showInTray:true});
        };
        byId("save").onclick = function () {
            if (!draft) return;
            var bad = function (v) { return v != null && (!isFinite(v) || v < 0 || v !== Math.floor(v)); };
            if (bad(draft.complexity) || bad(draft.transparency) || draft.transparency > 9) {
                status(T("profile.complexity") + " >= 0, " + T("profile.transparency"));
                return;
            }
            z.saveProfile(draft);
        };
        byId("revert").onclick = z.revertProfile;
        byId("delete").onclick = function () {
            var name = z.selProfile();
            if (name) dialog.show(T("message.confirm-delete") + " " + name, function () { z.deleteProfile(name); });
        };
        z.refreshProfiles(false);
        editor();
        // The splitter applies its width and lays out the whole window.
        // Mount it last so it measures the final form visibility and values.
        var prefs = z.boot().uiPrefs || {};
        releaseSplit = ZionJSTemplate.splitter(byId("split-divider"), byId("profile-list"),
            prefs.splitWidth, function (width) {
                persistWidth("splitWidth",width);
            });
    }
    var render = {options: options, windows: windows, activewin: activewin, profiles: profiles, logs: logs};
    function show(name) {
        if (!tabs.has(name)) return;
        dialog.dismiss();
        z.startStopLogTimer(false);
        z.setActiveTab(name);
        if (releaseSplit) { releaseSplit(); releaseSplit = null; }
        tabs.select(name);
        render[name]();
        if (name !== "profiles") ZuiLayout.refresh();
    }
    z.subscribe("status", status);
    z.subscribe("theme", applyTheme);
    z.subscribe("i18n", function () { if (window.__wkeReady) { ZionJSTemplate.syncWindow(z.boot().language); show(z.activeTab()); } });
    z.subscribe("logs", renderLogs);
    z.subscribe("windows", function () { if (byId("managed")) renderWindows(); });
    z.subscribe("shell", renderShell);
    z.subscribe("activewin", function () { if (byId("active")) renderWindows(); });
    z.subscribe("windowsChanged", function () {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(function () {
            if (z.activeTab() === "windows") z.refreshWindows();
            if (z.activeTab() === "activewin") z.refreshActiveWindows();
        }, 60);
    });
    z.subscribe("profiles", profileList);
    z.subscribe("profile", beginForm);
    z.subscribe("form", function () { snapshot = JSON.stringify(draft); updateButtons(); });
    z.subscribe("editor", function (shown) { if (!shown) { draft = null; editor(); } });
    z.subscribe("finderPick", function (data) {
        picked = data.hwnd;
        search = "";
        if (byId("active")) show("activewin");
    });
    z.subscribe("navigate", function (target) {
        clearTimeout(intentTimer);
        intentTimer = setTimeout(function () {
            show(target.tab);
            if (target.draft) {
                var data = target.draft;
                z.setSelProfile(null);
                profileList();
                beginForm({name:data.appName,appName:data.appName,classPattern:data.className || "",
                    titlePattern:data.title || "",enabled:true,showInTray:true});
            } else if (target.profileName) z.selectProfile(target.profileName);
        }, 0);
    });
    ZionJS.on("onSwitchPage", function (data) { if (data) show(data.page); });
    window.__probe = function () {
        return JSON.stringify({ok:!!window.__wkeReady,activeTab:z.activeTab(),tabs:byId("tabs").children.length,
            options:document.querySelectorAll("#page input[type=checkbox]").length,errors:window.__subErrors});
    };
    ZionJS.on("probe", function () {
        function center(node) {
            if (!node) return null;
            var r = node.getBoundingClientRect();
            return [(r.left+r.right)/2, (r.top+r.bottom)/2];
        }
        function point(selector) { return center(document.querySelector(selector)); }
        var controls = {
            width: innerWidth, theme: document.body.className,
            themes: z.boot().themes, themePoint: point("#theme"),
            points: [].map.call(document.querySelectorAll("#tabs button,input[name=singleClickActivate]"), function (el) {
                return center(el).concat(!!el.checked);
            }),
            checks: [].map.call(document.querySelectorAll("#checks .check input"), center),
            active: point("#active tbody tr[window-handle] td"), menu: byId("menu").offsetWidth,
            editor: point("#filter,#log-text"), editActions: document.querySelectorAll("#menu button").length,
            autoLayouts: document.querySelectorAll("[vfl]").length,
            layoutStats: window.ZuiAutoLayout ? ZuiAutoLayout.stats() : null,
            buttons: [point("#minimize"),point("#maximize"),point("#close")], error: window.__zionjsError
        };
        ZionJS.call("probeResult", {controls:JSON.stringify(controls), result:window.__probe()});
    });
    function start() {
        if (window.__wkeReady) return;
        z.initialize();
        if (!z.boot() || !z.boot().options) throw Error("getBootstrap failed");
        var brand = z.brand();
        ZionJSTemplate.windowBrand(brand.version, brand.appIcon);
        applyTheme();
        show("options");
        window.__wkeReady = true;
        ZionJS.call("appReady");
    }
    ZionJS.ready(start);
})(window.ZAPP);
