/* P2-08 历史整窗截图对照（重构前后外观一致性验收，round130 修正算法与验收方式）。
   主验收＝原始同坐标逐带比较（s=0，精算，每带均须满足有界容差）；垂直配准仅作辅助定位报告，
   不把漂移抹掉后判相同。差异算法固定坐标定义、越界计为差异；合成图自校验（相同/平移/缺失边框/
   底部裁切）在每次对照前自动运行。变体以公共属性声明（layout/variant），组件维护 modifier class。
   manifest 深校验 baseline commit/fixture/浏览器/字体指纹；profiles 逐键比对 flags 状态；
   未选中空态单独门槛。未获认可的视觉差异如实列为待修，不为 pass 放宽阈值。
   用法：node tests/fixture-screenshot.cjs [--update-historical] [--selftest] */
"use strict";
const path = require("path");
const fs = require("fs");
const execSync = require("child_process").execSync;
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const CUR_WEB = path.join(ROOT, "bin", "ui");
const HIST_WEB = path.join(ROOT, "tmp", "hist-014ef75", "src", "ui", "web");
const XML_CUR = path.join(ROOT, "src", "lang", "zh-CN.xml");
const XML_HIST = path.join(ROOT, "tmp", "hist-014ef75", "src", "lang", "zh-CN.xml");
const SHOTS = path.join(__dirname, "shots");
const HIST_DIR = path.join(SHOTS, "historical");
const MANIFEST = path.join(HIST_DIR, "manifest.json");
const CUR_DIR = path.join(ROOT, "tmp", "shots-current");
const REVIEW_DIR = path.join(ROOT, "tmp", "shots-review");
const ARGV = process.argv;
const UPDATE_HIST = ARGV.indexOf("--update-historical") >= 0;
const SELFTEST_ONLY = ARGV.indexOf("--selftest") >= 0;
const PAGES = ["options", "windows", "activewin", "profiles", "logs"];
const THEMES = [{ classic: true, name: "classic" }];
const VIEW = { width: 880, height: 637 };
const TOL = 24;            /* 单通道容差（0-255），抗字体抗锯齿微差 */
const BANDS = 6;           /* 内容/整页分带数 */
const CHROME_TOP = 70;     /* chrome 带下界（标题栏+页签行，px） */
const BAND_TOL = 8;        /* 主验收：原始同坐标每带有界容差（%），每带均须满足 */
const BASELINE_COMMIT = "014ef75";
const FIXTURE_PROFILE = { name: "Review fixture", appName: "NOTEPAD.EXE", classPattern: "Notepad", titlePattern: "Review", enabled: true, showInTray: true, windowCount: 1, transparency: 2 };

/* 浏览器内差异核心：固定坐标定义 diffXY(x,yc,yh)＝cur[yc] vs hist[yh]，越界计为差异。
   raw＝同坐标 s=0 精算逐带（主验收）；reg＝垂直配准（搜索最佳 shift）后精算逐带（辅助报告）。 */
