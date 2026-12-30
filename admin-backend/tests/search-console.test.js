import test from 'node:test';
import assert from 'node:assert/strict';
import {createSearchConsoleClient,dateRanges} from '../api/search-console.js';
const env={GSC_CLIENT_ID:'synthetic-id',GSC_CLIENT_SECRET:'synthetic-secret',GSC_REFRESH_TOKEN:'synthetic-refresh',GSC_SITE_URL:'https://example.com/'};
const now=Date.parse('2026-12-30T01:00:00Z');
const row={clicks:5,impressions:50,ctr:.1,position:8.2};
test('ranges use Pacific dates, with matching non-overlapping comparison windows',()=>{
 assert.deepEqual(dateRanges(7,now),{current:{startDate:'2026-12-20',endDate:'2026-12-26'},previous:{startDate:'2026-12-13',endDate:'2026-12-19'}});
 assert.throws(()=>dateRanges(8,now),{status:400});
});
test('server refreshes OAuth and queries real property totals, trends and breakdowns',async()=>{
 const calls=[];
 const client=createSearchConsoleClient({clock:()=>now,fetcher:async(url,options)=>{
  calls.push({url,options});
  if(url.endsWith('/token'))return Response.json({access_token:'synthetic-access',expires_in:3600});
  if(url.endsWith('/sitemaps'))return Response.json({sitemap:[{path:'https://example.com/sitemap.xml',errors:'0',warnings:'1',isPending:false}]});
  const q=JSON.parse(options.body);
  if(q.dimensions[0]==='date')return Response.json({rows:[{keys:['2026-12-24'],...row}]});
  if(q.dimensions.length)return Response.json({rows:[{keys:['example'],...row}]});
  return Response.json({rows:[row]});
 }});
 const result=await client(env,7);
 assert.equal(calls.length,9);
 assert.equal(calls[0].url,'https://oauth2.googleapis.com/token');
 assert.equal(calls[0].options.body.get('grant_type'),'refresh_token');
 assert.equal(calls[0].options.body.get('refresh_token'),env.GSC_REFRESH_TOKEN);
 for(const call of calls.slice(1))assert.equal(call.options.headers.Authorization,'Bearer synthetic-access');
 const queries=calls.filter(c=>c.url.endsWith('/searchAnalytics/query')).map(c=>JSON.parse(c.options.body));
 assert.equal(queries.length,7);
 assert.equal(queries.filter(q=>!q.dimensions.length).length,2);
 assert.ok(queries.every(q=>q.dataState==='final'&&q.type==='web'));
 assert.equal(result.summary.clicks,5);assert.equal(result.summary.ctr,10);assert.equal(result.summary.position,8.2);
 assert.equal(result.daily.length,7);assert.equal(result.daily[0].clicks,null);assert.equal(result.daily[4].clicks,5);
 assert.equal(result.breakdowns.queries[0].name,'example');
 assert.equal(result.sitemaps[0].warnings,1);
 assert.doesNotMatch(JSON.stringify(result),/synthetic-/);
 assert.deepEqual(await client(env,7),result);assert.equal(calls.length,9);
 assert.deepEqual(await client(env,7,{refresh:true}),result);assert.equal(calls.length,9);
});
test('missing credentials fail closed; invalid token errors never disclose upstream data',async()=>{
 const client=createSearchConsoleClient({fetcher:async()=>Response.json({error:'invalid_grant',error_description:'synthetic-refresh'}, {status:400})});
 await assert.rejects(client({},30),{status:503});
 await assert.rejects(client(env,30),e=>e.status===502&&e.message.includes('revoked')&&!e.message.includes('synthetic-refresh'));
});
test('no rows are valid empty results and sitemap failure is isolated',async()=>{
 const client=createSearchConsoleClient({clock:()=>now,fetcher:async(url)=>url.endsWith('/token')?Response.json({access_token:'access',expires_in:3600}):url.endsWith('/sitemaps')?new Response('{}',{status:403}):Response.json({})});
 const result=await client(env,7);
 assert.deepEqual(result.summary,{clicks:0,impressions:0,ctr:null,position:null});assert.equal(result.sitemaps,null);
 assert.equal(result.daily.every(r=>r.position===null),true);
});
