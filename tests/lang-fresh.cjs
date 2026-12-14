const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(ROOT, "src", "lang", "zh-CN.xml"));
const binPath = path.join(ROOT, "bin", "lang", "zh-CN.xml");
if (!fs.existsSync(binPath)) { console.log("LANG_FRESH=skip (bin/lang absent; run build.bat)"); process.exit(0); }
const bin = fs.readFileSync(binPath);
const h = b => crypto.createHash("sha256").update(b).digest("hex");
const ok = h(src) === h(bin);
console.log("LANG_FRESH=" + ok);
process.exit(ok ? 0 : 1);
