import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const studio=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');

test('editor reads only inert portfolio JSON without importing repository nodes into the active page',()=>{
 const context=vm.createContext({document:{
  createElement(tag){
   assert.equal(tag,'template');
   return {set innerHTML(source){assert.equal(source,html)},content:{querySelector(selector){
    assert.equal(selector,'script#portfolio-data[type="application/json"]');
    return {textContent:'{"name":"Portfolio"}'};
   }}};
  }
 }});
 vm.runInContext(studio.slice(studio.indexOf('function readPortfolioData('),studio.indexOf('let initialData;')),context);
 assert.equal(context.readPortfolioData(html).name,'Portfolio');
 assert.doesNotMatch(studio,/site\.innerHTML|window\.portfolioReady|document\.documentElement\.outerHTML/);
});

test('preview is opaque-origin and its script nonce is never added to export or publishing',()=>{
 const start=studio.indexOf('function serialize('),end=studio.indexOf("const DRAFT=");
 const functions=studio.slice(start,end);
 const scripts=[{setAttribute(k,v){this[k]=v}},{setAttribute(k,v){this[k]=v}}];
 const doc={
  getElementById:()=>({textContent:''}),querySelector:()=>null,querySelectorAll:sel=>{assert.equal(sel,'script');return scripts;},
  documentElement:{get outerHTML(){return '<html>'+scripts.map(s=>'<script'+(s.nonce?' nonce="'+s.nonce+'"':'')+'></script>').join('')+'</html>'}}
 };
 const context=vm.createContext({template:html,previewNonce:'generated-test-nonce',data:{},writePortfolioSEO(){},DOMParser:class{parseFromString(){return doc}}});
 vm.runInContext(functions,context);
 assert.doesNotMatch(context.serialize(),/nonce=/);
 assert.match(context.serialize(html,true),/nonce="generated-test-nonce"/);
 assert.match(studio,/<iframe[^>]+sandbox="allow-scripts">/);
 assert.doesNotMatch(studio,/<iframe[^>]+allow-same-origin/);
 assert.match(studio,/frame\.srcdoc=serialize\(template,true\)/);
 assert.match(studio,/frame\.srcdoc=previewHTML\(doc\)/);
 assert.match(studio,/content:encode64\(serialize\(decode64\(current\.content\)\)\)/);
});
