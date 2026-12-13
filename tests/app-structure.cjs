/* 完整应用首次挂载 + 真实用户流程 + 视觉结构断言。
   显式注入 window.native mock（固定 fixture），不依赖运行中的用户程序。
   验证：顶部页签存在且五页可切换；五 group 内容归入 fieldset 内部；三运行时
   formfield 生成标签；选项页 scrollHeight 接近历史基线；零 pageerror。
   用法：node tests/app-structure.cjs */
"use strict";
const path = require("path");
const fs = require("fs");
let pw; try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const CHROME = process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const ROOT = path.resolve(__dirname, "..");
const WEB = path.join(ROOT, "bin", "ui");
const XML = path.join(ROOT, "src", "lang", "zh-CN.xml");

function mockInit(classic) {
    const xml = fs.readFileSync(XML, "utf8");
    const profile = { name: "Review fixture", appName: "NOTEPAD.EXE", classPattern: "Notepad", titlePattern: "Review", enabled: true, showInTray: true, windowCount: 1, transparency: 2 };
    return { xml, classic, profile };
}

(async () => {
    const browser = await pw.chromium.launch({ executablePath: CHROME, headless: true });
    const results = [];
    try {
        for (const classic of [true, false]) {
            const theme = classic ? "classic" : "web";
            const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
            const errs = [];
            page.on("pageerror", e => errs.push(String(e.message)));
            page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|net::ERR_/.test(m.text())) errs.push(m.text()); });
            const init = mockInit(classic);
            await page.addInitScript(({ xml, classic, profile }) => {
                const strings = {};
                new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
                window.__calls = [];
                window.native = {
                    callNative(raw) {
                        const q = JSON.parse(raw); window.__calls.push(q); let r = { ok: true };
                        switch (q.name) {
                            case "getBootstrap": r = { version: "test", strings, language: "zh-CN", languages: [{ name: "zh-CN", displayName: "简体中？" }, { name: "en", displayName: "English" }], logLevels: ["DEBUG", "INFO", "WARN", "ERROR"], logLevel: "INFO", scanIntervalMs: 3000, options: { uiClassic: classic }, uiPrefs: {} }; break;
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
            }, init);
            await page.goto("file:///" + path.join(WEB, "index.html").replace(/\\/g, "/"));
            await page.evaluate(() => window.onNativeReady && window.onNativeReady());
            await page.waitForTimeout(350);

            /* 顶部页签条存在且可见（宿主 display:contents，可见层为内部 nav）。 */
            const tabStrip = await page.evaluate(() => {
                const strip = document.querySelector("zwin98-tabstrip");
                const tabs = strip ? [...strip.querySelectorAll("zwin98-tab")].map(t => t.getAttribute("bind")) : [];
                const nav = strip ? (strip.__inner || strip) : null;
                const r = nav ? nav.getBoundingClientRect() : null;
                const visible = !!(nav && r && r.height > 0 && getComputedStyle(nav).display !== "none");
                return { present: !!strip, tabs, visible };
            });

            /* 真实点击每个页签，断言激活页对应。 */
            const tabResults = {};
            for (const tab of ["options", "windows", "activewin", "profiles", "logs"]) {
                await page.evaluate(t => { const e = document.querySelector('[bind="' + t + '"]'); if (e) (e.__inner || e).click(); }, tab);
                await page.waitForTimeout(150);
                tabResults[tab] = await page.evaluate(() => (document.querySelector(".page.active") || {}).id || null);
            }

            /* 回到 options 做结构断言。 */
            await page.evaluate(() => { const e = document.querySelector('[bind="options"]'); if (e) (e.__inner || e).click(); });
            await page.waitForTimeout(200);
            const struct = await page.evaluate(() => {
                const groups = [...document.querySelectorAll("#page-options zwin98-group")].map(h => ({
                    hostKids: [...h.children].map(x => x.tagName),
                    contentInside: h.__inner ? [...h.__inner.children].filter(x => x.tagName !== "LEGEND").length > 0 : false,
                }));
                /* r197：formfield 退役——表单行 label[for] 经套件重定向真实控件 */
                /* r200：关于区 hlayout 行标签无 for（纯文本行），绑定断言只计声明 for 者 */
                const fields = [...document.querySelectorAll("#page-options zwin98-hlayout > label[for]")].map(l => {
                    const t = document.getElementById(l.htmlFor);
                    return { bound: !!t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName), hasLabelEl: l.textContent.length > 0 };
                });
                const el = document.getElementById("page-options");
                return { groups, fields, scroll: el ? { sh: el.scrollHeight, ch: el.clientHeight } : null };
            });

            const geom = await page.evaluate(() => {
                const r = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
                const hd = r(".zwin98-titlebar"); const ts = r(".zwin98-tabstrip"); const wc = r(".win-controls");
                return {
                    headerTop: hd ? hd.top : null, headerBottom: hd ? hd.bottom : null, headerRight: hd ? hd.right : null,
                    tabstripTop: ts ? ts.top : null, tabstripBottom: ts ? ts.bottom : null, winControlsRight: wc ? wc.right : null,
                    bodyBorderTop: getComputedStyle(document.body).borderTopWidth,
                };
            });

            /* 两主题真实坐标交互：标题栏拖动命中/页签选择/系统按钮（非重叠断言，证明交互保留）。 */
            await page.evaluate(() => { window.__calls = []; });
            const hr = await page.evaluate(() => { const r = document.querySelector(".zwin98-titlebar").getBoundingClientRect(); return { x: 50, y: r.y + r.height / 2 }; });
            await page.mouse.move(hr.x, hr.y); await page.mouse.down(); await page.mouse.up();
            const dragN = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "windowCommand" && q.args && q.args.command === "dragMove").length);
            await page.evaluate(() => { const t = document.querySelector('[bind="windows"]'); (t.__inner || t).click(); });
            await page.waitForTimeout(150);
            const tabActive = await page.evaluate(() => { const p = document.getElementById("page-windows"); return !!p && (p.classList.contains("active") || getComputedStyle(p).display !== "none"); });
            await page.evaluate(() => { window.__calls = []; });
            await page.locator(".zwin98-titlebtn--close button").click();
            const closeN = await page.evaluate(() => (window.__calls || []).filter(q => q.name === "windowCommand" && q.args && q.args.command === "close").length);

            /* 声明式表头：columns 属性由组件生成 colgroup+thead；resize 手柄组件注入；业务标记无 raw thead */
            const gridHdr = await page.evaluate(() => {
                const out = {};
                [["aw", "#awTable"], ["win", "#winTable"], ["shell", "#shellTable"]].forEach(pair => {
                    const k = pair[0], table = document.querySelector(pair[1]);
                    if (!table) { out[k] = null; return; }
                    const gridHost = table.closest("zwin98-grid");
                    const spec = (gridHost.__grid && gridHost.__grid.columns) || [];
                    const ths = [...table.querySelectorAll("thead th")];
                    const firstSpan = ths[0] ? ths[0].querySelector("span") : null;
                    out[k] = {
                        specCount: spec.length,
                        thCount: ths.length,
                        handles: table.querySelectorAll(".th-resize").length,
                        firstTitle: firstSpan ? firstSpan.getAttribute("title") : null,
                        firstText: firstSpan ? firstSpan.textContent : null,
                        expectText: window.ZI18N ? window.ZI18N.t(spec[0].split("@")[0]) : null,
                    };
                });
                return out;
            });
            const wcOp = await page.evaluate(() => {
                const e = document.querySelector(".win-controls");
                return e ? getComputedStyle(e).opacity : null;
            });
            const declState = await page.evaluate(() => ({
                columnsLeft: document.querySelectorAll("zwin98-column").length,
                listboxInGridPages: document.querySelectorAll("#page-windows zwin98-listbox, #page-activewin zwin98-listbox").length,
                tabMirror: [...document.querySelectorAll("zwin98-tab")].every(t => !!t.getAttribute("bind")),
                pageMirror: [...document.querySelectorAll("zwin98-tabpage")].every(t => !!t.getAttribute("bind")),
            }));
            const idxSrc = fs.readFileSync(path.join(WEB, "index.html"), "utf8");
            const noRawThead = !/<thead>/.test(idxSrc);
            const noRawBtnTag = !/<zwin98-btn[ >]/.test(idxSrc);
            const noRawButtonSpan = !/<zwin98-button[^>]*><span/.test(idxSrc);
            const btnLabels = await page.evaluate(() => {
                const out = {};
                ["buttonRefreshActive", "buttonBrowseIcon", "buttonSaveProfile", "buttonRevertProfile", "buttonDeleteProfile", "buttonOpenLogFolder"].forEach(id => {
                    const host = document.getElementById(id);
                    const inner = host ? host.querySelector("button") : null;
                    const span = inner ? inner.querySelector("span") : null;
                    out[id] = span ? { title: span.__ziKey || span.getAttribute("title"), text: span.textContent, want: window.ZI18N.t(span.__ziKey || span.getAttribute("title")) } : null;
                });
                return out;
            });

            const checks = {
                tabStripPresent: tabStrip.present && tabStrip.visible,
                tabStripHasFiveTabs: tabStrip.tabs.length >= 5,
                allTabsSwitch: ["options", "windows", "activewin", "profiles", "logs"].every(t => tabResults[t] === "page-" + t),
                allGroupsHostOnlyFieldset: struct.groups.every(g => g.hostKids.length === 1 && g.hostKids[0] === "FIELDSET"),
                allGroupsContentInside: struct.groups.every(g => g.contentInside),
                allFieldsBound: struct.fields.length >= 3 && struct.fields.every(f => f.bound && f.hasLabelEl),
                scrollNotBroken: struct.scroll && struct.scroll.sh <= 900 && struct.scroll.sh >= 400,
                /* 具体几何断言：小边框/页签接缝（非大区域百分比）。
                   单主题 win98：header 下相邻第二行（接缝 ≤2px）。 */
                seamHeaderTabstrip: geom.tabstripTop !== null && geom.headerBottom !== null && Math.abs(geom.tabstripTop - geom.headerBottom) <= 2,
                bodyBorderOnePx: geom.bodyBorderTop === "1px",
                winControlsWithinHeader: geom.winControlsRight !== null && geom.headerRight !== null && geom.winControlsRight <= geom.headerRight + 1,
                /* 真实坐标交互保留（覆盖层不截走标题栏拖动/页签/系统按钮）。 */
                titlebarDragHit: dragN >= 1,
                tabSelectWorks: tabActive,
                sysBtnCloseWorks: closeN >= 1,
                /* 表头控件化：三表格 thead 由 columns 声明生成、列数一致、i18n 文案、resize 手柄齐备 */
                gridHeaderGenerated: ["aw", "win", "shell"].every(k => gridHdr[k] && gridHdr[k].specCount > 0 && gridHdr[k].thCount === gridHdr[k].specCount),
                gridHeaderI18n: ["aw", "win", "shell"].every(k => gridHdr[k] && gridHdr[k].firstText === gridHdr[k].expectText && !!gridHdr[k].firstTitle),
                gridHeaderResizeHandles: ["aw", "win", "shell"].every(k => gridHdr[k] && gridHdr[k].handles === gridHdr[k].thCount),
                gridNoRawTheadMarkup: noRawThead,
                buttonTagRenamed: noRawBtnTag,
                buttonLabelsFromHostTitle: noRawButtonSpan && Object.values(btnLabels).every(v => v && v.text === v.want && /^btn\./.test(v.title)),
                sysBtnsNotTinted: theme !== "classic" || wcOp === "1",
                declarativeBindings: declState.columnsLeft === 0 && declState.listboxInGridPages === 0 && declState.tabMirror && declState.pageMirror,
                noPageerror: errs.length === 0,
            };
            results.push({ theme, checks, tabResults, errs: errs.slice(0, 5), pass: Object.values(checks).every(Boolean) });
            await page.close();
        }
    } finally { await browser.close(); }
    const pass = results.every(r => r.pass);
    console.log(JSON.stringify({ results, pass }, null, 2));
    process.exit(pass ? 0 : 1);
})().catch(e => { console.error(e); process.exitCode = 1; });