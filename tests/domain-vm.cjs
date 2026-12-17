/* 真隔离领域接口测试（Node VM，无 document、无 ui.js、无 UI 全局函数）：
   加载 zi18n.js + app.js 注入 native 桩，验证普通数据 → 原生请求/状态，且启动/业务动作
   不被 UI 依赖打断（无 ReferenceError: document / applyUiStyle 等）。订阅者错误经
   window.__subErrors 断言（不静默吞掉）。 */
"use strict";
const vm = require("vm");
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const results = [];
function push(name, pass, extra) { results.push({ probe: name, pass: !!pass, extra: extra || null }); }

const calls = [];
const store = { profiles: [{ name: "Seed", appName: "A.EXE", classPattern: "", titlePattern: "", enabled: true, showInTray: true, windowCount: 0, transparency: 2 }] };
const sandbox = { console };
sandbox.window = sandbox;
sandbox.callNative = (name, args) => {
    calls.push({ name, args: args || {} });
    let r = { ok: true };
    switch (name) {
        case "getBootstrap": r = { version: "t", strings: {}, language: "zh_CN", languages: [], logLevels: ["INFO"], logLevel: "INFO", scanIntervalMs: 3000, themes: ["default"], options: { uiTheme: "default" }, uiPrefs: {} }; break;
        case "getProfiles": r = { profiles: store.profiles }; break;
        case "getManagedWindows": r = { windows: [] }; break;
        case "getActiveWindows": r = { windows: [] }; break;
        case "getShellIcons": r = { enabled: true, icons: [] }; break;
        case "getWindowState": r = { maximized: false }; break;
        case "getLogs": r = { text: "", minLevel: "INFO", logFilePath: "" }; break;
        case "saveProfile": { const p = (args || {}).profile; const i = store.profiles.findIndex(x => x.name === ((args || {}).origName || p.name)); if (i >= 0) store.profiles[i] = p; else store.profiles.push(p); } break;
        case "deleteProfile": { store.profiles = store.profiles.filter(x => x.name !== (args || {}).name); } break;
    }
    return r;
};
sandbox.defineJsCall = (name, fn) => { (sandbox.__jsCalls = sandbox.__jsCalls || {})[name] = fn; };
sandbox.onAllReady = () => { };
sandbox.setTimeout = (fn) => { try { fn(); } catch (e) { } return 0; };
sandbox.setInterval = () => 0;
sandbox.clearInterval = () => { };
vm.createContext(sandbox);
try {
    vm.runInContext(fs.readFileSync(path.join(ROOT, "bin", "zionjs", "i18n.js"), "utf8"), sandbox, { filename: "zi18n.js" });
    vm.runInContext(fs.readFileSync(path.join(ROOT, "bin", "ui", "app.js"), "utf8"), sandbox, { filename: "app.js" });
    push("vm-load-no-document", true);
} catch (e) {
    push("vm-load-no-document", false, String((e && e.message) || e));
    console.log(JSON.stringify(results, null, 2)); process.exitCode = 1; process.exit(0);
}

const z = sandbox.ZAPP;
/* 启动（无 document）：initialize 不应抛 ReferenceError */
let initErr = null;
try { z.initialize(); } catch (e) { initErr = String((e && e.message) || e); }
push("vm-initialize-no-ui-dep", initErr === null, initErr);

/* onOptionChanged 普通数据 → setOptions（不被 applyUiStyle 打断） */
calls.length = 0;
let optErr = null;
try { z.onOptionChanged({ singleClickActivate: true }, 4000); } catch (e) { optErr = String((e && e.message) || e); }
const opt = calls.filter(c => c.name === "setOptions");
push("vm-onOptionChanged-plain", optErr === null && opt.length === 1 && opt[0].args.options.singleClickActivate === true && opt[0].args.scanIntervalMs === 4000, { optErr, opt });

/* saveProfile 普通数据 → saveProfile + 状态 */
calls.length = 0;
let svErr = null;
try { z.saveProfile({ name: "VM fixture", appName: "NOTEPAD.EXE", classPattern: "N", titlePattern: "R", iconPath: "", iconIndex: 0, complexity: 0, transparency: 2, windowCount: 1 }); } catch (e) { svErr = String((e && e.message) || e); }
const sv = calls.filter(c => c.name === "saveProfile");
const names = z.profiles().map(p => p.name);
push("vm-saveProfile-plain", svErr === null && sv.length === 1 && names.indexOf("VM fixture") >= 0, { svErr, sv, names });

/* deleteProfile 普通数据 */
calls.length = 0;
let dlErr = null;
try { z.deleteProfile("VM fixture"); } catch (e) { dlErr = String((e && e.message) || e); }
const dl = calls.filter(c => c.name === "deleteProfile");
push("vm-deleteProfile-plain", dlErr === null && dl.length === 1 && z.profiles().map(p => p.name).indexOf("VM fixture") === -1, { dlErr, dl });

/* 原生页面事件入口（无 UI）：onNewProfileFromWindow/onOpenProfile 发导航意图事件，不反向调 ui switchTab。 */
const navs = [];
z.subscribe("navigate", (n) => navs.push(n));
let neErr = null;
try { (sandbox.__jsCalls || {})["onNewProfileFromWindow"] && sandbox.__jsCalls["onNewProfileFromWindow"]({ appName: "A.EXE", className: "N", title: "T" }); } catch (e) { neErr = String((e && e.message) || e); }
let oeErr = null;
try { (sandbox.__jsCalls || {})["onOpenProfile"] && sandbox.__jsCalls["onOpenProfile"]({ name: "Seed" }); } catch (e) { oeErr = String((e && e.message) || e); }
push("vm-native-events-navigate-no-ui", neErr === null && oeErr === null && navs.length >= 2 && navs.every(n => n && n.tab === "profiles"), { neErr, oeErr, navs });

/* 订阅者错误不静默：__subErrors 应为空（VM 中无订阅者） */
push("vm-no-subscriber-errors", (sandbox.__subErrors || []).length === 0, sandbox.__subErrors);

console.log(JSON.stringify(results, null, 2));
const allPass = results.every(r => r.pass);
results.filter(r => !r.pass).forEach(r => console.log("FAILPROBE " + r.probe + " " + JSON.stringify(r.extra)));
process.exitCode = allPass ? 0 : 1;