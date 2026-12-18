/* 领域接口测试（不提供 DOM/UI 全局函数）：直接以普通数据调用领域接口，
   验证原生请求 payload/次数与状态结果，防止仅将 DOM 藏在委托函数后面。
   启动后移除 window.render*、readProfileForm、showConfirmMsg、fillProfileForm 等 UI 全局，
   再调用领域 API，断言仍正常（app 不反向依赖 UI 全局）。 */
"use strict";
const path = require("path");
const fs = require("fs");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const XML = fs.readFileSync(path.join(ROOT, "src", "lang", "zh_CN.xml"), "utf8");
const results = [];
function push(name, pass, extra) { results.push({ probe: name, pass: !!pass, extra: extra || null }); }

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files"] });
    try {
        const page = await browser.newPage({ viewport: { width: 880, height: 660 } });
        const errs = [];
        page.on("pageerror", e => errs.push(String(e.message)));
        await page.addInitScript(({ xml }) => {
            const strings = {};
            new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
            window.__calls = [];
            window.__store = { profiles: [{ name: "Seed", appName: "A.EXE", classPattern: "", titlePattern: "", enabled: true, showInTray: true, windowCount: 0, transparency: 2 }] };
            window.wkeCallNative = (name,json) => window.native.callNative(JSON.stringify({name,args:JSON.parse(json)}));
            window.native = {
                callNative(raw) {
                    const q = JSON.parse(raw); window.__calls.push(q); let r = { ok: true };
                    switch (q.name) {
                        case "getBootstrap": r = { version: "t", strings, language: "zh_CN", languages: [], logLevels: ["INFO"], logLevel: "INFO", scanIntervalMs: 3000, themes: ["default"], options: { uiTheme: "default" }, uiPrefs: {} }; break;
                        case "getProfiles": r = { profiles: window.__store.profiles }; break;
                        case "getManagedWindows": r = { windows: [] }; break;
                        case "getActiveWindows": r = { windows: [] }; break;
                        case "getShellIcons": r = { enabled: true, icons: [] }; break;
                        case "getWindowState": r = { maximized: false }; break;
                        case "getLogs": r = { text: "", minLevel: "INFO", logFilePath: "" }; break;
                        case "saveProfile": { const p = q.args.profile; const i = window.__store.profiles.findIndex(x => x.name === (q.args.origName || p.name)); if (i >= 0) window.__store.profiles[i] = p; else window.__store.profiles.push(p); r = { ok: true }; } break;
                        case "deleteProfile": { window.__store.profiles = window.__store.profiles.filter(x => x.name !== q.args.name); r = { ok: true }; } break;
                    }
                    return JSON.stringify(r);
                }
            };
        }, { xml: XML });
        // Exercise the domain without either native rendering or a page template.
        await page.goto("about:blank");
        for (const file of ["../zionjs/i18n.js", "../zionjs/native.js", "app.js"])
            await page.addScriptTag({path:path.join(ROOT, "bin", "ui", file)});
        await page.evaluate(() => {  window.zapp.initialize(); });

        /* 移除 UI 全局，证明 app 领域接口不反向依赖它们。 */
        await page.evaluate(() => {
            ["renderWindows", "renderActiveWindows", "renderProfileList", "renderRuntimeSelects", "renderShellIcons", "renderAbout",
                "readProfileForm", "fillProfileForm", "fillProfileFormFromWindow", "showConfirmMsg", "hideConfirmMsg",
                "updateEditorButtons", "syncFormSnapshot", "setStatus", "showEditor", "highlightFinderRow"].forEach(k => { try { delete window[k]; } catch (e) { } });
        });

        /* saveProfile：普通数据 → 一次 saveProfile 原生请求 + 状态更新 */
        await page.evaluate(() => { window.__calls = []; window.zapp.saveProfile({ name: "Domain fixture", appName: "NOTEPAD.EXE", classPattern: "N", titlePattern: "R", iconPath: "", iconIndex: 0, complexity: 0, transparency: 2, windowCount: 1 }); });
        await page.waitForTimeout(120);
        let sv = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "saveProfile"));
        let profs = await page.evaluate(() => window.zapp.profiles().map(p => p.name));
        push("saveProfile-plain-data", sv.length === 1 && sv[0].args.profile.name === "Domain fixture" && profs.indexOf("Domain fixture") >= 0, { sv, profs });

        /* onOptionChanged：普通数据 → setOptions 含所选值+扫描间隔 */
        await page.evaluate(() => { window.__calls = []; window.zapp.onOptionChanged({ singleClickActivate: true }, 4000); });
        await page.waitForTimeout(120);
        let opt = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "setOptions"));
        push("onOptionChanged-plain-data", opt.length === 1 && opt[0].args.options.singleClickActivate === true && opt[0].args.scanIntervalMs === 4000, opt);

        /* onLanguageChange：普通字符串 → setLanguage */
        await page.evaluate(() => { window.__calls = []; window.zapp.onLanguageChange("en_US"); });
        await page.waitForTimeout(120);
        let lang = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "setLanguage"));
        push("setLanguage-plain-string", lang.length === 1 && lang[0].args.language === "en_US", lang);

        /* deleteProfile：普通名称 → deleteProfile 原生请求 + 状态移除 */
        await page.evaluate(() => { window.__calls = []; window.zapp.deleteProfile("Domain fixture"); });
        await page.waitForTimeout(120);
        let dl = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "deleteProfile"));
        profs = await page.evaluate(() => window.zapp.profiles().map(p => p.name));
        push("deleteProfile-plain-data", dl.length === 1 && dl[0].args.name === "Domain fixture" && profs.indexOf("Domain fixture") === -1, { dl, profs });

        push("no-pageerror", errs.length === 0, errs.slice(0, 4));
        console.log(JSON.stringify(results, null, 2));
        const allPass = results.every(r => r.pass);
        results.filter(r => !r.pass).forEach(r => console.log("FAILPROBE " + r.probe + " " + JSON.stringify(r.extra)));
        process.exitCode = allPass ? 0 : 1;
        await page.close();
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });