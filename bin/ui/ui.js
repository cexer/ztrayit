/* 桥接/编排层（业务 ↔ 组件）：把 app.js 的业务能力（window.ZAPP）与 zwin98ui 套件
   （ZUI.*）编排起来。本层只做"调用哪个组件/何时重排/页签切换映射"，不含业务数据
   逻辑，也不含组件内部机制。riot 选项页声明式模板亦在此（业务标签源码）。 */
(function () {
    var NAME = "ztrayit-options";
    /* r184 启动门：首帧布局收敛前隐藏面板内容（见 onAllReady 内 settleLayout） */
    document.body.classList.add("booting");

    function $(id) {
        var e = document.getElementById(id);
        return (e && e.__inner) ? e.__inner : e;
    }
    window.__uiGet = $;   /* 供探针注入表面使用；业务 app 不再持 $/__inner。 */
    function Z() { return window.ZAPP; }

    /* ---------- 排版编排 ---------- */
    window.__reflow = function () {
    };

    /* ---------- 布局度量/列宽持久化（DOM 测量归本层；app.js 只编排） ---------- */
    window.applyBrand = function () {
        var b = Z().brand() || {};
        var v = $("version"); if (v) v.textContent = b.version || "";
        var bi = $("brandIcon"); if (bi && b.appIcon) bi.src = b.appIcon;
    };
    /* 页签行归属：kit 面板 upgrader 已将 zui-tabstrip 子节点归位到面板内层顶部；
       主题容器差异由样式处理，业务/编排层不移动宿主。 */
    window.splitWidthNow = function () {
        var left = document.querySelector("#split-left-column");
        return left ? Math.round(left.getBoundingClientRect().width) : 0;
    };
    window.tableWidths = function (t) {
        if (!t || !t.getAttribute("data-col-custom")) return "";
        var cols = t.querySelectorAll("colgroup col"); var parts = [];
        for (var i = 0; i < cols.length; i++) { var w = parseInt(cols[i].style.width, 10); if (!(w >= 40)) return ""; parts.push(w); }
        return parts.join(",");
    };
    window.awColWidthsValue = function () { return window.tableWidths($("active-window-table")); };
    window.saveUiPrefs = function () {
        Z().call("setUiPrefs", {
            splitWidth: window.splitWidthNow(),
            awColWidths: window.tableWidths($("active-window-table")),
            winColWidths: window.tableWidths($("window-table")),
            shellColWidths: window.tableWidths($("shell-table"))
        });
    };
    /* 列宽几何归套件（r182 裁定）：业务层只转发声明/保存值 */
    window.restoreColWidths = function (t, widthsStr) {
        if (!t || !widthsStr) return;
        ZUI.setColWidths(t, widthsStr);
    };

    window.fillLastVisible = function () {
        ZUI.refloatGrids(document);
    };

    window.resetColWidthsUi = function () {
        ZUI.resetColWidths($("window-table"));
        ZUI.resetColWidths($("active-window-table"));
        ZUI.resetColWidths($("shell-table"));
        window.fillLastVisible();
    };

    window.applyUiStyle = function () {
        var b = Z().boot();
        ZUI.applyTheme();
        window.resetColWidthsUi();
        window.__reflow();
    };

    window.applyUiPrefs = function () {
        var prefs = (Z().boot() && Z().boot().uiPrefs) || {};
        var left = document.querySelector("#split-left-column");
        if (left && prefs.splitWidth >= 180 && prefs.splitWidth <= 600) {
            /* 拖拽宽度写声明 size 属性（几何归声明），引擎重排生效 */
            left.setAttribute("size", Math.round(prefs.splitWidth) + "");
            var ph = left.parentElement;
            if (ph && ph.__resync) ph.__resync();
        }
        window.restoreColWidths($("active-window-table"), prefs.awColWidths);
        window.restoreColWidths($("window-table"), prefs.winColWidths);
        window.restoreColWidths($("shell-table"), prefs.shellColWidths);
        /* 列宽持久化经 grid 控制器回调（组件自动接线，业务只供回调）。 */
        var ids = ["active-window-table", "window-table", "shell-table"];
        for (var k = 0; k < ids.length; k++) {
            var th = $(ids[k]);
            var gh = th && th.closest ? th.closest("zui-grid") : null;
            var gc = gh ? ZUI.gridController(gh) : null;
            if (gc) gc.onResize = function () { window.saveUiPrefs(); window.fillLastVisible(); };
        }
        window.resetColWidthsUi();
    };

    /* 套件页签组件自响应点击并发事件；业务只接领域动作。 */
    document.addEventListener("zui-tabselect", function (e) {
        window.switchTab(e.detail && e.detail.name);
    });

    /* ---------- 窗口 chrome：由 ui 层创建窗口实例并注入原生适配（call/protocol）。
       业务（app.js）只经 bindWindowChrome 触发，不内嵌 SVG/全局固定 ID/body 副作用。 ---------- */
    window.initWindowChrome = function () {
        var z = Z();
        if (window.__winInst && window.__winInst.destroy) window.__winInst.destroy();
        window.__winInst = ZUI.createWindow({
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
        var langSel = $("language-select");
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
        var levelSel = $("log-level-select");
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
        var av = $("about-version");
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
        var tbody = $("shell-rows");
        if (!tbody) return;
        tbody.innerHTML = "";
        var box = $("shell-box");
        if (box) { if (z.shellEnabled()) box.removeAttribute("visible"); else box.setAttribute("visible", "false"); }
        var icons = z.shellIcons() || [];
        if (!icons.length) return;
        for (var i = 0; i < icons.length; i++) {
            (function (s) {
                var tr = document.createElement("tr");
                tr.setAttribute("data-icon-key", s.iconKey || "");
                tr.setAttribute("data-hidden", s.hidden ? "1" : "0");
                tr.appendChild(uiCell(s.tooltip || s.iconKey));
                var td = document.createElement("td");
                var cb = ZUI.checkbox();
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
       通用单元格用套件 ZUI.gridCell/iconCell（非各自内联 td.clip/img.icon16）。 ---------- */
    window.renderWindows = function () {
        var z = Z();
        var tbody = $("window-rows");
        if (!tbody) return;
        tbody.innerHTML = "";
        ZUI.setVisible($("window-scroll"), true);
        var wins = z.windows() || [];
        if (!wins.length) return;
        for (var i = 0; i < wins.length; i++) {
            (function (w) {
                var tr = document.createElement("tr");
                tr.setAttribute("data-hwnd", String(w.hwnd));
                tr.setAttribute("data-profile", w.profileName || "");
                tr.setAttribute("data-hidden", w.hidden ? "1" : "0");
                tr.setAttribute("data-show-tray", w.showInTray ? "1" : "0");
                tr.appendChild(ZUI.iconCell(w.icon, w.title || ""));
                tr.appendChild(ZUI.gridCell(w.appName || ""));
                tr.appendChild(ZUI.gridCell(w.profileName || ""));
                var stateTd = document.createElement("td");
                stateTd.appendChild(document.createTextNode(w.hidden ? z.T("status.hidden") : z.T("status.visible")));
                if (w.temporary) { stateTd.appendChild(document.createTextNode(" ")); stateTd.appendChild(ZUI.tag(z.T("status.temporary"))); }
                tr.appendChild(stateTd);
                var actTd = document.createElement("td");
                var btn = ZUI.button(z.T("button.restore"));
                btn.addEventListener("click", function () { z.restoreWindow(w.hwnd); });
                actTd.appendChild(btn);
                tr.appendChild(actTd);
                tbody.appendChild(tr);
            })(wins[i]);
        }
    };

    window.renderActiveWindows = function () {
        var z = Z();
        var f = $("active-window-search");
        var filter = (f ? (f.value || "") : "").toLowerCase();
        var tbody = $("active-window-rows");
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
                tr.appendChild(ZUI.iconCell(w.icon, w.title || ""));
                tr.appendChild(ZUI.gridCell(w.className || ""));
                tr.appendChild(ZUI.gridCell(w.appName || ""));
                tr.appendChild(ZUI.gridCell(w.x + "," + w.y + " " + w.w + "x" + w.h));
                tr.appendChild(ZUI.gridCell(w.handler || ""));
                tbody.appendChild(tr);
            })(w);
        }
        ZUI.setVisible($("active-window-scroll"), true);
    };

    window.renderProfileList = function () {
        var z = Z();
        var ul = $("profile-list");
        if (!ul) return;
        ul.innerHTML = "";
        var sel = z.selProfile();
        var profs = z.profiles() || [];
        for (var i = 0; i < profs.length; i++) {
            (function (p) {
                var li = ZUI.listItem(p.name === sel);
            var main = document.createElement("div");
            main.className = "profile-main";
            main.setAttribute("slot", "main");   /* 语义内容槽（文本内容），非位置性假设 */
                main.textContent = p.name + "  (" + p.windowCount + ")";
                main.addEventListener("click", function () { z.selectProfile(p.name); });
                li.appendChild(main);
            var del = ZUI.button("×", { variant: "icon" });
            del.className += " profile-del";
            del.setAttribute("slot", "action");   /* 语义动作槽 */
                del.title = z.T("button.delete-profile");
                del.setAttribute("confirm", "confirm-delete-profile");
                del.setAttribute("data-profile", p.name);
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
        set("profile-name", p.name || "");
        set("profile-app-name", p.appName || "");
        set("profile-class-pattern", p.classPattern || "");
        set("profile-title-pattern", p.titlePattern || "");
        set("profile-icon-path", p.iconPath || "");
        set("profile-icon-index", String(p.iconIndex || 0));
        set("profile-complexity", p.complexity || 0);
        var trEl = $("profile-transparency"); if (trEl) ZUI.setSlider(trEl, p.transparency || 0);
        var wc = $("profile-window-count"); if (wc) wc.textContent = String(p.windowCount || 0);
        var tip = function (id, key) { var e = $(id); if (e) e.title = z.T(key); };
        tip("profile-name", "tip.profile.name"); tip("profile-app-name", "tip.profile.app-name");
        tip("profile-class-pattern", "tip.profile.class-pattern"); tip("profile-title-pattern", "tip.profile.title-pattern");
        tip("profile-icon-path", "tip.profile.icon-path"); tip("profile-complexity", "tip.profile.complexity");
        tip("profile-transparency", "tip.profile.transparency");
        var box = $("pfFlags") || $("profile-editor");
        if (!box) return;
        /* 静态 markup 单一来源：仅填动态勾选状态 */
        var cbs = box.querySelectorAll("input[data-profile]");
        for (var i = 0; i < cbs.length; i++)
            cbs[i].checked = !!p[cbs[i].getAttribute("data-profile")];
    };

    /* 表单读取（视图职责）：经组件值接口读控件，返回领域对象。 */
    /* 原生页面事件 DOM 读写归 ui：app 只编排（领域数据进、普通数据出）。 */
    window.fillProfileFormFromWindow = function (data) {
        var lis = $("profile-list") ? $("profile-list").querySelectorAll("li") : [];
        for (var i = 0; i < lis.length; i++) lis[i].className = "";
        if ($("profile-editor")) { $("profile-editor").removeAttribute("visible"); window.__profilesMode = "editing"; }
        if ($("profile-empty")) $("profile-empty").setAttribute("visible", "false");
        var set = function (id, v) { var e = $(id); if (e) e.value = v; };
        set("profile-name", data.appName || ""); set("profile-app-name", data.appName || "");
        set("profile-class-pattern", data.className || ""); set("profile-title-pattern", data.title || "");
        set("profile-icon-path", ""); set("profile-complexity", "0"); set("profile-icon-index", "0");
        var cbsBox = $("pfFlags") || $("profile-editor"); var cbs = cbsBox ? cbsBox.querySelectorAll("input[type=checkbox]") : [];
        for (var j = 0; j < cbs.length; j++) cbs[j].checked = false;
        if ($("profile-transparency")) ZUI.setSlider($("profile-transparency"), 0);
        if ($("profile-window-count")) $("profile-window-count").textContent = "0";
    };
    window.focusProfileAppName = function () { var e = $("profile-app-name"); if (e) e.focus(); };
    window.highlightFinderRow = function (data) {
        var rows = document.querySelectorAll("#active-window-rows tr");
        for (var i = 0; i < rows.length; i++) {
            var match = (rows[i].getAttribute("data-hwnd") === String(data.hwnd));
            rows[i].className = match ? "picked" : "";
            if (match) rows[i].scrollIntoView({ block: "center" });
        }
    };

    window.readProfileForm = function () {
        var val = function (id) { var e = $(id); return e ? e.value : ""; };
        var p = {
            name: (val("profile-name") || "").trim(),
            appName: (val("profile-app-name") || "").trim().toUpperCase(),
            classPattern: (val("profile-class-pattern") || "").trim(),
            titlePattern: (val("profile-title-pattern") || "").trim(),
            iconPath: (val("profile-icon-path") || "").trim(),
            iconIndex: parseInt(val("profile-icon-index"), 10) || 0,
            complexity: parseInt(val("profile-complexity"), 10) || 0,
            transparency: parseInt(val("profile-transparency"), 10) || 0
        };
        var cbs = document.querySelectorAll("#profile-editor input[data-profile]");
        for (var i = 0; i < cbs.length; i++) p[cbs[i].getAttribute("data-profile")] = cbs[i].checked;
        return p;
    };

    /* 日志渲染（视图职责）：领域数据经 Z().logs()，行级映射经 Z().logLineClass。 */
    window.refreshLogs = function () {
        var z = Z();
        var r = z.logs(300) || {};
        var raw = r.lines || [];
        var lines = [];
        for (var i = 0; i < raw.length; i++) { var s = String(raw[i]).replace(/\s+$/, ""); if (s.length) lines.push(s); }
        var pre = $("log-text");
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
        var meta = $("log-meta");
        if (meta) meta.textContent = z.T("label.minimum-level") + ": " + (r.minLevel || "-") + "    " + z.T("label.log-file") + ": " + (r.logFilePath || "-");
    };

    /* ---------- 视图状态（自 app.js 迁入）：状态栏/编辑器可见性/按钮脏态。 ---------- */
    window.setStatus = function (msg) {
        var s = $("status"); if (s) s.textContent = msg || "";
        var fb = $("footer-bar");
        if (fb) { if (msg) fb.removeAttribute("visible"); else fb.setAttribute("visible", "false"); }
    };
    window.showEditor = function (show) {
        var pe = $("profile-editor"); if (!pe) return;
        window.__profilesMode = show ? "editing" : "empty";
        if (show) pe.removeAttribute("visible"); else pe.setAttribute("visible", "false");
        var pemp = $("profile-empty"); if (pemp) pemp.setAttribute("visible", show ? "false" : "true");

    };
    /* 空态呈现 = 「当前编辑模式」派生状态：首挂、选中/草稿/删除、切主题均重新协调。
        编辑模式（已选中或草稿）编辑器可见、占位隐藏，表单内容/脏态原样；
        空态（r203 用户裁定 A）编辑器隐藏、占位整栏展示；不重置表单。 */
    window.reconcileProfilesEmpty = function () {
        var z = Z();
        var pe = $("profile-editor"), pemp = $("profile-empty");
        if (!pe || !pemp) return;
        if (!window.__profilesMode) window.__profilesMode = "empty";
        if (window.__profilesMode === "editing" || !!z.selProfile()) {
            pemp.setAttribute("visible", "false");
            if (pe.hasAttribute("visible")) pe.removeAttribute("visible");
            return;
        }
        pemp.removeAttribute("visible");
        pe.setAttribute("visible", "false");
    };
    window.updateEditorButtons = function () {
        var dirty = JSON.stringify(window.readProfileForm()) !== Z().formSnapshot();
        var sv = $("button-save-profile"), rv = $("button-revert-profile");
        if (sv) sv.disabled = !dirty;
        if (rv) rv.disabled = !dirty;
    };

    /* ---------- 应用事件接线（自 app.js onAllReady 迁入）：经语义组件事件 + 领域 API 桥接，
       app 只供领域编排（ZAPP.saveProfile 等）与原生调用（Z().call）。 ---------- */
    /* 领域入口收普通数据：ui 读 DOM 后传值，app 不依赖 Event/Element/this。 */
    function collectOptionData() {
        var o = {}; var cbs = document.querySelectorAll("#option-checks input[opt]");
        for (var i = 0; i < cbs.length; i++) o[cbs[i].getAttribute("opt")] = cbs[i].checked;
        var siEl = $("scan-interval"); var si = siEl ? parseInt(siEl.value, 10) : NaN;
        return { o: o, si: isNaN(si) ? null : si };
    }
    function fireOptionChanged() { var z = Z(); var d = collectOptionData(); z.onOptionChanged(d.o, d.si); }
    window.syncFormSnapshot = function () { Z().setFormSnapshot(JSON.stringify(window.readProfileForm())); };
    /* r207：右键菜单声明式——套件按 contextmenu= 触发并按 when 过滤声明项；
       ui 只提供纯响应回调（contextMenuSelect/confirmHandlers registration 声明的窗口函数）。 */
    window.onMenuRowSelect = function (d) { Z().contextMenuAction(d.item); };
    ZUI.contextMenuSelect("menu-active-window-rows", window.onMenuRowSelect);
    ZUI.contextMenuSelect("menu-window-rows", window.onMenuRowSelect);
    ZUI.contextMenuSelect("menu-shell-rows", window.onMenuRowSelect);
    window.onConfirmUninstallOk = function () { Z().onUninstall(); };
    ZUI.confirmHandlers("confirm-uninstall", { ok: window.onConfirmUninstallOk });
    window.onConfirmDeleteOk = function (d) {
        var z = Z();
        var nm = (d.trigger && d.trigger.getAttribute("data-profile")) || z.selProfile();
        if (!nm) return;
        var wasSel = z.selProfile();
        var wasEditing = window.__profilesMode === "editing";
        var r = z.deleteProfile(nm);
        if (!r || !r.ok) return;
        if (wasSel === nm) { window.fillProfileForm({}); z.snapshotForm(); window.updateEditorButtons(); }
        else if (wasEditing) { window.showEditor(true); }
        else { window.reconcileProfilesEmpty(); }
    };
    ZUI.confirmHandlers("confirm-delete-profile", { ok: window.onConfirmDeleteOk });
    /* 选项/表单控件统一走文档级委托：riot 重挂后仍单一接线，每次操作恰一次、传普通值。
       不再在 bindAppEvents 与 rebindOptionsPage 各绑一份（避免双请求）。 */
    var __delegated = false;
    function installDelegation() {
        if (__delegated) return; __delegated = true;
        document.addEventListener("change", function (e) {
            var t = e.target; if (!t || !t.closest) return; var z = Z();
            if (t.closest("#language-select")) z.onLanguageChange(t.value);
            else if (t.closest("#log-level-select")) z.onLogLevelChange(t.value);
            else if (t.type === "checkbox" && t.closest("#option-checks")) fireOptionChanged();
            else if (t.closest("#scan-interval")) fireOptionChanged();
            else if (t.closest("#active-window-finder")) z.call("setFinderMode", { on: t.checked });
            else if (t.closest("#auto-refresh-chk")) z.startStopLogTimer(t.checked);
        });
        document.addEventListener("input", function (e) {
            var t = e.target; if (!t || !t.closest) return;
            if (t.closest("#active-window-search")) window.renderActiveWindows();
            if (t.closest("#profile-editor")) window.updateEditorButtons();
        });
        document.addEventListener("click", function (e) {
            var t = e.target; if (!t || !t.closest) return; var z = Z();
            if (t.closest("#button-save-profile")) z.saveProfile(window.readProfileForm());
            else if (t.closest("#button-revert-profile")) z.revertProfile();
            else if (t.closest("#button-refresh-windows")) z.refreshWindows();
            else if (t.closest("#button-refresh-active")) z.refreshActiveWindows();
            else if (t.closest("#button-refresh-logs")) z.refreshLogs();
            else if (t.closest("#button-open-log-folder")) z.call("openLogFolder");
            else if (t.closest("#about-repo-link")) { e.preventDefault(); z.onRepoLinkClick(t.closest("#about-repo-link").getAttribute("href")); }
            else if (t.closest("#button-import-predef")) z.onImportPredef();
            else if (t.closest("#button-export-settings")) z.onExportSettings();
            else if (t.closest("#button-browse-icon")) {
                var cur = $("profile-icon-path");
                var r = z.call("chooseIconFile", { current: cur ? cur.value : "" });
                if (r && r.ok && r.path) {
                    if (cur) cur.value = r.path;
                    var ix = $("profile-icon-index"); if (ix) ix.value = String(r.iconIndex || 0);
                    window.updateEditorButtons();
                }
            }
        });
    }
    /* 菜单/确认对话框/分栏器实例归 ui 层（DOM 宿主）创建管理；app 只编排。 */
    window.__menuCtrl = null;
    window.ensureMenuCtrl = function () {
        if (!window.__menuCtrl) window.__menuCtrl = ZUI.menuController(document.querySelector("zui-menu"));
        return window.__menuCtrl;
    };
    window.showConfirmMsg = function (msg, cb) {
        ZUI.showConfirmOn($("confirm-delete-profile"), msg, {
            labels: { ok: Z().T("button.ok"), cancel: Z().T("button.cancel") },
            onResult: function (nm) { if (nm === "ok" && cb) cb(); }
        });
    };
    window.hideConfirmMsg = function () { ZUI.hideConfirmOn($("confirm-delete-profile")); };

    window.setupSplitter = function () {
        var c = ZUI.splitterController($("split-divider"));
        if (c) c.onResize = function () { window.saveUiPrefs(); };
        return c;
    };
    /* composition root：先注册领域订阅（普通数据），再驱动 app.initialize()；
       渲染/主题/i18n-apply/确认/排版/窗口 chrome 均在 ui。无需"订阅前丢事件再补首屏"。 */
    window.onAllReady(function () {
        var z = Z();
        z.subscribe("i18n", function () { ZI18N.apply(); if (window.ZUI && ZUI.applyEmptyTexts) ZUI.applyEmptyTexts(); });
        if (window.ZUI && ZUI.applyEmptyTexts) ZUI.applyEmptyTexts();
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
        guard(function () { ZUI.initContextMenuAutoHide(); });
        guard(function () { window.setupSplitter(); });
        guard(function () { window.applyBrand(); });
        if (window.bindAppEvents) window.bindAppEvents();
        guard(function () { window.applyUiPrefs(); });
        guard(function () { window.fillLastVisible(); });
        guard(function () { window.__reflow(); });
        /* r184 启动收敛：首帧布局未收敛前隐藏面板内容（防静态流乱版外露）；
           收敛后扫全部布局宿主再放行 */
        var settleLayout = function () {
            var ls = document.querySelectorAll("zui-vlayout, zui-hlayout, zui-tablayout");
            for (var i = 0; i < ls.length; i++) if (ls[i].__resync) ls[i].__resync();
        };
        settleLayout();   /* 同步收敛首屏（首帧即布局态） */
        /* 放行条件＝全部布局宿主的管理子盒落几何（防启动竞态残态外露）；
           100ms 轮询、2s 上限兜底放行 */
        var layoutConverged = function () {
            var hs = document.querySelectorAll("zui-vlayout, zui-hlayout");
            for (var i = 0; i < hs.length; i++) {
                var cs = hs[i].children;
                for (var j = 0; j < cs.length; j++) {
                    var c = cs[j];
                    if ((c.tagName || "").toUpperCase() === "SCRIPT") continue;
                    /* 隐藏页/隐藏子盒（rect 零）不参与收敛判定 */
                    var cr = c.getBoundingClientRect();
                    if (!cr.width && !cr.height) continue;
                    if (!c.style.position) return false;
                }
            }
            return true;
        };
        var bootTries = 0;
        var bootRelease = function () {
            settleLayout();
            if (layoutConverged() || ++bootTries > 20) {
                document.body.classList.remove("booting");
                return;
            }
            setTimeout(bootRelease, 100);
        };
        requestAnimationFrame(function () {
            requestAnimationFrame(bootRelease);
        });
        setTimeout(settleLayout, 300);
        setTimeout(settleLayout, 800);
        window.addEventListener("resize", function () {
            setTimeout(function () {
                /* r190：宿主 RO 对缩窗通知存在漏报，resize 后全布局宿主同步扫一遍 */
                settleLayout();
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
        ZUI.showPage(name);
        if (name === "windows") Z().refreshWindows();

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
        var li = $("profile-list").querySelector("li");
        if (!li) return false;
        var main = li.querySelector(".profile-main") || li;
        main.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        return true;
    };

    /* ---------- 选项页：静态 markup 单一来源；JS 仅填动态数据 ---------- */

    window.renderOptions = function () {
        var z = Z();
        var o = (z.boot() && z.boot().options) || {};
        var cbs = document.querySelectorAll("#option-checks zui-check");
        for (var i = 0; i < cbs.length; i++)
            cbs[i].checked = !!o[cbs[i].getAttribute("opt")];
        if (z.boot()) $("scan-interval").value = z.boot().scanIntervalMs || 3000;
        window.renderRuntimeSelects();
        z.renderAbout();
        if (window.ZI18N) window.ZI18N.apply();
    };

})();