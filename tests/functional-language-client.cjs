'use strict';
// Fixed language/ready and reload cases only. No launch, process control or arbitrary expression API.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
function validateOwner(o){
 assert.equal(o.listenerAddress,'127.0.0.1');assert.ok(['LanguageReady','Reload','PagesIdle','PagesEarly','TrayReopen'].includes(o.functionalCase));assert.equal(o.dedup,o.functionalCase==='TrayReopen'?'0':'1');
 assert.ok(Number.isSafeInteger(o.pid)&&o.pid>0&&Number.isSafeInteger(o.listenerPid)&&o.listenerPid>0);
 assert.ok(Number.isInteger(o.port)&&o.port>=1024&&o.port<=65535);
 assert.match(o.suffix,/^[A-Za-z0-9_-]{1,32}$/);assert.equal(o.listenerSuffix,o.suffix);
 assert.ok(o.udf.toLowerCase().endsWith('webview2-data-'+o.suffix.toLowerCase()));
 assert.ok(o.exe.toLowerCase().endsWith('ztrayit-d.exe'));
 assert.ok(Number.isSafeInteger(o.logStartOffset)&&o.logStartOffset>=0);
 assert.equal(new URL(o.expectedUrl).protocol,'file:');
}
const normalized=u=>decodeURIComponent(new URL(u).pathname).replace(/\\/g,'/').toLowerCase();
function selectTarget(o,list){
 const pages=list.filter(x=>x.type==='page');assert.equal(pages.length,1,'exclusive owned port must contain one page');
 const t=pages[0];assert.equal(normalized(t.url),normalized(o.expectedUrl));
 const ws=new URL(t.webSocketDebuggerUrl);assert.equal(ws.protocol,'ws:');assert.ok(['127.0.0.1','localhost','[::1]'].includes(ws.hostname));assert.equal(Number(ws.port),o.port);return t;
}
async function connect(o){
 const res=await fetch('http://127.0.0.1:'+o.port+'/json/list',{signal:AbortSignal.timeout(5000),redirect:'error'});assert.ok(res.ok);
 const t=selectTarget(o,await res.json()),socketUrl=new URL(t.webSocketDebuggerUrl),socket=new WebSocket((socketUrl.hostname='127.0.0.1',socketUrl.href)),pending=new Map();let id=0;
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{socket.close();reject(new Error('owned websocket handshake timeout'))},5000);socket.onopen=()=>{clearTimeout(timer);resolve()};socket.onerror=e=>{clearTimeout(timer);reject(e)}});
 socket.onmessage=event=>{const msg=JSON.parse(event.data),p=pending.get(msg.id);if(!p)return;pending.delete(msg.id);clearTimeout(p.timer);msg.error?p.reject(new Error(JSON.stringify(msg.error))):p.resolve(msg.result)};
 function send(method,params){return new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(new Error('CDP timeout'))},5000);pending.set(n,{resolve,reject,timer});socket.send(JSON.stringify({id:n,method,params}))})}
 return {
  observePages:async early=>{
   await send('Page.enable',{});
   const fn=require('./pages-functional.cjs').observe;
   const result=await send('Page.addScriptToEvaluateOnNewDocument',{source:'if(window===top && location.href==='+JSON.stringify(t.url)+') ('+fn.toString()+')('+Boolean(early)+')'});
   return result.identifier;
  },
  removeObserver:identifier=>send('Page.removeScriptToEvaluateOnNewDocument',{identifier}),
  clickProfile:async ({x,y})=>{
   for(const type of ['mousePressed','mouseReleased'])
    await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
  },
  reload:()=>send('Page.reload',{}),target:{id:t.id,url:t.url,port:o.port,address:'127.0.0.1'},async evaluate(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true});assert.ok(!r.exceptionDetails,JSON.stringify(r.exceptionDetails));return r.result.value},close(){for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error('closed'))}pending.clear();socket.close()}};
}
const VISIBLE=`(()=>{
 if(typeof window.callNative!=='function'||!document.body)return null;
 const el=document.querySelector('label[for="language-select"]');
 if(!el)return null;
 const rect=el.getBoundingClientRect();
 return {origin:performance.timeOrigin,state:callNative('getWindowState',{}),
 visible:document.visibilityState==='visible'&&getComputedStyle(el).visibility==='visible'&&
 rect.width>0&&rect.height>0&&document.elementFromPoint(rect.x+1,rect.y+1)===el};
})()`;
const READ=`(()=>{const b=callNative('getBootstrap',{}),s=callNative('getWindowState',{}),t=document.querySelector('zui-tab[bind="options"]'),l=document.querySelector('label[for="language-select"]'),v=l?l.control:null;return{language:b.language,expected:{tab:b.strings['tab.options'],label:b.strings['label.language']},dom:{tab:t?t.textContent.trim():null,label:l?l.textContent.trim():null,language:v?v.value:null,controlTag:v?v.tagName:null,controlId:v?v.id:null},state:{showPolicy:s.showPolicy,showPolicyId:s.showPolicyId,contentReady:s.contentReady,showRedeemed:s.showRedeemed}}})()`;
const SET_EN="callNative('setLanguage',{language:'en'})";
const SET_ZH="callNative('setLanguage',{language:'zh-CN'})";
const REPEAT=`(()=>{const s=callNative('getWindowState',{}),a=callNative('windowCommand',{command:'contentReady',policyId:s.showPolicyId}),b=callNative('windowCommand',{command:'contentReady',policyId:s.showPolicyId}),p=callNative('windowCommand',{command:'setShowPolicy',showat:s.showPolicy});return{a,b,p,state:callNative('getWindowState',{})}})()`;
function assertRead(r,language){assert.equal(r.dom.controlTag,"SELECT");assert.equal(r.dom.controlId,"language-select");assert.equal(r.language,language);assert.equal(r.dom.language,language);assert.equal(r.dom.tab,r.expected.tab);assert.equal(r.dom.label,r.expected.label);assert.ok(r.expected.tab&&r.expected.label);assert.equal(r.state.showPolicy,'fullloaded');assert.equal(r.state.contentReady,true);assert.equal(r.state.showRedeemed,true);}
function counts(o){const fd=fs.openSync(o.logPath,'r');let data;try{const size=fs.fstatSync(fd).size-o.logStartOffset;assert.ok(size>=0&&size<=4*1024*1024,'owned log slice budget');data=Buffer.alloc(size);assert.equal(fs.readSync(fd,data,0,size,o.logStartOffset),size)}finally{fs.closeSync(fd)}const lines=data.toString('utf8').split(/\r?\n/).filter(x=>new RegExp('\\[0*'+o.pid+':').test(x));return{snapshot:lines.filter(x=>x.includes('native_p0_boot_snapshot')).length,confirmed:lines.filter(x=>x.includes('native_p0_boot_confirmed')).length,skip:lines.filter(x=>x.includes('show_gate_pushstrings_skip')).length}}
async function trayStep(o,client,report){
 const state=()=>client.evaluate("callNative('getWindowState',{})");
 const initial=await state();
 assert.ok(initial.showRedeemed && initial.documentShown && initial.visible && !initial.showLoadError);
 assert.equal(initial.captureGate,o.step==='close1'?'ok':'same-document');
 report.state=initial;
 if(['close1','close2','close3'].includes(o.step)){
  const point=await client.evaluate(`(()=>{
    const button=document.querySelector('.zui-titlebtn--close button');
    const r=button.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    return button.contains(document.elementFromPoint(x,y))?{x,y}:null;
  })()`);
  assert.ok(point);
  await client.clickProfile(point);
 }else{
  assert.equal(o.step,'interact');
  for(const name of ['profiles','options']){
   const point=await client.evaluate(`(()=>{
     const el=document.querySelector('zui-tab[bind="${name}"] button');
     const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
     return el.contains(document.elementFromPoint(x,y))?{x,y}:null;
   })()`);
   assert.ok(point);
   await client.clickProfile(point);
   const active=await client.evaluate("window.__ztrayit.app.state.activeTab");
   assert.equal(active,name);
   report.steps.push(active);
  }
 }
 report.ok=true;
 return report;
}
async function runCase(o,dependencies={}){
 validateOwner(o);const client=dependencies.client||await connect(o),getCounts=dependencies.counts||(()=>counts(o)),pause=dependencies.pause||(()=>new Promise(r=>setTimeout(r,50)));
 const deadline=Date.now()+20000;const evaluate=expression=>{assert.ok(Date.now()<deadline,'functional deadline');return client.evaluate(expression)};
 const report={case:o.functionalCase,pid:o.pid,port:o.port,target:client.target,steps:[],ok:false};
 try{
  if(o.functionalCase==='TrayReopen')return await trayStep(o,client,report);
  report.before=getCounts();assert.deepEqual(report.before,{snapshot:1,confirmed:1,skip:1});
  const initial=await evaluate(READ);assert.ok(['en','zh-CN'].includes(initial.language));assertRead(initial,initial.language);report.steps.push({name:'initial',read:initial});
  if(o.functionalCase==='PagesIdle'||o.functionalCase==='PagesEarly'){
   await require('./pages-functional.cjs').probe(client,o.functionalCase==='PagesEarly',report);
   report.after=getCounts();assert.deepEqual(report.after,report.before);
   report.ok=true;return report;
  }
  if(o.functionalCase==='Reload'){
   const oldId=initial.state.showPolicyId;
   assert.ok(Number.isSafeInteger(oldId)&&oldId>0);
   const origin=await evaluate('performance.timeOrigin');
   await client.reload();
   let current;
   for(let i=0;i<100 && Date.now()<deadline;i++){
    await pause();
    try{
     current=await evaluate(VISIBLE);
     if(current && current.origin>origin && current.visible && current.state.showRedeemed &&
        current.state.contentReady && current.state.showPolicyId!==oldId) break;
    }catch(error){
     if(!/context|navigat/i.test(error.message)) throw error;
    }
    current=null;
   }
   assert.ok(current,'new visible document unavailable');
   const id=current.state.showPolicyId;
   assert.ok(Number.isSafeInteger(id)&&id>oldId);
   assert.equal(current.state.showPolicy,'fullloaded');
   assert.equal(current.state.captureGate,'ok');
   const stale=await evaluate(`callNative('windowCommand',{command:'contentReady',policyId:${oldId}})`);
   report.steps.push({name:'reload',origin,current,stale});
   assert.equal(stale.ok,false);
   assert.equal(stale.error,'policyId mismatch');
   assert.equal(stale.expected,id);
   const read=await evaluate(READ);
   assertRead(read,initial.language);
   assert.equal(read.state.showPolicyId,id);
   report.steps.push({name:'new-content',read});
   report.after=getCounts();
   assert.deepEqual(report.after,report.before);
   report.ok=true;
   return report;
  }
  for(const language of (initial.language==='en'?['zh-CN','en']:['en','zh-CN'])){
   const result=await evaluate(language==='en'?SET_EN:SET_ZH);assert.equal(result.ok,true);
   let read,accepted=false;for(let n=0;n<40;n++){read=await evaluate(READ);try{assertRead(read,language);accepted=true;break}catch(e){await pause()}}
   assert.ok(accepted,'native/DOM language did not agree');assert.equal(read.state.showPolicyId,initial.state.showPolicyId);report.steps.push({name:language,read});
  }
  const repeated=await evaluate(REPEAT);assert.equal(repeated.a.ok,true);assert.equal(repeated.b.ok,true);assert.equal(repeated.b.accepted,true);assert.equal(repeated.a.accepted,true);assert.equal(repeated.a.duplicate,true);assert.equal(repeated.b.duplicate,true);assert.equal(repeated.p.ok,true);assert.equal(repeated.p.policyId,initial.state.showPolicyId);assert.equal(repeated.state.showPolicyId,initial.state.showPolicyId);assert.equal(repeated.state.showPolicy,"fullloaded");assert.equal(repeated.state.contentReady,true);assert.equal(repeated.state.showRedeemed,true);report.steps.push({name:'repeat-ready-policy',read:repeated});
  report.after=getCounts();assert.deepEqual(report.after,report.before);report.ok=true;return report;
 }catch(error){report.error=String(error);error.functionalReport=report;throw error}finally{client.close()}
}
module.exports={validateOwner,selectTarget,counts,runCase,VISIBLE,READ,SET_EN,SET_ZH,REPEAT};
if(require.main===module){(async()=>{const a=process.argv.slice(2);assert.equal(a.length,4);assert.equal(a[0],'--owner');assert.equal(a[2],'--out');const owner=JSON.parse(fs.readFileSync(a[1],'utf8'));try{const result=await runCase(owner);fs.writeFileSync(a[3],JSON.stringify(result,null,2))}catch(error){fs.writeFileSync(a[3],JSON.stringify({ok:false,error:String(error),report:error.functionalReport},null,2));throw error}})().catch(e=>{console.error(e);process.exitCode=1})}