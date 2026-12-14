// 原生桥接（沿用 ztkhack 协议，去 jQuery 依赖）
// 页面 → 原生：window.callNative(name, args) 同步返回对象
// 原生 → 页面：window.onXxx(jsonString)，页面函数自行 JSON.parse
(function () {
    "use strict";

    var readyCbs = [];
    var readyCalled = false;
    var docReady = false;
    var nativeReady = false;

    window.onAllReady = function (cb) {
        if (readyCalled) {
            setTimeout(cb, 0);
        } else {
            readyCbs.push(cb);
        }
    };

    function tryReady() {
        if (!docReady || !nativeReady || readyCalled) return;
        readyCalled = true;
        for (var i = 0; i < readyCbs.length; i++) {
            try { readyCbs[i](); } catch (e) { console.error(e); }
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        docReady = true;
        tryReady();
    });

    window.onNativeReady = function () {
        nativeReady = true;
        tryReady();
    };

    window.callNative = function (name, args) {
        if (!window.native) {
            console.error("native object not ready");
            return {};
        }
        var packed = { name: name, args: args || {} };
        var resultString = window.native.callNative(JSON.stringify(packed));
        try {
            var r = JSON.parse(resultString);
            return (r === null || r === undefined) ? {} : r;
        } catch (e) {
            console.error(e);
            return {};
        }
    };

    window.defineJsCall = function (name, cb) {
        window[name] = function (jsonString) {
            var arg = null;
            if (jsonString) {
                try { arg = JSON.parse(jsonString); } catch (e) { arg = jsonString; }
            }
            try { cb(arg); } catch (e) { console.error(e); }
        };
    };
})();

/* r205：开发开关封装进套件引导（业务 markup 不再裸写）：?zdev=1 置位 __ZTRAYIT_DEV，
   开发态 document.write 加载 probe.js（与 _DEBUG 引导脚本一致）。 */
(function () {
    if (/[?&]zdev=1/.test(location.search)) window.__ZTRAYIT_DEV = true;
    if (window.__ZTRAYIT_DEV) document.write('<script src="probe.js"><\/script>');
})();

/* ZTrayIt native layer (r222 merge of znative_bridge.js + zuinative.js): bridge + window chrome
   (titlebar buttons, maximize/restore glyph sync, drag resize handles, window state)
   plus the pure-browser fallback: when window.native is absent a stub native is
   installed (embedded zh-CN strings) so the UI renders in a plain browser; chrome
   controls stay visible but inert. Depends on zui.js (global ZUI + __ZUI bridge). */
