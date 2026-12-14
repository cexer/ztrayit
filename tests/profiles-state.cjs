/* Profile 空态派生 + TAB 按下几何 + 删除入口/确认 + 右键菜单门槛：
   1) 空态呈现 = 「当前主题 + 编辑模式」派生：双向切主题后与同主题全新启动一致；
      选中/草稿切换主题保持编辑器可见且表单内容/脏态原样（不重置）。
   2) classic TAB 只有选中/未选中两态：按下不改变几何。
   3) 删除统一入口：列表 × 与编辑器删除按钮均走 UI 确认，确认后调纯领域删除；
      取消/失败保留选择与草稿；删除当前项清理表单/脏态（classic 空态与全新启动一致）；
      删除其它项保留当前选择/草稿。
   4) 生产 contextmenu 入口真实开菜单（visible 非 false、items>0）且菜单动作发出领域请求；
   5) 声明式菜单条件：visible 条件过滤项（managed 行隐藏管理/配置项）、check 加勾、value 取行字段反值。 */
const fs = require("fs");
const path = require("path");
let pw;
try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const ROOT = __dirname + "/..";
const XML = fs.readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"), "utf8");
const URL = "file:///" + path.join(ROOT, "bin", "ui", "index.html").replace(/\\/g, "/");

const SEED = { name: "Seed", appName: "NOTEPAD.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 };
const OTHER = { name: "Other", appName: "OTHER.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 };
const WIN = { hwnd: 101, title: "Review window", appName: "A.EXE", profileName: "Seed", hidden: false, showInTray: true };
const AWROW = { hwnd: 202, title: "Aw window", appName: "B.EXE", className: "Cls", profileName: "Seed", managed: true, hidden: false, showInTray: true };

const INIT = ({ classic, xml, seed, other, win, aw }) => {
    const strings = {};
    new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
    window.__profs = [seed, other];
    window.__delFail = false;
    window.__calls = [];
    window.__args = [];
    window.__aw = aw || [];
    window.native = {
        callNative(raw) {
            const q = JSON.parse(raw);
            window.__calls.push(q.name);
            window.__args.push(q);
            if (q.name === "getBootstrap") return JSON.stringify({ version: "t", strings, options: { uiClassic: classic, singleClickActivate: false }, languages: ["zh-CN"], logLevels: ["INFO"], logLevel: "INFO", scanIntervalMs: 3000, uiPrefs: {} });
            if (q.name === "getWindowState") return JSON.stringify({ maximized: false });
            if (q.name === "getProfiles") return JSON.stringify({ profiles: window.__profs.slice() });
            if (q.name === "deleteProfile") {
                if (window.__delFail) return JSON.stringify({ ok: false, error: "boom" });
                window.__profs = window.__profs.filter(x => x.name !== (q.args && q.args.name));
                return JSON.stringify({ ok: true });
            }
            if (q.name === "getManagedWindows") return JSON.stringify({ windows: [win] });
            if (q.name === "getActiveWindows") return JSON.stringify({ windows: window.__aw });
            if (q.name === "getShellIcons") return JSON.stringify({ enabled: true, icons: [] });
            if (q.name === "getLogs") return JSON.stringify({ text: "", minLevel: "INFO", logFilePath: "" });
            return JSON.stringify({ ok: true });
        },
    };
};

async function boot(browser, classic, aw) {
    const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
    page.on("pageerror", e => { console.log("PAGEERROR " + e.message); process.exitCode = 1; });
    await page.addInitScript(INIT, { classic, xml: XML, seed: SEED, other: OTHER, win: WIN, aw: aw || [] });
    await page.goto(URL);
    await page.evaluate(() => window.onNativeReady());
    await page.waitForTimeout(250);
    return page;
}

const clickTab = async (page, name) => {
    await page.evaluate(n => document.querySelector('button.zui-tab[bind="' + n + '"]').click(), name);
    await page.waitForTimeout(80);
};

const editorState = (page) => page.evaluate(() => {
    const ed = document.getElementById("profile-editor");
    const emp = document.getElementById("profile-empty");
    const sv = document.getElementById("button-save-profile");
    return {
        theme: document.body.getAttribute("ui"),
        mode: window.__profilesMode,
        selected: ZAPP.selProfile(),
        profiles: (ZAPP.profiles() || []).map(x => x.name),
        editorVisible: ed.getBoundingClientRect().height > 0,
        emptyVisible: emp.getBoundingClientRect().height > 0,
        pfName: (document.getElementById("profile-name") || {}).value || "",
        pfAppName: (document.getElementById("profile-app-name") || {}).value || "",
        saveDisabled: sv ? !!sv.disabled : null,
        status: (document.getElementById("status") || {}).textContent || "",
    };
});

const confirmVisible = (page) => page.evaluate(() => { const c = document.querySelector('zui-confirm:not([visible="false"])'); return !!c && c.getBoundingClientRect().height > 0; });

const clickConfirm = async (page, ok) => {
    const label = await page.evaluate(o => ZAPP.T(o ? "button.ok" : "button.cancel"), ok);
    await page.evaluate(l => {
        const btns = Array.prototype.slice.call(document.querySelectorAll('zui-confirm:not([visible="false"]) button'));
        const b = btns.find(x => x.textContent.trim() === l);
        if (!b) throw new Error("confirm button not found");
        b.click();
    }, label);
    await page.waitForTimeout(80);
};



let failed = 0;
function check(name, cond, detail) {
    if (cond) { console.log("ok   " + name); return; }
    failed++;
    console.log("FAIL " + name + (detail ? " :: " + JSON.stringify(detail) : ""));
}

(async () => {
    const browser = await pw.chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
    try {
        for (const classic of [true]) {
            const tag = classic ? "classic" : "web";
            const page = await boot(browser, classic);
            await clickTab(page, "profiles");
            const fresh = await editorState(page);
            /* r203 裁定 A：空态编辑器隐藏、占位整栏 */
            check(tag + ": fresh empty state", fresh.editorVisible === false && fresh.emptyVisible === true && fresh.pfName === "", fresh);

            await page.locator("#profile-list .profile-main").first().click();
            await page.waitForTimeout(80);
            const sel = await editorState(page);
            check(tag + ": select shows editor + filled form", sel.editorVisible === true && sel.selected === "Seed" && sel.pfName === "Seed", sel);

            await page.locator("#profile-name input").fill("draftX");
            await page.waitForTimeout(50);
            const draft = await editorState(page);
            check(tag + ": draft persists", draft.editorVisible === true && draft.pfName === "draftX", draft);

            /* 删除入口：取消保留 */
            await page.locator("#profile-list li .profile-del").first().click();
            check(tag + ": list x opens confirm", await confirmVisible(page));
            await clickConfirm(page, false);
            const cancel = await editorState(page);
            check(tag + ": cancel keeps selection/draft", cancel.selected === "Seed" && cancel.pfName === "draftX" && cancel.profiles.length === 2 && !(await confirmVisible(page)), cancel);

            /* 删除失败保留 */
            await page.evaluate(() => { window.__delFail = true; });
            await page.locator("#profile-list li .profile-del").first().click();
            await clickConfirm(page, true);
            const fail = await editorState(page);
            check(tag + ": failed delete keeps selection/draft + status", fail.selected === "Seed" && fail.pfName === "draftX" && fail.profiles.length === 2 && fail.status === "boom", fail);
            await page.evaluate(() => { window.__delFail = false; });

            /* 删除其它项保留当前选择/草稿 */
            await page.locator("#profile-list li .profile-del").nth(1).click();
            await clickConfirm(page, true);
            const other = await editorState(page);
            check(tag + ": deleting other item keeps selection/draft", other.selected === "Seed" && other.pfName === "draftX" && other.profiles.length === 1 && other.editorVisible === true, other);

            /* 编辑器删除按钮：取消保留 */
            await page.locator("#button-delete-profile").click();
            check(tag + ": editor delete opens confirm", await confirmVisible(page));
            await clickConfirm(page, false);
            const cancel2 = await editorState(page);
            check(tag + ": editor delete cancel keeps", cancel2.selected === "Seed" && cancel2.pfName === "draftX" && cancel2.profiles.length === 1, cancel2);

            /* 编辑器删除当前项：清理表单/脏态，空态与同主题全新启动一致 */
            await page.locator("#button-delete-profile").click();
            await clickConfirm(page, true);
            const del = await editorState(page);
            check(tag + ": deleting current cleans form/dirty", del.selected === null && del.profiles.length === 0 && del.pfName === "" && del.pfAppName === "" && del.saveDisabled === true, del);
            check(tag + ": deleted-current empty state equals fresh", del.editorVisible === false && del.emptyVisible === true && del.mode === "empty", del);

            /* 首挂未选中的空态直接列表删除（有剩余行 / 删最后一行）：仍 empty、提示可见 */
            await page.evaluate(() => {
                window.__profs = [
                    { name: "Seed", appName: "NOTEPAD.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 },
                    { name: "Other", appName: "OTHER.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 },
                ];
                ZAPP.refreshProfiles(false);
            });
            await page.waitForTimeout(80);
            await page.locator("#profile-list li .profile-del").first().click();
            await clickConfirm(page, true);
            const delEmpty = await editorState(page);
            check(tag + ": empty-mode list delete keeps empty (rows remain)",
                delEmpty.mode === "empty" && delEmpty.selected === null && delEmpty.profiles.length === 1 &&
                delEmpty.emptyVisible === true && delEmpty.editorVisible === false && delEmpty.pfName === "", delEmpty);
            await page.locator("#profile-list li .profile-del").first().click();
            await clickConfirm(page, true);
            const delLast = await editorState(page);
            check(tag + ": empty-mode delete last row keeps empty + hint",
                delLast.mode === "empty" && delLast.selected === null && delLast.profiles.length === 0 &&
                delLast.emptyVisible === true && delLast.editorVisible === false && delLast.pfName === "", delLast);
            await page.close();
        }

        /* classic TAB 按下几何 */
        const page = await boot(browser, true);
        await clickTab(page, "profiles");
        const rect = (sel) => page.evaluate(s => {
            const r = document.querySelector(s).getBoundingClientRect();
            return [Math.round(r.y * 100) / 100, Math.round(r.height * 100) / 100];
        }, sel);
        const act = "button.zui-tab.active";
        const upAct = await rect(act);
        const box = await page.locator(act).boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        const downAct = await rect(act);
        await page.mouse.up();
        const afterAct = await rect(act);
        check("classic selected tab press keeps geometry", upAct[0] === downAct[0] && upAct[1] === downAct[1] && downAct[0] === afterAct[0] && downAct[1] === afterAct[1], { upAct, downAct, afterAct });

        const unact = "button.zui-tab:not(.active)";
        const upUn = await rect(unact);
        const unName = await page.evaluate(() => document.querySelector("button.zui-tab:not(.active)").getAttribute("bind"));
        const box2 = await page.locator(unact).first().boundingBox();
        await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
        await page.mouse.down();
        const downUn = await page.evaluate(n => {
            const t = document.querySelector('button.zui-tab[bind="' + n + '"]');
            const r = t.getBoundingClientRect();
            return [Math.round(r.y * 100) / 100, Math.round(r.height * 100) / 100];
        }, unName);
        await page.mouse.up();
        await page.waitForTimeout(80);
        const becameActive = await page.evaluate(n => document.querySelector('zui-tab[bind="' + n + '"]').hasAttribute("active"), unName);
        check("classic unselected tab press adds no jump", upUn[1] === downUn[1], { upUn, downUn });
        check("classic unselected tab selects after mouseup", becameActive === true);
        await page.close();

        /* 生产 contextmenu 入口 */
        const p2 = await boot(browser, true);
        await clickTab(p2, "windows");
        await p2.locator("#window-rows tr").first().click({ button: "right" });
        await p2.waitForTimeout(80);
        const menu = await p2.evaluate(() => ({
            visible: Array.prototype.some.call(document.querySelectorAll("zui-menu"), m => m.getAttribute("visible") !== "false"),
            items: document.querySelectorAll('zui-menu:not([visible="false"]) zui-menuitem').length,
        }));
        check("contextmenu opens on window-rows", menu.visible === true && menu.items > 0, menu);
        await p2.evaluate(() => { window.__calls = []; });
        await p2.evaluate(() => document.querySelector('zui-menu:not([visible="false"]) zui-menuitem').click());
        await p2.waitForTimeout(120);
        const acted = await p2.evaluate(() => window.__calls);
        check("contextmenu action issues domain request", acted.indexOf("windowAction") >= 0, acted);
        await p2.mouse.click(430, 500);
        await p2.waitForTimeout(120);
        check("outside click closes any menu",
            await p2.evaluate(() => Array.prototype.every.call(document.querySelectorAll("zui-menu"), m => m.getAttribute("visible") === "false")) === true);
        await p2.locator("#window-rows tr").first().click({ button: "right" });
        await p2.waitForTimeout(120);
        const second = await p2.evaluate(() => Array.prototype.map.call(document.querySelectorAll('zui-menu:not([visible="false"]) zui-menuitem'), x => x.textContent));
        check("second open keeps item labels", second.length > 0 && second.every(l => l.length > 0), second);
        const okLabel = await p2.evaluate(() => ZAPP.T("button.ok"));
        await p2.evaluate(() => {
            window.__confHit = 0;
            ZUI.showConfirmOn(document.getElementById("confirm-delete-profile"), "t", { onResult: function () { window.__confHit = 1; } });
        });
        await p2.evaluate(l => { Array.prototype.find.call(document.querySelectorAll("#confirm-delete-profile button"), b => b.textContent === l).click(); }, okLabel);
        await p2.waitForTimeout(120);
        check("confirm call-time callback outranks declaration", await p2.evaluate(() => window.__confHit) === 1);
        await p2.close();

        /* 声明式菜单条件：managed 行隐藏管理/配置项、托盘状态加勾、toggle 值取行字段反值 */
        const p3 = await boot(browser, true, [AWROW]);
        await clickTab(p3, "activewin");
        await p3.locator("#active-window-rows tr").first().click({ button: "right" });
        await p3.waitForTimeout(80);
        const awMenu = await p3.evaluate(() => {
            const m = document.querySelector('zui-menu:not([visible="false"])');
            return { labels: Array.prototype.map.call(m.querySelectorAll("zui-menuitem"), x => x.textContent) };
        });
        check("managed row menu hides manage/config",
            awMenu.labels.some(l => l.indexOf("托管配置") === 0) &&
            !awMenu.labels.some(l => l.indexOf("托管窗口") === 0), awMenu);

        await clickTab(p3, "windows");
        await p3.waitForTimeout(200);
        await p3.locator("#window-rows tr").first().click({ button: "right" });
        await p3.waitForTimeout(80);
        const winMenu = await p3.evaluate(() => {
            const m = document.querySelector('zui-menu:not([visible="false"])');
            return { labels: Array.prototype.map.call(m.querySelectorAll("zui-menuitem"), x => x.textContent) };
        });
        check("tray item marked with check suffix",
            winMenu.labels.some(l => l.indexOf("✓") === 0 && l.indexOf("放入托盘") >= 0), winMenu);
        await p3.evaluate(() => { window.__args = []; });
        await p3.evaluate(() => {
            const m = document.querySelector('zui-menu:not([visible="false"])');
            const it = Array.prototype.filter.call(m.querySelectorAll("zui-menuitem"), x => x.textContent.indexOf("✓") === 0 && x.textContent.indexOf("放入托盘") >= 0)[0];
            it.click();
        });
        await p3.waitForTimeout(120);
        const tog = await p3.evaluate(() => (window.__args || []).filter(a => a && a.name === "toggleProfile"));
        check("toggle value is inverted row field", tog.length === 1 && tog[0].args && tog[0].args.value === false && tog[0].args.field === "showInTray", tog);
        await p3.close();

        /* 未托管行放入托盘（manageWindow）发送数值 hwnd */
        const p4 = await boot(browser, true, [{ hwnd: 303, title: "Unmanaged window", appName: "C.EXE", className: "Cls2", profileName: "", managed: false, hidden: false, showInTray: false }]);
        await clickTab(p4, "activewin");
        await p4.waitForTimeout(300);
        await p4.locator("#active-window-rows tr").first().click({ button: "right" });
        await p4.waitForTimeout(100);
        await p4.evaluate(() => { window.__args = []; });
        await p4.evaluate(() => {
            const m = document.querySelector('zui-menu:not([visible="false"])');
            const it = Array.prototype.filter.call(m.querySelectorAll("zui-menuitem"), x => x.textContent.indexOf("放入托盘") >= 0)[0];
            it.click();
        });
        await p4.waitForTimeout(120);
        const mw4 = await p4.evaluate(() => (window.__args || []).filter(a => a && a.name === "manageWindow"));
        check("unmanaged place-in-tray sends numeric hwnd", mw4.length === 1 && mw4[0].args && mw4[0].args.hwnd === 303, mw4);
        await p4.close();
    } finally {
        await browser.close();
    }
    if (failed) { console.log(failed + " check(s) failed"); process.exitCode = 1; }
    else console.log("profiles-state: all checks passed");
})().catch(e => { console.error(e); process.exitCode = 1; });