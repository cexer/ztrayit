"use strict";
const fs = require("fs");
const path = require("path");
const { spawn, execFileSync } = require("child_process");
const ROOT = path.resolve(__dirname, "..");
const EXE = path.join(ROOT, "bin", "ztrayit-d.exe");
const BIN = path.join(ROOT, "bin");
const LOG = path.join(BIN, "log", "ztrayit-" + (() => { const d = new Date(); const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); })() + ".log");
const CACHE = path.join(process.env.TEMP, "ztrayit", "r276-startup", "ui-cache-warm");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mode = process.argv[2] || "protocol";
const PORT = Number(process.argv[3] || 9351);
const suffix = "r276proto";
const launchEpoch = Date.now();

class CDP {
    constructor(url) { this.ws = new WebSocket(url); this.id = 1; this.pending = new Map(); }
    open() { return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error("ws timeout")), 5000); this.ws.onopen = () => { clearTimeout(t); res(); }; this.ws.onerror = (e) => { clearTimeout(t); rej(new Error("ws error")); }; this.ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } if (m.id && this.pending.has(m.id)) { const p = this.pending.get(m.id); this.pending.delete(m.id); if (m.error) p.rej(new Error(m.error.message)); else p.res(m.result || {}); } }; }); }
    send(method, params) { const id = this.id++; return new Promise((res, rej) => { this.pending.set(id, { res, rej }); this.ws.send(JSON.stringify({ id, method, params: params || {} })); setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); rej(new Error("timeout " + method)); } }, 8000); }); }
    close() { try { this.ws.close(); } catch (_) { } }
}
async function targets() { try { const r = await fetch("http://127.0.0.1:" + PORT + "/json/list", { signal: AbortSignal.timeout(400) }); if (!r.ok) return null; const j = await r.json(); return Array.isArray(j) ? j.filter((x) => x.type === "page" && x.webSocketDebuggerUrl) : null; } catch (_) { return null; } }
function postMsg(hwndHex, msgHex) {
    const ps = "Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public class P276x{[DllImport(\"user32.dll\")]public static extern bool PostMessageW(IntPtr h,uint m,IntPtr w,IntPtr l);}'; [P276x]::PostMessageW([IntPtr]::new(0x" + hwndHex + ")," + msgHex + ",[IntPtr]::Zero,[IntPtr]::Zero) | Out-Null";
    execFileSync("powershell", ["-NoProfile", "-EncodedCommand", Buffer.from(ps, "utf16le").toString("base64")], { stdio: "ignore", timeout: 5000 });
}
function postExit(hwndHex) { postMsg(hwndHex, "0x8020"); }
function findMsgWnd(pidNum) {
    try {
        const pat = new RegExp("\\[" + String(pidNum).padStart(8, "0") + ":\\d+\\]");
        for (const l of fs.readFileSync(LOG, "utf8").split(/\r?\n/)) {
            if (!pat.test(l)) continue;
            const m = /msgWnd=0x([0-9A-Fa-f]+)/.exec(l);
            if (m) return m[1];
        }
    } catch (_) { }
    return null;
}
async function waitLog(pidNum, needle, timeoutMs) {
    const pat = new RegExp("\\[" + String(pidNum).padStart(8, "0") + ":\\d+\\]");
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
        try {
            const txt = fs.readFileSync(LOG, "utf8");
            for (const l of txt.split(/\r?\n/)) { if (pat.test(l) && l.includes(needle)) return true; }
        } catch (_) { }
        await sleep(4);
    }
    return false;
}
function killSuffix() { try { execFileSync("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('webview2-data-" + suffix + "') } | ForEach-Object { Stop-Process -Id ([int]$_.ProcessId) -Force -ErrorAction SilentlyContinue }"], { stdio: "ignore", timeout: 8000 }); } catch (_) { } }

