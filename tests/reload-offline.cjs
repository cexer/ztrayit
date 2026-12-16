'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {runCase,READ,VISIBLE}=require('./functional-language-client.cjs');
const owner={functionalCase:'Reload',dedup:'1',listenerAddress:'127.0.0.1',pid:1,listenerPid:2,port:4321,
 suffix:'ownedwarm',listenerSuffix:'ownedwarm',udf:'webview2-data-ownedwarm',exe:'ztrayit-d.exe',
 expectedUrl:'file:///F:/bin/ui/index.html',logStartOffset:0};
async function fixture(fault){
 let fresh=false,closed=false,reads=0;
 const client={
  async reload(){assert.equal(fresh,false);fresh=true},
  async evaluate(expr){
   const state={showPolicy:'fullloaded',showPolicyId:fresh&&fault!=='id'?4:2,
    contentReady:true,showRedeemed:true,captureGate:'ok'};
   const el={getBoundingClientRect:()=>({x:10,y:10,width:60,height:20})};
   if(expr===READ){
    reads++;
    return {language:'en',state,expected:{tab:'Global',label:'Language'},
     dom:{language:'en',tab:'Global',label:'Language',controlTag:'SELECT',controlId:'language-select'}};
   }
   const context={performance:{timeOrigin:fresh&&fault!=='origin'?20:10},
    document:{body:{},visibilityState:'visible',querySelector:()=>el,elementFromPoint:()=>fault==='hidden'?null:el},
    getComputedStyle:()=>({visibility:'visible'}),
    callNative(name,args){
     if(name==='getWindowState')return state;
     assert.equal(args.policyId,2);
     return {ok:fault==='accepted',error:'policyId mismatch',expected:4};
    }};
   context.window=context;
   return vm.runInNewContext(expr,context);
  },
  close(){closed=true}
 };
 try{
  const r=await runCase(owner,{client,pause:async()=>{},counts:()=>({snapshot:1,confirmed:1,skip:fresh&&fault==='extra'?2:1})});
  assert.ok(r.ok && reads===2);
 }finally{assert.ok(closed)}
}
(async()=>{
 await fixture();
 for(const fault of ['origin','id','hidden','accepted','extra'])await assert.rejects(fixture(fault));
 console.log('Reload VM passed, including stale token acceptance, hidden content and extra skip rejection');
})().catch(e=>{console.error(e);process.exitCode=1});
