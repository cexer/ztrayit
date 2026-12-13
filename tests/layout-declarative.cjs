/* r171 声明布局门禁：zwin98-vlayout/hlayout/tablayout 复现 duilib SetPos 语义
   （固定/百分比/剩余均分+末子取余、spacing、交叉轴拉伸、tab 选中可见）。 */
const pw = require("playwright-core");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const WEB = path.join(ROOT, "src", "ui", "web");
const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="zwin98ui.css"></head>
<body data-ui="classic">
<zwin98-vlayout id="vl" spacing="4" style="height:200px;width:400px"><div id="c0" size="30">a</div><div id="c1" size="fill">b</div><div id="c2" size="fill">c</div></zwin98-vlayout>
<zwin98-vlayout id="pc" spacing="4" style="height:200px;width:400px"><div id="p0" size="25%">x</div><div id="p1" size="fill">y</div><div id="p2" size="fill">z</div></zwin98-vlayout>
<zwin98-hlayout id="hl" style="width:300px;height:40px"><div id="h0" size="50">h</div><div id="h1" size="fill">i</div></zwin98-hlayout>
<zwin98-tablayout id="tl" style="height:60px;width:200px"><div id="t0" bind="a">A</div><div id="t1" bind="b">B</div><div id="t2" bind="c">C</div></zwin98-tablayout>
<script src="zwin98ui.js"></script>
</body></html>`;
(async () => {
    const b = await pw.chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
    const results = [];
    const push = (name, cond, detail) => { results.push({ name, pass: !!cond, detail }); };
    try {
        const p = await b.newPage({ viewport: { width: 900, height: 700 } });
        await p.route("**/index.html", r => r.fulfill({ body: PAGE, contentType: "text/html" }));
        await p.goto("file:///" + WEB.replace(/\\/g, "/") + "/index.html");
        await p.waitForTimeout(300);
        const m = await p.evaluate(() => {
            const g = id => { const r = document.getElementById(id).getBoundingClientRect(); return [Math.round(r.width * 10) / 10, Math.round(r.height * 10) / 10]; };
            const vis = id => getComputedStyle(document.getElementById(id)).display !== "none";
            return {
                vl: ["c0", "c1", "c2"].map(g),
                vlw: g("c0")[0],
                pc: ["p0", "p1", "p2"].map(g),
                hl: ["h0", "h1"].map(g),
                tl0: vis("t0"), tl1: vis("t1"), tl2: vis("t2"),
            };
        });
        push("vlayout fixed+equal-split", m.vl[0][1] === 30 && m.vl[1][1] === 81 && m.vl[2][1] === 81, m.vl);
        push("vlayout cross stretch", m.vlw === 400, m.vlw);
        push("vlayout percent base", m.pc[0][1] === 48 && m.pc[1][1] === 72 && m.pc[2][1] === 72, m.pc);
        push("hlayout fixed+split+stretch", m.hl[0][0] === 50 && m.hl[1][0] === 250 && m.hl[0][1] === 40, m.hl);
        const sel = await p.evaluate(() => {
            document.getElementById("tl").setAttribute("selected", "1");
            document.querySelectorAll("zwin98-tablayout").forEach(h => h.__select && h.__select("b"));
            const vis = id => getComputedStyle(document.getElementById(id)).display !== "none";
            const s1 = { t0: vis("t0"), t1: vis("t1"), t2: vis("t2") };
            document.dispatchEvent(new CustomEvent("zwin98-tabselect", { detail: { name: "c" } }));
            const s2 = { t0: vis("t0"), t1: vis("t1"), t2: vis("t2") };
            return { s1, s2 };
        });
        push("tablayout select visible-only", sel.s1.t0 === false && sel.s1.t1 === true && sel.s1.t2 === false, sel.s1);
        push("tablayout tabselect sync", sel.s2.t0 === false && sel.s2.t1 === false && sel.s2.t2 === true, sel.s2);
        const rs = await p.evaluate(() => {
            const vl = document.getElementById("vl");
            vl.style.height = "300px";
            return new Promise(res => setTimeout(() => {
                res(["c0", "c1", "c2"].map(id => Math.round(document.getElementById(id).getBoundingClientRect().height * 10) / 10));
            }, 250));
        });
        push("vlayout resize re-split", rs[0] === 30 && rs[1] === 131 && rs[2] === 131, rs);
    } finally { await b.close(); }
    console.log(JSON.stringify(results, null, 1));
    const all = results.every(r => r.pass);
    console.log(all ? "LAYOUT_PASS=true" : "LAYOUT_PASS=false");
    if (!all) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });