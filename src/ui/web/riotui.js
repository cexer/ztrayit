/* 选项页 riot 组件定义（业务层）：声明式模板 + 生命周期/事件钩子。
   通用挂载引擎在 w98ui.js（W98.riotMount）；本文件只含选项页业务内容：
   标签源码（{state.*} 表达式、each 循环、<script> export default）与
   与 app.js 的桥接钩子（__onRiotOptionsMount / onRiotOption）。 */
(function () {
    var NAME = "ztray-options";
    if (!window.W98 || !window.W98.riotMount || !window.riot) {
        window.RIOTUI = false;
        return;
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

    window.riotui = {
        show: function (T, groups, o) {
            var host = document.getElementById("page-options");
            if (!host) return;
            window.W98.riotMount(NAME, tagSource(), host, { groups: groups, opts: o, L: T });
        }
    };
    window.RIOTUI = true;
})();