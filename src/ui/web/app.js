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
    function setStatus(msg) {
        $("status").textContent = msg || "";
        var fb = $("footerBar");
        if (fb) fb.style.display = msg ? "" : "none";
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
    function onLanguageChange() {
        var r = call("setLanguage", { language: this.value });
        if (r && r.ok) setStatus(T("msg.saved"));
    }

    function onLogLevelChange() {
        var r = call("setLogLevel", { level: this.value });
        if (r && r.ok) {
            setStatus(T("msg.saved"));
            if (BOOT) BOOT.logLevel = r.minLevel || this.value;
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
    function onOptionChanged() {
        var o = {};
        var checkboxes = document.querySelectorAll("#optChecks input[data-opt]");
        for (var i = 0; i < checkboxes.length; i++) {
            o[checkboxes[i].getAttribute("data-opt")] = checkboxes[i].checked;
        }
        var si = parseInt($("scanInterval").value, 10);
        var args = { options: o };
        if (!isNaN(si)) args.scanIntervalMs = si;
        var r = call("setOptions", args);
        if (r && r.ok) {
            setStatus(T("msg.saved"));
            applyUiStyle();
            if (BOOT) {
                for (var k in o) { if (BOOT.options) BOOT.options[k] = o[k]; }
                if (!isNaN(si)) BOOT.scanIntervalMs = si;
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

    function renderShellIcons() {
        var tbody = $("shellRows");
        if (!tbody) return;
        tbody.innerHTML = "";
        var box = $("shellBox");
        if (box) box.style.display = SHELL_ENABLED ? "" : "none";
        if (!SHELL_ICONS.length) return;
        for (var i = 0; i < SHELL_ICONS.length; i++) {
            (function (s) {
                var tr = document.createElement("tr");
                tr.appendChild(cell(s.tooltip || s.iconKey));
                var td = document.createElement("td");
                var cb = ZW98UI.checkbox();
                cb.checked = !!s.hidden;
                cb.addEventListener("change", function () {
                    call("setShellIconHidden", { iconKey: s.iconKey, hidden: cb.checked });
                    refreshShellOnly();
                });
                td.appendChild(cb);
                tr.appendChild(td);
                tbody.appendChild(tr);
            })(SHELL_ICONS[i]);
        }
        // 经典模式下列宽跟随容器：清除历史内联宽并重算，避免表宽超出被裁切
        if (document.body.getAttribute("data-ui") === "classic")
            resetColWidthsUi();
    }

    function refreshShellOnly() {
        var sr = call("getShellIcons");
        SHELL_ICONS = (sr && sr.icons) || [];
        renderShellIcons();
    }

    // ---------- 自定义右键菜单（屏蔽网页默认菜单） ----------
    document.addEventListener("contextmenu", function (e) {
        // 日志/关于等文本框：放行原生右键菜单（含复制）
        if (e.target && e.target.closest && e.target.closest("zwin98-textbox"))
            return;
        var tr = (e.target && e.target.closest) ? e.target.closest("tr") : null;
        var tbody = tr ? tr.parentElement : null;
        var tid = tbody ? tbody.id : "";
        if (tid !== "awRows" && tid !== "winRows" && tid !== "shellRows") {
            e.preventDefault();
            return;
        }
        e.preventDefault();
        var items = [];
        if (tid === "awRows") {
            var hwnd = parseInt(tr.getAttribute("data-hwnd"), 10);
            var wManaged = tr.getAttribute("data-managed") === "1";
            var wProfile = tr.getAttribute("data-profile") || "";
            items.push({ label: T("btn.restore"), fn: function () { call("windowAction", { hwnd: hwnd, action: "restore" }); refreshActiveLater(); } });
            items.push({ label: T("btn.minimizeWin"), fn: function () { call("windowAction", { hwnd: hwnd, action: "minimize" }); refreshActiveLater(); } });
            items.push({ label: T("btn.closeWin"), fn: function () { call("windowAction", { hwnd: hwnd, action: "close" }); refreshActiveLater(); } });
            items.push({ sep: true });
            if (wManaged && wProfile) {
                items.push({ label: T("btn.editProfile"), fn: function () { call("openProfile", { name: wProfile }); } });
            } else {
                items.push({ label: T("btn.manageWin"), fn: function () { var r = call("manageWindow", { hwnd: hwnd }); if (r && r.ok) { refreshWindows(); refreshActiveLater(); } } });
                items.push({ label: T("btn.configWin"), fn: function () {
                    var r = call("manageWindow", { hwnd: hwnd });
                    if (r && r.ok && r.profileName) call("openProfile", { name: r.profileName });
                    refreshWindows();
                } });
            }
        } else if (tid === "winRows") {
            var wh = parseInt(tr.getAttribute("data-hwnd"), 10);
            var prof = tr.getAttribute("data-profile") || "";
            var rowHidden = tr.getAttribute("data-hidden") === "1";
            var rowShowTray = tr.getAttribute("data-showtray") !== "0";
            items.push({ label: T("btn.restore"), fn: function () { call("windowAction", { hwnd: wh, action: "restore" }); refreshWindows(); } });
            if (!rowHidden)
                items.push({ label: T("btn.hideWin"), fn: function () { call("windowAction", { hwnd: wh, action: "hide" }); refreshWindows(); } });
            items.push({ label: T("btn.closeWin"), fn: function () { call("windowAction", { hwnd: wh, action: "close" }); refreshWindows(); } });
            if (prof) {
                items.push({ sep: true });
                items.push({ label: T("btn.showInTray") + (rowShowTray ? " ✓" : ""), fn: function () {
                    call("toggleProfile", { name: prof, field: "showInTray", value: !rowShowTray });
                    refreshWindows();
                } });
                items.push({ label: T("btn.editProfile"), fn: function () { call("openProfile", { name: prof }); } });
            }
        } else {
            var row = tbody ? null : null;
            var sKey = null;
            var sHidden = false;
            for (var i = 0; i < SHELL_ICONS.length; i++) {
                var el = tbody.children[i];
                if (el === tr) { sKey = SHELL_ICONS[i].iconKey; sHidden = SHELL_ICONS[i].hidden; }
            }
            if (sKey) {
                items.push({
                    label: sHidden ? T("btn.showIcon") : T("btn.hideIcon"),
                    fn: function () {
                        call("setShellIconHidden", { iconKey: sKey, hidden: !sHidden });
                        refreshShellOnly();
                    }
                });
            }
        }
        menu().show(e.clientX, e.clientY, items);
    });

    function refreshActiveLater() {
        if (ACTIVE_TAB === "activewin") setTimeout(refreshActiveWindows, 250);
    }

    // ---------- 无边框窗口 chrome：窗口实例由 ui 层创建并注入原生适配 ----------
    function bindWindowChrome() {
        if (window.initWindowChrome) window.initWindowChrome();
    }

    function splitWidthNow() {
        var left = document.querySelector("zwin98-splitleft");
        return left ? Math.round(left.getBoundingClientRect().width) : 0;
    }

    function tableWidths(table) {
        if (!table || !table.getAttribute("data-col-custom")) return "";
        var cols = table.querySelectorAll("colgroup col");
        var parts = [];
        for (var i = 0; i < cols.length; i++) {
            var w = parseInt(cols[i].style.width, 10);
            if (!(w >= 40)) return "";
            parts.push(w);
        }
        return parts.join(",");
    }

    function awColWidthsValue() { return tableWidths($("awTable")); }

    document.addEventListener("mousedown", function (e) {
        if (!window.__mdLog) window.__mdLog = [];
        var tn = e.target ? (e.target.className && e.target.className.baseVal !== undefined ? "svg" : String(e.target.className || e.target.tagName)) : "?";
        window.__mdLog.push(tn);
        if (window.__mdLog.length > 6) window.__mdLog.shift();
    }, true);

    document.addEventListener("mousemove", function (e) {
        if (!window.__mmLog) window.__mmLog = [];
        window.__mmLog.push(Math.round(e.clientX) + "," + Math.round(e.clientY));
        if (window.__mmLog.length > 8) window.__mmLog.shift();
    }, true);

    function saveUiPrefs() {
        call("setUiPrefs", {
            splitWidth: splitWidthNow(),
            awColWidths: tableWidths($("awTable")),
            winColWidths: tableWidths($("winTable")),
            shellColWidths: tableWidths($("shellTable"))
        });
    }

    function restoreColWidths(table, widthsStr) {
        if (!table || !widthsStr) return;
        var cols = table.querySelectorAll("colgroup col");
        var ths = table.querySelectorAll("thead th");
        var arr = String(widthsStr).split(",");
        if (arr.length !== cols.length || arr.length !== ths.length) return;
        for (var i = 0; i < arr.length; i++)
            if (!(parseInt(arr[i], 10) >= 40)) return;
        var sum = 0;
        for (var j = 0; j < arr.length; j++) {
            cols[j].style.width = parseInt(arr[j], 10) + "px";
            sum += parseInt(arr[j], 10);
        }
        table.style.tableLayout = "fixed";
        table.style.width = sum + "px";
        table.setAttribute("data-col-custom", "1");
    }

    function renderWindows() {
        var tbody = $("winRows");
        window.__wrDbg = "tbody=" + (tbody ? "y" : "n")
            + " hosts=" + document.querySelectorAll("zwin98-grid").length
            + " hostKids=" + (function () {
                var h = document.querySelector("zwin98-grid");
                return h ? h.childElementCount : -1;
            })()
            + " inBody=" + (document.body.innerHTML.indexOf("winRows") >= 0)
            + " allIds=" + document.querySelectorAll("[id]").length
            + " tbls=" + document.querySelectorAll("zwin98-grid table").length
            + " tbodys=" + document.querySelectorAll("tbody").length
            + " theads=" + document.querySelectorAll("thead").length
            + " snip=" + (function () {
                var d = document.createElement("div");
                d.innerHTML = "<table><thead><tr><th><span>x</span></th></tr></thead><tbody id=\"snipTbody\"></tbody></table>";
                return "kids=" + d.childElementCount + " tbody=" + (d.querySelector("#snipTbody") ? "y" : "n")
                    + " tbl=" + (d.firstElementChild ? d.firstElementChild.tagName : "-");
            })()
            + " snip2=" + (function () {
                var src = "<zwin98-grid><colgroup><col></colgroup><thead><tr><th><span>x</span></th></tr></thead><tbody id=\"snip2Tb\"></tbody></zwin98-grid>";
                var d = document.createElement("div");
                d.innerHTML = src;
                var before = "kids=" + d.firstElementChild.childElementCount;
                d.innerHTML = src;
                document.body.appendChild(d);
                var after = "kids=" + d.firstElementChild.childElementCount
                    + " tb=" + (d.querySelector("#snip2Tb") ? "y" : "n");
                d.parentNode.removeChild(d);
                return before + " detached / " + after + " attached";
            })()
            + " first=" + (function () {
                var h = document.querySelector("zwin98-grid");
                return h ? h.outerHTML.substring(0, 500) : "?";
            })();
        tbody.innerHTML = "";
        ZW98UI.setVisible($("winScroll"), true);
        if (!WINDOWS.length) return;
        for (var i = 0; i < WINDOWS.length; i++) {
            (function (w) {
                var tr = document.createElement("tr");
                tr.setAttribute("data-hwnd", String(w.hwnd));
                tr.setAttribute("data-profile", w.profileName || "");
                tr.setAttribute("data-hidden", w.hidden ? "1" : "0");
                tr.setAttribute("data-showtray", w.showInTray ? "1" : "0");
                var wtd = document.createElement("td");
                wtd.className = "clip";
                if (w.icon) {
                    var wim = document.createElement("img");
                    wim.className = "icon16";
                    wim.src = w.icon;
                    wtd.appendChild(wim);
                    wtd.appendChild(document.createTextNode(" "));
                }
                wtd.appendChild(document.createTextNode(w.title || ""));
                tr.appendChild(wtd);
                tr.appendChild(cell(w.appName || ""));
                tr.appendChild(cell(w.profileName || ""));

                var stateTd = document.createElement("td");
                stateTd.appendChild(document.createTextNode(w.hidden ? T("st.hidden") : T("st.visible")));
                if (w.temporary) {
                    var tag = ZW98UI.tag(T("st.temporary"));
                    stateTd.appendChild(document.createTextNode(" "));
                    stateTd.appendChild(tag);
                }
                tr.appendChild(stateTd);

                var actTd = document.createElement("td");
                var btn = ZW98UI.button(T("btn.restore"));
                btn.addEventListener("click", function () {
                    call("restoreWindow", { hwnd: w.hwnd });
                    refreshWindows();
                });
                actTd.appendChild(btn);
                tr.appendChild(actTd);
                tbody.appendChild(tr);
            })(WINDOWS[i]);
        }
    }

    function cell(text) {
        var td = document.createElement("td");
        td.textContent = text;
        td.className = "clip";
        return td;
    }

    // ---------- 活动窗口页 ----------
    var ACTIVE_WINDOWS = [];

    function refreshActiveWindows() {
        var r = call("getActiveWindows");
        ACTIVE_WINDOWS = (r && r.windows) || [];
        renderActiveWindows();
    }

    function renderActiveWindows() {
        var filter = ($("awSearch").value || "").toLowerCase();
        var tbody = $("awRows");
        tbody.innerHTML = "";
        var shown = 0;
        for (var i = 0; i < ACTIVE_WINDOWS.length; i++) {
            var w = ACTIVE_WINDOWS[i];
            var hay = ((w.title || "") + " " + (w.className || "") + " " + (w.appName || "")).toLowerCase();
            if (filter && hay.indexOf(filter) < 0) continue;
            shown++;
            (function (w) {
                var tr = document.createElement("tr");
                tr.setAttribute("data-hwnd", String(w.hwnd));
                tr.setAttribute("data-app", w.appName || "");
                tr.setAttribute("data-class", w.className || "");
                tr.setAttribute("data-title", w.title || "");
                tr.setAttribute("data-managed", w.managed ? "1" : "0");
                tr.setAttribute("data-profile", w.profileName || "");
                if (w.managed) tr.className = "managed";
                var ttd = document.createElement("td");
                if (w.icon) {
                    var im = document.createElement("img");
                    im.className = "icon16";
                    im.src = w.icon;
                    ttd.appendChild(im);
                    ttd.appendChild(document.createTextNode(" "));
                }
                ttd.appendChild(document.createTextNode(w.title || ""));
                tr.appendChild(ttd);
                tr.appendChild(cell(w.className || ""));
                tr.appendChild(cell(w.appName || ""));
                tr.appendChild(cell(w.x + "," + w.y + " " + w.w + "x" + w.h));
                tr.appendChild(cell(w.handler || ""));
                tbody.appendChild(tr);
            })(w);
        }
        ZW98UI.setVisible($("awScroll"), true);
    }

    // ---------- 关于页 ----------
    function renderAbout() {
        var av = $("aboutVersion");
        if (av) av.textContent = BOOT ? (BOOT.version || "") : "";
    }

    // ---------- Profile 页 ----------
    function refreshProfiles(keepSelection) {
        var r = call("getProfiles");
        PROFILES = (r && r.profiles) || [];
        renderProfileList();
        if (keepSelection && SEL_PROFILE) selectProfile(SEL_PROFILE, true);
    }

    function renderProfileList() {
        var ul = $("profileList");
        ul.innerHTML = "";
        for (var i = 0; i < PROFILES.length; i++) {
            (function (p) {
                var li = ZW98UI.listItem(p.name === SEL_PROFILE);

                var main = document.createElement("div");
                main.className = "profile-main";
                main.textContent = p.name + "  (" + p.windowCount + ")";
                main.addEventListener("click", function () { selectProfile(p.name); });
                li.appendChild(main);

                var del = ZW98UI.button("×");
                del.className += " profile-del";
                del.title = T("btn.deleteProfile");
                del.addEventListener("click", function (ev) {
                    ev.stopPropagation();
                    showConfirm(T("msg.confirmDelete"), function () {
                        call("deleteProfile", { name: p.name });
                        if (SEL_PROFILE === p.name) { SEL_PROFILE = null; showEditor(false); }
                        refreshProfiles(false);
                        refreshWindows();
                    });
                });
                li.appendChild(del);
                ul.appendChild(li);
            })(PROFILES[i]);
        }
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

    function showEditor(show) {
        if (show) $("profileEditor").removeAttribute("visible");
        else $("profileEditor").setAttribute("visible", "false");
        $("profileEmpty").setAttribute("visible", show ? "false" : "true");
        if (show) ZW98UI.fixOptSpans($("pfFlags"));
    }

    function fillProfileForm(p) {
        $("pfName").value = p.name || "";
        $("pfAppName").value = p.appName || "";
        $("pfClassPattern").value = p.classPattern || "";
        $("pfTitlePattern").value = p.titlePattern || "";
        $("pfIconPath").value = p.iconPath || "";
        $("pfIconIndex").value = String(p.iconIndex || 0);
        $("pfComplexity").value = p.complexity || 0;
        var tr = p.transparency || 0;
        ZW98UI.setSlider($("pfTransparency"), tr);
        $("pfWindowCount").textContent = String(p.windowCount || 0);
        $("pfName").title = T("tip.pf.name");
        $("pfAppName").title = T("tip.pf.appName");
        $("pfClassPattern").title = T("tip.pf.classPattern");
        $("pfTitlePattern").title = T("tip.pf.titlePattern");
        $("pfIconPath").title = T("tip.pf.iconPath");
        $("pfComplexity").title = T("tip.pf.complexity");
        $("pfTransparency").title = T("tip.pf.transparency");

        var box = $("pfFlags");
        box.innerHTML = "";
        for (var g = 0; g < FLAG_GROUPS.length; g++) {
            (function (grp) {
                var wrap = ZW98UI.group(T(grp.label));
                wrap.classList.add("flag-group");
                var grid = document.createElement("zwin98-optgrid");
                for (var i = 0; i < grp.keys.length; i++) {
                    (function (key) {
                        var label = document.createElement("zwin98-checkrow");
                        label.title = T("tip." + key);
                        var cb = ZW98UI.checkbox();
                        cb.checked = !!p[key];
                        cb.setAttribute("data-pf", key);
                        label.appendChild(cb);
                        var ftxt = document.createElement("zwin98-opttext");
                        ftxt.textContent = T("pf." + key);
                        label.appendChild(ftxt);
                        grid.appendChild(label);
                    })(grp.keys[i]);
                }
                wrap.appendChild(grid);
                box.appendChild(wrap);
            })(FLAG_GROUPS[g]);
        }
        ZW98UI.fixOptSpans(box);
    }

    function readProfileForm() {
        var p = {
            name: $("pfName").value.trim(),
            appName: $("pfAppName").value.trim().toUpperCase(),
            classPattern: $("pfClassPattern").value.trim(),
            titlePattern: $("pfTitlePattern").value.trim(),
            iconPath: $("pfIconPath").value.trim(),
            iconIndex: parseInt($("pfIconIndex").value, 10) || 0,
            complexity: parseInt($("pfComplexity").value, 10) || 0,
            transparency: parseInt($("pfTransparency").value, 10) || 0
        };
        var cbs = document.querySelectorAll("#pfFlags input[data-pf]");
        for (var i = 0; i < cbs.length; i++) {
            p[cbs[i].getAttribute("data-pf")] = cbs[i].checked;
        }
        return p;
    }

    function saveProfile() {
        var p = readProfileForm();
        if (!p.name) { setStatus(T("msg.nameRequired")); return; }
        if (!p.appName) { setStatus(T("msg.appNameRequired")); return; }
        var orig = SEL_PROFILE;
        var r = call("saveProfile", { profile: p, origName: orig || "" });
        if (r && r.ok) {
            setStatus(T("msg.saved"));
            SEL_PROFILE = p.name;
            refreshProfiles(true);
            snapshotForm();
        } else {
            setStatus((r && r.error) || T("msg.loadFailed"));
        }
    }

    var FORM_SNAPSHOT = "";
    function snapshotForm() {
        FORM_SNAPSHOT = JSON.stringify(readProfileForm());
        updateEditorButtons();
    }

    function updateEditorButtons() {
        var dirty = JSON.stringify(readProfileForm()) !== FORM_SNAPSHOT;
        var sv = $("buttonSaveProfile");
        var rv = $("buttonRevertProfile");
        if (sv) sv.disabled = !dirty;
        if (rv) rv.disabled = !dirty;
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

    function refreshLogs() {
        var r = call("getLogs", { count: 300 });
        var raw = (r && r.lines) || [];
        var lines = [];
        for (var i = 0; i < raw.length; i++) {
            var s = String(raw[i]).replace(/\s+$/, "");
            if (s.length) lines.push(s);
        }
        var pre = $("logText");
        if (!pre) return;
        pre.innerHTML = "";
        for (var j = 0; j < lines.length; j++) {
            var span = document.createElement("span");
            var cls = logLineClass(lines[j]);
            if (cls) span.className = cls;
            span.appendChild(document.createTextNode(lines[j]));
            pre.appendChild(span);
            if (j < lines.length - 1)
                pre.appendChild(document.createTextNode("\n"));
        }
        pre.scrollTop = pre.scrollHeight;
        $("logMeta").textContent = T("lbl.minLevel") + ": " + (r.minLevel || "-") +
            "    " + T("lbl.logFile") + ": " + (r.logFilePath || "-");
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
        $("version").textContent = BOOT.version || "";
        var bi = $("brandIcon");
        if (bi && BOOT.appIcon) bi.src = BOOT.appIcon;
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
        saveUiPrefs: saveUiPrefs,
        restoreColWidths: restoreColWidths,
        /* 探针（probe.js）经公共 API 驱动真实应用所需的最小表面。 */
        $: $,
        call: call,
        menu: menu,
        tableWidths: tableWidths,
        awColWidthsValue: awColWidthsValue,
        fillProfileForm: fillProfileForm,
        saveProfile: saveProfile,
        showConfirm: showConfirm,
        hideConfirm: hideConfirm,
        deleteProfile: deleteProfile
    };

    window.onAllReady(function () {
        BOOT = call("getBootstrap");
        applyBootstrap();
        bindWindowChrome();
        menu().autoHide();
        var splitCtrl = ZW98UI.splitterController($("splitDivider"));
        if (splitCtrl) splitCtrl.onResize = function () { saveUiPrefs(); };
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

        /* 元素可能尚未由页面构建产出（首次挂载时序）；空安全绑定避免 null 异常。 */
        function bindEl(id, ev, fn) { var el = $(id); if (el) el.addEventListener(ev, fn); }

        bindEl("languageSelect", "change", onLanguageChange);
        bindEl("logLevelSelect", "change", onLogLevelChange);
        bindEl("scanInterval", "change", onOptionChanged);
        bindEl("buttonRefreshWindows", "click", refreshWindows);
        bindEl("buttonSaveProfile", "click", saveProfile);
        bindEl("buttonDeleteProfile", "click", deleteProfile);
        bindEl("buttonRefreshLogs", "click", refreshLogs);
        bindEl("autoRefreshChk", "change", startStopLogTimer);
        bindEl("buttonOpenLogFolder", "click", function () { call("openLogFolder"); });
        bindEl("aboutRepoLink", "click", onRepoLinkClick);
        bindEl("buttonRefreshActive", "click", refreshActiveWindows);
        bindEl("awSearch", "input", renderActiveWindows);
        bindEl("awFinder", "change", function () {
            call("setFinderMode", { on: this.checked });
        });
        bindEl("buttonImportPredef", "click", onImportPredef);
        bindEl("buttonExportSettings", "click", onExportSettings);
        bindEl("buttonUninstall", "click", onUninstall);
        bindEl("buttonRevertProfile", "click", revertProfile);
        bindEl("buttonBrowseIcon", "click", function () {
            var r = call("chooseIconFile", { current: $("pfIconPath").value });
            if (r && r.ok && r.path) {
                $("pfIconPath").value = r.path;
                $("pfIconIndex").value = String(r.iconIndex || 0);
                updateEditorButtons();
            }
        });
        bindEl("profileEditor", "input", function () {
            updateEditorButtons();
        });
        bindEl("profileEditor", "change", updateEditorButtons);
    });

    // ---------- 调试探针：实现已移至 probe.js（产品业务层不内含探针） ----------
    if (window.__installProbe) window.__installProbe();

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
