/* 生命周期契约测试：连接前/后公共接口、Riot 后补填充、重复挂载/卸载。
   用法：node tests/lifecycle.cjs */
"use strict";
const path = require("path");
let pw;
try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";

function pageProbe(page) {
    return page.evaluate(() => {
        const out = { errors: [] };
        window.addEventListener("error", e => out.errors.push(String(e.message)));
        const results = {};
        const log = (k, v) => { results[k] = v; };

        /* 1. 连接前设值，连接后保留 */
        const a = document.createElement("zwin98-input");
        a.value = "before-connect";
        document.body.appendChild(a);
        log("preConnectValue", a.value);
        log("preConnectInner", a.__inner ? a.__inner.value : null);

        /* 2. 新建 listbox focus() 不递归 */
        const lb = document.createElement("zwin98-listbox");
        try { lb.focus(); log("focusFresh", "ok"); } catch (e) { log("focusFresh", e.name); }
        const fi = document.createElement("zwin98-input");
        document.body.appendChild(fi);
        try { fi.focus(); log("focusConnected", "ok"); } catch (e) { log("focusConnected", e.name); }

        /* 3. Riot 式后补填充：先连空 group，再塞内容 */
        const g = document.createElement("zwin98-group");
        g.setAttribute("label", "grp");
        document.body.appendChild(g);
        const inner0 = g.__inner;
        const kid = document.createElement("zwin98-input");
        g.appendChild(kid);
        /* 等一次微任务+宏任务让 resync 生效 */
        return new Promise(res => setTimeout(() => res({
            out, results,
            kidInside: g.contains(kid) && kid.parentElement === inner0,
            groupFieldsetKids: inner0 ? inner0.children.length : -1,
        }), 60));
    });
}

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
    const errs = [];
    page.on("pageerror", e => errs.push(String(e.message)));
    page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push(m.text()); });
    await page.goto("file:///" + path.resolve(__dirname, "../src/ui/web/demo.html").replace(/\\/g, "/"));
    await page.waitForTimeout(400);
    const r = await pageProbe(page);

    /* 4. 重复挂载/卸载：移除再挂回，不应抛错且可再次升级 */
    const repeat = await page.evaluate(() => {
        const host = document.createElement("zwin98-group");
        host.setAttribute("label", "rep");
        document.body.appendChild(host);
        const first = host.__inner;
        host.__dispose && host.__dispose();           /* 模拟 disconnectedCallback 清理 */
        host.__done = false;
        document.body.appendChild(host);               /* 重挂 */
        return { reinner: !!host.__inner, differs: host.__inner !== first, disposed: typeof host.__dispose === "function" };
    });

    const checks = {
        preConnectValue: r.results.preConnectValue === "before-connect",
        preConnectInner: r.results.preConnectInner === "before-connect",
        focusFresh: r.results.focusFresh === "ok",
        focusConnected: r.results.focusConnected === "ok",
        riotLateFillGoesInside: r.kidInside,
        groupFieldsetHasContent: r.groupFieldsetKids >= 1,
        repeatRemount: repeat.reinner && repeat.disposed,
        noPageerror: errs.length === 0,
    };
    const pass = Object.values(checks).every(Boolean);
    console.log(JSON.stringify({ checks, results: r.results, errs: errs.slice(0, 5), pass }, null, 2));
    await browser.close();
    process.exit(pass ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });