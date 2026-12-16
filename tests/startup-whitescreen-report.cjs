/* Summarize tests/reports/startup-r276 raw samples (created by tests/startup-whitescreen-real.ps1).
   Usage: node tests/startup-whitescreen-report.cjs [report-dir] [--json] [--md] */
"use strict";
const fs = require("fs");
const path = require("path");
const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const dirArg = args.find((a) => !a.startsWith("--"));
const DIR = path.resolve(ROOT, dirArg || "tests/reports/startup-r276");
const AS_JSON = args.includes("--json");
const AS_MD = args.includes("--md");

function median(nums) {
    const a = nums.filter((n) => typeof n === "number" && isFinite(n)).sort((x, y) => x - y);
    if (!a.length) return null;
    const m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function round(v, d) { if (v === null || v === undefined || !isFinite(v)) return null; const f = Math.pow(10, d === undefined ? 1 : d); return Math.round(v * f) / f; }
function stat(values) {
    const vals = values.filter((v) => typeof v === "number" && isFinite(v));
    if (!vals.length) return null;
    const s = vals.slice().sort((a, b) => a - b);
    return {
        n: vals.length,
        median: round(median(vals), 1),
        min: round(s[0], 1),
        max: round(s[s.length - 1], 1),
        values: vals.map((v) => round(v, 1))
    };
}
function parseRaw(file) {
    const lines = fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/);
    const out = { tag: path.basename(file, ".txt"), header: {}, cacheVerify: {}, frameSummary: {}, native: {}, nativeEpoch: {}, nativeDetail: {}, nativeDetailFields: {}, page: null, uiReady: null };
    for (const line of lines) {
        if (line.startsWith("SAMPLE ")) {
            for (const m of line.slice(7).matchAll(/(\w+)=([^\s]+)/g)) out.header[m[1]] = m[2];
        } else if (line.startsWith("CACHE_VERIFY ")) {
            for (const m of line.slice(13).matchAll(/(\w+)=([^\s]*)/g)) {
                const v = m[2];
                out.cacheVerify[m[1]] = v === "True" ? true : v === "False" ? false : (isFinite(v) && v !== "" ? Number(v) : v);
            }
        } else if (line.startsWith("FRAME_SUMMARY ")) {
            for (const m of line.slice(14).matchAll(/(\w+)=([^\s]+)/g)) {
                const v = m[2];
                out.frameSummary[m[1]] = v === "True" ? true : v === "False" ? false : (isFinite(v) && v !== "" ? Number(v) : v);
            }
        } else if (line.includes("[ZTperf] native ")) {
            const rest = line.slice(line.indexOf("[ZTperf] native ") + 16);
            const sp = rest.indexOf(" ");
            const stage = sp >= 0 ? rest.slice(0, sp) : rest;
            const tm = /tMs=([-0-9.]+)/.exec(rest);
            const em = /epochMs=([-0-9.]+)/.exec(rest);
            if (tm) out.native[stage] = parseFloat(tm[1]);
            if (em) out.nativeEpoch[stage] = parseFloat(em[1]);
            const di = rest.indexOf("tMs=");
            if (di >= 0) out.nativeDetail[stage] = rest.slice(di);
            const fields = {};
            for (const m of rest.slice(di >= 0 ? di : 0).matchAll(/([A-Za-z_][A-Za-z0-9_]*)=([-0-9A-Za-z.#]+)/g)) {
                if (m[1] === "tMs" || m[1] === "epochMs") continue;
                const num = Number(m[2]);
                fields[m[1]] = isFinite(num) && m[2] !== "" ? num : m[2];
            }
            out.nativeDetailFields[stage] = fields;
        } else if (line.includes("[ZTperf] page ")) {
            try { out.page = JSON.parse(line.slice(line.indexOf("[ZTperf] page ") + 14)); } catch (e) { out.pageError = String(e.message || e); }
        } else if (line.includes("[ZTui] ready ")) {
            try { out.uiReady = JSON.parse(line.slice(line.indexOf("[ZTui] ready ") + 14)); } catch (e) { }
        }
    }
    return out;
}

const rawDir = path.join(DIR, "raw");
const files = fs.readdirSync(rawDir).filter((f) => f.endsWith(".txt")).sort();
const samples = files.map((f) => parseRaw(path.join(rawDir, f)));
const groupDefs = {
    "prime-warm": (t) => /^prime-warm-\d+$/.test(t),
    "warm": (t) => /^warm-\d+$/.test(t),
    "cold-ui": (t) => /^cold-ui-\d+$/.test(t),
    "cold-wv": (t) => /^cold-wv-\d+$/.test(t),
    "cold-both": (t) => /^cold-both-\d+$/.test(t)
};

const nativeStageNames = [
    "process_start", "config_and_logger_ready", "single_instance_acquired", "data_loaded",
    "webui_initialize_begin", "webview2_env_begin", "webview2_env_create_begin", "webview2_env_ready",
    "webview2_controller_create_begin", "webui_initialize_done", "app_initialized", "webui_show",
    "webview2_controller_ready", "webview2_navigate_issued", "native_bootstrap_begin", "native_bootstrap_done",
    "webview2_domcontentloaded", "webview2_on_native_ready_injected", "page_stable_received"
];
const nativeSpanDefs = {
    "process_start→webui_initialize_begin (pre WebUI init)": (s) => s.native.webui_initialize_begin - s.native.process_start,
    "webui_initialize_begin→webview2_env_begin": (s) => s.native.webview2_env_begin - s.native.webui_initialize_begin,
    "webview2_env_create_begin→env_ready (env wait)": (s) => s.native.webview2_env_ready - s.native.webview2_env_create_begin,
    "webview2_env_ready→controller_create_begin": (s) => s.native.webview2_controller_create_begin - s.native.webview2_env_ready,
    "webview2_controller_create_begin→controller_ready": (s) => s.native.webview2_controller_ready - s.native.webview2_controller_create_begin,
    "webui_initialize_done→webui_show": (s) => s.native.webui_show - s.native.webui_initialize_done,
    "webui_show→app_initialized": (s) => s.native.app_initialized - s.native.webui_show,
    "webui_show→controller_ready": (s) => s.native.webview2_controller_ready - s.native.webui_show,
    "controller_ready→navigate_issued": (s) => s.native.webview2_navigate_issued - s.native.webview2_controller_ready,
    "navigate_issued→domcontentloaded": (s) => s.native.webview2_domcontentloaded - s.native.webview2_navigate_issued,
    "domcontentloaded→native_bootstrap_begin": (s) => s.native.native_bootstrap_begin - s.native.webview2_domcontentloaded,
    "native_bootstrap_begin→native_bootstrap_done": (s) => s.native.native_bootstrap_done - s.native.native_bootstrap_begin,
    "native_bootstrap_done→page_stable_received": (s) => s.native.page_stable_received - s.native.native_bootstrap_done,
    "webview2_domcontentloaded→page_stable_received": (s) => s.native.page_stable_received - s.native.webview2_domcontentloaded,
    "webui_show→page_stable_received": (s) => s.native.page_stable_received - s.native.webui_show,
    "process_start→page_stable_received": (s) => s.native.page_stable_received - s.native.process_start
};
const pageMarkNames = [
    "dom_script_start", "zi18n_eval_end", "znative_eval_start", "znative_eval_end",
    "app_js_eval_start", "app_js_eval_end", "riot_runtime_eval_start", "riot_runtime_eval_end",
    "ui_loader_eval_start", "ui_loader_eval_end", "app_boot_eval_start", "app_boot_eval_end",
    "native_ready", "dom_content_loaded", "all_ready", "ui_start", "ui_sources_read_done",
    "ui_sources_verified_done", "ui_cache_read_done", "ui_cache_validated_done", "ui_cache_import_done",
    "ui_compiler_request_begin", "ui_compiler_read_done", "ui_compiler_worker_ready", "ui_compile_done", "ui_compiled_import_done", "ui_cache_write_done",
    "ui_register_done", "ui_ready", "riot_mount_start", "component_mount_start",
    "bootstrap_request_start", "bootstrap_data_ready", "apply_bootstrap_done",
    "component_render_done", "riot_mount_end", "app_ready_flush", "raf1", "page_stable"
];
const pageDerivedDefs = {
    "dom_script_start→ui_start (scripts parse/eval)": (s) => s.page.marks.ui_start - s.page.marks.dom_script_start,
    "sourceRead (ui_start→sources_read_done)": (s) => s.page.marks.ui_sources_read_done - s.page.marks.ui_start,
    "sourceVerify (read_done→verified_done)": (s) => s.page.marks.ui_sources_verified_done - s.page.marks.ui_sources_read_done,
    "cacheRead (verified_done→cache_read_done)": (s) => s.page.marks.ui_cache_read_done - s.page.marks.ui_sources_verified_done,
    "cacheValidate (read_done→validated_done)": (s) => s.page.marks.ui_cache_validated_done - s.page.marks.ui_cache_read_done,
    "cacheImport (validated_done→import_done)": (s) => s.page.marks.ui_cache_import_done - s.page.marks.ui_cache_validated_done,
    "compilerRead (request_begin→read_done)": (s) => s.page.marks.ui_compiler_read_done - s.page.marks.ui_compiler_request_begin,
    "compilerWorker (read_done→worker_ready)": (s) => s.page.marks.ui_compiler_worker_ready - s.page.marks.ui_compiler_read_done,
    "compile (worker_ready→compile_done)": (s) => s.page.marks.ui_compile_done - s.page.marks.ui_compiler_worker_ready,
    "compiledImport (compile_done→compiled_import_done)": (s) => s.page.marks.ui_compiled_import_done - s.page.marks.ui_compile_done,
    "cacheWrite (compiled_import_done→cache_write_done)": (s) => s.page.marks.ui_cache_write_done - s.page.marks.ui_compiled_import_done,
    "register (write_done→register_done)": (s) => s.page.marks.ui_register_done - s.page.marks.ui_cache_write_done,
    "loader total (ui_start→ui_ready)": (s) => s.page.marks.ui_ready - s.page.marks.ui_start,
    "mount pre (ui_ready→riot_mount_start)": (s) => s.page.marks.riot_mount_start - s.page.marks.ui_ready,
    "riot_mount_start→component_mount_start": (s) => s.page.marks.component_mount_start - s.page.marks.riot_mount_start,
    "component_mount_start→bootstrap_request_start": (s) => s.page.marks.bootstrap_request_start - s.page.marks.component_mount_start,
    "bootstrap bridge (request_start→data_ready)": (s) => s.page.marks.bootstrap_data_ready - s.page.marks.bootstrap_request_start,
    "apply bootstrap (data_ready→apply_done)": (s) => s.page.marks.apply_bootstrap_done - s.page.marks.bootstrap_data_ready,
    "render remaining (apply_done→component_render_done)": (s) => s.page.marks.component_render_done - s.page.marks.apply_bootstrap_done,
    "mount total (riot_mount_start→riot_mount_end)": (s) => s.page.marks.riot_mount_end - s.page.marks.riot_mount_start,
    "riot_mount_end→raf1": (s) => s.page.marks.raf1 - s.page.marks.riot_mount_end,
    "raf1→page_stable": (s) => s.page.marks.page_stable - s.page.marks.raf1,
    "page_stable (since navigation timeOrigin)": (s) => s.page.marks.page_stable
};
const loaderFields = ["totalMs", "sourceReadMs", "sourceVerifyMs", "cacheReadMs", "cacheValidateMs", "cacheImportMs", "compilerReadMs", "compilerWorkerMs", "compilerLoadMs", "compileMs", "compiledImportMs", "cacheWriteMs", "registerMs"];

function summarizeGroup(group) {
    const res = { count: group.length, tags: group.map((s) => s.tag), verifyOkAll: group.every((s) => s.cacheVerify.ok === true), cacheVerify: group.map((s) => ({ tag: s.tag, ok: s.cacheVerify.ok, mode: s.cacheVerify.mode, cacheHits: s.cacheVerify.cacheHits, totalComponents: s.cacheVerify.totalComponents, compiledCount: s.cacheVerify.compiledCount, udfBeforeExists: s.header.udfBeforeExists })) };
    res.native = {};
    for (const st of nativeStageNames) {
        const vals = group.map((s) => s.native[st]);
        if (vals.some((v) => typeof v === "number")) res.native[st] = stat(vals);
    }
    res.nativeSpans = {};
    for (const k of Object.keys(nativeSpanDefs)) res.nativeSpans[k] = stat(group.map(nativeSpanDefs[k]));
    res.pageMarks = {};
    for (const m of pageMarkNames) {
        const vals = group.map((s) => s.page && s.page.marks && s.page.marks[m]);
        if (vals.some((v) => typeof v === "number")) res.pageMarks[m] = stat(vals);
    }
    res.pageDerived = {};
    for (const k of Object.keys(pageDerivedDefs)) res.pageDerived[k] = stat(group.map((s) => s.page ? pageDerivedDefs[k](s) : null));
    res.loader = {};
    for (const f of loaderFields) res.loader[f] = stat(group.map((s) => s.uiReady ? s.uiReady[f] : null));
    res.loaderMeta = { mode: [...new Set(group.map((s) => s.uiReady && s.uiReady.mode))], cacheHits: group.map((s) => s.uiReady && s.uiReady.cacheHits), totalComponents: group.map((s) => s.uiReady && s.uiReady.totalComponents), compiledCount: group.map((s) => s.uiReady && s.uiReady.compiledCount) };
    // r276 native cache read/bridge breakdown marks (only present when newly instrumented exe + perf trace)
    res.cacheBreakdown = {};
    const breakdownStages = {
        "native_ui_cache_read_breakdown": ["fileReadMs", "decodeMs", "setStringMs", "cmdTotalMs", "bytes", "textChars"],
        "native_call_ui_cache_read_end": ["handlerMs"],
        "native_ui_cache_bridge_breakdown": ["parseArgMs", "callbackMs", "serializeResultMs", "resultUtf8Bytes", "invokeTotalMs"],
        "native_ui_cache_result_bstr": ["utf8ToUtf16AndBstrMs", "resultUtf8Bytes"]
    };
    for (const st of Object.keys(breakdownStages)) {
        const flds = {};
        for (const f of breakdownStages[st]) {
            const vals = group.map((s) => s.nativeDetailFields && s.nativeDetailFields[st] ? s.nativeDetailFields[st][f] : null);
            if (vals.some((v) => typeof v === "number")) flds[f] = stat(vals);
        }
        if (Object.keys(flds).length) res.cacheBreakdown[st] = flds;
    }

    // Cross-domain: frame sampler timestamps converted to native process_start-relative ms.
    const frameRel = { visible: [], white: [], nonWhite: [], finalLike: [], whiteDuration: [], visibleToFinal: [] };
    const aligned = [];
    for (const s of group) {
        const fsx = s.frameSummary || {};
        const samplerEpoch = fsx.samplerEpochMs;
        const startEpoch = s.nativeEpoch.process_start;
        if (typeof samplerEpoch === "number" && typeof startEpoch === "number") {
            const rel = (t) => (typeof t === "number" && t >= 0) ? (samplerEpoch + t) - startEpoch : null;
            const v = rel(fsx.tFirstVisibleMs), w = rel(fsx.tFirstWhiteMs), nw = rel(fsx.tFirstNonWhiteMs), fl = rel(fsx.tFinalLikeMs);
            frameRel.visible.push(v); frameRel.white.push(w); frameRel.nonWhite.push(nw); frameRel.finalLike.push(fl);
            if (typeof fsx.tFirstNonWhiteMs === "number" && typeof fsx.tFirstWhiteMs === "number") frameRel.whiteDuration.push(fsx.tFirstNonWhiteMs - fsx.tFirstWhiteMs);
            if (typeof fsx.tFinalLikeMs === "number" && typeof fsx.tFirstVisibleMs === "number") frameRel.visibleToFinal.push(fsx.tFinalLikeMs - fsx.tFirstVisibleMs);
            // page_stable aligned to native process_start
            let pageStableRel = null;
            if (s.page && s.page.marks && typeof s.page.marks.page_stable === "number" && typeof s.page.timeOriginMs === "number") {
                pageStableRel = (s.page.timeOriginMs + s.page.marks.page_stable) - startEpoch;
            }
            aligned.push({
                tag: s.tag,
                frameVisible: round(v, 1), frameWhite: round(w, 1), frameNonWhite: round(nw, 1), frameFinal: round(fl, 1),
                pageStableRel: round(pageStableRel, 1),
                nativeShow: round(s.native.webui_show, 1),
                nativeControllerReady: round(s.native.webview2_controller_ready, 1),
                nativeNavigate: round(s.native.webview2_navigate_issued, 1),
                nativeDcl: round(s.native.webview2_domcontentloaded, 1),
                nativePageStableRecv: round(s.native.page_stable_received, 1),
                frameFinalMinusNativeStable: round((fl !== null && typeof s.native.page_stable_received === "number") ? fl - s.native.page_stable_received : null, 1),
                nativeStableMinusPageStableRel: round((pageStableRel !== null && typeof s.native.page_stable_received === "number") ? s.native.page_stable_received - pageStableRel : null, 1)
            });
        }
    }
    res.frames = {
        visibleRelNative: stat(frameRel.visible),
        firstWhiteRelNative: stat(frameRel.white),
        firstNonWhiteAfterWhiteRelNative: stat(frameRel.nonWhite),
        finalLikeRelNative: stat(frameRel.finalLike),
        whiteDurationMs: stat(frameRel.whiteDuration),
        visibleToFinalLikeMs: stat(frameRel.visibleToFinal),
        samplingRows: stat(group.map((s) => s.frameSummary && s.frameSummary.rows)),
        whiteFrames: stat(group.map((s) => s.frameSummary && s.frameSummary.whiteFrames)),
        aligned
    };
    // CSV-derived phase timeline (works even when white never appears, e.g. bg A/B variants)
    const csvSamples = [];
    for (const s of group) {
        const csvPath = path.join(DIR, "frames", s.tag + "-frames.csv");
        if (!fs.existsSync(csvPath)) continue;
        const lines = fs.readFileSync(csvPath, "utf8").split(/\r?\n/).filter((l) => l.length > 0);
        if (lines.length < 2) continue;
        const hdr = lines[0].split(",");
        const idx = {}; hdr.forEach((h, i) => { idx[h] = i; });
        const rows = lines.slice(1).map((l) => {
            const c = l.split(",");
            return {
                tMs: parseFloat(c[idx.tMs]), visible: c[idx.visible] === "1", fg: c[idx.fg] === "1",
                whiteFrac: parseFloat(c[idx.whiteFrac]), meanR: parseFloat(c[idx.meanR]),
                meanG: parseFloat(c[idx.meanG]), meanB: parseFloat(c[idx.meanB]),
                uniq: parseInt(c[idx.uniq], 10), diffFinal: parseFloat(c[idx.diffFromFinal])
            };
        });
        const samplerEpoch = s.frameSummary && s.frameSummary.samplerEpochMs;
        const startEpoch = s.nativeEpoch.process_start;
        const rel = (t) => (typeof samplerEpoch === "number" && typeof startEpoch === "number" && typeof t === "number") ? (samplerEpoch + t - startEpoch) : null;
        // 蓝药丸要求：只有 visible && foreground=1 才判本窗口灰/白帧；fg=0 单列遮挡/丢弃；
        // 另区分 raw 可见行与首个有效像素样本（whiteFrac/mean/uniq/diff 均有效，排除 12ms present 稳定期未知行）
        const rawFgVis = rows.filter((r) => r.visible && r.fg);
        const vis = rawFgVis.filter((r) => r.whiteFrac >= 0 && r.meanR >= 0 && r.uniq >= 0 && r.diffFinal >= -0.25);
        const invalidVisibleRows = rawFgVis.length - vis.length;
        const firstRawVis = rawFgVis.length ? rawFgVis[0] : null;
        const occlusionRows = rows.filter((r) => r.visible && !r.fg && r.whiteFrac >= 0);
        if (!vis.length) continue;
        const firstVis = vis[0];
        const whiteRows = vis.filter((r) => r.whiteFrac >= 0.99);
        const tealRows = vis.filter((r) => r.meanR < 20 && r.meanG >= 90 && r.meanG <= 160 && r.meanB >= 90 && r.meanB <= 160);
        const finalRows = vis.filter((r) => r.diffFinal >= 0 && r.diffFinal <= 2);
        const firstTeal = tealRows.length ? tealRows[0] : null;
        const lastTeal = tealRows.length ? tealRows[tealRows.length - 1] : null;
        const firstFinal = finalRows.length ? finalRows[0] : null;
        const lastWhite = whiteRows.length ? whiteRows[whiteRows.length - 1] : null;
        // non-UI blank from first visible to final-like (any color: white/gray/shell/teal)
        const visibleToFinal = (firstFinal && firstVis) ? (firstFinal.tMs - firstVis.tMs) : null;
        const whiteMs = whiteRows.length ? (lastWhite.tMs - whiteRows[0].tMs) : 0;
        const tealUntilFinal = (firstTeal && firstFinal) ? (firstFinal.tMs - firstTeal.tMs) : null;
        // pre-web phase: visible rows before first teal (or before final) that are not white/teal
        const preWebEnd = firstTeal ? firstTeal.tMs : (firstFinal ? firstFinal.tMs : null);
        const preWebRows = preWebEnd !== null ? vis.filter((r) => r.tMs < preWebEnd && r.whiteFrac < 0.99) : [];
        const preWebMs = preWebRows.length ? (preWebEnd - firstVis.tMs) : null;
        csvSamples.push({
            tag: s.tag,
            firstRawVisibleRel: firstRawVis ? round(rel(firstRawVis.tMs), 1) : null,
            visibleToValidGapMs: firstRawVis ? round(firstVis.tMs - firstRawVis.tMs, 1) : null,
            invalidVisibleRows: invalidVisibleRows,
            firstVisibleRel: round(rel(firstVis.tMs), 1),
            firstWhiteRel: whiteRows.length ? round(rel(whiteRows[0].tMs), 1) : null,
            lastWhiteRel: whiteRows.length ? round(rel(lastWhite.tMs), 1) : null,
            firstTealRel: firstTeal ? round(rel(firstTeal.tMs), 1) : null,
            lastTealRel: lastTeal ? round(rel(lastTeal.tMs), 1) : null,
            firstFinalRel: firstFinal ? round(rel(firstFinal.tMs), 1) : null,
            whiteMs: round(whiteMs, 1),
            tealUntilFinalMs: tealUntilFinal !== null ? round(tealUntilFinal, 1) : null,
            preWebMs: preWebMs !== null ? round(preWebMs, 1) : null,
            visibleToFinalMs: visibleToFinal !== null ? round(visibleToFinal, 1) : null,
            whiteRows: whiteRows.length, tealRows: tealRows.length, preWebRows: preWebRows.length,
            firstVisibleMean: [firstVis.meanR, firstVis.meanG, firstVis.meanB],
            hadWhite: whiteRows.length > 0,
            occlusionRows: occlusionRows.length,
            occlusionWhiteRows: occlusionRows.filter((r) => r.whiteFrac >= 0.99).length,
            firstAnyVisibleRel: firstRawVis ? round(rel(firstRawVis.tMs), 1) : null
        });
    }
    res.frameCsv = {
        samples: csvSamples,
        firstRawVisibleRel: stat(csvSamples.filter((x) => x.firstRawVisibleRel !== null).map((x) => x.firstRawVisibleRel)),
        visibleToValidGapMs: stat(csvSamples.filter((x) => x.visibleToValidGapMs !== null).map((x) => x.visibleToValidGapMs)),
        invalidVisibleRowCounts: csvSamples.map((x) => x.invalidVisibleRows),
        firstVisibleRel: stat(csvSamples.map((x) => x.firstVisibleRel)),
        firstWhiteRel: stat(csvSamples.filter((x) => x.hadWhite).map((x) => x.firstWhiteRel)),
        firstTealRel: stat(csvSamples.filter((x) => x.firstTealRel !== null).map((x) => x.firstTealRel)),
        firstFinalRel: stat(csvSamples.filter((x) => x.firstFinalRel !== null).map((x) => x.firstFinalRel)),
        whiteMs: stat(csvSamples.map((x) => x.whiteMs)),
        preWebMs: stat(csvSamples.filter((x) => x.preWebMs !== null).map((x) => x.preWebMs)),
        tealUntilFinalMs: stat(csvSamples.filter((x) => x.tealUntilFinalMs !== null).map((x) => x.tealUntilFinalMs)),
        visibleToFinalMs: stat(csvSamples.filter((x) => x.visibleToFinalMs !== null).map((x) => x.visibleToFinalMs)),
        whiteRowCounts: csvSamples.map((x) => x.whiteRows),
        occlusionRowCounts: csvSamples.map((x) => x.occlusionRows)
    };
    return res;
}

const out = { reportDir: DIR, generatedAt: new Date().toISOString(), sampleCount: samples.length, groups: {} };
for (const g of Object.keys(groupDefs)) {
    const list = samples.filter((s) => groupDefs[g](s.tag));
    if (list.length) out.groups[g] = summarizeGroup(list);
}
out.samples = samples.map((s) => ({ tag: s.tag, pid: s.header.pid, stable: s.header.stable, verifyOk: s.cacheVerify.ok, mode: s.cacheVerify.mode, cacheHits: s.cacheVerify.cacheHits, totalComponents: s.cacheVerify.totalComponents, compiledCount: s.cacheVerify.compiledCount, udfBeforeExists: s.header.udfBeforeExists, format: s.header.format }));

if (AS_JSON) {
    process.stdout.write(JSON.stringify(out, null, 2) + "\n");
    process.exit(0);
}

function fmtStat(st, unit) {
    if (!st) return "-";
    return st.median + (unit || "ms") + " [" + st.min + "~" + st.max + "], n=" + st.n;
}
function mdTable(rows) {
    const lines = ["| 指标 | median [min~max] | 样本值 |", "|---|---|---|"];
    for (const [k, st] of rows) {
        if (!st) continue;
        lines.push("| " + k + " | " + fmtStat(st) + " | " + st.values.join(", ") + " |");
    }
    return lines.join("\n");
}
if (AS_MD) {
    const md = [];
    md.push("# startup-r276 real standard-exe measurements");
    md.push("");
    md.push("Generated: " + out.generatedAt + "; samples=" + out.samples.length);
    md.push("");
    for (const g of ["warm", "cold-ui", "cold-wv", "cold-both", "prime-warm"]) {
        const G = out.groups[g];
        if (!G) continue;
        md.push("## " + g + " (n=" + G.count + ", verifyOkAll=" + G.verifyOkAll + ")");
        md.push("");
        md.push("cache: " + JSON.stringify(G.cacheVerify));
        md.push("");
        md.push("### native stages (tMs since process_start)");
        md.push(mdTable(Object.entries(G.native)));
        md.push("");
        md.push("### native spans");
        md.push(mdTable(Object.entries(G.nativeSpans)));
        md.push("");
        md.push("### screen frames (ms relative to native process_start; independent screen pixel sampler)");
        md.push(mdTable([
            ["frame first visible", G.frames.visibleRelNative],
            ["frame first white (whiteFrac>=0.99)", G.frames.firstWhiteRelNative],
            ["frame first non-white after white", G.frames.firstNonWhiteAfterWhiteRelNative],
            ["frame final-like (diff<=2 vs final)", G.frames.finalLikeRelNative],
            ["white duration (firstNonWhite - firstWhite)", G.frames.whiteDurationMs],
            ["visible->finalLike", G.frames.visibleToFinalLikeMs]
        ]));
        if (G.frameCsv) {
            md.push("");
            md.push("### csv-derived phases (handles no-white bg variants)");
            md.push(mdTable([
                ["firstRawVisibleRel (fg1, before present settle)", G.frameCsv.firstRawVisibleRel],
                ["visibleToValidSampleGapMs", G.frameCsv.visibleToValidGapMs],
                ["firstValidPixelSampleRel", G.frameCsv.firstVisibleRel],
                ["firstWhiteRel", G.frameCsv.firstWhiteRel],
                ["firstTealRel", G.frameCsv.firstTealRel],
                ["firstFinalRel", G.frameCsv.firstFinalRel],
                ["whiteMs", G.frameCsv.whiteMs],
                ["preWebMs", G.frameCsv.preWebMs],
                ["tealUntilFinalMs", G.frameCsv.tealUntilFinalMs],
                ["visibleToFinalMs", G.frameCsv.visibleToFinalMs]
            ]));
            md.push("");
            md.push("| tag | firstRawVisible | firstValidSample | gapMs | firstWhite | firstTeal | firstFinal | whiteMs | preWebMs | tealUntilFinalMs | visibleToFinalMs | whiteRows | invalidVisibleRows | fg0Rows | firstValidMean |");
            md.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
            for (const c of G.frameCsv.samples) {
                md.push("| " + [c.tag, c.firstRawVisibleRel, c.firstVisibleRel, c.visibleToValidGapMs, c.firstWhiteRel, c.firstTealRel, c.firstFinalRel, c.whiteMs, c.preWebMs, c.tealUntilFinalMs, c.visibleToFinalMs, c.whiteRows, c.invalidVisibleRows, c.occlusionRows, c.firstVisibleMean.join("/")].join(" | ") + " |");
            }
        }
        md.push("");
        md.push("### page marks (performance.now since navigation timeOrigin)");
        md.push(mdTable(Object.entries(G.pageMarks)));
        md.push("");
        md.push("### page derived spans");
        md.push(mdTable(Object.entries(G.pageDerived)));
        md.push("");
        md.push("### loader summary fields");
        md.push(mdTable(Object.entries(G.loader)));
        md.push("");
        md.push("### native cacheRead breakdown (instrumented exe)");
        if (G.cacheBreakdown && Object.keys(G.cacheBreakdown).length) {
            const rows = [];
            for (const st of Object.keys(G.cacheBreakdown)) {
                for (const f of Object.keys(G.cacheBreakdown[st])) rows.push([st + "." + f, G.cacheBreakdown[st][f]]);
            }
            md.push(mdTable(rows));
        } else {
            md.push("(not present)");
        }
        md.push("");
        md.push("### cross-domain alignment per sample");
        md.push("| tag | frameVisible | frameWhite | frameNonWhite | frameFinal | pageStable(rel native) | nativeShow | ctrlReady | navigate | nativeDCL | nativeStableRecv | frameFinal-nativeStable | nativeStable-pageStableRel |");
        md.push("|---|---|---|---|---|---|---|---|---|---|---|---|---|");
        for (const a of G.frames.aligned) {
            md.push("| " + [a.tag, a.frameVisible, a.frameWhite, a.frameNonWhite, a.frameFinal, a.pageStableRel, a.nativeShow, a.nativeControllerReady, a.nativeNavigate, a.nativeDcl, a.nativePageStableRecv, a.frameFinalMinusNativeStable, a.nativeStableMinusPageStableRel].join(" | ") + " |");
        }
        md.push("");
    }
    process.stdout.write(md.join("\n") + "\n");
    process.exit(0);
}

console.log("reportDir=" + DIR + " samples=" + out.samples.length);
for (const g of ["prime-warm", "warm", "cold-ui", "cold-wv", "cold-both"]) {
    const G = out.groups[g];
    if (!G) continue;
    console.log("\n== " + g + " n=" + G.count + " verifyOkAll=" + G.verifyOkAll + " ==");
    const pick = (obj, keys) => { for (const k of keys) if (obj[k]) console.log("  " + k + ": " + fmtStat(obj[k])); };
    pick(G.nativeSpans, ["process_start→webui_initialize_begin (pre WebUI init)", "webview2_env_create_begin→env_ready (env wait)", "webview2_controller_create_begin→controller_ready", "webui_show→controller_ready", "controller_ready→navigate_issued", "navigate_issued→domcontentloaded", "native_bootstrap_begin→native_bootstrap_done", "webview2_domcontentloaded→page_stable_received", "webui_show→page_stable_received", "process_start→page_stable_received"]);
    pick({ "frame visible rel native": G.frames.visibleRelNative, "frame white rel native": G.frames.firstWhiteRelNative, "frame nonWhite rel native": G.frames.firstNonWhiteAfterWhiteRelNative, "frame finalLike rel native": G.frames.finalLikeRelNative, "white duration": G.frames.whiteDurationMs, "visible->finalLike": G.frames.visibleToFinalLikeMs }, ["frame visible rel native", "frame white rel native", "frame nonWhite rel native", "frame finalLike rel native", "white duration", "visible->finalLike"]);
    if (G.frameCsv) {
        console.log("  -- csv-derived phase --");
        const pickCsv = (k, st) => { if (st) console.log("  " + k + ": " + fmtStat(st)); };
        pickCsv("firstRawVisibleRel(fg1)", G.frameCsv.firstRawVisibleRel);
        pickCsv("visibleToValidSampleGapMs", G.frameCsv.visibleToValidGapMs);
        pickCsv("firstValidPixelSampleRel", G.frameCsv.firstVisibleRel);
        console.log("  invalidVisibleRows(pre-sample): " + G.frameCsv.invalidVisibleRowCounts.join(","));
        pickCsv("firstWhiteRel", G.frameCsv.firstWhiteRel);
        pickCsv("firstTealRel", G.frameCsv.firstTealRel);
        pickCsv("firstFinalRel", G.frameCsv.firstFinalRel);
        pickCsv("whiteMs", G.frameCsv.whiteMs);
        pickCsv("preWebMs", G.frameCsv.preWebMs);
        pickCsv("tealUntilFinalMs", G.frameCsv.tealUntilFinalMs);
        pickCsv("visibleToFinalMs", G.frameCsv.visibleToFinalMs);
        console.log("  whiteRows: " + G.frameCsv.whiteRowCounts.join(","));
        console.log("  occlusionRows(fg=0, excluded): " + G.frameCsv.occlusionRowCounts.join(","));
    }
    pick(G.pageDerived, ["loader total (ui_start→ui_ready)", "sourceRead (ui_start→sources_read_done)", "cacheRead (verified_done→cache_read_done)", "cacheImport (validated_done→import_done)", "compile (worker_ready→compile_done)", "compiledImport (compile_done→compiled_import_done)", "cacheWrite (compiled_import_done→cache_write_done)", "mount total (riot_mount_start→riot_mount_end)", "bootstrap bridge (request_start→data_ready)", "apply bootstrap (data_ready→apply_done)", "render remaining (apply_done→component_render_done)", "raf1→page_stable", "page_stable (since navigation timeOrigin)"]);
    if (G.cacheBreakdown && Object.keys(G.cacheBreakdown).length) {
        console.log("  -- native cacheRead breakdown --");
        for (const st of Object.keys(G.cacheBreakdown)) {
            for (const f of Object.keys(G.cacheBreakdown[st])) console.log("  " + st + "." + f + ": " + fmtStat(G.cacheBreakdown[st][f]));
        }
    }
}
