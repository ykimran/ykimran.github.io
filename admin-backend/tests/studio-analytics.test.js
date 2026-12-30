import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('const analyticsMetrics='),source.indexOf('function showFields(){'));
function setup(){
 const context=vm.createContext({esc:v=>String(v).replace(/</g,'&lt;').replace(/>/g,'&gt;')});
 vm.runInContext(helpers,context);
 return script=>vm.runInContext(script,context);
}
test('unconnected analytics never renders simulated figures or charts',()=>{
 const run=setup(),html=run('analyticsFields()');
 assert.match(html,/Not loaded/);assert.match(html,/No search performance data available/);assert.doesNotMatch(html,/<svg|analytics-change|Demo data/);
 assert.match(run("analyticsPending.add(30);analyticsFields()"),/Retrieving your Search Console data/);
 run("analyticsPending.delete(30);analyticsErrors.set(30,'Connection failed')");
 assert.match(run('analyticsFields()'),/Connection failed/);
});
test('real payload drives metrics, comparisons, chart, breakdowns and date range',()=>{
 const run=setup();
 run(`analyticsEntries.set(30,{data:{days:30,updatedAt:'2026-12-30T00:00:00Z',range:{current:{startDate:'2026-11-28',endDate:'2026-12-27'}},summary:{clicks:39,impressions:400,ctr:9.75,position:6.3},comparison:{clicks:30,impressions:300,ctr:10,position:9},daily:[{date:'2026-12-25',clicks:39,impressions:400,ctr:9.75,position:6.3},{date:'2026-12-26',clicks:null,impressions:null,ctr:null,position:null},{date:'2026-12-27',clicks:0,impressions:0,ctr:null,position:null}],breakdowns:{pages:[{name:'https://ykimran.github.io/notepad/',clicks:10}],devices:[{name:'MOBILE',clicks:20}],queries:[{name:'<query>',clicks:4}],countries:[{name:'BGD',clicks:8}]},sitemaps:[]}})`);
 const html=run('analyticsFields()');
 for(const expected of ['Connected','39','400','9.8%','6.3','Top search queries','Bangladesh','/notepad/','Mobile','&lt;query&gt;','Last refreshed','28 Nov','27 Dec','Sitemaps'])assert.ok(html.includes(expected),expected);
 assert.doesNotMatch(html,/Demo data|example data|NaN|Infinity/);
 assert.match(html,/<svg/);assert.match(run("analyticsMetric='position';analyticsFields()"),/2.7 places better/);
 assert.match(run("analyticsErrors.set(30,'Offline');analyticsFields()"),/Cached data/);
 assert.doesNotMatch(run('analyticsDays=7;analyticsFields()'),/<svg/);
});
test('zero prior baseline and missing position are not shown as invalid comparisons',()=>{
 const run=setup();
 assert.match(run("analyticsChange(analyticsMetrics[0],{clicks:5},{clicks:0})"),/New activity/);
 assert.match(run("analyticsChange(analyticsMetrics[3],{position:null},{position:5})"),/No comparable data/);
});
