/* Parse tests/real-perf.ps1 raw sample files and print medians (native QPC + renderer performance.now).
   Usage: node tests/real-perf-report.cjs [sample-dir] [--json] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const dirArg = process.argv.find((a) => !a.startsWith("--") && a !== process.argv[0] && a !== process.argv[1]);
const DIR = path.resolve(ROOT, dirArg || "tests/reports/real-perf-2026-12-15");
const AS_JSON = process.argv.includes("--json");

function median(nums) {
    const a = nums.filter((n) => typeof n === "number" && isFinite(n)).slice().sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function round(v, d) { if (v === null || v === undefined || !isFinite(v)) return null; const f = Math.pow(10, d === undefined ? 3 : d); return Math.round(v * f) / f; }
function parseSample(file) {
    const lines = fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/);
    const out = { file: path.basename(file), native: {}, nativeDetail: {}, page: null, physical: null, minProbe: null, enlargedProbe: null, header: null };
    for (const line of lines) {
        if (line.startsWith("SAMPLE ")) {
            const h = {};
            for (const m of line.slice(7).matchAll(/(\w+)=([^\s]+)/g)) h[m[1]] = m[2];
            out.header = h;
        } else if (line.startsWith("PHYSICAL ")) {
            out.physical = line;
        } else if (line.startsWith("MINSIZE_PROBE ")) {
            out.minProbe = line;
        } else if (line.startsWith("ENLARGED_PROBE ")) {
            out.enlargedProbe = line;
        } else if (line.includes("[ZTperf] native ")) {
            const rest = line.slice(line.indexOf("[ZTperf] native ") + "[ZTperf] native ".length);
            const sp = rest.indexOf(" ");
            const stage = sp >= 0 ? rest.slice(0, sp) : rest;
            const tm = /tMs=([-0-9.]+)/.exec(rest);
            if (tm) {
                out.native[stage] = parseFloat(tm[1]);
                const di = rest.indexOf("tMs=");
                out.nativeDetail[stage] = di >= 0 ? rest.slice(di) : rest;
            }
        } else if (line.includes("[ZTperf] page ")) {
            const jsonText = line.slice(line.indexOf("[ZTperf] page ") + "[ZTperf] page ".length);
            try { out.page = JSON.parse(jsonText); } catch (e) { out.pageError = String(e && e.message || e); }
        }
    }
    return out;
}
function groupMedian(samples, getter) {
    const vals = samples.map(getter);
    return { median: round(median(vals), 3), min: round(Math.min(...vals), 3), max: round(Math.max(...vals), 3), values: vals.map((v) => round(v, 3)) };
}

const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".txt"));
const samples = files.map((f) => parseSample(path.join(DIR, f)));
const cold = samples.filter((s) => /^cold-\d+\.txt$/.test(s.file));
const warm = samples.filter((s) => /^warm-\d+\.txt$/.test(s.file));
const dpi = samples.filter((s) => /^dpi-.*\.txt$/.test(s.file));

const nativeStages = [
    "process_start", "config_and_logger_ready", "single_instance_acquired", "data_loaded",
    "webui_initialize_begin", "webview2_env_begin", "webview2_env_create_begin", "webview2_env_ready",
    "webview2_controller_create_begin", "webui_initialize_done", "app_initialized", "webui_show",
    "webview2_controller_ready", "webview2_navigate_issued", "native_bootstrap_begin", "native_bootstrap_done",
    "webview2_domcontentloaded", "webview2_on_native_ready_injected", "page_stable_received"
];
const markNames = [
    "dom_script_start", "zi18n_eval_end", "bridge_eval_start", "bridge_eval_end",
    "app_js_eval_start", "app_js_eval_end", "riot_runtime_eval_start", "riot_runtime_eval_end",
    "zui_app_eval_start", "zui_app_eval_end", "app_boot_eval_start", "app_boot_eval_end",
    "native_ready", "dom_content_loaded", "bridge_all_ready", "riot_mount_start",
    "component_mount_start", "bootstrap_request_start", "bootstrap_data_ready",
    "apply_bootstrap_done", "component_render_done", "riot_mount_end", "raf1", "page_stable"
];
const navNames = ["responseStart", "responseEnd", "domInteractive", "domContentLoadedEventStart", "domContentLoadedEventEnd", "loadEventStart", "loadEventEnd"];

const derivedFns = {
    "nav_responseStart(responseStart)": (p) => p.nav && p.nav.responseStart,
    "zi18n 加载/解析/执行": (p) => p.marks.zi18n_eval_end - p.marks.dom_script_start,
    "bridge.js 加载/解析/执行": (p) => p.marks.bridge_eval_end - p.marks.bridge_eval_start,
    "app.js 加载/解析/执行": (p) => p.marks.app_js_eval_end - p.marks.app_js_eval_start,
    "riot.runtime.js 加载/解析/执行": (p) => p.marks.riot_runtime_eval_end - p.marks.riot_runtime_eval_start,
    "zui-app 产物 加载/解析/执行(含注册)": (p) => p.marks.zui_app_eval_end - p.marks.zui_app_eval_start,
    "app-boot.js 加载/解析/执行": (p) => p.marks.app_boot_eval_end - p.marks.app_boot_eval_start,
    "脚本区总跨度 dom_script_start→app_boot_eval_end": (p) => p.marks.app_boot_eval_end - p.marks.dom_script_start,
    "native_ready→dom_content_loaded": (p) => p.marks.dom_content_loaded - p.marks.native_ready,
    "bridge_all_ready→riot_mount_start": (p) => p.marks.riot_mount_start - p.marks.bridge_all_ready,
    "riot_mount_start→component_mount_start": (p) => p.marks.component_mount_start - p.marks.riot_mount_start,
    "component_mount_start→bootstrap_request_start": (p) => p.marks.bootstrap_request_start - p.marks.component_mount_start,
    "bootstrap 原生数据请求→返回(含JSON解析)": (p) => p.marks.bootstrap_data_ready - p.marks.bootstrap_request_start,
    "bootstrap_data_ready→apply_bootstrap_done": (p) => p.marks.apply_bootstrap_done - p.marks.bootstrap_data_ready,
    "component_mount_start→component_render_done": (p) => p.marks.component_render_done - p.marks.component_mount_start,
    "riot_mount_start→riot_mount_end": (p) => p.marks.riot_mount_end - p.marks.riot_mount_start,
    "riot_mount_end→raf1": (p) => p.marks.raf1 - p.marks.riot_mount_end,
    "raf1→page_stable": (p) => p.marks.page_stable - p.marks.raf1,
    "page_stable(距文档timeOrigin)": (p) => p.marks.page_stable
};

function summarize(group) {
    const sum = { count: group.length };
    sum.native = {};
    for (const st of nativeStages) {
        const vals = group.map((s) => s.native[st]).filter((v) => typeof v === "number");
        if (vals.length) sum.native[st] = groupMedian(group, (s) => s.native[st]);
    }
    const nativeSpansFn = {
        "config_logger_ready": (n) => n.config_and_logger_ready - n.process_start,
        "data_loaded_from_logger": (n) => n.data_loaded - n.config_and_logger_ready,
        "data_loaded_to_webui_init_begin": (n) => n.webui_initialize_begin - n.data_loaded,
        "webui_initialize_span": (n) => n.webui_initialize_done - n.webui_initialize_begin,
        "env_create_to_env_ready": (n) => n.webview2_env_ready - n.webview2_env_create_begin,
        "controller_create_to_ready": (n) => n.webview2_controller_ready - n.webview2_controller_create_begin,
        "controller_ready_to_navigate": (n) => n.webview2_navigate_issued - n.webview2_controller_ready,
        "navigate_to_bootstrap_begin": (n) => n.native_bootstrap_begin - n.webview2_navigate_issued,
        "native_bootstrap_span": (n) => n.native_bootstrap_done - n.native_bootstrap_begin,
        "bootstrap_done_to_page_stable_received": (n) => n.page_stable_received - n.native_bootstrap_done,
        "controller_ready_to_page_stable_received": (n) => n.page_stable_received - n.webview2_controller_ready,
        "process_start_to_page_stable_received": (n) => n.page_stable_received - n.process_start
    };
    sum.nativeSpans = {};
    for (const k of Object.keys(nativeSpansFn)) {
        const f = nativeSpansFn[k];
        const g = group.filter((s) => typeof f(s.native) === "number" && isFinite(f(s.native)));
        if (g.length) sum.nativeSpans[k] = groupMedian(g, (s) => f(s.native));
    }
    sum.derived = {};
    for (const k of Object.keys(derivedFns)) {
        const f = derivedFns[k];
        const vals = group.map((s) => s.page && f(s.page)).filter((v) => typeof v === "number" && isFinite(v));
        if (vals.length) sum.derived[k] = groupMedian(group.filter((s) => s.page && typeof f(s.page) === "number" && isFinite(f(s.page))), (s) => f(s.page));
    }
    sum.nav = {};
    for (const n of navNames) {
        const g = group.filter((s) => s.page && s.page.nav && typeof s.page.nav[n] === "number");
        if (g.length) sum.nav[n] = groupMedian(g, (s) => s.page.nav[n]);
    }
    // cross-domain alignment: renderer page_stable absolute epoch vs native process_start epoch / received epoch
    const alignedTotals = [];
    const alignDeltas = [];
    const nativeTotals = [];
    for (const s of group) {
        if (!s.page || !s.native) continue;
        const ps = s.page.marks && s.page.marks.page_stable;
        const recv = s.native.page_stable_received;
        const startEpoch = s.page.marks && s.page.timeOriginMs;
        const nativeStartEpoch = s.nativeDetail && s.nativeDetail.process_start ? parseFloat((/epochMs=([-0-9.]+)/.exec(s.nativeDetail.process_start) || [])[1]) : null;
        const nativeRecvEpoch = s.nativeDetail && s.nativeDetail.page_stable_received ? parseFloat((/epochMs=([-0-9.]+)/.exec(s.nativeDetail.page_stable_received) || [])[1]) : null;
        if (typeof ps === "number" && typeof s.native.page_stable_received === "number") nativeTotals.push(s.native.page_stable_received);
        if (typeof ps === "number" && typeof startEpoch === "number" && nativeStartEpoch !== null) {
            const stableEpoch = startEpoch + ps;
            alignedTotals.push(stableEpoch - nativeStartEpoch);
            if (nativeRecvEpoch !== null) alignDeltas.push(nativeRecvEpoch - stableEpoch);
        }
    }
    if (nativeTotals.length) sum.nativeTotalToPageStableReceived = { median: round(median(nativeTotals), 3), min: round(Math.min(...nativeTotals), 3), max: round(Math.max(...nativeTotals), 3), values: nativeTotals.map((v) => round(v, 3)) };
    if (alignedTotals.length) sum.alignedRendererTotal = { median: round(median(alignedTotals), 3), min: round(Math.min(...alignedTotals), 3), max: round(Math.max(...alignedTotals), 3), values: alignedTotals.map((v) => round(v, 3)) };
    if (alignDeltas.length) sum.alignDeltaNativeRecvMinusRendererStableEpoch = { median: round(median(alignDeltas), 3), values: alignDeltas.map((v) => round(v, 3)) };
    sum.page = group.map((s) => s.page).filter(Boolean).map((p) => ({
        dpr: p.dpr, innerWidth: p.innerWidth, innerHeight: p.innerHeight, visibility: p.visibility,
        ready: p.ready, errors: p.errors, version: p.perf && p.perf.riot, mountMs: round(p.perf && p.perf.mountMs, 3)
    }));
    return sum;
}
const dpiSummary = dpi.map((s) => {
    const p = s.page || {};
    const cr = /rasterizationScale=([0-9.]+)/.exec(s.nativeDetail.webview2_controller_ready || "");
    const hd = /hwndDpi=(\d+)/.exec(s.nativeDetail.webview2_controller_ready || "");
    return {
        file: s.file, tag: s.header && s.header.tag, scale: s.header && s.header.scale,
        rasterizationScale: cr ? parseFloat(cr[1]) : null,
        dpr: p.dpr, cssViewport: p.innerWidth + "x" + p.innerHeight,
        visualViewportScale: p.visualViewport && p.visualViewport.scale,
        cssScreen: p.screen ? p.screen.width + "x" + p.screen.height : null,
        ready: p.ready, errors: p.errors ? p.errors.length : null, visibility: p.visibility,
        nativeGetDpiForWindow: hd ? parseInt(hd[1], 10) : null,
        nativePageStableReceivedDpi: (/hwndDpi=(\d+)/.exec(s.nativeDetail.page_stable_received || "") || [])[1] || null,
        physical: s.physical, minProbe: s.minProbe, enlargedProbe: s.enlargedProbe,
        nativeTotalMs: round(s.native.page_stable_received, 3),
        rendererStableMs: round(p.marks && p.marks.page_stable, 3)
    };
});
const result = { dir: DIR, cold: summarize(cold), warm: summarize(warm), dpi: dpiSummary };
if (AS_JSON) {
    console.log(JSON.stringify(result, null, 2));
} else {
    function table(title, obj) {
        console.log("\n## " + title);
        for (const k of Object.keys(obj)) {
            if (!obj[k] || typeof obj[k] !== "object") continue;
            console.log(k + ": " + JSON.stringify(obj[k]));
        }
    }
    console.log("DIR=" + DIR + " samples cold=" + cold.length + " warm=" + warm.length + " dpi=" + dpi.length);
    for (const name of ["cold", "warm"]) {
        const s = result[name];
        console.log("\n=== " + name.toUpperCase() + " n=" + s.count + " ===");
        console.log("nativeTotalMs(page_stable_received): " + JSON.stringify(s.nativeTotalToPageStableReceived));
        console.log("alignedRendererTotalMs: " + JSON.stringify(s.alignedRendererTotal));
        console.log("alignDeltaNativeRecvMinusRendererStableEpoch: " + JSON.stringify(s.alignDeltaNativeRecvMinusRendererStableEpoch));
        console.log("-- native stages --");
        for (const k of Object.keys(s.native)) if (k !== "process_start") console.log(k + ": median=" + s.native[k].median + " [" + s.native[k].min + "," + s.native[k].max + "] vals=" + JSON.stringify(s.native[k].values));
        console.log("-- native derived spans --");
        for (const k of Object.keys(s.nativeSpans)) console.log(k + ": median=" + s.nativeSpans[k].median + " [" + s.nativeSpans[k].min + "," + s.nativeSpans[k].max + "] vals=" + JSON.stringify(s.nativeSpans[k].values));
        console.log("-- renderer derived --");
        for (const k of Object.keys(s.derived)) console.log(k + ": median=" + s.derived[k].median + " [" + s.derived[k].min + "," + s.derived[k].max + "] vals=" + JSON.stringify(s.derived[k].values));
        console.log("-- nav --");
        for (const k of Object.keys(s.nav)) console.log(k + ": median=" + s.nav[k].median + " [" + s.nav[k].min + "," + s.nav[k].max + "]");
        console.log("-- page flags --");
        console.log(JSON.stringify(s.page));
    }
    console.log("\n=== DPI SIM (process-local RasterizationScale) ===");
    for (const d of dpiSummary) console.log(JSON.stringify(d));
}
