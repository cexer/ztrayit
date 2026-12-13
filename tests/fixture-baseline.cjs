/* P2-08 固定 fixture 五页×两主题验收：对稳定历史基线逐项比较允许差异。
   显式 window.native mock（固定数据，不读取真实窗口标题等私人数据）。
   覆盖：首次加载、缩放后、焦点与按下状态。Chrome/mock 证据与真实 WebView2
   验收分开报告（本脚本只产 Chrome/mock 证据；WebView2 由应用内 probe 另报）。
   基线：tests/baseline/<theme>.json（缺失则生成并提示）。
   用法：node tests/fixture-baseline.cjs [--update] */
"use strict";
const path = require("path");
const fs = require("fs");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const WEB = path.join(ROOT, "src", "ui", "web");
const XML = path.join(ROOT, "src", "lang", "zh-CN.xml");
const BASE = path.join(__dirname, "baseline");
const UPDATE = process.argv.indexOf("--update") >= 0;
const PAGES = ["options", "windows", "activewin", "profiles", "logs"];

function mockInit(classic) {
    const xml = fs.readFileSync(XML, "utf8");
    const profile = { name: "Review fixture", appName: "NOTEPAD.EXE", classPattern: "Notepad", titlePattern: "Review", enabled: true, showInTray: true, windowCount: 1, transparency: 2 };
    return { xml, classic, profile };
}

