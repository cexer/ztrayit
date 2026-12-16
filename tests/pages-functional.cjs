"use strict";
const assert = require("node:assert/strict");

// Installed only for the dedicated reload, after the startup sampler has stopped.
function observe(early) {
    const data = window.__pageEvidence = {queries:[], changes:[], prepared:{}, clicks:0, held:false};
    const idle = window.requestIdleCallback.bind(window);
    const fields = {getManagedWindows:"windows",getShellIcons:"icons",getActiveWindows:"windows",
                    getProfiles:"profiles",getLogs:"lines"};
    document.addEventListener("DOMContentLoaded", () => {
        const notify = window.onWindowsChanged;
        if(typeof notify==="function") window.onWindowsChanged=function(...args){
            data.changes.push(performance.now());
            return notify.apply(this,args);
        };
        new MutationObserver(records=>{
            for(const {target} of records){
                if(target.id && target.dataset.preparedSize)
                    data.prepared[target.id]=performance.now();
            }
        }).observe(document,{subtree:true,attributes:true,attributeFilter:["data-prepared-size"]});
        const call = window.callNative;
        window.callNative = (name, args) => {
            const start = performance.now();
            const result = call(name, args);
            if (Object.hasOwn(fields,name)){
                const rows=result?.[fields[name]];
                const count=Array.isArray(rows)?rows.length:null;
                data.queries.push({name,start,end:performance.now(),count,ok:count!==null && result.ok!==false});
            }
            if (name==="getWindowState" && result?.showRedeemed && result.visible && !data.shown)
                data.shown = performance.now();
            return result;
        };
    }, {once:true});
    document.addEventListener("click", event => {
        data.clicks++;
        if(event.isTrusted && event.target.closest('zui-tab[bind="profiles"]')) data.click = performance.now();
    },true);
    if (!early) return;
    // Hold only the interval between querying profiles and mounting that panel.
    window.requestIdleCallback = (fn, options) => {
        if(!data.released && !data.held && data.queries.some(q=>q.name==="getProfiles") &&
           !document.querySelector("#profiles-layout")){
            data.held=true;
            window.__resumePageTest=()=>{
                data.released=true;
                window.requestIdleCallback=idle;
                idle(fn,options);
            };
            return -1;
        }
        return idle(fn,options);
    };
}
function inspect() {
    const data=window.__pageEvidence;
    if(!data || !window.__ztrayit?.app) return null;
    const pages=["windows","activewin","profiles","logs"].map(name=>{
        const host=document.getElementById("page-"+name);
        const layout=document.getElementById(name+"-layout");
        const rect=layout?.getBoundingClientRect();
        return {name,width:rect?.width,height:rect?.height,prepared:host?.dataset.preparedSize,
                hidden:host?.inert,visibility:host && getComputedStyle(host).visibility};
    });
    const button=document.querySelector('zui-tab[bind="profiles"] button')?.getBoundingClientRect();
    return {...data,pages,origin:performance.timeOrigin,at:performance.now(),
        active:window.__ztrayit.app.state.activeTab,
        point:button && {x:button.x+button.width/2,y:button.y+button.height/2}};
}
function verify(data,early) {
    assert.equal(data.clicks,early?1:0);
    assert.equal(data.active,early?"profiles":"options");
    assert.equal(data.pages.length,4);
    for(const page of data.pages){
        assert.ok(page.width>0 && page.height>0 && page.prepared);
        assert.equal(page.hidden,page.name!==data.active);
        assert.equal(page.visibility,page.hidden?"hidden":"visible");
    }
    for(const name of ["getManagedWindows","getShellIcons","getActiveWindows","getProfiles","getLogs"]){
        const calls=data.queries.filter(q=>q.name===name);
        assert.equal(calls.length,1,name);
        assert.ok(Number.isInteger(calls[0].count) && calls[0].ok && calls[0].start>=data.shown,name);
    }
}
async function probe(client,early,report){
    const origin=await client.evaluate("performance.timeOrigin");
    const token=await client.observePages(early);
    async function wait(predicate){
        const deadline=Date.now()+10000;
        while(Date.now()<deadline){
            let d;
            try { d=await client.evaluate("("+inspect.toString()+")()"); }
            catch(e){ if(!/context|navigat/i.test(e.message))throw e; }
            if(d && d.origin>origin){report.lastObserved=d;if(predicate(d))return d;}
            await new Promise(resolve=>setTimeout(resolve,25));
        }
        throw Error("Page preparation deadline");
    }
    try{
        await client.reload();
        if(early){
            const held=await wait(d=>d.held && d.point);
            report.steps.push({name:"held",held});
            assert.ok(!held.pages[2].prepared && held.active==="options");
            await client.clickProfile(held.point);
            const activated=await wait(d=>d.click && d.active==="profiles" && d.pages[2].width>0);
            report.clickToLayoutReadUpperMs=activated.at-activated.click;
            report.steps.push({name:"promoted",activated});
            await client.evaluate("window.__resumePageTest()");
        }
        const completed=await wait(d=>d.pages.every(p=>p.prepared && p.width>0 && p.height>0));
        report.steps.push({name:"all-pages",completed});
        verify(completed,early);
    }finally{
        await client.removeObserver(token);
    }
}
module.exports={probe,observe,inspect,verify};
