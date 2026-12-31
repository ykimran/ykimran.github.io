import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const studio=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const page=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const get=(from,to)=>studio.slice(studio.indexOf(from),studio.indexOf(to,studio.indexOf(from)));
const controls=get('function scrollingControls()','function footerFields()');
const input=get("fields.addEventListener('input'","fields.addEventListener('change'");
const setPath=get('function setPath(','function getPath(');
const initial=JSON.parse(page.match(/<script id="portfolio-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
const loader=page.match(/<script>\s*(\/\* Progressive desktop wheel smoothing\.[\s\S]*?)<\/script>/)[1];

test('scrolling toggle defaults to on and reflects saved true/false values',()=>{
 const context=vm.createContext({data:{}});
 vm.runInContext(controls,context);
 assert.match(context.scrollingControls(),/data-path="v3Style\.smoothScroll" checked/);
 for(const enabled of [false,true]){
  context.data.v3Style={smoothScroll:enabled};
  assert.equal(/data-path="v3Style\.smoothScroll" checked/.test(context.scrollingControls()),enabled);
 }
 assert.match(studio,/\$\{scrollingControls\(\)\}/);
});
test('checkbox saves its Boolean and refreshes the main preview',()=>{
 let handler,changed=0,main=0;
 const context=vm.createContext({data:{v3Style:{theme:'light'}},fields:{addEventListener:(event,fn)=>{if(event==='input')handler=fn}},useMainPreview:()=>main++,changed:()=>changed++});
 vm.runInContext(setPath+input,context);
 for(const checked of [false,true]){
  handler({target:{type:'checkbox',checked,dataset:{path:'v3Style.smoothScroll'}}});
  assert.equal(context.data.v3Style.smoothScroll,checked);
 }
 assert.equal(context.data.v3Style.theme,'light');
 assert.equal(changed,2);assert.equal(main,2);
});
test('validation accepts missing and Boolean values but rejects a malformed preference',()=>{
 const block=studio.match(/function validate\(d, allowIncomplete=false\)\{[\s\S]*?\n\}/)[0];
 const context=vm.createContext({fontChoices:['Plus Jakarta Sans','Manrope','DM Sans','Inter','System'],safeURL:()=>true,safeFooterURL:()=>true});
 vm.runInContext(block,context);
 const data=structuredClone(initial);
 for(const v of [undefined,true,false]){
  data.v3Style.smoothScroll=v;
  assert.doesNotThrow(()=>context.validate(data));
 }
 data.v3Style.smoothScroll='false';
 assert.throws(()=>context.validate(data),/Invalid smooth scrolling setting/);
});
function simulate({preference,desktop=true,reduced=false,cores=8,memory=8,saveData=false,path='/',withVendor=false}={}){
 const requests=[],calls={media:0,events:0,instances:0};
 const document={documentElement:{style:{}},readyState:'complete',head:{append:s=>requests.push(s.src)},createElement:()=>({}),addEventListener:()=>calls.events++};
 class Lenis{constructor(options){calls.instances++;calls.options=options}on(){}destroy(){}}
 const context={v3InitialData:{v3Style:{smoothScroll:preference}},location:{pathname:path},document,navigator:{hardwareConcurrency:cores,deviceMemory:memory,connection:{saveData,addEventListener:()=>calls.events++}},matchMedia:q=>{calls.media++;return{matches:q.includes('reduced-motion')?reduced:desktop,addEventListener:()=>calls.events++}},requestIdleCallback:fn=>fn(),setTimeout:fn=>fn(),window:{requestIdleCallback:true,...(withVendor?{Lenis}:{})}};
 vm.runInNewContext(loader,context);
 return {calls,requests};
}
test('disabling scrolling or visiting the dashboard shell skips Lenis entirely',()=>{
 for(const options of [{preference:false},{path:'/admin'}]){
  const {calls,requests}=simulate(options);
  assert.equal(calls.media,0);assert.equal(calls.events,0);assert.equal(requests.length,0);
 }
});
test('enabled or legacy settings load the library only on eligible devices',()=>{
 for(const preference of [undefined,true]){
  const {requests}=simulate({preference});assert.equal(requests.length,1);assert.match(requests[0],/lenis-1\.3\.32\.min\.js$/);
 }
 for(const options of [{desktop:false},{reduced:true},{cores:2},{memory:2},{saveData:true}]){
  assert.equal(simulate(options).requests.length,0);
 }
 const {calls}=simulate({withVendor:true,preference:true});assert.equal(calls.instances,1);
 assert.equal(calls.options.lerp,0.10);assert.equal(calls.options.syncTouch,false);
});
