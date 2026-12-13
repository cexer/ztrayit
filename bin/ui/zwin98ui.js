/* ZTrayIt Win98 组件行为层（与 zwin98ui.css 配套）
   样式在 CSS、能力在这里：类名常量、控件工厂、状态切换辅助、自定义元素封装、riot 集成。
   app.js 只调 ZW98UI.* API 与处理业务（原生桥/i18n/数据），不再手写组件类名。
   自定义元素（<zwin98-button> 等）：业务标记只写 tag；materialize 型宿主把原生控件
   与组件类收进内部元素并转发属性（含 MutationObserver 后置转发）；自类型宿主
   （listbox/menu）自身即盒。JS 工厂路径产出带组件类的原生元素，两路径类名一致。 */
(function (global) {
    var CLS = {
        windowframe: "zwin98-windowframe",
        tab: "tab zwin98-tab",
        tabActive: "tab zwin98-tab active",
        tabstrip: "zwin98-tabstrip",
        titlebar: "zwin98-titlebar",
        titlebtn: "zwin98-titlebtn",
        panel: "zwin98-panel",
        group: "zwin98-group",
        sunken: "zwin98-sunken",
        grid: "zwin98-grid",
        btn: "zwin98-button",
        field: "zwin98-field",
        check: "zwin98-check",
        slider: "zwin98-slider",
        tag: "zwin98-tag",
        menu: "zwin98-menu",
        menuHidden: "zwin98-menu",
        listbox: "zwin98-listbox",
        sep: "zwin98-sep",
        confirm: "zwin98-confirm",
        statusbar: "zwin98-statusbar"
    };

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    /* 分组框：fieldset.zwin98-group + legend */
    function group(labelText) {
        var fs = el("fieldset", CLS.group);
        fs.appendChild(el("legend", null, labelText));
        return fs;
    }

    function checkbox() {
        var c = el("input", CLS.check);
        c.type = "checkbox";
        return c;
    }

    function button(label, opts) {
        var b = el("button", CLS.btn, label);
        /* 工厂路径：业务传公共 variant（如 icon），组件维护 modifier class。 */
        if (opts && opts.variant) b.classList.add("zwin98-button--" + opts.variant);
        return b;
    }
    function tag(text) { return el("span", CLS.tag, text); }
    function sep() { return el("div", CLS.sep); }

    /* 列表框容器（沉框+行选中态，自类型宿主即盒）与配置列表行 */
    function listbox(baseCls) {
        return el("zwin98-listbox", (baseCls ? baseCls + " " : "") + CLS.listbox);
    }
    function listItem(selected) { return el("li", selected ? "selected" : null); }

    /* 通用网格单元格（套件拥有）：clip 截断单元格 / 图标+文本单元格。
       业务与桥接层经此构建行内容，不再各自内联 td.clip / img.icon16 细节。 */
    function gridCell(text) {
        var td = document.createElement("td");
        td.textContent = (text == null ? "" : String(text));
        td.className = "clip";
        return td;
    }
    function iconCell(iconSrc, text) {
        var td = document.createElement("td");
        td.className = "clip";
        if (iconSrc) {
            var im = document.createElement("img");
            im.className = "icon16";
            im.src = iconSrc;
            td.appendChild(im);
            td.appendChild(document.createTextNode(" "));
        }
        td.appendChild(document.createTextNode(text == null ? "" : String(text)));
        return td;
    }

    /* 页签选中态切换（保留组件类） */
    function setTabActive(tabs, name) {
        for (var i = 0; i < tabs.length; i++)
            tabs[i].className = (tabs[i].getAttribute("bind") === name) ? CLS.tabActive : CLS.tab;
    }

    /* 窗口焦点失焦态（.zwin98-windowframe.inactive） */
    function setWindowActive(active) {
        document.body.classList[active ? "remove" : "add"]("inactive");
    }

    /* ---------- 自定义元素封装 ----------
       本环境（WebView2）实测 custom element 反应（connectedCallback）不触发，
       故升级由两条通路保证：① 启动时对已解析宿主主动升级；
       ② 全局 MutationObserver 对后续插入（riot 渲染等）主动升级；
       connectedCallback 仍挂同一升级函数作双保险（__done 去重）。 */
    var FORWARD = ["title", "disabled", "checked", "value", "placeholder",
        "min", "max", "step", "type", "style", "tabindex", "label"];
    var UPGRADERS = {};

    /* 窗口系统按钮字形与规格：buttons="min|max|close" 由 zwin98-titlebar 属性指定。
       max 按钮持有最大化/恢复两种字形，由窗口实例按状态切换（业务不内嵌 SVG）。 */
    var BTN_DEFS = {
        min: { id: "windowMinimize", cls: "zwin98-titlebtn--min", title: "-",
            path: "M3 7.5h10v1.6H3z" },
        max: { id: "windowToggleMaximize", cls: "zwin98-titlebtn--max", title: "□",
            path: "M3.5 3.5h9v9h-9zM5 5v6h6V5z",
            restorePath: "M5.5 2.5h8v8h-1.6V4.1H5.5zM2.5 5.5h8v8h-8zM4.1 7.1v4.8h4.8V7.1z" },
        close: { id: "windowClose", cls: "win-close zwin98-titlebtn--close", title: "×",
            path: "M4.5 4.5l1.4-1.4L8 5.2l2.1-2.1 1.4 1.4L9.4 6.6l2.1 2.1-1.4 1.4L8 8l-2.1 2.1-1.4-1.4 2.1-2.1-1.4-1.4 2.1-2.1z" }
    };
    function titleBtnSvg(path) {
        return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + path + '"/></svg>';
    }

    /* 通用图标字形：业务只写 icon="name"，矢量 path 归套件管。 */
    var KIT_ICONS = {
        options: "M2 4h7v2H2zM11 4h3v2h-3zM2 10h3v2H2zM7 10h7v2H7z",
        windows: "M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z",
        activewin: "M2 3h12v2H2zM2 7h12v2H2zM2 11h8v2H2z",
        profiles: "M2 2h7v3H2zM11 2h3v3h-3zM2 7h3v7H2zM7 7h2v7H7zM11 7h3v7h-3z",
        logs: "M2 2h2v2H2zM6 2h8v2H6zM2 7h2v2H2zM6 7h8v2H6zM2 12h2v2H2zM6 12h8v2H6z",
        import: "M7 2h2v5h2.5L8 10.5 4.5 7H7zM3 12h10v2H3z",
        export: "M8 4l3.5 3.5h-7zM7 7.5h2v4H7zM3 13h10v1.5H3z",
        uninstall: "M6 2h4v1.5h3.5V6h-11V3.5H6zM4.5 7.5h7L10.5 14h-5z",
        refresh: "M8 2a6 6 0 1 0 6 6h-2a4 4 0 1 1-4-4zM8 0l3 3-3 3z",
        folder: "M2 4.5h4.5l1.2 1.8H14V13H2z",
        save: "M6.2 12.4L2.6 8.8l1.5-1.5 2.1 2.1 5.7-5.7 1.5 1.5z",
        revert: "M6 3a5 5 0 1 0 5 5h-2a3 3 0 1 1-3-3zM6 0.5L9.5 3 6 5.5z",
        browse: "M2 4.5h4.5l1.2 1.8H14V13H2z",
        delete: "M6 2h4v1.5h3.5V6h-11V3.5H6zM4.5 7.5h7L10.5 14h-5z"
    };
    function injectIcon(inner, name) {
        if (!name || !KIT_ICONS[name] || inner.querySelector("svg")) return;
        var NS = "http://www.w3.org/2000/svg";
        var svg = document.createElementNS(NS, "svg");
        svg.setAttribute("viewBox", "0 0 16 16");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("data-kit-icon", "1");   /* 套件注入标记：供 icon 属性变更时替换 */
        var path = document.createElementNS(NS, "path");
        path.setAttribute("d", KIT_ICONS[name]);
        svg.appendChild(path);
        inner.insertBefore(svg, inner.firstChild);
    }

    function makeLegend(inner, key) {
        var lg = inner.querySelector("legend");
        if (!lg) {
            lg = document.createElement("legend");
            inner.insertBefore(lg, inner.firstChild);
        }
        lg.setAttribute("title", key || "");
        lg.textContent = key || "";
        return lg;
    }

    /* r186 裁定：padding 为全体 UI 组件共用的 markup 声明属性（1-4 值，纯数字
       补 px）；转化层写入组件内盒（host.__inner，无内盒即宿主自身）；MO 变更即效。
       布局宿主的 padding 属性同时供引擎剩余池扣减（layoutPadding 同值）。
       r192：占位符 "?"＝该边不覆盖套件默认值（CSS 简写展开后逐边处理）。 */
    function parsePaddingAttr(host, v) {
        if (v === null) return null;
        var tk = v.split(/\s+/).filter(function (x) { return x !== ""; });
        if (!tk.length) return null;
        var e;
        if (tk.length === 1) e = [tk[0], tk[0], tk[0], tk[0]];
        else if (tk.length === 2) e = [tk[0], tk[1], tk[0], tk[1]];
        else if (tk.length === 3) e = [tk[0], tk[1], tk[2], tk[1]];
        else e = tk.slice(0, 4);
        return e.map(function (x) { return x === "?" ? null : x; });
    }
    function applyPaddingAttr(host) {
        var box = host.__inner || host;
        var sides = ["Top", "Right", "Bottom", "Left"];
        var e = parsePaddingAttr(host, host.getAttribute("padding"));
        var cs = getComputedStyle(box);
        for (var i = 0; i < 4; i++) {
            var v = e ? e[i] : null;
            if (v === null) box.style["padding" + sides[i]] = "";
            else box.style["padding" + sides[i]] = /^\d+(\.\d+)?$/.test(v) ? v + "px" : v;
        }
    }
    function upgradeHost(host) {
        var fn = UPGRADERS[host.tagName.toLowerCase()];
        if (fn && !host.__done) {
            host.__done = true;
            try {
                fn(host);
            } catch (e) {
                global.__upErr = (global.__upErr || "") + " " + host.tagName + ":" + e.message;
            }
            applyPaddingAttr(host);
            if (!host.__padMO) {
                host.__padMO = new MutationObserver(function () { applyPaddingAttr(host); });
                host.__padMO.observe(host, { attributes: true, attributeFilter: ["padding"] });
            }
            /* r207：contextmenu="菜单id" 声明触发点（套件绑定，业务不写监听） */
            if (host.hasAttribute && host.hasAttribute("contextmenu")) bindContextTrigger(host);
        }
    }

    /* ---------- r207 声明式右键菜单/确认框：触发与响应全走属性声明，
       套件只做过滤/拼装/触发；响应回调为 cmd/value/visible declarations + JS registered callbacks / child button onclick 声明的窗口函数 ---------- */
    function rowFromTr(tr) {
        if (!tr) return null;
        var tbody = tr.parentElement;
        var row = { table: tbody ? tbody.id : "" };
        var at = tr.attributes;
        for (var i = 0; i < at.length; i++) {
            var an = at[i].name;
            if (an.indexOf("data-") !== 0) continue;
            var key = an.slice(5).replace(/-([a-z])/g, function (m0, c) { return c.toUpperCase(); });
            var v = at[i].value;
            row[key] = (v === "1") ? true : (v === "0" ? false : v);
        }
        return row;
    }
    function evalTermVal(t, row) {
        t = String(t).replace(/^\s+|\s+$/g, "");
        var neg = t.charAt(0) === "!";
        if (neg) t = t.slice(1).replace(/^\s+|\s+$/g, "");
        var v;
        if (/^true$/i.test(t)) v = true;
        else if (/^false$/i.test(t)) v = false;
        else {
            var m = /^row\.([A-Za-z0-9_]+)$/.exec(t);
            v = m && row ? row[m[1]] : undefined;
        }
        return neg ? !v : v;
    }
    function evalAndGroup(g, row) {
        var terms = String(g).split("&&");
        for (var i = 0; i < terms.length; i++)
            if (!evalTermVal(terms[i], row)) return false;
        return true;
    }
    function evalWhen(expr, row) {
        if (!expr) return true;
        var ors = String(expr).split("||");
        for (var i = 0; i < ors.length; i++)
            if (evalAndGroup(ors[i], row)) return true;
        return false;
    }
    function menuItemsFromHost(menu, row) {
        var out = [];
        var kids = menu.__menuDecl || menu.children;
        for (var i = 0; i < kids.length; i++) {
            var k = kids[i];
            var tg = (k.tagName || "").toLowerCase();
            if (tg !== "zwin98-menuitem" && tg !== "zwin98-menusep") continue;
            if (!evalWhen(k.getAttribute("visible") || k.getAttribute("when"), row)) continue;
            if (tg === "zwin98-menusep") { out.push({ sep: true }); continue; }
            var valExpr = k.getAttribute("value");
            var val = valExpr ? evalTermVal(valExpr, row) : undefined;
            var title = k.getAttribute("title") || "";
            var label = window.T ? window.T(title) : title;
            var chk = k.getAttribute("check");
            var hasChk = !!(chk && evalWhen(chk, row));
            var item = {
                table: row ? row.table : "", action: k.getAttribute("cmd") || k.getAttribute("data-cmd") || "",
                check: hasChk,
                hwnd: row && row.hwnd !== undefined && row.hwnd !== null && row.hwnd !== "" && isFinite(Number(row.hwnd)) ? Number(row.hwnd) : undefined, profile: row ? row.profile : undefined,
                iconKey: row ? row.iconKey : undefined, value: val, hidden: val
            };
            out.push({
                label: label,
                check: hasChk,
                fn: (function (menuEl, itemObj, rowObj) {
                    return function () {
                        var d = { table: rowObj.table, cmd: itemObj.action, item: itemObj, row: rowObj };
                        var h = menuEl.__menuSelect;
                        if (typeof h === "function") { h(d); return; }
                        var hn = menuEl.getAttribute("onselect");
                        if (hn && window[hn]) window[hn](d);
                    };
                })(menu, item, row),
                detail: {
                    table: row ? row.table : "", cmd: item.action, item: item, row: row
                }
            });
        }
        return out;
    }
    function bindContextTrigger(host) {
        if (host.__ctxBound) return;
        host.__ctxBound = true;
        host.addEventListener("contextmenu", function (e) {
            if (e.target && e.target.closest && e.target.closest("zwin98-textbox")) return;
            var tr = e.target && e.target.closest ? e.target.closest("tr") : null;
            var menu = document.getElementById(host.getAttribute("contextmenu") || "");
            if (!tr || !menu) return;
            e.preventDefault();
            var row = rowFromTr(tr);
            var c = menuController(menu);
            if (c) c.show(e.clientX, e.clientY, menuItemsFromHost(menu, row));
        });
    }
    function contextMenuSelect(sel, fn) {
        var menus;
        if (sel === null || sel === undefined || sel === "*") menus = document.querySelectorAll("zwin98-menu");
        else if (typeof sel === "string") menus = [document.getElementById(sel)];
        else menus = [sel];
        for (var i = 0; i < menus.length; i++) if (menus[i]) menus[i].__menuSelect = fn;
    }
    /* 确认框声明式触发：元素 confirm="确认框id"；onok/oncancel 为窗口响应函数 */
    function openConfirmDecl(el, trigger) {
        var c = confirmController(el);
        if (!c) return;
        var T = window.T || function (x) { return x; };
        c.__trigger = trigger;
        c.onResult = null;
        var msgAttr = el.getAttribute("message");
        c.show(msgAttr ? T(msgAttr) : undefined);
    }
    document.addEventListener("click", function (e) {
        var el = e.target && e.target.closest ? e.target.closest("[confirm]") : null;
        if (!el) return;
        var host = document.getElementById(el.getAttribute("confirm") || "");
        if (host) openConfirmDecl(host, el);
    }, true);

    function scanRoot(root) {
        for (var t in UPGRADERS) {
            var list = root.querySelectorAll(t);
            for (var i = 0; i < list.length; i++) upgradeHost(list[i]);
        }
    }

    /* 内容更新机制：Riot/业务在升级后向宿主补写子节点时，父宿主 __resync 把
       散落子节点收进组件内部结构（不靠一次性 setTimeout 掩盖时序）。 */
    new MutationObserver(function (muts) {
        for (var k = 0; k < muts.length; k++) {
            var added = muts[k].addedNodes;
            for (var j = 0; j < added.length; j++) {
                var n = added[j];
                if (n.nodeType !== 1) continue;
                if (UPGRADERS[n.tagName.toLowerCase()]) upgradeHost(n);
                scanRoot(n);
                var par = n.parentElement;
                if (par && par.__resync) {
                    try { par.__resync(); } catch (e0) { }
                }
            }
        }
    }).observe(document.documentElement, { childList: true, subtree: true });

    /* 统一自定义元素注册：ES6 class 合法构造（super() 先行）+ 统一生命周期；
       并暴露公共 value/checked/disabled/focus 接口（代理内部真实控件），
       业务不穿透组件内部 DOM、不依赖 __inner。 */
    function registerCE(tagName) {
        try {
            customElements.define(tagName, class extends HTMLElement {
                constructor() { super(); this.__pend = {}; }
                connectedCallback() {
                    this.__detached = false;
                    if (this.__released) { if (this.__rewire) { try { this.__rewire(); } catch (e) { } } }
                    else upgradeHost(this);
                }
                /* 普通 DOM 搬动/重排（reparent/reorder）不销毁内容：保留 __inner、
                   __done、监听与状态。仅当异步检查确认已脱离文档才回收 observer/
                   监听（__release，内容仍在）；显式 destroy() 才做完整拆除。 */
                disconnectedCallback() {
                    var self = this;
                    self.__detached = true;
                    if (self.__gcTimer) clearTimeout(self.__gcTimer);
                    self.__gcTimer = setTimeout(function () {
                        self.__gcTimer = null;
                        if (self.__detached && !self.isConnected && !self.__released && self.__release) {
                            try { self.__release(); } catch (e) { }
                        }
                    }, 0);
                }
                destroy() {
                    this.__destroyed = true;
                    if (this.__dispose) { try { this.__dispose(); } catch (e) { } }
                }
                get value() { var i = this.__inner; if (i) return i.value; return this.__pend ? this.__pend.value : undefined; }
                set value(v) { var i = this.__inner; if (i) i.value = v; else { if (!this.__pend) this.__pend = {}; this.__pend.value = v; } }
                get checked() { var i = this.__inner; if (i) return i.checked; return this.__pend ? this.__pend.checked : undefined; }
                set checked(v) { var i = this.__inner; if (i) i.checked = v; else { if (!this.__pend) this.__pend = {}; this.__pend.checked = v; } }
                get disabled() { var i = this.__inner; if (i) return i.disabled; return this.__pend ? this.__pend.disabled : undefined; }
                set disabled(v) { var i = this.__inner; if (i) i.disabled = v; else { if (!this.__pend) this.__pend = {}; this.__pend.disabled = v; } }
                focus() {
                    var i = this.__inner;
                    if (i && i.focus) i.focus();
                    else HTMLElement.prototype.focus.call(this);
                }
            });
        } catch (e) { /* 反应不触发的环境靠 observer 通路 */ }
    }

    function defineCE(tagName, innerTag, kitCls, forceType, post) {
        UPGRADERS[tagName] = function (host) {
            var inner = document.createElement(innerTag);
            var hostCls = host.getAttribute("class") || "";
            inner.className = (hostCls ? hostCls + " " : "") + kitCls;
            for (var i = 0; i < FORWARD.length; i++) {
                var a = FORWARD[i];
                /* 引擎管理的几何 style 不镜像到内层（否则内层盒被顶出宿主） */
                if (a === "style" && host.__layoutManaged) continue;
                if (host.hasAttribute(a)) inner.setAttribute(a, host.getAttribute(a));
            }
            var attrs = host.attributes;
            for (var j = 0; j < attrs.length; j++) {
                var an = attrs[j].name;
                /* 契约属性（opt 槽键/data-* 载荷）随宿主镜像到内层控件 */
                if ((an.indexOf("data-") === 0 || an === "opt") && !inner.hasAttribute(an))
                    inner.setAttribute(an, attrs[j].value);
            }
            if (forceType) inner.type = forceType;
            while (host.firstChild) inner.appendChild(host.firstChild);
            host.appendChild(inner);
            host.__inner = inner;
            if (host.hasAttribute("label")) makeLegend(inner, host.getAttribute("label"));
            if (host.hasAttribute("active")) inner.classList.add("active");
            /* 回放连接前缓存的公共接口值（保留 __pend 对象供脱离后访问）。 */
            if (host.__pend) {
                if ("value" in host.__pend) inner.value = host.__pend.value;
                if ("checked" in host.__pend) inner.checked = host.__pend.checked;
                if ("disabled" in host.__pend) inner.disabled = host.__pend.disabled;
            }
            /* 内容更新机制：Riot/业务在升级后向宿主补写子节点时归位进内部结构。 */
            host.__resync = function () {
                if (!host.__inner) return;
                var ch = Array.prototype.slice.call(host.childNodes);
                for (var i = 0; i < ch.length; i++)
                    if (ch[i] !== host.__inner) host.__inner.appendChild(ch[i]);
            };
            /* 显式拆除（destroy）：移除内部结构与全部钩子。 */
            host.__dispose = function () {
                if (host.__attrObs) { host.__attrObs.disconnect(); host.__attrObs = null; }
                if (host.__inner && host.__inner.parentNode === host) host.removeChild(host.__inner);
                host.__done = false; host.__inner = null; host.__resync = null;
                host.__release = null; host.__rewire = null;
            };
            if (post) post(host, inner);
            /* 公共 variant 属性 → 组件内部维护 modifier class（声明路径与工厂 ZW98UI.button({variant}) 一致）。 */
            var varPrefix = kitCls + "--";
            var applyVariant = function (target, variant) {
                var keep = [];
                var cs = (target.className || "").split(/\s+/);
                for (var q = 0; q < cs.length; q++) if (cs[q] && cs[q].indexOf(varPrefix) !== 0) keep.push(cs[q]);
                if (variant) keep.push(varPrefix + variant);
                target.className = keep.join(" ");
            };
            applyVariant(inner, host.getAttribute("variant"));
            var filter = FORWARD.slice();
            if (filter.indexOf("opt") < 0) filter.push("opt");
            var attrObs = new MutationObserver(function (recs) {
                for (var k = 0; k < recs.length; k++) {
                    var t = recs[k].target, n = recs[k].attributeName;
                    if (!n) continue;
                    if (n === "class") {
                        inner.className = ((t.getAttribute("class") || "") + " " + kitCls)
                            .replace(/\s+/g, " ").replace(/^ | $/g, "");
                        continue;
                    }
                    if (n === "label") {
                        makeLegend(inner, t.getAttribute("label") || "");
                        continue;
                    }
                    if (n === "active") {
                        if (t.hasAttribute("active")) inner.classList.add("active");
                        else inner.classList.remove("active");
                        continue;
                    }
                    if (n === "variant") {
                        applyVariant(inner, t.getAttribute("variant"));
                        continue;
                    }
                    if (n === "icon") {
                        /* Riot 在插入后补写 icon 属性：重注入套件图标（先移除旧注入 svg）。 */
                        var oldSvg = inner.querySelectorAll("svg[data-kit-icon]");
                        for (var oi = 0; oi < oldSvg.length; oi++) if (oldSvg[oi].parentNode) oldSvg[oi].parentNode.removeChild(oldSvg[oi]);
                        injectIcon(inner, t.getAttribute("icon"));
                        continue;
                    }
                    if (n === "style" && t.__layoutManaged) continue;
                    if (t.hasAttribute(n)) inner.setAttribute(n, t.getAttribute(n));
                    else inner.removeAttribute(n);
                }
            });
            host.__attrObs = attrObs;
            var attrOpts = { attributes: true, attributeFilter: filter.concat(["class", "label", "active", "variant", "icon"]) };
            attrObs.observe(host, attrOpts);
            /* 确认脱离时回收属性 observer（内容保留）；重挂时重连。 */
            host.__release = function () {
                if (host.__attrObs) host.__attrObs.disconnect();
                host.__released = true;
            };
            host.__rewire = function () {
                if (host.__attrObs) host.__attrObs.observe(host, attrOpts);
                host.__released = false;
            };
        };
        registerCE(tagName);
    }

    function defineSelfCE(tagName, kitCls) {
        UPGRADERS[tagName] = function (host) {
            var self = host;
            host.classList.add(kitCls);
            new MutationObserver(function () {
                if (!self.classList.contains(kitCls)) self.classList.add(kitCls);
            }).observe(host, { attributes: true, attributeFilter: ["class"] });
        };
        registerCE(tagName);
    }

    /* 注类型宿主：宿主内是真实 <table>（解析器要求 table 系子标签必须有
       <table> 祖先），套件只往首个子元素上注入组件类。 */
    function defineClasserCE(tagName, childTag, kitCls) {
        UPGRADERS[tagName] = function (host) {
            var kids = host.children;
            for (var i = 0; i < kids.length; i++) {
                if (kids[i].tagName === childTag.toUpperCase()) {
                    kids[i].classList.add(kitCls);
                    break;
                }
            }
        };
        registerCE(tagName);
    }

    /* 命名约定（r164 用户裁定）：契约面属性一律裸名（bind/output/opt/slot/ui）；
       data-* 仅留作行内部载荷槽（hwnd/idx 等数据集风格属性）。 */
    /* 宿主 title=i18n 键 → 组件生成标签 span（ZI18N.apply 换文案）；业务自带文本/子节点时沿用 */
    function ensureLabelSpan(host, inner) {
        var key = host.getAttribute("title");
        if (key && !inner.querySelector("span") && !inner.textContent.trim()) {
            var sp = document.createElement("span");
            sp.setAttribute("title", key);
            sp.textContent = key;
            inner.appendChild(sp);
        }
    }
    defineCE("zwin98-button", "button", "zwin98-button", null, function (host, inner) {
        injectIcon(inner, host.getAttribute("icon"));
        ensureLabelSpan(host, inner);
    });
    defineCE("zwin98-check", "input", "zwin98-check", "checkbox", function (host, inner) {
        /* 裸 check + title：组件自包 label+文本行（等价 checkrow，点文案/空格/禁用同原生）；
           在 checkrow 内或无 title 时保持裸复选框/既有结构；tip 属性作行悬浮文案。
           title 可能晚于升级到达（riot 属性补丁），观察补建。 */
        var build = function () {
            var key = host.getAttribute("title");
            if (!key || !host.__inner) return;
            if (host.parentElement && host.parentElement.tagName === "ZWIN98-CHECKROW") return;
            if (host.__row) return;
            host.classList.add("zwin98-checkrow");
            var label = document.createElement("label");
            label.className = "zwin98-checkrow-label";
            host.appendChild(label);
            host.__row = label;
            label.appendChild(inner);
            var tip = host.getAttribute("tip");
            if (tip) label.setAttribute("title", tip);
            var sp = document.createElement("span");
            sp.setAttribute("title", key);
            sp.textContent = key;
            /* 晚于 ZI18N.apply 生成的标签立即换文案（否则显示原始键且折行撑高页面） */
            if (global.ZI18N) {
                var v = global.ZI18N.t(key);
                if (v && v !== key) sp.textContent = v;
            }
            sp.__ziKey = key;
            label.appendChild(sp);
        };
        build();
        if (!host.__row && !host.__titleObs) {
            host.__titleObs = new MutationObserver(build);
            host.__titleObs.observe(host, { attributes: true, attributeFilter: ["title"] });
        }
    });
    /* r197：标签绑定归控件升级（formfield 组件退役）：markup 声明
       <label for="宿主id">，升级时真实控件取唯一内部 id（宿主id+"-ctl"），
       label.for 重定向到真实控件，标签点击聚焦控件的行为保留。 */
    var ffSeq = 0;
    function bindFieldLabel(host, inner) {
        if (!host.id) return;
        var want = host.id + "-ctl";
        var ex = document.getElementById(want);
        if (ex && ex !== inner) want = "ff" + (++ffSeq);
        inner.id = want;
        var labs = document.querySelectorAll('label[for="' + host.id + '"]');
        for (var i = 0; i < labs.length; i++) labs[i].setAttribute("for", inner.id);
    }
    defineCE("zwin98-input", "input", "zwin98-field", null, function (host, inner) { bindFieldLabel(host, inner); });
    defineCE("zwin98-select", "select", "zwin98-field", null, function (host, inner) { bindFieldLabel(host, inner); });
    /* 滑杆：可选 output 关联数值显示（id），程序设值与用户 input 都同步该显示。 */
    defineCE("zwin98-slider", "input", "zwin98-slider", "range", function (host, inner) {
        bindFieldLabel(host, inner);
        inner.addEventListener("input", function () { syncSliderOutput(host, inner); });
    });
    function syncSliderOutput(host, inner) {
        var out = host.getAttribute ? host.getAttribute("output") : null;
        var o = out ? document.getElementById(out) : null;
        if (o) o.textContent = inner.value;
    }
    function setSlider(el, value) {
        if (!el) return;
        var inner = el.__inner || el;
        inner.value = value;
        syncSliderOutput(el, inner);
    }
    defineCE("zwin98-group", "fieldset", "zwin98-group", null, function (host, inner) {
        /* 组件内填充：宿主保持 contents（引擎几何落 fieldset）；fieldset 内纵向
           flex 使 fill 子控件（textbox 等）填满剩余（历史形态） */
        /* 清除历史架构遗留的内联几何（引擎曾直接放置 fieldset） */
        inner.style.position = "";
        inner.style.top = "";
        inner.style.left = "";
        inner.style.height = "";
        inner.style.width = "";
        /* 组内纵向 flex 与 fill 子控件契约归套件 CSS（.zwin98-group 规则），
           业务/桥接层不写内联排版（r182 裁定）；内边距声明走通用 padding 属性
           （r186，upgradeHost 统一转化，未声明取套件默认 6px 8px 8px） */
        /* 升级前引擎可能已对旧子盒写入内联几何：清除以免污染内容测量 */
        for (var i = 0; i < inner.children.length; i++) {
            inner.children[i].style.position = "";
            inner.children[i].style.top = "";
            inner.children[i].style.left = "";
            inner.children[i].style.width = "";
            inner.children[i].style.height = "";
        }
        /* 结构变化后请求最近布局宿主重排（ riot 分帧挂载时序） */
        var p = host.parentElement;
        var guard = 0;
        while (p && guard++ < 6 && !LAYOUT_TAGS[p.tagName]) p = p.parentElement;
        if (p && p.__resync) p.__resync();
    });
    defineCE("zwin98-tab", "button", "tab zwin98-tab", null, function (host, inner) {
        injectIcon(inner, host.getAttribute("icon"));
        /* bind 镜像到内层按钮（裸名）：套件/门禁按 bind 选择内层控件 */
        if (!inner.hasAttribute("bind")) inner.setAttribute("bind", host.getAttribute("bind") || "");
        ensureLabelSpan(host, inner);
        /* 声明式页签：组件自响应点击（同步 active + 发事件），业务只接领域动作。 */
        inner.addEventListener("click", function () {
            var name = host.getAttribute("bind");
            var strip = host.closest ? host.closest("zwin98-tabstrip") : null;
            if (strip) selectTabIn(strip, name);
            host.dispatchEvent(new CustomEvent("zwin98-tabselect", { bubbles: true, detail: { name: name } }));
        });
    });
    defineCE("zwin98-titlebtn", "button", "win-btn zwin98-titlebtn", null);
    defineCE("zwin98-tabstrip", "nav", "zwin98-tabstrip", null);
    defineCE("zwin98-titlebar", "span", "zwin98-titlebar", null, function (host, inner) {
        if (host.hasAttribute("buttons")) buildTitleButtons(inner, host.getAttribute("buttons"));
        /* r205：icon= 声明——套件字形名插 svg；其余值建同 id 的 img 槽（业务运行期填 src） */
        var ic = host.getAttribute("icon");
        if (ic) {
            if (KIT_ICONS[ic]) injectIcon(inner, ic);
            else if (!inner.querySelector("img#" + ic)) {
                var im = document.createElement("img");
                im.id = ic; im.alt = "";
                inner.insertBefore(im, inner.firstChild);
            }
        }
    });
    /* r205：窗口组件——有 zwin98-titlebar 子节点即作标题栏；无子节点但声明
       icon/buttons（任一即依赖）则内部创建标题栏；皆无则无标题栏窗口 */
    defineSelfCE("zwin98-window", "zwin98-window");
    (function () {
        var baseWin = UPGRADERS["zwin98-window"];
        UPGRADERS["zwin98-window"] = function (host) {
            baseWin(host);
            /* r206：resizable="true|false"（默认 true）——拖拽 resizer 仅在 true 时创建；
               升级与 createWindow（boot）先后不定：false 时标记开关并撤除已建 resizer */
            if (document.body) {
                var resOn = (host.getAttribute("resizable") !== "false");
                document.body.__resizable = resOn;
                if (!resOn && document.body.__resizeHandles) {
                    for (var ri = 0; ri < document.body.__resizeHandles.length; ri++) {
                        var rh = document.body.__resizeHandles[ri];
                        if (rh.parentNode) rh.parentNode.removeChild(rh);
                    }
                    document.body.__resizeHandles = [];
                }
            }
            var tb = host.querySelector("zwin98-titlebar");
            if (!tb) {
                var icon = host.getAttribute("icon"), buttons = host.getAttribute("buttons");
                if (icon || buttons) {
                    tb = document.createElement("zwin98-titlebar");
                    if (icon) tb.setAttribute("icon", icon);
                    if (buttons) tb.setAttribute("buttons", buttons);
                    host.insertBefore(tb, host.firstChild);
                    upgradeHost(tb);
                }
            }
        };
    })();
    defineCE("zwin98-panel", "main", "zwin98-panel", null, function (host, inner) {
        // 面板=页签控件：页签条留顶部，其余子元素包进内容区 .zwin98-panel-body（承载边框/内边距）
        var tabstrip = null;
        var rest = [];
        for (var i = 0; i < inner.children.length; i++) {
            var child = inner.children[i];
            if ((child.tagName || "").toLowerCase() === "zwin98-tabstrip") tabstrip = child;
            else rest.push(child);
        }
        if (tabstrip) {
            inner.insertBefore(tabstrip, inner.firstChild);
            var body = document.createElement("div");
            body.className = "zwin98-panel-body";
            for (var j = 0; j < rest.length; j++) body.appendChild(rest[j]);
            inner.appendChild(body);
        }
    });
    /* 表格组件自动接线：声明 selectable/resizable/empty 后组件自管行委托、
       列宽、空态与截断；动态插入/重绘行自然生效且不重复绑定。业务只提供
       数据/renderer/操作与持久化回调（gridController().onResize/onRowSelect）。 */
    UPGRADERS["zwin98-grid"] = function (host) {
        /* 表格自包含：业务不手写占位 table——未提供时组件自生成 table+tbody
           （id 经 table-id/rows-id 声明）；列声明两种：columns 属性或
           <zwin98-column width title> 子节点（读取后消费移除）；宿主自身即滚动视口。 */
        var table = null;
        var kids = host.children;
        for (var i = 0; i < kids.length; i++)
            if ((kids[i].tagName || "").toLowerCase() === "table") { table = kids[i]; break; }
        var colKids = [];
        var ck = host.querySelectorAll("zwin98-column");
        for (var c = 0; c < ck.length; c++) colKids.push(ck[c]);
        if (!table) {
            table = document.createElement("table");
            if (host.getAttribute("table-id")) table.setAttribute("id", host.getAttribute("table-id"));
            host.insertBefore(table, host.firstChild);
        }
        table.classList.add("zwin98-grid");
        /* 声明路径：宿主公共属性（layout/variant 等）→ 组件 modifier class；业务不写 w98/zwin98 实现类 */
        var lay = host.getAttribute("layout");
        if (lay) table.classList.add("zwin98-grid--" + lay);
        var varr = host.getAttribute("variant");
        if (varr) table.classList.add("zwin98-grid--" + varr);
        /* 列声明：columns 属性优先；否则 zwin98-column 子节点（width/title），消费后移除 */
        var colSpec = host.getAttribute("columns");
        if (!colSpec && colKids.length) {
            var ps = [];
            for (var q = 0; q < colKids.length; q++) {
                ps.push((colKids[q].getAttribute("title") || "") + "@" + (colKids[q].getAttribute("width") || "10"));
                host.removeChild(colKids[q]);
            }
            colSpec = ps.join("|");
        }
        if (colSpec && !table.querySelector("thead")) {
            var parts = colSpec.split("|");
            var cg = document.createElement("colgroup");
            var head = document.createElement("thead");
            var htr = document.createElement("tr");
            for (var ci = 0; ci < parts.length; ci++) {
                var kv = parts[ci].split("@");
                var col = document.createElement("col");
                col.style.width = (kv[1] || "10") + "%";
                cg.appendChild(col);
                var th = document.createElement("th");
                var thSpan = document.createElement("span");
                thSpan.setAttribute("title", kv[0]);
                thSpan.textContent = kv[0];
                th.appendChild(thSpan);
                htr.appendChild(th);
            }
            head.appendChild(htr);
            table.insertBefore(cg, table.firstChild);
            table.insertBefore(head, cg.nextSibling);
        }
        /* 声明留档：classic 主题重排时按声明列宽复位（取代业务 CSS !important） */
        if (colSpec) table.setAttribute("data-col-decl", colSpec);
        if (host.__grid) return;
        var ctrl = { host: host, table: table, onResize: null, onRowSelect: null };
        host.__grid = ctrl;
        var tbody = table.querySelector("tbody");
        if (!tbody) {
            tbody = document.createElement("tbody");
            if (host.getAttribute("rows-id")) tbody.setAttribute("id", host.getAttribute("rows-id"));
            table.appendChild(tbody);
        }
        ctrl.tbody = tbody;
        ctrl.columns = colSpec ? colSpec.split("|") : [];
        var rowHandler = null;
        if (host.hasAttribute("selectable") && tbody) {
            rowHandler = function (e) {
                var tr = e.target && e.target.closest ? e.target.closest("tr") : null;
                if (!tr || tr.parentElement !== tbody) return;
                var rows = tbody.querySelectorAll("tr");
                for (var j = 0; j < rows.length; j++) rows[j].classList.remove("sel");
                tr.classList.add("sel");
                if (ctrl.onRowSelect) ctrl.onRowSelect(tr);
            };
            tbody.addEventListener("click", rowHandler);
            host.__tbody = tbody; host.__rowHandler = rowHandler;
        }
        if (host.hasAttribute("resizable")) {
            fillLastColumn(table, null);
            bindColumnResize(table, function () {
                fillLastColumn(table, null);
                if (ctrl.onResize) ctrl.onResize();
            });
            /* 空转非空/隐藏转显示/容器缩放自动重排：观察承载盒（表格自身宽度
               为固定 px，观察它不会在容器变宽时再触发）。 */
            if (window.ResizeObserver) {
                var carry = carryingNode(table) || table;
                host.__carry = carry;
                host.__ro = new ResizeObserver(function () { fillLastColumn(table, null); });
                host.__ro.observe(carry);
            }
        }
        /* r202：empty= 声明占位文案 i18n 键；占位元素由 grid 内部生成持有
           （zwin98-empty 组件退役），显隐随行数同步 */
        var emptyKey = host.getAttribute("empty");
        if (emptyKey && tbody) {
            var emptyEl = host.__emptyEl;
            if (!emptyEl) {
                emptyEl = document.createElement("div");
                emptyEl.className = "zwin98-grid-empty";
                host.appendChild(emptyEl);
                host.__emptyEl = emptyEl;
            }
            var sync = function () {
                emptyEl.textContent = window.T ? window.T(emptyKey) : emptyKey;
                var has = tbody.children.length > 0;
                setVisible(table, has);
                setVisible(emptyEl, !has);
                if (has) fillLastColumn(table, null);
            };
            host.__emptyMO = new MutationObserver(sync);
            host.__emptyMO.observe(tbody, { childList: true });
            sync();
        }
        /* 确认脱离时回收行委托/RO/空态 observer（内容保留）；重挂时重连，
           避免旧闭包残留导致一次点击触发新旧两个回调。 */
        host.__release = function () {
            if (host.__ro) host.__ro.disconnect();
            if (host.__emptyMO) host.__emptyMO.disconnect();
            if (host.__rowHandler && host.__tbody) host.__tbody.removeEventListener("click", host.__rowHandler);
            host.__released = true;
        };
        host.__rewire = function () {
            if (host.__ro && host.__carry) host.__ro.observe(host.__carry);
            if (host.__emptyMO && host.__tbody) host.__emptyMO.observe(host.__tbody, { childList: true });
            if (host.__rowHandler && host.__tbody) host.__tbody.addEventListener("click", host.__rowHandler);
            host.__released = false;
        };
        /* 显式拆除（destroy）：成对释放全部资源。 */
        host.__dispose = function () {
            if (host.__ro) { host.__ro.disconnect(); host.__ro = null; }
            if (host.__emptyMO) { host.__emptyMO.disconnect(); host.__emptyMO = null; }
            if (host.__rowHandler && host.__tbody) { host.__tbody.removeEventListener("click", host.__rowHandler); host.__rowHandler = null; }
            host.__done = false; host.__grid = null; host.__resync = null;
            host.__release = null; host.__rewire = null;
        };
    };
    registerCE("zwin98-grid");
    /* 声明式列占位：grid upgrader 读取 width/title 后消费移除，自身无结构 */
    UPGRADERS["zwin98-column"] = function () { };
    registerCE("zwin98-column");
    function gridController(el) {
        if (!el) return null;
        if (!el.__done) upgradeHost(el);
        return el.__grid || null;
    }
    defineCE("zwin98-sunken", "pre", "zwin98-sunken", null);
    defineCE("zwin98-statusbar", "footer", "zwin98-statusbar", null);
    defineCE("zwin98-editbox", "textarea", "zwin98-editbox", null);
    defineSelfCE("zwin98-listbox", "zwin98-listbox");
    defineSelfCE("zwin98-menu", "zwin98-menu");
    defineSelfCE("zwin98-textbox", "zwin98-textbox");
    defineSelfCE("zwin98-toolbar", "zwin98-toolbar");
    defineSelfCE("zwin98-toolbarlabel", "zwin98-toolbarlabel");

    /* 复选行：包一层真实 <label> 关联复选框，文案点击/空格/禁用与原生一致，
       且只触发一次 change。Riot 挂载可能晚于 upgrade：用同步+观察器把后到子节点
       归入 label，保持嵌套关联（label 内首个可标记控件即关联控件）。 */
    UPGRADERS["zwin98-checkrow"] = function (host) {
        host.classList.add("zwin98-checkrow");
        if (host.__label) return;
        var label = document.createElement("label");
        label.className = "zwin98-checkrow-label";
        host.appendChild(label);
        host.__label = label;
        var sync = function () {
            if (label.parentNode !== host) host.appendChild(label);
            var kids = [];
            for (var n = host.firstChild; n; n = n.nextSibling) if (n !== label) kids.push(n);
            for (var i = 0; i < kids.length; i++) label.appendChild(kids[i]);
        };
        sync();
        new MutationObserver(sync).observe(host, { childList: true });
        host.__syncLabel = sync;
    };
    registerCE("zwin98-checkrow");
    /* TileLayout：行/列间距由 markup 声明；列数不固定——colwidth 声明每列
       目标宽度（px），列数按容器当前宽度实时计算（宽度变化经 ResizeObserver
       重算）；轨道用 minmax(0,1fr) 均分余量，避免固定 px 轨道经 fieldset 的
       min-content 内禀宽度把组盒撑破 50% 分栏。columns 显式声明时优先。 */
    UPGRADERS["zwin98-tilelayout"] = function (host) {
        host.classList.add("zwin98-tilelayout");
        var apply = function () {
            var rg = host.getAttribute("rowgap"), cg = host.getAttribute("colgap");
            var cgpx = parseInt(cg, 10) || 0;
            var fixed = parseInt(host.getAttribute("columns"), 10) || 0;
            var cw = parseInt(host.getAttribute("colwidth"), 10) || 0;
            var w = host.clientWidth;
            var cols = fixed > 0 ? fixed
                : (cw > 0 && w > 0 ? Math.max(1, Math.floor((w + cgpx) / (cw + cgpx))) : 2);
            host.style.display = "grid";
            host.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
            host.style.alignItems = "start";
            if (rg) host.style.rowGap = rg + "px";
            if (cg) host.style.columnGap = cg + "px";
        };
        apply();
        new MutationObserver(apply).observe(host, {
            attributes: true, attributeFilter: ["columns", "colwidth", "rowgap", "colgap"]
        });
        if (host.__tileRO) host.__tileRO.disconnect();
        host.__tileRO = new ResizeObserver(apply);
        host.__tileRO.observe(host);
    };
    registerCE("zwin98-tilelayout");
    defineSelfCE("zwin98-opttext", "zwin98-opttext");
    defineSelfCE("zwin98-iconcell", "zwin98-iconcell");
    defineSelfCE("zwin98-rangecell", "zwin98-rangecell");

    /* 通用文本标签：字号/颜色/字体/字重/外边距经属性设置（单主题 win98，
       纯数字 size 自动补 px）；wrap="break"/nowrap 为换行修饰。 */
    function applyLabelStyle(host) {
        var st = host.style;
        st.fontSize = st.color = st.font = st.fontWeight = st.margin = st.wordBreak = st.whiteSpace = "";
        var size = host.getAttribute("size"), color = host.getAttribute("color");
        var font = host.getAttribute("font"), weight = host.getAttribute("weight");
        var margin = host.getAttribute("margin"), wrap = host.getAttribute("wrap");
        if (size) st.fontSize = /^\d+$/.test(size) ? size + "px" : size;
        if (color) st.color = color;
        if (font) st.font = font;
        if (weight) st.fontWeight = weight;
        if (margin) st.margin = margin;
        if (wrap === "break") st.wordBreak = "break-all";
        if (host.hasAttribute("nowrap")) st.whiteSpace = "nowrap";
    }
    UPGRADERS["zwin98-label"] = function (host) {
        host.classList.add("zwin98-label");
        applyLabelStyle(host);
        new MutationObserver(function () { applyLabelStyle(host); }).observe(host, {
            attributes: true,
            attributeFilter: ["size", "color", "font", "weight", "margin", "wrap", "nowrap"]
        });
    };
    registerCE("zwin98-label");

    /* ---------- duilib 式声明布局（r171 分支 declarative-layout） ----------
       zwin98-vlayout / zwin98-hlayout / zwin98-tablayout：排版参数全部走属性声明，
       引擎复现 duilib SetPos 语义并把几何写为内联样式；CSS 只管外观。
       容器属性：spacing（子项间距 px）、padding（1/2/3/4 值 px）。
       子项属性 size："N"＝固定 px；"N%"＝百分比（基数＝主轴扣除 spacing 后余量）；
       "fill"＝剩余均分（duilib cyExpand：前 n-1 个取 floor，最后一个取尽余数）；
       无 size＝内容高/宽（流式测量，duilib EstimateSize 非零分支）。
       主轴尺寸写死、交叉轴拉伸（duilib 语义：交叉轴取可用宽/高）。 */
    function layoutKids(host) {
        var kids = [], ch = host.children;
        for (var i = 0; i < ch.length; i++) {
            if ((ch[i].tagName || "").toUpperCase() === "SCRIPT") continue;
            kids.push(ch[i]);
        }
        return kids;
    }
    function layoutPadding(host) {
        /* r183：未声明 padding 属性时取计算值（套件 CSS 内边距同样扣减）；
           r192：占位符 "-" 边取该边计算默认值 */
        var cs = getComputedStyle(host);
        var def = [parseFloat(cs.paddingTop) || 0, parseFloat(cs.paddingLeft) || 0,
            parseFloat(cs.paddingBottom) || 0, parseFloat(cs.paddingRight) || 0];
        var e = parsePaddingAttr(host, host.getAttribute("padding"));
        if (!e) return def;
        /* "?" 占位边取该边计算默认值 */
        var num = function (x, d) { return x === null ? d : (parseFloat(x) || 0); };
        return [num(e[0], def[0]), num(e[3], def[1]), num(e[2], def[2]), num(e[1], def[3])];
    }
    var LAYOUT_TAGS = { "ZWIN98-VLAYOUT": 1, "ZWIN98-HLAYOUT": 1, "ZWIN98-TABLAYOUT": 1 };
    /* 嵌套布局的内容主轴尺寸（duilib EstimateSize 的递归等价）：
       布局宿主＝子项内容递归和/最大＋spacing＋padding；fill 计 0（余量后均分）；
       百分比以宿主当前主轴为基数；非布局元素取流式测量值。 */
    /* 宿主可能为 inline/contents 无盒（如 zwin98-group 宿主）：清掉内联几何后
       回退测首元素子盒的内容尺寸（防自增强：上一轮内联高污染本轮测量）。 */
    /* 内容边缘＝子项 rect 并集；被宿主填满（fill）的子盒递归穿透取其内容，
       避免"引擎给定高＝内容高"的自指（duilib EstimateSize＝内容测量） */
    function innerEdge(e, vertical, offset) {
        var er = e.getBoundingClientRect();
        var edge = 0;
        for (var i = 0; i < e.children.length; i++) {
            var ch = e.children[i];
            if (ch.style.display === "none") continue;
            var b = ch.getBoundingClientRect();
            var fills = vertical
                ? Math.abs(b.height - er.height) < 2
                : Math.abs(b.width - er.width) < 2;
            var v;
            var ccs = getComputedStyle(ch);
            var extra = vertical ? (parseFloat(ccs.marginBottom) || 0) : (parseFloat(ccs.marginRight) || 0);
            if (fills && ch.children.length) {
                v = offset + (vertical ? b.top - er.top : b.left - er.left) + innerEdge(ch, vertical, 0);
            } else {
                v = offset + (vertical ? b.bottom - er.top : b.right - er.left) + extra;
            }
            if (v > edge) edge = v;
        }
        return edge;
    }
    function measureMain(el, vertical) {
        var e = layoutBoxOf(el);
        var cs = getComputedStyle(e);
        var edge = innerEdge(e, vertical, 0);
        edge += vertical ? (parseFloat(cs.paddingBottom) || 0) : (parseFloat(cs.paddingRight) || 0);
        var out = Math.max(0, Math.round(edge));
        if (window.__mdbg) window.__mdbg.push([String(e.className).slice(0, 14), vertical, out]);
        return out;
    }
    function contentMain(el, vertical, avail) {
        if (!LAYOUT_TAGS[el.tagName]) return measureMain(el, vertical);
        var kids = [], ch = el.children;
        for (var i = 0; i < ch.length; i++) {
            if ((ch[i].tagName || "").toUpperCase() === "SCRIPT") continue;
            if (ch[i].style.display === "none") continue;
            kids.push(ch[i]);
        }
        if (!kids.length) return 0;
        var sp = parseInt(el.getAttribute("spacing"), 10) || 0;
        var pd = layoutPadding(el);
        /* 百分比基数＝父级可用主轴（duilib EstimateSize 以传入可用矩形解析百分比） */
        var main = avail || (vertical ? el.clientHeight : el.clientWidth);
        var elVert = el.tagName === "ZWIN98-VLAYOUT";
        var along = vertical === elVert;
        var sum = 0, mx = 0;
        for (i = 0; i < kids.length; i++) {
            var sz = kids[i].getAttribute("size");
            var v;
            /* size 声明的目标轴＝本宿主主轴：请求轴＝宿主主轴时才参与估算；
               交叉轴内容递归测量（duilib EstimateSize 语义） */
            var sizeApplies = vertical === elVert;
            if (sizeApplies && sz === "fill") v = 0;
            else if (sizeApplies && sz && sz.slice(-1) === "%") {
                v = Math.max(0, Math.round((main - sp * (kids.length - 1)) * parseFloat(sz) / 100));
            } else if (sizeApplies && sz) v = parseInt(sz, 10) || 0;
            else v = contentMain(kids[i], vertical, avail);
            if (along) sum += v; else if (v > mx) mx = v;
        }
        if (along) return (vertical ? sum + sp * (kids.length - 1) + pd[0] + pd[2]
            : sum + sp * (kids.length - 1) + pd[1] + pd[3]);
        return vertical ? mx + pd[0] + pd[2] : mx + pd[1] + pd[3];
    }
    /* 无盒子宿主（contents／未升级的 inline 自定义元素）：几何落点＝链首元素子盒 */
    function layoutBoxOf(el) {
        var e = el, guard = 0;
        while (e && guard++ < 4) {
            /* 布局宿主自身即盒（即使尚未升级、display 仍为 inline）：
               穿透会让 50%/50% 分割把几何写到内层 fieldset 上 */
            if (LAYOUT_TAGS[e.tagName]) break;
            var d = getComputedStyle(e).display;
            if ((d === "contents" || d === "inline") && e.firstElementChild) e = e.firstElementChild;
            else break;
        }
        return e || el;
    }
    function relayoutBox(host, vertical) {
        /* 隐藏态（页签未选中）不排版：几何留给显示时的同步重排，避免切页抖动 */
        var hr = host.getBoundingClientRect();
        if (!hr.width && !hr.height) { host.__layPending = true; return; }
        host.__layPending = false;
        var kids = layoutKids(host);
        var vis = [];
        /* r196：display:none 子盒（visible=false 等）不参与排布与 spacing 计数 */
        for (var q = 0; q < kids.length; q++)
            if (!kids[q].__layoutHidden && getComputedStyle(kids[q]).display !== "none") vis.push(kids[q]);
        var spacing = parseInt(host.getAttribute("spacing"), 10) || 0;
        var pad = layoutPadding(host);
        /* 流式父级下宿主自身充满父内容盒（duilib 中容器矩形由父布局给予）；
           布局父级管理时 position/尺寸归父级写入，自身只保证成盒（display） */
        var par = host.parentElement;
        var managed = par && LAYOUT_TAGS[par.tagName];
        host.style.display = "block";
        if (!managed) {
            /* r197：流式父级（fieldset 等）下布局宿主以 size 声明定高
               （flex-basis），未声明仍填充父内容盒 */
            var szF = parseInt(host.getAttribute("size"), 10);
            host.style.flex = (szF > 0) ? "0 0 " + szF + "px" : "1 1 auto";
            host.style.minHeight = "0";
            host.style.position = "relative";
        }
        var main = vertical ? (host.clientHeight - pad[0] - pad[2]) : (host.clientWidth - pad[1] - pad[3]);
        var meas = [];
        var i;
        for (i = 0; i < kids.length; i++) {
            var k = kids[i];
            if (k.__layoutHidden || getComputedStyle(k).display === "none") { meas.push(null); continue; }
            /* r196：仅清未托管子盒的内联几何（防自增强）；已托管子盒保留上一
               趟几何，避免"清除后本趟未及重摆"的空白态（当前 markup 布局宿主
               子盒均为固定/百分比/claim 声明，无内容测量依赖） */
            if (!k.__layoutManaged) {
                k.style.position = "";
                k.style.left = k.style.top = k.style.width = k.style.height = "";
            }
            meas.push(LAYOUT_TAGS[k.tagName] ? contentMain(k, vertical, main) : measureMain(k, vertical));
        }
        /* r183 裁定：成员尺寸不必全设——设了（px/%）按声明走；未设与 fill
           同为剩余声明者，均分剩余（末位取尽余数，duilib cyExpand 语义推广）；
           剩余池扣除成员主轴 margin（padding 经宿主 pad 扣减） */
        var sizes = [], claimIdx = [], usedTotal = 0, mt = [], mb = [];
        for (i = 0; i < kids.length; i++) {
            var kcs = getComputedStyle(kids[i]);
            mt.push(vertical ? (parseFloat(kcs.marginTop) || 0) : (parseFloat(kcs.marginLeft) || 0));
            mb.push(vertical ? (parseFloat(kcs.marginBottom) || 0) : (parseFloat(kcs.marginRight) || 0));
        }
        for (i = 0; i < kids.length; i++) {
            if (meas[i] === null) { sizes.push(null); continue; }
            var sz = kids[i].getAttribute("size");
            if (sz === "fill" || !sz) { sizes.push("claim"); claimIdx.push(i); continue; }
            var v;
            if (sz.slice(-1) === "%") {
                v = Math.max(0, Math.round((main - spacing * (vis.length - 1)) * parseFloat(sz) / 100));
            } else {
                v = parseInt(sz, 10) || 0;
            }
            sizes.push(v);
            usedTotal += v + mt[i] + mb[i];
        }
        if (claimIdx.length) {
            var marginSum = 0;
            for (i = 0; i < kids.length; i++) if (meas[i] !== null) marginSum += mt[i] + mb[i];
            var R = Math.max(0, main - spacing * (vis.length - 1) - usedTotal - marginSum);
            var nC = claimIdx.length;
            var share = Math.floor(R / nC);
            for (i = 0; i < nC; i++) {
                var fp = i === nC - 1 ? R - share * (nC - 1) : share;
                sizes[claimIdx[i]] = Math.max(0, fp - mt[claimIdx[i]] - mb[claimIdx[i]]);
            }
        }
        /* 交叉轴尺寸扣除该轴两 padding（r189：padding 声明对两轴均生效） */
        var crossW = host.clientWidth - pad[1] - pad[3];
        var crossH = host.clientHeight - pad[0] - pad[2];
        var cursor = vertical ? pad[0] : pad[1];
        host.__layTrace = host.__layTrace || [];
        var tr = { n: host.__layTrace.length, sz: sizes.map(function (x) { return x === null ? "null" : x; }), hid: kids.map(function (k) { return !!k.__layoutHidden; }) };
        host.__layTrace.push(tr);
        if (host.__layTrace.length > 12) host.__layTrace.shift();
        for (i = 0; i < kids.length; i++) {
            var kc = kids[i];
            /* r196：null 仅两种来源——tablayout 隐藏（内联 display 归本引擎）
               与 visible 属性隐藏（display 归 CSS）；后者不得写内联 none，
               否则 visible 恢复后内联 none 压过 CSS 造成永隐 */
            if (sizes[i] === null) {
                if (kc.__layoutHidden) kc.style.display = "none";
                continue;
            }
            cursor += mt[i];
            var s = sizes[i];
            kc.__layoutManaged = true;
            if (window.__pdbg) window.__pdbg.push([host.tagName + "#" + (host.id || ""), String(kc.tagName) + "#" + (kc.id || String(kc.className).slice(0, 10)), kc.style.top, kc.style.height, s, vertical]);
            var box = layoutBoxOf(kc);
            /* 几何纯声明：子盒外边距不参与光标（间距归容器 spacing 属性），
               落位即光标，避免 margin 与 spacing 双计造成重叠或跳距 */
            if (vertical) {
                box.style.position = "absolute";
                box.style.left = pad[1] + "px";
                box.style.top = cursor + "px";
                box.style.width = crossW + "px";
                box.style.height = s + "px";
            } else {
                box.style.position = "absolute";
                box.style.top = pad[0] + "px";
                box.style.left = cursor + "px";
                box.style.height = crossH + "px";
                box.style.width = s + "px";
            }
            cursor += s + mb[i] + spacing;
            /* box＝宿主本身时（contents 穿透不成立），更深一层的引擎几何必为
               历史遗留（如 fieldset 被直接放置过），清除以交还 flex 填充 */
            if (box === kc) {
                for (var d0 = 0; d0 < kc.children.length; d0++) {
                    /* 自带 size 声明的子盒由其自身布局pass重放几何，清除会打断其填充 */
                    if (kc.children[d0].hasAttribute("size")) continue;
                    kc.children[d0].style.position = "";
                    kc.children[d0].style.top = "";
                    kc.children[d0].style.left = "";
                    kc.children[d0].style.width = "";
                    kc.children[d0].style.height = "";
                }
            }
            /* r196：落位后同步级联子宿主重排（top-down），子盒以刚写入的
               新几何测量主轴，消除跨宿主 RO 触发次序造成的残态/空窗 */
            if (LAYOUT_TAGS[kc.tagName] && kc.__resync && !host.__layCascading) {
                host.__layCascading = true;
                try { kc.__resync(); } finally { host.__layCascading = false; }
            }
        }
        tr.end = kids.map(function (k) { return k.style.left + "|" + k.style.width; }).join(",");
        /* 自愈：本趟若有管理子盒未落几何（测量清除后未及摆位即中断），
           标记待补趟（run 侧限次重试），防静态流残态外露 */
        var unplaced = 0;
        for (i = 0; i < kids.length; i++) {
            if (sizes[i] === null) continue;
            if (!layoutBoxOf(kids[i]).style.position) unplaced++;
        }
        if (unplaced) host.__layRetryPending = true;
    }
    /* 确认框控制器：title/正文/按钮声明来自宿主属性与文本，升级后收进内部节点 */
    function defineBoxLayout(tag, vertical) {
        UPGRADERS[tag] = function (host) {
            host.classList.add(vertical ? "zwin98-vlayout" : "zwin98-hlayout");
            var sig = "";
            var run = function () {
                try { relayoutBox(host, vertical); }
                catch (e) { host.__layErr = String(e && e.stack || e); }
                /* 收敛助推：跨宿主链式布局需多趟稳定（签名变化即再跑，上限 5 趟） */
                var kids = layoutKids(host);
                var s2 = "";
                for (var z = 0; z < kids.length; z++) {
                    var b = layoutBoxOf(kids[z]);
                    s2 += b.style.top + "," + b.style.height + ";";
                }
                if (s2 !== sig && (run.__n = (run.__n || 0) + 1) < 5) setTimeout(run, 0);
                sig = s2;
                /* 补趟：上一趟管理子盒未落几何（见 relayoutBox 尾自愈标记） */
                if (host.__layRetryPending) {
                    host.__layRetryPending = false;
                    if ((run.__r = (run.__r || 0) + 1) < 10) setTimeout(run, 0);
                }
            };
            host.__resync = run;
            /* 迟到填充（riot 分帧挂载子项内容）后的补测趟 */
            setTimeout(run, 300);
            setTimeout(run, 800);
            /* 宿主与全部子项皆观测：嵌套布局先于父级收敛时父级需重测（子项尺寸变化触发） */
            if (!host.__layoutRO) {
                host.__layoutRO = new ResizeObserver(run);
                host.__layoutRO.observe(host);
            }
            var kids = layoutKids(host);
            for (var i = 0; i < kids.length; i++) {
                /* 观测 contents 链后的真实子盒（ riot 分帧填充触发重测） */
                var b = layoutBoxOf(kids[i]);
                if (!b.__layoutRO) {
                    b.__layoutRO = new ResizeObserver(run);
                    b.__layoutRO.observe(b);
                }
            }
            new MutationObserver(run).observe(host, {
                attributes: true, attributeFilter: ["spacing", "padding"],
                childList: true
            });
            /* 子树结构变化（riot 分帧填充深层内容）触发重测 */
            new MutationObserver(run).observe(host, { childList: true, subtree: true });
            run();
        };
        registerCE(tag);
    }
    defineBoxLayout("zwin98-vlayout", true);
    defineBoxLayout("zwin98-hlayout", false);

    /* TabLayout（duilib CTabLayoutUI 语义）：容器内仅选中子项可见并充满宿主；
       选中态与 zwin98-tabselect 事件同步（bind 名匹配子项）。 */
    UPGRADERS["zwin98-tablayout"] = function (host) {
        host.classList.add("zwin98-tablayout");
        /* flex column：选中页作为 .page.active（flex 1 1 auto）充满宿主 */
        host.style.display = "flex";
        host.style.flexDirection = "column";
        host.style.flex = "1 1 auto";
        host.style.minHeight = "0";
        var kids = layoutKids(host);
        var apply = function (idx) {
            for (var i = 0; i < kids.length; i++) {
                var on = i === idx;
                kids[i].__layoutHidden = !on;
                kids[i].style.display = on ? "" : "none";
            }
            host.__sel = idx;
            /* 显示当帧同步重排页内布局宿主：切页不经过旧几何→新几何的两帧抖动 */
            if (idx >= 0 && kids[idx]) {
                var resyncAll = function () {
                    var ls = kids[idx].querySelectorAll("zwin98-vlayout, zwin98-hlayout");
                    for (var q = 0; q < ls.length; q++)
                        if (ls[q].__resync) ls[q].__resync();
                };
                resyncAll();
                /* 自愈兜底：异步竞态（原生刷新/重挂）若留下塌缩几何，显示后补一次重排 */
                if (host.__healT) clearTimeout(host.__healT);
                host.__healT = setTimeout(resyncAll, 300);
            }
        };
        host.__select = function (name) {
            for (var i = 0; i < kids.length; i++) {
                if ((kids[i].getAttribute("bind") || kids[i].getAttribute("id")) === name) { apply(i); return true; }
            }
            return false;
        };
        /* 属性/class 切页路径（selectTabIn）也走同一 apply：清 inline display */
        host.__tlSelect = function (name) {
            for (var i = 0; i < kids.length; i++) {
                if ((kids[i].getAttribute("bind") || kids[i].getAttribute("id")) === name) { apply(i); return true; }
            }
            return false;
        };
        document.addEventListener("zwin98-tabselect", function (e) {
            if (host.__released) return;
            host.__select(e.detail && e.detail.name);
        });
        var sel = parseInt(host.getAttribute("selected"), 10);
        apply(isNaN(sel) ? 0 : sel);
    };
    registerCE("zwin98-tablayout");
    defineSelfCE("zwin98-split", "zwin98-split");
    defineSelfCE("zwin98-splitleft", "zwin98-splitleft");
    defineSelfCE("zwin98-splitright", "zwin98-splitright");
    /* 分栏拖拽条：套件自动绑定到前一个兄弟（左栏）；拖拽结束回调业务
       window.__onSplitterResize(width) 做持久化，业务无需再调 bindSplitDivider。 */
    UPGRADERS["zwin98-splitter"] = function (host) {
        host.classList.add("zwin98-splitter");
        if (host.__splitter) return;
        var ctrl = { host: host, left: null, onResize: null };
        host.__splitter = ctrl;
        var left = host.previousElementSibling;
        if (!left) return;
        ctrl.left = left;
        var lo = parseInt(host.getAttribute("data-min"), 10) || 180;
        var hi = parseInt(host.getAttribute("data-max"), 10) || 600;
        bindSplitDivider(host, left, function (w) {
            if (ctrl.onResize) ctrl.onResize(w);
        }, lo, hi);
    };
    function splitterController(el) {
        if (!el) return null;
        if (!el.__done) upgradeHost(el);
        return el.__splitter || null;
    }
    registerCE("zwin98-splitter");

    /* 声明式菜单项：title/label 即可见文本（无子节点时），并保留 tooltip。 */
    defineCE("zwin98-menuitem", "button", "", null, function (host, inner) {
        if (!inner.textContent && !inner.firstElementChild) {
            inner.textContent = host.getAttribute("title") || host.getAttribute("label") || "";
        }
        if (host.hasAttribute("title")) inner.setAttribute("title", host.getAttribute("title"));
    });
    defineCE("zwin98-menusep", "div", "zwin98-sep");
    /* 确认对话框（实例化）：宿主=遮罩层；标题/消息/按钮由套件生成。按钮语义名
       来自 buttons 属性或 setButtons；标签与标题由业务经公共接口注入（套件不
       引用业务 i18n 键）。点击按钮按语义名回调 onResult(name)。 */
    function buildConfirmButtons(ctrl, spec) {
        ctrl.btnRow.innerHTML = "";
        ctrl.btnEls = {};
        var names = String(spec || "").split("|");
        for (var i = 0; i < names.length; i++) {
            var name = names[i].replace(/^\s+|\s+$/g, "");
            if (!name) continue;
            (function (nm) {
                var b = document.createElement("button");
                b.setAttribute("data-btn", nm);
                b.textContent = (ctrl.labels && ctrl.labels[nm]) || nm;
                b.addEventListener("click", function () {
                    ctrl.hide();
                    if (ctrl.onResult) ctrl.onResult(nm);
                });
                ctrl.btnRow.appendChild(b);
                ctrl.btnEls[nm] = b;
            })(name);
        }
    }
    function buildConfirmButtonsDecl(ctrl, decls) {
        ctrl.btnRow.innerHTML = "";
        ctrl.btnEls = {};
        ctrl.declBtns = decls;
        for (var i = 0; i < decls.length; i++) {
            (function (d) {
                var b = document.createElement("button");
                b.setAttribute("data-btn", d.sem);
                var T = window.T || function (x) { return x; };
                b.textContent = d.label ? T(d.label) : d.sem;
                b.addEventListener("click", function () {
                    ctrl.hide();
                    var detail = { trigger: ctrl.__trigger || null, dialog: ctrl.host };
                    if (ctrl.onResult) { ctrl.onResult(d.sem); return; }
                    var call = ctrl.host.__confirmCall;
                    if (call && call[d.sem]) { call[d.sem](detail); return; }
                    var h = d.onclick && window[d.onclick];
                    if (h) h(detail);
                });
                ctrl.btnRow.appendChild(b);
                ctrl.btnEls[d.sem] = b;
            })(decls[i]);
        }
    }
    UPGRADERS["zwin98-confirm"] = function (host) {
        host.classList.add("confirm-mask");
        var declTitle = host.getAttribute("title") || "";
        var declBody = (host.textContent || "").replace(/^\s+|\s+$/g, "");
        var declBtns = [];
        var ck = host.querySelectorAll(":scope > zwin98-button");
        for (var ci = 0; ci < ck.length; ci++)
            declBtns.push({ sem: ck[ci].getAttribute("for") || "", label: ck[ci].getAttribute("label") || "", onclick: ck[ci].getAttribute("onclick") || "" });
        while (host.firstChild) host.removeChild(host.firstChild);
        var box = document.createElement("div");
        box.className = "confirm-box zwin98-confirm";
        var title = document.createElement("div");
        title.className = "confirm-title";
        var msg = document.createElement("div");
        msg.className = "confirm-msg";
        var btnRow = document.createElement("div");
        btnRow.className = "confirm-btns";
        box.appendChild(title);
        box.appendChild(msg);
        box.appendChild(btnRow);
        host.appendChild(box);
        var ctrl = {
            host: host, titleEl: title, msgEl: msg, btnRow: btnRow,
            labels: {}, btnEls: {}, onResult: null,
            declTitle: declTitle, declBody: declBody,
            setLabels: function (map) {
                ctrl.labels = map || {};
                for (var k in ctrl.btnEls)
                    if (ctrl.btnEls.hasOwnProperty(k))
                        ctrl.btnEls[k].textContent = ctrl.labels[k] || k;
            },
            setButtons: function (spec) { buildConfirmButtons(ctrl, spec); },
            /* 不传参时保留声明值。 */
            show: function (message, titleText) {
                var m = (message === undefined || message === null) ? ctrl.declBody : message;
                var t = (titleText === undefined || titleText === null) ? ctrl.declTitle : titleText;
                ctrl.msgEl.textContent = m || "";
                if (t) {
                    ctrl.titleEl.textContent = t;
                    ctrl.titleEl.style.display = "";
                } else ctrl.titleEl.style.display = "none";
                if (ctrl.declBtns) {
                    var Tl = window.T || function (x) { return x; };
                    for (var li = 0; li < ctrl.declBtns.length; li++) {
                        var dl = ctrl.declBtns[li];
                        if (dl.label && ctrl.btnEls[dl.sem]) ctrl.btnEls[dl.sem].textContent = Tl(dl.label);
                    }
                }
                host.removeAttribute("visible");
            },
            hide: function () { host.setAttribute("visible", "false"); }
        };
        host.__confirm = ctrl;
        if (declBtns.length) buildConfirmButtonsDecl(ctrl, declBtns);
        else buildConfirmButtons(ctrl, host.getAttribute("buttons"));
    };
    function confirmController(el) {
        if (!el) return null;
        if (!el.__done) upgradeHost(el);
        return el.__confirm || null;
    }
    function showConfirmOn(el, message, opts) {
        var c = confirmController(el);
        if (!c) return;
        opts = opts || {};
        if (opts.labels) c.setLabels(opts.labels);
        if (opts.buttons) c.setButtons(opts.buttons);
        c.onResult = opts.onResult || null;
        c.show(message, opts.title);
    }
    function hideConfirmOn(el) {
        var c = confirmController(el);
        if (c) c.hide();
    }
    function confirmHandlers(sel, map) {
        var el = typeof sel === "string" ? document.getElementById(sel) : sel;
        if (el) el.__confirmCall = map || null;
    }

    registerCE("zwin98-confirm");
    /* 页：active 用宿主属性声明，套件同步自身 class（组件自管状态与范围）。 */
    UPGRADERS["zwin98-tabpage"] = function (host) {
        host.classList.add("page");
        if (host.__activeSynced) return;
        host.__activeSynced = true;
        var sync = function () {
            if (host.hasAttribute("active")) host.classList.add("active");
            else host.classList.remove("active");
        };
        sync();
        new MutationObserver(sync).observe(host, { attributes: true, attributeFilter: ["active"] });
    };
    registerCE("zwin98-tabpage");

    /* 窗口八边缩放柄：业务无关，由套件生成（业务标记不再手写 8 个 div） */
    /* 窗口八边缩放柄：由窗口实例按需生成到指定 root（不再在套件加载时隐式写 body）。 */
    var RESIZE_EDGES = ["left", "right", "top", "bottom",
        "topLeft", "topRight", "bottomLeft", "bottomRight"];
    function ensureResizeHandles(root) {
        if (root.__resizeHandles) return root.__resizeHandles;
        var made = [];
        for (var i = 0; i < RESIZE_EDGES.length; i++) {
            var d = document.createElement("div");
            d.className = "window-resize-handle";
            d.setAttribute("data-edge", RESIZE_EDGES[i]);
            root.appendChild(d);
            made.push(d);
        }
        root.__resizeHandles = made;
        return made;
    }

    function buildTitleButtons(inner, spec) {
        var keys = (spec || "").split("|");
        var wrap = document.createElement("span");
        wrap.className = "win-controls";
        for (var i = 0; i < keys.length; i++) {
            var d = BTN_DEFS[keys[i].replace(/^\s+|\s+$/g, "")];
            if (!d) continue;
            var h = document.createElement("zwin98-titlebtn");
            /* 不生成公开固定 ID（多窗口/多标题栏不冲突）；chrome 按类在 root 内查找。 */
            h.setAttribute("class", d.cls);
            h.setAttribute("title", d.title);
            h.innerHTML = titleBtnSvg(d.path);
            wrap.appendChild(h);
            upgradeHost(h);
        }
        inner.appendChild(wrap);
    }

    /* ---------- 窗口实例：完整管理边框/焦点失焦/拖动/缩放/系统按钮/最大化恢复字形。
       作用域限定在 opts.root（去全局固定 ID 与隐式 body 副作用：按类在 root 内查找，
       缩放柄与外框类由实例生成）；原生适配由调用方（ui 层）经 opts.call/opts.protocol
       注入；返回实例支持多窗口与 destroy() 回收全部监听。 ---------- */
    function createWindow(opts) {
        opts = opts || {};
        var root = opts.root || document.body;
        var call = opts.call;
        var P = opts.protocol || {
            state: "getWindowState", cmd: "windowCommand",
            drag: "dragMove", toggleMax: "toggleMaximize", minimize: "minimize",
            close: "close", resize: "startResize", setMinMax: "setMinMaxSize"
        };
        function doCmd(command, extra) {
            if (!call) return;
            var o = { command: command };
            if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) o[k] = extra[k];
            call(P.cmd, o);
        }
        function getState() { return call ? call(P.state, {}) : null; }
        function setActive(active) { root.classList[active ? "remove" : "add"]("inactive"); }
        /* 最大化/恢复字形由实例持有，按状态切换（业务不内嵌 SVG）。
           目标是内部真实按钮（defineCE 的 __inner），非宿主。 */
        function syncGlyph() {
            var host = root.querySelector(".zwin98-titlebtn--max");
            if (!host) return;
            var ctl = host.__inner || host.querySelector("button") || host;
            var st = getState();
            ctl.innerHTML = titleBtnSvg((st && st.maximized) ? BTN_DEFS.max.restorePath : BTN_DEFS.max.path);
        }

        root.classList.add(CLS.windowframe);
        var handles = (root.__resizable === false) ? [] : ensureResizeHandles(root);
        var listeners = [];
        var timers = [];
        function on(el, ev, fn, opt) { if (!el) return; el.addEventListener(ev, fn, opt); listeners.push([el, ev, fn, opt]); }
        function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

        var header = root.querySelector("header") || root.querySelector(".zwin98-titlebar");
        on(header, "mousedown", function (e) {
            if (e.which !== 1) return;
            if (e.target.closest && e.target.closest("button, .tab, input, select, label")) return;
            var st = getState();
            if (st && st.maximized) return;
            e.preventDefault();
            doCmd(P.drag);
        });
        on(header, "dblclick", function (e) {
            if (e.target.closest && e.target.closest("button, .tab, input, select")) return;
            doCmd(P.toggleMax);
            later(syncGlyph, 60);
        });
        on(root.querySelector(".zwin98-titlebtn--min"), "click", function () { doCmd(P.minimize); });
        on(root.querySelector(".zwin98-titlebtn--max"), "click", function () {
            doCmd(P.toggleMax);
            later(syncGlyph, 60);
        });
        on(root.querySelector(".zwin98-titlebtn--close"), "click", function () { doCmd(P.close); });
        for (var i = 0; i < handles.length; i++) {
            (function (h) {
                on(h, "mousedown", function (e) {
                    if (e.which !== 1) return;
                    e.preventDefault();
                    e.stopPropagation();
                    doCmd(P.resize, { edge: h.getAttribute("data-edge") });
                });
            })(handles[i]);
        }
        on(window, "blur", function () { setActive(false); });
        on(window, "focus", function () { setActive(true); });

        if (opts.minSize)
            doCmd(P.setMinMax, { minWidth: opts.minSize.w, minHeight: opts.minSize.h, maxWidth: 0, maxHeight: 0 });
        syncGlyph();

        var inst = {
            root: root,
            syncGlyph: syncGlyph,
            setActive: setActive,
            getState: getState,
            destroy: function () {
                for (var k = 0; k < listeners.length; k++)
                    listeners[k][0].removeEventListener(listeners[k][1], listeners[k][2], listeners[k][3]);
                listeners.length = 0;
                for (var t = 0; t < timers.length; t++) clearTimeout(timers[t]);
                timers.length = 0;
                /* 删除实例生成的缩放柄 DOM（不仅清引用），可反复创建/销毁不累积。 */
                for (var h = 0; h < handles.length; h++)
                    if (handles[h].parentNode) handles[h].parentNode.removeChild(handles[h]);
                handles.length = 0;
                root.classList.remove(CLS.windowframe);
                root.classList.remove("inactive");
                root.__resizeHandles = null;
                root.__window = null;
            }
        };
        root.__window = inst;
        return inst;
    }

    /* 兼容旧调用：initWindowChrome(opts) 创建窗口实例（opts.root 缺省为 body）。 */
    function initWindowChrome(opts) {
        return createWindow(opts || {});
    }

    /* ---------- riot 集成（通用、业务无关）：编译注册标签源码并挂载到宿主元素。
       标签源码（模板+<script> export default）由业务层提供。 ---------- */
    var riotTags = {};
    function riotUnmount(host) {
        var rec = host && host.__riot;
        if (!rec) return false;
        try { if (global.riot && rec.el && global.riot.unmount) global.riot.unmount(rec.el); } catch (e) { }
        if (rec.el && rec.el.parentNode) rec.el.parentNode.removeChild(rec.el);
        host.__riot = null;
        return true;
    }
    function riotMountTag(rec, props, R) {
        try {
            R.mount(rec.el, props);
            global.__riotDbg2 = "mounted kids=" + rec.el.childElementCount
                + " html=" + rec.el.innerHTML.substring(0, 70);
        } catch (e2) {
            global.__riotErr = (global.__riotErr || "") + " mount:" + e2.message;
            global.__riotDbg2 = "mountfail " + rec.el.innerHTML.substring(0, 70);
        }
    }
    /* 注册状态按 tag 管理、实例与卸载按 host 保存：重复挂载/多宿主互不干扰。 */
    function riotMount(tagName, tagSource, host, props) {
        var R = global.riot;
        if (!R || !R.compileFromString || !R.inject || !R.mount) return "nori";
        riotUnmount(host);
        while (host.firstChild) host.removeChild(host.firstChild);
        var el = document.createElement(tagName);
        host.appendChild(el);
        var rec = { tagName: tagName, el: el };
        host.__riot = rec;
        try {
            if (riotTags[tagName]) {
                riotMountTag(rec, props, R);
            } else {
                var res0 = R.compileFromString(tagSource);
                var done0 = function (r) {
                    try {
                        R.inject(r.code, tagName);
                        riotTags[tagName] = true;
                        riotMountTag(rec, props, R);
                    } catch (e2) {
                        global.__riotErr = (global.__riotErr || "") + " inject:" + e2.message;
                        global.__riotDbg2 = "injectfail " + rec.el.innerHTML.substring(0, 70);
                    }
                };
                if (res0 && typeof res0.then === "function") {
                    res0.then(done0, function (e1) {
                        global.__riotErr = (global.__riotErr || "") + " compile:" + e1.message;
                    });
                } else done0(res0);
            }
        } catch (e1) {
            global.__riotErr = (global.__riotErr || "") + " outer:" + e1.message;
        }
        return "ok";
    }

    /* ---------- 通用组件能力（业务无关）：右键菜单 / 列头拖拽 / 末列填充 /
       分隔条拖拽 / 行选中 / 复选框网格排版 / 列宽复位 / 主题 / 页切换。
       拖拽与填充类以 onEnd 回调把"存偏好"等业务动作交回上层。 ---------- */
    function readSpecs(cols, ths) {
        var out = [];
        for (var i = 0; i < cols.length; i++) {
            var st = cols[i].style.width || "";
            if (/^\d+px$/.test(st)) out.push(parseInt(st, 10));
            else out.push(Math.round(ths[i].getBoundingClientRect().width));
        }
        return out;
    }

    function showContextMenu(x, y, items) {
        var m = document.getElementById("contextMenu");
        if (!m) return;
        m.innerHTML = "";
        for (var i = 0; i < items.length; i++) {
            (function (it) {
                var node = it.sep
                    ? document.createElement("zwin98-menusep")
                    : document.createElement("zwin98-menuitem");
                if (!it.sep) {
                    var ckSpan = document.createElement("span");
                    ckSpan.className = "zw-menu-check";
                    ckSpan.textContent = it.check ? "✓" : "";
                    node.appendChild(ckSpan);
                    node.appendChild(document.createTextNode(it.label || ""));
                }
                m.appendChild(node);
                upgradeHost(node);
                if (it.sep) node.addEventListener("click", function () { });
                else if (it.disabled) node.setAttribute("disabled", "disabled");
                else node.addEventListener("click", function () {
                    hideContextMenu();
                    if (typeof it.fn === "function") it.fn();
                });
            })(items[i]);
        }
        m.className = CLS.menu;
        m.removeAttribute("visible");
        var menuWidth = m.offsetWidth, menuHeight = m.offsetHeight;
        m.style.left = Math.max(4, Math.min(x, window.innerWidth - menuWidth - 4)) + "px";
        m.style.top = Math.max(4, Math.min(y, window.innerHeight - menuHeight - 4)) + "px";
    }
    /* r207：多菜单声明——隐藏与自动隐藏遍历全部 zwin98-menu */
    function hideContextMenu() {
        var ms = document.querySelectorAll("zwin98-menu");
        for (var i = 0; i < ms.length; i++) ms[i].setAttribute("visible", "false");
    }
    function initContextMenuAutoHide() {
        if (document.__ctxAutoHide) return;
        document.__ctxAutoHide = true;
        document.addEventListener("mousedown", function (e) {
            var ms = document.querySelectorAll("zwin98-menu");
            for (var i = 0; i < ms.length; i++) {
                var m = ms[i];
                if (m.getAttribute("visible") !== "false" && !m.contains(e.target)) hideContextMenu();
            }
        });
        window.addEventListener("blur", hideContextMenu);
    }
    /* 实例化菜单：多个菜单互不干扰（按元素取控制器）。 */
    function fillMenu(m, items) {
        m.innerHTML = "";
        for (var i = 0; i < items.length; i++) {
            (function (it) {
                var node = it.sep
                    ? document.createElement("zwin98-menusep")
                    : document.createElement("zwin98-menuitem");
                if (!it.sep) {
                    var ckSpan = document.createElement("span");
                    ckSpan.className = "zw-menu-check";
                    ckSpan.textContent = it.check ? "✓" : "";
                    node.appendChild(ckSpan);
                    node.appendChild(document.createTextNode(it.label || ""));
                }
                m.appendChild(node);
                upgradeHost(node);
                if (it.sep) node.addEventListener("click", function () { });
                else if (it.disabled) node.setAttribute("disabled", "disabled");
                else node.addEventListener("click", function () {
                    m.setAttribute("visible", "false");
                    if (typeof m.__openSelect === "function") { m.__openSelect(it.detail || it); return; }
                    if (typeof it.fn === "function") it.fn();
                });
            })(items[i]);
        }
    }
    function showMenuAt(m, x, y, items, onSelect) {
        if (!m) return;
        if (!m.__menuDecl) {
            var dk = m.querySelectorAll(":scope > zwin98-menuitem, :scope > zwin98-menusep");
            if (dk.length) m.__menuDecl = Array.prototype.slice.call(dk);
        }
        m.__openSelect = typeof onSelect === "function" ? onSelect : null;
        fillMenu(m, items);
        m.className = CLS.menu;
        m.removeAttribute("visible");
        var menuWidth = m.offsetWidth, menuHeight = m.offsetHeight;
        m.style.left = Math.max(4, Math.min(x, window.innerWidth - menuWidth - 4)) + "px";
        m.style.top = Math.max(4, Math.min(y, window.innerHeight - menuHeight - 4)) + "px";
    }
    /* 实例化菜单：外部点击/失焦关闭按实例管理，可 dispose。 */
    function menuController(el) {
        var m = el;
        if (!m) return null;
        if (!m.__done) upgradeHost(m);
        var listeners = [];
        function on(target, type, fn) { target.addEventListener(type, fn); listeners.push([target, type, fn]); }
        var ctrl = {
            host: m,
            show: function (x, y, items, onSelect) { showMenuAt(m, x, y, items, onSelect); },
            hide: function () { m.setAttribute("visible", "false"); },
            autoHide: function () {
                on(document, "mousedown", function (e) {
                    if (m.getAttribute("visible") !== "false" && !m.contains(e.target)) ctrl.hide();
                });
                on(window, "blur", function () { ctrl.hide(); });
            },
            dispose: function () {
                for (var i = 0; i < listeners.length; i++)
                    listeners[i][0].removeEventListener(listeners[i][1], listeners[i][2]);
                listeners = [];
            }
        };
        return ctrl;
    }

    function bindColumnResize(table, onEnd) {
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
            if (e.which !== 1) return;
            var h = e.target && e.target.closest ? e.target.closest(".th-resize") : null;
            if (!h) return;
            e.preventDefault();
            var idx = parseInt(h.getAttribute("data-idx"), 10);
            var startX = e.clientX;
            var armed = false;
            table.setAttribute("data-dragging", "1");
            table.removeAttribute("data-overflow-ok");
            var startW = 0, startLastW = 0;
            var lastIdx = ths.length - 1;
            function armOnce() {
                if (armed) return;
                armed = true;
                var spec = readSpecs(cols, ths);
                var sum = 0;
                for (var m = 0; m < spec.length; m++) { cols[m].style.width = spec[m] + "px"; sum += spec[m]; }
                table.style.tableLayout = "fixed";
                table.style.width = sum + "px";
                table.setAttribute("data-col-custom", "1");
                startW = spec[idx];
                startLastW = spec[lastIdx];
            }
            function onMove(ev) {
                armOnce();
                var dx = ev.clientX - startX;
                if (idx === lastIdx) {
                    var wl = startLastW + dx;
                    if (wl < 60) wl = 60;
                    if (wl > 4000) wl = 4000;
                    var specAll = readSpecs(cols, ths);
                    specAll[lastIdx] = wl;
                    var sumAll = 0;
                    for (var q = 0; q < specAll.length; q++) { cols[q].style.width = specAll[q] + "px"; sumAll += specAll[q]; }
                    table.style.width = sumAll + "px";
                    return;
                }
                /* 拖动方向与结果一致：拖右即增宽；末列保最小宽，总宽不足由
                   表格总宽吸收（横向溢出），不再反推首列把它压到最小值以下。 */
                var w = startW + dx;
                if (w < 60) w = 60;
                if (w > 4000) w = 4000;
                var lastW = startLastW - dx;
                if (lastW < 60) lastW = 60;
                var specAll2 = readSpecs(cols, ths);
                specAll2[idx] = w;
                specAll2[lastIdx] = lastW;
                var sumAll2 = 0;
                for (var q2 = 0; q2 < specAll2.length; q2++) { cols[q2].style.width = specAll2[q2] + "px"; sumAll2 += specAll2[q2]; }
                table.style.width = sumAll2 + "px";
            }
            function onUp() {
                document.removeEventListener("mousemove", onMove);
                document.removeEventListener("mouseup", onUp);
                table.setAttribute("data-dragging", "0");
                if (armed) {
                    var sp = readSpecs(cols, ths);
                    var sumUp = 0;
                    for (var z = 0; z < sp.length; z++) sumUp += sp[z];
                    var pwUp = carryingWidth(table);
                    if (pwUp > 0 && sumUp > pwUp + 2) table.setAttribute("data-overflow-ok", "1");
                    if (onEnd) onEnd();
                }
            }
            document.addEventListener("mousemove", onMove);
            document.addEventListener("mouseup", onUp);
        });
    }

    /* 实际承载盒：跳过 display:contents 的宿主，取最近有布局盒的祖先。 */
    function carryingNode(el) {
        var n = el;
        while (n && n.parentNode && n.parentNode.nodeType === 1) {
            n = n.parentNode;
            if (n === document.body) break;
            var cs = getComputedStyle(n);
            if (cs.display !== "contents" && n.clientWidth > 0) return n;
        }
        return null;
    }
    function carryingWidth(el) {
        var n = carryingNode(el);
        return n ? n.clientWidth : 0;
    }
    function refloatGrids(root) {
        var hosts = (root || document).querySelectorAll("zwin98-grid");
        for (var i = 0; i < hosts.length; i++) {
            var g = hosts[i];
            if (!g.__done) upgradeHost(g);
            var t = g.querySelector("table");
            if (t) fillLastColumn(t, null);
        }
    }
    /* 按 data-col-decl 声明复位列宽（清保存的内联宽）：classic 下忽略用户拖拽
       保存值，保持声明列宽满宽不溢出（原业务 CSS !important 职责归套件）。 */
    function applyDeclaredCols(table) {
        var spec = table.getAttribute("data-col-decl");
        if (!spec) return;
        var parts = spec.split("|");
        var cols = table.querySelectorAll("colgroup col");
        var ths = table.querySelectorAll("thead th");
        for (var i = 0; i < parts.length && i < cols.length; i++)
            cols[i].style.width = (parts[i].split("@")[1] || "10") + "%";
        for (var j = 0; j < ths.length; j++) ths[j].style.width = "";
        table.style.width = "";
        table.removeAttribute("data-col-custom");
    }
    function setColWidths(table, widthsStr) {
        if (!table || !widthsStr) return false;
        var cols = table.querySelectorAll("colgroup col");
        var ths = table.querySelectorAll("thead th");
        var arr = String(widthsStr).split(",");
        if (arr.length !== cols.length || arr.length !== ths.length) return false;
        var sum = 0;
        for (var i = 0; i < arr.length; i++) if (!(parseInt(arr[i], 10) >= 40)) return false;
        for (var j = 0; j < arr.length; j++) { cols[j].style.width = parseInt(arr[j], 10) + "px"; sum += parseInt(arr[j], 10); }
        table.style.tableLayout = "fixed";
        table.style.width = sum + "px";
        table.setAttribute("data-col-custom", "1");
        return true;
    }
    function fillLastColumn(table, onEnd) {
        if (!table || !table.offsetParent) return;
        if (table.getAttribute("data-dragging") === "1") return;
        if (document.body.getAttribute("ui") === "classic" &&
            table.getAttribute("data-col-custom") === "1") applyDeclaredCols(table);
        var cols = table.querySelectorAll("colgroup col");
        var ths = table.querySelectorAll("thead th");
        if (cols.length < 2 || ths.length !== cols.length) return;
        var parentW = carryingWidth(table);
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
        var sumAll = others + spec[lastIdx];
        var changed = hasPct;
        if (sumAll >= parentW - 2) {
            if (changed) table.style.width = sumAll + "px";
            return;
        }
        var target = parentW - others;
        if (target < 60) target = 60;
        cols[lastIdx].style.width = target + "px";
        table.style.width = (others + target) + "px";
        table.setAttribute("data-col-custom", "1");
        if (onEnd) onEnd();
    }

    function bindSplitDivider(div, left, onEnd, min, max) {
        if (!div || !left) return;
        var lo = min || 180, hi = max || 600;
        div.addEventListener("mousedown", function (e) {
            if (e.which !== 1) return;
            e.preventDefault();
            var startX = e.clientX;
            var startW = left.getBoundingClientRect().width;
            function onMove(ev) {
                var w = startW + (ev.clientX - startX);
                if (w < lo) w = lo;
                if (w > hi) w = hi;
                /* 引擎托管的子盒：拖拽写声明 size 属性并立即重排（几何归声明） */
                if (left.__layoutManaged) {
                    left.setAttribute("size", Math.round(w) + "");
                    var ph = left.parentElement;
                    if (ph && ph.__resync) ph.__resync();
                } else {
                    left.style.flex = "0 0 " + w + "px";
                }
            }
            function onUp() {
                document.removeEventListener("mousemove", onMove);
                document.removeEventListener("mouseup", onUp);
                if (onEnd) onEnd(left.getBoundingClientRect().width);
            }
            document.addEventListener("mousemove", onMove);
            document.addEventListener("mouseup", onUp);
        });
    }

    /* 行选中：只增删组件自有的 sel 标记，不覆盖调用者 class（managed/picked 等保留）。 */
    function bindRowSelect(tr, tbodyId) {
        tr.addEventListener("click", function () {
            var rows = document.querySelectorAll("#" + tbodyId + " tr");
            for (var i = 0; i < rows.length; i++) {
                var c = (" " + (rows[i].className || "") + " ").replace(/\s+sel\s+/g, " ");
                rows[i].className = c.replace(/^\s+|\s+$/g, "");
            }
            if ((" " + (tr.className || "") + " ").indexOf(" sel ") < 0)
                tr.className = (tr.className || "") + (tr.className ? " " : "") + "sel";
        });
    }

    function resetColWidths(table) {
        if (!table) return;
        var ths = table.querySelectorAll("th");
        for (var j = 0; j < ths.length; j++) ths[j].style.width = "";
        var cols = table.querySelectorAll("colgroup col");
        for (var k = 0; k < cols.length; k++) cols[k].style.width = "";
        table.style.width = "";
    }

    /* 显隐统一走 visible 属性（消除 style.display 拼装）。 */
    function setVisible(el, show) {
        if (!el) return;
        if (show) el.removeAttribute("visible");
        else el.setAttribute("visible", "false");
    }
    /* 表格组件的空态/显隐协调：表格与空态提示一起切换。 */
    /* r202：i18n 换表后刷新各 grid 内部占位文案 */
    function applyEmptyTexts() {
        var gs = document.querySelectorAll("zwin98-grid[empty]");
        for (var i = 0; i < gs.length; i++) {
            var h = gs[i], k = h.getAttribute("empty");
            if (h.__emptyEl) h.__emptyEl.textContent = window.T ? window.T(k) : k;
        }
    }
    function setGridVisible(tableHost, show, emptyEl) {
        setVisible(tableHost, show);
        setVisible(emptyEl, !show);
    }
    function hashStr(s) {
        var h = 0;
        for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
        return h;
    }


    /* 单主题：win98 即唯一主题（用户裁定 2026-12-13：整套 UI 不需要 web） */
    function applyTheme() {
        document.body.setAttribute("ui", "classic");
    }

    function setAttr(el, n, on) {
        if (!el || !el.setAttribute) return;
        if (on) el.setAttribute(n, "");
        else el.removeAttribute(n);
    }
    function showPage(name) { showPageIn(document, name); }
    /* 页切换：active 属性为唯一状态源（内部 class 由组件 observer 同步）；
       按最近 tabstrip 容器作用域，嵌套/同名多实例互不影响。 */
    function selectTabIn(stripEl, name) {
        var tabs = stripEl.querySelectorAll("zwin98-tab");
        for (var i = 0; i < tabs.length; i++) {
            var on = (tabs[i].getAttribute("bind") === name);
            setAttr(tabs[i], "active", on);
            /* 同步内部 class（属性为唯一状态源，class 即时跟随）。 */
            var inner = tabs[i].__inner;
            if (inner) setPageActive(inner, on);
        }
        var panel = stripEl.parentNode;
        var body = panel ? (panel.querySelector(".zwin98-panel-body") || panel) : null;
        if (!body) return;
        var pages = body.querySelectorAll(":scope > .page");
        for (var j = 0; j < pages.length; j++) {
            var pon = (pages[j].getAttribute("bind") === name);
            setAttr(pages[j], "active", pon);
            setPageActive(pages[j], pon);
        }
        /* class 切页同步 TabLayout 选中（inline display 由 apply 管理） */
        var tlay = panel ? panel.querySelector("zwin98-tablayout") : null;
        if (tlay && tlay.__tlSelect) tlay.__tlSelect(name);
    }
    function showPageIn(root, name) {
        /* 只作用于 root 直属页所属的那一个 tabstrip（最近所属容器），不波及嵌套实例。 */
        var pages0 = root.querySelectorAll(".page");
        if (pages0.length) {
            var body0 = pages0[0].parentNode;
            var strip0 = body0 && body0.querySelector
                ? (body0.querySelector(":scope > zwin98-tabstrip")
                    || (body0.parentNode ? body0.parentNode.querySelector(":scope > zwin98-tabstrip") : null))
                : null;
            if (strip0) { selectTabIn(strip0, name); return; }
        }
        /* 兼容无 tabstrip 的容器/桩环境：沿用 class 级切换。 */
        setTabActive(root.querySelectorAll(".tab"), name);
        var pages = root.querySelectorAll(".page");
        var target = null, j;
        for (j = 0; j < pages.length; j++) {
            var dp = pages[j].getAttribute ? pages[j].getAttribute("bind") : null;
            if (dp === name || pages[j].id === "page-" + name) { target = pages[j]; break; }
        }
        for (j = 0; j < pages.length; j++) {
            if (pages[j] === target) setPageActive(pages[j], true);
            else if (target && pages[j].parentNode && pages[j].parentNode === target.parentNode)
                setPageActive(pages[j], false);
        }
        /* 无 tabstrip 归属时的兜底：class 切页同步 TabLayout 选中 */
        var tlay2 = root.querySelector ? root.querySelector("zwin98-tablayout") : null;
        if (tlay2 && tlay2.__tlSelect) tlay2.__tlSelect(name);
    }
    function setPageActive(el, on) {
        var cur = " " + (el.className || "") + " ";
        if (on) {
            if (cur.indexOf(" active ") < 0)
                el.className = (el.className || "") + (el.className ? " " : "") + "active";
        } else {
            el.className = cur.replace(/\s+active\s+/g, " ").replace(/^\s+|\s+$/g, "");
        }
    }


    /* 初次扫描放在全部 upgrader 注册之后，覆盖静态与动态两条路径。 */
    scanRoot(document);

    global.ZW98UI = {
        CLS: CLS,
        el: el,
        group: group,
        checkbox: checkbox,
        button: button,
        tag: tag,
        sep: sep,
        listbox: listbox,
        listItem: listItem,
        gridCell: gridCell,
        iconCell: iconCell,
        setTabActive: setTabActive,
    setWindowActive: setWindowActive,
    initWindowChrome: initWindowChrome,
    createWindow: createWindow,
        riotMount: riotMount,
        showContextMenu: showContextMenu,
        hideContextMenu: hideContextMenu,
        contextMenuSelect: contextMenuSelect,
        confirmHandlers: confirmHandlers,
        initContextMenuAutoHide: initContextMenuAutoHide,
        bindColumnResize: bindColumnResize,
        fillLastColumn: fillLastColumn,
        bindSplitDivider: bindSplitDivider,
        bindRowSelect: bindRowSelect,
        resetColWidths: resetColWidths,
        setColWidths: setColWidths,
        applyDeclaredCols: applyDeclaredCols,
        applyTheme: applyTheme, contentMain: contentMain, measureMain: measureMain,
        showPage: showPage,
        confirmController: confirmController,
        showConfirmOn: showConfirmOn,
        hideConfirmOn: hideConfirmOn,
        menuController: menuController,
        splitterController: splitterController,
        showPageIn: showPageIn,
        selectTabIn: selectTabIn,
        riotUnmount: riotUnmount,
        upgrade: upgradeHost,
        setVisible: setVisible,
        setGridVisible: setGridVisible,
    applyEmptyTexts: applyEmptyTexts,
        setSlider: setSlider,
        gridController: gridController,
        refloatGrids: refloatGrids
    };
})(window);