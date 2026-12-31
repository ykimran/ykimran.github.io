import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('function footerName('),source.indexOf('const fontChoices ='));
const fields=source.slice(source.indexOf('function footerFields(){'),source.indexOf('function showFields(){'));
const handler=source.slice(source.indexOf("fields.addEventListener('click',e=>{"),source.indexOf("editor.querySelectorAll('[data-tab]').forEach",source.indexOf("fields.addEventListener('click',e=>{")));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setup(data={name:'Imran Yakub Ali'}){
 let click;const calls={changed:0,show:0,main:0,focus:0};
 const context={URL,structuredClone,esc,data,field:(label,path,value)=>'<input data-path="'+path+'" value="'+esc(value)+'">',fields:{addEventListener:(_,fn)=>{click=fn},querySelector:()=>({querySelector:()=>({disabled:false,focus(){calls.focus++}})})},changed(){calls.changed++},showFields(){calls.show++},useMainPreview(){calls.main++},message(){}};
 vm.createContext(context);vm.runInContext(helpers+fields+handler+'\nensureFooterData(data);',context);
 return {data,context,calls,click(dataset,disabled=false){click({target:{closest:()=>({dataset,disabled})}})}};
}
test('copyright stays independent of the profile name; blank copyright hides the notice',()=>{
 const t=setup();t.data.name='New profile name';
 assert.match(t.context.footerMarkup(t.data),/© \d{4} Imran Yakub Ali/);
 t.data.copyrightName='Imran <Yakub>';
 assert.match(t.context.footerMarkup(t.data),/Imran &lt;Yakub&gt;/);
 t.data.copyrightName='';
 assert.doesNotMatch(t.context.footerMarkup(t.data),/©/);
});
test('footer links can be reordered, removed entirely, then added again',()=>{
 const t=setup();
 t.click({moveFooterLink:'0,1'});
 assert.deepEqual(t.data.footerVersionLinks.map(l=>l.label),['V0.2','V0.1']);assert.equal(t.calls.focus,1);
 t.click({removeFooterLink:'0'});t.click({removeFooterLink:'0'});
 assert.equal(t.data.footerVersionLinks.length,0);assert.doesNotMatch(t.context.footerMarkup(t.data),/<a /);
 t.click({addFooterLink:''});assert.equal(t.data.footerVersionLinks.length,1);assert.deepEqual(JSON.parse(JSON.stringify(t.data.footerVersionLinks[0])),{label:'',url:''});
 t.data.footerVersionLinks[0]={label:'V0.3',url:'/v0.3/'};
 assert.match(t.context.footerMarkup(t.data),/href="https:\/\/ykimran\.github\.io\/v0\.3\/">V0\.3<\/a>/);
 assert.equal(t.calls.changed,4);assert.equal(t.calls.show,4);assert.equal(t.calls.main,4);
 assert.match(t.context.footerFields(),/data-path="footerVersionLinks\.0\.url"/);
});
test('version links reject unsafe URLs and escape user-provided labels',()=>{
 const t=setup();
 for(const value of ['javascript:alert(1)','//example.com','/\\example.com','http://example.com','https://a@example.com','data:text/html,x'])assert.equal(t.context.safeFooterURL(value),'');
 assert.equal(t.context.safeFooterURL('/v0.3/'),'https://ykimran.github.io/v0.3/');
 assert.equal(t.context.safeFooterURL('https://example.com/version'),'https://example.com/version');
 t.data.footerVersionLinks=[{label:'<Version>',url:'/v0.3/'},{label:'Bad',url:'javascript:alert(1)'}];
 assert.match(t.context.footerMarkup(t.data),/&lt;Version&gt;/);assert.doesNotMatch(t.context.footerMarkup(t.data),/Bad/);
});
test('invalid moves and removals leave data unchanged',()=>{
 const t=setup(),before=JSON.stringify(t.data);
 for(const dataset of [{moveFooterLink:'0,-1'},{moveFooterLink:'1,1'},{moveFooterLink:'0,2'},{removeFooterLink:'NaN'},{removeFooterLink:'5'}])t.click(dataset);
 t.click({moveFooterLink:'0,1'},true);
 assert.equal(JSON.stringify(t.data),before);assert.equal(t.calls.changed,0);
});
