import test from 'node:test';
import assert from 'node:assert/strict';
import { encode } from '@auth/core/jwt';
import { handle, backupAssetPath } from '../api/handler.js';
const env={APP_ORIGIN:'https://studio.example.com',AUTH_SECRET:'test-backup-secret-not-a-real-credential-1234567890',AUTH_GITHUB_ID:'fake-client',AUTH_GITHUB_SECRET:'fake-secret'};
const origin=env.APP_ORIGIN;
const sha=ch=>ch.repeat(40),path='assets/certificates/award.jpg';
const jpg=Buffer.from([255,216,255,224,1,2,3,4,255,217]);
const html='<script id="portfolio-data" type="application/json">{}</script>';
async function request(method='GET',body,query='',validOrigin=true){
 const salt='__Secure-authjs.session-token',token=await encode({secret:env.AUTH_SECRET,salt,token:{githubId:'85554274',githubToken:'test-token'},maxAge:60});
 const headers={cookie:salt+'='+token};
 if(method!=='GET'){headers['Content-Type']='application/json';if(validOrigin)headers.Origin=origin;}
 return new Request(origin+'/api/content'+query,{method,headers,...(body?{body:JSON.stringify(body)}:{})});
}
test('asset downloads require owner authentication, reject arbitrary paths and use raw GitHub media',async()=>{
 assert.equal((await handle(new Request(origin+'/api/content?asset='+encodeURIComponent(path)),{env})).status,401);
 let calls=0;const old=global.fetch;
 global.fetch=async(url,options)=>{calls++;assert.match(url,/contents\/assets\/certificates\/award\.jpg\?ref=main$/);assert.equal(options.headers.Accept,'application/vnd.github.raw+json');return new Response(jpg);};
 try{
  const denied=await handle(await request('GET',null,'?asset='+encodeURIComponent('admin-backend/private/studio.js')),{env});assert.equal(denied.status,400);assert.equal(calls,0);
  const r=await handle(await request('GET',null,'?asset='+encodeURIComponent(path)),{env});assert.equal(r.status,200);assert.deepEqual(Buffer.from(await r.arrayBuffer()),jpg);assert.equal(calls,1);
 }finally{global.fetch=old;}
});
test('valid media is staged only as a blob, never a live file; invalid or cross-origin requests fail',async()=>{
 const calls=[],old=global.fetch;
 global.fetch=async(url,options)=>{calls.push({url,options});return Response.json({sha:sha('b')});};
 try{
  const data={path,content:jpg.toString('base64')};
  assert.equal((await handle(await request('POST',data,'',false),{env})).status,403);
  for(const invalid of [{path:'../index.html',content:data.content},{path:'assets/bad.jpg',content:Buffer.from('<html>bad</html>').toString('base64')},{path,content:'x='}])assert.equal((await handle(await request('POST',invalid),{env})).status,400);
  assert.equal(calls.length,0);
  const response=await handle(await request('POST',data),{env});
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{sha:sha('b')});
  assert.equal(calls.length,1);assert.match(calls[0].url,/git\/blobs$/);assert.equal(calls[0].options.method,'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body),{content:data.content,encoding:'base64'});
 }finally{global.fetch=old;}
});
test('content and assets publish in one non-forced commit and preserve unrelated files',async()=>{
 const calls=[],old=global.fetch;
 global.fetch=async(url,options)=>{
  const route=url.split('ykimran.github.io/')[1],body=options.body?JSON.parse(options.body):null;calls.push({route,method:options.method,body});
  if(route==='git/ref/heads/main')return Response.json({object:{sha:sha('a')}});
  if(route==='contents/index.html?ref='+sha('a'))return Response.json({sha:sha('c')});
  if(route==='git/commits/'+sha('a'))return Response.json({tree:{sha:sha('d')}});
  if(route==='git/trees')return Response.json({sha:sha('e')});
  if(route==='git/commits')return Response.json({sha:sha('f')});
  if(route==='git/refs/heads/main')return Response.json({});
  throw Error('Unexpected API '+route);
 };
 try{
  const data={content:Buffer.from(html).toString('base64'),sha:sha('c'),assets:[{path,sha:sha('b')}]};
  const r=await handle(await request('PUT',data),{env});assert.equal(r.status,200);assert.deepEqual(await r.json(),{commit_sha:sha('f')});
  assert.equal(calls.length,6);
  assert.deepEqual(calls[3].body,{base_tree:sha('d'),tree:[{path:'index.html',mode:'100644',type:'blob',content:html},{path,mode:'100644',type:'blob',sha:sha('b')}]});
  assert.deepEqual(calls[5].body,{sha:sha('f'),force:false});assert.equal(calls[5].method,'PATCH');
 }finally{global.fetch=old;}
});
test('asset publish rejects unrelated path and stale website without moving the branch',async()=>{
 const calls=[],old=global.fetch;
 global.fetch=async(url,options)=>{calls.push({url,options});return Response.json(url.endsWith('git/ref/heads/main')?{object:{sha:sha('a')}}:{sha:sha('d')});};
 try{
  const data={content:Buffer.from(html).toString('base64'),sha:sha('c'),assets:[{path:'admin-backend/studio.js',sha:sha('b')}]};
  assert.equal((await handle(await request('PUT',data),{env})).status,400);assert.equal(calls.length,0);
  data.assets[0].path=path;
  await assert.rejects(handle(await request('PUT',data),{env}),err=>err.status===409);
  assert.equal(calls.length,2);assert.ok(calls.every(x=>x.options.method==='GET'));
 }finally{global.fetch=old;}
});
test('asset path rules exclude code, traversal and other repository paths',()=>{
 for(const p of ['assets/certificates/a.jpg','resume.pdf'])assert.equal(backupAssetPath(p),true);
 for(const p of ['assets/a.svg','../../secret.pdf','assets/../file.jpg','admin-backend/a.jpg','assets/.git/a.jpg','index.html'])assert.equal(backupAssetPath(p),false);
});
