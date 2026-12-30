import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('// Portable content backups'),source.indexOf('const studio=editor.querySelector'));
const origin='https://ykimran.github.io';
const jpg=Uint8Array.from([255,216,255,224,4,1,2,3,4,255,217]);
const pdf=new TextEncoder().encode('%PDF-1.7\nexample');
const webp=new TextEncoder().encode('RIFF0000WEBPimage');
const path='assets/certificates/award.jpg';
const data={name:'Example',photo:'data:image/jpeg;base64,AA==',sections:[{items:[
 {url:origin+'/'+path,image:''},{url:origin+'/assets/resume.pdf',image:'https://external.example/photo'},
 {url:'https://github.com/example/project',image:''},{url:origin+'/'+path,image:''}
]}],links:[{url:'https://external.example/about'}]};
function setup(){
 const calls=[];
 const context={TextEncoder,TextDecoder,Uint8Array,Uint32Array,Map,Set,DataView,Blob,URL,crypto,AbortSignal,structuredClone,
  fetch:async url=>{calls.push(url);let bytes=url.includes('award.jpg')?jpg:url.includes('resume.pdf')?pdf:webp;return new Response(bytes);}};
 vm.createContext(context);vm.runInContext(helpers,context);return {context,calls};
}
test('complete ZIP round-trips content, original certificate/PDF bytes and external image; links remain links',async()=>{
 const {context,calls}=setup();
 const zip=await context.makeCompleteBackup(structuredClone(data),new Map(),()=>{});
 assert.equal(zip.type,'application/zip');
 const zipped=new Uint8Array(await zip.arrayBuffer());
 const entries=context.backupUnzip(zipped);
 assert.deepEqual(entries.get('files/'+path),jpg);
 assert.deepEqual(entries.get('files/assets/resume.pdf'),pdf);
 assert.deepEqual(JSON.parse(new TextDecoder().decode(entries.get('portfolio-content.json'))),data);
 const restored=await context.readCompleteBackup(zipped,()=>{});
 assert.equal(restored.assets.length,3);assert.equal(restored.candidate.photo,data.photo);
 assert.equal(restored.candidate.sections[0].items[0].url,data.sections[0].items[0].url);
 assert.equal(restored.candidate.sections[0].items[2].url,data.sections[0].items[2].url);
 assert.match(restored.candidate.sections[0].items[1].image,/^https:\/\/ykimran\.github\.io\/assets\/backup-imports\/[a-f0-9]{64}\.webp$/);
 assert.equal(calls.length,3);assert.match(calls[0],/^\/api\/content\?asset=/);assert.ok(calls.includes('https://external.example/photo'));
});
test('re-export prefers privately restored file bytes over the live file',async()=>{
 const {context,calls}=setup();const replacement=Uint8Array.from([...jpg,9]);
 const zip=await context.makeCompleteBackup(structuredClone(data),new Map([[path,replacement]]));
 assert.deepEqual(context.backupUnzip(new Uint8Array(await zip.arrayBuffer())).get('files/'+path),replacement);
 assert.equal(calls.length,2);
});
test('rejects corrupted ZIP, unexpected file paths and missing assets',async()=>{
 const {context}=setup();
 const zip=await context.makeCompleteBackup(structuredClone(data),new Map());
 const entries=context.backupUnzip(new Uint8Array(await zip.arrayBuffer()));const corrupt=new Uint8Array(await zip.arrayBuffer());corrupt[60]^=1;
 assert.throws(()=>context.backupUnzip(corrupt),/Invalid|corrupted/);
 entries.set('files/../evil.jpg',jpg);
 let bad=await context.backupZip(entries).arrayBuffer();assert.throws(()=>context.backupUnzip(new Uint8Array(bad)),/Unexpected ZIP file path/);
 entries.delete('files/../evil.jpg');entries.delete('files/'+path);bad=await context.backupZip(entries).arrayBuffer();
 await assert.rejects(context.readCompleteBackup(new Uint8Array(bad),()=>{}),/Missing or damaged/);
});
test('fails instead of silently omitting an inaccessible referenced file',async()=>{
 const {context}=setup();context.fetch=async()=>new Response('',{status:404});
 await assert.rejects(context.makeCompleteBackup(structuredClone(data),new Map()),/Complete backup stopped.*award\.jpg/);
});
test('only safe media paths are accepted; embedded images and normal navigation are not separate files',()=>{
 const {context}=setup();
 for(const path of ['../index.html','assets/../bad.jpg','assets/.github/a.jpg','assets/test.svg','admin-backend/test.jpg','https://example.com/a.jpg','assets/a\\b.jpg'])assert.equal(context.backupPath(path),false,path);
 for(const path of ['assets/certificates/a.webp','resume.pdf','assets/backup-imports/a.jpg'])assert.equal(context.backupPath(path),true,path);
 assert.equal(context.backupReferences(data).size,3);
});
