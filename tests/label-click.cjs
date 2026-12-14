/* 复选行原生 label 所有权门槛：完整应用两主题、首挂 + Riot 重挂后，
   文案真实坐标点击恰一次切换/保存；disabled 不变；空格单次 change。 */
const fs = require("fs");
const path = require("path");
let pw;
try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const ROOT = __dirname + "/..";
const XML = fs.readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"), "utf8");
const URL = "file:///" + path.join(ROOT, "bin", "ui", "index.html").replace(/\\/g, "/");

function initMock(classic) {
    return {
        classic, xml: XML,
    };
}

const INIT = ({ classic, xml }) => {
    const strings = {};
    new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
    window.__calls = [];
    window.__changes = 0;
    window.native = {
        callNative(raw) {
            const q = JSON.parse(raw);
            window.__calls.push(q);
            if (q.name === "getBootstrap") return JSON.stringify({ version: "t", strings, options: { uiClassic: classic, singleClickActivate: false }, languages: ["zh-CN"], logLevels: ["INFO"], logLevel: "INFO", scanIntervalMs: 3000, uiPrefs: {} });
            if (q.name === "getWindowState") return JSON.stringify({ maximized: false });
            if (q.name === "getProfiles") return JSON.stringify({ profiles: [] });
            if (q.name === "getManagedWindows") return JSON.stringify({ windows: [] });
            if (q.name === "getActiveWindows") return JSON.stringify({ windows: [] });
            if (q.name === "getShellIcons") return JSON.stringify({ enabled: true, icons: [] });
            if (q.name === "getLogs") return JSON.stringify({ text: "", minLevel: "INFO", logFilePath: "" });
            return JSON.stringify({ ok: true });
        },
    };
};

function attachChange(page) {
    return page.evaluate(() => {
        window.__changes = 0;
        const c = document.querySelector('#option-checks input[opt="singleClickActivate"]');
        if (!c) return false;
        /* 静态 markup 重挂不换节点：监听器只挂一次，计数由 __changes 重置 */
        if (!c.__chg) { c.__chg = true; c.addEventListener("change", () => { window.__changes++; }); }
        return true;
    });
}

function probe(page) {
    return page.evaluate(() => {
        const c = document.querySelector('#option-checks input[opt="singleClickActivate"]');
        const label = c.closest("label") || (c.closest("zui-check") || c).querySelector("label");
        const row = (label && label.parentElement) || c;
        const text = label ? label.querySelector("span") : row.querySelector("zui-opttext");
        const r = text.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return {
            checked: c.checked,
            labelContainsInput: !!label && label.contains(c),
            children: Array.prototype.map.call(row.children, e => e.tagName),
            x: r.x + r.width / 2, y: r.y + r.height / 2,
            rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
            topEl: top ? top.tagName + "." + String(top.className || "").slice(0, 20) : null,
        };
    });
}

function after(page) {
    return page.evaluate(() => ({
        checked: document.querySelector('#option-checks input[opt="singleClickActivate"]').checked,
        changes: window.__changes,
        requests: window.__calls.filter(q => q.name === "setOptions").length,
    }));
}

