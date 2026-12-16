const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'fixtures/webview2-bridge.js'),'utf8');
const cpp=fs.readFileSync(path.join(__dirname,'../src/ui/web_window.cpp'),'utf8').replace(/\r\n/g,'\n');
const begin=cpp.indexOf('    bootstrapCode +=\n        L"(function(){"');
const end=cpp.indexOf('    ZAddScriptCompletedHandler* handler',begin);
assert.ok(begin>=0&&end>begin);
const bootstrap=[...cpp.slice(begin,end).matchAll(/L"((?:\\.|[^"\\])*)"/g)].map(x=>JSON.parse('"'+x[1]+'"')).join('');
function fixture(formal=true,bound=true){
 const sent=[],events=[],intervals=[],tasks=[];let hostBound=bound;
 const native={callNative(s){sent.push(JSON.parse(s));return '{"ok":true}'}};
 const w={console,document:{addEventListener(name,fn){if(name==='DOMContentLoaded')events.push(fn)}},setTimeout(fn){tasks.push(fn);return tasks.length},setInterval(fn){intervals.push(fn);return intervals.length},clearInterval(){}};w.window=w;
 if(formal){w.chrome={webview:{hostObjects:{sync:{get native(){if(!hostBound)throw Error('not bound');return native}}}}}}else w.native=native;
 vm.createContext(w);if(formal)vm.runInContext(bootstrap,w);vm.runInContext(source,w);
 w.onAllReady(()=>w.callNative('windowCommand',{command:'setShowPolicy',showat:'fullloaded'}));
 return{w,sent,dom(){events.forEach(fn=>fn());tasks.splice(0).forEach(fn=>fn())},bind(){hostBound=true;intervals.forEach(fn=>fn())}};
}
for(const order of ['noarg-dom-ticket','ticket-noarg-dom']){
 const f=fixture();assert.equal(f.w.onNativeReady(),false);
 if(order==='noarg-dom-ticket'){f.dom();assert.equal(f.sent.length,0);f.w.__ztNativeDocumentReady('42')}else{f.w.__ztNativeDocumentReady('42');f.w.onNativeReady();assert.equal(f.sent.length,0);f.dom()}
 assert.equal(f.sent.length,1);assert.equal(f.sent[0].navigationId,'42');f.w.__ztNativeDocumentReady('42');f.w.onNativeReady('42');f.dom();assert.equal(f.sent.length,1);assert.equal(f.w.__ztNativeDocumentReady('43'),false);
}
const late=fixture(true,false);late.dom();assert.equal(late.w.__ztNativeDocumentReady('42'),false);assert.equal(late.sent.length,0);late.bind();assert.equal(late.sent.length,1);assert.equal(late.sent[0].navigationId,'42');
const missing=fixture();missing.dom();for(const x of [undefined,null,'','invalid']){assert.equal(missing.w.__ztNativeDocumentReady(x),false)}assert.equal(missing.sent.length,0);
const large=fixture();large.w.__ztNativeDocumentReady('18446744073709551615');large.dom();assert.equal(large.sent[0].navigationId,'18446744073709551615');
const browser=fixture(false);browser.w.onNativeReady();browser.dom();assert.equal(browser.sent.length,1);assert.equal(browser.sent[0].navigationId,null);
console.log('NAVIGATION_HANDSHAKE_VM_PASS injected script + archived WebView2 bridge; both orders, late host binding, duplicates, missing ticket, uint64, browser mock');