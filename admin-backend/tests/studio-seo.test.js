import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../private/studio.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const data=JSON.parse(html.match(/<script id="portfolio-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const context=vm.createContext({URL});
vm.runInContext(source.slice(source.indexOf('function portfolioSEO('),source.indexOf('function serialize(')),context);
const seo=context.portfolioSEO(data);
const renderSchema=id=>JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/ld\\+json">([\\s\\S]*?)<\\/script>'))[1]);
const plain=value=>JSON.parse(JSON.stringify(value));

test('the homepage statically identifies the same person under all three names',()=>{
 assert.equal(seo.name,'Imran Yakub Ali');
 assert.equal(seo.siteName,'Imran Yakub Ali');
 assert.deepEqual(plain(seo.website.alternateName),['Imran Yakub','Imran YK']);
 assert.match(html,/<meta property="og:site_name" content="Imran Yakub Ali">/);
 assert.match(seo.description,/^Imran Yakub Ali \(Imran Yakub, Imran YK\)/);
 assert.deepEqual(renderSchema('website-schema'),plain(seo.website));
 assert.deepEqual(renderSchema('profile-schema'),plain(seo.profile));
 assert.equal(seo.profile.mainEntity['@type'],'Person');
 assert.deepEqual(plain(seo.profile.mainEntity.alternateName),['Imran Yakub','Imran YK']);
 assert.equal(seo.website.publisher['@id'],seo.profile.mainEntity['@id']);
 assert.equal(seo.profile.isPartOf['@id'],seo.website['@id']);
 assert.match(html,/<title>Imran Yakub Ali<\/title>/);
 assert.ok(html.includes('content="'+seo.description+'"'));
 assert.doesNotMatch(html,/document\.querySelector\('meta\[name=description\]'\)\.content=d\.intro/);
});

test('only genuine HTTPS LinkedIn and GitHub profile links are included in sameAs',()=>{
 const changed=context.portfolioSEO({...data,links:[
  {url:'https://github.com/ykimran'},{url:'https://github.com/ykimran'},
  {url:'https://www.linkedin.com/in/imran-yakub-b36b04204/'},
  {url:'https://github.com/ykimran/Notepad'},
  {url:'https://github.com.evil.test/ykimran'},
  {url:'https://user@github.com/ykimran'},
  {url:'http://github.com/ykimran'},{url:'mailto:example@example.com'}]});
 assert.deepEqual(plain(changed.profile.mainEntity.sameAs),['https://github.com/ykimran','https://www.linkedin.com/in/imran-yakub-b36b04204/']);
});

function mockDoc(){
 const nodes=[];
 const make=tag=>({tag,attrs:{},id:'',type:'',textContent:'',setAttribute(k,v){this.attrs[k]=v}});
 const doc={title:'',createElement:make,getElementById:id=>nodes.find(n=>n.id===id),
  head:{append:n=>nodes.push(n),querySelectorAll:()=>nodes.filter(n=>n.tag==='script'&&n.type==='application/ld+json'),
   querySelector(sel){const m=sel.match(/^meta\[(name|property)="([^"]+)"\]$/);return m&&nodes.find(n=>n.tag==='meta'&&n.attrs[m[1]]===m[2]);}}};
 return {doc,nodes,make};
}
test('publishing preserves metadata and reuses legacy schema without duplicate entries',()=>{
 const {doc,nodes,make}=mockDoc();
 const legacy=make('script');legacy.type='application/ld+json';legacy.textContent='{"@type":"WebSite"}';nodes.push(legacy);
 context.writePortfolioSEO(doc,data);
 context.writePortfolioSEO(doc,data);
 assert.equal(doc.title,'Imran Yakub Ali');
 assert.equal(doc.head.querySelector('meta[property="og:site_name"]').attrs.content,'Imran Yakub Ali');
 assert.equal(nodes.filter(n=>n.tag==='script').length,2);
 assert.equal(nodes.filter(n=>n.tag==='meta').length,9);
 assert.equal(legacy.id,'website-schema');
 assert.equal(doc.head.querySelector('meta[name="description"]').attrs.content,seo.description);
 assert.match(source,/writePortfolioSEO\(doc,data\)/);
});
test('user-entered text cannot terminate the JSON-LD script',()=>{
 const {doc}=mockDoc();
 context.writePortfolioSEO(doc,{...data,intro:'<script>alert(1)</script>'});
 const text=doc.getElementById('profile-schema').textContent;
 assert.doesNotMatch(text,/<\/script>/);
 assert.equal(JSON.parse(text).mainEntity.description,'<script>alert(1)</script>');
});

test('Notepad search metadata identifies the same site and author without changing app branding',()=>{
 const page=readFileSync(new URL('../../notepad/index.html',import.meta.url),'utf8');
 assert.match(page,/<title>Notepad by Imran<\/title>/);
 assert.match(page,/<meta property="og:site_name" content="Imran Yakub Ali">/);
 assert.match(page,/<meta property="og:title" content="Notepad by Imran">/);
 assert.match(page,/<meta name="twitter:title" content="Notepad by Imran">/);
 const app=JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 assert.equal(app.name,'Notepad');
 assert.deepEqual(app.alternateName,['Notepad by Imran','Notepad by Imran Yakub','Notepad by Imran YK','Notepad by ykimran']);
 assert.deepEqual(app.author.alternateName,plain(seo.profile.mainEntity.alternateName));
 assert.match(app.description,/Notepad by Imran Yakub \(Imran YK\)/);
 assert.deepEqual(app.sameAs,['https://github.com/ykimran/Notepad']);
 assert.equal(app.author['@id'],seo.profile.mainEntity['@id']);
 assert.equal(app.author.name,seo.name);
});
