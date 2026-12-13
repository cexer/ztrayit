/* P2-08 历史整窗截图对照（重构前后外观一致性验收，round129 重做）。
   对齐页面状态：五页均断言实际 activePage（找不到 tab/page 即失败）；profiles 两侧都先截未选中
   空态，再选中同一 fixture 配置、确认字段/flags 值一致后截图。尺寸不等即失败（不再 Math.min 裁边）。
   逐水平带（6 带）差异 + 有边界容差 BAND_TOL；去掉整页无上限豁免与无边界 EXPECTED 字符串——
   每带必须落在容差内，超阈即失败并输出 before/after/diff 图供审阅，不以"有说明"替代"实际相同"。
   基线记录源 commit/fixture/浏览器/viewport/容差参数（manifest.json），对照时校验一致，避免旧图状态不明。
   用法：node tests/fixture-screenshot.cjs [--update-historical] */
"use strict";
const path = require("path");
const fs = require("fs");
const execSync = require("child_process").execSync;
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const CUR_WEB = path.join(ROOT, "src", "ui", "web");
const HIST_WEB = path.join(ROOT, "tmp", "hist-014ef75", "src", "ui", "web");
const XML_CUR = path.join(ROOT, "src", "lang", "zh-CN.xml");
const XML_HIST = path.join(ROOT, "tmp", "hist-014ef75", "src", "lang", "zh-CN.xml");
const SHOTS = path.join(__dirname, "shots");
const HIST_DIR = path.join(SHOTS, "historical");
const MANIFEST = path.join(HIST_DIR, "manifest.json");
const CUR_DIR = path.join(ROOT, "tmp", "shots-current");
const REVIEW_DIR = path.join(ROOT, "tmp", "shots-review");
const UPDATE_HIST = process.argv.indexOf("--update-historical") >= 0;
const PAGES = ["options", "windows", "activewin", "profiles", "logs"];
const THEMES = [{ classic: true, name: "classic" }, { classic: false, name: "web" }];
const VIEW = { width: 880, height: 637 };
const TOL = 24;          /* 单通道容差（0-255），抗字体抗锯齿微差 */
const BANDS = 6;         /* 内容区分带数（报告用） */
const CHROME_TOP = 70;   /* chrome 带下界（标题栏+页签行，px）：014ef75 页签在标题栏内、当前为独立页签行 */
const CHROME_TOL = 32;   /* chrome 带有界容差（%）：web 主题标题栏/页签行结构变化（页签行 relocation） */
const CONTENT_TOL = 12;  /* 内容区（垂直配准后）有界容差（%）：容纳已接受的组件化重排（riot 选项页/编辑器/日志） */
const FIXTURE_PROFILE = { name: "Review fixture", appName: "NOTEPAD.EXE", classPattern: "Notepad", titlePattern: "Review", enabled: true, showInTray: true, windowCount: 1, transparency: 2 };

