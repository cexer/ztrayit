/* ZTrayIt Win98 组件行为层（与 w98ui.css 配套）
   样式在 CSS、能力在这里：类名常量、控件工厂、状态切换辅助。
   app.js 只调 W98.* API 与处理业务（原生桥/i18n/数据），不再手写组件类名。 */
(function (global) {
    var CLS = {
        tab: "tab w98-tab",
        tabActive: "tab w98-tab active",
        tabstrip: "w98-tabstrip",
        titlebar: "w98-titlebar",
        titlebtn: "w98-titlebtn",
        panel: "w98-panel",
        group: "w98-group",
        sunken: "w98-sunken",
        grid: "w98-grid",
        btn: "w98-btn",
        field: "w98-field",
        check: "w98-check",
        slider: "w98-slider",
        tag: "w98-tag",
        menu: "ctx-menu w98-menu",
        menuHidden: "ctx-menu w98-menu hidden",
        listbox: "w98-listbox",
        sep: "w98-sep",
        confirm: "w98-confirm",
        statusbar: "w98-statusbar"
    };

    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    /* 分组框：fieldset.w98-group + legend */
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

    /* 列表框容器（沉框+行选中态）与配置列表行 */
    function listbox(baseCls) {
        return el("div", (baseCls ? baseCls + " " : "") + CLS.listbox);
    }
    function listItem(selected) { return el("li", selected ? "selected" : null); }

    /* 页签选中态切换（保留组件类） */
    function setTabActive(tabs, name) {
        for (var i = 0; i < tabs.length; i++)
            tabs[i].className = (tabs[i].getAttribute("data-tab") === name) ? CLS.tabActive : CLS.tab;
    }

    /* 窗口焦点失焦态（.w98-windowframe.inactive） */
    function setWindowActive(active) {
        document.body.classList[active ? "remove" : "add"]("inactive");
    }

    /* 窗口级 chrome 能力：标题栏拖动/双击最大化、系统按钮、八边缩放、焦点失焦 */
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

    global.W98 = {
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
        initWindowChrome: initWindowChrome
    };
})(window);