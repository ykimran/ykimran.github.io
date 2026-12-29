import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const controls=src.slice(src.indexOf('function sectionHeader('),src.indexOf('function itemOrderControls('));
const click=src.slice(src.indexOf("fields.addEventListener('click',e=>{"),src.indexOf("editor.querySelectorAll('[data-tab]').forEach(b=>b.onclick="));
const drag=src.slice(src.indexOf('// Pointer capture supports'),src.indexOf('function download(',src.indexOf('// Pointer capture supports')));
function setup(){
 const sections=['A','B','C','D'].map(label=>({label,visible:true,items:[{title:label}]}));
 const data={sections}, listeners={}, calls={saved:0,rendered:0,focused:0,prevented:0}, classes=()=>{const s=new Set();return {add:(...a)=>a.forEach(x=>s.add(x)),remove:(...a)=>a.forEach(x=>s.delete(x)),contains:x=>s.has(x)}};
 const cards=sections.map((_,i)=>({classList:classes(),getBoundingClientRect:()=>({top:i*80,height:64})}));
 const handle={dataset:{sectionGrip:'0'},focus(){calls.focused++},setPointerCapture(){this.captured=true},hasPointerCapture(){return this.captured},releasePointerCapture(){this.captured=false},scrollIntoView(){}};
 const fields={addEventListener:(key,fn)=>listeners[key]=fn,querySelector:()=>handle,querySelectorAll:()=>cards};
 let confirmed=false;
 const ctx={data,fields,studio:{querySelector:()=>({getBoundingClientRect:()=>({bottom:0})}),getBoundingClientRect:()=>({bottom:700})},esc:s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;'),changed:()=>calls.saved++,showFields:()=>calls.rendered++,confirm:()=>confirmed,requestAnimationFrame:()=>1,cancelAnimationFrame(){}};
 vm.createContext(ctx);vm.runInContext(controls+click+drag,ctx);
 const dispatch=(event,props={})=>listeners[event]({target:{closest:()=>handle},pointerId:1,isPrimary:true,button:0,clientY:32,preventDefault(){calls.prevented++},...props});
 const button=(dataset,disabled=false)=>dispatch('click',{target:{closest:selector=>selector==='button'?{dataset,disabled}: {classList:{contains:()=>true}}}});
 return {ctx,data,cards,calls,handle,dispatch,button,confirmRemoval(){confirmed=true},order:()=>data.sections.map(s=>s.label)};
}
test('section headers have six-dot grips, titles and accessible visibility/reorder controls',()=>{
 const t=setup();
 const first=t.ctx.sectionHeader(t.data.sections[0],0);
 assert.match(first,/data-move="0,-1" disabled/);
 assert.match(first,/data-section-visibility="0" aria-pressed="true"/);
 assert.match(first,/title="Hide on website"/);
 assert.match(first,/data-section-grip="0"/);
 assert.equal((first.match(/r="1.6"/g)||[]).length,6);
 assert.match(t.ctx.sectionHeader(t.data.sections[3],3),/data-move="3,1" disabled/);
 t.data.sections[0].visible=false;
 assert.match(t.ctx.sectionHeader(t.data.sections[0],0),/title="Show on website"/);
});
test('reorder buttons preserve items and bounds, visibility saves, removal requires confirmation',()=>{
 const t=setup(),a=t.data.sections[0];
 t.button({move:'0,-1'},true);assert.equal(t.calls.saved,0);
 t.button({move:'0,1'});assert.deepEqual(t.order(),['B','A','C','D']);assert.equal(t.data.sections[1],a);
 t.button({sectionVisibility:'1'});assert.equal(a.visible,false);
 t.button({removeSection:'1'});assert.equal(t.data.sections.length,4);
 t.confirmRemoval();t.button({removeSection:'1'});assert.equal(t.data.sections.length,3);
 assert.equal(t.calls.saved,3);
});
test('pointer drag uses insertion indicator and moves the entire section once on drop',()=>{
 const t=setup(),a=t.data.sections[0];
 t.dispatch('pointerdown');assert(t.handle.captured);
 t.dispatch('pointermove',{clientY:222});
 assert(t.cards[0].classList.contains('section-dragging'));
 assert(t.cards[3].classList.contains('section-drop-before'));
 assert.equal(t.calls.saved,0);
 t.dispatch('pointerup',{clientY:222});
 assert.deepEqual(t.order(),['B','C','A','D']);
 assert.equal(t.data.sections[2],a);assert.equal(t.calls.saved,1);
 assert(!t.handle.captured);assert(!t.cards[0].classList.contains('section-dragging'));
});
test('cancel and short pointer movement do not reorder; keyboard grip can move a section',()=>{
 const t=setup();
 t.dispatch('pointerdown');t.dispatch('pointermove',{clientY:222});t.dispatch('pointercancel');
 assert.deepEqual(t.order(),['A','B','C','D']);
 t.dispatch('pointerdown');t.dispatch('pointerup',{clientY:34});
 assert.equal(t.calls.saved,0);
 t.dispatch('keydown',{key:'ArrowDown'});assert.deepEqual(t.order(),['B','A','C','D']);assert.equal(t.calls.saved,1);
});
