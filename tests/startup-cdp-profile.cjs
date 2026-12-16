/* Attach to an already launched standard WebView2 instance; never launches a GUI.
   Captures renderer navigation/reload only, NOT process/controller creation.
   node tests/startup-cdp-profile.cjs [port=9333] [out-dir] */
'use strict';
const fs=require('fs'),path=require('path');
const {injectProfiler}=require('./startup-web-profile.cjs');
const port=Number(process.argv[2]||9333),OUT=path.resolve(process.argv[3]||'tmp/startup-cdp-profile');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function connect(url){
 const ws=new WebSocket(url);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let id=0;const pending=new Map();
 ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.no(Error(JSON.stringify(m.error))):p.ok(m.result)}});
 return{ws,send(method,params={}){return new Promise((ok,no)=>{const n=++id;pending.set(n,{ok,no});ws.send(JSON.stringify({id:n,method,params}));setTimeout(()=>{if(pending.has(n)){pending.delete(n);no(Error('CDP timeout '+method))}},30000).unref()})}};
}
function setup(){
 window.__startupNativeCalls=[];window.__startupLongTasks=[];window.__startupInitErrors=[];
 try{new PerformanceObserver(l=>window.__startupLongTasks.push(...l.getEntries().map(e=>({start:e.startTime,ms:e.duration})))).observe({type:'longtask',buffered:true})}catch(e){}
 let call;
 Object.defineProperty(window,'callNative',{configurable:true,get(){return call},set(fn){call=function(...args){const t=performance.now();try{return fn.apply(this,args)}finally{window.__startupNativeCalls.push({name:args[0],ms:performance.now()-t,start:t})}}}});
 let runtime;
 Object.defineProperty(window,'riot',{configurable:true,get(){return runtime},set(value){runtime=value;queueMicrotask(()=>{try{if(runtime&&runtime.install&&!window.__startupProfile){window.__installStartupProfiler(false)}}catch(e){window.__startupInitErrors.push(String(e))}})}});
}
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});const list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const target=list.find(t=>t.type==='page'&&t.url.includes('/ui/index.html'));
 if(!target)throw Error('Standard UI target not found');
 const c=await connect(target.webSocketDebuggerUrl);let script;
 try{
  await c.send('Page.enable');await c.send('Runtime.enable');await c.send('Performance.enable');await c.send('Profiler.enable');
  script=(await c.send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__installStartupProfiler=${injectProfiler.toString()};(${setup.toString()})();`})).identifier;
  await c.send('Profiler.setSamplingInterval',{interval:500});await c.send('Profiler.start');
  const start=Date.now();await c.send('Page.reload',{ignoreCache:false});
  let state;while(Date.now()-start<20000){await delay(50);try{const e=await c.send('Runtime.evaluate',{expression:'!!(window.__ztrayit&&window.__ztrayit.ready)',returnByValue:true});if(e.result.value){state=true;break}}catch(e){}}
  if(!state)throw Error('UI not ready after reload');
  await delay(100);const cpu=(await c.send('Profiler.stop')).profile;
  fs.writeFileSync(path.join(OUT,'renderer.cpuprofile'),JSON.stringify(cpu));
  const ev=await c.send('Runtime.evaluate',{expression:`JSON.stringify({profile:window.__startupProfile,nativeCalls:window.__startupNativeCalls,longTasks:window.__startupLongTasks,initErrors:window.__startupInitErrors,perf:window.__ztrayit.perf,loader:window.__ztUiLoader.getSummary(),nodes:document.querySelectorAll('*').length,viewport:[innerWidth,innerHeight,devicePixelRatio],errors:window.__ztrayit.errors.concat(window.__subErrors||[])})`,returnByValue:true});
  const report=JSON.parse(ev.result.value);report.target={id:target.id,url:target.url};report.boundary='Real WebView2 renderer reload with CDP+profiling, excludes native startup/controller creation; sampled stack time includes synchronous native/layout work and is not exclusive CPU accounting';
  report.metrics=Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
  const byId=new Map(cpu.nodes.map(n=>[n.id,n])),times=new Map();
  for(let i=0;i<(cpu.samples||[]).length;i++){const node=byId.get(cpu.samples[i]);if(!node)continue;const f=node.callFrame,key=[f.functionName||'(anonymous)',f.url||'',f.lineNumber].join('|');times.set(key,(times.get(key)||0)+(cpu.timeDeltas[i]||0)/1000)}
  report.sampledLeafMs=[...times].map(([frame,ms])=>({frame,ms})).sort((a,b)=>b.ms-a.ms).slice(0,40);
  fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({perf:report.perf,loader:report.loader,nodes:report.nodes,native:report.nativeCalls,root:report.profile&&report.profile.rootUpdates,top:report.sampledLeafMs.slice(0,12),errors:report.errors,initErrors:report.initErrors}));
 }finally{if(script)await c.send('Page.removeScriptToEvaluateOnNewDocument',{identifier:script});c.ws.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
