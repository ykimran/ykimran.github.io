import test from 'node:test';
import assert from 'node:assert/strict';
import { encode } from '@auth/core/jwt';
import vercelHandler, { handle,config } from '../api/handler.js';
process.env.APP_ORIGIN='https://studio.example.com';
process.env.AUTH_SECRET='test-secret-only-not-a-deployed-credential-1234567890';
process.env.AUTH_GITHUB_ID='test-client';process.env.AUTH_GITHUB_SECRET='test-client-secret';
const origin=process.env.APP_ORIGIN;
async function cookie(githubId='85554274') {const name='__Secure-authjs.session-token';return `${name}=${await encode({secret:process.env.AUTH_SECRET,salt:name,token:{githubId,githubToken:'test-github-token'},maxAge:60})}`;}
test('anonymous users cannot retrieve editor or repository contents',async()=>{
 assert.equal((await handle(new Request(origin+'/admin'))).status,303);
 assert.equal((await handle(new Request(origin+'/api/content'))).status,401);
});
test('owner authorization uses stable GitHub ID and rejects other accounts',async()=>{
 assert.equal(await config().callbacks.signIn({profile:{id:85554274}}),true);
 assert.equal(await config().callbacks.signIn({profile:{id:123,login:'ykimran'}}),false);
 assert.equal((await handle(new Request(origin+'/api/content',{headers:{cookie:await cookie('123')}}))).status,401);
});
test('access token is not included in the browser session response',async()=>{
 const session=await config().callbacks.session({session:{user:{}},token:{githubId:'85554274',githubToken:'private'}});
 assert.equal(JSON.stringify(session).includes('private'),false);
});
test('publishing rejects cross-origin and missing-origin requests',async()=>{
 for(const o of [undefined,'https://attacker.example']){
  const headers={'Content-Type':'application/json',cookie:await cookie()};if(o)headers.Origin=o;
  assert.equal((await handle(new Request(origin+'/api/content',{method:'PUT',headers,body:'{}'}))).status,403);
 }
});
test('publishing always writes the fixed portfolio path and main branch',async()=>{
 const oldFetch=global.fetch;let call;
 global.fetch=async(url,options)=>{call={url,options};return Response.json({commit:{sha:'published-test-sha'}});};
 try{
  const content=Buffer.from('<!doctype html><script id="portfolio-data" type="application/json">{}</script>').toString('base64');
  const res=await handle(new Request(origin+'/api/content',{method:'PUT',headers:{Origin:origin,'Content-Type':'application/json',cookie:await cookie()},body:JSON.stringify({content,sha:'a'.repeat(40),branch:'different',path:'other-repo'})}));
  assert.equal(res.status,200);assert.equal(call.url,'https://api.github.com/repos/ykimran/ykimran.github.io/contents/index.html');assert.equal(JSON.parse(call.options.body).branch,'main');assert.equal(call.options.headers.Authorization,'Bearer test-github-token');
 }finally{global.fetch=oldFetch;}
});
test('missing OAuth credentials fails closed and shows setup page',async()=>{
 const secret=process.env.AUTH_GITHUB_SECRET;delete process.env.AUTH_GITHUB_SECRET;
 try{assert.equal((await handle(new Request(origin+'/api/content'))).status,503);assert.match(await(await handle(new Request(origin+'/'))).text(),/sign-in is not active yet/);}finally{process.env.AUTH_GITHUB_SECRET=secret;}
});
test('GitHub sign-in starts with CSRF, state, and PKCE protection',async()=>{
 const csrf=await handle(new Request(origin+'/api/auth/csrf'));
 assert.equal(csrf.status,200);
 const {csrfToken}=await csrf.json();assert.equal(typeof csrfToken,'string');
 const cookies=csrf.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
 const response=await handle(new Request(origin+'/api/auth/signin/github',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded',Cookie:cookies},body:new URLSearchParams({csrfToken,callbackUrl:origin+'/admin'})}));
 assert.equal(response.status,302);
 const target=new URL(response.headers.get('location'));assert.equal(target.origin,'https://github.com');assert.equal(target.pathname,'/login/oauth/authorize');assert.equal(target.searchParams.get('client_id'),'test-client');assert.ok(target.searchParams.get('state'));assert.ok(target.searchParams.get('code_challenge'));assert.equal(target.searchParams.get('code_challenge_method'),'S256');assert.equal(target.searchParams.get('redirect_uri'),origin+'/api/auth/callback/github');
});
test('analytics requests require the owner session and valid ranges; missing credentials fail closed',async()=>{
 assert.equal((await handle(new Request(origin+'/api/analytics'))).status,401);
 assert.equal((await handle(new Request(origin+'/api/analytics',{headers:{cookie:await cookie('123')}}))).status,401);
 const headers={cookie:await cookie()};
 assert.equal((await handle(new Request(origin+'/api/analytics?days=365',{headers}))).status,400);
 assert.equal((await handle(new Request(origin+'/api/analytics',{method:'PUT',headers}))).status,405);
 const res=await handle(new Request(origin+'/api/analytics',{headers}),{env:{AUTH_SECRET:process.env.AUTH_SECRET,AUTH_GITHUB_ID:process.env.AUTH_GITHUB_ID,AUTH_GITHUB_SECRET:process.env.AUTH_GITHUB_SECRET,APP_ORIGIN:origin}});
 assert.equal(res.status,503);assert.equal(res.headers.get('cache-control'),'no-store, private');
});
test('dashboard shell uses portfolio-hosted favicons and title without changing the public export template',async()=>{
 const publicSource='<html><head><title>Public name</title><link rel="icon" href="/favicon.ico"><link rel="icon" href="/favicon.png"></head><body><script id="portfolio-data" type="application/json">{}</script></body></html>';
 const oldFetch=global.fetch;
 global.fetch=async()=>Response.json({content:Buffer.from(publicSource).toString('base64'),sha:'a'.repeat(40)});
 try{
  const response=await handle(new Request(origin+'/admin',{headers:{cookie:await cookie()}}),{loadStudio:async()=>({js:'',css:''})});
  const body=await response.text(),head=body.match(/<head>[\s\S]*?<\/head>/)[0];
  assert.match(head,/<title>Portfolio Studio<\/title>/);
  assert.match(head,/https:\/\/ykimran\.github\.io\/favicon\.ico/);
  assert.match(head,/https:\/\/ykimran\.github\.io\/favicon\.png/);
  assert.doesNotMatch(head,/href="\/favicon/);
  const embedded=JSON.parse(body.match(/<script id="public-template" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(embedded,publicSource);
  const login=await(await handle(new Request(origin+'/login'))).text();
  assert.match(login,/https:\/\/ykimran\.github\.io\/favicon\.ico/);
 }finally{global.fetch=oldFetch;}
});

test('untrusted repository HTML is delivered only as inert JSON, with a fresh script nonce',async()=>{
 const hostile='<html onload="window.bad=1"><head><meta http-equiv="refresh" content="0;url=https://attacker.example"><script>window.bad=1</script><style>body{display:none}</style><title>Untrusted title</title></head><body><div id="attacker-controlled">Unsafe</div><script id="portfolio-data" type="application/json">{"intro":"test"}</script><!-- </script><script>window.bad=2</script> --></body></html>';
 const oldFetch=global.fetch;
 global.fetch=async()=>Response.json({content:Buffer.from(hostile).toString('base64'),sha:'a'.repeat(40)});
 try{
  const request=()=>new Request(origin+'/admin',{headers:{cookie:sessionCookie}});
  const sessionCookie=await cookie();
  const bundled={js:'/* trusted editor */',css:'/* trusted css */'};
  const first=await handle(request(),{loadStudio:async()=>bundled});
  const second=await handle(request(),{loadStudio:async()=>bundled});
  assert.equal(first.status,200);
  const html=await first.text(),csp=first.headers.get('content-security-policy');
  const nonce=csp.match(/script-src 'nonce-([^']+)' 'strict-dynamic'/)[1];
  const nextNonce=second.headers.get('content-security-policy').match(/script-src 'nonce-([^']+)'/)[1];
  assert.notEqual(nonce,nextNonce);assert.equal(Buffer.from(nonce,'base64').length,16);
  assert.match(csp,/default-src 'none'/);assert.match(csp,/script-src-attr 'none'/);
  assert.match(csp,/frame-ancestors 'none'/);assert.match(csp,/connect-src 'self'/);
  assert.equal(first.headers.get('cross-origin-resource-policy'),'same-origin');
  assert.equal(first.headers.get('cache-control'),'no-store, private');
  const match=html.match(/<script id="public-template" type="application\/json">([\s\S]*?)<\/script>/);
  assert.equal(JSON.parse(match[1]),hostile);
  const active=html.replace(match[0],'');
  assert.doesNotMatch(active,/attacker-controlled|attacker\.example|window\.bad|Untrusted title|<div id="site"/);
  assert.equal((active.match(/<script\b/g)||[]).length,1);
  assert.ok(active.includes('<script nonce="'+nonce+'">/* trusted editor */</script>'));
  assert.ok(active.includes('<div id="editor-root"></div>'));
 }finally{global.fetch=oldFetch;}
});


test('Vercel request adapter forwards the hardened dashboard response and CSP',async()=>{
 const oldFetch=global.fetch;
 global.fetch=async()=>Response.json({content:Buffer.from('<html><body><script id="portfolio-data" type="application/json">{}</script></body></html>').toString('base64'),sha:'a'.repeat(40)});
 const headers=new Map();
 let body;
 const res={setHeader(key,value){headers.set(key,value)},end(value){body=Buffer.from(value).toString('utf8')}};
 try{
  await vercelHandler({url:'/api/handler?route=admin',query:{route:'admin'},method:'GET',headers:{cookie:await cookie()}},res);
  assert.equal(res.statusCode,200);
  const nonce=headers.get('content-security-policy').match(/script-src 'nonce-([^']+)'/)[1];
  assert.ok(body.includes('<script nonce="'+nonce+'">'));
  assert.equal(headers.get('cache-control'),'no-store, private');
  assert.equal(headers.get('cross-origin-resource-policy'),'same-origin');
 }finally{global.fetch=oldFetch;}
});


test('opaque preview and other origins cannot read private dashboard APIs even with a valid session',async()=>{
 const sessionCookie=await cookie();
 for(const path of ['/api/content','/api/analytics']){
  for(const headers of [{Origin:'null'},{Origin:'https://other.example'},{'Sec-Fetch-Site':'cross-site'},{'Sec-Fetch-Site':'same-site'}]){
   const response=await handle(new Request(origin+path,{headers:{cookie:sessionCookie,...headers}}));
   assert.equal(response.status,403);
  }
 }
});
