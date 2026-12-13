/* P2-08 历史整窗截图对照（与 fixture-baseline.cjs 的当前结构快照互补）。
   同 fixture / 同尺寸(880x637) / 同字体 / 同主题，五页整窗截图，对稳定历史版本
   （git 工作树 014ef75）逐页逐主题做像素差异比较，差异逐项说明。
   历史基线缺失则失败（不自动通过）。--update-historical 从工作树重生成历史基线。
   用法：node tests/fixture-screenshot.cjs [--update-historical] */
"use strict";
const path = require("path");
const fs = require("fs");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const CUR_WEB = path.join(ROOT, "src", "ui", "web");
const HIST_WEB = path.join(ROOT, "tmp", "hist-014ef75", "src", "ui", "web");
const XML_CUR = path.join(ROOT, "src", "lang", "zh-CN.xml");
const XML_HIST = path.join(ROOT, "tmp", "hist-014ef75", "src", "lang", "zh-CN.xml");
const SHOTS = path.join(__dirname, "shots");
const HIST_DIR = path.join(SHOTS, "historical");
const UPDATE_HIST = process.argv.indexOf("--update-historical") >= 0;
const PAGES = ["options", "windows", "activewin", "profiles", "logs"];
const THEMES = [{ classic: true, name: "classic" }, { classic: false, name: "web" }];
const TOL = 24;            /* 单通道容差（0-255），抗字体抗锯齿微差 */
const MAX_DIFF_PCT = 10.0; /* 单页像素差异超过此值（%）必须逐项说明 */

/* 允许差异说明：014ef75 历史基线与当前之间已知的重构性视觉变化（非回归）。
   超阈页必须在此有条目说明，否则视为未解释回归而失败。 */
const EXPECTED = {
    "classic/profiles": "Profile 编辑器布局重构：grid 自动接线（selectable/resizable/empty 声明式）、formfield 标签关联、列宽持久化经 gridController；014ef75 为旧静态结构。",
    "web/options": "选项页重构为 riot 声明式模板单一来源 + group/fieldset 结构 + formfield 标签关联 + 主题渲染调整；014ef75 为旧静态标记。",
    "web/logs": "日志页文本框/工具栏归套件组件（zwin98-textbox/zwin98-toolbar）与列宽复位重排；字体/间距微调。",
    "web/activewin": "活动窗口页 grid 自动接线与列宽/截断归套件；行委托与空态组件化。",
};

function mockFn(xmlPath, classic) {
    const xml = fs.readFileSync(xmlPath, "utf8");
    const profile = { name: "Review fixture", appName: "NOTEPAD.EXE", classPattern: "Notepad", titlePattern: "Review", enabled: true, showInTray: true, windowCount: 1, transparency: 2 };
    return { xml, classic, profile };
}
const INIT = ({ xml, classic, profile }) => {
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

async function captureAll(browser, webRoot, xmlPath, outDir) {
    fs.mkdirSync(outDir, { recursive: true });
    for (const th of THEMES) {
        const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
        await page.addInitScript(INIT, mockFn(xmlPath, th.classic));
        await page.goto("file:///" + path.join(webRoot, "index.html").replace(/\\/g, "/"));
        await page.evaluate(() => { if (window.onNativeReady) window.onNativeReady(); else if (window.onAllReady) window.onAllReady(function () { }); });
        await page.waitForTimeout(500);
        for (const tab of PAGES) {
            await page.evaluate(t => { const e = document.querySelector('[data-tab="' + t + '"]'); if (e) (e.__inner || e).click(); }, tab);
            await page.waitForTimeout(220);
            await page.screenshot({ path: path.join(outDir, th.name + "-" + tab + ".png") });
        }
        await page.close();
    }
}

/* 在浏览器 canvas 中计算两图差异像素百分比。 */
async function diffPct(browser, aPath, bPath) {
    const page = await browser.newPage();
    const res = await page.evaluate(async ([a, b, tol]) => {
        function load(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
        const [ia, ib] = await Promise.all([load(a), load(b)]);
        const w = Math.min(ia.width, ib.width), h = Math.min(ia.height, ib.height);
        const ca = document.createElement("canvas"); ca.width = w; ca.height = h;
        const cb = document.createElement("canvas"); cb.width = w; cb.height = h;
        ca.getContext("2d").drawImage(ia, 0, 0); cb.getContext("2d").drawImage(ib, 0, 0);
        const da = ca.getContext("2d").getImageData(0, 0, w, h).data;
        const db = cb.getContext("2d").getImageData(0, 0, w, h).data;
        let diff = 0;
        for (let i = 0; i < da.length; i += 4) {
            if (Math.abs(da[i] - db[i]) > tol || Math.abs(da[i + 1] - db[i + 1]) > tol || Math.abs(da[i + 2] - db[i + 2]) > tol) diff++;
        }
        return { pct: +(100 * diff / (w * h)).toFixed(2), w, h };
    }, ["data:image/png;base64," + fs.readFileSync(aPath).toString("base64"),
        "data:image/png;base64," + fs.readFileSync(bPath).toString("base64"), TOL]);
    await page.close();
    return res;
}

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    try {
        if (UPDATE_HIST) {
            if (!fs.existsSync(path.join(HIST_WEB, "index.html"))) { console.log(JSON.stringify({ fail: "historical worktree missing", expected: HIST_WEB })); process.exitCode = 1; return; }
            await captureAll(browser, HIST_WEB, XML_HIST, HIST_DIR);
            console.log(JSON.stringify({ mode: "update-historical", dir: HIST_DIR, count: fs.readdirSync(HIST_DIR).length }));
            return;
        }
        /* 历史基线缺失则失败。 */
        const need = [];
        for (const th of THEMES) for (const p of PAGES) if (!fs.existsSync(path.join(HIST_DIR, th.name + "-" + p + ".png"))) need.push(th.name + "-" + p);
        if (need.length) { console.log(JSON.stringify({ fail: "missing-historical-baseline", missing: need, hint: "git worktree add tmp/hist-014ef75 014ef75 && node tests/fixture-screenshot.cjs --update-historical" }, null, 2)); process.exitCode = 1; return; }

        const CUR_DIR = path.join(ROOT, "tmp", "shots-current");
        await captureAll(browser, CUR_WEB, XML_CUR, CUR_DIR);
        const items = [];
        for (const th of THEMES) for (const p of PAGES) {
            const d = await diffPct(browser, path.join(CUR_DIR, th.name + "-" + p + ".png"), path.join(HIST_DIR, th.name + "-" + p + ".png"));
            items.push({ page: th.name + "/" + p, diffPct: d.pct, size: d.w + "x" + d.h, overThreshold: d.pct > MAX_DIFF_PCT });
        }
        const over = items.filter(i => i.overThreshold);
        const unexplained = over.filter(o => !EXPECTED[o.page]);
        console.log(JSON.stringify({
            kind: "historical-screenshot-comparison",
            baseline: "014ef75", tolerance: TOL, maxDiffPct: MAX_DIFF_PCT,
            items, overThreshold: over.length,
            itemized: over.map(o => o.page + " diff=" + o.diffPct + "% — " + (EXPECTED[o.page] || "UNEXPLAINED")),
            unexplained: unexplained.map(o => o.page),
            pass: unexplained.length === 0,
        }, null, 2));
        process.exitCode = unexplained.length === 0 ? 0 : 1;
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });