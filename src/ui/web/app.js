// trayit 主窗口逻辑：选项 / 托管窗口 / Profile 编辑器 / 日志
(function () {
    "use strict";

    var S = {};
    var BOOT = null;
    var WINDOWS = [];
    var PROFILES = [];
    var SHELL_ICONS = [];
    var SHELL_ENABLED = true;
    var SEL_PROFILE = null;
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

    function T(key) { return (S && S[key]) ? S[key] : key; }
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

    // ---------- 通用：i18n 静态文案 ----------
    function applyStaticI18n() {
        var els = document.querySelectorAll("[data-i18n]");
        for (var i = 0; i < els.length; i++) {
            els[i].textContent = T(els[i].getAttribute("data-i18n"));
        }
        var phs = document.querySelectorAll("[data-i18n-ph]");
        for (var j = 0; j < phs.length; j++) {
            phs[j].placeholder = T(phs[j].getAttribute("data-i18n-ph"));
        }
    }

    // ---------- 选项页 ----------
    // 固定 200px 列网格 + JS 精确逐行排布：按文案宽度升序（短项前排），
    // 行内放不下（含跨列项）顺延下一行，行尾留空可接受、行中不留洞
    window.__reflow = function () {
        fixOptSpans($("optChecks"));
        fixOptSpans($("pfFlags"));
    };

    // Win98 紧凑主题开关：body[data-ui=classic] 同时挂载 zwin98ui.css
    // （wieslawsoltes/Win98 视觉基础）与 style.css 覆盖层
    // 调试：选中 Profile 列表首项（截图验证编辑器布局用）
    window.__pickFirstProfile = function () {
        var li = $("profileList").querySelector("li");
        if (!li) return false;
        var main = li.querySelector(".profile-main") || li;
        main.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        return true;
    };

    // 窗口尺寸变化后重排网格/列宽/编辑器，保证滚动条状态即时正确
    window.addEventListener("resize", function () {
        __reflow();
        try {
            if (typeof ACTIVE_TAB !== "undefined" && ACTIVE_TAB === "profiles") refreshProfiles(true);
        } catch (eR) { }
    });

    // 失焦态/窗口 chrome 能力已入 zwin98ui.js（ZW98UI.initWindowChrome）

    // 主题切换后清除保存的内联列宽并按新容器宽度重算，避免横向溢出滚动条
    function resetColWidthsUi() {
        var tids = ["winTable", "awTable", "shellTable"];
        for (var i = 0; i < tids.length; i++) {
            var t = $(tids[i]);
            if (!t) continue;
            var ths = t.querySelectorAll("th");
            for (var j = 0; j < ths.length; j++) ths[j].style.width = "";
            var cols = t.querySelectorAll("colgroup col");
            for (var k = 0; k < cols.length; k++) cols[k].style.width = "";
            t.style.width = "";
        }
        fillLastVisible();
    }

    function applyUiStyle() {
        var cls = (BOOT && BOOT.options && BOOT.options.uiClassic) ? "classic" : "web";
        document.body.setAttribute("data-ui", cls);
        resetColWidthsUi();
        __reflow();
    }

    function fixOptSpans(root) {
        if (!root) return;
        var grids = root.querySelectorAll(".opt-grid");
        var G = document.body.getAttribute("data-ui") === "classic" ? 8 : 20;
        // 全页统一列模板：同 root 下所有分组共用同一组轨道宽，跨组列位置对齐
        var cw = 0;
        for (var g = 0; g < grids.length; g++) {
            var p = grids[g].parentNode;
            var c = p ? p.clientWidth - 24 : grids[g].clientWidth;
            if (c > cw) cw = c;
        }
        if (!cw) return;
        var per = [];
        var wMax = 0;
        var i = 0;
        for (g = 0; g < grids.length; g++) {
            var labels = grids[g].querySelectorAll("label.inline");
            var arr = [];
            for (i = 0; i < labels.length; i++) {
                var txt0 = labels[i].querySelector(".opt-text");
                if (txt0 && txt0.offsetWidth) arr.push({ el: labels[i], w: txt0.offsetWidth });
            }
            if (!arr.length) { per.push(null); continue; }
            // 有零宽 label（字符串/布局未就绪）时跳过本组，保留上次排布，避免漏排项被 grid 自动放置错位
            if (labels.length !== arr.length) { per.push(null); continue; }
            arr.sort(function (a, b) { return a.w - b.w; });
            if (arr[arr.length - 1].w > wMax) wMax = arr[arr.length - 1].w;
            per.push(arr);
        }
        if (!wMax) return;
        // 统一项宽：等宽轨道 T；列数由全页平均文案宽度定（跨组同模板→对齐）
        var wAvg = 0;
        var nAll = 0;
        for (g = 0; g < per.length; g++) {
            if (!per[g]) continue;
            for (i = 0; i < per[g].length; i++) { wAvg += per[g][i].w; nAll++; }
        }
        if (!nAll) return;
        wAvg /= nAll;
        // P 下限 130/偏移 40：恢复 4 列（此前下限 150 使 880 宽退化为 3 列）
        var P = Math.max(130, Math.min(300, wAvg + 40));
        var C = Math.floor((cw + G) / (P + G));
        if (C < 1) C = 1;
        var T = Math.floor((cw - (C - 1) * G) / C);
        var isLong = function (it) { return it.k > 1; };
        var rowsAll = [];
        for (g = 0; g < grids.length; g++) {
            rowsAll.push(null);
            var arr2 = per[g];
            if (!arr2) continue;
            for (i = 0; i < arr2.length; i++) {
                arr2[i].k = arr2[i].w > T ? 2 : 1;
                if (arr2[i].k > C) arr2[i].k = C;
            }
            var rows = [];
            var row = null, col = 1;
            for (i = 0; i < arr2.length; i++) {
                var k = arr2[i].k;
                if (row && col + k - 1 > C) { row = null; col = 1; }
                if (!row) { row = []; rows.push(row); }
                row.push(arr2[i]);
                col += k;
            }
            var fixHeads = function () {
                for (var pass = 0; pass < rows.length + 2; pass++) {
                    var badRow = -1;
                    for (var r3 = 0; r3 < rows.length; r3++)
                        if (rows[r3].length && isLong(rows[r3][0])) { badRow = r3; break; }
                    if (badRow < 0) break;
                    var donor = -1;
                    for (var q3 = badRow - 1; q3 >= 0; q3--)
                        if (rows[q3].length >= 2 && !isLong(rows[q3][rows[q3].length - 1])) { donor = q3; break; }
                    if (donor < 0) break;
                    var moved = rows[donor].pop();
                    rows[badRow].unshift(moved);
                    if (rows[donor].length === 0) rows.splice(donor, 1);
                }
            };
            fixHeads();
            rowsAll[g] = rows;
        }
        // 等宽轨道：所有分组同一模板，列位置跨组跨行对齐；长项 span2 放行末
        for (g = 0; g < grids.length; g++) {
            var grid = grids[g];
            grid.style.gridTemplateColumns = "repeat(" + C + ", minmax(0, 1fr))";
            // 98 模式复选框 input 与 label 为兄弟节点：清空网格前暂存 input，放置时先 input 后 label 保持相邻
            var inMap = {};
            var cbsOld = grid.querySelectorAll("input[type=checkbox]");
            for (var c0 = 0; c0 < cbsOld.length; c0++)
                if (cbsOld[c0].id) inMap[cbsOld[c0].id] = cbsOld[c0];
            grid.innerHTML = "";
            var rowsG2 = rowsAll[g];
            if (!rowsG2) continue;
            for (var r9 = 0; r9 < rowsG2.length; r9++) {
                var col2 = 1;
                for (var q9 = 0; q9 < rowsG2[r9].length; q9++) {
                    rowsG2[r9][q9].el.style.gridRow = String(r9 + 1);
                    rowsG2[r9][q9].el.style.gridColumn =
                        col2 + " / span " + rowsG2[r9][q9].k;
                    col2 += rowsG2[r9][q9].k;
                    var fid9 = rowsG2[r9][q9].el.getAttribute
                        ? rowsG2[r9][q9].el.getAttribute("for") : null;
                    if (fid9 && inMap[fid9]) grid.appendChild(inMap[fid9]);
                    grid.appendChild(rowsG2[r9][q9].el);
                }
            }
        }
        window.__fixDbg = (window.__fixDbg || "") + " C=" + C + " T=" + T + " cw=" + cw + " [" +
            rowsAll.map(function (r) {
                return r ? r.map(function (x) { return x.map(function (it) { return it.k; }).join(""); }).join(",") : "-";
            }).join(" | ") + "]";
    }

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
    function rebindOptionsPage() {
        var ls = $("languageSelect");
        if (ls) ls.addEventListener("change", onLanguageChange);
        var lv = $("logLevelSelect");
        if (lv) lv.addEventListener("change", onLogLevelChange);
        var si = $("scanInterval");
        if (si) si.addEventListener("change", onOptionChanged);
        var rl = $("aboutRepoLink");
        if (rl) rl.addEventListener("click", onRepoLinkClick);
        var bi = $("btnImportPredef");
        if (bi) bi.addEventListener("click", onImportPredef);
        var be = $("btnExportSettings");
        if (be) be.addEventListener("click", onExportSettings);
        var bu = $("btnUninstall");
        if (bu) bu.addEventListener("click", onUninstall);
    }

    window.__onRiotOptionsMount = function () {
        applyStaticI18n();
        renderRuntimeSelects();
        if (BOOT) $("scanInterval").value = BOOT.scanIntervalMs || 3000;
        fixOptSpans($("optChecks"));
        renderAbout();
        rebindOptionsPage();
    };

    window.onRiotOption = function (key, checked) {
        onOptionChanged();
    };

    function renderOptions() {
        if (window.RIOTUI && window.ui) {
            window.ui.show(T, OPT_GROUPS, (BOOT && BOOT.options) || {});
            return;
        }
        var box = $("optChecks");
        box.innerHTML = "";
        var o = (BOOT && BOOT.options) || {};
        for (var g = 0; g < OPT_GROUPS.length; g++) {
            (function (grp) {
                var wrap = ZW98UI.group(T(grp.label));
                wrap.classList.add("flag-group");
                var grid = document.createElement("div");
                grid.className = "opt-grid";
                for (var i = 0; i < grp.keys.length; i++) {
                    (function (key) {
                        var label = document.createElement("label");
                        label.className = "inline";
                        label.title = T("tip." + key);
                        var cb = ZW98UI.checkbox();
                        cb.checked = !!o[key];
                        cb.setAttribute("data-opt", key);
                        cb.addEventListener("change", onOptionChanged);
                        label.appendChild(cb);
                        var otxt = document.createElement("span");
                        otxt.className = "opt-text";
                        otxt.textContent = T("opt." + key);
                        label.appendChild(otxt);
                        grid.appendChild(label);
                    })(grp.keys[i]);
                }
                wrap.appendChild(grid);
                box.appendChild(wrap);
            })(OPT_GROUPS[g]);
        }
        if (BOOT) $("scanInterval").value = BOOT.scanIntervalMs || 3000;
        fixOptSpans(box);
    }

    function onOptionChanged() {
        var o = {};
        var cbs = document.querySelectorAll("#optChecks input[data-opt]");
        for (var i = 0; i < cbs.length; i++) {
            o[cbs[i].getAttribute("data-opt")] = cbs[i].checked;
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

    function renderRuntimeSelects() {
        if (!BOOT) return;
        var langSel = $("languageSelect");
        langSel.innerHTML = "";
        var langs = BOOT.languages || [];
        for (var i = 0; i < langs.length; i++) {
            var op = document.createElement("option");
            op.value = langs[i].name;
            op.textContent = langs[i].displayName || langs[i].name;
            if (langs[i].name === BOOT.language) op.selected = true;
            langSel.appendChild(op);
        }
        var levelSel = $("logLevelSelect");
        levelSel.innerHTML = "";
        var levels = BOOT.logLevels || [];
        for (var j = 0; j < levels.length; j++) {
            var op2 = document.createElement("option");
            op2.value = levels[j];
            op2.textContent = levels[j];
            if (levels[j] === BOOT.logLevel) op2.selected = true;
            levelSel.appendChild(op2);
        }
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
        if (!SHELL_ICONS.length) {
            $("shellEmpty").style.display = "block";
            $("shellTable").style.display = "none";
            return;
        }
        $("shellEmpty").style.display = "none";
        $("shellTable").style.display = "table";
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
    function hideCtxMenu() {
        var m = $("ctxMenu");
        if (m) m.className = ZW98UI.CLS.menuHidden;
    }

    function showCtxMenu(x, y, items) {
        var m = $("ctxMenu");
        m.innerHTML = "";
        for (var i = 0; i < items.length; i++) {
            (function (it) {
                if (it.sep) {
                    m.appendChild(ZW98UI.sep());
                    return;
                }
                var b = ZW98UI.el("button", null, it.label);
                b.addEventListener("click", function () {
                    hideCtxMenu();
                    it.fn();
                });
                m.appendChild(b);
            })(items[i]);
        }
        m.className = ZW98UI.CLS.menu;
        var mw = m.offsetWidth;
        var mh = m.offsetHeight;
        m.style.left = Math.max(4, Math.min(x, window.innerWidth - mw - 4)) + "px";
        m.style.top = Math.max(4, Math.min(y, window.innerHeight - mh - 4)) + "px";
    }

    document.addEventListener("contextmenu", function (e) {
        // 日志/关于等文本框：放行原生右键菜单（含复制）
        if (e.target && e.target.closest && e.target.closest(".log-text"))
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
        showCtxMenu(e.clientX, e.clientY, items);
    });

    document.addEventListener("mousedown", function (e) {
        var m = $("ctxMenu");
        if (m && m.className.indexOf("hidden") < 0 && !m.contains(e.target))
            hideCtxMenu();
    });
    window.addEventListener("blur", hideCtxMenu);

    function refreshActiveLater() {
        if (ACTIVE_TAB === "activewin") setTimeout(refreshActiveWindows, 250);
    }

    // ---------- 无边框窗口 chrome：标题栏拖动 / 最小化最大化关闭 / 边缘 resize ----------
    var GLYPH_MAX = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 3.5h9v9h-9zM5 5v6h6V5z"/></svg>';
    var GLYPH_RESTORE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 2.5h8v8h-1.6V4.1H5.5zM2.5 5.5h8v8h-8zM4.1 7.1v4.8h4.8V7.1z"/></svg>';

    function syncWindowGlyph() {
        var st = call("getWindowState", {});
        var b = $("windowToggleMaximize");
        if (b) b.innerHTML = (st && st.maximized) ? GLYPH_RESTORE : GLYPH_MAX;
    }

    function bindWindowChrome() {
        ZW98UI.initWindowChrome({ call: call, syncGlyph: syncWindowGlyph, minSize: { w: 880, h: 637 } });
    }

    function splitWidthNow() {
        var left = document.querySelector(".split-left");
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

    function readSpecs(cols, ths) {
        var spec = [];
        var allPx = true;
        for (var i = 0; i < cols.length; i++) {
            var st = cols[i].style.width || "";
            if (/^\d+px$/.test(st)) spec.push(parseInt(st, 10));
            else allPx = false;
        }
        if (!allPx) {
            spec = [];
            for (var j = 0; j < ths.length; j++) spec.push(Math.round(ths[j].getBoundingClientRect().width));
        }
        return spec;
    }

    function bindColResize(table) {
        if (!table) return;
        var cols = table.querySelectorAll("colgroup col");
        var ths = table.querySelectorAll("thead th");
        if (!cols.length || !ths.length) return;
        for (var k = 0; k < ths.length; k++) {
            if (!ths[k].querySelector(".th-resize")) {
                var hd = document.createElement("span");
                hd.className = "th-resize";
                hd.setAttribute("data-idx", String(k));
                ths[k].appendChild(hd);
            }
        }
        if (table.getAttribute("data-drag-init")) return;
        table.setAttribute("data-drag-init", "1");
        table.addEventListener("mousedown", function (e) {
            window.__mdCount = (window.__mdCount || 0) + 1;
            if (e.which !== 1) return;
            var h = e.target && e.target.closest ? e.target.closest(".th-resize") : null;
            if (!h) return;
            window.__hdCount = (window.__hdCount || 0) + 1;
            e.preventDefault();
            var idx = parseInt(h.getAttribute("data-idx"), 10);
            var startX = e.clientX;
            var startY = e.clientY;
            var armed = false;
            table.setAttribute("data-dragging", "1");
            table.removeAttribute("data-overflow-ok");
            var startW = 0;
            var startLastW = 0;
            var restStart = 0;
            var containerW = 0;
            var lastIdx = ths.length - 1;
            // 首次 mousemove 才快照+归一化：纯点击零副作用（不跳宽度）
            function armOnce(ev) {
                if (armed) return;
                armed = true;
                var spec = readSpecs(cols, ths);
                var sum = 0;
                for (var m = 0; m < spec.length; m++) {
                    cols[m].style.width = spec[m] + "px";
                    sum += spec[m];
                }
                table.style.tableLayout = "fixed";
                table.style.width = sum + "px";
                table.setAttribute("data-col-custom", "1");
                var parentW = table.parentNode ? table.parentNode.clientWidth : 0;
                containerW = parentW > 0 ? parentW : sum;
                startW = spec[idx];
                startLastW = spec[lastIdx];
                restStart = sum - startLastW;
            }
            function onMove(ev) {
                try {
                armOnce(ev);
                var dx = ev.clientX - startX;
                if (idx === lastIdx) {
                    // 末列自己的手柄：末列直接变宽/变窄，可超出容器（横向滚动展示）
                    var wl = startLastW + dx;
                    if (wl < 60) wl = 60;
                    if (wl > 4000) wl = 4000;
                    var specAll = readSpecs(cols, ths);
                    specAll[lastIdx] = wl;
                    var sumAll = 0;
                    for (var q = 0; q < specAll.length; q++) { cols[q].style.width = specAll[q] + "px"; sumAll += specAll[q]; }
                    table.style.width = sumAll + "px";
                    window.__moveDbg = "LAST wl=" + wl + " sum=" + sumAll;
                    return;
                }
                // 中间列：本列变，末列反向补偿；末列到 60 下限后表格超宽（横向滚动展示）
                var w = startW + dx;
                if (w < 60) w = 60;
                if (w > 4000) w = 4000;
                var lastW = startLastW - dx;
                if (lastW < 60) { lastW = 60; w = startW + (startLastW - 60); }
                if (w > 4000) w = 4000;
                var specAll2 = readSpecs(cols, ths);
                specAll2[idx] = w;
                specAll2[lastIdx] = lastW;
                var sumAll2 = 0;
                for (var q2 = 0; q2 < specAll2.length; q2++) { cols[q2].style.width = specAll2[q2] + "px"; sumAll2 += specAll2[q2]; }
                table.style.width = sumAll2 + "px";
                window.__moveDbg = "idx=" + idx + " dx=" + dx + " w=" + w + " lastW=" + lastW + " sum=" + sumAll2;
                } catch (ed) { window.__dragErr = String(ed && ed.message); }
            }
            function onUp() {
                document.removeEventListener("mousemove", onMove);
                document.removeEventListener("mouseup", onUp);
                table.setAttribute("data-dragging", "0");
                if (armed) {
                    var sp = readSpecs(cols, ths);
                    var sumUp = 0;
                    for (var z = 0; z < sp.length; z++) sumUp += sp[z];
                    var pwUp = table.parentNode ? table.parentNode.clientWidth : 0;
                    if (pwUp > 0 && sumUp > pwUp + 2) table.setAttribute("data-overflow-ok", "1");
                    saveUiPrefs();
                    fillLastVisible();
                }
            }
            document.addEventListener("mousemove", onMove);
            document.addEventListener("mouseup", onUp);
        });
    }

    // 末列填充容器剩余宽度，避免列表右侧留白（仅补留白；拖拽期间跳过；超宽不回 snap）
    function fillLastColumn(table) {
        if (!table || !table.offsetParent) return;
        if (table.getAttribute("data-dragging") === "1") return;
        var cols = table.querySelectorAll("colgroup col");
        var ths = table.querySelectorAll("thead th");
        if (cols.length < 2 || ths.length !== cols.length) return;
        var parentW = table.parentNode ? table.parentNode.clientWidth : 0;
        if (parentW <= 0) return;
        var lastIdx = cols.length - 1;
        var spec = [];
        var hasPct = false;
        for (var i = 0; i < cols.length; i++) {
            var st = cols[i].style.width || "";
            if (/^\d+px$/.test(st)) spec.push(parseInt(st, 10));
            else { hasPct = true; spec.push(Math.round(ths[i].getBoundingClientRect().width)); }
        }
        if (hasPct) {
            var sum0 = 0;
            for (var k = 0; k < spec.length; k++) sum0 += spec[k];
            table.style.tableLayout = "fixed";
            for (var m = 0; m < spec.length; m++) cols[m].style.width = spec[m] + "px";
            table.style.width = sum0 + "px";
            table.setAttribute("data-col-custom", "1");
        }
        var others = 0;
        for (var j = 0; j < lastIdx; j++) others += spec[j];
        var lastSpec = spec[lastIdx];
        var sumAll = others + lastSpec;
        var changed = hasPct;
        // 列宽只随手动拖变：超宽不压缩（留横向滚动条），留白才补末列
        if (sumAll >= parentW - 2) {
            if (changed) table.style.width = sumAll + "px";
            return;
        }
        var target = parentW - others;
        if (target < 60) target = 60;
        cols[lastIdx].style.width = target + "px";
        table.style.width = (others + target) + "px";
        table.setAttribute("data-col-custom", "1");
        saveUiPrefs();
    }

    function fillLastVisible() {
        fillLastColumn($("awTable"));
        fillLastColumn($("winTable"));
        fillLastColumn($("shellTable"));
    }

    function applyUiPrefs() {
        var prefs = (BOOT && BOOT.uiPrefs) || {};
        var left = document.querySelector(".split-left");
        if (left && prefs.splitWidth >= 180 && prefs.splitWidth <= 600)
            left.style.flex = "0 0 " + prefs.splitWidth + "px";
        restoreColWidths($("awTable"), prefs.awColWidths);
        restoreColWidths($("winTable"), prefs.winColWidths);
        restoreColWidths($("shellTable"), prefs.shellColWidths);
        bindColResize($("awTable"));
        bindColResize($("winTable"));
        bindColResize($("shellTable"));
        if (document.body.getAttribute("data-ui") === "classic") resetColWidthsUi();
    }

    function bindSplitDivider() {
        var div = $("splitDivider");
        var left = document.querySelector(".split-left");
        if (!div || !left) return;
        div.addEventListener("mousedown", function (e) {
            if (e.which !== 1) return;
            e.preventDefault();
            var startX = e.clientX;
            var startW = left.getBoundingClientRect().width;
            function onMove(ev) {
                var w = startW + (ev.clientX - startX);
                if (w < 180) w = 180;
                if (w > 600) w = 600;
                left.style.flex = "0 0 " + w + "px";
            }
            function onUp() {
                document.removeEventListener("mousemove", onMove);
                document.removeEventListener("mouseup", onUp);
                saveUiPrefs();
            }
            document.addEventListener("mousemove", onMove);
            document.addEventListener("mouseup", onUp);
        });
    }

    // 行选中高亮（与 hover 高亮区分）
    function bindRowSelect(tr, tbodyId) {
        tr.addEventListener("click", function () {
            var rows = document.querySelectorAll("#" + tbodyId + " tr");
            for (var i = 0; i < rows.length; i++) rows[i].className = "";
            tr.className = "sel";
        });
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
        $("winEmpty").style.display = "none";
        $("winTable").style.display = "table";
        $("winScroll").style.display = "";
        if (!WINDOWS.length) {
            var tr0 = document.createElement("tr");
            var td0 = document.createElement("td");
            td0.colSpan = 5;
            td0.className = "empty-cell";
            td0.textContent = T("msg.noWindows");
            tr0.appendChild(td0);
            tbody.appendChild(tr0);
            return;
        }
        for (var i = 0; i < WINDOWS.length; i++) {
            (function (w) {
                var tr = document.createElement("tr");
                tr.setAttribute("data-hwnd", String(w.hwnd));
                tr.setAttribute("data-profile", w.profileName || "");
                tr.setAttribute("data-hidden", w.hidden ? "1" : "0");
                tr.setAttribute("data-showtray", w.showInTray ? "1" : "0");
                bindRowSelect(tr, "winRows");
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
                bindRowSelect(tr, "awRows");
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
        $("awEmpty").style.display = "none";
        $("awTable").style.display = "table";
        $("awScroll").style.display = "";
        if (!shown) {
            var tr0 = document.createElement("tr");
            var td0 = document.createElement("td");
            td0.colSpan = 7;
            td0.className = "empty-cell";
            td0.textContent = T("msg.noActiveWindows");
            tr0.appendChild(td0);
            tbody.appendChild(tr0);
        }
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
        $("profileEditor").className = show ? "editor" : "editor hidden";
        $("profileEmpty").style.display = show ? "none" : "block";
        if (show) fixOptSpans($("pfFlags"));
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
        $("pfTransparency").value = tr;
        $("pfTransparencyVal").textContent = String(tr);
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
                var grid = document.createElement("div");
                grid.className = "opt-grid";
                for (var i = 0; i < grp.keys.length; i++) {
                    (function (key) {
                        var label = document.createElement("label");
                        label.className = "inline";
                        label.title = T("tip." + key);
                        var cb = ZW98UI.checkbox();
                        cb.checked = !!p[key];
                        cb.setAttribute("data-pf", key);
                        label.appendChild(cb);
                        var ftxt = document.createElement("span");
                        ftxt.className = "opt-text";
                        ftxt.textContent = T("pf." + key);
                        label.appendChild(ftxt);
                        grid.appendChild(label);
                    })(grp.keys[i]);
                }
                wrap.appendChild(grid);
                box.appendChild(wrap);
            })(FLAG_GROUPS[g]);
        }
        fixOptSpans(box);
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
        var sv = $("btnSaveProfile");
        var rv = $("btnRevertProfile");
        if (sv) sv.disabled = !dirty;
        if (rv) rv.disabled = !dirty;
    }

    function revertProfile() {
        if (SEL_PROFILE) selectProfile(SEL_PROFILE, false);
        else fillProfileForm({ name: "", appName: "", classPattern: "", titlePattern: "", iconPath: "", complexity: 0, transparency: 0, windowCount: 0 });
        snapshotForm();
    }

    var CONFIRM_CB = null;
    function showConfirm(msg, cb) {
        $("confirmMsg").textContent = msg;
        CONFIRM_CB = cb;
        $("confirmMask").className = "confirm-mask";
    }
    function hideConfirm() {
        $("confirmMask").className = "confirm-mask hidden";
        CONFIRM_CB = null;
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

    function switchTab(name) {
        ACTIVE_TAB = name;
        if (!window.__switchLog) window.__switchLog = [];
        window.__switchLog.push(name);
        if (window.__switchLog.length > 6) window.__switchLog.shift();
        ZW98UI.setTabActive(document.querySelectorAll(".tab"), name);
        var pages = document.querySelectorAll(".page");
        for (var j = 0; j < pages.length; j++) {
            pages[j].className = (pages[j].id === "page-" + name) ? "page active" : "page";
        }
        if (name === "windows") refreshWindows();
        if (name === "options") fixOptSpans($("optChecks"));
        if (name === "profiles") refreshProfiles(true);
        if (name === "options") refreshLogs();
        if (name === "activewin") refreshActiveWindows();
        if (name === "options") renderAbout();
        fillLastVisible();
        setTimeout(fillLastVisible, 0);
        setTimeout(fillLastVisible, 60);
    }

    // ---------- 启动 ----------
    function applyBootstrap() {
        S = BOOT.strings || {};
        applyStaticI18n();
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

    window.onAllReady(function () {
        BOOT = call("getBootstrap");
        applyBootstrap();
        bindWindowChrome();
        bindSplitDivider();
        applyUiPrefs();
        refreshLogs();
        fillLastVisible();
        window.addEventListener("resize", function () {
            setTimeout(function () {
                fillLastVisible();
                fixOptSpans($("optChecks"));
                fixOptSpans($("pfFlags"));
            }, 150);
        });

        // tab 按钮
        var tabs = document.querySelectorAll(".tab");
        for (var i = 0; i < tabs.length; i++) {
            (function (btn) {
                btn.addEventListener("click", function () {
                    switchTab(btn.getAttribute("data-tab"));
                });
            })(tabs[i]);
        }

        $("languageSelect").addEventListener("change", onLanguageChange);

        $("logLevelSelect").addEventListener("change", onLogLevelChange);

        $("scanInterval").addEventListener("change", onOptionChanged);
        $("btnRefreshWindows").addEventListener("click", refreshWindows);
        $("btnSaveProfile").addEventListener("click", saveProfile);
        $("btnDeleteProfile").addEventListener("click", deleteProfile);
        $("btnRefreshLogs").addEventListener("click", refreshLogs);
        $("autoRefreshChk").addEventListener("change", startStopLogTimer);
        $("btnOpenLogFolder").addEventListener("click", function () { call("openLogFolder"); });
        var repoLink = $("aboutRepoLink");
        if (repoLink) repoLink.addEventListener("click", onRepoLinkClick);

        $("btnRefreshAW").addEventListener("click", refreshActiveWindows);
        $("awSearch").addEventListener("input", renderActiveWindows);
        $("awFinder").addEventListener("change", function () {
            call("setFinderMode", { on: this.checked });
        });
        $("btnImportPredef").addEventListener("click", onImportPredef);
        $("btnExportSettings").addEventListener("click", onExportSettings);
        $("btnUninstall").addEventListener("click", onUninstall);
        $("btnRevertProfile").addEventListener("click", revertProfile);
        $("btnBrowseIcon").addEventListener("click", function () {
            var r = call("chooseIconFile", { current: $("pfIconPath").value });
            if (r && r.ok && r.path) {
                $("pfIconPath").value = r.path;
                $("pfIconIndex").value = String(r.iconIndex || 0);
                updateEditorButtons();
            }
        });
        $("confirmOk").addEventListener("click", function () {
            var f = CONFIRM_CB;
            hideConfirm();
            if (f) f();
        });
        $("confirmCancel").addEventListener("click", hideConfirm);
        $("profileEditor").addEventListener("input", function (e) {
            if (e.target && e.target.id === "pfTransparency")
                $("pfTransparencyVal").textContent = e.target.value;
            updateEditorButtons();
        });
        $("profileEditor").addEventListener("change", updateEditorButtons);
    });

    // ---------- 调试探针（原生 WM_APP+13 触发，验证页面真实渲染状态） ----------
    window.__jsErr = "";
    window.addEventListener("error", function (e) {
        window.__jsErr += " [" + e.message + "@" + e.lineno + "]";
    });
    window.__probe = function () {
        try {
            return __probeInner();
        } catch (e) {
            var st = String((e && e.stack) || "").split("\n");
            return { probeErr: String((e && e.message) || e), at: st[1] || st[2] || "?", jsErr: window.__jsErr, dbg: window.__wrDbg };
        }
    };
    function __probeInner() {
        var _prevTab = ACTIVE_TAB;
        window.__mdLog = [];
        window.__switchLog = [];
        if (_prevTab !== "windows") switchTab("windows");
        var tabs = [];
        var tabEls = document.querySelectorAll(".tab");
        for (var i = 0; i < tabEls.length; i++) tabs.push(tabEls[i].textContent);
        var shellRoundTrip = "n/a";
        try {
            var lr = call("getShellIcons");
            var ll = (lr && lr.icons) || [];
            var self = null;
            for (var a = 0; a < ll.length; a++) if (ll[a].iconKey === "self") self = ll[a];
            if (!self) shellRoundTrip = "no-self";
            else {
                var target = !self.hidden;
                var wr = call("setShellIconHidden", { iconKey: "self", hidden: target });
                var ar = call("getShellIcons");
                var al = (ar && ar.icons) || [];
                var now = null;
                for (var b = 0; b < al.length; b++) if (al[b].iconKey === "self") now = al[b];
                call("setShellIconHidden", { iconKey: "self", hidden: self.hidden });
                var fr = call("getShellIcons");
                var fl = (fr && fr.icons) || [];
                var fin = null;
                for (var c = 0; c < fl.length; c++) if (fl[c].iconKey === "self") fin = fl[c];
                shellRoundTrip = "setOk=" + (wr && wr.ok) +
                    " applied=" + !!(now && now.hidden === target) +
                    " restored=" + !!(fin && fin.hidden === self.hidden);
            }
        } catch (e) { shellRoundTrip = "err:" + e.message; }
        // 复现用户点击后的延迟刷新路径（windows TAB 下 onWindowsChanged → setTimeout refreshWindows）
        try { if (typeof window.onWindowsChanged === "function") window.onWindowsChanged(null);         } catch (e2) { shellRoundTrip += " /onWCerr:" + e2.message; }
        var iconStats = "n/a";
        var uiPrefsEcho = null;
        var brandPixel = "n/a";
        var dragTest = "n/a";
        var logSelect = "n/a";
        var logLayout = "n/a";
        try {
            var lt = document.querySelector(".log-text");
            logSelect = lt ? getComputedStyle(lt).userSelect : "no-el";
        } catch (e6) { logSelect = "err:" + e6.message; }
        try {
            var prevTabL = ACTIVE_TAB;
            if (prevTabL !== "logs") switchTab("logs");
            var lt2 = document.getElementById("logText");
            var ls2 = document.getElementById("logSection");
            var pg2 = document.getElementById("page-logs");
            var mn2 = document.querySelector("main");
            function rr2(el) { var b = el.getBoundingClientRect(); return Math.round(b.left) + ".." + Math.round(b.right) + "h" + Math.round(b.height); }
            logLayout = "pre=" + rr2(lt2) + " sc=" + lt2.scrollWidth + "/" + lt2.clientWidth + " ov=" + getComputedStyle(lt2).overflow +
                " sec=" + rr2(ls2) + " page=" + rr2(pg2) + " main=" + rr2(mn2) +
                " inner=" + window.innerWidth + " docSW=" + document.documentElement.scrollWidth;
            if (prevTabL !== "logs") switchTab(prevTabL);
        } catch (e8) { logLayout = "err:" + e8.message; }
        var resizeAll = "n/a";
        var handleXY = "n/a";
        var handleAudit = "n/a";
        var actHandleXY = "n/a";
        var actColW0 = 0;
        var actName = "n/a";
        var activeTabDbg = "n/a";
        try {
            handleAudit = "resizes=" + document.querySelectorAll(".th-resize").length +
                " awInit=" + ($("awTable") ? $("awTable").getAttribute("data-drag-init") : "noel") +
                " winInit=" + ($("winTable") ? $("winTable").getAttribute("data-drag-init") : "noel") +
                " shellInit=" + ($("shellTable") ? $("shellTable").getAttribute("data-drag-init") : "noel");
            var actTbl = $("awTable");
            actName = "aw";
            if (ACTIVE_TAB === "windows") { actTbl = $("winTable"); actName = "win"; }
            else if (ACTIVE_TAB === "options") { actTbl = $("shellTable"); actName = "shell"; }
            var actTh0 = actTbl ? actTbl.querySelectorAll("thead th")[0] : null;
            var actHd = actTh0 ? actTh0.querySelector(".th-resize") : null;
            activeTabDbg = String(ACTIVE_TAB);
            if (actHd) {
                var ar = actHd.getBoundingClientRect();
                actHandleXY = Math.round(ar.left + ar.width / 2) + "," + Math.round(ar.top + ar.height / 2);
                actColW0 = Math.round(actTh0.getBoundingClientRect().width);
            }
        } catch (e10) { handleAudit = "err:" + e10.message; }
        try {
            function mk2(type, x, y) {
                return new MouseEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    clientX: x,
                    clientY: y,
                    button: 0
                });
            }
            function dragTable(tid, dx) {
                var tbl = $(tid);
                if (!tbl) return tid + ":noel";
                var th0 = tbl.querySelectorAll("thead th")[0];
                var hd = th0 ? th0.querySelector(".th-resize") : null;
                if (!hd) return tid + ":nohd";
                var rr = th0.getBoundingClientRect();
                var hr = hd.getBoundingClientRect();
                var hx = Math.round(hr.left + hr.width / 2);
                var hy = Math.round(hr.top + hr.height / 2);
                var before = Math.round(rr.width);
                hd.dispatchEvent(mk2("mousedown", hx, hy));
                document.dispatchEvent(mk2("mousemove", hx + dx, hy));
                document.dispatchEvent(mk2("mouseup", hx + dx, hy));
                var after = Math.round(tbl.querySelectorAll("thead th")[0].getBoundingClientRect().width);
                return tid + ":" + (after - before);
            }
            var prevT3 = ACTIVE_TAB;
            switchTab("windows");
            var r1 = dragTable("winTable", 40);
            var r2 = dragTable("shellTable", -30);
            if (prevT3 !== ACTIVE_TAB) switchTab(prevT3);
            resizeAll = r1 + " " + r2;
        } catch (e9) { resizeAll = "err:" + e9.message; }
        var matrixTest = "n/a";
        var listScroll = "n/a";
        var optCheck = "n/a";
        var optFit = "n/a";
        var colMem = "n/a";
        var pfRename = "n/a";
        var detDiag = "n/a";
        var trayDiag = "n/a";
        try {
            function mk3(type, x, y) {
                return new MouseEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    clientX: x,
                    clientY: y,
                    button: 0
                });
            }
            function dragCol(tbl, idx, dx) {
                var ths2 = tbl.querySelectorAll("thead th");
                var hd2 = ths2[idx].querySelector(".th-resize");
                if (!hd2) return "?:?";
                var rr = ths2[idx].getBoundingClientRect();
                var hr2 = hd2.getBoundingClientRect();
                var hx = Math.round(hr2.left + hr2.width / 2);
                var hy = Math.round(hr2.top + hr2.height / 2);
                var b0 = Math.round(rr.width);
                var lastB = Math.round(ths2[ths2.length - 1].getBoundingClientRect().width);
                hd2.dispatchEvent(mk3("mousedown", hx, hy));
                document.dispatchEvent(mk3("mousemove", hx + dx, hy));
                document.dispatchEvent(mk3("mouseup", hx + dx, hy));
                var a0 = Math.round(tbl.querySelectorAll("thead th")[idx].getBoundingClientRect().width);
                var lastA = Math.round(tbl.querySelectorAll("thead th")[ths2.length - 1].getBoundingClientRect().width);
                return (a0 - b0) + "/" + (lastA - lastB);
            }
            var prevM = ACTIVE_TAB;
            var parts = [];
            var t = $("awTable");
            switchTab("activewin");
            var n = t.querySelectorAll("thead th").length;
            var s = "aw:";
            for (var ci = 0; ci < n; ci++) s += " c" + ci + dragCol(t, ci, 40) + "," + dragCol(t, ci, -40);
            parts.push(s);
            var t2 = $("winTable");
            switchTab("windows");
            var n2 = t2.querySelectorAll("thead th").length;
            var s2 = "win:";
            for (var cj = 0; cj < n2; cj++) s2 += " c" + cj + dragCol(t2, cj, 40) + "," + dragCol(t2, cj, -40);
            parts.push(s2);
            var t3 = $("shellTable");
            var n3 = t3.querySelectorAll("thead th").length;
            var s3 = "shell:";
            for (var ck = 0; ck < n3; ck++) s3 += " c" + ck + dragCol(t3, ck, 40) + "," + dragCol(t3, ck, -40);
            parts.push(s3);
            if (prevM !== ACTIVE_TAB) switchTab(prevM);
            matrixTest = parts.join(" ");
        } catch (e11) { matrixTest = "err:" + e11.message; }
        try {
            var ls = [];
            var lids = ["awScroll", "winScroll"];
            for (var li = 0; li < lids.length; li++) {
                var le = $(lids[li]);
                if (!le) { ls.push(lids[li] + ":none"); continue; }
                var lt = le.querySelector("table");
                ls.push(lids[li] + ":cw" + le.clientWidth + "/sw" + le.scrollWidth + "/ch" + le.clientHeight + "/sh" + le.scrollHeight + " ox=" + getComputedStyle(le).overflowX + " tbl=" + (lt ? lt.offsetWidth + "/" + lt.style.width : "-"));
            }
            var le3 = $("shellTable").parentNode;
            ls.push("shell:cw" + le3.clientWidth + "/sw" + le3.scrollWidth + " ox=" + getComputedStyle(le3).overflowX + " tbl=" + $("shellTable").offsetWidth + "/" + $("shellTable").style.width);
            listScroll = ls.join(" | ");
        } catch (e12) { listScroll = "err:" + e12.message; }
        try {
            var og = document.querySelectorAll("#optChecks fieldset.flag-group").length;
            var oc = document.querySelectorAll("#optChecks input[data-opt]").length;
            optCheck = "groups=" + og + " checks=" + oc;
        } catch (e13) { optCheck = "err:" + e13.message; }
        try {
            var prevO = ACTIVE_TAB;
            if (prevO !== "options") switchTab("options");
            var pg = $("page-options");
            var ah = $("aboutHelp");
            optFit = "page sh" + pg.scrollHeight + "/ch" + pg.clientHeight + " aboutH " + ah.clientHeight + "/sh" + ah.scrollHeight;
            if (prevO !== "options") switchTab(prevO);
        } catch (e14) { optFit = "err:" + e14.message; }
        try {
            var pairs = [["awTable", "awColWidths"], ["winTable", "winColWidths"], ["shellTable", "shellColWidths"]];
            var cm = [];
            for (var pi = 0; pi < pairs.length; pi++) {
                var cs2 = $(pairs[pi][0]).querySelectorAll("colgroup col");
                var ws = [];
                for (var qi = 0; qi < cs2.length; qi++) ws.push(cs2[qi].style.width || "?");
                var ap = ws.join(",");
                var sv = (BOOT && BOOT.uiPrefs && BOOT.uiPrefs[pairs[pi][1]]) || "-";
                cm.push(pairs[pi][0] + " applied=" + ap + " saved=" + sv);
            }
            colMem = cm.join(" | ");
        } catch (e15) { colMem = "err:" + e15.message; }
        try {
            call("saveProfile", { profile: { name: "__zt1", appName: "NOTEPAD.EXE" }, origName: "" });
            call("saveProfile", { profile: { name: "__zt2", appName: "NOTEPAD.EXE" }, origName: "__zt1" });
            var pr1 = call("getProfiles");
            var lst1 = (pr1 && pr1.profiles) || [];
            var has1 = false, has2 = false;
            for (var ri = 0; ri < lst1.length; ri++) {
                if (lst1[ri].name === "__zt1") has1 = true;
                if (lst1[ri].name === "__zt2") has2 = true;
            }
            call("deleteProfile", { name: "__zt2" });
            pfRename = "oldGone=" + (!has1) + " newThere=" + has2;
        } catch (e16) { pfRename = "err:" + e16.message; }
        try {
            var mw = call("getManagedWindows");
            var mwl = (mw && mw.windows) || [];
            var aw2 = call("getActiveWindows");
            var awl2 = (aw2 && aw2.windows) || [];
            var gps = call("getProfiles");
            var gl = (gps && gps.profiles) || [];
            var ms = [];
            for (var mi = 0; mi < mwl.length; mi++) ms.push(String(mwl[mi].name || mwl[mi].title || "?"));
            var gs = [];
            for (var gi = 0; gi < gl.length; gi++) gs.push(String(gl[gi].name) + (gl[gi].enabled ? "+1" : "+0"));
            var as = [];
            for (var ai = 0; ai < awl2.length; ai++) {
                var an = String(awl2[ai].appName || awl2[ai].app || "?");
                if (an.toUpperCase().indexOf("115") >= 0) as.push(an + "/" + String(awl2[ai].className || "?") + "/" + String(awl2[ai].title || "?").substring(0, 60));
            }
            detDiag = "managed=" + mwl.length + "[" + ms.join(",") + "] active=" + awl2.length + " profiles=" + gs.join(",") + " actTop=" + as.join(",");
            if (awl2.length) detDiag += " first=" + JSON.stringify(awl2[0]);
        } catch (e17) { detDiag = "err:" + e17.message; }
        try {
            var td = call("getTrayDiag");
            var ss = [];
            var sl = (td && td.slots) || [];
            for (var ti = 0; ti < sl.length; ti++) ss.push(String(sl[ti].key) + (sl[ti].hidden ? "(h)" : ""));
            trayDiag = "cb=" + (td && td.cbCount) + " last=" + (td && td.lastCbTick) + " slots=[" + ss.join(",") + "]";
        } catch (e18) { trayDiag = "err:" + e18.message; }
        try {
            var awr = call("getActiveWindows");
            var awl = (awr && awr.windows) || [];
            var withIcon = 0;
            for (var q = 0; q < awl.length; q++)
                if (awl[q].icon && String(awl[q].icon).indexOf("data:image/png") === 0) withIcon++;
            iconStats = withIcon + "/" + awl.length;
            uiPrefsEcho = BOOT ? BOOT.uiPrefs : null;
            // setUiPrefs 双写验证新配置格式落盘
            var sw0 = (uiPrefsEcho && uiPrefsEcho.splitWidth) || 300;
            var aw0 = awColWidthsValue();
            var win0 = tableWidths($("winTable"));
            var shell0 = tableWidths($("shellTable"));
            call("setUiPrefs", { splitWidth: sw0 <= 599 ? sw0 + 1 : sw0 - 1, awColWidths: aw0, winColWidths: win0, shellColWidths: shell0 });
            call("setUiPrefs", { splitWidth: sw0, awColWidths: aw0, winColWidths: win0, shellColWidths: shell0 });
        } catch (e3) { iconStats = "err:" + e3.message; }
        try {
            var bi = $("brandIcon");
            if (bi && bi.complete && bi.naturalWidth) {
                var cv = document.createElement("canvas");
                cv.width = bi.naturalWidth; cv.height = bi.naturalHeight;
                var cx = cv.getContext("2d");
                cx.clearRect(0, 0, cv.width, cv.height);
                cx.drawImage(bi, 0, 0);
                var d0 = cx.getImageData(0, 0, 1, 1).data;
                var dc = cx.getImageData(Math.floor(cv.width / 2), Math.floor(cv.height / 2), 1, 1).data;
                var dl = cx.getImageData(Math.floor(cv.width * 0.2), Math.floor(cv.height * 0.5), 1, 1).data;
                var db = cx.getImageData(Math.floor(cv.width / 2), Math.floor(cv.height * 0.95), 1, 1).data;
                brandPixel = "corner a=" + d0[3] + " center a=" + dc[3] + "," + dc[0] + "," + dc[1] + "," + dc[2] +
                    " left a=" + dl[3] + "," + dl[0] + "," + dl[1] + "," + dl[2] +
                    " bottom a=" + db[3] + "," + db[0] + "," + db[1] + "," + db[2];
            } else brandPixel = "img-not-ready";
        } catch (e4) { brandPixel = "err:" + e4.message; }
        try {
            var prevTab2 = ACTIVE_TAB;
            switchTab("activewin");
            var tbl = $("awTable");
            var cols = tbl.querySelectorAll("colgroup col");
            var ths = tbl.querySelectorAll("thead th");
            if (ths.length >= 2 && cols.length >= 2) {
                var hd = ths[0].querySelector(".th-resize");
                function mkAt(type, x, y) {
                    return new MouseEvent(type, {
                        bubbles: true,
                        cancelable: true,
                        view: window,
                        clientX: x,
                        clientY: y,
                        button: 0
                    });
                }
                function dragAt(y, dx) {
                    if (!hd) return 0;
                    var rr = ths[0].getBoundingClientRect();
                    var hx = Math.round(rr.right);
                    var hy = Math.round(rr.top + rr.height / 2);
                    var before = Math.round(rr.width);
                    var lastBefore = Math.round(ths[ths.length - 1].getBoundingClientRect().width);
                    hd.dispatchEvent(mkAt("mousedown", hx, hy));
                    document.dispatchEvent(mkAt("mousemove", hx + dx, hy));
                    document.dispatchEvent(mkAt("mouseup", hx + dx, hy));
                    var after = Math.round(ths[0].getBoundingClientRect().width);
                    var lastAfter = Math.round(ths[ths.length - 1].getBoundingClientRect().width);
                    return (after - before) + "/" + (lastAfter - lastBefore);
                }
                var r0 = ths[0].getBoundingClientRect();
                var hd0 = ths[0].querySelector(".th-resize");
                if (hd0) {
                    var rh = hd0.getBoundingClientRect();
                    var efp = document.elementFromPoint(Math.round(rh.left + rh.width / 2), Math.round(r0.top + r0.height / 2));
                    dragTest = "hd=" + Math.round(rh.width) + "x" + Math.round(rh.height) +
                        " cur=" + getComputedStyle(hd0).cursor +
                        " efp=" + (efp ? (efp.tagName + "." + (efp.className || "")) : "null");
                    handleXY = Math.round(rh.left + rh.width / 2) + "," + Math.round(rh.top + rh.height / 2);
                } else dragTest = "no-handle";
                var tblGap = Math.round(tbl.parentNode.getBoundingClientRect().right) - Math.round(tbl.getBoundingClientRect().right);
                dragTest += " gap=" + tblGap;
                var dbgCols = [];
                for (var dc = 0; dc < cols.length; dc++) dbgCols.push(cols[dc].style.width || "-");
                dragTest += " tw=" + (tbl.style.width || "-") + " pw=" + (tbl.parentNode ? tbl.parentNode.clientWidth : 0) + " cs=" + dbgCols.join(",");
                if (hd0) {
                    var hx2 = Math.round(ths[0].getBoundingClientRect().right);
                    var hy2 = Math.round(r0.top + r0.height / 2);
                    var wb = Math.round(ths[0].getBoundingClientRect().width);
                    hd0.dispatchEvent(mkAt("mousedown", hx2, hy2));
                    document.dispatchEvent(mkAt("mouseup", hx2, hy2));
                    var wa = Math.round(ths[0].getBoundingClientRect().width);
                    hd0.dispatchEvent(mkAt("mousedown", hx2, hy2));
                    document.dispatchEvent(mkAt("mousemove", hx2 + 1, hy2));
                    document.dispatchEvent(mkAt("mouseup", hx2 + 1, hy2));
                    var wd = Math.round(ths[0].getBoundingClientRect().width);
                    dragTest += " click:" + (wa - wb) + " drag1:" + (wd - wa);
                }
                var dTop = dragAt(Math.round(r0.top) + 3, 50);
                var dBot = dragAt(Math.round(r0.bottom) - 3, 50);
                var dMid = dragAt(Math.round(r0.top + r0.height / 2), -30);
                dragTest += " top:" + dTop + " bottom:" + dBot + " shrMid:" + dMid;
            } else dragTest = "no-cols";
            if (prevTab2 !== "activewin") switchTab(prevTab2);
        } catch (e5) { dragTest = "err:" + e5.message; }
        var gridDbg = "n/a";
        try {
            var tabG = ACTIVE_TAB;
            if (tabG !== "options") switchTab("options");
            var grpsG = $("optChecks").querySelectorAll("fieldset.flag-group");
            var partsG = [];
            for (var giG = 0; giG < grpsG.length && giG < 2; giG++) {
                var contG = grpsG[giG].querySelector(".opt-grid");
                var rowDivs = contG.querySelectorAll(".opt-row");
                var rowInfo = "rows=" + rowDivs.length + " disp=" + getComputedStyle(contG).display;
                if (rowDivs.length) rowInfo += " first=" + rowDivs[0].children.length + " fd=" + getComputedStyle(rowDivs[0]).display;
                if (rowDivs.length && rowDivs[0].children.length)
                    rowInfo += " cellDisp=" + getComputedStyle(rowDivs[0].children[0]).display;
                partsG.push(rowInfo);
                var clG = contG.getBoundingClientRect().left;
                var labsG = contG.querySelectorAll("label.inline");
                var ppG = [];
                for (var liG = 0; liG < labsG.length; liG++) {
                    var rrG = labsG[liG].getBoundingClientRect();
                    ppG.push(Math.round(rrG.left - clG) + "/" + (labsG[liG].style.gridColumn || "-") + "/" + Math.round(rrG.top - contG.getBoundingClientRect().top));
                }
                partsG.push(ppG.join(" "));
            }
            gridDbg = partsG.join(" || ");
            if (tabG !== ACTIVE_TAB) switchTab(tabG);
        } catch (eG) { gridDbg = "err:" + eG.message; }
        window.__fixDbg = "";
        fixOptSpans($("optChecks"));
        fixOptSpans($("pfFlags"));
        var wideDbg = "n/a";
        try {
            function wideStat(sel) {
                var root = $(sel);
                if (!root) return "no-el";
                var labs = root.querySelectorAll("label.inline");
                if (!labs.length) return "empty";
                var nWide = 0, nWrap = 0;
                for (var wi = 0; wi < labs.length; wi++) {
                    if (labs[wi].style.gridColumn) nWide++;
                    var t = labs[wi].querySelector(".opt-text");
                    if (t && (t.offsetHeight > 26 || t.getClientRects().length > 1)) nWrap++;
                }
                return "wide=" + nWide + " wrap=" + nWrap;
            }
            var curTabW = ACTIVE_TAB;
            if (curTabW !== "options") switchTab("options");
            var optStat = wideStat("optChecks");
            if (curTabW !== "profiles") switchTab("profiles");
            var pfLi2 = document.querySelectorAll("#profileList .profile-main");
            if (pfLi2.length) pfLi2[0].click();
            else fillProfileForm({ name: "", appName: "", classPattern: "", titlePattern: "", iconPath: "", complexity: 0, transparency: 0, windowCount: 0 });
            var pfStat = wideStat("pfFlags");
            if (curTabW !== ACTIVE_TAB) switchTab(curTabW);
            wideDbg = "opt[" + optStat + "] pf[" + pfStat + "]";
        } catch (eW) { wideDbg = "err:" + eW.message; }
        if (_prevTab !== "windows") switchTab(_prevTab);
        var ovfDbg = "n/a";
        try {
            var de = document.documentElement;
            var vw = de.clientWidth;
            var worst = "";
            var worstD = 2;
            var all = document.querySelectorAll("*");
            for (var qo = 0; qo < all.length; qo++) {
                var elq = all[qo];
                var d = elq.scrollWidth - elq.clientWidth;
                if (d > worstD) {
                    worstD = d;
                    worst = elq.tagName + "#" + (elq.id || "") + "." + (elq.className || "") + " sw=" + elq.scrollWidth + "/cw=" + elq.clientWidth;
                }
            }
            var kids = [];
            var sec = document.getElementById("page-options");
            if (sec) {
                var ch = sec.querySelectorAll("*");
                for (var qk = 0; qk < ch.length && qk < 400; qk++) {
                    var rk = ch[qk].getBoundingClientRect();
                    if (rk.right > sec.getBoundingClientRect().right + 1)
                        kids.push(ch[qk].tagName + "#" + (ch[qk].id || "") + "." + (ch[qk].className || "") + "@" + Math.round(rk.right));
                }
            }
            ovfDbg = "sw=" + de.scrollWidth + "/vw=" + vw + " worst=" + (worst || "none") + " kids=" + (kids.join(";") || "none");
        } catch (eO) { ovfDbg = "err:" + eO.message; }
        var cb98 = "n/a";
        try {
            var cssW98l = document.querySelector('link[href="zwin98ui.css"]');
            var cb0 = document.querySelector("label.inline input[type=checkbox]");
            var det = "-";
            if (cb0) {
                var ccs = getComputedStyle(cb0);
                var lcs0 = getComputedStyle(cb0.parentNode);
                det = "accent=" + ccs.accentColor + " fontFamily=" + lcs0.fontFamily.substring(0, 40);
            }
            cb98 = "classicLink=" + (cssW98l ? "present" : "gone") + " ui=" +
                document.body.getAttribute("data-ui") + " " + det;
        } catch (eC) { cb98 = "err:" + eC.message; }
        var ox = [];
        try {
            var allEl = document.querySelectorAll("body *");
            for (var oi = 0; oi < allEl.length; oi++) {
                var oel = allEl[oi];
                var ocs = getComputedStyle(oel);
                if (oel.scrollWidth > oel.clientWidth + 2 && oel.clientWidth > 50 &&
                    ocs.overflowX !== "visible" && ocs.overflowX !== "hidden") {
                    var detO = "";
                    if (oel.id === "page-windows") {
                        var ce2 = oel.children;
                        var ws2 = [];
                        for (var ci = 0; ci < ce2.length; ci++)
                            if (ce2[ci].offsetWidth > 850) ws2.push((ce2[ci].id || ce2[ci].className) + ":" + ce2[ci].offsetWidth);
                        detO = " wide=" + (ws2.join(";") || "none");
                    }
                    if (oel.id === "winScroll") {
                        var ce = oel.firstElementChild;
                        detO = " child=" + (ce ? ce.tagName + "#" + ce.id + " ow=" + ce.offsetWidth + " stw=" + (ce.style ? ce.style.width : "-") : "none");
                        var ths = oel.querySelectorAll("thead th");
                        var ws = [];
                        for (var ti = 0; ti < ths.length; ti++) ws.push(ths[ti].offsetWidth);
                        detO += " thw=" + ws.join(",");
                        var ccs2 = getComputedStyle(ce);
                        detO += " cw=" + ccs2.width + " tl=" + ccs2.tableLayout +
                            " pad=" + getComputedStyle(oel).padding + " scrollPad=" + (oel.scrollWidth);
                    }
                    ox.push((oel.id || oel.className || oel.tagName) + ":" + oel.scrollWidth + "/" + oel.clientWidth + detO);
                }
            }
        } catch (eX) { ox.push("err:" + eX.message); }
        var oxDbg = ox.join("; ") || "none";
        var pfScroll = "n/a";
        try {
            var pp = $("page-profiles");
            if (pp) pfScroll = pp.scrollHeight + "/" + pp.clientHeight;
        } catch (eP) { }
        var og = "n/a";
        try {
            var oc = $("optChecks");
            var fs = oc ? oc.children : [];
            var l2 = [];
            for (var fi = 0; fi < fs.length; fi++) {
                var rc = fs[fi].getBoundingClientRect();
                l2.push(fs[fi].tagName + "@" + Math.round(rc.top) + "+" + Math.round(rc.height));
            }
            og = "ocDisp=" + (oc ? getComputedStyle(oc).display : "?") + " n=" + fs.length + " " + l2.join(",");
            var rt = document.querySelector("#page-options > fieldset:nth-of-type(2)");
            if (rt && fs.length) {
                var bL = fs[fs.length - 1].getBoundingClientRect().bottom;
                var bR = rt.getBoundingClientRect().bottom;
                og += " botL=" + Math.round(bL) + " botR=" + Math.round(bR) +
                " ocH=" + Math.round(oc.getBoundingClientRect().height) +
                " flexLast=" + (fs.length ? getComputedStyle(fs[fs.length - 1]).flexGrow : "?") +
                " pageAlign=" + getComputedStyle($("page-options")).alignItems +
                " pageDisp=" + getComputedStyle($("page-options")).display;
            }
        } catch (eG) { og = "err"; }
        return {
            pfScroll: pfScroll,
            og: og,
            oxDbg: oxDbg,
            switchLog: (window.__switchLog || []).join(","),
            activeTab: ACTIVE_TAB,
            cb98: cb98,
            ovfDbg: ovfDbg,
            title: document.title,
            language: BOOT ? BOOT.language : null,
            version: BOOT ? BOOT.version : null,
            stringsCount: Object.keys(S).length,
            tabs: tabs,
            optionChecks: document.querySelectorAll("#optChecks label").length,
            languageOptions: document.querySelectorAll("#languageSelect option").length,
            logLevelOptions: document.querySelectorAll("#logLevelSelect option").length,
            windowRows: document.querySelectorAll("#winRows tr").length,
            activeWindowRows: document.querySelectorAll("#awRows tr").length,
            profileItems: document.querySelectorAll("#profileList li").length,
            profileDelButtons: document.querySelectorAll("#profileList .profile-del").length,
            shellIcons: shellRoundTrip,
            activeWindowIcons: iconStats,
            uiPrefs: uiPrefsEcho,
            brandPixel: brandPixel,
            dragTest: dragTest,
            logSelect: logSelect,
            logLayout: logLayout,
            resizeAll: resizeAll,
            matrixTest: matrixTest,
            listScroll: listScroll,
            optCheck: optCheck,
            chkDbg: (function () {
                try {
                    function innerOf(sel) {
                        var h = document.querySelector(sel);
                        if (!h) return "no-host";
                        var fe = h.firstElementChild;
                        return "done=" + (h.__done ? 1 : 0)
                            + " same=" + (h.__inner === fe ? 1 : 0)
                            + " hostCls=" + (h.getAttribute("class") || "-")
                            + " innerCls=" + (h.__inner ? h.__inner.className : "-")
                            + " fe=" + (fe ? fe.tagName : "-");
                    }
                    return "rects=" + (function () {
                        function rr(el) {
                            if (!el) return "none";
                            var b = el.getBoundingClientRect();
                            return el.tagName + "@" + Math.round(b.left) + "," + Math.round(b.top)
                                + " " + Math.round(b.width) + "x" + Math.round(b.height)
                                + " disp=" + getComputedStyle(el).display;
                        }
                        return "upErr=" + (window.__upErr || "none")
                            + " footer=" + rr($("footerBar"))
                            + " head=" + rr(document.querySelector("header"))
                            + " strip=" + rr(document.querySelector("zwin98-tabstrip").firstElementChild)
                            + " footIn=" + rr(document.querySelector("zwin98-statusbar").__inner)
                            + " statusHost=" + rr(document.querySelector("zwin98-statusbar"))
                            + " pre=" + rr($("aboutHelp"))
                            + " main=" + rr(document.querySelector("main"))
                            + " body=" + rr(document.body);
                    })()
                        + " tb2=" + (function () {
                            var hs = document.querySelectorAll("zwin98-titlebtn");
                            var out = [];
                            for (var i = 0; i < hs.length; i++) {
                                var b = hs[i].__inner;
                                var sv = b ? b.querySelector("svg") : null;
                                var br = b ? b.getBoundingClientRect() : null;
                                out.push(i + ":" + (br ? Math.round(br.left) + "," + Math.round(br.top)
                                    + " " + Math.round(br.width) + "x" + Math.round(br.height) : "-")
                                    + " svgDisp=" + (sv ? getComputedStyle(sv).display : "-")
                                    + " svgRect=" + (sv ? (function () {
                                        var r = sv.getBoundingClientRect();
                                        return Math.round(r.width) + "x" + Math.round(r.height);
                                    })() : "-"));
                            }
                            return out.join(" | ");
                        })()
                        + " at836=" + (function () {
                            try {
                                var e = document.elementFromPoint(836, 10);
                                if (!e) return "null";
                                return e.tagName + "." + (e.getAttribute("class") || "-")
                                    + " parent=" + e.parentElement.tagName
                                    + "." + (e.parentElement.getAttribute("class") || "-");
                            } catch (e2) { return "err"; }
                        })()
                        + " tbar=" + innerOf("zwin98-titlebar")
                        + " tb=" + (function () {
                            var hs = document.querySelectorAll("zwin98-titlebtn");
                            var out = [];
                            for (var i = 0; i < hs.length; i++) {
                                out.push(i + ":" + (hs[i].__done ? 1 : 0)
                                    + "/" + (hs[i].__inner ? hs[i].__inner.className : "-")
                                    + "/" + hs[i].firstElementChild.tagName);
                            }
                            return out.join(" ");
                        })()
                        + " tab0=" + innerOf("zwin98-tab")
                        + " scan=" + (function () {
                            var s = $("scanInterval");
                            return s ? s.tagName + "." + s.className + " val=" + s.value : "none";
                        })()
                        + " about=" + innerOf("#aboutSection zwin98-sunken, zwin98-sunken#aboutHelp");
                } catch (e) { return "err:" + e.message; }
            })(),
            optFit: optFit,
            colMem: colMem,
            pfRename: pfRename,
            detDiag: detDiag,
            trayDiag: trayDiag,
            handleXY: handleXY,
            handleAudit: handleAudit,
            actHandleXY: actHandleXY,
            actColW0: actColW0,
            actName: actName,
            activeTabDbg: activeTabDbg,
            wideDbg: wideDbg,
            gridDbg: gridDbg,
            fixDbg: window.__fixDbg,
            switchLog: window.__switchLog ? window.__switchLog.join(",") : "none",
            mdLog: window.__mdLog ? window.__mdLog.join(",") : "none",
            dragErr: window.__dragErr || "none",
            mdCount: (window.__mdCount || 0) + "/" + (window.__hdCount || 0),
            moveDbg: window.__moveDbg || "none",
            mmLog: window.__mmLog ? window.__mmLog.join(",") : "none",
            hoverDbg: (function () {
                try {
                    var hs = document.querySelectorAll(":hover");
                    var arr = [];
                    for (var i = 0; i < hs.length && i < 4; i++)
                        arr.push(String(hs[i].className || hs[i].tagName));
                    return arr.join("|");
                } catch (eh) { return "err"; }
            })(),
            riotDbg: (window.riot && window.riot.version ? "riot" + window.riot.version : "nori")
                + " RIOTUI=" + (window.RIOTUI ? 1 : 0)
                + " kids=" + ($("page-options") ? $("page-options").children.length : -1)
                + " err=" + (window.__riotErr || "none")
                + " | " + (window.__riotDbg2 || "none"),
            layoutProbe: (function () {
                try {
                    var mn = document.querySelector("main");
                    var mb = mn.getBoundingClientRect();
                    var fb = document.getElementById("footerBar").getBoundingClientRect();
                    var ph = document.getElementById("aboutHelp").getBoundingClientRect();
                    return "main=" + Math.round(mb.top) + "," + Math.round(mb.height) +
                        " scroll=" + mn.scrollHeight +
                        " footer=" + Math.round(fb.top) +
                        " pre=" + Math.round(ph.top) + "," + Math.round(ph.height) +
                        " body=" + document.body.scrollHeight;
                } catch (eh) { return "err"; }
            })(),
            ctxMenuProbe: (function () {
                try {
                    showCtxMenu(50, 50, [{ label: "A" }, { sep: true }, { label: "B" }]);
                    var cm = document.getElementById("ctxMenu");
                    var cs = getComputedStyle(cm);
                    var cr = cm.getBoundingClientRect();
                    var r = "pos=" + cs.position + " disp=" + cs.display + " rect=" + Math.round(cr.left) + "," + Math.round(cr.top) + "," + Math.round(cr.width) + "x" + Math.round(cr.height);
                    hideCtxMenu();
                    return r;
                } catch (eh) { return "err"; }
            })(),
            domDbg: "gridHosts=" + document.querySelectorAll("zwin98-grid").length
                + " innerTables=" + document.querySelectorAll("zwin98-grid table").length
                + " winRows=" + ($("winRows") ? "y" : "n")
                + " winTblTag=" + ($("winTable") ? $("winTable").tagName : "-")
                + " ZW98=" + (window.ZW98UI ? 1 : 0)
                + " ce=" + (window.customElements ? 1 : 0)
                + " hostKids=" + (function () {
                    var h = document.querySelector("zwin98-grid");
                    return h ? h.childElementCount : -1;
                })(),
            cbToggle: (function () {
                try {
                    var cb0 = document.querySelector("#optChecks input[data-opt]");
                    if (!cb0) return "no-el";
                    var b = cb0.checked;
                    cb0.click();
                    var m = cb0.checked;
                    cb0.click();
                    var st = document.getElementById("status");
                    return "b=" + b + " m=" + m + " a=" + cb0.checked
                        + " status=" + (st ? st.textContent : "?");
                } catch (eh) { return "err:" + eh.message; }
            })(),
            statusText: document.getElementById("status") ? document.getElementById("status").textContent : null
        };
    };

    // ---------- 原生 → 页面事件 ----------
    window.__setPage = function (jsonString) {
        var names = ["options", "windows", "activewin", "profiles", "logs"];
        var data = null;
        if (jsonString) { try { data = JSON.parse(jsonString); } catch (e) { data = null; } }
        var i = data && typeof data.i === "number" ? data.i : 0;
        if (i >= 0 && i < names.length) switchTab(names[i]);
    };

    window.defineJsCall("onSwitchPage", function (data) {
        if (data && data.page) {
            var page = data.page;
            setTimeout(function () { switchTab(page); }, 0);
        }
    });

    window.defineJsCall("onNewProfileFromWindow", function (data) {
        if (!data) return;
        switchTab("profiles");
        SEL_PROFILE = null;
        var lis = $("profileList").querySelectorAll("li");
        for (var i = 0; i < lis.length; i++) lis[i].className = "";
        $("profileEditor").className = "editor";
        $("profileEmpty").style.display = "none";
        $("pfName").value = data.appName || "";
        $("pfAppName").value = data.appName || "";
        $("pfClassPattern").value = data.className || "";
        $("pfTitlePattern").value = data.title || "";
        $("pfIconPath").value = "";
        var cbs = $("pfFlags").querySelectorAll("input[type=checkbox]");
        for (var j = 0; j < cbs.length; j++) cbs[j].checked = false;
        $("pfComplexity").value = 0;
        $("pfTransparency").value = 0;
        $("pfTransparencyVal").textContent = "0";
        $("pfIconIndex").value = "0";
        $("pfWindowCount").textContent = "0";
        showEditor(true);
        snapshotForm();
        $("pfAppName").focus();
    });

    window.defineJsCall("onLangChanged", function (data) {
        if (!data) return;
        // 先更新 BOOT 数据，applyBootstrap 会用 BOOT.strings 刷 S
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