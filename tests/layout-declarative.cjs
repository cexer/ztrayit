/* r171 声明布局门禁：zui-vlayout/hlayout/tablayout 复现 duilib SetPos 语义
   （固定/百分比/剩余均分+末子取余、spacing、交叉轴拉伸、tab 选中可见）。 */
const pw = require("playwright-core");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const WEB = path.join(ROOT, "bin", "ui");
const PAGE = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="zlibs/zui.css">
    <link rel="stylesheet" href="zlibs/zuidefault.css">
    <link rel="stylesheet" href="zlibs/zui98.css"></head>
<body data-ui="classic"> <!-- theme-neutral layout fixture: theme CSS intentionally inactive; app-state (ui=classic) covered by app-structure -->
<zui-vlayout id="vl" spacing="4" style="height:200px;width:400px"><div id="c0" size="30">a</div><div id="c1" size="fill">b</div><div id="c2" size="fill">c</div></zui-vlayout>
<zui-vlayout id="pc" spacing="4" style="height:200px;width:400px"><div id="p0" size="25%">x</div><div id="p1" size="fill">y</div><div id="p2" size="fill">z</div></zui-vlayout>
<zui-hlayout id="hl" style="width:300px;height:40px"><div id="h0" size="50">h</div><div id="h1" size="fill">i</div></zui-hlayout>
<zui-tablayout id="tl" style="height:60px;width:200px"><div id="t0" bind="a">A</div><div id="t1" bind="b">B</div><div id="t2" bind="c">C</div></zui-tablayout>
<zui-vlayout id="sv" scrollbar="auto" spacing="4" style="height:60px;width:200px"><div id="sv0" size="40">a</div><div id="sv1" size="40">b</div><div id="sv2" size="40">c</div></zui-vlayout>
<zui-vlayout id="svh" scrollbar="hide" spacing="4" style="height:60px;width:200px"><div id="svh0" size="40">a</div><div id="svh1" size="40">b</div><div id="svh2" size="40">c</div></zui-vlayout>
<zui-hlayout id="sh" scrollbar="auto" spacing="4" style="height:30px;width:120px"><div id="sh0" size="80">x</div><div id="sh1" size="80">y</div></zui-hlayout>
<script src="zlibs/zui.js"></script>
<script src="zlibs/znative.js"></script>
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
            document.querySelectorAll("zui-tablayout").forEach(h => h.__select && h.__select("b"));
            const vis = id => getComputedStyle(document.getElementById(id)).display !== "none";
            const s1 = { t0: vis("t0"), t1: vis("t1"), t2: vis("t2") };
            document.dispatchEvent(new CustomEvent("zui-tabselect", { detail: { name: "c" } }));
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

        /* r175 切页循环门禁：真实页面下 profiles 左列表与选项页复选组不得被
           父级重排的子盒几何清除打断（间歇性高度异常回归防护） */
        const XML = require("fs").readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"), "utf8");
        const p2 = await b.newPage({ viewport: { width: 880, height: 637 } });
        await p2.addInitScript(({ xml }) => {
            const strings = {};
            new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => strings[x.getAttribute("key")] = x.textContent);
            window.native = { callNative(raw) { const q = JSON.parse(raw);
                if (q.name === "getBootstrap") return JSON.stringify({ version: "t", strings, options: { uiClassic: true }, languages: [], logLevels: [], uiPrefs: {} });
                if (q.name === "getWindowState") return JSON.stringify({ maximized: false });
                return JSON.stringify({ ok: true, profiles: [{ name: "G1", appName: "NOTEPAD.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, enabled: true, showInTray: true, startMinimized: false, startMaximized: false, startHidden: false, hideTaskbarAlways: false, transparencyEnabled: false, setAttrsOnStart: false, topmost: false, layered: false, handleSdi: false, safeMode: false, unhookableExtra: false, compat64Bit: true, statusMonitorFallback: false, titleMatch: true, classMatch: true, onlyWindowsWithChildren: false, complexityEnabled: false, dominant: false, lockSettings: false, locked: false, usePolling: false, useProfileNameAsTooltip: false, iconFromProfile: false, windowCount: 1, complexity: 0, transparency: 0 }], windows: [], icons: [], enabled: true }); } };
        }, { xml: XML });
        await p2.goto("file:///" + WEB.replace(/\\/g, "/") + "/index.html");
        await p2.evaluate(() => window.onNativeReady());
        /* r184 启动收敛：不切页签，首屏布局宿主即须收敛（hlayout 两列各就各位）；
           竞态自愈轮询等待，2s 上限 */
        await p2.waitForFunction(() => {
            const hl = document.querySelector("#option-layout > zui-hlayout");
            if (!hl) return false;
            const rt = hl.children[1];
            return !!rt && !!rt.style.position;
        }, { timeout: 2000 });
        const boot = await p2.evaluate(() => {
            const hl = document.querySelector("#option-layout > zui-hlayout");
            const a = hl.children[0].getBoundingClientRect();
            const b2 = hl.children[1].getBoundingClientRect();
            return { ax: Math.round(a.x), aw: Math.round(a.width), bx: Math.round(b2.x), bw: Math.round(b2.width) };
        });
        push("boot layout converged without tab switch", boot.bx > boot.ax + boot.aw - 2 && boot.bw > 100 && boot.aw > 100, boot);
        await p2.waitForTimeout(200);
        const cycle = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            const rect = sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.y), Math.round(r.height)]; };
            const clickTab = name => {
                const h = document.querySelector('zui-tab[bind="' + name + '"]');
                const t = h && (h.querySelector("button") || h);
                if (t) t.click();
            };
            const out = [];
            for (let k = 0; k < 4; k++) {
                clickTab("profiles"); await wait(200); out.push(["p" + k, rect("#profile-list")]);
                clickTab("options"); await wait(200); out.push(["o" + k, rect("#option-checks fieldset"), document.querySelectorAll("#option-checks input[type=checkbox]").length]);
                clickTab("logs"); await wait(150); clickTab("options"); await wait(200); out.push(["o2-" + k, rect("#option-checks fieldset"), document.querySelectorAll("#option-checks input[type=checkbox]").length]);
            }
            return { out };
        });
        const listOk = cycle.out.filter(x => x[0][0] === "p").every(x => x[1] && x[1][1] > 400);
        const fsOk = cycle.out.filter(x => x[0][0] === "o").every(x => x[1] && x[1][1] > 60 && x[2] === 15);
        push("switch-cycle profiles list fill", listOk, cycle.out);
        push("switch-cycle options flag groups", fsOk, cycle.out);

        /* r177 必现路径：窗口配置选中条目后回切选项页，复选组不得被空测量 wipes */
        const det = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            window.switchTab("profiles"); await wait(250);
            const li = document.querySelector("#profile-list li");
            if (li) (li.querySelector(".profile-main") || li).dispatchEvent(new MouseEvent("click", { bubbles: true }));
            await wait(250);
            window.switchTab("options"); await wait(350);
            const e = document.querySelector("#option-checks fieldset");
            const r = e ? e.getBoundingClientRect() : null;
            return { fs: r ? [Math.round(r.y), Math.round(r.height)] : null, checks: document.querySelectorAll("#option-checks input[type=checkbox]").length, rowGap: getComputedStyle(document.querySelector("#option-checks .zui-tilelayout")).rowGap, pfTiles: document.querySelectorAll("#profile-editor .zui-tilelayout").length, pfChecks: document.querySelectorAll("#profile-editor input[data-profile]").length };
        });
        push("select-then-back options flag groups", det.fs && det.fs[1] > 60 && det.checks === 15, det);
        push("tilelayout declarative rowgap", det.rowGap === "6px", det);
        push("static pf group markup declared", det.pfTiles === 3 && det.pfChecks === 25, det);

        /* r180 宽度驱动列数：markup 只声明 colwidth（每列宽度），列数按容器
           当前宽度实时计算；视口变窄后列数随之减少 */
        const tiles = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            const grab = sel => Array.prototype.map.call(document.querySelectorAll(sel), t => ({
                cw: t.getAttribute("colwidth"), w: t.clientWidth,
                cols: getComputedStyle(t).gridTemplateColumns.split(" ").length
            }));
            window.switchTab("profiles"); await wait(350);
            const pf = grab("#profile-editor .zui-tilelayout");
            window.switchTab("options"); await wait(350);
            return { pf, ok: grab("#option-checks .zui-tilelayout") };
        });
        const allTiles = tiles.pf.concat(tiles.ok);
        const colsOk = t => t.cw === "140" && t.w > 0 && t.cols === Math.max(1, Math.floor((t.w + 8) / (parseInt(t.cw, 10) + 8)));
        push("tilelayout width-driven columns", allTiles.length === 5 && allTiles.every(colsOk), tiles);
        await p2.setViewportSize({ width: 520, height: 637 });
        const narrow = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            window.switchTab("profiles"); await wait(450);
            return Array.prototype.map.call(document.querySelectorAll("#profile-editor .zui-tilelayout"), t => ({
                w: t.clientWidth, cols: getComputedStyle(t).gridTemplateColumns.split(" ").length
            }));
        });
        push("tilelayout columns follow width change", narrow.length === 3 && narrow.every(t => t.cols === Math.max(1, Math.floor((t.w + 8) / 148))), narrow);
        await p2.setViewportSize({ width: 880, height: 637 });
        await p2.waitForTimeout(300);

        /* r181 组间距与壳层滚动：pf 三组 fieldset 之间 8px 间距（CSS margin 契约，
           r178 静态化后选择器曾脱靶归零）；壳层 overflow hidden（滚动归内部滚动区） */
        const gaps = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            window.switchTab("profiles"); await wait(400);
            /* r199：pfFlags 包裹退役后复选组直挂编辑器，按 tilelayout 回溯取三组 */
            const fs = Array.prototype.map.call(document.querySelectorAll("#profile-editor .zui-tilelayout"), t => t.closest("fieldset")).map(f => {
                const r = f.getBoundingClientRect(); return [Math.round(r.y), Math.round(r.bottom)];
            });
            const pb = document.querySelector(".zui-panel-body");
            const pa = document.querySelector(".page.active");
            return { fs, ovPanel: getComputedStyle(pb).overflowY, ovPage: getComputedStyle(pa).overflowY };
        });
        const gapOk = gaps.fs.length === 3 && gaps.fs[1][0] - gaps.fs[0][1] === 8 && gaps.fs[2][0] - gaps.fs[1][1] === 8;
        push("pf group vertical spacing 8px", gapOk, gaps);
        push("shell scroll hidden (inner regions own scroll)", gaps.ovPanel === "hidden" && gaps.ovPage === "hidden", gaps);

        /* r182 裁定：排版全部由 markup 声明；业务 CSS/JS 不持排版代码 */
        const fsx = require("fs");
        const styleCss = fsx.readFileSync(path.join(ROOT, "bin", "ui", "style.css"), "utf8");
        const LAYOUT_PROP = /(^|[;{\s,])(margin|padding|flex|display|position|overflow|width|height|min-height|max-height|min-width|max-width|top|left|bottom|right|gap|justify-content|align-items|align-content|table-layout|text-overflow|white-space|box-sizing)\s*:/m;
        const styleHits = [];
        styleCss.split(/\r?\n/).forEach((ln, i) => { if (LAYOUT_PROP.test(ln)) styleHits.push(i + 1); });
        push("style.css free of layout code", styleHits.length === 0, styleHits);
        const jsHits = [];
        ["ui.js", "app.js", "zlibs/zi18n.js"].forEach(f => {
            fsx.readFileSync(path.join(ROOT, "bin", "ui", f), "utf8").split(/\r?\n/).forEach((ln, i) => {
                if (/\.style\.\w+\s*=/.test(ln)) jsHits.push(f + ":" + (i + 1));
            });
        });
        push("business js free of layout writes", jsHits.length === 0, jsHits);
        /* r188 业务 markup 无 class：排版/语义全部走属性声明（class 仅套件内部使用） */
        const classHits = [];
        fsx.readFileSync(path.join(ROOT, "bin", "ui", "index.html"), "utf8").split(/\r?\n/).forEach((ln, i) => {
            if (/class="/.test(ln)) classHits.push(i + 1);
        });
        push("business markup class-free (semantic attrs only)", classHits.length === 0, classHits);
        const decls = await p2.evaluate(() => {
            const at = id => { const e = document.getElementById(id); return e ? e.getAttribute("spacing") : null; };
            const tg = document.getElementById("pfFlags");
            const ah = document.getElementById("about-help");
            return { ed: at("profile-editor"), pfTag: tg ? tg.tagName : null, pf: tg ? tg.getAttribute("spacing") : null, help: ah ? ah.getAttribute("size") : null };
        });
        /* r199：用户退役 pfFlags 中间 vlayout（复选组直挂编辑器），断言对齐 */
        push("markup-declared editor layout (pfFlags wrapper retired)", decls.ed === "8" && decls.pfTag === null && decls.pf === null && decls.help === null, decls);
        /* r196 裁定：size="fill" 冗余声明退役（未声明默认 fill） */
        const fillHits = (fsx.readFileSync(path.join(ROOT, "bin", "ui", "index.html"), "utf8").match(/size="fill"/g) || []).length;
        push("size=fill redundant declarations retired (default fill)", fillHits === 0, fillHits);
        /* r200 裁定：formrow/editor 组件退役（h/v layout 组合与 scroll 声明承接） */
        const retired200 = ["index.html", "demo.html"].reduce((n, f) =>
            n + (fsx.readFileSync(path.join(ROOT, "bin", "ui", f), "utf8").match(/zui-formrow|zui-editor/g) || []).length, 0);
        push("formrow/editor retired (h/v combos + scrollbar declaration)", retired200 === 0, retired200);
        /* r200：scroll="visible|auto|hide" 按 h/v 各自主轴方向生效（合成宿主验证） */
        const scr = await p.evaluate(() => {
            const sv = document.getElementById("sv"), svh = document.getElementById("svh"), sh = document.getElementById("sh");
            const cs = el => getComputedStyle(el);
            return {
                svOy: cs(sv).overflowY, svCanY: sv.scrollHeight > sv.clientHeight,
                defV: cs(document.getElementById("pc")).overflowY, defH: cs(document.getElementById("hl")).overflowX,
                svhOy: cs(svh).overflowY,
                shOx: cs(sh).overflowX, shCanX: sh.scrollWidth > sh.clientWidth
            };
        });
        const scr2 = await p2.evaluate(() => {
            const pe = document.getElementById("profile-editor");
            return pe ? { oy: getComputedStyle(pe).overflowY, attr: pe.getAttribute("scrollbar") } : null;
        });
        push("scrollbar declaration directional per axis", scr.svOy === "auto" && scr.svCanY === true && scr.svhOy === "clip" && scr.shOx === "auto" && scr.shCanX === true, scr);
        push("scrollbar default hide (undeclared h/v clip main axis)", scr.defV === "clip" && scr.defH === "clip", scr);
        /* r202：用户活改曾两度移除 #profile-editor 的 scrollbar 声明——门禁只验
           "声明与计算一致"（声明 auto→纵滚；未声明→默认 hide 裁剪），不强制取值 */
        push("scrollbar declaration consistent with computed", !!scr2 && ((scr2.attr === "auto" && scr2.oy === "auto") || (scr2.attr === null && scr2.oy === "clip")), scr2);
        /* r197 裁定：formgrid/formfield 组件退役，表单行以 h/v layout 组合表达 */
        const retiredHits = ["index.html", "demo.html"].reduce((n, f) =>
            n + (fsx.readFileSync(path.join(ROOT, "bin", "ui", f), "utf8").match(/zui-form(grid|field)/g) || []).length, 0);
        push("formgrid/formfield retired (h/v layout combos)", retiredHits === 0, retiredHits);

        /* r183 等分剩余裁定：hlayout 内设 % 者按声明、未设者均分剩余（扣 spacing） */
        const split = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            window.switchTab("options"); await wait(450);
            const hl = document.querySelector("#option-layout > zui-hlayout");
            const a = document.getElementById("option-checks");
            const b2 = hl.children[1];
            return {
                hlW: hl.clientWidth, sp: parseInt(hl.getAttribute("spacing"), 10) || 0,
                pct: parseFloat(a.getAttribute("size")) / 100,
                aW: Math.round(a.getBoundingClientRect().width), bW: Math.round(b2.getBoundingClientRect().width)
            };
        });
        const splitBase = split.hlW - split.sp;
        /* r200：百分比期望值改读 markup 声明（用户活改 70%→65% 后不再硬编码） */
        const splitA = Math.round(splitBase * split.pct);
        push("hlayout percent + unset equal-share remainder", split.aW === splitA && split.bW === splitBase - splitA, split);

        /* r187 左右底对齐：左栏复选组 fill 充满至 hlayout 底边（与右栏同底） */
        const align = await p2.evaluate(() => {
            const oc = document.getElementById("option-checks");
            const fs = oc.querySelectorAll("fieldset");
            const ocR = oc.getBoundingClientRect();
            const lastR = fs[fs.length - 1].getBoundingClientRect();
            const right = document.querySelector("#option-layout > zui-hlayout > zui-vlayout:nth-child(2)");
            const rightFs = right.querySelector("fieldset").getBoundingClientRect();
            return { ocB: Math.round(ocR.bottom), lastB: Math.round(lastR.bottom), rightB: Math.round(rightFs.bottom) };
        });
        push("options columns bottom-aligned (fill columns)", Math.abs(align.lastB - align.ocB) <= 1 && Math.abs(align.lastB - align.rightB) <= 1, align);

        /* r186 padding 共用声明：组件宿主写 padding 属性即转化内盒内边距，移除即还原 */
        const padt = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            const b = document.querySelector("#page-options zui-button");
            const box = b.__inner || b;
            const before = getComputedStyle(box).paddingTop + "/" + getComputedStyle(box).paddingLeft;
            b.setAttribute("padding", "7px 9px");
            await wait(80);
            const after = getComputedStyle(box).paddingTop + "/" + getComputedStyle(box).paddingLeft;
            b.removeAttribute("padding");
            await wait(80);
            const back = getComputedStyle(box).paddingTop + "/" + getComputedStyle(box).paddingLeft;
            return { before, after, back };
        });
        push("padding attribute shared across components", padt.after === "7px/9px" && padt.back === padt.before, padt);

        /* r192 占位符 "?"：该边不覆盖套件默认（"? 4"＝上下默认、左右 4px） */
        const dash = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            const b = document.querySelector("#page-options zui-button");
            const box = b.__inner || b;
            const cs0 = getComputedStyle(box);
            const d = { t: cs0.paddingTop, b: cs0.paddingBottom };
            b.setAttribute("padding", "? 4");
            await wait(80);
            const cs1 = getComputedStyle(box);
            const after = { t: cs1.paddingTop, r: cs1.paddingRight, b: cs1.paddingBottom, l: cs1.paddingLeft };
            b.removeAttribute("padding");
            await wait(80);
            return { d, after };
        });
        push("padding dash placeholder keeps defaults", dash.after.t === dash.d.t && dash.after.b === dash.d.b && dash.after.l === "4px" && dash.after.r === "4px", dash);

        /* r189 布局宿主 padding 两轴生效＋裸数字按 px：option-layout 加 "10 20"
           后子盒左移 20、宽减 20；移除即还原 */
        const padEff = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            const ol = document.getElementById("option-layout");
            const kid = ol.children[0];
            const olR0 = ol.getBoundingClientRect();
            const kidR0 = kid.getBoundingClientRect();
            const before = [Math.round(kidR0.x - olR0.x), Math.round(kidR0.width)];
            ol.setAttribute("padding", "10 20");
            await wait(150);
            const cs = getComputedStyle(ol);
            const olR1 = ol.getBoundingClientRect();
            const kidR1 = kid.getBoundingClientRect();
            const after = { pl: cs.paddingLeft, pt: cs.paddingTop, kx: Math.round(kidR1.x - olR1.x), kw: Math.round(kidR1.width) };
            ol.removeAttribute("padding");
            await wait(150);
            const kidR2 = kid.getBoundingClientRect();
            return { before, after, backW: Math.round(kidR2.width) };
        });
        push("layout host padding effective both axes, bare numbers = px",
            padEff.after.pl === "20px" && padEff.after.pt === "10px" && padEff.after.kx === 20 && padEff.after.kw === padEff.before[1] - 40 && padEff.backW === padEff.before[1], padEff);

        /* r190 壳表列表可见（组内 fill）＋缩窗触发重排（resize 同步扫） */
        const shell = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            window.switchTab("windows"); await wait(450);
            const g = document.querySelector("#shell-box zui-grid");
            return Math.round(g.getBoundingClientRect().height);
        });
        push("shell icon list visible (fill in group)", shell > 20, shell);
        await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            window.switchTab("options"); await wait(300);
        });
        await p2.setViewportSize({ width: 640, height: 600 });
        await p2.waitForTimeout(450);
        const rsz = await p2.evaluate(() => Math.round(document.getElementById("option-checks").getBoundingClientRect().width));
        await p2.setViewportSize({ width: 880, height: 637 });
        await p2.waitForTimeout(450);
        push("window resize triggers relayout", rsz < 500, rsz);

        /* r196 占位盒吸收剩余：display:none 子盒退出均分后，编辑器高度变化时
           占位盒随窗高增长（选中配置后空态提示隐藏） */
        const spacer = await p2.evaluate(async () => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            window.switchTab("profiles"); await wait(400);
            const li = document.querySelector("#profile-list li");
            if (li) (li.querySelector(".profile-main") || li).dispatchEvent(new MouseEvent("click", { bubbles: true }));
            await wait(400);
            const ed = document.getElementById("profile-editor");
            /* r198：占位盒位置归用户声明（现位于数值组与工具条之间），按标签取 */
            return Math.round([...ed.children].find(c => c.tagName === "DIV").getBoundingClientRect().height);
        });
        await p2.setViewportSize({ width: 880, height: 850 });
        await p2.waitForTimeout(450);
        const spacer2 = await p2.evaluate(() => Math.round([...document.getElementById("profile-editor").children].find(c => c.tagName === "DIV").getBoundingClientRect().height));
        await p2.setViewportSize({ width: 880, height: 637 });
        await p2.waitForTimeout(450);
        push("spacer absorbs remainder on resize", spacer2 - spacer > 100, { spacer, spacer2 });
    } finally { await b.close(); }
    console.log(JSON.stringify(results, null, 1));
    const all = results.every(r => r.pass);
    console.log(all ? "LAYOUT_PASS=true" : "LAYOUT_PASS=false");
    if (!all) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });