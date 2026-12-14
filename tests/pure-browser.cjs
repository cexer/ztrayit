/* Pure-browser render gate (r215, per review): open bin/ui/index.html in headless Chrome
   with no native bridge; assert the stub-native path renders the full UI:
   0 pageerrors, empty __upErr, 3 titlebar buttons, stub bootstrap active,
   body ui="classic", and ZUI.browserFallback keys exactly match src/lang/zh-CN.xml keys. */
"use strict";
const fs = require("fs");
const path = require("path");
let pw;
try { pw = require("playwright-core"); } catch (e) { pw = require("F:/Develop/project/tools/botmux/node_modules/playwright-core"); }
const ROOT = path.join(__dirname, "..");
const URL = "file:///" + path.join(ROOT, "bin", "ui", "index.html").replace(/\\/g, "/");
const XML = fs.readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"), "utf8");

(async () => {
    const browser = await pw.chromium.launch({ executablePath: process.env.ZTRAYIT_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
    const page = await browser.newPage({ viewport: { width: 880, height: 637 } });
    const errs = [];
    page.on("pageerror", e => errs.push(String((e && e.message) || e)));
    await page.goto(URL);
    await page.waitForTimeout(1200);
    const st = await page.evaluate(() => ({
        upErr: window.__upErr || "",
        titlebtns: document.querySelectorAll("zui-titlebtn").length,
        stub: (function () { try { return JSON.parse(window.native.callNative(JSON.stringify({ name: "getBootstrap", args: {} }))).version; } catch (e) { return ""; } })(),
        ui: document.body.getAttribute("ui"),
        fallbackKeys: window.ZUI && window.ZUI.browserFallback ? Object.keys(window.ZUI.browserFallback).sort() : null,
        rendered: document.getElementById("status") ? document.body.textContent.length > 200 : false
    }));
    const EN_XML = fs.readFileSync(path.join(ROOT, "src", "lang", "en.xml"), "utf8");
    const enStrings = {};
    for (const m2 of EN_XML.matchAll(/<S key="([^"]+)">([^<]*)<\/S>/g)) enStrings[m2[1]] = m2[2];
    await page.evaluate(es => { window.ZI18N.init(es); window.ZI18N.apply(); }, enStrings);
    const enCheck = await page.evaluate(() => { const t = document.querySelector('zui-tab[bind="options"]'); const txt = (t && (t.__inner || t).textContent) || ""; return txt !== "tab.options" && txt.length > 0; });
    const xmlKeys = [...new Set([...XML.matchAll(/<S key="([^"]+)"/g)].map(m => m[1]))].sort();
    const checks = {
        noPageerror: errs.length === 0,
        upErrEmpty: st.upErr.trim() === "",
        titlebtnThree: st.titlebtns === 3,
        stubActive: st.stub === "browser-stub",
        bodyClassic: st.ui === "classic",
        fallbackKeysMatchXml: st.fallbackKeys !== null && st.fallbackKeys.length === xmlKeys.length && st.fallbackKeys.every((k, i) => k === xmlKeys[i]),
        uiRendered: st.rendered === true,
        enPathRenders: enCheck === true
    };
    const pass = Object.values(checks).every(Boolean);
    console.log(JSON.stringify({ checks, errs: errs.slice(0, 5), upErr: st.upErr.slice(0, 200), fbLen: st.fallbackKeys ? st.fallbackKeys.length : -1, xmlLen: xmlKeys.length, diff: st.fallbackKeys ? st.fallbackKeys.filter(k => xmlKeys.indexOf(k) < 0).slice(0, 6).concat(xmlKeys.filter(k => st.fallbackKeys.indexOf(k) < 0).slice(0, 6)) : null }, null, 1));
    console.log("PURE_BROWSER_PASS=" + pass);
    await browser.close();
    process.exit(pass ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });