/* 基于 Riot 的声明式 UI（试点：选项页）
    riot 10 UMD 不会自动注册 in-DOM 标签：这里用 compileFromString 把
   <ztray-options> 标签源码（模板 + <script> export default）编译注册，
   再 mount 到 #page-options 下的新元素。模板保留 {state.*} / each 声明式表达式。
   视觉与控件规格仍在 w98ui.css / w98ui.js；vendor：vendor/riot.js。 */
(function () {
    var R = window.riot;
    if (!R || !R.component || !R.mount || !R.compileFromString || !R.inject) {
        window.RIOTUI = false;
        return;
    }
    var NAME = "ztray-options";
    var mounted = false;

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function tagSource() {
        return '<' + NAME + '>'
            + '<script>export default {'
            + 'onBeforeMount(props) {'
            + '  this.state = { groups: props.groups, opts: props.opts, L: props.L };'
            + '},'
            + 'onMounted() {'
            + '  if (window.__onRiotOptionsMount) window.__onRiotOptionsMount();'
            + '},'
            + 'onCheck(e) {'
            + '  if (window.onRiotOption) window.onRiotOption(e.target.getAttribute("data-opt"), e.target.checked);'
            + '}'
            + '}</script>'
            + '<fieldset>'
            + '<legend>{state.L("lbl.optionsSection")}</legend>'
            + '<div id="optChecks">'
            + '<fieldset class="w98-group flag-group" each={g in state.groups}>'
            + '<legend>{state.L(g.label)}</legend>'
            + '<div class="opt-grid">'
            + '<label class="inline" title={state.L("tip." + k)} each={k in g.keys}>'
            + '<input type="checkbox" class="w98-check" data-opt={k} checked={state.opts[k]} onchange={onCheck} />'
            + '<span class="opt-text">{state.L("opt." + k)}</span>'
            + '</label>'
            + '</div>'
            + '</fieldset>'
            + '</div>'
            + '</fieldset>'
            + '<fieldset class="w98-group">'
            + '<legend>{state.L("lbl.runtimeSection")}</legend>'
            + '<div class="form-grid">'
            + '<label>{state.L("lbl.language")}</label>'
            + '<select id="languageSelect" class="w98-field"></select>'
            + '<label>{state.L("lbl.logLevel")}</label>'
            + '<select id="logLevelSelect" class="w98-field"></select>'
            + '<label>{state.L("lbl.scanInterval")}</label>'
            + '<input type="number" id="scanInterval" class="w98-field" min="500" max="60000" step="500" />'
            + '</div>'
            + '<div class="toolbar">'
            + '<button id="btnImportPredef" class="w98-btn"><span>{state.L("btn.importPredef")}</span></button>'
            + '<button id="btnExportSettings" class="w98-btn"><span>{state.L("btn.exportSettings")}</span></button>'
            + '<button id="btnUninstall" class="w98-btn"><span>{state.L("btn.uninstall")}</span></button>'
            + '</div>'
            + '</fieldset>'
            + '<fieldset id="aboutSection" class="w98-group">'
            + '<legend>{state.L("tab.about")}</legend>'
            + '<div class="form-row"><label>ZTrayIt</label><span id="aboutVersion">-</span></div>'
            + '<div class="form-row"><label>{state.L("about.authorLabel")}</label><span>{state.L("about.author")}</span></div>'
            + '<div class="form-row"><label>{state.L("about.homeLabel")}</label><a id="aboutRepoLink" class="mono" href="https://github.com/cexer/ztrayit">https://github.com/cexer/ztrayit</a></div>'
            + '<div class="form-row"><label>{state.L("about.reLabel")}</label><span>{state.L("about.re")}</span></div>'
            + '<pre id="aboutHelp" class="log-text w98-sunken">{state.L("about.helpText")}</pre>'
            + '</fieldset>'
            + '</' + NAME + '>';
    }

    function mountTo(host, T, groups, o) {
        var old = host.children[0];
        if (old) host.removeChild(old);
        var el = document.createElement(NAME);
        host.appendChild(el);
        try {
            if (mounted) { try { R.unregister(NAME); } catch (e0) { mounted = false; } }
            var res = R.compileFromString(tagSource());
            var done = function (r) {
                try {
                    R.inject(r.code, NAME);
                    mounted = true;
                    R.mount(el, { groups: groups, opts: o, L: T });
                    window.__riotDbg2 = "mounted kids=" + el.childElementCount
                        + " html=" + el.innerHTML.substring(0, 70);
                } catch (e2) {
                    window.__riotErr = (window.__riotErr || "") + " inject/mount:" + e2.message;
                    window.__riotDbg2 = "mountfail " + el.innerHTML.substring(0, 70);
                }
            };
            if (res && typeof res.then === "function") {
                res.then(done, function (e1) {
                    window.__riotErr = (window.__riotErr || "") + " compile:" + e1.message;
                });
            } else {
                done(res);
            }
        } catch (e1) {
            window.__riotErr = (window.__riotErr || "") + " outer:" + e1.message;
        }
    }

    function show(T, groups, o) {
        var host = document.getElementById("page-options");
        if (!host) return;
        mountTo(host, T, groups, o);
    }

    window.riotui = { show: show };
    window.RIOTUI = true;
})();