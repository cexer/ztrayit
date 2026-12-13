/* 选项页 riot 组件定义（业务层）：声明式模板 + 生命周期/事件钩子。
   通用挂载引擎在 zwin98ui.js（ZW98UI.riotMount）；本文件只含选项页业务内容：
   标签源码（{state.*} 表达式、each 循环、zwin98-* 自定义元素、<script> export default）
   与 app.js 的桥接钩子（__onRiotOptionsMount / onRiotOption）。 */
(function () {
    var NAME = "ztrayit-options";
    if (!window.ZW98UI || !window.ZW98UI.riotMount || !window.riot) {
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
            + '  setTimeout(function () {'
            + '    if (window.__onRiotOptionsMount) window.__onRiotOptionsMount();'
            + '  }, 0);'
            + '},'
            + 'onCheck(e) {'
            + '  if (window.onRiotOption) window.onRiotOption(e.target.getAttribute("data-opt"), e.target.checked);'
            + '}'
            + '}</script>'
            + '<zwin98-group>'
            + '<legend>{state.L("lbl.optionsSection")}</legend>'
            + '<div id="optChecks">'
            + '<zwin98-group class="flag-group" each={g in state.groups}>'
            + '<legend>{state.L(g.label)}</legend>'
            + '<div class="opt-grid">'
            + '<label class="inline" title={state.L("tip." + k)} each={k in g.keys}>'
            + '<zwin98-check data-opt={k} checked={state.opts[k]} onchange={onCheck} />'
            + '<span class="opt-text">{state.L("opt." + k)}</span>'
            + '</label>'
            + '</div>'
            + '</zwin98-group>'
            + '</div>'
            + '</zwin98-group>'
            + '<zwin98-group>'
            + '<legend>{state.L("lbl.runtimeSection")}</legend>'
            + '<div class="form-grid">'
            + '<label>{state.L("lbl.language")}</label>'
            + '<zwin98-select id="languageSelect"></zwin98-select>'
            + '<label>{state.L("lbl.logLevel")}</label>'
            + '<zwin98-select id="logLevelSelect"></zwin98-select>'
            + '<label>{state.L("lbl.scanInterval")}</label>'
            + '<zwin98-input type="number" id="scanInterval" min="500" max="60000" step="500"></zwin98-input>'
            + '</div>'
            + '<div class="toolbar">'
            + '<zwin98-btn id="btnImportPredef"><span>{state.L("btn.importPredef")}</span></zwin98-btn>'
            + '<zwin98-btn id="btnExportSettings"><span>{state.L("btn.exportSettings")}</span></zwin98-btn>'
            + '<zwin98-btn id="btnUninstall"><span>{state.L("btn.uninstall")}</span></zwin98-btn>'
            + '</div>'
            + '</zwin98-group>'
            + '<zwin98-group id="aboutSection">'
            + '<legend>{state.L("tab.about")}</legend>'
            + '<div class="form-row"><label>ZTrayIt</label><span id="aboutVersion">-</span></div>'
            + '<div class="form-row"><label>{state.L("about.authorLabel")}</label><span>{state.L("about.author")}</span></div>'
            + '<div class="form-row"><label>{state.L("about.homeLabel")}</label><a id="aboutRepoLink" class="mono" href="https://github.com/cexer/ztrayit">https://github.com/cexer/ztrayit</a></div>'
            + '<div class="form-row"><label>{state.L("about.reLabel")}</label><span>{state.L("about.re")}</span></div>'
            + '<zwin98-sunken id="aboutHelp" class="log-text">{state.L("about.helpText")}</zwin98-sunken>'
            + '</zwin98-group>'
            + '</' + NAME + '>';
    }

    window.ui = {
        show: function (T, groups, o) {
            var host = document.getElementById("page-options");
            if (!host) return;
            window.ZW98UI.riotMount(NAME, tagSource(), host, { groups: groups, opts: o, L: T });
        }
    };
    window.RIOTUI = true;
})();