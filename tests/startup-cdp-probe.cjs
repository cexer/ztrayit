/* CDP probe for standard bin/ztrayit-d.exe with measurement-only ZTRAYIT_WEBVIEW_DEBUG_PORT switch.
   Usage:
     node tests/startup-cdp-probe.cjs --tag cdp-1 --port 9341 --out tests/reports/startup-r276-cdp
     node tests/startup-cdp-probe.cjs --keepalive --port 9333 --suffix r276warm --out tests/reports/startup-r276-cdp
   Notes:
     - Launches fixed bin/ztrayit-d.exe; command line carries no URL (file loaded by app itself).
     - Warm WebView UDF suffix + isolated warm UI cache dir are passed via env; never touches user cache.
     - Only stops the process it launched (own PID + own-suffix msedgewebview2 children).
*/
"use strict";
const fs = require("fs");
const path = require("path");
const { spawn, execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const EXE = path.resolve(ROOT, "bin", "ztrayit-d.exe");
const BIN_DIR = path.resolve(ROOT, "bin");
const argv = process.argv.slice(2);
function arg(name, def) {
    const i = argv.indexOf("--" + name);
    if (i < 0) return def;
    const next = argv[i + 1];
    return (next && !next.startsWith("--")) ? next : true;
}
const TAG = String(arg("tag", "cdp"));
const PORT = Number(arg("port", 9341));
const KEEPALIVE = !!arg("keepalive", false);
const SUFFIX = String(arg("suffix", "r276warm"));
const CACHE_DIR = String(arg("cache-dir", path.join(process.env.TEMP, "ztrayit", "r276-startup", "ui-cache-warm")));
const OUT_ARG = String(arg("out", "tests/reports/startup-r276-cdp"));
const OUT = path.isAbsolute(OUT_ARG) ? OUT_ARG : path.resolve(ROOT, OUT_ARG);
const HOLD_MS = Number(arg("hold-ms", 650));
const TIMEOUT_MS = Number(arg("timeout-ms", 12000));
const STARTUP_OPT = String(arg("startup-opt", ""));
const FRAMES_DIR = path.join(OUT, "frames");
const RAW_DIR = path.join(OUT, "raw");
for (const d of [OUT, FRAMES_DIR, RAW_DIR]) fs.mkdirSync(d, { recursive: true });

function todayLocal() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
const LOG_PATH = path.join(BIN_DIR, "log", "ztrayit-" + todayLocal() + ".log");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function median(nums) { const a = nums.filter((n) => typeof n === "number" && isFinite(n)).sort((x, y) => x - y); if (!a.length) return null; const m = Math.floor(a.length / 2); return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }

class LogTail {
    constructor(file) {
        this.file = file;
        this.offset = fs.existsSync(file) ? fs.statSync(file).size : 0;
        this.carry = "";
        this.lines = [];
    }
    poll() {
        let out = [];
        try {
            if (!fs.existsSync(this.file)) return out;
            const size = fs.statSync(this.file).size;
            if (size <= this.offset) return out;
            const len = Math.min(size - this.offset, 4 * 1024 * 1024);
            const buf = Buffer.alloc(len);
            const fd = fs.openSync(this.file, "r");
            try { fs.readSync(fd, buf, 0, len, this.offset); } finally { fs.closeSync(fd); }
            let lastNl = -1;
            for (let i = len - 1; i >= 0; i--) if (buf[i] === 10) { lastNl = i; break; }
            if (lastNl < 0) return out;
            this.offset += lastNl + 1;
            const text = buf.toString("utf8", 0, lastNl + 1);
            out = text.split(/\r?\n/).filter((l) => l.length > 0);
            for (const l of out) this.lines.push(l);
        } catch (e) { }
        return out;
    }
}

class CDP {
    constructor(wsUrl) {
        this.ws = new WebSocket(wsUrl);
        this.nextId = 1;
        this.pending = new Map();
        this.listeners = new Map();
        this.closed = false;
    }
    open() {
        return new Promise((resolve, reject) => {
            const t = setTimeout(() => reject(new Error("ws open timeout")), 5000);
            this.ws.onopen = () => { clearTimeout(t); resolve(); };
            this.ws.onerror = (ev) => { clearTimeout(t); reject(new Error("ws error " + (ev && ev.message || ""))); };
            this.ws.onclose = () => { this.closed = true; for (const p of this.pending.values()) p.reject(new Error("ws closed")); this.pending.clear(); };
            this.ws.onmessage = (ev) => {
                let msg;
                try { msg = JSON.parse(typeof ev.data === "string" ? ev.data : String(ev.data)); } catch (e) { return; }
                if (msg.id) {
                    const p = this.pending.get(msg.id);
                    if (p) {
                        this.pending.delete(msg.id);
                        if (msg.error) p.reject(new Error(msg.error.message || JSON.stringify(msg.error)));
                        else p.resolve(msg.result || {});
                    }
                } else if (msg.method) {
                    const arr = this.listeners.get(msg.method);
                    if (arr) for (const fn of arr) { try { fn(msg.params || {}); } catch (e) { } }
                }
            };
        });
    }
    send(method, params) {
        if (this.closed) return Promise.reject(new Error("ws closed"));
        const id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.ws.send(JSON.stringify({ id, method, params: params || {} }));
            setTimeout(() => { if (this.pending.has(id)) { this.pending.delete(id); reject(new Error("cdp timeout " + method)); } }, 8000);
        });
    }
    on(method, fn) {
        if (!this.listeners.has(method)) this.listeners.set(method, []);
        this.listeners.get(method).push(fn);
    }
    close() { try { this.ws.close(); } catch (e) { } }
}

