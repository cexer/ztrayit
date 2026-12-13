/* ZTrayIt Win98 组件行为层（与 zwin98ui.css 配套）
   样式在 CSS、能力在这里：类名常量、控件工厂、状态切换辅助、自定义元素封装、riot 集成。
   app.js 只调 ZW98UI.* API 与处理业务（原生桥/i18n/数据），不再手写组件类名。
   自定义元素（<zwin98-btn> 等）：业务标记只写 tag；materialize 型宿主把原生控件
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
        btn: "zwin98-btn",
        field: "zwin98-field",
        check: "zwin98-check",
        slider: "zwin98-slider",
        tag: "zwin98-tag",
        menu: "ctx-menu zwin98-menu",
        menuHidden: "ctx-menu zwin98-menu hidden",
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

    function button(label) { return el("button", CLS.btn, label); }
    function tag(text) { return el("span", CLS.tag, text); }
    function sep() { return el("div", CLS.sep); }

    /* 列表框容器（沉框+行选中态，自类型宿主即盒）与配置列表行 */
    function listbox(baseCls) {
        return el("zwin98-listbox", (baseCls ? baseCls + " " : "") + CLS.listbox);
    }
    function listItem(selected) { return el("li", selected ? "selected" : null); }

    /* 页签选中态切换（保留组件类） */
    function setTabActive(tabs, name) {
        for (var i = 0; i < tabs.length; i++)
            tabs[i].className = (tabs[i].getAttribute("data-tab") === name) ? CLS.tabActive : CLS.tab;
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
    var FORWARD = ["id", "title", "disabled", "checked", "value", "placeholder",
        "min", "max", "step", "type", "style", "tabindex", "label"];
    var UPGRADERS = {};

    /* 窗口系统按钮字形与规格：buttons="min|max|close" 由 zwin98-titlebar 属性指定 */
    var BTN_DEFS = {
        min: { id: "windowMinimize", cls: "zwin98-titlebtn--min", title: "-",
            path: "M3 7.5h10v1.6H3z" },
        max: { id: "windowToggleMaximize", cls: "zwin98-titlebtn--max", title: "□",
            path: "M3.5 3.5h9v9h-9zM5 5v6h6V5z" },
        close: { id: "windowClose", cls: "win-close zwin98-titlebtn--close", title: "×",
            path: "M4.5 4.5l1.4-1.4L8 5.2l2.1-2.1 1.4 1.4L9.4 6.6l2.1 2.1-1.4 1.4L8 8l-2.1 2.1-1.4-1.4 2.1-2.1-1.4-1.4 2.1-2.1z" }
    };

    function makeLegend(inner, key) {
        var lg = inner.querySelector("legend");
        if (!lg) {
            lg = document.createElement("legend");
            inner.insertBefore(lg, inner.firstChild);
        }
        lg.setAttribute("data-i18n", key || "");
        lg.textContent = key || "";
        return lg;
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
        }
    }

    function scanRoot(root) {
        for (var t in UPGRADERS) {
            var list = root.querySelectorAll(t);
            for (var i = 0; i < list.length; i++) upgradeHost(list[i]);
        }
    }

    new MutationObserver(function (muts) {
        for (var k = 0; k < muts.length; k++) {
            var added = muts[k].addedNodes;
            for (var j = 0; j < added.length; j++) {
                var n = added[j];
                if (n.nodeType !== 1) continue;
                if (UPGRADERS[n.tagName.toLowerCase()]) upgradeHost(n);
                scanRoot(n);
            }
        }
    }).observe(document.documentElement, { childList: true, subtree: true });

    function defineCE(tagName, innerTag, kitCls, forceType, post) {
        UPGRADERS[tagName] = function (host) {
            var inner = document.createElement(innerTag);
            var hostCls = host.getAttribute("class") || "";
            inner.className = (hostCls ? hostCls + " " : "") + kitCls;
            for (var i = 0; i < FORWARD.length; i++) {
                var a = FORWARD[i];
                if (host.hasAttribute(a)) inner.setAttribute(a, host.getAttribute(a));
            }
            var attrs = host.attributes;
            for (var j = 0; j < attrs.length; j++) {
                var an = attrs[j].name;
                if (an.indexOf("data-") === 0 && !inner.hasAttribute(an))
                    inner.setAttribute(an, attrs[j].value);
            }
            if (forceType) inner.type = forceType;
            while (host.firstChild) inner.appendChild(host.firstChild);
            host.appendChild(inner);
            host.__inner = inner;
            if (host.hasAttribute("label")) makeLegend(inner, host.getAttribute("label"));
            if (post) post(host, inner);
            var filter = FORWARD.slice();
            if (filter.indexOf("data-opt") < 0) filter.push("data-opt", "data-tab");
            new MutationObserver(function (recs) {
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
                    if (t.hasAttribute(n)) inner.setAttribute(n, t.getAttribute(n));
                    else inner.removeAttribute(n);
                }
            }).observe(host, { attributes: true, attributeFilter: filter.concat(["class", "label"]) });
        };
        try {
            var C = function () { };
            C.prototype = Object.create(HTMLElement.prototype);
            C.prototype.constructor = C;
            C.prototype.connectedCallback = function () { upgradeHost(this); };
            customElements.define(tagName, C);
        } catch (e) { /* 反应不触发的环境靠 observer 通路 */ }
    }

    function defineSelfCE(tagName, kitCls) {
        UPGRADERS[tagName] = function (host) {
            var self = host;
            host.classList.add(kitCls);
            new MutationObserver(function () {
                if (!self.classList.contains(kitCls)) self.classList.add(kitCls);
            }).observe(host, { attributes: true, attributeFilter: ["class"] });
        };
        try {
            var C = function () { };
            C.prototype = Object.create(HTMLElement.prototype);
            C.prototype.constructor = C;
            C.prototype.connectedCallback = function () { upgradeHost(this); };
            customElements.define(tagName, C);
        } catch (e) { }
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
        try {
            var C = function () { };
            C.prototype = Object.create(HTMLElement.prototype);
            C.prototype.constructor = C;
            C.prototype.connectedCallback = function () { upgradeHost(this); };
            customElements.define(tagName, C);
        } catch (e) { }
    }

    defineCE("zwin98-btn", "button", "zwin98-btn", null);
    defineCE("zwin98-check", "input", "zwin98-check", "checkbox");
    defineCE("zwin98-input", "input", "zwin98-field", null);
    defineCE("zwin98-select", "select", "zwin98-field", null);
    defineCE("zwin98-slider", "input", "zwin98-slider", "range");
    defineCE("zwin98-group", "fieldset", "zwin98-group", null);
    defineCE("zwin98-tab", "button", "tab zwin98-tab", null);
    defineCE("zwin98-titlebtn", "button", "win-btn zwin98-titlebtn", null);
    defineCE("zwin98-tabstrip", "nav", "zwin98-tabstrip", null);
    defineCE("zwin98-titlebar", "span", "zwin98-titlebar", null, function (host, inner) {
        if (host.hasAttribute("buttons")) buildTitleButtons(inner, host.getAttribute("buttons"));
    });
    defineCE("zwin98-panel", "main", "zwin98-panel", null);
    defineClasserCE("zwin98-grid", "table", "zwin98-grid");
    defineCE("zwin98-sunken", "pre", "zwin98-sunken", null);
    defineCE("zwin98-statusbar", "footer", "zwin98-statusbar", null);
    defineCE("zwin98-editbox", "textarea", "zwin98-editbox", null);
    defineSelfCE("zwin98-listbox", "zwin98-listbox");
    defineSelfCE("zwin98-menu", "zwin98-menu");
    defineSelfCE("zwin98-confirm", "zwin98-confirm");
    defineSelfCE("zwin98-tabpage", "page");
    scanRoot(document);

    /* 窗口八边缩放柄：业务无关，由套件生成（业务标记不再手写 8 个 div） */
    (function () {
        var edges = ["left", "right", "top", "bottom",
            "topLeft", "topRight", "bottomLeft", "bottomRight"];
        for (var i = 0; i < edges.length; i++) {
            var d = document.createElement("div");
            d.className = "window-resize-handle";
            d.setAttribute("data-edge", edges[i]);
            document.body.appendChild(d);
        }
    })();

    function buildTitleButtons(inner, spec) {
        var keys = (spec || "").split("|");
        var wrap = document.createElement("span");
        wrap.className = "win-controls";
        for (var i = 0; i < keys.length; i++) {
            var d = BTN_DEFS[keys[i].replace(/^\s+|\s+$/g, "")];
            if (!d) continue;
            var h = document.createElement("zwin98-titlebtn");
            h.setAttribute("id", d.id);
            h.setAttribute("class", d.cls);
            h.setAttribute("title", d.title);
            h.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' +
                d.path + '"/></svg>';
            wrap.appendChild(h);
            upgradeHost(h);
        }
        inner.appendChild(wrap);
    }

    if (document.body) document.body.classList.add(CLS.windowframe);

    /* ---------- 窗口级 chrome 能力：标题栏拖动/双击最大化、系统按钮、八边缩放、焦点失焦 ---------- */
    function initWindowChrome(opts) {
        var call = opts.call;
        var sync = opts.syncGlyph;
        var header = document.querySelector("header");
        if (header) {
            header.addEventListener("mousedown", function (e) {
                if (e.which !== 1) return;
                if (e.target.closest && e.target.closest("button, .tab, input, select, label")) return;
                var st = call("getWindowState", {});
                if (st && st.maximized) return;
                e.preventDefault();
                call("windowCommand", { command: "dragMove" });
            });
            header.addEventListener("dblclick", function (e) {
                if (e.target.closest && e.target.closest("button, .tab, input, select")) return;
                call("windowCommand", { command: "toggleMaximize" });
                if (sync) setTimeout(sync, 60);
            });
        }
        var mn = document.getElementById("windowMinimize");
        if (mn) mn.addEventListener("click", function () { call("windowCommand", { command: "minimize" }); });
        var mx = document.getElementById("windowToggleMaximize");
        if (mx) mx.addEventListener("click", function () {
            call("windowCommand", { command: "toggleMaximize" });
            if (sync) setTimeout(sync, 60);
        });
        var cl = document.getElementById("windowClose");
        if (cl) cl.addEventListener("click", function () { call("windowCommand", { command: "close" }); });
        var handles = document.querySelectorAll(".window-resize-handle");
        for (var i = 0; i < handles.length; i++) {
            (function (h) {
                h.addEventListener("mousedown", function (e) {
                    if (e.which !== 1) return;
                    e.preventDefault();
                    e.stopPropagation();
                    call("windowCommand", { command: "startResize", edge: h.getAttribute("data-edge") });
                });
            })(handles[i]);
        }
        window.addEventListener("blur", function () { setWindowActive(false); });
        window.addEventListener("focus", function () { setWindowActive(true); });
        if (opts.minSize)
            call("windowCommand", { command: "setMinMaxSize", minWidth: opts.minSize.w, minHeight: opts.minSize.h, maxWidth: 0, maxHeight: 0 });
        if (sync) sync();
    }

    /* ---------- riot 集成（通用、业务无关）：编译注册标签源码并挂载到宿主元素。
       标签源码（模板+<script> export default）由业务层提供。 ---------- */
    function riotMount(tagName, tagSource, host, props) {
        var R = global.riot;
        if (!R || !R.compileFromString || !R.inject || !R.mount) return "nori";
        var old = host.children[0];
        if (old) host.removeChild(old);
        var el = document.createElement(tagName);
        host.appendChild(el);
        try {
            if (global.__riotMounted) {
                try { R.unregister(tagName); } catch (e0) { global.__riotMounted = false; }
            }
            var res = R.compileFromString(tagSource);
            var done = function (r) {
                try {
                    R.inject(r.code, tagName);
                    global.__riotMounted = true;
                    R.mount(el, props);
                    global.__riotDbg2 = "mounted kids=" + el.childElementCount
                        + " html=" + el.innerHTML.substring(0, 70);
                } catch (e2) {
                    global.__riotErr = (global.__riotErr || "") + " inject/mount:" + e2.message;
                    global.__riotDbg2 = "mountfail " + el.innerHTML.substring(0, 70);
                }
            };
            if (res && typeof res.then === "function") {
                res.then(done, function (e1) {
                    global.__riotErr = (global.__riotErr || "") + " compile:" + e1.message;
                });
            } else {
                done(res);
            }
        } catch (e1) {
            global.__riotErr = (global.__riotErr || "") + " outer:" + e1.message;
        }
        return "ok";
    }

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
        setTabActive: setTabActive,
        setWindowActive: setWindowActive,
        initWindowChrome: initWindowChrome,
        riotMount: riotMount
    };
})(window);