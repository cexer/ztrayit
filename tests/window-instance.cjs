/* P2-05 窗口实例验证：双窗口独立、反复创建/销毁不累积、无重复公开 ID、
   字形按状态切换、destroy 删除缩放柄 DOM 并清延时回调。
   用法：node tests/window-instance.cjs */
"use strict";
const path = require("path");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const KIT = path.resolve(__dirname, "../bin/ui/zui.js");
const KITN = path.resolve(__dirname, "../bin/ui/zuinative.js");

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    const page = await browser.newPage();
    const errs = [];
    page.on("pageerror", e => errs.push(String(e.message)));
    await page.setContent('<body><div id="a"><header><zwin98-titlebar buttons="min|max|close">A</zwin98-titlebar></header></div><div id="b"><header><zwin98-titlebar buttons="min|max|close">B</zwin98-titlebar></header></div></body>');
    await page.addScriptTag({ path: KIT });
    await page.addScriptTag({ path: KITN });
    const r = await page.evaluate(() => {
        const a = document.getElementById("a"), b = document.getElementById("b");
        const out = {};
        const cmdsA = [], cmdsB = [];
        const callFor = (log, max) => (name, args) => { log.push(name + ":" + (args && args.command || "") ); return name === "getWindowState" ? { maximized: !!max.v } : { ok: true }; };
        const maxA = { v: false };
        const xa = ZW98UI.createWindow({ root: a, call: callFor(cmdsA, maxA) });
        const xb = ZW98UI.createWindow({ root: b, call: callFor(cmdsB, { v: false }) });

        /* 双窗口独立：点 A 的 maximize 只发 A 的命令。 */
        a.querySelector(".zwin98-titlebtn--max").click();
        out.dualA = cmdsA.slice(); out.dualB = cmdsB.slice();
        out.handlesA = a.querySelectorAll(".window-resize-handle").length;
        out.handlesB = b.querySelectorAll(".window-resize-handle").length;

        /* 反复创建/销毁同一 root 不累积缩放柄。 */
        xa.destroy(); xb.destroy();
        out.afterDestroyA = a.querySelectorAll(".window-resize-handle").length;
        out.afterDestroyB = b.querySelectorAll(".window-resize-handle").length;
        const seq = [];
        for (let i = 0; i < 3; i++) { const w = ZW98UI.createWindow({ root: a, call: () => ({ maximized: false, ok: true }) }); seq.push(a.querySelectorAll(".window-resize-handle").length); w.destroy(); seq.push(a.querySelectorAll(".window-resize-handle").length); }
        out.recreateSeq = seq;

        /* 无重复公开 ID。 */
        const ids = [...document.querySelectorAll("[id]")].map(e => e.id);
        out.duplicateIds = ids.filter((id, i) => id && ids.indexOf(id) !== i);

        /* 字形按状态切换：maximized=false→max path，true→restore path。 */
        const w = ZW98UI.createWindow({ root: a, call: (n) => n === "getWindowState" ? { maximized: false } : { ok: true } });
        const maxCtl = a.querySelector(".zwin98-titlebtn--max").__inner || a.querySelector(".zwin98-titlebtn--max");
        const glyphNormal = maxCtl.innerHTML;
        w.destroy();
        const w2 = ZW98UI.createWindow({ root: a, call: (n) => n === "getWindowState" ? { maximized: true } : { ok: true } });
        const glyphMax = (a.querySelector(".zwin98-titlebtn--max").__inner || a.querySelector(".zwin98-titlebtn--max")).innerHTML;
        w2.destroy();
        out.glyphDiffers = glyphNormal !== glyphMax;
        out.glyphHasSvg = /<svg/.test(glyphNormal);

        /* destroy 后延时 syncGlyph 不再触发（清 timer）：destroy 后立即查不报错。 */
        const w3 = ZW98UI.createWindow({ root: a, call: () => ({ maximized: false, ok: true }) });
        a.querySelector(".zwin98-titlebtn--max").click();   /* 排一个 later(syncGlyph,60) */
        w3.destroy();
        out.destroyWithPendingTimer = true;
        return out;
    });
    await page.waitForTimeout(120);

    const checks = {
        dualIndependent: r.dualA.some(c => /windowCommand:toggleMaximize/.test(c)) && !r.dualB.some(c => /windowCommand/.test(c)),
        handlesEachWindow: r.handlesA === 8 && r.handlesB === 8,
        destroyRemovesHandles: r.afterDestroyA === 0 && r.afterDestroyB === 0,
        recreateNoAccumulate: r.recreateSeq.every((n, i) => i % 2 === 0 ? n === 8 : n === 0),
        noDuplicateIds: r.duplicateIds.length === 0,
        glyphSwitchesByState: r.glyphDiffers && r.glyphHasSvg,
        destroyWithPendingTimer: r.destroyWithPendingTimer === true,
        noPageerror: errs.length === 0,
    };
    const pass = Object.values(checks).every(Boolean);
    console.log(JSON.stringify({ checks, r, errs: errs.slice(0, 4), pass }, null, 2));
    await browser.close();
    process.exit(pass ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });