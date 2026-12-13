/* P2-08 当前结构快照防回归（非历史像素对照；历史整窗截图对照见 fixture-screenshot.cjs）。
   显式 window.native mock 固定 fixture。采样修正：活动页真实渲染盒（非 display:contents
   宿主）、内部真实控件盒、活动页作用域 th/table、profiles 选中配置并展开编辑器、
   page.mouse 真实按下/释放产生 :active、窗口实例 setActive 焦点失焦状态、独立 errorCount=0。
   compare 模式缺基线必须失败（不自动生成后以 0 差异通过）；--update 生成/更新基线。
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
const INIT_FN = ({ xml, classic, profile }) => {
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
};

/* 活动页真实渲染盒采样（跳过 display:contents 宿主，取内部真实控件）。 */
async function capturePage(page, tab) {
    await page.evaluate(t => { const e = document.querySelector('[data-tab="' + t + '"]'); if (e) (e.__inner || e).click(); }, tab);
    await page.waitForTimeout(170);
    if (tab === "profiles") {
        /* 选中首个配置并展开编辑器（不止切页）。 */
        await page.evaluate(() => { const li = document.querySelector("#profileList li"); if (li) { const m = li.querySelector(".profile-main") || li; m.dispatchEvent(new MouseEvent("click", { bubbles: true })); } });
        await page.waitForTimeout(170);
    }
    return page.evaluate(() => {
        const act = document.querySelector(".page.active");
        const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
        const real = el => el ? (el.__inner || el.querySelector("button,input,select,textarea,nav,pre") || el) : null;
        const cs = (el, props) => { if (!el) return null; const s = getComputedStyle(el); const o = {}; props.forEach(p => o[p] = s[p]); return o; };
        const strip = document.querySelector("zwin98-tabstrip");
        const stripNav = strip ? (strip.__inner || strip.querySelector("nav")) : null;
        const th = act ? act.querySelector("thead th") : null;
        const table = act ? act.querySelector("table") : null;
        const scan = real(document.getElementById("scanInterval"));
        const closeBtn = real(document.querySelector(".zwin98-titlebtn--close"));
        const editor = document.getElementById("profileEditor");
        return {
            activePage: act ? act.id : null,
            pageBox: box(act),
            pageScroll: act ? [act.scrollHeight, act.clientHeight] : null,
            tabstripBox: box(stripNav),
            thBox: box(th), tableBox: box(table),
            scanBox: box(scan), closeBtnBox: box(closeBtn),
            editorBox: editor ? box(editor) : null,
            editorVisible: editor ? getComputedStyle(editor).display !== "none" && editor.getBoundingClientRect().height > 0 : null,
            th: cs(th, ["backgroundColor", "fontWeight", "position"]),
            table: cs(table, ["borderCollapse", "width"]),
            closeBtn: cs(closeBtn, ["backgroundColor", "borderTopWidth"]),
            scan: cs(scan, ["borderTopWidth", "backgroundColor"]),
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
            page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push(m.text()); });
            await page.addInitScript(INIT_FN, mockInit(classic));
            await page.goto("file:///" + path.join(WEB, "index.html").replace(/\\/g, "/"));
            await page.evaluate(() => window.onNativeReady && window.onNativeReady());
            await page.waitForTimeout(400);

            const perTheme = { firstLoad: {}, errorCount: errs.length };
            for (const tab of PAGES) perTheme.firstLoad[tab] = await capturePage(page, tab);

            /* 缩放后（改变视口触发 reflow）。 */
            await page.setViewportSize({ width: 1000, height: 700 });
            await page.waitForTimeout(220);
            perTheme.afterResize = {};
            for (const tab of ["options", "windows"]) perTheme.afterResize[tab] = await capturePage(page, tab);
            await page.setViewportSize({ width: 880, height: 637 });
            await page.waitForTimeout(160);

            /* 真实 page.mouse 按下/释放产生 :active（非 dispatchEvent）。 */
            await page.evaluate(() => { const e = document.querySelector('[data-tab="windows"]'); if (e) (e.__inner || e).click(); });
            await page.waitForTimeout(160);
            const btnPt = await page.evaluate(() => {
                const b = document.querySelector("#buttonRefreshWindows");
                if (!b) return null; const el = b.__inner || b; const r = el.getBoundingClientRect();
                return [r.left + r.width / 2, r.top + r.height / 2];
            });
            perTheme.pressed = {};
            if (btnPt) {
                await page.mouse.move(btnPt[0], btnPt[1]);
                await page.mouse.down();
                perTheme.pressed.duringDown = await page.evaluate(() => {
                    const b = document.querySelector("#buttonRefreshWindows"); const el = b.__inner || b;
                    return getComputedStyle(el).backgroundColor;
                });
                await page.mouse.up();
                perTheme.pressed.afterUp = await page.evaluate(() => {
                    const b = document.querySelector("#buttonRefreshWindows"); const el = b.__inner || b;
                    return getComputedStyle(el).backgroundColor;
                });
            }

            /* 窗口焦点/失焦状态（明确组件状态入口：窗口实例 setActive）。 */
            perTheme.focusState = await page.evaluate(() => {
                const inst = window.__winInst;
                const before = document.body.classList.contains("inactive");
                if (inst) inst.setActive(false);
                const afterBlur = document.body.classList.contains("inactive");
                if (inst) inst.setActive(true);
                const afterFocus = document.body.classList.contains("inactive");
                return { hasInstance: !!inst, before, afterBlur, afterFocus };
            });

            perTheme.errorCount += errs.length;
            report[theme] = perTheme;
            await page.close();
        }
    } finally { await browser.close(); }

    if (!fs.existsSync(BASE)) fs.mkdirSync(BASE, { recursive: true });
    const themes = Object.keys(report);
    /* compare 模式缺基线必须失败。 */
    const missing = themes.filter(t => !UPDATE && !fs.existsSync(path.join(BASE, t + ".json")));
    if (missing.length && !UPDATE) {
        console.log(JSON.stringify({ mode: "compare", fail: "missing-baseline", missing, hint: "run with --update to generate" }, null, 2));
        process.exitCode = 1;
        return;
    }
    let changed = [];
    for (const theme of themes) {
        const file = path.join(BASE, theme + ".json");
        if (UPDATE || !fs.existsSync(file)) {
            fs.writeFileSync(file, JSON.stringify(report[theme], null, 2), "utf8");
            changed.push(theme);
        } else {
            report[theme].__diffs = diffJson(JSON.parse(fs.readFileSync(file, "utf8")), report[theme], "");
        }
    }
    const totalDiffs = themes.reduce((n, t) => n + ((report[t].__diffs || []).length), 0);
    console.log(JSON.stringify({
        kind: "structure-snapshot-anti-regression",
        mode: UPDATE ? "update" : "compare",
        changed, totalDiffs,
        diffs: themes.reduce((acc, t) => { acc[t] = report[t].__diffs || []; return acc; }, {}),
        errorCount: themes.reduce((n, t) => n + report[t].errorCount, 0),
        report: UPDATE ? undefined : report,
    }, null, 2));
    if (!UPDATE && (totalDiffs > 0 || themes.reduce((n, t) => n + report[t].errorCount, 0) > 0)) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });

function diffJson(a, b, p) {
    const out = [];
    const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
    for (const k of keys) {
        if (k === "__diffs") continue;
        const av = a ? a[k] : undefined, bv = b ? b[k] : undefined;
        const np = p ? p + "." + k : k;
        if (av && typeof av === "object" && bv && typeof bv === "object") out.push(...diffJson(av, bv, np));
        else if (JSON.stringify(av) !== JSON.stringify(bv)) out.push(np + ": " + JSON.stringify(av) + " -> " + JSON.stringify(bv));
    }
    return out;
}