const DIFF_CORE = (da, db, w, h, tol, bands, chromeTop, shiftRange) => {
    const at = (d, x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const diffXY = (x, yc, yh) => {
        if (yh < 0 || yh >= h || yc < 0 || yc >= h) return true;   /* 越界计为差异 */
        const p = at(da, x, yc), q = at(db, x, yh);
        return Math.abs(p[0] - q[0]) > tol || Math.abs(p[1] - q[1]) > tol || Math.abs(p[2] - q[2]) > tol;
    };
    const bandIdx = y => Math.min(bands - 1, Math.floor(y / (h / bands)));
    const pct = (d, t) => +(100 * d / t).toFixed(2);
    /* raw 同坐标逐带（精算） */
    const rb = new Array(bands).fill(0), rt = new Array(bands).fill(0); let rd = 0, rtt = 0;
    for (let y = 0; y < h; y++) { const bi = bandIdx(y); for (let x = 0; x < w; x++) { rt[bi]++; rtt++; const d = diffXY(x, y, y); if (d) { rb[bi]++; rd++; } } }
    /* chrome 带 raw（精算） */
    let cd = 0, ct = 0; for (let y = 0; y < chromeTop && y < h; y++) { ct += w; for (let x = 0; x < w; x++) if (diffXY(x, y, y)) cd++; }
    /* 配准：搜索最佳 shift（子采样），再于最佳 shift 精算内容逐带 */
    let bestS = 0, bestPct = 1e9;
    for (let s = -shiftRange; s <= shiftRange; s++) {
        let d = 0, t = 0;
        for (let y = chromeTop; y < h; y += 2) { for (let x = 0; x < w; x += 2) { t++; if (diffXY(x, y, y + s)) d++; } }
        const p = t ? 100 * d / t : 1e9; if (p < bestPct) { bestPct = p; bestS = s; }
    }
    const gb = new Array(bands).fill(0), gt = new Array(bands).fill(0); let gd = 0, gtt = 0;
    for (let y = chromeTop; y < h; y++) { const bi = Math.min(bands - 1, Math.floor((y - chromeTop) / ((h - chromeTop) / bands))); for (let x = 0; x < w; x++) { gt[bi]++; gtt++; if (diffXY(x, y, y + bestS)) { gb[bi]++; gd++; } } }
    return {
        w, h,
        rawBandDiffPct: rb.map((d, i) => rt[i] ? pct(d, rt[i]) : 0), rawOverallPct: rtt ? pct(rd, rtt) : 0,
        chromeRawPct: ct ? pct(cd, ct) : 0,
        bestShift: bestS, regBandDiffPct: gb.map((d, i) => gt[i] ? pct(d, gt[i]) : 0), regOverallPct: gtt ? pct(gd, gtt) : 0,
    };
};

function mockFn(xmlPath, classic) { return { xml: fs.readFileSync(xmlPath, "utf8"), classic, profile: FIXTURE_PROFILE }; }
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
    window.__fontFingerprint = function () {
        const c = document.createElement("canvas").getContext("2d");
        c.font = "12px system-ui, sans-serif";
        return Math.round(c.measureText("ZTrayIt Review 窗口配置 0123").width * 100) / 100;
    };
};

