/* 调试探针（原生 WM_APP+13 触发）与测试日志机制：从产品业务层 app.js 移出至此。
   仅开发开关（window.__ZTRAYIT_DEV）下由 app.js 调用 __installProbe(ctx) 安装；
   ctx 注入 app 闭包表面（$/call/menu/tableWidths 等），产品 ZAPP 不暴露这些 DOM 耦合 API。 */
window.__installProbe = function (ctx) {
    var Z = ctx || window.ZAPP;
    var $ = Z.$;
    var call = Z.call;
    window.__jsErr = "";
    window.addEventListener("error", function (e) {
        window.__jsErr += " [" + e.message + "@" + e.lineno + "]";
    });
    /* 常驻 mousedown/mousemove 调试记录（自产品业务层 app.js 移入；仅开发时安装）。 */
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
    window.__probe = function () {
        try {
            return __probeInner();
        } catch (e) {
            var st = String((e && e.stack) || "").split("\n");
            return { probeErr: String((e && e.message) || e), at: st[1] || st[2] || "?", jsErr: window.__jsErr, dbg: window.__wrDbg };
        }
    };
function __probeInner() {
        var _prevTab = Z.activeTab();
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
            var lt = document.querySelector("zui-textbox");
            logSelect = lt ? getComputedStyle(lt).userSelect : "no-el";
        } catch (e6) { logSelect = "err:" + e6.message; }
        try {
            var prevTabL = Z.activeTab();
            if (prevTabL !== "logs") switchTab("logs");
            var lt2 = document.getElementById("log-text");
            var ls2 = document.getElementById("log-section");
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
                " awInit=" + ($("active-window-table") ? $("active-window-table").getAttribute("data-drag-init") : "noel") +
                " winInit=" + ($("window-table") ? $("window-table").getAttribute("data-drag-init") : "noel") +
                " shellInit=" + ($("shell-table") ? $("shell-table").getAttribute("data-drag-init") : "noel");
            var actTbl = $("active-window-table");
            actName = "aw";
            if (Z.activeTab() === "windows") { actTbl = $("window-table"); actName = "win"; }
            else if (Z.activeTab() === "options") { actTbl = $("shell-table"); actName = "shell"; }
            var actTh0 = actTbl ? actTbl.querySelectorAll("thead th")[0] : null;
            var actHd = actTh0 ? actTh0.querySelector(".th-resize") : null;
            activeTabDbg = String(Z.activeTab());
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
            var prevT3 = Z.activeTab();
            switchTab("windows");
            var r1 = dragTable("window-table", 40);
            var r2 = dragTable("shell-table", -30);
            if (prevT3 !== Z.activeTab()) switchTab(prevT3);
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
            var prevM = Z.activeTab();
            var parts = [];
            var t = $("active-window-table");
            switchTab("activewin");
            var n = t.querySelectorAll("thead th").length;
            var s = "aw:";
            for (var ci = 0; ci < n; ci++) s += " c" + ci + dragCol(t, ci, 40) + "," + dragCol(t, ci, -40);
            parts.push(s);
            var t2 = $("window-table");
            switchTab("windows");
            var n2 = t2.querySelectorAll("thead th").length;
            var s2 = "win:";
            for (var cj = 0; cj < n2; cj++) s2 += " c" + cj + dragCol(t2, cj, 40) + "," + dragCol(t2, cj, -40);
            parts.push(s2);
            var t3 = $("shell-table");
            var n3 = t3.querySelectorAll("thead th").length;
            var s3 = "shell:";
            for (var ck = 0; ck < n3; ck++) s3 += " c" + ck + dragCol(t3, ck, 40) + "," + dragCol(t3, ck, -40);
            parts.push(s3);
            if (prevM !== Z.activeTab()) switchTab(prevM);
            matrixTest = parts.join(" ");
        } catch (e11) { matrixTest = "err:" + e11.message; }
        try {
            var ls = [];
            var lids = ["active-window-scroll", "window-scroll"];
            for (var li = 0; li < lids.length; li++) {
                var le = $(lids[li]);
                if (!le) { ls.push(lids[li] + ":none"); continue; }
                var lt = le.querySelector("table");
                ls.push(lids[li] + ":cw" + le.clientWidth + "/sw" + le.scrollWidth + "/ch" + le.clientHeight + "/sh" + le.scrollHeight + " ox=" + getComputedStyle(le).overflowX + " tbl=" + (lt ? lt.offsetWidth + "/" + lt.style.width : "-"));
            }
            var le3 = $("shell-table").parentNode;
            ls.push("shell:cw" + le3.clientWidth + "/sw" + le3.scrollWidth + " ox=" + getComputedStyle(le3).overflowX + " tbl=" + $("shell-table").offsetWidth + "/" + $("shell-table").style.width);
            listScroll = ls.join(" | ");
        } catch (e12) { listScroll = "err:" + e12.message; }
        try {
            var og = document.querySelectorAll("#option-checks zui-group").length;
            var oc = document.querySelectorAll("#option-checks input[opt]").length;
            optCheck = "groups=" + og + " checks=" + oc;
        } catch (e13) { optCheck = "err:" + e13.message; }
        try {
            var prevO = Z.activeTab();
            if (prevO !== "options") switchTab("options");
            var pg = $("page-options");
            var ah = $("about-help");
            optFit = "page sh" + pg.scrollHeight + "/ch" + pg.clientHeight + " aboutH " + ah.clientHeight + "/sh" + ah.scrollHeight;
            if (prevO !== "options") switchTab(prevO);
        } catch (e14) { optFit = "err:" + e14.message; }
        try {
            var pairs = [["active-window-table", "awColWidths"], ["window-table", "winColWidths"], ["shell-table", "shellColWidths"]];
            var cm = [];
            for (var pi = 0; pi < pairs.length; pi++) {
                var cs2 = $(pairs[pi][0]).querySelectorAll("colgroup col");
                var ws = [];
                for (var qi = 0; qi < cs2.length; qi++) ws.push(cs2[qi].style.width || "?");
                var ap = ws.join(",");
                var sv = (Z.boot() && Z.boot().uiPrefs && Z.boot().uiPrefs[pairs[pi][1]]) || "-";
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
            uiPrefsEcho = Z.boot() ? Z.boot().uiPrefs : null;
            // setUiPrefs 双写验证新配置格式落盘
            var sw0 = (uiPrefsEcho && uiPrefsEcho.splitWidth) || 300;
            var aw0 = Z.awColWidthsValue();
            var win0 = Z.tableWidths($("window-table"));
            var shell0 = Z.tableWidths($("shell-table"));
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
            var prevTab2 = Z.activeTab();
            switchTab("activewin");
            var tbl = $("active-window-table");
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
            var tabG = Z.activeTab();
            if (tabG !== "options") switchTab("options");
            var grpsG = $("option-checks").querySelectorAll("zui-group");
            var partsG = [];
            for (var giG = 0; giG < grpsG.length && giG < 2; giG++) {
                var contG = grpsG[giG].querySelector("zui-optgrid");
                var rowDivs = contG.querySelectorAll(".opt-row");
                var rowInfo = "rows=" + rowDivs.length + " disp=" + getComputedStyle(contG).display;
                if (rowDivs.length) rowInfo += " first=" + rowDivs[0].children.length + " fd=" + getComputedStyle(rowDivs[0]).display;
                if (rowDivs.length && rowDivs[0].children.length)
                    rowInfo += " cellDisp=" + getComputedStyle(rowDivs[0].children[0]).display;
                partsG.push(rowInfo);
                var clG = contG.getBoundingClientRect().left;
                var labsG = contG.querySelectorAll("zui-checkrow");
                var ppG = [];
                for (var liG = 0; liG < labsG.length; liG++) {
                    var rrG = labsG[liG].getBoundingClientRect();
                    ppG.push(Math.round(rrG.left - clG) + "/" + (labsG[liG].style.gridColumn || "-") + "/" + Math.round(rrG.top - contG.getBoundingClientRect().top));
                }
                partsG.push(ppG.join(" "));
            }
            gridDbg = partsG.join(" || ");
            if (tabG !== Z.activeTab()) switchTab(tabG);
        } catch (eG) { gridDbg = "err:" + eG.message; }
        window.__fixDbg = "";
        ZUI.fixOptSpans($("option-checks"));
        ZUI.fixOptSpans($("pfFlags"));
        var wideDbg = "n/a";
        try {
            function wideStat(sel) {
                var root = $(sel);
                if (!root) return "no-el";
                var labs = root.querySelectorAll("zui-checkrow");
                if (!labs.length) return "empty";
                var nWide = 0, nWrap = 0;
                for (var wi = 0; wi < labs.length; wi++) {
                    if (labs[wi].style.gridColumn) nWide++;
                    var t = labs[wi].querySelector("zui-opttext");
                    if (t && (t.offsetHeight > 26 || t.getClientRects().length > 1)) nWrap++;
                }
                return "wide=" + nWide + " wrap=" + nWrap;
            }
            var curTabW = Z.activeTab();
            if (curTabW !== "options") switchTab("options");
            var optStat = wideStat("option-checks");
            if (curTabW !== "profiles") switchTab("profiles");
            var pfLi2 = document.querySelectorAll("#profile-list .profile-main");
            if (pfLi2.length) pfLi2[0].click();
            else Z.fillProfileForm({ name: "", appName: "", classPattern: "", titlePattern: "", iconPath: "", complexity: 0, transparency: 0, windowCount: 0 });
            var pfStat = wideStat("pfFlags");
            if (curTabW !== Z.activeTab()) switchTab(curTabW);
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
            var cssW98l = document.querySelector('link[href="zlibs/zui98.css"]');
            var cb0 = document.querySelector("label.inline input[type=checkbox]");
            var det = "-";
            if (cb0) {
                var ccs = getComputedStyle(cb0);
                var lcs0 = getComputedStyle(cb0.parentNode);
                det = "accent=" + ccs.accentColor + " fontFamily=" + lcs0.fontFamily.substring(0, 40);
            }
            cb98 = "classicLink=" + (cssW98l ? "present" : "gone") + " ui=" +
                document.body.getAttribute("ui") + " " + det;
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
                    if (oel.id === "window-scroll") {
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
            var oc = $("option-checks");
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
            activeTab: Z.activeTab(),
            cb98: cb98,
            ovfDbg: ovfDbg,
            title: document.title,
            language: Z.boot() ? Z.boot().language : null,
            version: Z.boot() ? Z.boot().version : null,
            stringsCount: (Z.boot() && Z.boot().strings) ? Object.keys(Z.boot().strings).length : 0,
            tabs: tabs,
            optionChecks: document.querySelectorAll("#option-checks label").length,
            languageOptions: document.querySelectorAll("#language-select option").length,
            logLevelOptions: document.querySelectorAll("#log-level-select option").length,
            windowRows: document.querySelectorAll("#window-rows tr").length,
            activeWindowRows: document.querySelectorAll("#active-window-rows tr").length,
            profileItems: document.querySelectorAll("#profile-list li").length,
            profileDelButtons: document.querySelectorAll("#profile-list .profile-del").length,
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
                            + " footer=" + rr($("footer-bar"))
                            + " head=" + rr(document.querySelector("header"))
                            + " strip=" + rr(document.querySelector("zui-tabstrip").firstElementChild)
                            + " footIn=" + rr(document.querySelector("zui-statusbar").__inner)
                            + " statusHost=" + rr(document.querySelector("zui-statusbar"))
                            + " pre=" + rr($("about-help"))
                            + " main=" + rr(document.querySelector("main"))
                            + " body=" + rr(document.body);
                    })()
                        + " tb2=" + (function () {
                            var hs = document.querySelectorAll("zui-titlebtn");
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
                        + " tbar=" + innerOf("zui-titlebar")
                        + " tb=" + (function () {
                            var hs = document.querySelectorAll("zui-titlebtn");
                            var out = [];
                            for (var i = 0; i < hs.length; i++) {
                                out.push(i + ":" + (hs[i].__done ? 1 : 0)
                                    + "/" + (hs[i].__inner ? hs[i].__inner.className : "-")
                                    + "/" + hs[i].firstElementChild.tagName);
                            }
                            return out.join(" ");
                        })()
                        + " tab0=" + innerOf("zui-tab")
                        + " scan=" + (function () {
                            var s = $("scan-interval");
                            return s ? s.tagName + "." + s.className + " val=" + s.value : "none";
                        })()
                        + " about=" + innerOf("#about-section zui-sunken, zui-sunken#about-help");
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
                    var fb = document.getElementById("footer-bar").getBoundingClientRect();
                    var ph = document.getElementById("about-help").getBoundingClientRect();
                    return "main=" + Math.round(mb.top) + "," + Math.round(mb.height) +
                        " scroll=" + mn.scrollHeight +
                        " footer=" + Math.round(fb.top) +
                        " pre=" + Math.round(ph.top) + "," + Math.round(ph.height) +
                        " body=" + document.body.scrollHeight;
                } catch (eh) { return "err"; }
            })(),
            contextMenuProbe: (function () {
                try {
                    Z.menu().show(50, 50, [{ label: "A" }, { sep: true }, { label: "B" }]);
                    var cm = document.querySelector("zui-menu");
                    var cs = getComputedStyle(cm);
                    var cr = cm.getBoundingClientRect();
                    var r = "pos=" + cs.position + " disp=" + cs.display + " rect=" + Math.round(cr.left) + "," + Math.round(cr.top) + "," + Math.round(cr.width) + "x" + Math.round(cr.height);
                    Z.menu().hide();
                    return r;
                } catch (eh) { return "err"; }
            })(),
            confirmProbe: (function () {
                try {
                    Z.showConfirm("probe-msg", function () { });
                    var cd = document.getElementById("confirm-delete-profile");
                    var cs = getComputedStyle(cd);
                    var cr = cd.getBoundingClientRect();
                    var msg = cd.querySelector(".confirm-msg");
                    var btns = cd.querySelectorAll(".confirm-btns button");
                    var labels = [];
                    for (var bi = 0; bi < btns.length; bi++) labels.push(btns[bi].textContent);
                    var r = "disp=" + cs.display + " pos=" + cs.position
                        + " rect=" + Math.round(cr.left) + "," + Math.round(cr.top) + "," + Math.round(cr.width) + "x" + Math.round(cr.height)
                        + " msg=" + (msg ? msg.textContent : "-")
                        + " btns=" + btns.length + "[" + labels.join(",") + "]";
                    Z.hideConfirm();
                    return r;
                } catch (eh) { return "err:" + eh.message; }
            })(),
            riotLife: (function () {
                try {
                    if (typeof window.renderOptions !== "function") return "no-render";
                    var before = document.querySelectorAll("#option-checks zui-group").length;
                    window.renderOptions();
                    var mid = document.querySelectorAll("#option-checks zui-group").length;
                    window.renderOptions();
                    var after = document.querySelectorAll("#option-checks zui-group").length;
                    var hosts = document.querySelectorAll("#page-options > ztrayit-options").length;
                    return "repeat=" + before + "/" + mid + "/" + after
                        + " hosts=" + hosts + " err=" + (window.__riotErr || "none");
                } catch (e) { return "err:" + e.message; }
            })(),
            optDbg: (function () {
                try {
                    var oc = $("option-checks");
                    var s = "optKids=" + (oc ? oc.childElementCount : -1);
                    var gs = document.querySelectorAll("#option-checks zui-group");
                    s += " flagGroups=" + gs.length;
                    for (var gi = 0; gi < gs.length && gi < 2; gi++) {
                        var g = gs[gi];
                        s += " | g" + gi + " done=" + (g.__done ? 1 : 0) + " kids=" + g.childElementCount
                            + " fc=" + (g.firstElementChild ? g.firstElementChild.tagName : "-")
                            + " html=" + g.innerHTML.length;
                    }
                    s += " html=" + (oc ? oc.innerHTML.substring(0, 90) : "-");
                    return s;
                } catch (e) { return "err:" + e.message; }
            })(),
            domDbg: "gridHosts=" + document.querySelectorAll("zui-grid").length
                + " innerTables=" + document.querySelectorAll("zui-grid table").length
                + " window-rows=" + ($("window-rows") ? "y" : "n")
                + " winTblTag=" + ($("window-table") ? $("window-table").tagName : "-")
                + " ZW98=" + (window.ZUI ? 1 : 0)
                + " ce=" + (window.customElements ? 1 : 0)
                + " hostKids=" + (function () {
                    var h = document.querySelector("zui-grid");
                    return h ? h.childElementCount : -1;
                })(),
            cbToggle: (function () {
                try {
                    var cb0 = document.querySelector("#option-checks input[opt]");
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
};