function killSuffixChildren(suffix) {
    const needle = "webview2-data-" + suffix;
    const script = "Get-CimInstance Win32_Process -Filter \"Name='msedgewebview2.exe'\" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('" + needle + "') } | ForEach-Object { Stop-Process -Id ([int]$_.ProcessId) -Force -ErrorAction SilentlyContinue }";
    try { execFileSync("powershell", ["-NoProfile", "-Command", script], { timeout: 8000, stdio: "ignore" }); } catch (e) { }
}

async function fetchTargets(port) {
    try {
        const res = await fetch("http://127.0.0.1:" + port + "/json/list", { signal: AbortSignal.timeout(400) });
        if (!res.ok) return null;
        const list = await res.json();
        if (!Array.isArray(list)) return null;
        return list;
    } catch (e) { return null; }
}

function buildEnv() {
    const env = Object.assign({}, process.env);
    delete env.WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS;
    delete env.ZTRAYIT_TEST_RASTER_SCALE;
    env.ZTRAYIT_TEST_INSTANCE_SUFFIX = SUFFIX;
    env.ZTRAYIT_UI_CACHE_DIR = CACHE_DIR;
    env.ZTRAYIT_PERF_TRACE = "1";
    env.ZTRAYIT_WEBVIEW_DEBUG_PORT = String(PORT);
    if (STARTUP_OPT) env.ZTRAYIT_STARTUP_OPT = STARTUP_OPT;
    else delete env.ZTRAYIT_STARTUP_OPT;
    return env;
}

