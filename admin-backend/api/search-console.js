// All Google credentials and API requests remain on the authenticated dashboard host.
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_BASE = 'https://www.googleapis.com/webmasters/v3/sites/';
export const ANALYTICS_RANGES = [7, 30, 90];
const CACHE_MS = 5 * 60 * 1000;
const MIN_REFRESH_MS = 30 * 1000;
const DAY_MS = 86400000;
const ptDate = new Intl.DateTimeFormat('en-CA', {timeZone:'America/Los_Angeles', year:'numeric', month:'2-digit', day:'2-digit'});
export const searchConsoleConfigured = env => ['GSC_CLIENT_ID','GSC_CLIENT_SECRET','GSC_REFRESH_TOKEN','GSC_SITE_URL'].every(key => typeof env[key] === 'string' && env[key].trim());
function failure(message,status=502){return Object.assign(new Error(message),{status});}
function dateString(ms){return new Date(ms).toISOString().slice(0,10);}
export function dateRanges(days,now=Date.now()){
 if(!ANALYTICS_RANGES.includes(days))throw failure('Choose a supported date range (7, 30 or 90 days).',400);
 // Search Console dates are Pacific time. Exclude the latest three days to allow reporting to settle.
 const parts=Object.fromEntries(ptDate.formatToParts(now).map(p=>[p.type,p.value]));
 const end=Date.UTC(+parts.year,+parts.month-1,+parts.day)-3*DAY_MS;
 return {
  current:{startDate:dateString(end-(days-1)*DAY_MS),endDate:dateString(end)},
  previous:{startDate:dateString(end-(2*days-1)*DAY_MS),endDate:dateString(end-days*DAY_MS)}
 };
}
function number(v){const n=Number(v);return Number.isFinite(n)&&n>=0?n:0;}
function metrics(row){
 const clicks=number(row?.clicks),impressions=number(row?.impressions);
 return {clicks,impressions,ctr:impressions?number(row?.ctr)*100:null,position:impressions?number(row?.position)||null:null};
}
function dailyRows(rows,range){
 const byDate=new Map(rows.map(row=>[row.keys?.[0],metrics(row)]));
 const start=Date.parse(range.startDate),end=Date.parse(range.endDate);
 return Array.from({length:(end-start)/DAY_MS+1},(_,i)=>{
  const date=dateString(start+i*DAY_MS);
  return {date,...(byDate.get(date)||{clicks:null,impressions:null,ctr:null,position:null})};
 });
}
function breakdown(rows){
 return rows.filter(row=>typeof row.keys?.[0]==='string').map(row=>({name:row.keys[0],...metrics(row)}));
}
export function createSearchConsoleClient({fetcher=(...args)=>fetch(...args),clock=()=>Date.now()}={}){
 const tokens=new Map(), reports=new Map(), pending=new Map();
 async function getToken(env){
  const key=env.GSC_CLIENT_ID+'\n'+env.GSC_REFRESH_TOKEN;
  const cached=tokens.get(key);
  if(cached&&cached.expires>clock())return cached.value;
  const response=await fetcher(TOKEN_URL,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GSC_CLIENT_ID.trim(),client_secret:env.GSC_CLIENT_SECRET.trim(),refresh_token:env.GSC_REFRESH_TOKEN.trim(),grant_type:'refresh_token'}),signal:AbortSignal.timeout(8000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||typeof result.access_token!=='string'||!result.access_token){
   throw failure(result.error==='invalid_grant'?'Search Console authorization has expired or was revoked. Reconnect Google OAuth and replace the refresh token in Vercel.':'Google OAuth could not authenticate. Check the Search Console credentials in Vercel.');
  }
  if(tokens.size>=8)tokens.clear();
  tokens.set(key,{value:result.access_token,expires:clock()+Math.max(0,number(result.expires_in)-60)*1000});
  return result.access_token;
 }
 async function load(env,days,range){
  const token=await getToken(env);
  const base=API_BASE+encodeURIComponent(env.GSC_SITE_URL.trim());
  async function request(path,body){
   const response=await fetcher(base+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(12000)});
   if(!response.ok)throw failure(response.status===403||response.status===404?'Google denied access to this Search Console property. Check the property URL, API enablement and Google account access.':response.status===429?'Google Search Console is rate limiting requests. Try again later.':'Google Search Console is temporarily unavailable.');
   return response.json();
  }
  async function query(period,dimensions=[],rowLimit=1){
   const result=await request('/searchAnalytics/query',{...period,type:'web',dataState:'final',dimensions,rowLimit});
   if(result.rows!==undefined&&!Array.isArray(result.rows))throw failure('Google returned unexpected Search Console data.');
   return result.rows||[];
  }
  // Dedicated property-level totals avoid incorrect sums from privacy-filtered or page-level rows.
  const [current,previous,daily,pages,devices,queries,countries,sitemaps]=await Promise.all([
   query(range.current),query(range.previous),query(range.current,['date'],days),
   query(range.current,['page'],10),query(range.current,['device'],10),
   query(range.current,['query'],10),query(range.current,['country'],10),
   request('/sitemaps').then(data=>Array.isArray(data.sitemap)?data.sitemap.slice(0,20).map(s=>({path:String(s.path||''),lastSubmitted:s.lastSubmitted||null,lastDownloaded:s.lastDownloaded||null,isPending:s.isPending===true,errors:number(s.errors),warnings:number(s.warnings)})):[]).catch(()=>null)
  ]);
  return {siteUrl:env.GSC_SITE_URL.trim(),days,range,summary:metrics(current[0]),comparison:metrics(previous[0]),daily:dailyRows(daily,range.current),breakdowns:{pages:breakdown(pages),devices:breakdown(devices),queries:breakdown(queries),countries:breakdown(countries)},sitemaps,updatedAt:new Date(clock()).toISOString()};
 }
 return async function analytics(env,days,{refresh=false}={}){
  if(!searchConsoleConfigured(env))throw failure('Search Console is not configured on this dashboard host. Add the GSC environment variables and redeploy.',503);
  const range=dateRanges(days,clock());
  const key=[env.GSC_CLIENT_ID,env.GSC_REFRESH_TOKEN,env.GSC_SITE_URL,days,range.current.endDate].join('\n');
  const cached=reports.get(key),age=cached?clock()-cached.time:Infinity;
  if(cached&&age<(refresh?MIN_REFRESH_MS:CACHE_MS))return cached.value;
  if(pending.has(key))return pending.get(key);
  const promise=load(env,days,range).then(value=>{
   if(reports.size>=12)reports.clear();
   reports.set(key,{value,time:clock()});return value;
  }).catch(error=>{
   if(error.status)throw error;
   throw failure('Could not reach Google Search Console. Please try again.');
  }).finally(()=>pending.delete(key));
  pending.set(key,promise);return promise;
 };
}
export const searchConsoleAnalytics=createSearchConsoleClient();
