/* 完整应用首次挂载 + 视觉结构断言（不依赖运行中的用户程序，Chrome + mock native）。
   验证：五个 group 内容归入 fieldset 内部（非兄弟）、三个运行时 formfield 生成标签、
   选项页 scrollHeight 接近历史基线、零 pageerror。
   用法：node tests/app-structure.cjs */
"use strict";
const path = require("path");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const WEB = path.resolve(__dirname, "../src/ui/web");

(async () => {
    const b = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    const p = await b.newPage({ viewport: { width: 880, height: 637 } });
    const errs = [];
    p.on("pageerror", e => errs.push(String(e.message)));
    p.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR_|native object not ready/.test(m.text())) errs.push(m.text()); });
    try {
        await p.goto("file:///" + path.join(WEB, "index.html").replace(/\\/g, "/"));
        await p.evaluate(() => window.onNativeReady && window.onNativeReady());
        await p.waitForTimeout(300);
        await p.evaluate(() => { if (window.ZAPP && ZAPP.showPage) ZAPP.showPage("options"); });
        await p.waitForTimeout(500);
        const st = await p.evaluate(() => {
            const groups = [...document.querySelectorAll("#page-options zwin98-group")].map(h => ({
                label: h.getAttribute("label"),
                hostKids: [...h.children].map(x => x.tagName),
                innerKids: h.__inner ? [...h.__inner.children].map(x => x.tagName) : null,
                contentInside: h.__inner ? [...h.__inner.children].filter(x => x.tagName !== "LEGEND").length > 0 : false,
            }));
            const fields = [...document.querySelectorAll("#page-options zwin98-formfield")].map(h => ({
                label: h.getAttribute("label"), bound: !!h.__field,
                hasLabelEl: !!(h.__field && h.__field.label),
            }));
            const el = document.getElementById("page-options");
            return { groups, fields, scroll: el ? { sh: el.scrollHeight, ch: el.clientHeight } : null };
        });

        const checks = {
            /* 每个 group 的宿主只含 FIELDSET，内容进入 fieldset 内部。 */
            allGroupsHostOnlyFieldset: st.groups.every(g => g.hostKids.length === 1 && g.hostKids[0] === "FIELDSET"),
            allGroupsContentInside: st.groups.every(g => g.contentInside),
            /* 运行时三个 formfield 均绑定标签。 */
            allFieldsBound: st.fields.length >= 3 && st.fields.every(f => f.bound && f.hasLabelEl),
            /* 选项页 scrollHeight 接近历史基线 733（容差 +40），不再是散架的 1050。 */
            scrollNearBaseline: st.scroll && st.scroll.sh <= 780 && st.scroll.sh >= 600,
            noPageerror: errs.length === 0,
        };
        const pass = Object.values(checks).every(Boolean);
        console.log(JSON.stringify({ checks, st, errs: errs.slice(0, 5), pass }, null, 2));
        process.exitCode = pass ? 0 : 1;
    } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });