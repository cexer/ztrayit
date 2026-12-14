/* bin/lang freshness + semantic alignment gate (r221, review item 2):
   - every src/lang/*.xml must hash-match its bin/lang counterpart (skip when bin/lang absent);
   - en.xml and zh-CN.xml key sets must be identical (anti-drift across renames). */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const SRC = path.join(ROOT, "src", "lang");
const BIN = path.join(ROOT, "bin", "lang");
const h = b => crypto.createHash("sha256").update(b).digest("hex");
const keySet = p => [...fs.readFileSync(p, "utf8").matchAll(/<S key="([^"]+)"/g)].map(m => m[1]).sort();

const srcXmls = fs.readdirSync(SRC).filter(f => f.endsWith(".xml"));
let ok = true;
const notes = [];
if (!fs.existsSync(BIN)) {
    console.log("LANG_FRESH=skip (bin/lang absent; run build.bat)");
    process.exit(0);
}
for (const f of srcXmls) {
    const b = path.join(BIN, f);
    if (!fs.existsSync(b)) { ok = false; notes.push(f + ": missing in bin/lang"); continue; }
    if (h(fs.readFileSync(path.join(SRC, f))) !== h(fs.readFileSync(b))) { ok = false; notes.push(f + ": hash mismatch"); }
}
const zh = keySet(path.join(SRC, "zh-CN.xml"));
const en = keySet(path.join(SRC, "en.xml"));
if (zh.length !== en.length) { ok = false; notes.push("key count zh=" + zh.length + " en=" + en.length); }
else {
    for (let i = 0; i < zh.length; i++) if (zh[i] !== en[i]) { ok = false; notes.push("key drift at " + i + ": zh=" + zh[i] + " en=" + en[i]); break; }
}
console.log("LANG_FRESH=" + ok + (notes.length ? " notes: " + notes.join("; ") : ""));
process.exit(ok ? 0 : 1);