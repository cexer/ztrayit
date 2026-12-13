/* Profile 空态派生 + TAB 按下几何门槛：
   1) 空态呈现 = 「主题 + 编辑模式」派生：双向切主题后与同主题全新启动一致；
      选中/草稿切换主题保持编辑器可见且表单内容/脏态原样（不重置）。
   2) classic TAB 只有选中/未选中两态：按下不改变几何（选中 tab 按下前后高度不变；
      未选中 tab 按下期间几何不变，mouseup 后正常变为选中）。 */
const fs = require("fs");
const path = require("path");
let pw;
try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const ROOT = __dirname + "/..";
const XML = fs.readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"), "utf8");
const URL = "file:///" + path.join(ROOT, "src", "ui", "web", "index.html").replace(/\\/g, "/");

const PROFILE = { name: "demo", appName: "Demo App", classPattern: "Demo.*", titlePattern: "", iconPath: "", iconIndex: 0, complexity: 0, transparency: 0, windowCount: 0 };

const INIT = ({ classic, xml, profile }) => {
    const strings = {};
    new DOMParser().parseFromString(xml, "text/xml").querySelectorAll("S").forEach(x => { strings[x.getAttribute("key")] = x.textContent; });
    window.native = {
        callNative(raw) {
            const q = JSON.parse(raw);
            if (q.name === "getBootstrap") return JSON.stringify({ version: "t", strings, options: { uiClassic: classic, singleClickActivate: false }, languages: ["zh-CN"], logLevels: ["INFO"], logLevel: "INFO", scanIntervalMs: 3000, uiPrefs: {} });
            if (q.name === "getWindowState") return JSON.stringify({ maximized: false });
            if (q.name === "getProfiles") return JSON.stringify({ profiles: [profile] });
            if (q.name === "getManagedWindows") return JSON.stringify({ windows: [] });
            if (q.name === "getActiveWindows") return JSON.stringify({ windows: [] });
            if (q.name === "getShellIcons") return JSON.stringify({ enabled: true, icons: [] });
            if (q.name === "getLogs") return JSON.stringify({ text: "", minLevel: "INFO", logFilePath: "" });
            return JSON.stringify({ ok: true });
        },
    };
};

async function boot(browser, classic) {
    const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
    await page.addInitScript(INIT, { classic, xml: XML, profile: PROFILE });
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
        selected: ZAPP.selProfile(),
        editorVisible: ed.getBoundingClientRect().height > 0,
        emptyVisible: emp.getBoundingClientRect().height > 0,
        pfName: (document.querySelector("#pfName input") || {}).value || "",
        saveDisabled: sv ? !!sv.disabled : null,
    };
});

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
            check(tag + ": fresh empty state", fresh.editorVisible === classic && fresh.emptyVisible === true, fresh);
            await toggleTheme(page);
            const sw = await editorState(page);
            check(tag + ": theme switch matches fresh other theme", sw.editorVisible === !classic && sw.emptyVisible === true, sw);
            await toggleTheme(page);
            const sw2 = await editorState(page);
            check(tag + ": theme switch back matches fresh", sw2.editorVisible === classic && sw2.emptyVisible === true, sw2);

            await page.locator("#profileList .profile-main").first().click();
            await page.waitForTimeout(80);
            const sel = await editorState(page);
            check(tag + ": select shows editor + filled form", sel.editorVisible === true && sel.selected === "demo" && sel.pfName === "demo", sel);
            await toggleTheme(page);
            const selSw = await editorState(page);
            check(tag + ": selected survives theme switch", selSw.editorVisible === true && selSw.selected === "demo" && selSw.pfName === "demo" && selSw.saveDisabled === sel.saveDisabled, selSw);

            await page.locator("#pfName input").fill("draftX");
            await page.waitForTimeout(50);
            await toggleTheme(page);
            const draft = await editorState(page);
            check(tag + ": draft survives theme switch", draft.editorVisible === true && draft.pfName === "draftX", draft);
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
        const unact = "button.zwin98-tab:not(.active)";
        const upAct = await rect(act);
        const box = await page.locator(act).boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        const downAct = await rect(act);
        await page.mouse.up();
        const afterAct = await rect(act);
        check("classic selected tab press keeps geometry", upAct[0] === downAct[0] && upAct[1] === downAct[1] && downAct[0] === afterAct[0] && downAct[1] === afterAct[1], { upAct, downAct, afterAct });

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
        check("classic unselected tab selects after mouseup", becameActive === true, await page.evaluate(() => Array.prototype.map.call(document.querySelectorAll("button.zwin98-tab"), t => [t.getAttribute("data-tab"), t.hasAttribute("active")])));
        await page.close();
    } finally {
        await browser.close();
    }
    if (failed) { console.log(failed + " check(s) failed"); process.exitCode = 1; }
    else console.log("profiles-state: all checks passed");
})().catch(e => { console.error(e); process.exitCode = 1; });