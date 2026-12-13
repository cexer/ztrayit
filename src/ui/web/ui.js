/* 桥接/编排层（业务 ↔ 组件）：把 app.js 的业务能力（window.ZAPP）与 zwin98ui 套件
   （ZW98UI.*）编排起来。本层只做"调用哪个组件/何时重排/页签切换映射"，不含业务数据
   逻辑，也不含组件内部机制。riot 选项页声明式模板亦在此（业务标签源码）。 */
(function () {
    var NAME = "ztrayit-options";

    function $(id) {
        var e = document.getElementById(id);
        return (e && e.__inner) ? e.__inner : e;
    }
    window.__uiGet = $;   /* 供探针注入表面使用；业务 app 不再持 $/__inner。 */
    function Z() { return window.ZAPP; }

    /* ---------- 排版编排 ---------- */
    window.__reflow = function () {
        ZW98UI.fixOptSpans($("optChecks"));
        ZW98UI.fixOptSpans($("pfFlags"));
    };

    /* ---------- 布局度量/列宽持久化（DOM 测量归本层；app.js 只编排） ---------- */
    window.applyBrand = function () {
        var b = Z().brand() || {};
        var v = $("version"); if (v) v.textContent = b.version || "";
        var bi = $("brandIcon"); if (bi && b.appIcon) bi.src = b.appIcon;
    };
    /* 页签行归属：kit 面板 upgrader 已将 zwin98-tabstrip 子节点归位到面板内层顶部；
       主题容器差异由样式处理，业务/编排层不移动宿主。 */
    window.splitWidthNow = function () {
        var left = document.querySelector("#splitLeftCol");
        return left ? Math.round(left.getBoundingClientRect().width) : 0;
    };
    window.tableWidths = function (t) {
        if (!t || !t.getAttribute("data-col-custom")) return "";
        var cols = t.querySelectorAll("colgroup col"); var parts = [];
        for (var i = 0; i < cols.length; i++) { var w = parseInt(cols[i].style.width, 10); if (!(w >= 40)) return ""; parts.push(w); }
        return parts.join(",");
    };
    window.awColWidthsValue = function () { return window.tableWidths($("awTable")); };
    window.saveUiPrefs = function () {
        Z().call("setUiPrefs", {
            splitWidth: window.splitWidthNow(),
            awColWidths: window.tableWidths($("awTable")),
            winColWidths: window.tableWidths($("winTable")),
            shellColWidths: window.tableWidths($("shellTable"))
        });
    };
    window.restoreColWidths = function (t, widthsStr) {
        if (!t || !widthsStr) return;
        var cols = t.querySelectorAll("colgroup col"); var ths = t.querySelectorAll("thead th");
        var arr = String(widthsStr).split(",");
        if (arr.length !== cols.length || arr.length !== ths.length) return;
        for (var i = 0; i < arr.length; i++) if (!(parseInt(arr[i], 10) >= 40)) return;
        var sum = 0;
        for (var j = 0; j < arr.length; j++) { cols[j].style.width = parseInt(arr[j], 10) + "px"; sum += parseInt(arr[j], 10); }
        t.style.tableLayout = "fixed"; t.style.width = sum + "px"; t.setAttribute("data-col-custom", "1");
    };

    window.fillLastVisible = function () {
        ZW98UI.refloatGrids(document);
    };

    window.resetColWidthsUi = function () {
        ZW98UI.resetColWidths($("winTable"));
        ZW98UI.resetColWidths($("awTable"));
        ZW98UI.resetColWidths($("shellTable"));
        window.fillLastVisible();
    };

    window.applyUiStyle = function () {
        var b = Z().boot();
        ZW98UI.applyTheme();
        window.resetColWidthsUi();
        window.__reflow();
    };

    window.applyUiPrefs = function () {
        var prefs = (Z().boot() && Z().boot().uiPrefs) || {};
        var left = document.querySelector("#splitLeftCol");
        if (left && prefs.splitWidth >= 180 && prefs.splitWidth <= 600) {
            /* 拖拽宽度写声明 size 属性（几何归声明），引擎重排生效 */
            left.setAttribute("size", Math.round(prefs.splitWidth) + "");
            var ph = left.parentElement;
            if (ph && ph.__resync) ph.__resync();
        }
        window.restoreColWidths($("awTable"), prefs.awColWidths);
        window.restoreColWidths($("winTable"), prefs.winColWidths);
        window.restoreColWidths($("shellTable"), prefs.shellColWidths);
        /* 列宽持久化经 grid 控制器回调（组件自动接线，业务只供回调）。 */
        var ids = ["awTable", "winTable", "shellTable"];
        for (var k = 0; k < ids.length; k++) {
            var th = $(ids[k]);
            var gh = th && th.closest ? th.closest("zwin98-grid") : null;
            var gc = gh ? ZW98UI.gridController(gh) : null;
            if (gc) gc.onResize = function () { window.saveUiPrefs(); window.fillLastVisible(); };
        }
        window.resetColWidthsUi();
    };

    /* 套件页签组件自响应点击并发事件；业务只接领域动作。 */
    document.addEventListener("zwin98-tabselect", function (e) {
        window.switchTab(e.detail && e.detail.name);
    });

    /* ---------- 窗口 chrome：由 ui 层创建窗口实例并注入原生适配（call/protocol）。
       业务（app.js）只经 bindWindowChrome 触发，不内嵌 SVG/全局固定 ID/body 副作用。 ---------- */
    window.initWindowChrome = function () {
        var z = Z();
        if (window.__winInst && window.__winInst.destroy) window.__winInst.destroy();
        window.__winInst = ZW98UI.createWindow({
            root: document.body,
            call: z.call,
            minSize: { w: 880, h: 637 }
        });
        return window.__winInst;
    };

    /* ---------- 运行时下拉渲染（视图职责）：从领域数据 Z().boot() 构建选项，
       app.js 只提供数据，DOM 构建归 ui 层。 ---------- */
    window.renderRuntimeSelects = function () {
        var b = Z().boot();
        if (!b) return;
        var langSel = $("languageSelect");
        if (langSel) {
            langSel.innerHTML = "";
            var langs = b.languages || [];
            for (var i = 0; i < langs.length; i++) {
                var op = document.createElement("option");
                op.value = langs[i].name;
                op.textContent = langs[i].displayName || langs[i].name;
                if (langs[i].name === b.language) op.selected = true;
                langSel.appendChild(op);
            }
        }
        var levelSel = $("logLevelSelect");
        if (levelSel) {
            levelSel.innerHTML = "";
            var levels = b.logLevels || [];
            for (var j = 0; j < levels.length; j++) {
                var op2 = document.createElement("option");
                op2.value = levels[j];
                op2.textContent = levels[j];
                if (levels[j] === b.logLevel) op2.selected = true;
                levelSel.appendChild(op2);
            }
        }
    };

    /* 关于页版本号写入（视图职责）：从领域数据 Z().boot() 取，app 只供数据。 */
    window.renderAbout = function () {
        var av = $("aboutVersion");
        var b = Z().boot();
        if (av) av.textContent = b ? (b.version || "") : "";
    };

    /* 通用单元格视图助手（套件无关的纯 DOM 构建，归 ui 层）。 */
    function uiCell(text) {
        var td = document.createElement("td");
        td.textContent = text;
        td.className = "clip";
        return td;
    }

    /* 托盘图标列表渲染（视图职责）：从领域数据 Z().shellIcons()/shellEnabled() 构建，
       变更经 Z().call/refreshShellOnly 回到领域层；app 只留委托入口。 */
    window.renderShellIcons = function () {
        var z = Z();
        var tbody = $("shellRows");
        if (!tbody) return;
        tbody.innerHTML = "";
        var box = $("shellBox");
        if (box) box.style.display = z.shellEnabled() ? "" : "none";
        var icons = z.shellIcons() || [];
        if (!icons.length) return;
        for (var i = 0; i < icons.length; i++) {
            (function (s) {
                var tr = document.createElement("tr");
                tr.appendChild(uiCell(s.tooltip || s.iconKey));
                var td = document.createElement("td");
                var cb = ZW98UI.checkbox();
                cb.checked = !!s.hidden;
                cb.addEventListener("change", function () {
                    z.call("setShellIconHidden", { iconKey: s.iconKey, hidden: cb.checked });
                    z.refreshShellOnly();
                });
                td.appendChild(cb);
                tr.appendChild(td);
                tbody.appendChild(tr);
            })(icons[i]);
        }
        /* 列宽跟随容器：清除历史内联宽并重算。 */
        window.resetColWidthsUi();
    };

    /* ---------- 视图渲染/表单读写（自 app.js 迁入）：经语义组件值/事件 + 领域 API 桥接。
       通用单元格用套件 ZW98UI.gridCell/iconCell（非各自内联 td.clip/img.icon16）。 ---------- */
    window.renderWindows = function () {
        var z = Z();
        var tbody = $("winRows");
        if (!tbody) return;
        tbody.innerHTML = "";
        ZW98UI.setVisible($("winScroll"), true);
        var wins = z.windows() || [];
        if (!wins.length) return;
        for (var i = 0; i < wins.length; i++) {
            (function (w) {
                var tr = document.createElement("tr");
                tr.setAttribute("data-hwnd", String(w.hwnd));
                tr.setAttribute("data-profile", w.profileName || "");
                tr.setAttribute("data-hidden", w.hidden ? "1" : "0");
                tr.setAttribute("data-showtray", w.showInTray ? "1" : "0");
                tr.appendChild(ZW98UI.iconCell(w.icon, w.title || ""));
                tr.appendChild(ZW98UI.gridCell(w.appName || ""));
                tr.appendChild(ZW98UI.gridCell(w.profileName || ""));
                var stateTd = document.createElement("td");
                stateTd.appendChild(document.createTextNode(w.hidden ? z.T("st.hidden") : z.T("st.visible")));
                if (w.temporary) { stateTd.appendChild(document.createTextNode(" ")); stateTd.appendChild(ZW98UI.tag(z.T("st.temporary"))); }
                tr.appendChild(stateTd);
                var actTd = document.createElement("td");
                var btn = ZW98UI.button(z.T("btn.restore"));
                btn.addEventListener("click", function () { z.restoreWindow(w.hwnd); });
                actTd.appendChild(btn);
                tr.appendChild(actTd);
                tbody.appendChild(tr);
            })(wins[i]);
        }
    };

    window.renderActiveWindows = function () {
        var z = Z();
        var f = $("awSearch");
        var filter = (f ? (f.value || "") : "").toLowerCase();
        var tbody = $("awRows");
        if (!tbody) return;
        tbody.innerHTML = "";
        var wins = z.activeWindows() || [];
        for (var i = 0; i < wins.length; i++) {
            var w = wins[i];
            var hay = ((w.title || "") + " " + (w.className || "") + " " + (w.appName || "")).toLowerCase();
            if (filter && hay.indexOf(filter) < 0) continue;
            (function (w) {
                var tr = document.createElement("tr");
                tr.setAttribute("data-hwnd", String(w.hwnd));
                tr.setAttribute("data-app", w.appName || "");
                tr.setAttribute("data-class", w.className || "");
                tr.setAttribute("data-title", w.title || "");
                tr.setAttribute("data-managed", w.managed ? "1" : "0");
                tr.setAttribute("data-profile", w.profileName || "");
                if (w.managed) tr.className = "managed";
                tr.appendChild(ZW98UI.iconCell(w.icon, w.title || ""));
                tr.appendChild(ZW98UI.gridCell(w.className || ""));
                tr.appendChild(ZW98UI.gridCell(w.appName || ""));
                tr.appendChild(ZW98UI.gridCell(w.x + "," + w.y + " " + w.w + "x" + w.h));
                tr.appendChild(ZW98UI.gridCell(w.handler || ""));
                tbody.appendChild(tr);
            })(w);
        }
        ZW98UI.setVisible($("awScroll"), true);
    };

    window.renderProfileList = function () {
        var z = Z();
        var ul = $("profileList");
        if (!ul) return;
        ul.innerHTML = "";
        var sel = z.selProfile();
        var profs = z.profiles() || [];
        for (var i = 0; i < profs.length; i++) {
            (function (p) {
                var li = ZW98UI.listItem(p.name === sel);
            var main = document.createElement("div");
            main.className = "profile-main";
            main.setAttribute("slot", "main");   /* 语义内容槽（文本内容），非位置性假设 */
                main.textContent = p.name + "  (" + p.windowCount + ")";
                main.addEventListener("click", function () { z.selectProfile(p.name); });
                li.appendChild(main);
            var del = ZW98UI.button("×", { variant: "icon" });
            del.className += " profile-del";
            del.setAttribute("slot", "action");   /* 语义动作槽 */
                del.title = z.T("btn.deleteProfile");
                del.addEventListener("click", function (ev) {
                    ev.stopPropagation();
                    window.requestProfileDelete(p.name);
                });
                li.appendChild(del);
                ul.appendChild(li);
            })(profs[i]);
        }
        /* 空态呈现为派生状态：首挂/重挂列表时按「主题+编辑模式」协调（切主题经 theme 订阅重跑）。 */
        window.reconcileProfilesEmpty();
    };

    /* 表单写入（视图职责）：经组件值接口写控件；领域数据由 app 提供。 */
    window.fillProfileForm = function (p) {
        var z = Z();
        var set = function (id, v) { var e = $(id); if (e) e.value = v; };
        set("pfName", p.name || "");
        set("pfAppName", p.appName || "");
        set("pfClassPattern", p.classPattern || "");
        set("pfTitlePattern", p.titlePattern || "");
        set("pfIconPath", p.iconPath || "");
        set("pfIconIndex", String(p.iconIndex || 0));
        set("pfComplexity", p.complexity || 0);
        var trEl = $("pfTransparency"); if (trEl) ZW98UI.setSlider(trEl, p.transparency || 0);
        var wc = $("pfWindowCount"); if (wc) wc.textContent = String(p.windowCount || 0);
        var tip = function (id, key) { var e = $(id); if (e) e.title = z.T(key); };
        tip("pfName", "tip.pf.name"); tip("pfAppName", "tip.pf.appName");
        tip("pfClassPattern", "tip.pf.classPattern"); tip("pfTitlePattern", "tip.pf.titlePattern");
        tip("pfIconPath", "tip.pf.iconPath"); tip("pfComplexity", "tip.pf.complexity");
        tip("pfTransparency", "tip.pf.transparency");
        var box = $("pfFlags");
        if (!box) return;
        box.innerHTML = "";
        var groups = z.flagGroups() || [];
        for (var g = 0; g < groups.length; g++) {
            (function (grp) {
                var wrap = ZW98UI.group(z.T(grp.label));
                wrap.classList.add("flag-group");
                var grid = document.createElement("zwin98-optgrid");
                grid.setAttribute("rowgap", "6");
                grid.setAttribute("colgap", "8");
                for (var i = 0; i < grp.keys.length; i++) {
                    (function (key) {
                        var cb = document.createElement("zwin98-check");
                        cb.checked = !!p[key];
                        cb.setAttribute("data-pf", key);
                        /* pf.* 标签键存在（opt.* 多数缺失）：title 用 pf 键保证翻译命中 */
                        cb.setAttribute("title", "pf." + key);
                        cb.setAttribute("tip", z.T("tip." + key));
                        grid.appendChild(cb);
                    })(grp.keys[i]);
                }
                wrap.appendChild(grid);
                box.appendChild(wrap);
            })(groups[g]);
        }
        ZW98UI.fixOptSpans(box);
    };

    /* 表单读取（视图职责）：经组件值接口读控件，返回领域对象。 */
    /* 原生页面事件 DOM 读写归 ui：app 只编排（领域数据进、普通数据出）。 */
    window.fillProfileFormFromWindow = function (data) {
        var lis = $("profileList") ? $("profileList").querySelectorAll("li") : [];
        for (var i = 0; i < lis.length; i++) lis[i].className = "";
        if ($("profileEditor")) { $("profileEditor").removeAttribute("visible"); window.__profilesMode = "editing"; }
        if ($("profileEmpty")) $("profileEmpty").setAttribute("visible", "false");
        var set = function (id, v) { var e = $(id); if (e) e.value = v; };
        set("pfName", data.appName || ""); set("pfAppName", data.appName || "");
        set("pfClassPattern", data.className || ""); set("pfTitlePattern", data.title || "");
        set("pfIconPath", ""); set("pfComplexity", "0"); set("pfIconIndex", "0");
        var cbs = $("pfFlags") ? $("pfFlags").querySelectorAll("input[type=checkbox]") : [];
        for (var j = 0; j < cbs.length; j++) cbs[j].checked = false;
        if ($("pfTransparency")) ZW98UI.setSlider($("pfTransparency"), 0);
        if ($("pfWindowCount")) $("pfWindowCount").textContent = "0";
    };
    window.focusProfileAppName = function () { var e = $("pfAppName"); if (e) e.focus(); };
    window.highlightFinderRow = function (data) {
        var rows = document.querySelectorAll("#awRows tr");
        for (var i = 0; i < rows.length; i++) {
            var match = (rows[i].getAttribute("data-hwnd") === String(data.hwnd));
            rows[i].className = match ? "picked" : "";
            if (match) rows[i].scrollIntoView({ block: "center" });
        }
    };

    window.readProfileForm = function () {
        var val = function (id) { var e = $(id); return e ? e.value : ""; };
        var p = {
            name: (val("pfName") || "").trim(),
            appName: (val("pfAppName") || "").trim().toUpperCase(),
            classPattern: (val("pfClassPattern") || "").trim(),
            titlePattern: (val("pfTitlePattern") || "").trim(),
            iconPath: (val("pfIconPath") || "").trim(),
            iconIndex: parseInt(val("pfIconIndex"), 10) || 0,
            complexity: parseInt(val("pfComplexity"), 10) || 0,
            transparency: parseInt(val("pfTransparency"), 10) || 0
        };
        var cbs = document.querySelectorAll("#pfFlags input[data-pf]");
        for (var i = 0; i < cbs.length; i++) p[cbs[i].getAttribute("data-pf")] = cbs[i].checked;
        return p;
    };

    /* 日志渲染（视图职责）：领域数据经 Z().logs()，行级映射经 Z().logLineClass。 */
    window.refreshLogs = function () {
        var z = Z();
        var r = z.logs(300) || {};
        var raw = r.lines || [];
        var lines = [];
        for (var i = 0; i < raw.length; i++) { var s = String(raw[i]).replace(/\s+$/, ""); if (s.length) lines.push(s); }
        var pre = $("logText");
        if (!pre) return;
        pre.innerHTML = "";
        for (var j = 0; j < lines.length; j++) {
            var span = document.createElement("span");
            var cls = z.logLineClass(lines[j]);
            if (cls) span.className = cls;
            span.appendChild(document.createTextNode(lines[j]));
            pre.appendChild(span);
            if (j < lines.length - 1) pre.appendChild(document.createTextNode("\n"));
        }
        pre.scrollTop = pre.scrollHeight;
        var meta = $("logMeta");
        if (meta) meta.textContent = z.T("lbl.minLevel") + ": " + (r.minLevel || "-") + "    " + z.T("lbl.logFile") + ": " + (r.logFilePath || "-");
    };

    /* ---------- 视图状态（自 app.js 迁入）：状态栏/编辑器可见性/按钮脏态。 ---------- */
    window.setStatus = function (msg) {
        var s = $("status"); if (s) s.textContent = msg || "";
        var fb = $("footerBar"); if (fb) fb.style.display = msg ? "" : "none";
    };
    window.showEditor = function (show) {
        var pe = $("profileEditor"); if (!pe) return;
        window.__profilesMode = show ? "editing" : "empty";
        if (show) pe.removeAttribute("visible"); else pe.setAttribute("visible", "false");
        var pemp = $("profileEmpty"); if (pemp) pemp.setAttribute("visible", show ? "false" : "true");
        if (show) ZW98UI.fixOptSpans($("pfFlags"));
    };
    /* 空态呈现 = 「当前主题 + 当前编辑模式」派生状态：首挂、选中/草稿/删除、切主题均重新协调。
       编辑模式（已选中或草稿）保持编辑器可见且表单内容/脏态原样；空态 classic 显示空编辑器、
       web 隐藏仅留提示；不重置表单。 */
    window.reconcileProfilesEmpty = function () {
        var z = Z();
        var pe = $("profileEditor"), pemp = $("profileEmpty");
        if (!pe || !pemp) return;
        if (!window.__profilesMode) window.__profilesMode = "empty";
        if (window.__profilesMode === "editing" || !!z.selProfile()) {
            pemp.setAttribute("visible", "false");
            if (pe.hasAttribute("visible")) pe.removeAttribute("visible");
            return;
        }
        pemp.setAttribute("visible", "true");
        pe.removeAttribute("visible");
    };
    window.updateEditorButtons = function () {
        var dirty = JSON.stringify(window.readProfileForm()) !== Z().formSnapshot();
        var sv = $("buttonSaveProfile"), rv = $("buttonRevertProfile");
        if (sv) sv.disabled = !dirty;
        if (rv) rv.disabled = !dirty;
    };

    /* ---------- 应用事件接线（自 app.js onAllReady 迁入）：经语义组件事件 + 领域 API 桥接，
       app 只供领域编排（ZAPP.saveProfile 等）与原生调用（Z().call）。 ---------- */
    /* 领域入口收普通数据：ui 读 DOM 后传值，app 不依赖 Event/Element/this。 */
    function collectOptionData() {
        var o = {}; var cbs = document.querySelectorAll("#optChecks input[opt]");
        for (var i = 0; i < cbs.length; i++) o[cbs[i].getAttribute("opt")] = cbs[i].checked;
        var siEl = $("scanInterval"); var si = siEl ? parseInt(siEl.value, 10) : NaN;
        return { o: o, si: isNaN(si) ? null : si };
    }
    function fireOptionChanged() { var z = Z(); var d = collectOptionData(); z.onOptionChanged(d.o, d.si); }
    window.syncFormSnapshot = function () { Z().setFormSnapshot(JSON.stringify(window.readProfileForm())); };
    /* 右键菜单 DOM 读取归 ui：tr → 普通 rowData；菜单项/动作经领域纯数据接口。 */
    function readRowData(tr, tid) {
        var z = Z();
        if (tid === "awRows") return { table: tid, hwnd: parseInt(tr.getAttribute("data-hwnd"), 10), managed: tr.getAttribute("data-managed") === "1", profile: tr.getAttribute("data-profile") || "" };
        if (tid === "winRows") return { table: tid, hwnd: parseInt(tr.getAttribute("data-hwnd"), 10), profile: tr.getAttribute("data-profile") || "", hidden: tr.getAttribute("data-hidden") === "1", showTray: tr.getAttribute("data-showtray") !== "0" };
        var tbody = tr.parentElement; var icons = z.shellIcons() || [];
        var idx = -1; for (var i = 0; i < tbody.children.length; i++) if (tbody.children[i] === tr) { idx = i; break; }
        var s = idx >= 0 && icons[idx] ? icons[idx] : null;
        return { table: tid, iconKey: s ? s.iconKey : null, hidden: s ? !!s.hidden : false };
    }
    document.addEventListener("contextmenu", function (e) {
        var zz = Z();
        if (e.target && e.target.closest && e.target.closest("zwin98-textbox")) return;
        var tr = (e.target && e.target.closest) ? e.target.closest("tr") : null;
        var tbody = tr ? tr.parentElement : null;
        var tid = tbody ? tbody.id : "";
        if (tid !== "awRows" && tid !== "winRows" && tid !== "shellRows") { e.preventDefault(); return; }
        e.preventDefault();
        var items = zz.contextMenuItems(readRowData(tr, tid));
        window.ensureMenuCtrl().show(e.clientX, e.clientY, items.map(function (it) {
            if (it.sep) return { sep: true };
            return { label: it.label, fn: function () { zz.contextMenuAction(it); } };
        }));
    });
    /* 选项/表单控件统一走文档级委托：riot 重挂后仍单一接线，每次操作恰一次、传普通值。
       不再在 bindAppEvents 与 rebindOptionsPage 各绑一份（避免双请求）。 */
    var __delegated = false;
    function installDelegation() {
        if (__delegated) return; __delegated = true;
        document.addEventListener("change", function (e) {
            var t = e.target; if (!t || !t.closest) return; var z = Z();
            if (t.closest("#languageSelect")) z.onLanguageChange(t.value);
            else if (t.closest("#logLevelSelect")) z.onLogLevelChange(t.value);
            else if (t.closest("#scanInterval")) fireOptionChanged();
            else if (t.closest("#awFinder")) z.call("setFinderMode", { on: t.checked });
            else if (t.closest("#autoRefreshChk")) z.startStopLogTimer(t.checked);
        });
        document.addEventListener("input", function (e) {
            var t = e.target; if (!t || !t.closest) return;
            if (t.closest("#awSearch")) window.renderActiveWindows();
            if (t.closest("#profileEditor")) window.updateEditorButtons();
        });
        document.addEventListener("click", function (e) {
            var t = e.target; if (!t || !t.closest) return; var z = Z();
            if (t.closest("#buttonSaveProfile")) z.saveProfile(window.readProfileForm());
            else if (t.closest("#buttonRevertProfile")) z.revertProfile();
            else if (t.closest("#buttonRefreshWindows")) z.refreshWindows();
            else if (t.closest("#buttonRefreshActive")) z.refreshActiveWindows();
            else if (t.closest("#buttonDeleteProfile")) window.requestProfileDelete();
            else if (t.closest("#buttonRefreshLogs")) z.refreshLogs();
            else if (t.closest("#buttonOpenLogFolder")) z.call("openLogFolder");
            else if (t.closest("#aboutRepoLink")) { e.preventDefault(); z.onRepoLinkClick(t.closest("#aboutRepoLink").getAttribute("href")); }
            else if (t.closest("#buttonImportPredef")) z.onImportPredef();
            else if (t.closest("#buttonExportSettings")) z.onExportSettings();
            else if (t.closest("#buttonUninstall")) { window.showConfirmMsg(z.T("msg.confirmUninstall"), function () { z.onUninstall(); }); }
            else if (t.closest("#buttonBrowseIcon")) {
                var cur = $("pfIconPath");
                var r = z.call("chooseIconFile", { current: cur ? cur.value : "" });
                if (r && r.ok && r.path) {
                    if (cur) cur.value = r.path;
                    var ix = $("pfIconIndex"); if (ix) ix.value = String(r.iconIndex || 0);
                    window.updateEditorButtons();
                }
            }
        });
    }
    /* 菜单/确认对话框/分栏器实例归 ui 层（DOM 宿主）创建管理；app 只编排。 */
    window.__menuCtrl = null;
    window.ensureMenuCtrl = function () {
        if (!window.__menuCtrl) window.__menuCtrl = ZW98UI.menuController($("contextMenu"));
        return window.__menuCtrl;
    };
    window.showConfirmMsg = function (msg, cb) {
        ZW98UI.showConfirmOn($("confirmDialog"), msg, {
            labels: { ok: Z().T("btn.ok"), cancel: Z().T("btn.cancel") },
            onResult: function (nm) { if (nm === "ok" && cb) cb(); }
        });
    };
    window.hideConfirmMsg = function () { ZW98UI.hideConfirmOn($("confirmDialog")); };
    /* 统一删除入口：UI 负责确认，确认后调纯领域删除（app.deleteProfile）。
       编辑模式以逻辑状态（__profilesMode：选中/草稿）为准，不以 DOM 可见性推断
       （classic 空态本就显示空编辑器）。取消/失败不改选择与草稿；
       删除当前项成功后清理编辑态/表单/脏态，使空态与同主题全新启动一致；
       删除其它项时恢复原逻辑模式或重新协调空态（保留选择/草稿）。 */
    window.requestProfileDelete = function (name) {
        var z = Z();
        var nm = name || z.selProfile();
        if (!nm) return;
        var wasSel = z.selProfile();
        var wasEditing = window.__profilesMode === "editing";
        window.showConfirmMsg(z.T("msg.confirmDelete"), function () {
            var r = z.deleteProfile(nm);
            if (!r || !r.ok) return;
            if (wasSel === nm) { window.fillProfileForm({}); z.snapshotForm(); }
            else if (wasEditing) { window.showEditor(true); }
            else { window.reconcileProfilesEmpty(); }
        });
    };
    window.setupSplitter = function () {
        var c = ZW98UI.splitterController($("splitDivider"));
        if (c) c.onResize = function () { window.saveUiPrefs(); };
        return c;
    };
    /* composition root：先注册领域订阅（普通数据），再驱动 app.initialize()；
       渲染/主题/i18n-apply/确认/排版/窗口 chrome 均在 ui。无需"订阅前丢事件再补首屏"。 */
    window.onAllReady(function () {
        var z = Z();
        z.subscribe("i18n", function () { ZI18N.apply(); });
        z.subscribe("theme", function () { window.applyUiStyle(); window.reconcileProfilesEmpty(); });
        z.subscribe("options", window.renderOptions);
        z.subscribe("logs", window.refreshLogs);
        z.subscribe("status", window.setStatus);
        z.subscribe("editor", window.showEditor);
        z.subscribe("profile", window.fillProfileForm);
        z.subscribe("runtime", window.renderRuntimeSelects);
        z.subscribe("shell", window.renderShellIcons);
        z.subscribe("windows", window.renderWindows);
        z.subscribe("activewin", window.renderActiveWindows);
        z.subscribe("about", window.renderAbout);
        z.subscribe("profiles", window.renderProfileList);
        z.subscribe("form", function () { window.syncFormSnapshot(); window.updateEditorButtons(); });
        z.subscribe("newProfile", function (d) { window.fillProfileFormFromWindow(d); window.focusProfileAppName(); });
        z.subscribe("finderPick", function (d) { window.highlightFinderRow(d); });
        z.subscribe("navigate", function (n) { window.switchTab(n && n.tab); });
        function guard(fn) { try { fn(); } catch (e) { console.error("ztrayit ui composition step", e); } }
        z.initialize();   /* 先加载领域数据+发事件（订阅已注册，订阅者渲染） */
        guard(function () { if (window.initWindowChrome) window.initWindowChrome(); });
        guard(function () { window.ensureMenuCtrl().autoHide(); });
        guard(function () { window.setupSplitter(); });
        guard(function () { window.applyBrand(); });
        if (window.bindAppEvents) window.bindAppEvents();
        guard(function () { window.applyUiPrefs(); });
        guard(function () { window.fillLastVisible(); });
        guard(function () { window.__reflow(); });
        window.addEventListener("resize", function () {
            setTimeout(function () {
                window.__reflow();
                if (z.activeTab && z.activeTab() === "profiles") z.refreshProfiles(true);
            }, 150);
        });
    });

    window.bindAppEvents = function () { installDelegation(); };

    /* ---------- 页签切换编排：套件切页 + 业务按页刷新 ---------- */
    window.switchTab = function (name) {
        Z().setActiveTab(name);
        if (!window.__switchLog) window.__switchLog = [];
        window.__switchLog.push(name);
        if (window.__switchLog.length > 6) window.__switchLog.shift();
        ZW98UI.showPage(name);
        if (name === "windows") Z().refreshWindows();
        if (name === "options") ZW98UI.fixOptSpans($("optChecks"));
        if (name === "profiles") Z().refreshProfiles(true);
        if (name === "options") Z().refreshLogs();
        if (name === "activewin") Z().refreshActiveWindows();
        if (name === "options") Z().renderAbout();
        window.fillLastVisible();
        setTimeout(window.fillLastVisible, 0);
        setTimeout(window.fillLastVisible, 60);
    };

    window.__setPage = function (jsonString) {
        var names = ["options", "windows", "activewin", "profiles", "logs"];
        var data = null;
        if (jsonString) { try { data = JSON.parse(jsonString); } catch (e) { data = null; } }
        var i = data && typeof data.i === "number" ? data.i : 0;
        if (i >= 0 && i < names.length) window.switchTab(names[i]);
    };

    window.defineJsCall("onSwitchPage", function (data) {
        if (data && data.page) {
            var page = data.page;
            setTimeout(function () { window.switchTab(page); }, 0);
        }
    });

    // 调试：选中 Profile 列表首项（截图验证编辑器布局用）
    window.__pickFirstProfile = function () {
        var li = $("profileList").querySelector("li");
        if (!li) return false;
        var main = li.querySelector(".profile-main") || li;
        main.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        return true;
    };

    /* ---------- 选项页渲染编排 + riot 挂载桥接 ---------- */
    /* 控件接线已由文档级委托统一（installDelegation）；riot 重挂无需再绑一份。 */
    function rebindOptionsPage() {
        installDelegation();
    }

    window.__onRiotOptionsMount = function () {
        var z = Z();
        ZI18N.apply();
        window.renderRuntimeSelects();
        if (z.boot()) $("scanInterval").value = z.boot().scanIntervalMs || 3000;
        ZW98UI.fixOptSpans($("optChecks"));
        z.renderAbout();
        rebindOptionsPage();
    };

    window.onRiotOption = function (key, checked) {
        /* 统一普通数据入口：收集全部选项+扫描间隔后提交（不再无参调用）。 */
        fireOptionChanged();
    };

    window.renderOptions = function () {
        var z = Z();
        if (window.RIOTUI && window.ui) {
            window.ui.show(z.T, z.optGroups(), (z.boot() && z.boot().options) || {});
            return;
        }
        var box = $("optChecks");
        box.innerHTML = "";
        var o = (z.boot() && z.boot().options) || {};
        var groups = z.optGroups();
        for (var g = 0; g < groups.length; g++) {
            (function (grp) {
                var wrap = ZW98UI.group(z.T(grp.label));
                wrap.classList.add("flag-group");
                var grid = document.createElement("zwin98-optgrid");
                for (var i = 0; i < grp.keys.length; i++) {
                    (function (key) {
                        var cb = document.createElement("zwin98-check");
                        cb.checked = !!o[key];
                        cb.setAttribute("opt", key);
                        cb.setAttribute("title", "opt." + key);
                        /* 与窗口配置页分组一致的声明式行/列间距 */
                        grid.setAttribute("rowgap", "6");
                        grid.setAttribute("colgap", "8");
                        cb.setAttribute("tip", z.T("tip." + key));
                        cb.addEventListener("change", fireOptionChanged);
                        grid.appendChild(cb);
                    })(grp.keys[i]);
                }
                wrap.appendChild(grid);
                box.appendChild(wrap);
            })(groups[g]);
        }
        if (z.boot()) $("scanInterval").value = z.boot().scanIntervalMs || 3000;
        ZW98UI.fixOptSpans(box);
    };

    /* ---------- riot 选项页声明式模板（业务标签源码） ---------- */
    if (!window.ZW98UI || !window.ZW98UI.riotMount || !window.riot) {
        window.RIOTUI = false;
    } else {
        function tagSource() {
            return '<' + NAME + '>'
                + '<script>export default {'
                + 'onBeforeMount(props) {'
                + '  this.state = { groups: props.groups, opts: props.opts, L: props.L };'
                + '},'
                + 'onMounted() {'
                + '  setTimeout(function () {'
                + '    if (window.__onRiotOptionsMount) window.__onRiotOptionsMount();'
                + '  }, 0);'
                + '},'
                + 'onCheck(e) {'
                + '  if (window.onRiotOption) window.onRiotOption(e.target.getAttribute("opt"), e.target.checked);'
                + '}'
                + '}</script>'
                + '<zwin98-vlayout id="optLayout" spacing="8">'
                + '<zwin98-hlayout spacing="14">'
                + '<zwin98-vlayout id="optChecks" spacing="8" size="50%">'
                + '<zwin98-group class="flag-group" label={state.L(g.label)} each={g in state.groups}>'
                + '<zwin98-optgrid rowgap="6" colgap="8">'
                + '<zwin98-check opt={k} checked={state.opts[k]} onchange={onCheck} title={"opt." + k} tip={state.L("tip." + k)} each={k in g.keys} />'
                + '</zwin98-optgrid>'
                + '</zwin98-group>'
                + '</zwin98-vlayout>'
                + '<zwin98-vlayout size="50%">'
                + '<zwin98-group label="lbl.runtimeSection" size="fill">'
                + '<zwin98-formgrid>'
                + '<zwin98-formfield label="lbl.language" text="{state.L("lbl.language")}">'
                + '<zwin98-select id="languageSelect"></zwin98-select>'
                + '</zwin98-formfield>'
                + '<zwin98-formfield label="lbl.logLevel" text="{state.L("lbl.logLevel")}">'
                + '<zwin98-select id="logLevelSelect"></zwin98-select>'
                + '</zwin98-formfield>'
                + '<zwin98-formfield label="lbl.scanInterval" text="{state.L("lbl.scanInterval")}">'
                + '<zwin98-input type="number" id="scanInterval" min="500" max="60000" step="500"></zwin98-input>'
                + '</zwin98-formfield>'
                + '</zwin98-formgrid>'
                + '<zwin98-toolbar>'
                + '<zwin98-button id="buttonImportPredef" icon="import"><span>{state.L("btn.importPredef")}</span></zwin98-button>'
                + '<zwin98-button id="buttonExportSettings" icon="export"><span>{state.L("btn.exportSettings")}</span></zwin98-button>'
                + '<zwin98-button id="buttonUninstall" icon="uninstall"><span>{state.L("btn.uninstall")}</span></zwin98-button>'
                + '</zwin98-toolbar>'
                + '</zwin98-group>'
                + '</zwin98-vlayout>'
                + '</zwin98-hlayout>'
                + '<zwin98-group id="aboutSection" label="tab.about" size="fill">'
                + '<zwin98-formrow><label>ZTrayIt</label><span id="aboutVersion">-</span></zwin98-formrow>'
                + '<zwin98-formrow><label>{state.L("about.authorLabel")}</label><span>{state.L("about.author")}</span></zwin98-formrow>'
                + '<zwin98-formrow><label>{state.L("about.homeLabel")}</label><a id="aboutRepoLink" href="https://github.com/cexer/ztrayit">https://github.com/cexer/ztrayit</a></zwin98-formrow>'
                + '<zwin98-formrow><label>{state.L("about.reLabel")}</label><span>{state.L("about.re")}</span></zwin98-formrow>'
                + '<zwin98-textbox id="aboutHelp" title="about.helpText">{state.L("about.helpText")}</zwin98-textbox>'
                + '</zwin98-group>'
                + '</zwin98-vlayout>'
                + '</' + NAME + '>';
        }

        window.ui = {
            show: function (T, groups, o) {
                var host = document.getElementById("page-options");
                if (!host) return;
                window.ZW98UI.riotMount(NAME, tagSource(), host, { groups: groups, opts: o, L: T });
                var riotHost = host.querySelector(NAME);
                if (riotHost) riotHost.style.display = "contents"; /* 透传：排版归 vlayout 声明 */
                /* 挂载后再扫 DOM：kit 升级生成的标签 span（title=键）需翻译，
                   否则 hover tip 显示原始文案键 */
                if (window.ZI18N) window.ZI18N.apply();
            }
        };
        window.RIOTUI = true;
    }
})();