async function runTheme(browser, classic, name) {
    const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
    await page.addInitScript(INIT, initMock(classic));
    await page.goto(URL);
    await page.evaluate(() => window.onNativeReady());
    await page.waitForTimeout(400);
    const fails = [];
    const ok = (cond, msg) => { if (!cond) fails.push(msg); };

    await attachChange(page);
    let st = await probe(page);
    ok(st.labelContainsInput, name + ": first-mount label does not contain input");
    ok(st.children.join(",") === "LABEL", name + ": first-mount checkrow children unexpected: " + st.children.join(","));

    st = await probe(page); /* 声明布局收敛后再取坐标 */

    await page.mouse.click(st.x, st.y);
    await page.waitForTimeout(120);
    let af = await after(page);
    ok(af.checked === true, name + ": text click did not check " + JSON.stringify(st));
    ok(af.changes === 1, name + ": text click changes=" + af.changes);
    ok(af.requests === 1, name + ": text click setOptions=" + af.requests);

    st = await probe(page); /* 声明布局收敛后再取坐标 */

    await page.mouse.click(st.x, st.y);
    await page.waitForTimeout(120);
    af = await after(page);
    ok(af.checked === false, name + ": second text click did not uncheck");
    ok(af.changes === 2, name + ": second text click changes=" + af.changes);
    ok(af.requests === 2, name + ": second text click setOptions=" + af.requests);

    /* disabled：文案点击不切换、不 change */
    await page.evaluate(() => { document.querySelector('#option-checks input[opt="singleClickActivate"]').disabled = true; });
    st = await probe(page);
    const chBefore = af.changes, rqBefore = af.requests;
    st = await probe(page); /* 声明布局收敛后再取坐标 */
    await page.mouse.click(st.x, st.y);
    await page.waitForTimeout(120);
    af = await after(page);
    ok(af.checked === false, name + ": disabled text click toggled");
    ok(af.changes === chBefore, name + ": disabled text click change fired");
    ok(af.requests === rqBefore, name + ": disabled text click setOptions fired");
    await page.evaluate(() => { document.querySelector('#option-checks input[opt="singleClickActivate"]').disabled = false; });

    /* 空格：单次 change */
    await page.evaluate(() => document.querySelector('#option-checks input[opt="singleClickActivate"]').focus());
    await page.keyboard.press("Space");
    await page.waitForTimeout(120);
    af = await after(page);
    ok(af.changes === chBefore + 1, name + ": space changes=" + af.changes);
    const checkedSpace = af.checked, rqSpace = af.requests;

    /* Riot 重挂后再验：状态经领域回灌，点击应恰一次反向切换/保存 */
    await page.evaluate(() => window.renderOptions());
    await page.waitForTimeout(400);
    await attachChange(page);
    st = await probe(page);
    ok(st.labelContainsInput, name + ": post-remount label does not contain input");
    ok(st.checked === checkedSpace, name + ": post-remount state not restored: " + st.checked + " vs " + checkedSpace);
    st = await probe(page); /* 声明布局收敛后再取坐标 */
    await page.mouse.click(st.x, st.y);
    await page.waitForTimeout(120);
    af = await after(page);
    ok(af.checked === !checkedSpace, name + ": post-remount text click did not toggle");
    ok(af.changes === 1, name + ": post-remount text click changes=" + af.changes);
    ok(af.requests === rqSpace + 1, name + ": post-remount text click setOptions delta=" + (af.requests - rqSpace));

    /* 静态 markup 复选行（logs 页）关联保持 */
    await page.evaluate(() => { const t = document.querySelector('.zui-tab[bind="logs"]'); (t.__inner || t).click(); });
    await page.waitForTimeout(300);
    const staticOk = await page.evaluate(() => {
        const h = document.getElementById("auto-refresh-chk");
        const c = h.querySelector("input") || h;
        const label = c.closest("label");
        return !!label && label.contains(c);
    });
    ok(staticOk, name + ": static checkrow label association lost");

    await page.close();
    return fails;
}

(async () => {
    const b = await pw.chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
    let fails = [];
    try {
        fails = fails.concat(await runTheme(b, false, "web"));
        fails = fails.concat(await runTheme(b, true, "classic"));
    } finally { await b.close(); }
    if (fails.length) { console.error(JSON.stringify(fails, null, 1)); process.exitCode = 1; }
    else console.log(JSON.stringify({ ok: true, themes: ["web", "classic"], checks: ["first-mount-association", "text-click-toggle-and-save", "disabled-invariant", "space-single-change", "riot-remount-association-and-click", "static-checkrow-association"] }));
})().catch(e => { console.error(e); process.exitCode = 1; });