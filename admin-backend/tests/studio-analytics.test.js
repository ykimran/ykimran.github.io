import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('const analyticsMetrics='),source.indexOf('function showFields(){'));
function setup(){
 const context=vm.createContext({esc:v=>String(v)});
 vm.runInContext(helpers,context);
 return script=>vm.runInContext(script,context);
}
test('demo ranges have matching previous periods and correct weighted CTR and position',()=>{
 const run=setup();
 for(const days of [7,30,90]){
  const result=run(`(()=>{const {current,previous}=analyticsExample(${days});return {current,previous,summary:analyticsSummary(current)}})()`);
  assert.equal(result.current.length,days);assert.equal(result.previous.length,days);
  assert.equal(result.current[0].date-result.previous.at(-1).date,86400000);
  assert.equal(result.summary.clicks,result.current.reduce((n,r)=>n+r.clicks,0));
  assert.equal(result.summary.ctr,result.summary.clicks/result.summary.impressions*100);
  assert.equal(result.summary.position,result.current.reduce((n,r)=>n+r.position*r.impressions,0)/result.summary.impressions);
 }
});
test('demo is labeled and disconnected view shows no fabricated figures',()=>{
 const run=setup();
 const demo=run('analyticsFields()');
 for(const text of ['Demo data','Total clicks','Total impressions','Average CTR','Average position','Top search queries','Open Search Console','Illustrative data only'])assert.ok(demo.includes(text));
 for(const metric of ['clicks','impressions','ctr','position'])assert.match(run(`analyticsMetric='${metric}';analyticsDays=7;analyticsFields()`),/example data/);
 const empty=run('analyticsDemo=false;analyticsFields()');
 assert.match(empty,/Not connected/);assert.doesNotMatch(empty,/<svg/);assert.doesNotMatch(empty,/analytics-change/);
});
