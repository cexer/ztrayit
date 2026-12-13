/* Profile 空态派生 + TAB 按下几何 + 删除入口/确认 + 右键菜单门槛：
   1) 空态呈现 = 「当前主题 + 编辑模式」派生：双向切主题后与同主题全新启动一致；
      选中/草稿切换主题保持编辑器可见且表单内容/脏态原样（不重置）。
   2) classic TAB 只有选中/未选中两态：按下不改变几何。
   3) 删除统一入口：列表 × 与编辑器删除按钮均走 UI 确认，确认后调纯领域删除；
      取消/失败保留选择与草稿；删除当前项清理表单/脏态（classic 空态与全新启动一致）；
      删除其它项保留当前选择/草稿。
   4) 生产 contextmenu 入口真实开菜单（visible 非 false、items>0）且菜单动作发出领域请求。 */
const fs = require("fs");
const path = require("path");
let pw;
try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const ROOT = __dirname + "/..";
const XML = fs.readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"), "utf8");
const URL = "file:///" + path.join(ROOT, "src", "ui", "web", "index.html").replace(/\\/g, "/");

const SEED = { name: "Seed", appName: "NOTEPAD.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 };
const OTHER = { name: "Other", appName: "OTHER.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 };
const WIN = { hwnd: 101, title: "Review window", appName: "A.EXE", profileName: "Seed", hidden: false };

const INIT = ({ classic, xml, seed, other, win }) => {
    const strings = {};
    new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
    window.__profs = [seed, other];
    window.__delFail = false;
    window.__calls = [];
    window.native = {
        callNative(raw) {
            const q = JSON.parse(raw);
            window.__calls.push(q.name);
            if (q.name === "getBootstrap") return JSON.stringify({ version: "t", strings, options: { uiClassic: classic, singleClickActivate: false }, languages: ["zh-CN"], logLevels: ["INFO"], logLevel: "INFO", scanIntervalMs: 3000, uiPrefs: {} });
            if (q.name === "getWindowState") return JSON.stringify({ maximized: false });
            if (q.name === "getProfiles") return JSON.stringify({ profiles: window.__profs.slice() });
            if (q.name === "deleteProfile") {
                if (window.__delFail) return JSON.stringify({ ok: false, error: "boom" });
                window.__profs = window.__profs.filter(x => x.name !== (q.args && q.args.name));
                return JSON.stringify({ ok: true });
            }
            if (q.name === "getManagedWindows") return JSON.stringify({ windows: [win] });
            if (q.name === "getActiveWindows") return JSON.stringify({ windows: [] });
            if (q.name === "getShellIcons") return JSON.stringify({ enabled: true, icons: [] });
            if (q.name === "getLogs") return JSON.stringify({ text: "", minLevel: "INFO", logFilePath: "" });
            return JSON.stringify({ ok: true });
        },
    };
};

async function boot(browser, classic) {
    const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
    page.on("pageerror", e => { console.log("PAGEERROR " + e.message); process.exitCode = 1; });
    await page.addInitScript(INIT, { classic, xml: XML, seed: SEED, other: OTHER, win: WIN });
    await page.goto(URL);
    await page.evaluate(() => window.onNativeReady());
    await page.waitForTimeout(250);
    return page;
}

const clickTab = async (page, name) => {
    await page.evaluate(n => document.querySelector('button.zwin98-tab[data-tab="' + n + '"]').click(), name);
    await page.waitForTimeout(80);
};

const editorState = (page) => page.evaluate(() => {
    const ed = document.getElementById("profileEditor");
    const emp = document.getElementById("profileEmpty");
    const sv = document.getElementById("buttonSaveProfile");
    return {
        theme: document.body.getAttribute("data-ui"),
        mode: window.__profilesMode,
        selected: ZAPP.selProfile(),
        profiles: (ZAPP.profiles() || []).map(x => x.name),
        editorVisible: ed.getBoundingClientRect().height > 0,
        emptyVisible: emp.getBoundingClientRect().height > 0,
        pfName: (document.getElementById("pfName") || {}).value || "",
        pfAppName: (document.getElementById("pfAppName") || {}).value || "",
        saveDisabled: sv ? !!sv.disabled : null,
        status: (document.getElementById("status") || {}).textContent || "",
    };
});

const confirmVisible = (page) => page.evaluate(() => document.getElementById("confirmDialog").getBoundingClientRect().height > 0);

const clickConfirm = async (page, ok) => {
    const label = await page.evaluate(o => ZAPP.T(o ? "btn.ok" : "btn.cancel"), ok);
    await page.evaluate(l => {
        const btns = Array.prototype.slice.call(document.querySelectorAll("#confirmDialog button"));
        const b = btns.find(x => x.textContent.trim() === l);
        if (!b) throw new Error("confirm button not found");
        b.click();
    }, label);
    await page.waitForTimeout(80);
};

const toggleTheme = async (page) => {
    await clickTab(page, "options");
    await page.locator('#optChecks input[data-opt="uiClassic"]').click();
    await clickTab(page, "profiles");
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
        for (const classic of [false, true]) {
            const tag = classic ? "classic" : "web";
            const page = await boot(browser, classic);
            await clickTab(page, "profiles");
            const fresh = await editorState(page);
            check(tag + ": fresh empty state", fresh.editorVisible === classic && fresh.emptyVisible === true && fresh.pfName === "", fresh);
            await toggleTheme(page);
            const sw = await editorState(page);
            check(tag + ": theme switch matches fresh other theme", sw.editorVisible === !classic && sw.emptyVisible === true, sw);
            await toggleTheme(page);
            const sw2 = await editorState(page);
            check(tag + ": theme switch back matches fresh", sw2.editorVisible === classic && sw2.emptyVisible === true, sw2);

            await page.locator("#profileList .profile-main").first().click();
            await page.waitForTimeout(80);
            const sel = await editorState(page);
            check(tag + ": select shows editor + filled form", sel.editorVisible === true && sel.selected === "Seed" && sel.pfName === "Seed", sel);
            await toggleTheme(page);
            const selSw = await editorState(page);
            check(tag + ": selected survives theme switch", selSw.editorVisible === true && selSw.selected === "Seed" && selSw.pfName === "Seed" && selSw.saveDisabled === sel.saveDisabled, selSw);

            await page.locator("#pfName input").fill("draftX");
            await page.waitForTimeout(50);
            await toggleTheme(page);
            const draft = await editorState(page);
            check(tag + ": draft survives theme switch", draft.editorVisible === true && draft.pfName === "draftX", draft);

            /* 删除入口：取消保留 */
            await page.locator("#profileList li .profile-del").first().click();
            check(tag + ": list x opens confirm", await confirmVisible(page));
            await clickConfirm(page, false);
            const cancel = await editorState(page);
            check(tag + ": cancel keeps selection/draft", cancel.selected === "Seed" && cancel.pfName === "draftX" && cancel.profiles.length === 2 && !(await confirmVisible(page)), cancel);

            /* 删除失败保留 */
            await page.evaluate(() => { window.__delFail = true; });
            await page.locator("#profileList li .profile-del").first().click();
            await clickConfirm(page, true);
            const fail = await editorState(page);
            check(tag + ": failed delete keeps selection/draft + status", fail.selected === "Seed" && fail.pfName === "draftX" && fail.profiles.length === 2 && fail.status === "boom", fail);
            await page.evaluate(() => { window.__delFail = false; });

            /* 删除其它项保留当前选择/草稿 */
            await page.locator("#profileList li .profile-del").nth(1).click();
            await clickConfirm(page, true);
            const other = await editorState(page);
            check(tag + ": deleting other item keeps selection/draft", other.selected === "Seed" && other.pfName === "draftX" && other.profiles.length === 1 && other.editorVisible === true, other);

            /* 编辑器删除按钮：取消保留 */
            await page.locator("#buttonDeleteProfile").click();
            check(tag + ": editor delete opens confirm", await confirmVisible(page));
            await clickConfirm(page, false);
            const cancel2 = await editorState(page);
            check(tag + ": editor delete cancel keeps", cancel2.selected === "Seed" && cancel2.pfName === "draftX" && cancel2.profiles.length === 1, cancel2);

            /* 编辑器删除当前项：清理表单/脏态，空态与同主题全新启动一致 */
            await page.locator("#buttonDeleteProfile").click();
            await clickConfirm(page, true);
            const del = await editorState(page);
            check(tag + ": deleting current cleans form/dirty", del.selected === null && del.profiles.length === 0 && del.pfName === "" && del.pfAppName === "" && del.saveDisabled === true, del);
            check(tag + ": deleted-current empty state equals fresh", del.editorVisible === classic && del.emptyVisible === true && del.mode === "empty", del);

            /* 首挂未选中的空态直接列表删除（有剩余行 / 删最后一行）：仍 empty、提示可见 */
            await page.evaluate(() => {
                window.__profs = [
                    { name: "Seed", appName: "NOTEPAD.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 },
                    { name: "Other", appName: "OTHER.EXE", classPattern: "", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 },
                ];
                ZAPP.refreshProfiles(false);
            });
            await page.waitForTimeout(80);
            await page.locator("#profileList li .profile-del").first().click();
            await clickConfirm(page, true);
            const delEmpty = await editorState(page);
            check(tag + ": empty-mode list delete keeps empty (rows remain)",
                delEmpty.mode === "empty" && delEmpty.selected === null && delEmpty.profiles.length === 1 &&
                delEmpty.emptyVisible === true && delEmpty.editorVisible === classic && delEmpty.pfName === "", delEmpty);
            await page.locator("#profileList li .profile-del").first().click();
            await clickConfirm(page, true);
            const delLast = await editorState(page);
            check(tag + ": empty-mode delete last row keeps empty + hint",
                delLast.mode === "empty" && delLast.selected === null && delLast.profiles.length === 0 &&
                delLast.emptyVisible === true && delLast.editorVisible === classic && delLast.pfName === "", delLast);
            await page.close();
        }

        /* classic TAB 按下几何 */
        const page = await boot(browser, true);
        await clickTab(page, "profiles");
        const rect = (sel) => page.evaluate(s => {
            const r = document.querySelector(s).getBoundingClientRect();
            return [Math.round(r.y * 100) / 100, Math.round(r.height * 100) / 100];
        }, sel);
        const act = "button.zwin98-tab.active";
        const upAct = await rect(act);
        const box = await page.locator(act).boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        const downAct = await rect(act);
        await page.mouse.up();
        const afterAct = await rect(act);
        check("classic selected tab press keeps geometry", upAct[0] === downAct[0] && upAct[1] === downAct[1] && downAct[0] === afterAct[0] && downAct[1] === afterAct[1], { upAct, downAct, afterAct });

        const unact = "button.zwin98-tab:not(.active)";
        const upUn = await rect(unact);
        const unName = await page.evaluate(() => document.querySelector("button.zwin98-tab:not(.active)").getAttribute("data-tab"));
        const box2 = await page.locator(unact).first().boundingBox();
        await page.mouse.move(box2.x + box2.width / 2, box2.y + box2.height / 2);
        await page.mouse.down();
        const downUn = await page.evaluate(n => {
            const t = document.querySelector('button.zwin98-tab[data-tab="' + n + '"]');
            const r = t.getBoundingClientRect();
            return [Math.round(r.y * 100) / 100, Math.round(r.height * 100) / 100];
        }, unName);
        await page.mouse.up();
        await page.waitForTimeout(80);
        const becameActive = await page.evaluate(n => document.querySelector('zwin98-tab[data-tab="' + n + '"]').hasAttribute("active"), unName);
        check("classic unselected tab press adds no jump", upUn[1] === downUn[1], { upUn, downUn });
        check("classic unselected tab selects after mouseup", becameActive === true);
        await page.close();

        /* 生产 contextmenu 入口 */
        const p2 = await boot(browser, true);
        await clickTab(p2, "windows");
        await p2.locator("#winRows tr").first().click({ button: "right" });
        await p2.waitForTimeout(80);
        const menu = await p2.evaluate(() => ({
            visible: document.getElementById("contextMenu").getAttribute("visible") !== "false",
            items: document.querySelectorAll("#contextMenu zwin98-menuitem").length,
        }));
        check("contextmenu opens on winRows", menu.visible === true && menu.items > 0, menu);
        await p2.evaluate(() => { window.__calls = []; });
        await p2.locator("#contextMenu zwin98-menuitem").first().click();
        await p2.waitForTimeout(120);
        const acted = await p2.evaluate(() => window.__calls);
        check("contextmenu action issues domain request", acted.indexOf("windowAction") >= 0, acted);
        await p2.close();
    } finally {
        await browser.close();
    }
    if (failed) { console.log(failed + " check(s) failed"); process.exitCode = 1; }
    else console.log("profiles-state: all checks passed");
})().catch(e => { console.error(e); process.exitCode = 1; });