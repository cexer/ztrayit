"use strict";
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild-wasm");
const root = path.resolve(__dirname, "..");
const out = path.join(root, "bin/zionjs/autolayout");
fs.mkdirSync(out, {recursive:true});
for (const [pkg,version,license] of [["autolayout","0.10.2","LICENSE"],["kiwi","0.4.4","COPYING.txt"]]) {
    const dir = path.join(root,"node_modules/@lume",pkg);
    if (JSON.parse(fs.readFileSync(path.join(dir,"package.json"))).version !== version)
        throw Error("Unexpected installed version of @lume/"+pkg);
    fs.copyFileSync(path.join(dir,license),path.join(root,"3rdparty/zionjs/licenses",pkg+".LICENSE.txt"));
}
const result = esbuild.buildSync({
    absWorkingDir:root, entryPoints:["@lume/autolayout"], bundle:true, format:"iife",
    globalName:"ZuiAutoLayoutSolver", target:"es2020", minify:true,
    banner:{js:"/*! @lume/autolayout 0.10.2 (MIT) + @lume/kiwi 0.4.4 (BSD-3-Clause). See adjacent *.LICENSE.txt */"},
    write:false
});
// Old WebKit cannot parse classes, arrow functions or optional chaining.
const ts = require("typescript");
const source = ts.transpileModule(result.outputFiles[0].text, {
    compilerOptions: {target:ts.ScriptTarget.ES5, module:ts.ModuleKind.None}
}).outputText;
const bundle = esbuild.transformSync(source,{target:"es5",minify:true}).code;
fs.writeFileSync(path.join(out,"solver.js"),bundle.replace("var ZuiAutoLayoutSolver=","ZionJS._solver="));