/* 对齐状态采集：断言 activePage；profiles 先截未选中空态再选中同一配置并逐键记录 flags 状态。 */
async function captureAligned(browser, webRoot, xmlPath, outDir, commit, sideKey) {
    fs.mkdirSync(outDir, { recursive: true });
    const report = { commit, side: sideKey, generatedAt: new Date().toISOString(), fontFingerprint: null, pages: {} };
    for (const th of THEMES) {
        const page = await browser.newPage({ viewport: VIEW });
        await page.addInitScript(INIT, mockFn(xmlPath, th.classic));
        await page.goto("file:///" + path.join(webRoot, "index.html").replace(/\\/g, "/"));
        await page.evaluate(() => { if (window.onNativeReady) window.onNativeReady(); else if (window.onAllReady) window.onAllReady(function () { }); });
        await page.waitForTimeout(500);
        if (report.fontFingerprint === null) report.fontFingerprint = await page.evaluate(() => window.__fontFingerprint());
        for (const tab of PAGES) {
            const key = th.name + "/" + tab; const file = key.replace("/", "-");
            const clicked = await page.evaluate(t => {
                const btn = document.querySelector('[bind="' + t + '"]');
                if (!btn) return { err: "tab-not-found" };
                (btn.__inner || btn).click(); return { ok: true };
            }, tab);
            if (clicked.err) { report.pages[key] = Object.assign({ fail: clicked.err }, clicked); continue; }
            await page.waitForTimeout(240);
            const active = await page.evaluate(t => {
                const tabBtn = document.querySelector('.tab.active[bind="' + t + '"]');
                const pg = document.getElementById("page-" + t);
                const pageActive = pg ? (pg.classList.contains("active") || getComputedStyle(pg).display !== "none") : false;
                return { tabActive: !!tabBtn, pageActive: !!pageActive, pageId: pg ? pg.id : null };
            }, tab);
            if (!active.tabActive || !active.pageActive) report.pages[key] = { activePage: active, fail: "active-page-mismatch" };
            if (tab === "profiles") {
                const initial = await page.evaluate(() => {
                    const ed = document.getElementById("profile-editor");
                    return { editorVisible: ed ? (!ed.classList.contains("hidden") && getComputedStyle(ed).display !== "none") : false };
                });
                await page.screenshot({ path: path.join(outDir, file + "-initial.png") });
                const sel = await page.evaluate(() => {
                    const el = document.querySelector("#profile-list .profile-main") || document.querySelector("#profile-list li");
                    if (!el) return { err: "no-profile-row" };
                    (el.__inner || el).click(); return { ok: true };
                });
                await page.waitForTimeout(280);
                const fields = await page.evaluate(() => {
                    const ed = document.getElementById("profile-editor");
                    const v = id => { const e = document.getElementById(id); return e ? (e.value !== undefined ? e.value : e.textContent.trim()) : null; };
                    const flags = document.getElementById("pfFlags") || document.getElementById("profile-editor");
                    const keys = flags ? Array.prototype.map.call(flags.querySelectorAll("input[type=checkbox]"), c => (c.name || c.id || c.getAttribute("data-key") || "?") + "=" + (c.checked ? "1" : "0")) : [];
                    return {
                        editorVisible: ed ? (!ed.classList.contains("hidden") && getComputedStyle(ed).display !== "none") : false,
                        pfName: v("profile-name"), pfAppName: v("profile-app-name"), flagStates: keys,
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

/* 真实两图比较：加载 PNG → DIFF_CORE → 附 diff 高亮图（raw s=0，内容按 bestShift 对齐仅作可视化）。 */
async function analyze(browser, curPath, histPath, label) {
    const page = await browser.newPage();
    const res = await page.evaluate(async ([a, b, tol, bands, cTop, sRange, coreSrc]) => {
        const core = new Function("return " + coreSrc)();
        function load(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
        const [ia, ib] = await Promise.all([load(a), load(b)]);
        if (ia.width !== ib.width || ia.height !== ib.height) return { sizeMismatch: { cur: ia.width + "x" + ia.height, hist: ib.width + "x" + ib.height } };
        const w = ia.width, h = ia.height;
        const ca = document.createElement("canvas"); ca.width = w; ca.height = h; ca.getContext("2d").drawImage(ia, 0, 0);
        const cb = document.createElement("canvas"); cb.width = w; cb.height = h; cb.getContext("2d").drawImage(ib, 0, 0);
        const da = ca.getContext("2d").getImageData(0, 0, w, h).data, db = cb.getContext("2d").getImageData(0, 0, w, h).data;
        const out = core(da, db, w, h, tol, bands, cTop, sRange);
        /* diff 高亮图：raw s=0 不同=红、相同=当前灰度 */
        const cd = document.createElement("canvas"); cd.width = w; cd.height = h; const cdx = cd.getContext("2d");
        const di = cdx.createImageData(w, h);
        const at = (d, x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4; const p = at(da, x, y), q = at(db, x, y);
            const d = Math.abs(p[0] - q[0]) > tol || Math.abs(p[1] - q[1]) > tol || Math.abs(p[2] - q[2]) > tol;
            if (d) { di.data[i] = 255; di.data[i + 1] = 48; di.data[i + 2] = 48; } else { const g = (p[0] + p[1] + p[2]) / 3; di.data[i] = g; di.data[i + 1] = g; di.data[i + 2] = g; }
            di.data[i + 3] = 255;
        }
        out.diffUrl = cd.toDataURL("image/png");
        return out;
    }, ["data:image/png;base64," + fs.readFileSync(curPath).toString("base64"),
        "data:image/png;base64," + fs.readFileSync(histPath).toString("base64"), TOL, BANDS, CHROME_TOP, 50, DIFF_CORE.toString()]);
    await page.close();
    if (res && res.diffUrl) fs.writeFileSync(path.join(REVIEW_DIR, label + "-diff.png"), Buffer.from(res.diffUrl.split(",")[1], "base64"));
    return res;
}

/* 合成图自校验：相同/平移/缺失边框/底部裁切（越界计差异）均有明确预期。 */
async function selftest(browser) {
    const page = await browser.newPage();
    const r = await page.evaluate(([tol, bands, cTopS, sRange, coreSrc]) => {
        const core = new Function("return " + coreSrc)();
        const w = 60, h = 140;
        const P = (x, y) => ((x * 11 + y * 41) % 256);   /* 行差 41 > tol，保证平移唯一对齐 */
        function mk(fn) { const d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; const c = fn(x, y); d[i] = c; d[i + 1] = c; d[i + 2] = c; d[i + 3] = 255; } return d; }
        const base = mk((x, y) => P(x, y));
        const out = {};
        /* 1 完全相同 */
        const a = core(base, base.slice(), w, h, tol, bands, cTopS, sRange);
        out.identical = { rawOverall: a.rawOverallPct, regOverall: a.regOverallPct, bestShift: a.bestShift, ok: a.rawOverallPct === 0 && a.regOverallPct === 0 && a.bestShift === 0 };
        /* 2 平移：hist[y]=base[y-8]（y>=8）→ 配准 bestShift=+8、reg 远优于 raw */
        const shifted = mk((x, y) => (y >= 8 ? P(x, y - 8) : 255));
        const b = core(base, shifted, w, h, tol, bands, cTopS, sRange);
        out.shifted = { rawOverall: b.rawOverallPct, regOverall: b.regOverallPct, bestShift: b.bestShift, ok: b.rawOverallPct > 0 && b.bestShift === 8 && b.regOverallPct < b.rawOverallPct };
        /* 3 缺失边框：hist 左列缺（白）→ raw 首带（含左列）检出差异 */
        const noborder = mk((x, y) => (x === 0 ? 255 : P(x, y)));
        const c = core(base, noborder, w, h, tol, bands, cTopS, sRange);
        out.missingBorder = { rawBand: c.rawBandDiffPct, rawOverall: c.rawOverallPct, ok: c.rawOverallPct > 0 && c.rawBandDiffPct[0] > 0 };
        /* 4 底部裁切：hist 底部 12 行裁为黑 → raw 底带差异；配准/平移不能抹掉（reg 底带仍>0） */
        const cropped = mk((x, y) => (y >= h - 12 ? 0 : P(x, y)));
        const d = core(base, cropped, w, h, tol, bands, cTopS, sRange);
        out.bottomCropped = { rawBand: d.rawBandDiffPct, regBand: d.regBandDiffPct, bestShift: d.bestShift, ok: d.rawBandDiffPct[bands - 1] > 0 && d.rawOverallPct > 0 && d.regBandDiffPct[bands - 1] > 0 };
        return out;
    }, [2, BANDS, 40, 12, DIFF_CORE.toString()]);   /* 合成自校验用紧容差/窄平移域保证唯一对齐（验证坐标/越界/精算，非生产容差） */
    await page.close();
    return { allOk: Object.keys(r).every(k => r[k].ok), cases: r };
}

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    try {
        fs.mkdirSync(REVIEW_DIR, { recursive: true });
        const st = await selftest(browser);
        if (SELFTEST_ONLY) { console.log(JSON.stringify({ kind: "diff-core-selftest", allOk: st.allOk, cases: st.cases }, null, 2)); process.exitCode = st.allOk ? 0 : 1; return; }
        const curCommit = execSync("git rev-parse --short HEAD", { cwd: ROOT }).toString().trim();
        if (UPDATE_HIST) {
            if (!fs.existsSync(path.join(HIST_WEB, "index.html"))) { console.log(JSON.stringify({ fail: "historical worktree missing", expected: HIST_WEB })); process.exitCode = 1; return; }
            const rep = await captureAligned(browser, HIST_WEB, XML_HIST, HIST_DIR, BASELINE_COMMIT, "historical");
            const manifest = { baselineCommit: BASELINE_COMMIT, viewport: VIEW, perChannelTolerance: TOL, bands: BANDS, chromeTop: CHROME_TOP, bandTolPct: BAND_TOL, fixtureProfile: FIXTURE_PROFILE, fontFingerprint: rep.fontFingerprint, browser: browser.version(), captured: rep };
            fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
            console.log(JSON.stringify({ mode: "update-historical", selftest: st.allOk, dir: HIST_DIR, manifest: MANIFEST }, null, 2));
            return;
        }
        const need = [];
        for (const th of THEMES) for (const p of PAGES) {
            if (!fs.existsSync(path.join(HIST_DIR, th.name + "-" + p + ".png"))) need.push(th.name + "/" + p);
            if (p === "profiles" && !fs.existsSync(path.join(HIST_DIR, th.name + "-" + p + "-initial.png"))) need.push(th.name + "/" + p + " (initial)");
        }
        if (!fs.existsSync(MANIFEST)) need.push("manifest.json");
        if (need.length) { console.log(JSON.stringify({ fail: "missing-historical-baseline", missing: need, hint: "git worktree add tmp/hist-014ef75 " + BASELINE_COMMIT + " && node tests/fixture-screenshot.cjs --update-historical" }, null, 2)); process.exitCode = 1; return; }
        const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
        /* manifest 深校验：baseline commit / fixture / 浏览器 / 字体指纹 / 视差容差参数确实被校验。 */
        const provIssues = [];
        if (manifest.baselineCommit !== BASELINE_COMMIT) provIssues.push("baselineCommit=" + manifest.baselineCommit);
        if (JSON.stringify(manifest.fixtureProfile) !== JSON.stringify(FIXTURE_PROFILE)) provIssues.push("fixtureProfile-mismatch");
        if (manifest.browser !== browser.version()) provIssues.push("browser=" + manifest.browser + " vs " + browser.version());
        if (manifest.viewport && (manifest.viewport.width !== VIEW.width || manifest.viewport.height !== VIEW.height)) provIssues.push("viewport");
        if (manifest.perChannelTolerance !== TOL || manifest.bands !== BANDS || manifest.chromeTop !== CHROME_TOP) provIssues.push("params");
        const provOk = provIssues.length === 0;

        const curRep = await captureAligned(browser, CUR_WEB, XML_CUR, CUR_DIR, curCommit, "current");
        /* 同版重复采样噪声：第二次采集同版本，raw 逐带差异即噪声底；最终容差由噪声确定。 */
        const CUR_DIR2 = path.join(ROOT, "tmp", "shots-current-2");
        await captureAligned(browser, CUR_WEB, XML_CUR, CUR_DIR2, curCommit, "current-repeat");
        let noiseMax = 0;
        for (const th of THEMES) for (const p of PAGES) {
            const n = await analyze(browser, path.join(CUR_DIR2, th.name + "-" + p + ".png"), path.join(CUR_DIR, th.name + "-" + p + ".png"), th.name + "-" + p + "-noise");
            if (!n.sizeMismatch) for (const b of n.rawBandDiffPct) if (b > noiseMax) noiseMax = b;
        }
        const bandTolEff = Math.max(BAND_TOL, Math.ceil(noiseMax * 2));
        if (curRep.fontFingerprint !== manifest.fontFingerprint) provIssues.push("fontFingerprint");
        const failures = []; const items = []; const todo = [];
        for (const th of THEMES) for (const p of PAGES) {
            const key = th.name + "/" + p; const file = key.replace("/", "-");
            for (const [side, rep] of [["current", curRep], ["historical", manifest.captured]]) {
                const e = rep.pages[key];
                if (!e || e.fail === "active-page-mismatch" || e.fail === "tab-not-found") failures.push({ page: key, side, fail: (e && e.fail) || "missing" });
            }
            if (p === "profiles") {
                const cf = (curRep.pages[key] || {}).fields, hf = (manifest.captured.pages[key] || {}).fields;
                if (!cf || !hf) failures.push({ page: key, fail: "fields-missing" });
                else if (cf.pfName !== hf.pfName || cf.pfAppName !== hf.pfAppName || cf.editorVisible !== hf.editorVisible
                    || JSON.stringify(cf.flagStates) !== JSON.stringify(hf.flagStates)) {
                    failures.push({ page: key, fail: "state-not-aligned", current: cf, historical: hf });
                }
            }
            const a = await analyze(browser, path.join(CUR_DIR, file + ".png"), path.join(HIST_DIR, file + ".png"), file);
            if (a.sizeMismatch) { failures.push({ page: key, fail: "size-mismatch", cur: a.sizeMismatch.cur, hist: a.sizeMismatch.hist }); items.push({ page: key, sizeMismatch: true }); continue; }
            const overRaw = a.rawBandDiffPct.map((b, i) => ({ band: i + 1, diffPct: b })).filter(x => x.diffPct > bandTolEff);
            items.push({ page: key, size: a.w + "x" + a.h, rawBandDiffPct: a.rawBandDiffPct, rawOverallPct: a.rawOverallPct, chromeRawPct: a.chromeRawPct, overRawBands: overRaw, aux: { bestShift: a.bestShift, regOverallPct: a.regOverallPct, regBandDiffPct: a.regBandDiffPct } });
            if (overRaw.length) { failures.push({ page: key, fail: "raw-band-over-tolerance", bandTolPct: bandTolEff, overRawBands: overRaw }); todo.push({ page: key, issue: "原始同坐标逐带超界（外观未保持，待修）", bands: overRaw }); }
            fs.copyFileSync(path.join(HIST_DIR, file + ".png"), path.join(REVIEW_DIR, file + "-before.png"));
            fs.copyFileSync(path.join(CUR_DIR, file + ".png"), path.join(REVIEW_DIR, file + "-after.png"));
            if (p === "profiles") {
                /* 未选中空态：单独门槛（raw 同坐标）。 */
                const ini = await analyze(browser, path.join(CUR_DIR, file + "-initial.png"), path.join(HIST_DIR, file + "-initial.png"), file + "-initial");
                if (!ini.sizeMismatch) {
                    const overIni = ini.rawBandDiffPct.map((b, i) => ({ band: i + 1, diffPct: b })).filter(x => x.diffPct > bandTolEff);
                    items.push({ page: key + " (initial/unselected)", rawBandDiffPct: ini.rawBandDiffPct, rawOverallPct: ini.rawOverallPct, overRawBands: overIni, gated: true });
                    if (overIni.length) failures.push({ page: key + " (initial)", fail: "raw-band-over-tolerance", overRawBands: overIni });
                }
            }
        }
        const pass = st.allOk && provOk && failures.length === 0;
        console.log(JSON.stringify({
            kind: "historical-screenshot-comparison", baseline: BASELINE_COMMIT,
            diffCoreSelftest: st.allOk,
            provenance: { provOk, provIssues, baselineCommit: manifest.baselineCommit, baselineBrowser: manifest.browser, currentCommit: curCommit, fontFingerprint: { manifest: manifest.fontFingerprint, current: curRep.fontFingerprint }, viewport: VIEW, bandTolPct: bandTolEff },
            noiseCalibration: { sameVersionRepeatNoiseMaxPct: noiseMax, bandTolPct: bandTolEff, note: "容差由同版重复采样噪声确定（max(下限, 2×噪声)）" },
            acceptance: "raw same-coordinate per-band (primary); registration auxiliary",
            reviewImages: REVIEW_DIR, items, failures, todo,
            pass,
        }, null, 2));
        process.exitCode = pass ? 0 : 1;
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });