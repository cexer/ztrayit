/* 选项/表单操作链路验收：真实完整应用，操作 → 原生请求 payload/次数 → 状态断言。
   覆盖语言、日志级别、复选框、扫描间隔、保存配置；首次挂载与 riot 重挂后都测；
   确保每次操作恰一次请求、参数为普通值（非 Event/undefined）。 */
"use strict";
const path = require("path");
const fs = require("fs");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const XML = fs.readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"), "utf8");

const results = [];
function push(name, pass, extra) { results.push({ probe: name, pass: !!pass, extra: extra || null }); }

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    try {
        for (const remount of [false, true]) {
            const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
            const errs = [];
            page.on("pageerror", e => errs.push(String(e.message)));
            await page.addInitScript(({ xml }) => {
                const strings = {};
                new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
                window.__calls = [];
                window.native = {
                    callNative(raw) {
                        const q = JSON.parse(raw); window.__calls.push(q); let r = { ok: true };
                        switch (q.name) {
                            case "getBootstrap": r = { version: "t", strings, language: "zh-CN", languages: [{ name: "zh-CN", displayName: "S" }, { name: "en", displayName: "E" }], logLevels: ["DEBUG", "INFO"], logLevel: "INFO", scanIntervalMs: 3000, options: { uiClassic: false }, uiPrefs: {} }; break;
                            case "getProfiles": r = { profiles: [{ name: "Review fixture", appName: "NOTEPAD.EXE", classPattern: "N", titlePattern: "R", enabled: true, showInTray: true, windowCount: 1, transparency: 2 }] }; break;
                            case "getManagedWindows": r = { windows: [] }; break;
                            case "getActiveWindows": r = { windows: [] }; break;
                            case "getShellIcons": r = { enabled: true, icons: [] }; break;
                            case "getWindowState": r = { maximized: false }; break;
                            case "getLogs": r = { text: "", minLevel: "INFO", logFilePath: "" }; break;
                            case "saveProfile": r = { ok: true }; break;
                            case "setOptions": r = { ok: true }; break;
                        }
                        return JSON.stringify(r);
                    }
                };
            }, { xml: XML });
            await page.goto("file:///" + path.join(ROOT, "src", "ui", "web", "index.html").replace(/\\/g, "/"));
            await page.evaluate(() => window.onNativeReady());
            await page.waitForTimeout(400);
            if (remount) { await page.evaluate(() => window.renderOptions()); await page.waitForTimeout(300); }
            const tag = remount ? "remount" : "first";

            /* 语言：恰一次 setLanguage，payload 为普通字符串 */
            await page.evaluate(() => { window.__calls = []; const s = document.getElementById("languageSelect"); s.value = "en"; s.dispatchEvent(new Event("change", { bubbles: true })); });
            await page.waitForTimeout(120);
            let lang = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "setLanguage"));
            push(tag + "-language-once-string", lang.length === 1 && typeof lang[0].args.language === "string" && lang[0].args.language === "en", lang);

            /* 日志级别：恰一次 setLogLevel，普通字符串 */
            await page.evaluate(() => { window.__calls = []; const s = document.getElementById("logLevelSelect"); s.value = "DEBUG"; s.dispatchEvent(new Event("change", { bubbles: true })); });
            await page.waitForTimeout(120);
            let lvl = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "setLogLevel"));
            push(tag + "-loglevel-once-string", lvl.length === 1 && lvl[0].args.level === "DEBUG", lvl);

            /* 复选框：恰一次 setOptions，payload 含所选键 true */
            await page.evaluate(() => { window.__calls = []; const c = document.querySelector("#optChecks input[data-opt]"); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); });
            await page.waitForTimeout(120);
            let opt = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "setOptions"));
            const firstKey = await page.evaluate(() => (document.querySelector("#optChecks input[data-opt]") || {}).getAttribute && document.querySelector("#optChecks input[data-opt]").getAttribute("data-opt"));
            push(tag + "-checkbox-once-value", opt.length === 1 && opt[0].args.options && opt[0].args.options[firstKey] === true, { count: opt.length, key: firstKey, args: opt[0] && opt[0].args });

            /* riot 选项路径：勾选 DOM 复选框（触发 onRiotOption）→ setOptions 含所选值 */
            await page.evaluate(() => {
                window.__calls = [];
                const c = document.querySelector('#optChecks input[data-opt="singleClickActivate"]');
                if (c) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); }
                else window.onRiotOption("singleClickActivate", true);
            });
            await page.waitForTimeout(120);
            let riotOpt = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "setOptions"));
            push(tag + "-riot-option-value", riotOpt.length >= 1 && riotOpt.some(q => q.args.options && q.args.options.singleClickActivate === true), riotOpt);

            /* 扫描间隔：setOptions 带 scanIntervalMs */
            await page.evaluate(() => { window.__calls = []; const s = document.getElementById("scanInterval"); s.value = "5000"; s.dispatchEvent(new Event("change", { bubbles: true })); });
            await page.waitForTimeout(120);
            let si = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "setOptions" && q.args.scanIntervalMs !== undefined));
            push(tag + "-scaninterval-value", si.length === 1 && si[0].args.scanIntervalMs === 5000, si);

            /* 保存配置：恰一次 saveProfile，payload 为普通表单数据 */
            await page.evaluate(() => { window.__calls = []; document.getElementById("pfName").value = "Review fixture"; document.getElementById("pfAppName").value = "NOTEPAD.EXE"; document.getElementById("buttonSaveProfile").click(); });
            await page.waitForTimeout(150);
            let sv = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "saveProfile"));
            push(tag + "-saveprofile-plain-data", sv.length === 1 && sv[0].args.profile && sv[0].args.profile.name === "Review fixture", sv);

            /* 主题同步两方向（真实 checkbox→模型→主题）+ 订阅者在事件中读到新状态（发布顺序）。 */
            await page.evaluate(() => {
                window.__themeReads = [];
                window.ZAPP.subscribe("theme", function () {
                    var b = window.ZAPP.boot();
                    window.__themeReads.push(!!(b && b.options && b.options.uiClassic));
                });
            });
            const themeState = () => page.evaluate(() => {
                const c = document.querySelector('#optChecks input[data-opt="uiClassic"]');
                const b = window.ZAPP.boot();
                return {
                    checked: c ? c.checked : null,
                    model: !!(b && b.options && b.options.uiClassic),
                    theme: document.body.getAttribute("data-ui"),
                    reads: (window.__themeReads || []).slice(),
                };
            });
            const t0 = await themeState();
            await page.evaluate(() => { const c = document.querySelector('#optChecks input[data-opt="uiClassic"]'); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); });
            await page.waitForTimeout(150);
            const t1 = await themeState();
            await page.evaluate(() => { const c = document.querySelector('#optChecks input[data-opt="uiClassic"]'); c.checked = false; c.dispatchEvent(new Event("change", { bubbles: true })); });
            await page.waitForTimeout(150);
            const t2 = await themeState();
            push(tag + "-theme-sync-two-direction",
                t0.checked === false && t0.model === false && t0.theme === "web" &&
                t1.checked === true && t1.model === true && t1.theme === "classic" &&
                t2.checked === false && t2.model === false && t2.theme === "web",
                { t0, t1, t2 });
            push(tag + "-theme-subscriber-reads-new-state",
                t1.reads.length >= 1 && t1.reads[t1.reads.length - 1] === true &&
                t2.reads.length >= 2 && t2.reads[t2.reads.length - 1] === false,
                { t1reads: t1.reads, t2reads: t2.reads });

            push(tag + "-no-pageerror", errs.length === 0, errs.slice(0, 4));
            await page.close();
        }
        console.log(JSON.stringify(results, null, 2));
        const allPass = results.every(r => r.pass);
        results.filter(r => !r.pass).forEach(r => console.log("FAILPROBE " + r.probe + " " + JSON.stringify(r.extra)));
        process.exitCode = allPass ? 0 : 1;
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });