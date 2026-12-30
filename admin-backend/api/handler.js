import { Auth } from '@auth/core';
import GitHub from '@auth/core/providers/github';
import { getToken } from '@auth/core/jwt';
import { readFile } from 'node:fs/promises';

const REPO='ykimran/ykimran.github.io';
const OWNER_ID='85554274';
const CONTENT_URL=`https://api.github.com/repos/${REPO}/contents/`;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const configured=(env=process.env)=>Boolean(env.AUTH_SECRET&&env.AUTH_GITHUB_ID&&env.AUTH_GITHUB_SECRET&&env.APP_ORIGIN);
export function config(env=process.env){return {
 secret:env.AUTH_SECRET,trustHost:true,basePath:'/api/auth',useSecureCookies:true,
 providers:[GitHub({clientId:env.AUTH_GITHUB_ID,clientSecret:env.AUTH_GITHUB_SECRET,checks:['pkce','state'],authorization:{params:{scope:'read:user public_repo'}}})],
 session:{strategy:'jwt',maxAge:4*60*60},
 callbacks:{
  async signIn({profile}){return String(profile?.id)===OWNER_ID;},
  async jwt({token,account,profile}){if(account){token.githubId=String(profile?.id);token.githubToken=account.access_token;}return token;},
  async session({session,token}){session.user.githubId=token.githubId;return session;},
  async redirect({url,baseUrl}){try{const target=new URL(url,baseUrl);return target.origin===baseUrl?target.href:baseUrl+'/admin';}catch{return baseUrl+'/admin';}}
 },
 logger:{error(error){console.error('Authentication error:',error.type||'unknown');}}
};}
export async function session(request,env=process.env){
 if(!configured(env))return null;
 // Accept only the encrypted HttpOnly cookie; do not accept arbitrary bearer tokens.
 const headers=new Headers();if(request.headers.get('cookie'))headers.set('cookie',request.headers.get('cookie'));
 const token=await getToken({req:{headers},secret:env.AUTH_SECRET,secureCookie:true});
 return token?.githubId===OWNER_ID&&typeof token.githubToken==='string'&&token.githubToken?token:null;
}
export async function githubContent(token,method='GET',body,version='main'){
 const previewPaths={'v0.1':'v0.1/index.html','v0.2':'v0.2/index.html',v2:'v0.2/index.html',v3:'index.html'};
 const path=method==='GET'?(previewPaths[version]||'index.html'):'index.html';
 const response=await fetch(CONTENT_URL+path+(method==='GET'?'?ref=main':''),{method,headers:{Accept:'application/vnd.github+json',Authorization:`Bearer ${token.githubToken}`,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'ykimran-portfolio-admin',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
 if(!response.ok){const e=Error(response.status===409?'The repository changed. Export a backup and refresh.':response.status===401||response.status===403?'GitHub access expired or was denied. Sign out and sign in again.':'GitHub is unavailable. Your draft is safe.');e.status=response.status===409?409:502;throw e;}
 return response.json();
}
// Backup operations are confined to media files in this portfolio repository.
const BACKUP_FILE_LIMIT=3000000, BACKUP_REQUEST_LIMIT=4100000, BACKUP_COUNT_LIMIT=100;
export function backupAssetPath(path){
 return typeof path==='string'&&path.length<=240&&/^(?:assets\/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*|)(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*)\.(?:jpe?g|png|webp|gif|avif|pdf|ico|bmp)$/i.test(path)&&path.split('/').every(p=>p!=='.'&&p!=='..');
}
function mediaMatches(path,a){
 const tag=(offset,len)=>a.subarray(offset,offset+len).toString('ascii');
 if(a.length<8)return false;
 let type='';
 if(a[0]===255&&a[1]===216&&a[2]===255)type='jpg';
 else if(a[0]===137&&tag(1,3)==='PNG'&&a[4]===13&&a[5]===10&&a[6]===26&&a[7]===10)type='png';
 else if(tag(0,4)==='RIFF'&&tag(8,4)==='WEBP')type='webp';
 else if(['GIF87a','GIF89a'].includes(tag(0,6)))type='gif';
 else if(tag(0,5)==='%PDF-')type='pdf';
 else if(tag(4,4)==='ftyp'&&['avif','avis'].includes(tag(8,4)))type='avif';
 else if(a[0]===0&&a[1]===0&&a[2]===1&&a[3]===0)type='ico';
 else if(tag(0,2)==='BM')type='bmp';
 return !!type&&path.toLowerCase().replace(/\.jpeg$/,'.jpg').endsWith('.'+type);
}
const backupSHA=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const gitRoot='https://api.github.com/repos/'+REPO+'/';
const backupGitPath=path=>path.split('/').map(encodeURIComponent).join('/');
async function backupGit(token,path,{method='GET',body,raw=false}={}){
 const response=await fetch(gitRoot+path,{method,headers:{Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json',Authorization:'Bearer '+token.githubToken,'X-GitHub-Api-Version':'2022-11-28','User-Agent':'ykimran-portfolio-admin',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});
 if(!response.ok){
  const conflict=[409,422].includes(response.status);
  const e=Error(conflict?'The repository changed. Refresh the dashboard before publishing.':response.status===404?'A referenced backup file was not found.':response.status===401||response.status===403?'GitHub access expired or was denied. Sign out and sign in again.':'GitHub is unavailable. Your draft is safe.');
  e.status=conflict?409:response.status===404?404:502;throw e;
 }
 if(raw){
  if(Number(response.headers.get('content-length'))>BACKUP_FILE_LIMIT){const e=Error('Referenced file exceeds 3 MB.');e.status=413;throw e;}
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes.length>BACKUP_FILE_LIMIT){const e=Error('Referenced file exceeds 3 MB.');e.status=413;throw e;}
  return bytes;
 }
 return response.json();
}
async function publishWithAssets(token,body,content){
 // Only an explicit Publish request stages the media blobs and advances main. The
 // final tree update is atomic, and force=false prevents overwriting a newer commit.
 const head=(await backupGit(token,'git/ref/heads/main')).object.sha;
 if(!backupSHA(head))throw Error('Invalid repository reference.');
 const current=await backupGit(token,'contents/index.html?ref='+head);
 if(current.sha!==body.sha){const e=Error('The repository changed. Refresh the dashboard before publishing.');e.status=409;throw e;}
 const base=(await backupGit(token,'git/commits/'+head)).tree.sha;
 const tree=[{path:'index.html',mode:'100644',type:'blob',content},...body.assets.map(a=>({path:a.path,mode:'100644',type:'blob',sha:a.sha}))];
 const next=await backupGit(token,'git/trees',{method:'POST',body:{base_tree:base,tree}});
 const commit=await backupGit(token,'git/commits',{method:'POST',body:{message:'Restore portfolio content and backup files',tree:next.sha,parents:[head]}});
 await backupGit(token,'git/refs/heads/main',{method:'PATCH',body:{sha:commit.sha,force:false}});
 return commit.sha;
}

function page(title,body){return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Portfolio Studio</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"><style>body{margin:0;background:#1b1c20;color:#f8f8fa;font:16px/1.8 'Plus Jakarta Sans',sans-serif;min-height:100svh;display:grid;place-items:center}main{width:min(560px,calc(100% - 44px));padding:48px 0}small{color:#c8b9ff;letter-spacing:3px;font-size:11px}h1{font-size:clamp(38px,9vw,60px);line-height:1.1;letter-spacing:-.05em;font-weight:600}p{color:#b6b5c0}a,button{display:inline-block;background:#c8b9ff;color:#25203b;border:0;border-radius:100px;padding:14px 22px;text-decoration:none;font:600 14px 'Plus Jakarta Sans',sans-serif}code{overflow-wrap:anywhere;color:#c8b9ff}li{margin-bottom:10px}.secondary{background:none;color:#c8b9ff;padding-left:0}</style></head><body><main><small>YK / PRIVATE CONTENT STUDIO</small>${body}</main></body></html>`;}
function reply(body,status=200,type='text/html; charset=utf-8'){return new Response(body,{status,headers:{'Content-Type':type,'Cache-Control':'no-store, private','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"frame-ancestors 'none'; base-uri 'self'; object-src 'none'"}});}
const json=(value,status=200)=>reply(JSON.stringify(value),status,'application/json; charset=utf-8');
export async function handle(request,{env=process.env,loadStudio}={}){
 const url=new URL(request.url),path=url.pathname;
 if(!['GET','POST','PUT'].includes(request.method))return json({error:'Method not allowed'},405);
 if(path==='/health')return json({ok:true,configured:configured(env)});
 if(path==='/'||path==='/login'){
  const body=configured(env)?`<h1>Your next chapter starts here.</h1><p>Sign in with GitHub to update your portfolio. Only the owner account, <strong>ykimran</strong>, can access the editor.</p><a href="/api/auth/signin?callbackUrl=%2Fadmin">Sign in with GitHub ↗</a><p><a class="secondary" href="https://ykimran.github.io/">Back to portfolio</a></p>`:`<h1>Your studio is ready for setup.</h1><p>GitHub sign-in is not active yet. The owner needs to register an OAuth app and configure its credentials on the dashboard host.</p><p>Homepage URL:<br><code>${escapeHTML(env.APP_ORIGIN||url.origin)}</code></p><p>Authorization callback URL:<br><code>${escapeHTML(env.APP_ORIGIN||url.origin)}/api/auth/callback/github</code></p><p>Store the client ID as <code>AUTH_GITHUB_ID</code> and the client secret as <code>AUTH_GITHUB_SECRET</code> as encrypted secrets on the dashboard host, then redeploy.</p><a class="secondary" href="https://ykimran.github.io/">Back to portfolio</a>`;
  return reply(page('Sign in',body));
 }
 if(!configured(env))return path==='/admin'?Response.redirect(new URL('/',url),303):json({error:'GitHub sign-in requires owner setup.'},503);
 const allowedOrigin=new URL(env.APP_ORIGIN).origin;
 if(url.origin!==allowedOrigin)return json({error:'Use the production dashboard address.'},400);
 if(path.startsWith('/api/auth/')){
  const response=await Auth(request,config(env));
  response.headers.set('Cache-Control','no-store, private');return response;
 }
 if(path!=='/admin'&&path!=='/api/content')return json({error:'Not found'},404);
 const token=await session(request,env);
 if(!token)return path==='/admin'?Response.redirect(new URL('/',url),303):json({error:'Sign in with the owner GitHub account.'},401);
 if(path==='/admin'){
  if(request.method!=='GET')return json({error:'Method not allowed'},405);
  const file=await githubContent(token),source=Buffer.from(file.content,'base64').toString('utf8');
  const {js,css}=loadStudio?await loadStudio():{js:await readFile(new URL('../private/studio.js',import.meta.url),'utf8'),css:await readFile(new URL('../private/studio.css',import.meta.url),'utf8')};
  const extra=`<script id="public-template" type="application/json">${JSON.stringify(source).replace(/</g,'\\u003c')}</script><style>${css}</style><script>${js}</script>`;
  return reply(source.replace('</body>',extra+'</body>'));
 }
 if(request.method==='GET'&&url.searchParams.has('asset')){
  const asset=url.searchParams.get('asset');
  if(!backupAssetPath(asset))return json({error:'Invalid backup file path.'},400);
  const bytes=await backupGit(token,'contents/'+backupGitPath(asset)+'?ref=main',{raw:true});
  if(!mediaMatches(asset,Buffer.from(bytes)))return json({error:'Referenced file is not supported media.'},400);
  return reply(bytes,200,'application/octet-stream');
 }
 if(request.method==='GET'){const version=url.searchParams.get('version')||'main';if(!['main','v0.1','v0.2','v2','v3'].includes(version))return json({error:'Unknown preview version.'},400);return json(await githubContent(token,'GET',undefined,version));}
 if(request.method==='POST'){
  if(request.headers.get('origin')!==allowedOrigin||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid backup publishing request origin.'},403);
  let asset;try{const raw=await request.text();if(raw.length>BACKUP_REQUEST_LIMIT)return json({error:'Backup file is too large.'},413);asset=JSON.parse(raw);}catch{return json({error:'Invalid backup file request.'},400);}
  if(!asset||!backupAssetPath(asset.path)||typeof asset.content!=='string'||asset.content.length>4000000||asset.content.length%4!==0||!(/^[A-Za-z0-9+/]+={0,2}$/).test(asset.content))return json({error:'Invalid backup file.'},400);
  const bytes=Buffer.from(asset.content,'base64');
  if(bytes.length>BACKUP_FILE_LIMIT||!mediaMatches(asset.path,bytes))return json({error:'Invalid or oversized backup media.'},400);
  const blob=await backupGit(token,'git/blobs',{method:'POST',body:{content:asset.content,encoding:'base64'}});
  return json({sha:blob.sha});
 }
 if(request.method!=='PUT')return json({error:'Method not allowed'},405);
 if(request.headers.get('origin')!==allowedOrigin||!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid publishing request origin.'},403);
 let body;try{const raw=await request.text();if(raw.length>1500000)return json({error:'Website is too large.'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
 if(!body||typeof body.content!=='string'||typeof body.sha!=='string'||!/^[a-f0-9]{40}$/.test(body.sha)||!/^[A-Za-z0-9+/=]+$/.test(body.content))return json({error:'Invalid website content.'},400);
 const content=Buffer.from(body.content,'base64').toString('utf8');
 if(Buffer.byteLength(content)>1000000||!content.includes('id="portfolio-data"'))return json({error:'Invalid or oversized portfolio file.'},400);
 if(body.assets!==undefined){
  if(!Array.isArray(body.assets)||!body.assets.length||body.assets.length>BACKUP_COUNT_LIMIT||body.assets.some(a=>!a||!backupAssetPath(a.path)||!backupSHA(a.sha))||new Set(body.assets.map(a=>a.path)).size!==body.assets.length)return json({error:'Invalid restored asset list.'},400);
  return json({commit_sha:await publishWithAssets(token,body,content)});
 }
 const saved=await githubContent(token,'PUT',{message:'Update portfolio from authenticated content studio',content:body.content,sha:body.sha,branch:'main'});
 return json({commit_sha:saved.commit.sha});
}
export default async function handler(req,res){
 try{
  const route=typeof req.query?.route==='string'?req.query.route:'';
  const origin=process.env.APP_ORIGIN||`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL||process.env.VERCEL_URL||'localhost'}`;
  const incoming=new URL(req.url,origin);
  const path=route?'/'+route:incoming.pathname;
  const headers=new Headers();for(const [key,value]of Object.entries(req.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);
  const query=new URLSearchParams(incoming.search);query.delete('route');
  const target=new URL(path+(query.size?'?'+query.toString():''),origin);
  let body;
  if(req.method!=='GET'&&req.method!=='HEAD'){
   if(req.body!==undefined)body=typeof req.body==='string'||Buffer.isBuffer(req.body)?req.body:headers.get('content-type')?.includes('application/x-www-form-urlencoded')?new URLSearchParams(req.body).toString():JSON.stringify(req.body);
   else{const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>(req.method==='POST'?BACKUP_REQUEST_LIMIT:1500000)){res.statusCode=413;res.end('Request too large');return;}chunks.push(chunk);}body=Buffer.concat(chunks);}
  }
  const response=await handle(new Request(target,{method:req.method,headers,body}));
  res.statusCode=response.status;for(const [key,value]of response.headers)if(key!=='set-cookie')res.setHeader(key,value);
  const cookies=response.headers.getSetCookie();if(cookies.length)res.setHeader('Set-Cookie',cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch(error){console.error('Dashboard request failed:',error.status||'internal');res.statusCode=error.status||500;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.end(JSON.stringify({error:error.status?error.message:'The dashboard could not complete the request. Your draft is safe.'}));}
}