(function (global) {
    var Z = global.ZUI;
    var I = global.__ZUI;
    if (!I) throw new Error("znative.js requires zui.js first");
    var CLS = I.CLS, upgradeHost = I.upgradeHost;

    var FALLBACK_STRINGS = {"tooltip.self":"ZTrayIt","menu.options":"选项(O)...","menu.exit":"退出(X)","menu.restore":"还原窗口","menu.window-attributes":"窗口属性(W)...","menu.hide":"隐藏","menu.close":"关闭","menu.place-in-tray":"放入系统托盘","menu.edit-profile":"托管配置(E)...","tab.options":"全局","tab.windows":"托管窗口","tab.active-windows":"活动窗口","tab.profiles":"窗口配置","tab.logs":"日志","tab.about":"关于","option.single-click-activate":"托盘图标单击激活","option.minimize-when-foreground":"前台时点击图标最小化窗口","option.show-icon-only-when-minimized":"仅最小化时显示托盘图标","option.use-profile-name-as-tooltip":"用窗口配置名作提示文字","option.show-window-handler":"显示窗口句柄","option.shift-instead-of-ctrl":"快捷最小化用 Shift","option.self-tray-icon":"显示 ZTrayIt 自身托盘图标","option.run-at-startup":"开机自启","option.group-icons":"同应用图标合并","option.disable-quick-minimize":"禁用快速最小化","option.window-attributes-menu":"菜单显示窗口属性","option.status-monitor-fallback":"状态监控兜底","option.unhookable-extra-processing":"不可挂钩窗口额外处理","option.close-to-tray":"关闭时只放入托盘不退出应用","option.ui-classic":"Win98 紧凑界面风格","label.options-section":"全局选项","label.language":"界面语言","label.log-level":"日志级别","label.scan-interval":"扫描间隔（毫秒）","label.runtime-section":"运行时","column.title":"标题","column.app":"应用","column.class":"类名","column.position":"位置","column.handler":"句柄","column.profile":"窗口配置","column.state":"状态","column.actions":"操作","status.hidden":"已隐藏","status.visible":"可见","status.temporary":"临时","button.restore":"还原","button.refresh":"刷新","button.minimize-window":"最小化窗口","button.close-window":"关闭窗口","button.hide-window":"隐藏窗口","button.show-icon":"显示图标","button.hide-icon":"隐藏图标","button.manage-window":"放入托盘","button.config-window":"托管窗口","message.no-active-windows":"没有活动窗口","button.edit-profile":"托管配置","message.no-windows":"没有托管窗口","column.shell-icon":"图标","column.shell-hidden":"隐藏","option.shell-icons-removal":"启用多余 Shell 图标移除","label.shell-icons-list":"图标列表","message.no-shell-icons":"没有托盘图标","hint.shell-icons":"勾选“隐藏”后，该托盘图标从通知区域移除（NIS_HIDDEN）。","label.profiles":"窗口配置列表","button.new-profile":"新建","button.save-profile":"保存","button.delete-profile":"删除","button.enabled":"启用托管","button.show-in-tray":"放入托盘","button.open-log-folder":"打开日志目录","button.import-predef":"导入预定义窗口配置","button.export-settings":"导出设置","button.uninstall":"卸载","button.regen-guid":"重新生成 GUID","label.search":"搜索","label.finder":"窗口拾取器","label.finder-hint":"勾选后点击桌面任意窗口即可在列表中高亮定位；右键行可执行操作。","column.managed":"托管","column.icon":"图标","profile-section.basic":"基本信息","profile-section.flags":"窗口配置开关","profile-section.numeric":"数值与其他","label.guid":"GUID","profile.name":"配置名称","profile.app-name":"进程名","profile.class-pattern":"类名","profile.title-pattern":"标题","profile.icon-path":"图标文件","button.revert-profile":"取消修改","button.browse-icon":"选择","button.ok":"确定","button.cancel":"取消","tip.profile.name":"该窗口配置的标识名称","tip.profile.app-name":"进程 exe 文件名，如 NOTEPAD.EXE；大小写不敏感","tip.profile.class-pattern":"窗口类名匹配模式，支持 * 和 ? 通配符","tip.profile.title-pattern":"窗口标题匹配模式，支持 * 和 ? 通配符","tip.profile.icon-path":"托盘图标文件（*.ico/*.exe/*.dll）；空则使用窗口自带图标","tip.profile.complexity":"复杂度过滤阈值：子窗口数达到该值才托管；0 表示不过滤","tip.profile.transparency":"启动时透明度 0（不透明）- 9（最透明），拖动滑块调整","profile.icon-path-hint":"空 = 窗口图标","profile.created-at":"创建时间","profile.window-count":"托管窗口数","profile.start-minimized":"启动时最小化","profile.set-attributes-on-start":"启动时应用窗口属性","profile.topmost":"永远置顶","profile.layered":"分层窗口","profile.transparency":"透明度（0-9）","profile.handle-sdi":"处理 SDI 应用","profile.safe-mode":"安全模式","profile.unhookable-extra":"不可挂钩额外处理","profile.compat64-bit":"64 位兼容","profile.status-monitor-fallback":"状态监控兜底","profile.only-windows-with-children":"仅有子窗口的窗口","profile.lock-settings":"锁定设置","profile.use-profile-name-as-tooltip":"用名称作提示文字","profile.complexity-enabled":"复杂度过滤","profile.complexity":"复杂度值","logs.recent":"最近日志","logs.auto-refresh":"自动刷新","label.minimum-level":"当前级别","label.log-file":"日志文件","message.saved":"已保存","message.confirm-delete":"确定删除该窗口配置？","message.select-profile":"请选择窗口配置","message.app-name-required":"应用名不能为空","message.name-required":"名称不能为空","message.load-failed":"加载失败","message.imported":"已导入 %d 个窗口配置","message.exported":"已导出","message.uninstalled":"已卸载（删除配置与窗口配置库）","message.confirm-uninstall":"卸载：删除配置文件与窗口配置库？","message.regen-guid":"GUID 已重新生成","profile.start-maximized":"启动时最大化","profile.start-hidden":"启动时隐藏进托盘","profile.locked":"锁定","profile.dominant":"主导窗口配置","profile.hide-taskbar-always":"始终隐藏任务栏按钮","profile.use-polling":"轮询模式","profile.title-match":"标题匹配","profile.class-match":"类名匹配","profile.icon-from-profile":"使用窗口配置图标","profile.enabled":"启用托管","profile.show-in-tray":"放入托盘","profile-group.basic":"核心功能","option-group.window-other":"窗口与其他","profile-group.startup":"启动行为","profile-group.window":"窗口属性","profile-group.match":"匹配与过滤","profile-group.other":"匹配与其他","tip.single-click-activate":"单击托管窗口的托盘图标即激活（还原）该窗口","tip.minimize-when-foreground":"窗口已在前面时，点击托盘图标将其最小化","tip.show-icon-only-when-minimized":"仅在窗口最小化时显示托盘图标","tip.use-profile-name-as-tooltip":"托盘图标提示文字使用窗口配置名称","tip.show-window-handler":"提示文字中显示窗口句柄（0x…）","tip.shift-instead-of-ctrl":"快捷最小化操作改用 Shift 代替 Ctrl","tip.self-tray-icon":"显示 ZTrayIt 自身托盘图标","tip.run-at-startup":"开机自动启动（HKCU Run 键）","tip.group-icons":"同一应用的多个窗口合并为一个托盘图标","tip.disable-quick-minimize":"禁用 Ctrl/Shift 点击快捷最小化操作","tip.window-attributes-menu":"托盘菜单显示窗口属性子菜单","tip.status-monitor-fallback":"不可挂钩的窗口回退到状态监控轮询","tip.close-to-tray":"点主窗口关闭按钮时隐藏到托盘（显示自身托盘图标），应用不退出","tip.ui-classic":"界面切换为 Win98 对话框紧凑风格","tip.unhookable-extra-processing":"对不可挂钩窗口执行额外处理","tip.shell-icons-removal":"启用多余 Shell 托盘图标移除（NIS_HIDDEN）","tip.enabled":"启用该窗口配置的托管","tip.show-in-tray":"该配置的托管窗口放入托盘","tip.start-minimized":"启动时最小化托管窗口","tip.start-maximized":"启动时最大化托管窗口","tip.start-hidden":"启动时隐藏托管窗口进托盘","tip.hide-taskbar-always":"始终隐藏任务栏按钮","tip.transparency-enabled":"启动时应用透明度","tip.set-attributes-on-start":"启动时应用窗口属性（置顶/分层等）","tip.topmost":"窗口保持永远置顶","tip.layered":"使用分层窗口样式","tip.handle-sdi":"处理 SDI 单文档应用窗口","tip.safe-mode":"安全模式：跳过高级处理","tip.unhookable-extra":"不可挂钩窗口的额外处理","tip.compat64-bit":"64 位兼容：走 64 位挂钩路径","tip.title-match":"启用标题模式匹配","tip.class-match":"启用类名模式匹配","tip.only-windows-with-children":"仅托管有子窗口的窗口","tip.complexity-enabled":"启用复杂度过滤（子窗口数阈值）","tip.dominant":"视为主导窗口（应用主窗口）","tip.lock-settings":"锁定设置：启动时忽略属性修改","tip.locked":"锁定该窗口配置本身","tip.use-polling":"轮询模式：用轮询代替事件钩子","tip.icon-from-profile":"使用配置图标文件作为托盘图标","profile.transparency-enabled":"启动时设置透明度","about.author-label":"作者","about.home-label":"主页","about.re-label":"逆向依据","about.author":"cexer@qq.com（重实现）；原版 TrayIt! 作者 Igor Nys","about.re":"TrayIt! 4.6.5.5 反编译 + 资源解析（见 docs/zh_CN/feature_traceability.md）","about.help-text":"帮助：\n1) 勾选窗口配置的\"放入系统托盘\"后，该应用的窗口自动进托盘；\n2) Ctrl(或 Shift)+点击最小化按钮 = 临时进托盘；右键最小化按钮同效；\n3) 托盘图标左键还原、右键菜单含 隐藏/关闭/放入托盘开关/编辑窗口配置；\n4) \"活动窗口\"页可用 Finder Tool 点选桌面窗口定位句柄；\n5) 选项页可导入预定义窗口配置、导出设置、切换语言（免重启）。"};

    function setWindowActive(active) {
        document.body.classList[active ? "remove" : "add"]("inactive");
    }

    var BTN_DEFS = {
        min: { id: "windowMinimize", cls: "zui-titlebtn--min", title: "-",
            path: "M3 7.5h10v1.6H3z" },
        max: { id: "windowToggleMaximize", cls: "zui-titlebtn--max", title: "□",
            path: "M3.5 3.5h9v9h-9zM5 5v6h6V5z",
            restorePath: "M5.5 2.5h8v8h-1.6V4.1H5.5zM2.5 5.5h8v8h-8zM4.1 7.1v4.8h4.8V7.1z" },
        close: { id: "windowClose", cls: "win-close zui-titlebtn--close", title: "×",
            path: "M4.5 4.5l1.4-1.4L8 5.2l2.1-2.1 1.4 1.4L9.4 6.6l2.1 2.1-1.4 1.4L8 8l-2.1 2.1-1.4-1.4 2.1-2.1-1.4-1.4 2.1-2.1z" }
    };
    function titleBtnSvg(path) {
        return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + path + '"/></svg>';
    }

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
            var h = document.createElement("zui-titlebtn");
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
            var host = root.querySelector(".zui-titlebtn--max");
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

        var header = root.querySelector("header") || root.querySelector(".zui-titlebar");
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
        on(root.querySelector(".zui-titlebtn--min"), "click", function () { doCmd(P.minimize); });
        on(root.querySelector(".zui-titlebtn--max"), "click", function () {
            doCmd(P.toggleMax);
            later(syncGlyph, 60);
        });
        on(root.querySelector(".zui-titlebtn--close"), "click", function () { doCmd(P.close); });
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

    Z.createWindow = createWindow;
    Z.initWindowChrome = initWindowChrome;
    Z.setWindowActive = setWindowActive;
    I.buildTitleButtons = buildTitleButtons;
    Z.browserFallback = FALLBACK_STRINGS;

    /* zui.js 先于本文件加载：titlebar 升级时 buildTitleButtons 尚不存在，
       此处对已升级但未建控件的 titlebar 补建。 */
    var pendingTbs = document.querySelectorAll("zui-titlebar[buttons]");
    for (var ti = 0; ti < pendingTbs.length; ti++) {
        var tb = pendingTbs[ti];
        var tbInner = tb.__inner || tb;
        if (!tbInner.querySelector(".win-controls")) buildTitleButtons(tbInner, tb.getAttribute("buttons"));
    }

    if (!global.native) {
        global.native = {
            callNative: function (raw) {
                var q;
                try { q = JSON.parse(raw); } catch (e) { return "{}"; }
                var name = q && q.name;
                if (name === "getBootstrap")
                    return JSON.stringify({
                        version: "browser-stub", strings: FALLBACK_STRINGS,
                        options: { uiClassic: true }, languages: ["zh-CN", "en"],
                        logLevels: ["INFO", "WARN", "ERROR"], logLevel: "INFO",
                        scanIntervalMs: 3000, uiPrefs: {}
                    });
                if (name === "getWindowState") return JSON.stringify({ maximized: false });
                if (name === "getProfiles") return JSON.stringify({ profiles: [] });
                if (name === "getManagedWindows") return JSON.stringify({ windows: [] });
                if (name === "getActiveWindows") return JSON.stringify({ windows: [] });
                if (name === "getShellIcons") return JSON.stringify({ enabled: true, icons: [] });
                if (name === "getLogs") return JSON.stringify({ text: "", minLevel: "INFO", logFilePath: "" });
                return JSON.stringify({ ok: true });
            }
        };
        if (global.onNativeReady) global.onNativeReady();
    }
})(window);
