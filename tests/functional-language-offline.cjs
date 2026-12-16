'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),c=require('./functional-language-client.cjs'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const owner={functionalCase:'LanguageReady',dedup:'1',pid:123,listenerPid:124,listenerAddress:'127.0.0.1',port:54321,suffix:'owned123warm',listenerSuffix:'owned123warm',udf:'C:\\tmp\\webview2-data-owned123warm',exe:'F:\\bin\\ztrayit-d.exe',expectedUrl:'file:///F:/bin/ui/index.html',logStartOffset:0};
const state={showPolicy:'fullloaded',showPolicyId:7,contentReady:true,showRedeemed:true};
function fixture(initial='zh-CN',bad=false,controlTag='SELECT'){
 let language=initial,closed=0;const expressions=[],selectors=[];
 const client={async evaluate(e){expressions.push(e);if(e===c.SET_EN){language='en';return{ok:true}}if(e===c.SET_ZH){language='zh-CN';return{ok:true}}if(e===c.REPEAT)return{a:{ok:true,accepted:true,duplicate:true},b:{ok:true,accepted:true,duplicate:true},p:{ok:true,policyId:7},state};
  assert.equal(e,c.READ);
  const control={tagName:controlTag,id:'language-select',value:language};
  return vm.runInNewContext(e,{callNative(name){if(name==='getWindowState')return state;assert.equal(name,'getBootstrap');return{language,strings:{'tab.options':'tab-'+language,'label.language':'label-'+language}}},document:{querySelector(selector){selectors.push(selector);if(selector==='zui-tab[bind="options"]')return{textContent:bad?'stale':'tab-'+language};if(selector==='label[for="language-select"]')return{textContent:'label-'+language,control};throw Error('invalid selector '+selector)}}});
 },close(){closed++}};return{client,expressions,selectors,getClosed:()=>closed};
}
(async()=>{
 const source=fs.readFileSync(path.join(__dirname,'startup-whitescreen-real.ps1'),'utf8');assert.ok(source.indexOf('$oldEnv.debugPort')>0&&source.indexOf('$oldEnv.debugPort')<source.indexOf('$unsafeRestore ='));assert.ok(source.includes("Get-NetTCPConnection -LocalAddress '127.0.0.1'"));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ztrayit-client-offline-'));try{const prefix='[123:1] show_gate_pushstrings_skip\n',log=path.join(temp,'own.log');fs.writeFileSync(log,prefix+'[000123:1] native_p0_boot_snapshot\r\n[000123:1] native_p0_boot_confirmed\n[000123:1] show_gate_pushstrings_skip\n[000123:1] show_gate_pushstrings_skip\n[456:1] show_gate_pushstrings_skip\n');assert.deepEqual(c.counts({...owner,logPath:log,logStartOffset:Buffer.byteLength(prefix)}),{snapshot:1,confirmed:1,skip:2});}finally{fs.unlinkSync(path.join(temp,'own.log'));fs.rmdirSync(temp)}
 c.validateOwner(owner);for(const patch of [{listenerSuffix:'foreign'},{dedup:'0'},{listenerAddress:'192.168.1.5'}])assert.throws(()=>c.validateOwner({...owner,...patch}));
 const t={type:'page',url:owner.expectedUrl,webSocketDebuggerUrl:'ws://127.0.0.1:54321/devtools/page/x'};assert.equal(c.selectTarget(owner,[t]),t);assert.throws(()=>c.selectTarget(owner,[t,t]));assert.throws(()=>c.selectTarget(owner,[{...t,url:'https://foreign.invalid'}]));assert.throws(()=>c.selectTarget(owner,[{...t,webSocketDebuggerUrl:'ws://127.0.0.1:9222/x'}]));
 for(const initial of ['zh-CN','en']){const f=fixture(initial),r=await c.runCase(owner,{client:f.client,counts:()=>({snapshot:1,confirmed:1,skip:1}),pause:async()=>{}});assert.equal(r.ok,true);assert.equal(f.getClosed(),1);assert.deepEqual(r.steps.slice(1,3).map(x=>x.name),initial==='en'?['zh-CN','en']:['en','zh-CN']);assert.ok(f.selectors.includes('label[for="language-select"]'));assert.ok(!f.selectors.includes('#language-select select'));}
 for(const f of [fixture('zh-CN',true),fixture('zh-CN',false,'DIV')]){await assert.rejects(c.runCase(owner,{client:f.client,counts:()=>({snapshot:1,confirmed:1,skip:1}),pause:async()=>{}}));assert.equal(f.getClosed(),1)}
 const skip=fixture();await assert.rejects(c.runCase(owner,{client:skip.client,counts:()=>({snapshot:1,confirmed:1,skip:2})}));assert.equal(skip.getClosed(),1);
 console.log('FUNCTIONAL_LANGUAGE_OFFLINE_PASS actual READ VM label.control/select id; both initial languages round-trip; owned IPv4 target/port; raw log counts; failures close; NO CDP/product launched');
})().catch(e=>{console.error(e);process.exitCode=1});