async function main() {
    if (!fs.existsSync(fs.existsSync(path.join(CACHE_DIR, "components-cache-v4.json")) ? path.join(CACHE_DIR, "components-cache-v4.json") : "")) {
        // allow empty CACHE_DIR path check below to fail clearly
    }
    const logTail = new LogTail(LOG_PATH);
    const launchEpoch = Date.now();
    const child = spawn(EXE, ["--log-level=info"], {
        cwd: BIN_DIR,
        env: buildEnv(),
        detached: KEEPALIVE,
        stdio: "ignore"
    });
    if (KEEPALIVE) child.unref();
    const pid = child.pid;
    const pidPattern = new RegExp("\\[0*" + pid + ":");
    const pidLines = [];
    let native = {}, nativeEpoch = {}, page = null, uiReady = null;
    function consume(lines) {
        for (const line of lines) {
            if (!pidPattern.test(line)) continue;
            pidLines.push(line);
            if (line.includes("[ZTperf] native ")) {
                const rest = line.slice(line.indexOf("[ZTperf] native ") + 16);
                const sp = rest.indexOf(" ");
                const stage = sp >= 0 ? rest.slice(0, sp) : rest;
                const tm = /tMs=([-0-9.]+)/.exec(rest);
                const em = /epochMs=([-0-9.]+)/.exec(rest);
                if (tm) native[stage] = parseFloat(tm[1]);
                if (em) nativeEpoch[stage] = parseFloat(em[1]);
            } else if (line.includes("[ZTperf] page ")) {
                try { page = JSON.parse(line.slice(line.indexOf("[ZTperf] page ") + 14)); } catch (e) { }
            } else if (line.includes("[ZTui] ready ")) {
                try { uiReady = JSON.parse(line.slice(line.indexOf("[ZTui] ready ") + 14)); } catch (e) { }
            }
        }
    }

    if (KEEPALIVE) {
        // wait for stable then leave running and report.
        const sw = Date.now();
        let stable = false;
        while (Date.now() - sw < TIMEOUT_MS) {
            consume(logTail.poll());
            if (native.page_stable_received !== undefined) {
                const chunk = logTail.poll(); consume(chunk);
                if (native.page_stable_received !== undefined) { stable = true; break; }
            }
            if (child.exitCode !== null) break;
            await sleep(15);
        }
        await sleep(300);
        consume(logTail.poll());
        const targets = await fetchTargets(PORT);
        const info = {
            tag: TAG, keepalive: true, pid, port: PORT, suffix: SUFFIX, cacheDir: CACHE_DIR,
            stable, launchEpoch, nativePageStableReceived: native.page_stable_received,
            targets: targets ? targets.map((t) => ({ id: t.id, type: t.type, url: t.url, title: t.title, ws: t.webSocketDebuggerUrl })) : null,
            rawLogLines: pidLines.length
        };
        fs.writeFileSync(path.join(RAW_DIR, TAG + ".txt"), [
            "KEEPALIVE tag=" + TAG + " pid=" + pid + " port=" + PORT + " suffix=" + SUFFIX + " stable=" + stable + " cacheDir=" + CACHE_DIR,
            ...pidLines
        ].join("\n"), "utf8");
        fs.writeFileSync(path.join(OUT, "keepalive-" + TAG + ".json"), JSON.stringify(info, null, 2), "utf8");
        console.log("KEEPALIVE pid=" + pid + " port=" + PORT + " stable=" + stable + " targets=" + (targets ? targets.length : 0));
        return;
    }

    // ---- CDP capture run ----
    const result = {
        tag: TAG, pid, port: PORT, suffix: SUFFIX, cacheDir: CACHE_DIR, launchEpoch,
        native: {}, nativeEpoch: {}, page: null, uiReady: null,
        attach: null, targets: null, marks: {}, frames: [], metrics: null, evalData: null,
        traceSummary: null, traceEventCount: 0, rawLogLines: 0, errors: []
    };
    let cdp = null;
    let exitInfo = null;
    async function gracefulExit(timeoutMs = 10000) {
        if (exitInfo) return exitInfo;
        const res = { graceful: false, trayShutdown: false, forced: false, exitMs: -1, msgHwnd: null, posted: false, trayNimDeleteLines: 0 };
        const countNim = () => { res.trayNimDeleteLines = pidLines.filter((l) => l.includes("Tray NIM_DELETE")).length; if (res.trayNimDeleteLines > 0) res.trayShutdown = true; };
        if (pidLines.some((l) => l.includes("Tray icon manager shutdown"))) res.trayShutdown = true;
        if (child.exitCode !== null) { consume(logTail.poll()); if (pidLines.some((l) => l.includes("Tray icon manager shutdown"))) res.trayShutdown = true; countNim(); res.graceful = true; res.exitMs = 0; exitInfo = res; return res; }
        let msgHex = null;
        for (const line of pidLines) {
            const m = /Ztrayit app initialized:.*msgWnd=0x([0-9A-Fa-f]+)/.exec(line) || /Tray icon manager initialized: callbackWnd=0x([0-9A-Fa-f]+)/.exec(line);
            if (m) msgHex = m[1];
        }
        if (msgHex) {
            res.msgHwnd = "0x" + msgHex;
            try {
                const ps = "Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public class P276{[DllImport(\"user32.dll\",CharSet=CharSet.Unicode)]public static extern bool PostMessageW(IntPtr h,uint m,IntPtr w,IntPtr l);[DllImport(\"user32.dll\")]public static extern bool IsWindow(IntPtr h);}'; if([P276]::IsWindow([IntPtr]::new(0x" + msgHex + "))){ [P276]::PostMessageW([IntPtr]::new(0x" + msgHex + "),0x8020,[IntPtr]::Zero,[IntPtr]::Zero) }";
                const enc = Buffer.from(ps, "utf16le").toString("base64");
                const out = execFileSync("powershell", ["-NoProfile", "-EncodedCommand", enc], { encoding: "utf8", timeout: 5000 }).trim();
                res.posted = out.toLowerCase().includes("true");
            } catch (e) { res.postError = String(e.message || e); }
        }
        const t0 = Date.now();
        while (Date.now() - t0 < timeoutMs) {
            consume(logTail.poll());
            if (pidLines.some((l) => l.includes("Tray icon manager shutdown"))) res.trayShutdown = true;
            if (child.exitCode !== null) { res.graceful = true; break; }
            await sleep(25);
        }
        consume(logTail.poll());
        if (pidLines.some((l) => l.includes("Tray icon manager shutdown"))) res.trayShutdown = true;
        countNim();
        if (child.exitCode === null) {
            res.forced = true;
            try { child.kill(); } catch (e) { try { process.kill(pid); } catch (e2) { } }
            await sleep(200);
            console.log("WARN graceful exit timed out after " + timeoutMs + "ms; force-killed own pid=" + pid);
        }
        res.exitMs = Date.now() - t0;
        exitInfo = res;
        return res;
    }
    let frameIdx = 0;
    const frameMeta = [];
    const traceEvents = [];
    let tracingDoneResolve = null;
    let tracingDone = false;

    try {
        // wait for target + connect ASAP (poll every 8ms)
        let targets = null;
        const attachDeadline = Date.now() + 5000;
        while (Date.now() < attachDeadline) {
            consume(logTail.poll());
            targets = await fetchTargets(PORT);
            if (targets && targets.length) {
                const pages = targets.filter((t) => t.type === "page" && t.webSocketDebuggerUrl);
                if (pages.length) { targets = pages; break; }
            }
            if (child.exitCode !== null) break;
            await sleep(8);
        }
        result.targets = targets ? targets.map((t) => ({ id: t.id, type: t.type, url: t.url, title: t.title })) : null;
        if (!targets || !targets.length) throw new Error("no CDP page target found on port " + PORT);
        cdp = new CDP(targets[0].webSocketDebuggerUrl);
        await cdp.open();
        result.attach = { epochMs: Date.now(), sinceLaunchMs: Date.now() - launchEpoch };
        cdp.on("Page.screencastFrame", (p) => {
            const idx = frameIdx++;
            const tsEpochMs = typeof p.metadata.timestamp === "number" ? p.metadata.timestamp * 1000 : Date.now();
            const b64 = p.data || "";
            const file = "cdp-" + TAG + "-" + String(idx).padStart(3, "0") + ".png";
            try { fs.writeFileSync(path.join(FRAMES_DIR, file), Buffer.from(b64, "base64")); } catch (e) { }
            frameMeta.push({ idx, tsEpochMs, bytes: Buffer.byteLength(b64, "base64"), w: p.metadata.deviceWidth, h: p.metadata.deviceHeight, file });
            cdp.send("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => { });
        });
        cdp.on("Tracing.dataCollected", (p) => {
            if (Array.isArray(p.value)) for (const ev of p.value) traceEvents.push(ev);
        });
        cdp.on("Tracing.tracingComplete", () => { tracingDone = true; if (tracingDoneResolve) tracingDoneResolve(); });

        await cdp.send("Page.enable");
        await cdp.send("Runtime.enable");
        await cdp.send("Performance.enable");
        // early longtask observer + paint entries
        await cdp.send("Runtime.evaluate", {
            expression: "(function(){try{window.__r276LongTasks=[];var po=new PerformanceObserver(function(l){var es=l.getEntries();for(var i=0;i<es.length;i++){window.__r276LongTasks.push({startTime:es[i].startTime,duration:es[i].duration,name:es[i].name});}});po.observe({entryTypes:['longtask']});window.__r276PO=po;}catch(e){window.__r276LongTasksError=String(e);}return true;})()",
            returnByValue: true
        }).catch((e) => result.errors.push("longtask observer: " + e.message));
        try {
            await cdp.send("Tracing.start", {
                categories: "devtools.timeline,blink.user_timing,paint,longtask,loading,disabled-by-default-devtools.timeline.frame,disabled-by-default-devtools.timeline",
                transferMode: "ReportEvents"
            });
        } catch (e) { result.errors.push("Tracing.start: " + e.message); }
        try {
            await cdp.send("Page.startScreencast", { format: "png", quality: 75, maxWidth: 891, maxHeight: 661, everyNthFrame: 1 });
        } catch (e) { result.errors.push("startScreencast: " + e.message); }

        // wait for page_stable_received in log
        const waitStart = Date.now();
        while (Date.now() - waitStart < TIMEOUT_MS) {
            consume(logTail.poll());
            if (native.page_stable_received !== undefined) break;
            if (child.exitCode !== null) break;
            await sleep(12);
        }
        const stableLogMs = Date.now() - launchEpoch;
        await sleep(HOLD_MS);
        consume(logTail.poll());

        // collect runtime data
        try {
            const evalRes = await cdp.send("Runtime.evaluate", {
                expression: `(function(){
                    var out={};
                    out.ready=!!(window.__ztrayit&&window.__ztrayit.ready);
                    out.perf=(window.__ztrayit&&window.__ztrayit.perf)?window.__ztrayit.perf:null;
                    out.visibility=document.visibilityState;
                    out.initialUi=window.__ZTRAYIT_INITIAL_UI||null;
                    out.initialBg=window.__ZTRAYIT_INITIAL_BG||null;
                    out.dpr=window.devicePixelRatio;
                    out.innerWidth=window.innerWidth; out.innerHeight=window.innerHeight;
                    out.timing={now:performance.now(),timeOrigin:performance.timeOrigin};
                    try{out.paints=performance.getEntriesByType('paint').map(function(e){return {name:e.name,startTime:e.startTime,duration:e.duration};});}catch(e){out.paintsError=String(e);}
                    try{out.lcp=performance.getEntriesByType('largest-contentful-paint').map(function(e){return {startTime:e.startTime,renderTime:e.renderTime,loadTime:e.loadTime,size:e.size};});}catch(e){}
                    try{out.nav=(function(){var e=performance.getEntriesByType('navigation')[0];if(!e)return null;return {fetchStart:e.fetchStart,domainLookupStart:e.domainLookupStart,connectStart:e.connectStart,responseStart:e.responseStart,responseEnd:e.responseEnd,domInteractive:e.domInteractive,domContentLoadedEventStart:e.domContentLoadedEventStart,domContentLoadedEventEnd:e.domContentLoadedEventEnd,loadEventStart:e.loadEventStart,loadEventEnd:e.loadEventEnd};})();}catch(e){}
                    out.longTasks=window.__r276LongTasks||[];
                    out.longTasksError=window.__r276LongTasksError||null;
                    try{out.uiLoader=window.__ztUiLoader&&typeof window.__ztUiLoader.getSummary==='function'?window.__ztUiLoader.getSummary():null;}catch(e){out.uiLoaderError=String(e);}
                    try{out.dom={all:document.querySelectorAll('*').length,tabs:document.querySelectorAll('zui-tab').length,tabpages:document.querySelectorAll('zui-tabpage').length,grids:document.querySelectorAll('zui-grid').length,bodyChildren:document.body?document.body.children.length:0,appChildren:document.getElementById('app')?document.getElementById('app').children.length:0};}catch(e){}
                    try{out.tabpages=Array.prototype.map.call(document.querySelectorAll('zui-tabpage'),function(el){var r=el.getBoundingClientRect();var cs=getComputedStyle(el);return {id:el.id||'',active:el.hasAttribute('active'),display:cs.display,visibility:cs.visibility,w:r.width,h:r.height,x:r.x,y:r.y};});}catch(e){}
                    try{out.errors=(window.__ztrayit&&window.__ztrayit.errors)?window.__ztrayit.errors.slice():[];}catch(e){}
                    return JSON.stringify(out);
                })()`,
                returnByValue: true
            });
            result.evalData = evalRes && evalRes.result && typeof evalRes.result.value === "string" ? JSON.parse(evalRes.result.value) : evalRes;
        } catch (e) { result.errors.push("eval: " + e.message); }

        try {
            const met = await cdp.send("Performance.getMetrics");
            const m = {};
            if (met && Array.isArray(met.metrics)) for (const x of met.metrics) m[x.name] = x.value;
            result.metrics = m;
        } catch (e) { result.errors.push("getMetrics: " + e.message); }

        try { await cdp.send("Page.stopScreencast"); } catch (e) { }
        try {
            await cdp.send("Tracing.end");
            const tEnd = Date.now();
            while (!tracingDone && Date.now() - tEnd < 2500) await sleep(30);
        } catch (e) { result.errors.push("Tracing.end: " + e.message); }
        await sleep(120);
        await gracefulExit();
    } catch (e) {
        result.errors.push("main: " + (e && e.message || String(e)));
    } finally {
        if (cdp) cdp.close();
        if (!exitInfo) { try { await gracefulExit(); } catch (e) { result.errors.push("gracefulExit: " + (e && e.message || String(e))); } }
        await sleep(150);
        killSuffixChildren(SUFFIX);
        // drain log
        try { consume(logTail.poll()); } catch (e) { }
    }

    result.native = native;
    result.nativeEpoch = nativeEpoch;
    result.page = page;
    result.uiReady = uiReady;
    result.rawLogLines = pidLines.length;
    result.exit = exitInfo || null;
    result.stableLogMsSinceLaunch = native.page_stable_received !== undefined ? null : null;

    // classify screencast frames relative to process_start epoch
    const startEpoch = nativeEpoch.process_start;
    for (const f of frameMeta) {
        f.relNativeMs = (typeof startEpoch === "number") ? Math.round((f.tsEpochMs - startEpoch) * 10) / 10 : null;
        if (result.attach && f.tsEpochMs) f.relAttachMs = Math.round((f.tsEpochMs - result.attach.epochMs) * 10) / 10;
    }
    result.frames = frameMeta;
    result.traceEventCount = traceEvents.length;
    // compact trace summary: notable events with dur >= 5ms (trace dur is microseconds)
    try {
        const notable = [];
        const counts = {};
        for (const ev of traceEvents) {
            if (typeof ev.name === "string") counts[ev.name] = (counts[ev.name] || 0) + 1;
            if (typeof ev.dur === "number" && ev.dur >= 5000) {
                notable.push({ name: ev.name, cat: ev.cat, ph: ev.ph, ts: ev.ts, durMs: Math.round(ev.dur / 100) / 10, pid: ev.pid, tid: ev.tid, args: ev.args ? undefined : undefined });
            }
        }
        notable.sort((a, b) => b.durMs - a.durMs);
        result.traceSummary = {
            topCounts: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 40),
            slowEvents: notable.slice(0, 80)
        };
    } catch (e) { result.traceSummary = { error: String(e) }; }
    const traceFile = "cdp-" + TAG + "-trace.json";
    try { fs.writeFileSync(path.join(OUT, traceFile), JSON.stringify({ traceEvents: traceEvents.length, events: traceEvents }), "utf8"); result.traceFile = traceFile; } catch (e) { }

    const ex = result.exit || { graceful: false, trayShutdown: false, forced: false, exitMs: -1, msgHwnd: null, posted: false, trayNimDeleteLines: 0 };
    fs.writeFileSync(path.join(RAW_DIR, TAG + ".txt"), [
        "SAMPLE tag=" + TAG + " cdpPort=" + PORT + " suffix=" + SUFFIX + " cacheDir=" + CACHE_DIR + " pid=" + pid + " stable=" + (native.page_stable_received !== undefined) + " launchEpochMs=" + launchEpoch,
        "FINGERPRINT exeSha=" + require("crypto").createHash("sha256").update(fs.readFileSync(EXE)).digest("hex"),
        "EXIT graceful=" + ex.graceful + " trayShutdown=" + ex.trayShutdown + " forced=" + ex.forced + " exitMs=" + ex.exitMs + " msgHwnd=" + ex.msgHwnd + " posted=" + ex.posted + " exitGate=" + (ex.trayShutdown ? "TrayIconManager.shutdown" : "none") + " trayNimDeleteLines=" + (ex.trayNimDeleteLines || 0),
        ...pidLines
    ].join("\n"), "utf8");
    fs.writeFileSync(path.join(OUT, "cdp-" + TAG + "-summary.json"), JSON.stringify(result, null, 2), "utf8");
    console.log("CDP_DONE tag=" + TAG + " pid=" + pid + " version=" + (result.targets && result.targets.length) + " frames=" + frameMeta.length + " traceEvents=" + traceEvents.length + " stableName=" + (native.page_stable_received !== undefined) + " errors=" + result.errors.length + " exitGraceful=" + (result.exit && result.exit.graceful) + " trayShutdown=" + (result.exit && result.exit.trayShutdown) + " forced=" + (result.exit && result.exit.forced));
    if (result.errors.length) console.log("errors: " + result.errors.join(" | "));
    if (result.evalData) console.log("paints=" + JSON.stringify(result.evalData.paints) + " longTasks=" + JSON.stringify(result.evalData.longTasks) + " dom=" + JSON.stringify(result.evalData.dom));
    if (result.traceSummary) console.log("traceTop=" + JSON.stringify(result.traceSummary.slowEvents.slice(0, 12)));
}
main().catch((e) => { console.error("FATAL " + (e && e.stack || e)); process.exit(1); });