async function main() {
    const env = Object.assign({}, process.env);
    delete env.ZTRAYIT_STARTUP_OPT; delete env.ZTRAYIT_SHOW_TIMEOUT_MS; delete env.ZTRAYIT_SHOW_GATE_PNG;
    env.ZTRAYIT_TEST_INSTANCE_SUFFIX = suffix;
    env.ZTRAYIT_UI_CACHE_DIR = CACHE;
    env.ZTRAYIT_PERF_TRACE = "1";
    env.ZTRAYIT_WEBVIEW_DEBUG_PORT = String(PORT);
    if (mode === "cancel-timeout") env.ZTRAYIT_SHOW_TIMEOUT_MS = "300";
    const child = spawn(EXE, ["--log-level=info"], { cwd: BIN, env, stdio: "ignore" });
    const pid = child.pid;
    let cdp = null;
    try {
        let pages = null;
        const dl = Date.now() + 5000;
        while (Date.now() < dl) { pages = await targets(); if (pages && pages.length) break; if (child.exitCode !== null) break; await sleep(5); }
        if (!pages || !pages.length) throw new Error("no target");
        cdp = new CDP(pages[0].webSocketDebuggerUrl);
        await cdp.open();
        await cdp.send("Runtime.enable");
        const evalExpr = async (expr) => { try { const r = await cdp.send("Runtime.evaluate", { expression: expr, returnByValue: true }); return { value: r && r.result ? r.result.value : undefined, error: r && r.result && r.result.description }; } catch (e) { return { error: Object.assign({}, e, { message: e.message }), sentinel: String(e).slice(0, 200) }; } };
        const call = async (name, args) => {
            const js = "JSON.stringify(window.callNative(" + JSON.stringify(name) + "," + JSON.stringify(args || {}) + "))";
            const out = await evalExpr(js);
            if (out && typeof out.value === "string") { try { return { json: JSON.parse(out.value) }; } catch (e) { return { raw: out.value }; } }
            return { evalError: out };
        };
        const waitNative = async () => {
            for (let i = 0; i < 200; i++) {
                const t = await evalExpr("typeof window.callNative");
                if (t.value === "function") return true;
                await sleep(5);
            }
            return false;
        };
        if (mode === "cancel") {
            const nativeReady = await waitNative();
            const pol = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            const closeRes = await call("windowCommand", { command: "close" });
            await sleep(1200);
            const st = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, nativeReady, pol, closeRes, stateAfterCancel: st }, null, 2));
            return;
        }
        if (mode === "cancel-timeout") {
            const nativeReady = await waitNative();
            const pol = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            await sleep(500);
            const st = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, nativeReady, pol, stateAfterTimeout: st }, null, 2));
            return;
        }
        if (mode === "cancel-capture") {
            const nativeReady = await waitNative();
            const pol = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            const id = pol.json && pol.json.policyId;
            const cr1 = await call("windowCommand", { command: "contentReady", policyId: id });
            const cr2 = await call("windowCommand", { command: "contentReady", policyId: id });
            const gotCapture = await waitLog(pid, "show_gate_capture_begin", 2000);
            const closeRes = await call("windowCommand", { command: "close" });
            const gotCaptureEnd = await waitLog(pid, "show_gate_capture_end", 7000);
            await sleep(250);
            const st = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, nativeReady, pol, cr1, cr2, gotCapture, gotCaptureEnd, closeRes, stateAfterCancelDuringCapture: st }, null, 2));
            return;
        }
        if (mode === "policy-change-capture") {
            const nativeReady = await waitNative();
            const pol = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            const id = pol.json && pol.json.policyId;
            const cr1 = await call("windowCommand", { command: "contentReady", policyId: id });
            const gotCapture = await waitLog(pid, "show_gate_capture_begin", 2000);
            const sw = await call("windowCommand", { command: "setShowPolicy", showat: "startup" });
            await sleep(1200);
            const st = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, nativeReady, pol, cr1, gotCapture, sw, stateAfterChange: st }, null, 2));
            return;
        }
        if (mode === "exit-capture") {
            const nativeReady = await waitNative();
            const pol = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            const id = pol.json && pol.json.policyId;
            const cr1 = await call("windowCommand", { command: "contentReady", policyId: id });
            const gotCapture = await waitLog(pid, "show_gate_capture_begin", 2000);
            let exitRes = null;
            try { exitRes = await call("exitApp", {}); } catch (_) { }
            await sleep(1200);
            let exited = child.exitCode !== null;
            console.log(JSON.stringify({ mode, nativeReady, pol, cr1, gotCapture, exitRes, exited, exitCode: child.exitCode }));
            return;
        }
        if (mode === "error-during-capture") {
            const nativeReady = await waitNative();
            const pol = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            const id = pol.json && pol.json.policyId;
            const cr1 = await call("windowCommand", { command: "contentReady", policyId: id });
            const gotCapture = await waitLog(pid, "show_gate_capture_begin", 2000);
            const errRes = await call("windowCommand", { command: "showLoadError", message: "错误源码可见错误: during-capture" });
            await sleep(900);
            const st = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, nativeReady, pol, cr1, gotCapture, errRes, stateAfterErrorDuringCapture: st }, null, 2));
            return;
        }
        if (mode === "fail-check") {
            let st = null;
            for (let i = 0; i < 200; i++) {
                const r = await call("getWindowState", {});
                st = r.json;
                if (st && st.showRedeemed === true) break;
                await sleep(25);
            }
            await sleep(150);
            const st2 = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, state: st2 }, null, 2));
            return;
        }
        if (mode === "error") {
            const nativeReady = await waitNative();
            const pol = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            const errRes = await call("windowCommand", { command: "showLoadError", message: "错误源码可见错误: test-load-error" });
            await sleep(400);
            const st = await call("getWindowState", {});
            const cr = await call("windowCommand", { command: "contentReady", policyId: pol.json ? pol.json.policyId : 1 });
            await sleep(100);
            const st2 = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, nativeReady, pol, errRes, stateAfterError: st, contentReadyAfterError: cr, stateLater: st2 }, null, 2));
            return;
        }
        if (mode === "startup") {
            // 等组件声明 fullloaded（pending）后、contentReady 前改声明 startup，验证 startup 声明即兑现
            const nativeReady = await waitNative();
            const gotFullloaded = await waitLog(pid, "setShowPolicy showat=fullloaded", 2500);
            const sw = await call("windowCommand", { command: "setShowPolicy", showat: "startup" });
            await sleep(400);
            const st = await call("getWindowState", {});
            await sleep(900);
            const st2 = await call("getWindowState", {});
            console.log(JSON.stringify({ mode, nativeReady, gotFullloaded, sw, startupState: st, laterState: st2 }, null, 2));
        } else {
            // wait until fullloaded shown
            let st = null;
            for (let i = 0; i < 200; i++) {
                const r = await call("getWindowState", {});
                st = r.json;
                if (st && st.showRedeemed === true) break;
                await sleep(25);
            }
            const state0 = st;
            const samePolicy = await call("windowCommand", { command: "setShowPolicy", showat: "fullloaded" });
            const stateAfterSame = (await call("getWindowState", {})).json;
            const contentMissing = await call("windowCommand", { command: "contentReady" });
            const contentWrong = await call("windowCommand", { command: "contentReady", policyId: 999999 });
            const contentValid = await call("windowCommand", { command: "contentReady", policyId: state0 && state0.showPolicyId });
            const badPolicy = await call("windowCommand", { command: "setShowPolicy", showat: "bogus" });
            const stateAfterBad = (await call("getWindowState", {})).json;
            const loadErr = await call("windowCommand", { command: "showLoadError", message: "protocol-check-error" });
            await sleep(100);
            const stateAfterErr = (await call("getWindowState", {})).json;
            console.log(JSON.stringify({ mode, pid, state0, samePolicy, stateAfterSame, contentMissing, contentWrong, contentValid, badPolicy, stateAfterBad, loadErr, stateAfterErr }, null, 2));
        }
    } finally {
        if (cdp) cdp.close();
        // graceful exit via log msgWnd
        try {
            const txt = fs.readFileSync(LOG, "utf8");
            const pat = new RegExp("\\[" + String(pid).padStart(8, "0") + ":\\d+\\]");
            const lines = txt.split(/\r?\n/);
            let hwnd = null;
            for (const l of lines) { if (!pat.test(l)) continue; let m = /msgWnd=0x([0-9A-Fa-f]+)/.exec(l); if (m) hwnd = m[1]; }
            if (hwnd) postExit(hwnd);
            const t0 = Date.now(); while (child.exitCode === null && Date.now() - t0 < 10000) await sleep(30);
            if (child.exitCode === null) { console.log("WARN force kill"); try { child.kill(); } catch (_) { } }
        } catch (e) { console.log("exit error", e.message); try { child.kill(); } catch (_) { } }
        await sleep(150);
        killSuffix();
        if (process.env.SHOWAT_OUT_DIR) {
            try {
                const pat = new RegExp("\\[0*" + pid + ":");
                const lines = fs.readFileSync(LOG, "utf8").split(/\r?\n/).filter((l) => pat.test(l) && (/\[ZTshow\]|show_gate|show_policy|show_content|webui_show|show_load|capture|setShowPolicy|contentReady|Debug exit|message loop exited|Tray icon manager shutdown/.test(l)));
                fs.writeFileSync(path.join(process.env.SHOWAT_OUT_DIR, mode + ".native.log"), lines.join("\n") + "\n", "utf8");
            } catch (e) { }
        }
    }
}
main().catch((e) => { console.error("FATAL", e && e.stack || e); process.exit(1); });