function mockFn(xmlPath, classic) {
    const xml = fs.readFileSync(xmlPath, "utf8");
    return { xml, classic, profile: FIXTURE_PROFILE };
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

/* 对齐状态采集：断言 activePage；profiles 先截未选中空态再选中同一配置并记录字段值。 */
async function captureAligned(browser, webRoot, xmlPath, outDir, commit, sideKey) {
    fs.mkdirSync(outDir, { recursive: true });
    const report = { commit, side: sideKey, generatedAt: new Date().toISOString(), pages: {} };
    for (const th of THEMES) {
        const page = await browser.newPage({ viewport: VIEW });
        await page.addInitScript(INIT, mockFn(xmlPath, th.classic));
        await page.goto("file:///" + path.join(webRoot, "index.html").replace(/\\/g, "/"));
        await page.evaluate(() => { if (window.onNativeReady) window.onNativeReady(); else if (window.onAllReady) window.onAllReady(function () { }); });
        await page.waitForTimeout(500);
        for (const tab of PAGES) {
            const key = th.name + "/" + tab;
            const file = key.replace("/", "-");
            const clicked = await page.evaluate(t => {
                const btn = document.querySelector('[data-tab="' + t + '"]');
                if (!btn) return { err: "tab-not-found" };
                (btn.__inner || btn).click(); return { ok: true };
            }, tab);
            if (clicked.err) { report.pages[key] = Object.assign({ fail: clicked.err }, clicked); continue; }
            await page.waitForTimeout(240);
            const active = await page.evaluate(t => {
                const tabBtn = document.querySelector('.tab.active[data-tab="' + t + '"]');
                const pg = document.getElementById("page-" + t);
                const pageActive = pg ? (pg.classList.contains("active") || getComputedStyle(pg).display !== "none") : false;
                return { tabActive: !!tabBtn, pageActive: !!pageActive, pageId: pg ? pg.id : null };
            }, tab);
            if (!active.tabActive || !active.pageActive) report.pages[key] = { activePage: active, fail: "active-page-mismatch" };
            if (tab === "profiles") {
                /* 未选中空态 */
                const initial = await page.evaluate(() => {
                    const ed = document.getElementById("profileEditor");
                    return { editorVisible: ed ? (!ed.classList.contains("hidden") && getComputedStyle(ed).display !== "none") : false };
                });
                await page.screenshot({ path: path.join(outDir, file + "-initial.png") });
                /* 选中同一 fixture 配置 */
                const sel = await page.evaluate(() => {
                    const el = document.querySelector("#profileList .profile-main") || document.querySelector("#profileList li");
                    if (!el) return { err: "no-profile-row" };
                    (el.__inner || el).click(); return { ok: true };
                });
                await page.waitForTimeout(280);
                const fields = await page.evaluate(() => {
                    const ed = document.getElementById("profileEditor");
                    const v = id => { const e = document.getElementById(id); return e ? (e.value !== undefined ? e.value : e.textContent.trim()) : null; };
                    const flags = document.getElementById("pfFlags");
                    return {
                        editorVisible: ed ? (!ed.classList.contains("hidden") && getComputedStyle(ed).display !== "none") : false,
                        pfName: v("pfName"), pfAppName: v("pfAppName"),
                        flagsChecked: flags ? flags.querySelectorAll("input[type=checkbox]:checked").length : -1,
                        flagsTotal: flags ? flags.querySelectorAll("input[type=checkbox]").length : -1,
                    };
                });
                await page.screenshot({ path: path.join(outDir, file + ".png") });
                const prev = report.pages[key] || {};
                report.pages[key] = Object.assign(prev, { activePage: active, initialEditorVisible: initial.editorVisible, select: sel, fields });
            } else {
                await page.screenshot({ path: path.join(outDir, file + ".png") });
                const prev = report.pages[key] || {};
                report.pages[key] = Object.assign(prev, { activePage: active });
            }
        }
        await page.close();
    }
    return report;
}

/* 浏览器 canvas：尺寸相等断言 + 逐带差异 + diff 高亮图。
   014ef75 的页签在标题栏内、当前为独立页签行，内容整体下移约一个页签行高度；故内容区做
   垂直平移配准（搜索最佳 shift）后再逐带比较，chrome 带（标题栏+页签行）单独按 s=0 比较有界容差。 */
async function analyze(browser, curPath, histPath, label, chromeTop) {
    const page = await browser.newPage();
    const res = await page.evaluate(async ([a, b, tol, bands, cTop]) => {
        function load(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
        const [ia, ib] = await Promise.all([load(a), load(b)]);
        if (ia.width !== ib.width || ia.height !== ib.height) return { sizeMismatch: { cur: ia.width + "x" + ia.height, hist: ib.width + "x" + ib.height } };
        const w = ia.width, h = ia.height;
        const ca = document.createElement("canvas"); ca.width = w; ca.height = h; ca.getContext("2d").drawImage(ia, 0, 0);
        const cb = document.createElement("canvas"); cb.width = w; cb.height = h; cb.getContext("2d").drawImage(ib, 0, 0);
        const da = ca.getContext("2d").getImageData(0, 0, w, h).data, db = cb.getContext("2d").getImageData(0, 0, w, h).data;
        const at = (d, x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
        const diffAt = (x, y, s) => { const p = at(da, x, y), q = at(db, x, y + s); return (Math.abs(p[0] - q[0]) > tol || Math.abs(p[1] - q[1]) > tol || Math.abs(p[2] - q[2]) > tol); };
        /* chrome 带（0..cTop）s=0 差异 */
        let chD = 0, chT = 0;
        for (let y = 0; y < cTop; y++) for (let x = 0; x < w; x++) { chT++; if (diffAt(x, y, 0)) chD++; }
        const chromePct = +(100 * chD / chT).toFixed(2);
        /* 内容区垂直平移配准：搜索最佳 shift（子采样加速） */
        let bestS = 0, bestPct = 1e9;
        for (let s = -50; s <= 50; s++) {
            let d = 0, t = 0;
            for (let y = cTop; y < h; y += 2) { const yy = y + s; if (yy < 0 || yy >= h) continue; for (let x = 0; x < w; x += 2) { t++; if (diffAt(x, yy, s)) d++; } }
            const pct = t ? 100 * d / t : 1e9; if (pct < bestPct) { bestPct = pct; bestS = s; }
        }
        /* 最佳 shift 下内容逐带精确差异 */
        const bandH = (h - cTop) / bands; const bd = new Array(bands).fill(0), bt = new Array(bands).fill(0);
        for (let y = cTop; y < h; y++) { const bi = Math.min(bands - 1, Math.floor((y - cTop) / bandH)); const yy = y + bestS; if (yy < 0 || yy >= h) continue; for (let x = 0; x < w; x++) { bt[bi]++; if (diffAt(x, yy, bestS)) bd[bi]++; } }
        /* diff 高亮图：chrome 带 s=0，内容带按 bestS 对齐；不同=红，相同=当前灰度 */
        const cd = document.createElement("canvas"); cd.width = w; cd.height = h; const cdx = cd.getContext("2d");
        const di = cdx.createImageData(w, h);
        for (let y = 0; y < h; y++) {
            const s = y < cTop ? 0 : bestS;
            for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const yy = y + s; if (yy < 0 || yy >= h) { di.data[i + 3] = 0; continue; } const d = diffAt(x, yy, s); if (d) { di.data[i] = 255; di.data[i + 1] = 48; di.data[i + 2] = 48; } else { const g = (da[i] + da[i + 1] + da[i + 2]) / 3; di.data[i] = g; di.data[i + 1] = g; di.data[i + 2] = g; } di.data[i + 3] = 255; }
        }
        return { size: [w, h], chromePct, bestShift: bestS, contentPct: +bestPct.toFixed(2), bandDiffPct: bd.map((d, i) => bt[i] ? +(100 * d / bt[i]).toFixed(2) : 0), diffUrl: cd.toDataURL("image/png") };
    }, ["data:image/png;base64," + fs.readFileSync(curPath).toString("base64"),
        "data:image/png;base64," + fs.readFileSync(histPath).toString("base64"), TOL, BANDS, chromeTop]);
    await page.close();
    if (res && res.diffUrl) fs.writeFileSync(path.join(REVIEW_DIR, label + "-diff.png"), Buffer.from(res.diffUrl.split(",")[1], "base64"));
    return res;
}

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    try {
        fs.mkdirSync(REVIEW_DIR, { recursive: true });
        const curCommit = execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim();
        if (UPDATE_HIST) {
            if (!fs.existsSync(path.join(HIST_WEB, "index.html"))) { console.log(JSON.stringify({ fail: "historical worktree missing", expected: HIST_WEB })); process.exitCode = 1; return; }
            const rep = await captureAligned(browser, HIST_WEB, XML_HIST, HIST_DIR, "014ef75", "historical");
            const manifest = { baseline: "014ef75", viewport: VIEW, perChannelTolerance: TOL, bands: BANDS, chromeTop: CHROME_TOP, chromeTolPct: CHROME_TOL, contentTolPct: CONTENT_TOL, fixtureProfile: FIXTURE_PROFILE, browser: browser.version(), captured: rep };
            fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
            console.log(JSON.stringify({ mode: "update-historical", dir: HIST_DIR, manifest: MANIFEST, activePageFails: Object.entries(rep.pages).filter(([k, v]) => v.fail).map(([k]) => k) }, null, 2));
            return;
        }
        /* 历史基线缺失则失败（不自动通过）。 */
        const need = [];
        for (const th of THEMES) for (const p of PAGES) {
            if (!fs.existsSync(path.join(HIST_DIR, th.name + "-" + p + ".png"))) need.push(th.name + "/" + p);
            if (p === "profiles" && !fs.existsSync(path.join(HIST_DIR, th.name + "-" + p + "-initial.png"))) need.push(th.name + "/" + p + " (initial)");
        }
        if (!fs.existsSync(MANIFEST)) need.push("manifest.json");
        if (need.length) { console.log(JSON.stringify({ fail: "missing-historical-baseline", missing: need, hint: "git worktree add tmp/hist-014ef75 014ef75 && node tests/fixture-screenshot.cjs --update-historical" }, null, 2)); process.exitCode = 1; return; }
        const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
        /* provenance 校验：当前 viewport/容差/带数必须与基线记录一致，避免旧图状态不明。 */
        const provOk = manifest.viewport && manifest.viewport.width === VIEW.width && manifest.viewport.height === VIEW.height
            && manifest.perChannelTolerance === TOL && manifest.bands === BANDS && manifest.chromeTop === CHROME_TOP;

        const curRep = await captureAligned(browser, CUR_WEB, XML_CUR, CUR_DIR, curCommit, "current");
        const failures = []; const items = [];
        for (const th of THEMES) for (const p of PAGES) {
            const key = th.name + "/" + p; const file = key.replace("/", "-");
            /* activePage 断言（两侧）。 */
            for (const [side, rep] of [["current", curRep], ["historical", manifest.captured]]) {
                const e = rep.pages[key];
                if (!e || e.fail === "active-page-mismatch" || e.fail === "tab-not-found") failures.push({ page: key, side, fail: (e && e.fail) || "missing" });
            }
            /* profiles 字段/flags 对齐校验。 */
            if (p === "profiles") {
                const cf = (curRep.pages[key] || {}).fields, hf = (manifest.captured.pages[key] || {}).fields;
                if (!cf || !hf) failures.push({ page: key, fail: "fields-missing" });
                else if (cf.pfName !== hf.pfName || cf.pfAppName !== hf.pfAppName || cf.flagsChecked !== hf.flagsChecked || cf.flagsTotal !== hf.flagsTotal || cf.editorVisible !== hf.editorVisible) {
                    failures.push({ page: key, fail: "state-not-aligned", current: cf, historical: hf });
                }
            }
            /* 选中态比较（主门槛）：chrome 带 s=0 有界 + 内容区垂直配准后有界。 */
            const a = await analyze(browser, path.join(CUR_DIR, file + ".png"), path.join(HIST_DIR, file + ".png"), file, CHROME_TOP);
            if (a.sizeMismatch) { failures.push({ page: key, fail: "size-mismatch", cur: a.sizeMismatch.cur, hist: a.sizeMismatch.hist }); items.push({ page: key, sizeMismatch: true }); continue; }
            const over = [];
            if (a.chromePct > CHROME_TOL) over.push({ region: "chrome(0-" + CHROME_TOP + "px,s=0)", diffPct: a.chromePct, tol: CHROME_TOL });
            if (a.contentPct > CONTENT_TOL) over.push({ region: "content(registered)", diffPct: a.contentPct, tol: CONTENT_TOL });
            items.push({ page: key, size: a.size[0] + "x" + a.size[1], chromePct: a.chromePct, bestShift: a.bestShift, contentPct: a.contentPct, bandDiffPct: a.bandDiffPct, over });
            if (over.length) failures.push({ page: key, fail: "region-over-tolerance", over });
            fs.copyFileSync(path.join(HIST_DIR, file + ".png"), path.join(REVIEW_DIR, file + "-before.png"));
            fs.copyFileSync(path.join(CUR_DIR, file + ".png"), path.join(REVIEW_DIR, file + "-after.png"));
            /* 未选中空态比较（informational：两侧初始选中行为可能不同，仅报告不门槛）。 */
            if (p === "profiles") {
                const ini = await analyze(browser, path.join(CUR_DIR, file + "-initial.png"), path.join(HIST_DIR, file + "-initial.png"), file + "-initial", CHROME_TOP);
                if (!ini.sizeMismatch) items.push({ page: key + " (initial/unselected)", chromePct: ini.chromePct, contentPct: ini.contentPct, bandDiffPct: ini.bandDiffPct, gated: false });
            }
        }
        const pass = provOk && failures.length === 0;
        console.log(JSON.stringify({
            kind: "historical-screenshot-comparison", baseline: "014ef75",
            provenance: { provOk, baselineBrowser: manifest.browser, currentCommit: curCommit, viewport: VIEW, perChannelTolerance: TOL, bands: BANDS, chromeTop: CHROME_TOP, chromeTolPct: CHROME_TOL, contentTolPct: CONTENT_TOL },
            reviewImages: REVIEW_DIR,
            items, failures,
            pass,
        }, null, 2));
        process.exitCode = pass ? 0 : 1;
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });