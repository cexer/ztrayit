/* ZTrayIt native-related kit layer (r214 split of zwin98ui.js): window chrome
   (titlebar buttons, maximize/restore glyph sync, drag resize handles, window state)
   plus the pure-browser fallback: when window.native is absent a stub native is
   installed (embedded zh-CN strings) so the UI renders in a plain browser; chrome
   controls stay visible but inert. Depends on zui.js (global ZUI + __ZUI bridge). */
(function (global) {
    var Z = global.ZUI;
    var I = global.__ZUI;
    if (!I) throw new Error("zuinative.js requires zui.js first");
    var CLS = I.CLS, upgradeHost = I.upgradeHost;

    var FALLBACK_STRINGS = {"tooltip.self":"ZTrayIt","menu.options":"选项(O)...","menu.exit":"退出(X)","menu.restore":"还原窗口","menu.window-attributes":"窗口属性(W)...","menu.hide":"隐藏","menu.close":"关闭","menu.place-in-tray":"放入系统托盘","menu.edit-profile":"托管配置(E)...","tab.options":"全局","tab.wins":"托管窗口","tab.active-windows":"活动窗口","tab.profiles":"窗口配置","tab.logs":"日志","tab.about":"关于","opt.single-click-activate":"托盘图标单击激活","opt.minimize-when-foreground":"前台时点击图标最小化窗口","opt.show-icon-only-when-minimized":"仅最小化时显示托盘图标","opt.use-profile-name-as-tooltip":"用窗口配置名作提示文字","opt.show-window-handler":"显示窗口句柄","opt.shift-instead-of-ctrl":"快捷最小化用 Shift","opt.self-tray-icon":"显示 ZTrayIt 自身托盘图标","opt.run-at-startup":"开机自启","opt.group-icons":"同应用图标合并","opt.disable-quick-minimize":"禁用快速最小化","opt.window-attributes-menu":"菜单显示窗口属性","opt.status-monitor-fallback":"状态监控兜底","opt.unhookable-extra-processing":"不可挂钩窗口额外处理","opt.close-to-tray":"关闭时只放入托盘不退出应用","opt.ui-classic":"Win98 紧凑界面风格","lbl.options-section":"全局选项","lbl.language":"界面语言","lbl.log-level":"日志级别","lbl.scan-interval":"扫描间隔（毫秒）","lbl.runtime-section":"运行时","col.title":"标题","col.app":"应用","col.class":"类名","col.position":"位置","col.handler":"句柄","col.prof":"窗口配置","col.state":"状态","col.actions":"操作","st.hidden":"已隐藏","st.visible":"可见","st.temporary":"临时","btn.restore":"还原","btn.refresh":"刷新","btn.minimize-window":"最小化窗口","btn.close-window":"关闭窗口","btn.hide-window":"隐藏窗口","btn.show-icon":"显示图标","btn.hide-icon":"隐藏图标","btn.manage-window":"放入托盘","btn.config-window":"托管窗口","msg.no-active-windows":"没有活动窗口","btn.edit-profile":"托管配置","msg.no-windows":"没有托管窗口","col.shell-icon":"图标","col.shell-hidden":"隐藏","opt.shell-icons-removal":"启用多余 Shell 图标移除","lbl.shell-icons-list":"图标列表","msg.no-shell-icons":"没有托盘图标","hint.shell-icons":"勾选“隐藏”后，该托盘图标从通知区域移除（NIS_HIDDEN）。","lbl.profiles":"窗口配置列表","btn.new-profile":"新建","btn.save-profile":"保存","btn.delete-profile":"删除","btn.enabled":"启用托管","btn.show-in-tray":"放入托盘","btn.open-log-folder":"打开日志目录","btn.import-predef":"导入预定义窗口配置","btn.export-settings":"导出设置","btn.uninstall":"卸载","btn.regen-guid":"重新生成 GUID","lbl.search":"搜索","lbl.finder":"窗口拾取器","lbl.finder-hint":"勾选后点击桌面任意窗口即可在列表中高亮定位；右键行可执行操作。","col.managed":"托管","col.icon":"图标","pf-section.basic":"基本信息","pf-section.flags":"窗口配置开关","pf-section.numeric":"数值与其他","lbl.guid":"GUID","pf.name":"配置名称","pf.app-name":"进程名","pf.class-pattern":"类名","pf.title-pattern":"标题","pf.icon-path":"图标文件","btn.revert-profile":"取消修改","btn.browse-icon":"选择","btn.ok":"确定","btn.cancel":"取消","tip.pf.name":"该窗口配置的标识名称","tip.pf.app-name":"进程 exe 文件名，如 NOTEPAD.EXE；大小写不敏感","tip.pf.class-pattern":"窗口类名匹配模式，支持 * 和 ? 通配符","tip.pf.title-pattern":"窗口标题匹配模式，支持 * 和 ? 通配符","tip.pf.icon-path":"托盘图标文件（*.ico/*.exe/*.dll）；空则使用窗口自带图标","tip.pf.complexity":"复杂度过滤阈值：子窗口数达到该值才托管；0 表示不过滤","tip.pf.transparency":"启动时透明度 0（不透明）- 9（最透明），拖动滑块调整","pf.icon-path-hint":"空 = 窗口图标","pf.created-at":"创建时间","pf.window-count":"托管窗口数","pf.start-minimized":"启动时最小化","pf.set-attrs-on-start":"启动时应用窗口属性","pf.topmost":"永远置顶","pf.layered":"分层窗口","pf.transparency":"透明度（0-9）","pf.handle-sdi":"处理 SDI 应用","pf.safe-mode":"安全模式","pf.unhookable-extra":"不可挂钩额外处理","pf.compat64-bit":"64 位兼容","pf.status-monitor-fallback":"状态监控兜底","pf.only-windows-with-children":"仅有子窗口的窗口","pf.lock-settings":"锁定设置","pf.use-profile-name-as-tooltip":"用名称作提示文字","pf.complexity-enabled":"复杂度过滤","pf.complexity":"复杂度值","logs.recent":"最近日志","logs.auto-refresh":"自动刷新","lbl.min-level":"当前级别","lbl.log-file":"日志文件","msg.saved":"已保存","msg.confirm-delete":"确定删除该窗口配置？","msg.select-profile":"请选择窗口配置","msg.app-name-required":"应用名不能为空","msg.name-required":"名称不能为空","msg.load-failed":"加载失败","msg.imported":"已导入 %d 个窗口配置","msg.exported":"已导出","msg.uninstalled":"已卸载（删除配置与窗口配置库）","msg.confirm-uninstall":"卸载：删除配置文件与窗口配置库？","msg.regen-guid":"GUID 已重新生成","pf.start-maximized":"启动时最大化","pf.start-hidden":"启动时隐藏进托盘","pf.locked":"锁定","pf.dominant":"主导窗口配置","pf.hide-taskbar-always":"始终隐藏任务栏按钮","pf.use-polling":"轮询模式","pf.title-match":"标题匹配","pf.class-match":"类名匹配","pf.icon-from-profile":"使用窗口配置图标","pf.enabled":"启用托管","pf.show-in-tray":"放入托盘","pf-group.basic":"核心功能","opt-group.win-other":"窗口与其他","pf-group.startup":"启动行为","pf-group.win":"窗口属性","pf-group.match":"匹配与过滤","pf-group.other":"匹配与其他","tip.single-click-activate":"单击托管窗口的托盘图标即激活（还原）该窗口","tip.minimize-when-foreground":"窗口已在前面时，点击托盘图标将其最小化","tip.show-icon-only-when-minimized":"仅在窗口最小化时显示托盘图标","tip.use-profile-name-as-tooltip":"托盘图标提示文字使用窗口配置名称","tip.show-win-handler":"提示文字中显示窗口句柄（0x…）","tip.shift-instead-of-ctrl":"快捷最小化操作改用 Shift 代替 Ctrl","tip.self-tray-icon":"显示 ZTrayIt 自身托盘图标","tip.run-at-startup":"开机自动启动（HKCU Run 键）","tip.group-icons":"同一应用的多个窗口合并为一个托盘图标","tip.disable-quick-minimize":"禁用 Ctrl/Shift 点击快捷最小化操作","tip.window-attributes-menu":"托盘菜单显示窗口属性子菜单","tip.status-monitor-fallback":"不可挂钩的窗口回退到状态监控轮询","tip.close-to-tray":"点主窗口关闭按钮时隐藏到托盘（显示自身托盘图标），应用不退出","tip.ui-classic":"界面切换为 Win98 对话框紧凑风格","tip.unhookable-extra-processing":"对不可挂钩窗口执行额外处理","tip.shell-icons-removal":"启用多余 Shell 托盘图标移除（NIS_HIDDEN）","tip.enabled":"启用该窗口配置的托管","tip.show-in-tray":"该配置的托管窗口放入托盘","tip.start-minimized":"启动时最小化托管窗口","tip.start-maximized":"启动时最大化托管窗口","tip.start-hidden":"启动时隐藏托管窗口进托盘","tip.hide-taskbar-always":"始终隐藏任务栏按钮","tip.transparency-enabled":"启动时应用透明度","tip.set-attrs-on-start":"启动时应用窗口属性（置顶/分层等）","tip.topmost":"窗口保持永远置顶","tip.layered":"使用分层窗口样式","tip.handle-sdi":"处理 SDI 单文档应用窗口","tip.safe-mode":"安全模式：跳过高级处理","tip.unhookable-extra":"不可挂钩窗口的额外处理","tip.compat64-bit":"64 位兼容：走 64 位挂钩路径","tip.title-match":"启用标题模式匹配","tip.class-match":"启用类名模式匹配","tip.only-windows-with-children":"仅托管有子窗口的窗口","tip.complexity-enabled":"启用复杂度过滤（子窗口数阈值）","tip.dominant":"视为主导窗口（应用主窗口）","tip.lock-settings":"锁定设置：启动时忽略属性修改","tip.locked":"锁定该窗口配置本身","tip.use-polling":"轮询模式：用轮询代替事件钩子","tip.icon-from-profile":"使用配置图标文件作为托盘图标","pf.transparency-enabled":"启动时设置透明度","about.author-label":"作者","about.home-label":"主页","about.re-label":"逆向依据","about.author":"cexer@qq.com（重实现）；原版 TrayIt! 作者 Igor Nys","about.re":"TrayIt! 4.6.5.5 反编译 + 资源解析（见 docs/zh_CN/feature_traceability.md）","about.help-text":"帮助：\n1) 勾选窗口配置的\"放入系统托盘\"后，该应用的窗口自动进托盘；\n2) Ctrl(或 Shift)+点击最小化按钮 = 临时进托盘；右键最小化按钮同效；\n3) 托盘图标左键还原、右键菜单含 隐藏/关闭/放入托盘开关/编辑窗口配置；\n4) \"活动窗口\"页可用 Finder Tool 点选桌面窗口定位句柄；\n5) 选项页可导入预定义窗口配置、导出设置、切换语言（免重启）。"};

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
                        options: { uiClassic: true }, languages: ["zh-CN"],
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