/* 采集一页一主题的结构性指标（不含私人数据，仅几何/计算样式/计数）。 */
async function capture(page, tab) {
    await page.evaluate(t => { const e = document.querySelector('[data-tab="' + t + '"]'); if (e) (e.__inner || e).click(); }, tab);
    await page.waitForTimeout(160);
    return page.evaluate(() => {
        const act = document.querySelector(".page.active");
        const r = el => { if (!el) return null; const b = el.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
        const grab = (sel, props) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); const o = {}; props.forEach(p => o[p] = s[p]); return o; };
        return {
            activePage: act ? act.id : null,
            pageRect: r(act),
            pageScroll: act ? [act.scrollHeight, act.clientHeight] : null,
            tabstripRect: r(document.querySelector("zwin98-tabstrip")),
            gridCount: document.querySelectorAll("#" + (act ? act.id : "") + " zwin98-grid").length,
            fieldsetCount: act ? act.querySelectorAll("fieldset").length : 0,
            /* 通用控件外观（套件应拥有）：按钮/表格/输入的关键计算样式。 */
            btn: grab(".zwin98-titlebtn--close", ["backgroundColor", "borderTopWidth"]),
            th: grab("thead th", ["backgroundColor", "fontWeight", "position"]),
            input: grab("#scanInterval", ["borderTopWidth", "backgroundColor"]),
            table: grab("table", ["borderCollapse", "width"]),
        };
    });
}

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    const report = {};
    try {
        for (const classic of [true, false]) {
            const theme = classic ? "classic" : "web";
            const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
            const errs = [];
            page.on("pageerror", e => errs.push(String(e.message)));
            const init = mockInit(classic);
            await page.addInitScript(({ xml, classic, profile }) => {
                const strings = {};
                new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
                window.native = {
                    callNative(raw) {
                        const q = JSON.parse(raw); let r = { ok: true };
                        switch (q.name) {
                            case "getBootstrap": r = { version: "test", strings, language: "zh-CN", languages: [{ name: "zh-CN", displayName: "S" }, { name: "en", displayName: "English" }], logLevels: ["DEBUG", "INFO", "WARN", "ERROR"], logLevel: "INFO", scanIntervalMs: 3000, options: { uiClassic: classic }, uiPrefs: {} }; break;
                            case "getProfiles": r = { profiles: [profile] }; break;
                            case "getManagedWindows": r = { windows: [{ hwnd: 101, title: "Review window", appName: "NOTEPAD.EXE", profileName: profile.name, hidden: false }] }; break;
                            case "getActiveWindows": r = { windows: [{ hwnd: 101, title: "Review window", appName: "NOTEPAD.EXE", className: "Notepad", managed: true, profileName: profile.name, x: 1, y: 2, w: 800, h: 600, handler: "test" }] }; break;
                            case "getShellIcons": r = { enabled: true, icons: [{ iconKey: "fixture", tooltip: "Review tray", hidden: false }] }; break;
                            case "getWindowState": r = { maximized: false }; break;
                            case "getLogs": r = { text: "[INFO] Review log", minLevel: "INFO", logFilePath: "review.log" }; break;
                        }
                        return JSON.stringify(r);
                    }
                };
            }, init);
            await page.goto("file:///" + path.join(WEB, "index.html").replace(/\\/g, "/"));
            await page.evaluate(() => window.onNativeReady && window.onNativeReady());
            await page.waitForTimeout(400);

            const perTheme = { firstLoad: {}, errorCount: errs.length };
            /* 首次加载逐页采集。 */
            for (const tab of PAGES) perTheme.firstLoad[tab] = await capture(page, tab);

            /* 缩放后（改变视口触发 reflow）逐页采集关键页。 */
            await page.setViewportSize({ width: 1000, height: 700 });
            await page.waitForTimeout(200);
            perTheme.afterResize = {};
            for (const tab of ["options", "windows"]) perTheme.afterResize[tab] = await capture(page, tab);
            await page.setViewportSize({ width: 880, height: 637 });
            await page.waitForTimeout(150);

            /* 焦点与按下状态：选项页复选框聚焦/按下后的计算样式。 */
            await page.evaluate(() => { const e = document.querySelector('[data-tab="options"]'); if (e) (e.__inner || e).click(); });
            await page.waitForTimeout(150);
            perTheme.focusPressed = await page.evaluate(() => {
                const cb = document.querySelector("#optChecks input[type=checkbox]");
                const out = {};
                if (cb) {
                    cb.focus();
                    out.focused = document.activeElement === cb || (cb.__inner && document.activeElement === cb.__inner);
                    const b = document.querySelector(".zwin98-btn") || document.querySelector("button");
                    if (b) { b.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })); out.pressedBg = getComputedStyle(b.__inner || b).backgroundColor; b.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })); }
                }
                return out;
            });
            perTheme.errorCount += errs.length;
            report[theme] = perTheme;
            await page.close();
        }
    } finally { await browser.close(); }

    if (!fs.existsSync(BASE)) fs.mkdirSync(BASE, { recursive: true });
    let changed = [];
    for (const theme of Object.keys(report)) {
        const file = path.join(BASE, theme + ".json");
        if (UPDATE || !fs.existsSync(file)) {
            fs.writeFileSync(file, JSON.stringify(report[theme], null, 2), "utf8");
            changed.push(theme + (fs.existsSync(file) && !UPDATE ? "" : ""));
        } else {
            const base = JSON.parse(fs.readFileSync(file, "utf8"));
            const diffs = diffJson(base, report[theme], "");
            report[theme].__diffs = diffs;
        }
    }
    /* 逐项差异说明（允许差异白名单：几何随主题/字体微调，结构计数应一致）。 */
    const totalDiffs = Object.keys(report).reduce((n, t) => n + ((report[t].__diffs || []).length), 0);
    console.log(JSON.stringify({
        mode: UPDATE ? "update" : "compare",
        changed,
        totalDiffs,
        diffs: Object.keys(report).reduce((acc, t) => { acc[t] = report[t].__diffs || []; return acc; }, {}),
        report: UPDATE ? undefined : report,
    }, null, 2));
    if (!UPDATE && totalDiffs > 0) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });

function diffJson(a, b, p) {
    const out = [];
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) {
        const av = a ? a[k] : undefined, bv = b ? b[k] : undefined;
        const np = p ? p + "." + k : k;
        if (av && typeof av === "object" && bv && typeof bv === "object") out.push(...diffJson(av, bv, np));
        else if (JSON.stringify(av) !== JSON.stringify(bv)) out.push(np + ": " + JSON.stringify(av) + " -> " + JSON.stringify(bv));
    }
    return out;
}