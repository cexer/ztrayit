/* 生命周期契约测试（真实 DOM 搬动/重挂，不用私有 __dispose 凑数）：
   1) 连接前设值回放；2) focus 不递归；
   3) 同文档 reparent 保持内容/控件状态/文案（input value、button 文本）；
   4) 临时 detached 后公共接口读写不抛错且保留最新值；
   5) group 移除再挂回，内部子节点不丢失；
   6) grid 控制器重挂后单次触发（旧回调被释放，不残留双触发）；
   7) 真正脱离文档时 observer/监听被回收，重挂后重连且不重复接线。
   用法：node tests/lifecycle.cjs */
"use strict";
const path = require("path");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const KIT = path.resolve(__dirname, "../src/ui/web/zwin98ui.js");

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
    const errs = [];
    page.on("pageerror", e => errs.push(String(e.message)));
    await page.setContent('<body><div id="a"></div><div id="b"></div></body>');
    await page.addScriptTag({ path: KIT });
    const r = await page.evaluate(async () => {
        const tick = (ms) => new Promise(res => setTimeout(res, ms || 40));
        const a = document.getElementById("a"), b = document.getElementById("b");
        const out = {};

        /* 1. 连接前设值回放 */
        const pre = document.createElement("zwin98-input");
        pre.value = "before-connect";
        a.appendChild(pre);
        out.preConnectValue = pre.value;

        /* 2. focus 不递归（新建未连接 + 已连接） */
        const lb = document.createElement("zwin98-listbox");
        try { lb.focus(); out.focusFresh = "ok"; } catch (e) { out.focusFresh = e.name; }
        const fi = document.createElement("zwin98-input"); a.appendChild(fi);
        try { fi.focus(); out.focusConnected = "ok"; } catch (e) { out.focusConnected = e.name; }

        /* 3. 同文档 reparent：移动后保持 value 与按钮文案 */
        const input = document.createElement("zwin98-input");
        input.setAttribute("value", "initial"); a.appendChild(input);
        input.value = "user-edited";
        const btn = document.createElement("zwin98-button"); btn.textContent = "Save"; a.appendChild(btn);
        await tick();
        b.appendChild(input); b.appendChild(btn);
        await tick();
        out.moveValue = input.value;
        out.moveLabel = btn.textContent;

        /* 4. 临时 detached：公共接口读写不抛错且保留最新值 */
        input.remove();
        try { out.detachedGet = input.value; } catch (e) { out.detachedGet = "THROW:" + e.message; }
        try { input.value = "detached-edit"; out.detachedSet = "ok"; } catch (e) { out.detachedSet = "THROW:" + e.message; }
        out.detachedValue = input.value;
        a.appendChild(input); await tick();
        out.reconnectedValue = input.value;

        /* 5. group 移除再挂回，内部子节点不丢失 */
        const group = document.createElement("zwin98-group");
        group.innerHTML = '<zwin98-input id="inside"></zwin98-input>';
        a.appendChild(group); await tick();
        const childBefore = !!group.querySelector("#inside");
        group.remove(); a.appendChild(group); await tick();
        const childAfter = !!group.querySelector("#inside");
        out.groupRemount = { childBefore, childAfter };

        /* 6. grid 控制器重挂后单次触发 */
        const grid = document.createElement("zwin98-grid");
        grid.setAttribute("selectable", "");
        grid.innerHTML = '<table><tbody><tr><td>row</td></tr></tbody></table>';
        a.appendChild(grid); await tick();
        let oldCalls = 0, newCalls = 0;
        ZW98UI.gridController(grid).onRowSelect = () => oldCalls++;
        grid.remove(); a.appendChild(grid); await tick();
        ZW98UI.gridController(grid).onRowSelect = () => newCalls++;
        grid.querySelector("tr").click(); await tick();
        out.gridCallbacks = { oldCalls, newCalls };

        /* 7. 真正脱离文档→observer/监听回收；重挂→重连且不重复接线 */
        const g2 = document.createElement("zwin98-grid");
        g2.setAttribute("selectable", "");
        g2.innerHTML = '<table><tbody><tr><td>x</td></tr></tbody></table>';
        b.appendChild(g2); await tick();
        let beforeDetach = 0, afterRewire = 0;
        ZW98UI.gridController(g2).onRowSelect = () => beforeDetach++;
        g2.remove();
        await tick(80);                                   /* 让延迟 GC 触发 __release */
        out.releasedAfterDetach = !!g2.__released;
        b.appendChild(g2); await tick();                   /* 重挂触发 __rewire */
        out.rewired = !g2.__released;
        ZW98UI.gridController(g2).onRowSelect = () => afterRewire++;
        g2.querySelector("tr").click(); await tick();
        out.singleFireAfterRewire = afterRewire;          /* 重挂后一次点击只触发一次 */
        return out;
    });

    const checks = {
        preConnectValue: r.preConnectValue === "before-connect",
        focusFresh: r.focusFresh === "ok",
        focusConnected: r.focusConnected === "ok",
        movePreservesValue: r.moveValue === "user-edited",
        movePreservesLabel: r.moveLabel === "Save",
        detachedGetNoThrow: r.detachedGet === "user-edited",
        detachedSetNoThrow: r.detachedSet === "ok",
        detachedPreservesLatest: r.detachedValue === "detached-edit",
        reconnectedPreserves: r.reconnectedValue === "detached-edit",
        groupChildBefore: r.groupRemount.childBefore === true,
        groupChildAfter: r.groupRemount.childAfter === true,
        gridSingleFireAfterRemount: r.gridCallbacks.oldCalls === 0 && r.gridCallbacks.newCalls === 1,
        trueDetachReleases: r.releasedAfterDetach === true,
        reconnectRewires: r.rewired === true,
        singleFireAfterRewire: r.singleFireAfterRewire === 1,
        noPageerror: errs.length === 0,
    };
    const pass = Object.values(checks).every(Boolean);
    console.log(JSON.stringify({ checks, r, errs: errs.slice(0, 5), pass }, null, 2));
    await browser.close();
    process.exit(pass ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });