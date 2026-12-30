(() => {
'use strict';
const template = document.getElementById('public-template') ? JSON.parse(document.getElementById('public-template').textContent) : '<!doctype html>\n' + document.documentElement.outerHTML;
const initialData = JSON.parse(document.getElementById('portfolio-data').textContent);
let baseline = JSON.stringify(initialData), data = ensureFooterData(structuredClone(initialData));
const site = document.getElementById('site'), editor = document.getElementById('editor-root');
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL = (value, image=false) => {
 const s = String(value || '').trim();
 if(image && /^data:image\/(jpeg|png|webp);base64,[a-z\d+/=]+$/i.test(s)) return s;
 try {const u = new URL(s); return (image ? ['https:'] : ['https:','http:','mailto:','tel:']).includes(u.protocol) ? u.href : '';} catch {return '';}
};
function footerName(d){return typeof d.copyrightName==='string'?d.copyrightName.trim():String(d.name||'').trim();}
function footerLinks(d){return Array.isArray(d.footerVersionLinks)?d.footerVersionLinks:[{label:'V0.1',url:'/v0.1/'},{label:'V0.2',url:'/v0.2/'}];}
function safeFooterURL(value){
 const s=String(value||'').trim(),base='https://ykimran.github.io/';
 if(!s||(!/^https:\/\//i.test(s)&&!(s.startsWith('/')&&!s.startsWith('//')&&!s.includes('\\'))))return '';
 try{const u=new URL(s,base);return u.protocol==='https:'&&!u.username&&!u.password&&(s.startsWith('/')?u.origin===new URL(base).origin:true)?u.href:'';}catch{return '';}
}
function footerMarkup(d){
 const links=footerLinks(d).map(l=>{const label=String(l?.label||'').trim(),href=safeFooterURL(l?.url);return label&&href?'<a href="'+esc(href)+'">'+esc(label)+'</a>':'';}).join('');
 const name=footerName(d);
 return links+(name?'<span>© '+new Date().getFullYear()+' '+esc(name)+'</span>':'');
}
function ensureFooterData(d, fallback=d){
 if(d.copyrightName===undefined)d.copyrightName=typeof fallback.copyrightName==='string'?fallback.copyrightName:String(d.name||'');
 if(d.footerVersionLinks===undefined)d.footerVersionLinks=structuredClone(footerLinks(fallback));
 return d;
}
const paragraphs = t => `<p class="prose muted">${esc(t)}</p>`;
const tags = t => t ? `<div class="tags">${String(t).split(',').filter(t=>t.trim()).map(t=>`<span class="tag">${esc(t.trim())}</span>`).join('')}</div>` : '';
const link = (item,cls='button') => safeURL(item.url) ? `<a class="${cls}" href="${esc(safeURL(item.url))}" target="_blank" rel="noopener noreferrer">${esc(item.label)} ↗</a>` : '';
function sectionHTML(s,i){
 const head=`<div class="section-head"><div><div class="eyebrow">${String(i+1).padStart(2,'0')} / ${esc(s.label)}</div><h2>${esc(s.title)}</h2></div>${paragraphs(s.description)}</div>`;
 const items=s.items.map((a,index)=>{
  const image=safeURL(a.image,true), url=a.showLink===false?'':safeURL(a.url);
  const titleLink=(a.linkTitle??(s.layout==='projects'))&&Boolean(a.title.trim());
  const newTab=a.linkNewTab??!titleLink;
  const target=newTab?' target="_blank" rel="noopener noreferrer"':'';
  const label=a.linkLabel?.trim()||(s.layout==='timeline'?'Learn more':'View project');
  const heading=a.title?`<h3>${url&&titleLink?`<a class="project-title-link" href="${esc(url)}"${target}>${esc(a.title)} <span aria-hidden="true">↗</span></a>`:esc(a.title)}</h3>`:'';
  const action=url&&!titleLink?`<a class="button" href="${esc(url)}"${target}>${esc(label)} ↗</a>`:'';
  const details=`${a.metric?`<div class="gpa">${esc(a.metric)}</div>`:''}${heading}${paragraphs(a.text)}${tags(a.tags)}${action}`;
  const body=`${a.meta?`<div class="eyebrow">${esc(a.meta)}</div>`:''}${details}`;
  if(s.layout==='projects')return `<article class="project"><div class="project-art">${image?`<img class="project-photo" src="${esc(image)}" alt="${esc(a.title)}" loading="lazy">`:`<div class="plate">PROJECT / ${String(index+1).padStart(2,'0')}</div><small>${esc(a.title)}</small>`}</div><div class="project-copy">${body}</div></article>`;
  if(s.layout==='timeline')return `<article class="entry"><div class="date">${esc(a.meta)}</div><div>${details}</div></article>`;
  return `<article class="${s.layout==='cards'?'award':'text-block'}">${image?`<img class="project-photo" src="${esc(image)}" alt="${esc(a.title)}" loading="lazy">`:''}${body}</article>`;
 }).join('');
 return `<section id="${esc(s.id)}"><div class="wrap">${head}<div class="${s.layout==='cards'?'awards':s.layout==='timeline'?'timeline':''}">${items}</div></div></section>`;
}

const fontChoices = ['Plus Jakarta Sans','Manrope','DM Sans','Inter','System'];
function applyFonts(){
 const body=fontChoices.includes(data.bodyFont)?data.bodyFont:'Plus Jakarta Sans';
 const heading=[...fontChoices,'Georgia'].includes(data.headingFont)?data.headingFont:body;
 document.documentElement.style.setProperty('--body-font',body==='System'?'system-ui, sans-serif':`"${body}", sans-serif`);
 document.documentElement.style.setProperty('--heading-font',heading==='System'?'system-ui, sans-serif':heading==='Georgia'?'Georgia, serif':`"${heading}", sans-serif`);
 const chosen=[...new Set([body,heading])].filter(f=>fontChoices.includes(f)&&f!=='System');
 let fontLink=document.getElementById('portfolio-fonts');
 if(!fontLink){fontLink=document.createElement('link');fontLink.id='portfolio-fonts';fontLink.rel='stylesheet';document.head.append(fontLink);}
 const url='https://fonts.googleapis.com/css2?'+chosen.map(f=>'family='+encodeURIComponent(f).replace(/%20/g,'+')+':wght@400;500;600;700;800').join('&')+'&display=swap';
 if(chosen.length&&fontLink.getAttribute('href')!==url)fontLink.href=url;
}

function render(){
 applyFonts();
 const visible=data.sections.filter(s=>s.visible), photo=safeURL(data.photo,true);
 site.innerHTML=`<header><nav class="wrap" aria-label="Main navigation"><a class="brand" href="#home" aria-label="Home">${esc(data.name.split(/\s+/).map(n=>n[0]).join('').slice(0,3).toLowerCase())}.</a><div class="nav-actions"><button class="theme-toggle" type="button"></button><button class="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-links">Menu ☰</button></div><div class="links" id="nav-links"><div class="nav-links">${visible.map(s=>`<a href="#${esc(s.id)}">${esc(s.label)}</a>`).join('')}<a href="#contact">Connect ↗</a></div></div></nav></header><main><div class="hero wrap" id="home"><div class="hero-grid ${photo?'':'no-photo'}"><div><div class="eyebrow">${esc(data.eyebrow)}</div><h1>${esc(data.name)}</h1><p class="intro prose">${esc(data.intro)}</p><div class="actions">${visible.some(s=>s.id==='projects')?'<a class="button primary" href="#projects">Explore my work ↘</a>':''}${data.links.slice(0,2).map(l=>link(l)).join('')}</div></div>${photo?`<img class="profile-photo" src="${esc(photo)}" alt="${esc(data.name)}">`:''}</div><div class="hero-bottom"><span>${esc(data.tagline)}</span><span>${esc(data.education)}</span></div></div>${visible.map(sectionHTML).join('')}<section class="contact" id="contact"><div class="wrap"><div class="eyebrow">Get in touch</div><h2>${esc(data.contactTitle)}</h2>${paragraphs(data.contactText)}<div class="connect-links">${data.links.map(l=>link(l,'button primary')).join('')}</div></div></section></main><footer><div class="wrap footer-row">${footerName(data)?'<span>© '+new Date().getFullYear()+' '+esc(footerName(data))+'</span>':''}<span>${esc(data.footerDescription??'Electrical & Electronic Engineering')}</span></div></footer>`;
 document.title=data.name+' | Portfolio';
 let theme='dark';try{theme=localStorage.getItem('theme')||'dark';}catch{}
 const toggle=site.querySelector('.theme-toggle');
 function apply(t){document.documentElement.dataset.theme=t;theme=t;toggle.innerHTML=t==='light'?"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20.7 13A8.3 8.3 0 0 1 11 3.3 8.4 8.4 0 1 0 20.7 13Z\"/></svg>":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"3.5\"/><path d=\"M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42\"/></svg>";toggle.title=`Switch to ${t==='light'?'dark':'light'} mode`;toggle.setAttribute('aria-label',`Switch to ${t==='light'?'dark':'light'} mode`);toggle.setAttribute('aria-pressed',String(t==='light'));document.querySelector('meta[name="theme-color"]').content=t==='light'?'#f7f8f5':'#0b1115';}
 apply(theme);toggle.onclick=()=>{apply(theme==='dark'?'light':'dark');try{localStorage.setItem('theme',theme);}catch{}};
 const menu=site.querySelector('.menu-toggle'), nav=site.querySelector('.links');
 menu.onclick=()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));};
 nav.querySelectorAll('a').forEach(a=>a.onclick=()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false');});
}
function serialize(sourceTemplate=template){
 const doc=new DOMParser().parseFromString(sourceTemplate,'text/html');
 doc.getElementById('portfolio-data').textContent=JSON.stringify(data).replace(/</g,'\\u003c');
 const footer=doc.querySelector('.foot-links');if(footer)footer.innerHTML=footerMarkup(data);
 doc.title=data.name+' | Portfolio';doc.querySelector('meta[name="description"]').content=data.intro;
 return '<!doctype html>\n'+doc.documentElement.outerHTML;
}
render();

const DRAFT='ykimran-portfolio-draft-v1';let tab='profile',token='',busy=false,previewTimer,publishOpen=false;
editor.innerHTML=`<div class="studio"><div class="studio-bar"><div class="studio-brand"><small>YK / PORTFOLIO</small>Portfolio studio</div><div class="studio-actions"><button id="dashboard-theme" type="button" aria-label="Switch dashboard theme">Light mode</button><button id="preview-mode">Full preview</button><button id="download">Export website</button><button id="publish-open" class="primary">Publish changes ↗</button><button id="exit-editor">Sign out</button></div><p class="studio-status" role="status" aria-live="polite" id="status">Draft mode · Changes are private until you publish.</p></div><div class="publish-panel studio-panel" id="publish-panel" role="region" aria-label="Confirm publishing" hidden><h3>Publish changes to all three versions?</h3><div class="studio-actions"><button id="cancel-publish">Cancel</button><button id="publish-now" class="primary">Publish</button></div></div><div class="studio-layout"><aside class="studio-tabs" aria-label="Editor categories"><button data-tab="profile">Profile</button><button data-tab="typography">Fonts & style</button><button data-tab="sections">Sections & projects</button><button data-tab="connect">Connect with me</button><button data-tab="drafts">Drafts & backup</button><button data-tab="analytics">Analytics</button></aside><div id="studio-fields"></div><aside class="studio-preview phone" aria-label="Live website preview"><div class="studio-preview-title">Live preview</div><div class="studio-actions" role="group" aria-label="Portfolio design"><button data-preview-version="main" aria-pressed="true">Main</button><button data-preview-version="v0.1" aria-pressed="false">V0.1</button><button data-preview-version="v0.2" aria-pressed="false">V0.2</button></div><div class="studio-actions" role="group" aria-label="Preview screen size"><button id="phone-preview" aria-pressed="true">Phone</button><button id="wide-preview" aria-pressed="false">Desktop</button></div><div class="preview-shell"><iframe id="live-preview" title="Portfolio preview" sandbox="allow-scripts"></iframe></div><p class="help">Changes appear here as you edit. Use Full preview for more room. Publish once to update all three designs.</p></aside></div></div>`;
// Portable content backups use a bounded, uncompressed ZIP (media is already compressed).
const BACKUP_ORIGIN='https://ykimran.github.io';
const BACKUP_MAX_FILE=3000000,BACKUP_MAX_TOTAL=60000000,BACKUP_MAX_COUNT=100;
const backupEnc=new TextEncoder(),backupDec=new TextDecoder('utf-8',{fatal:true});
const BACKUP_EXT=/\.(?:jpe?g|png|webp|gif|avif|pdf|ico|bmp)$/i;
let stagedAssets=[],stagedKey=null,backupBusy=false;
function backupPath(path){
 return typeof path==='string'&&path.length<=240&&/^(?:assets\/(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*\/)*|)(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*)\.(?:jpe?g|png|webp|gif|avif|pdf|ico|bmp)$/i.test(path)&&path.split('/').every(p=>p!=='.'&&p!=='..');
}
function backupReferences(d){
 const refs=new Map();
 function add(target,key,image=false){const value=target?.[key];if(typeof value!=='string'||!value||value.startsWith('data:'))return;let u;try{u=new URL(value,BACKUP_ORIGIN);}catch{return;}
  if(!['https:','http:'].includes(u.protocol)||u.username||u.password)return;
  if(!image&&!BACKUP_EXT.test(u.pathname))return;
  if(!refs.has(value))refs.set(value,{source:value,url:u,image,slots:[]});
  refs.get(value).image ||= image;refs.get(value).slots.push([target,key]);
 }
 add(d,'photo',true);
 for(const s of d.sections||[])for(const a of s.items||[]){add(a,'image',true);add(a,'url');}
 for(const l of [...(d.links||[]),...(d.footerVersionLinks||[])])add(l,'url');
 return refs;
}
function backupLocalPath(url){
 if(url.origin!==BACKUP_ORIGIN)return null;
 try{const path=decodeURIComponent(url.pathname.slice(1));return backupPath(path)?path:null;}catch{return null;}
}
function backupFileType(bytes){
 const a=bytes,tag=(offset,len)=>String.fromCharCode(...a.subarray(offset,offset+len));
 if(a.length<8)return '';
 if(a[0]===255&&a[1]===216&&a[2]===255)return 'jpg';
 if(a[0]===137&&tag(1,3)==='PNG'&&a[4]===13&&a[5]===10&&a[6]===26&&a[7]===10)return 'png';
 if(tag(0,4)==='RIFF'&&tag(8,4)==='WEBP')return 'webp';
 if(['GIF87a','GIF89a'].includes(tag(0,6)))return 'gif';
 if(tag(0,5)==='%PDF-')return 'pdf';
 if(tag(4,4)==='ftyp'&&['avif','avis'].includes(tag(8,4)))return 'avif';
 if(a[0]===0&&a[1]===0&&a[2]===1&&a[3]===0)return 'ico';
 if(tag(0,2)==='BM')return 'bmp';
 return '';
}
function backupTypeMatches(path,bytes){const type=backupFileType(bytes);return type!==''&&path.toLowerCase().replace(/\.jpeg$/,'.jpg').endsWith('.'+type);}
async function backupHash(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');}
const backupCrcTable=Uint32Array.from({length:256},(_,i)=>{let n=i;for(let j=0;j<8;j++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function backupCRC(bytes){let crc=0xffffffff;for(const b of bytes)crc=backupCrcTable[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0;}
function backupZip(entries){
 const parts=[],central=[];let offset=0,centralSize=0;
 for(const [name,bytes] of entries){
  const n=backupEnc.encode(name),crc=backupCRC(bytes);
  const h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,0x21,true);v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,n.length,true);h.set(n,30);
  const c=new Uint8Array(46+n.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(14,0x21,true);cv.setUint32(16,crc,true);cv.setUint32(20,bytes.length,true);cv.setUint32(24,bytes.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);c.set(n,46);
  parts.push(h,bytes);central.push(c);offset+=h.length+bytes.length;centralSize+=c.length;
 }
 const end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,entries.size,true);ev.setUint16(10,entries.size,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);
 return new Blob([...parts,...central,end],{type:'application/zip'});
}
function backupUnzip(bytes){
 if(bytes.length<22||bytes.length>BACKUP_MAX_TOTAL+2000000)throw Error('Invalid or oversized ZIP backup.');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true);
 const end=bytes.length-22;
 if(u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+20)||u16(end+8)!==u16(end+10))throw Error('Use an original ZIP backup exported by this dashboard.');
 const count=u16(end+10),start=u32(end+16),size=u32(end+12);
 if(count<2||count>BACKUP_MAX_COUNT+2||start+size!==end)throw Error('Invalid ZIP directory.');
 const entries=new Map();let p=start,nextLocal=0,total=0;
 for(let i=0;i<count;i++){
  if(p+46>end||u32(p)!==0x02014b50||u16(p+8)!==0x800||u16(p+10)!==0)throw Error('Unsupported ZIP entry.');
  const crc=u32(p+16),length=u32(p+24),n=u16(p+28),extra=u16(p+30),comment=u16(p+32),local=u32(p+42);
  if(u32(p+20)!==length||length>BACKUP_MAX_FILE||extra||comment||p+46+n>end||local!==nextLocal||local+30+n+length>start)throw Error('Invalid ZIP file size or layout.');
  const name=backupDec.decode(bytes.subarray(p+46,p+46+n));
  if(!['manifest.json','portfolio-content.json'].includes(name)&&!(name.startsWith('files/')&&backupPath(name.slice(6))))throw Error('Unexpected ZIP file path.');
  if(entries.has(name)||u32(local)!==0x04034b50||u16(local+6)!==0x800||u16(local+8)!==0||u32(local+14)!==crc||u32(local+18)!==length||u32(local+22)!==length||u16(local+26)!==n||u16(local+28)!==0||backupDec.decode(bytes.subarray(local+30,local+30+n))!==name)throw Error('Invalid or duplicate ZIP entry.');
  const file=bytes.slice(local+30+n,local+30+n+length);
  if(backupCRC(file)!==crc)throw Error('ZIP file is corrupted: '+name);
  total+=length;if(total>BACKUP_MAX_TOTAL)throw Error('Backup is too large.');
  entries.set(name,file);nextLocal=local+30+n+length;p+=46+n;
 }
 if(p!==end||nextLocal!==start)throw Error('Invalid ZIP layout.');
 return entries;
}
async function backupFetch(ref,localPath,pending){
 if(localPath&&pending.has(localPath))return pending.get(localPath);
 const url=localPath?'/api/content?asset='+encodeURIComponent(localPath):ref.url.href;
 const r=await fetch(url,{credentials:localPath?'same-origin':'omit',cache:'no-store',signal:AbortSignal.timeout(30000),referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error('Could not download '+ref.source+' (HTTP '+r.status+').');
 if(Number(r.headers.get('content-length'))>BACKUP_MAX_FILE)throw Error('File exceeds the 3 MB backup limit: '+ref.source);
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes.length>BACKUP_MAX_FILE||!backupFileType(bytes))throw Error('Unsupported or oversized media file: '+ref.source);
 return bytes;
}
async function makeCompleteBackup(snapshot,pending,report=()=>{}){
 const refs=backupReferences(snapshot);
 if(refs.size>BACKUP_MAX_COUNT)throw Error('A backup can include up to 100 referenced files.');
 const entries=new Map([['portfolio-content.json',backupEnc.encode(JSON.stringify(snapshot,null,2))]]),assets=[],known=new Map();let total=entries.get('portfolio-content.json').length;
 for(const ref of refs.values()){
  report('Downloading backup file '+(assets.length+1)+' of '+refs.size+'…');
  const localPath=backupLocalPath(ref.url);
  let bytes;try{bytes=await backupFetch(ref,localPath,pending);}catch(e){throw Error('Complete backup stopped: '+ref.source+'. '+(e.message||'Cannot access file.'));}
  const hash=await backupHash(bytes),type=backupFileType(bytes);
  if(!type||(ref.image&&type==='pdf'))throw Error('Unsupported media: '+ref.source);
  const path=localPath||'assets/backup-imports/'+hash+'.'+type;
  if(!backupTypeMatches(path,bytes))throw Error('File type does not match its name: '+ref.source);
  if(known.has(path)&&known.get(path)!==hash)throw Error('Conflicting versions of '+path);
  if(!known.has(path)){known.set(path,hash);entries.set('files/'+path,bytes);total+=bytes.length;}
  if(total>BACKUP_MAX_TOTAL-100000)throw Error('Complete backup exceeds 60 MB.');
  assets.push({source:ref.source,path,sha256:hash});
 }
 entries.set('manifest.json',backupEnc.encode(JSON.stringify({format:'portfolio-studio-complete',version:1,assets},null,2)));
 return backupZip(entries);
}
async function readCompleteBackup(bytes,validateContent){
 const entries=backupUnzip(bytes),manifest=JSON.parse(backupDec.decode(entries.get('manifest.json'))),candidate=JSON.parse(backupDec.decode(entries.get('portfolio-content.json')));
 validateContent(candidate,true);
 const refs=backupReferences(candidate);
 if(manifest?.format!=='portfolio-studio-complete'||manifest.version!==1||!Array.isArray(manifest.assets)||manifest.assets.length!==refs.size||manifest.assets.length>BACKUP_MAX_COUNT)throw Error('Invalid complete backup manifest.');
 const files=new Map(),seen=new Set();
 for(const item of manifest.assets){
  if(!item||!refs.has(item.source)||seen.has(item.source)||!backupPath(item.path)||!/^([a-f0-9]{64})$/.test(item.sha256))throw Error('Invalid backup asset mapping.');
  const ref=refs.get(item.source),localPath=backupLocalPath(ref.url),file=entries.get('files/'+item.path);
  if(!file||!backupTypeMatches(item.path,file)||await backupHash(file)!==item.sha256)throw Error('Missing or damaged file: '+item.path);
  if(ref.image&&backupFileType(file)==='pdf')throw Error('Invalid image file.');
  if(localPath?item.path!==localPath:item.path!=='assets/backup-imports/'+item.sha256+'.'+backupFileType(file))throw Error('Invalid restore destination.');
  seen.add(item.source);files.set(item.path,file);
  if(!localPath)for(const [target,key] of ref.slots)target[key]=BACKUP_ORIGIN+'/'+item.path;
 }
 if(entries.size!==files.size+2)throw Error('Backup contains unexpected files.');
 validateContent(candidate,true);
 return {candidate,assets:[...files].map(([path,bytes])=>({path,bytes}))};
}
function backupStorage(action,key,value){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('portfolio-studio-backup-v1',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('draft-assets');
  open.onerror=()=>reject(Error('Local backup storage is unavailable.'));
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction('draft-assets',action==='get'?'readonly':'readwrite'),store=tx.objectStore('draft-assets');
   const request=action==='get'?store.get(key):action==='put'?store.put(value,key):store.delete(key);
   tx.oncomplete=()=>{db.close();resolve(request.result);};tx.onerror=tx.onabort=()=>{db.close();reject(Error('Local backup storage is full or unavailable.'));};
  };
 });
}
function clearStaged(){const old=stagedKey;stagedAssets=[];stagedKey=null;return old;}
function removeStaged(key){if(key)backupStorage('delete',key).catch(()=>{});}
function pendingReferencedAssets(){const paths=new Set([...backupReferences(data).values()].map(r=>backupLocalPath(r.url)));return stagedAssets.filter(a=>paths.has(a.path));}
function backupBytes64(bytes){let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);}

const studio=editor.querySelector('.studio'), fields=editor.querySelector('#studio-fields'), status=editor.querySelector('#status');
const $=s=>editor.querySelector(s);
function message(t){status.textContent=t;}
function choice(label,path,value,options){const id='field-'+path.replace(/\./g,'-');return `<label for="${id}">${esc(label)}</label><select id="${id}" data-path="${path}">${options.map(([v,t])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;}
function field(label,path,value,kind='input'){
 const id='field-'+path.replace(/\./g,'-');
 return `<div class="studio-field"><label for="${id}">${esc(label)}</label>${kind==='textarea'?`<textarea id="${id}" data-path="${path}" rows="3">${esc(value)}</textarea>`:`<input id="${id}" data-path="${path}" value="${esc(value)}" type="${kind==='url'?'url':'text'}">`}</div>`;
}

function itemLinkFields(a,s,path){
 const checked=a.linkTitle??(s.layout==='projects');
 const newTab=a.linkNewTab??!checked;
 return `<fieldset class="item-card"><legend>Link & display</legend>${field('Destination URL (optional)',path+'.url',a.url,'url')}<label class="check-label"><input type="checkbox" data-path="${path}.showLink" ${a.showLink!==false?'checked':''}> Show link on website</label><label class="check-label"><input type="checkbox" data-path="${path}.linkTitle" ${checked?'checked':''}> Make the title clickable instead of showing a button</label>${field('Button text',path+'.linkLabel',a.linkLabel??(s.layout==='timeline'?'Learn more':'View project'))}<label class="check-label"><input type="checkbox" data-path="${path}.linkNewTab" ${newTab?'checked':''}> Open link in a new tab</label><p class="help">Uncheck “Make the title clickable” to show a button. Button text is used only in button mode. Leave the URL empty for no link. If the title is empty, a button is shown instead.</p></fieldset>`;
}

function marqueeText(d){return typeof d.v3Marquee==='string'?d.v3Marquee:[d.tagline,...String(d.sections.find(s=>s.id==='about')?.items?.[0]?.tags||'').split(',')].map(t=>String(t||'').trim()).filter(Boolean).join('\n');}
function photoField(path,value,label='Image',extraAction=''){
 return `<label>${label}</label>${safeURL(value,true)?`<img class="inline-photo" src="${esc(safeURL(value,true))}" alt="Current ${esc(label)}">`:''}<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="${path}" aria-label="Upload ${esc(label)}">${field('Or use an HTTPS image URL',path,value.startsWith('data:')?'':value,'url')}<div class="studio-actions image-actions"><button type="button" data-clear="${path}">Remove image</button>${extraAction}</div>`;
}
function setPath(path,value){const parts=path.split('.');let target=data;parts.slice(0,-1).forEach(p=>{if(!target[p]||typeof target[p]!=='object')target[p]={};target=target[p];});target[parts.at(-1)]=value;}
function getPath(path){return path.split('.').reduce((o,p)=>o[p],data);}
function changed(){
 let saved=false;try{localStorage.setItem(DRAFT,JSON.stringify({data,baseline,assetKey:stagedKey,savedAt:new Date().toISOString()}));saved=true;message(stagedAssets.length?'Draft and restored files saved on this device · Publish to restore files.':'Draft saved on this device · Not published.');}catch{message('Draft could not be stored. Export a backup before closing.');}
 clearTimeout(previewTimer);previewTimer=setTimeout(updatePreview,300);return saved;
}
let previewVersion='main',previewRequest=0;const previewTemplates=new Map();
function useMainPreview(){if(previewVersion==='main')return;previewVersion='main';editor.querySelectorAll('[data-preview-version]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.previewVersion==='main')));}
async function updatePreview(){
 render();const request=++previewRequest,version=previewVersion,frame=$('#live-preview');
 if(version==='main'){frame.srcdoc=serialize();return;}
 try{let source=previewTemplates.get(version);if(!source){const r=await fetch('/api/content?version='+encodeURIComponent(version),{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Preview unavailable');source=decode64((await r.json()).content);previewTemplates.set(version,source);}
 if(request!==previewRequest)return;const doc=new DOMParser().parseFromString(source,'text/html');const payload=doc.createElement('script');payload.id='portfolio-preview-data';payload.type='application/json';payload.textContent=JSON.stringify(data).replace(/</g,'\\u003c');doc.body.prepend(payload);doc.querySelectorAll('link[href^="/assets/"],script[src^="/assets/"]').forEach(el=>{const attr=el.tagName==='LINK'?'href':'src';el.setAttribute(attr,'https://ykimran.github.io'+el.getAttribute(attr))});frame.srcdoc='<!doctype html>\n'+doc.documentElement.outerHTML;
 }catch(e){if(request!==previewRequest)return;frame.srcdoc='<!doctype html><html><body style="font:16px system-ui;padding:24px;background:#1b1c20;color:#fff">Preview unavailable. Choose Main or try again.</body></html>';}
}
editor.querySelectorAll('[data-preview-version]').forEach(b=>b.onclick=()=>{previewVersion=b.dataset.previewVersion;editor.querySelectorAll('[data-preview-version]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));updatePreview()});
let editorTheme='dark';try{editorTheme=localStorage.getItem('portfolio-studio-theme')||'dark'}catch{}
function applyEditorTheme(){studio.dataset.editorTheme=editorTheme;$('#dashboard-theme').textContent=editorTheme==='dark'?'Light mode':'Dark mode'}
$('#dashboard-theme').onclick=()=>{editorTheme=editorTheme==='dark'?'light':'dark';try{localStorage.setItem('portfolio-studio-theme',editorTheme)}catch{}applyEditorTheme()};applyEditorTheme();
function sectionHeader(s,i){
 const icons={up:'<path d="M12 19V5m-6 6 6-6 6 6"/>',down:'<path d="M12 5v14m-6-6 6 6 6-6"/>',eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',hidden:'<path d="m3 3 18 18M10.5 10.5a2.1 2.1 0 0 0 3 3M9 5.5A11 11 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.7M6 6.5A18 18 0 0 0 2 12s3.5 7 10 7a11 11 0 0 0 4-.8"/>',trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',grip:[6,12,18].flatMap(y=>[9,15].map(x=>`<circle cx="${x}" cy="${y}" r="1.6" fill="currentColor" stroke="none"/>`)).join('')};
 const name=s.label||'Untitled section';
 const control=(icon,label,attrs,cls='')=>`<span class="section-tool" title="${label}"><button type="button" class="section-icon ${cls}" aria-label="${label} — ${esc(name)}" ${attrs}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[icon]}</svg></button></span>`;
 return `<summary class="section-header"><span class="section-heading">${esc(name)} · ${s.items.length} item${s.items.length===1?'':'s'}</span><span class="section-tools" role="group" aria-label="Section controls">${control('up','Move up',`data-move="${i},-1" ${i===0?'disabled':''}`)}${control('down','Move down',`data-move="${i},1" ${i===data.sections.length-1?'disabled':''}`)}${control(s.visible?'eye':'hidden',s.visible?'Hide on website':'Show on website',`data-section-visibility="${i}" aria-pressed="${s.visible}"`,s.visible?'':'section-hidden')}${control('trash','Remove section',`data-remove-section="${i}"`,'danger')}${control('grip','Drag to reorder (or use arrow keys)',`data-section-grip="${i}" ${data.sections.length<2?'disabled':''}`,'section-grip')}</span></summary>`;
}
function moveSection(from,to){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=data.sections.length||to>=data.sections.length||from===to)return false;
 data.sections.splice(to,0,data.sections.splice(from,1)[0]);return true;
}
function itemOrderControls(section,sectionIndex,item,itemIndex){
 const name=item.title?.trim()||'Item '+(itemIndex+1);
 return `<div class="studio-actions" role="group" aria-label="Reorder ${esc(name)}"><button type="button" data-move-item="${sectionIndex},${itemIndex},-1" aria-label="Move ${esc(name)} up" ${itemIndex===0?'disabled':''}>↑ Move up</button><button type="button" data-move-item="${sectionIndex},${itemIndex},1" aria-label="Move ${esc(name)} down" ${itemIndex===section.items.length-1?'disabled':''}>↓ Move down</button><span class="help">${itemIndex+1} of ${section.items.length}</span></div>`;
}
function contactOrderControls(link,index){
 const name=link.label?.trim()||'Contact link '+(index+1);
 return `<div class="studio-actions" role="group" aria-label="Reorder ${esc(name)}"><button type="button" data-move-link="${index},-1" aria-label="Move ${esc(name)} up" ${index===0?'disabled':''}>↑ Move up</button><button type="button" data-move-link="${index},1" aria-label="Move ${esc(name)} down" ${index===data.links.length-1?'disabled':''}>↓ Move down</button><span class="help">${index+1} of ${data.links.length}</span></div>`;
}
function navbarStyleControls(){const opt=data.v3Style||{},mode=['standard','liquid','optical'].includes(opt.navbarStyle)?opt.navbarStyle:'optical',frost=typeof opt.navbarFrost==='number'?Math.max(0,Math.min(100,opt.navbarFrost)):10;return `<div class="navbar-settings"><h3>V3 navbar</h3><fieldset class="navbar-style-field"><legend>Navbar style</legend><div class="navbar-style-options">${[['standard','Solid'],['liquid','Frosted'],['optical','Liquid Glass']].map(([value,label])=>`<label class="navbar-style-option"><input type="radio" name="navbar-style" data-path="v3Style.navbarStyle" value="${value}" ${mode===value?'checked':''}><span>${esc(label)}</span></label>`).join('')}</div></fieldset><label class="check-label"><input type="checkbox" data-path="v3Style.animatedCursor" ${opt.animatedCursor!==false?'checked':''}> Animated Cursor</label><p class="help">Springy pointer-following highlight for every navbar style on desktop.</p><div class="navbar-frost" id="navbar-frost" ${mode!=='optical'?'hidden':''}><label for="navbar-frost-range">Optical frost <output id="navbar-frost-value" for="navbar-frost-range">${frost}%</output></label><input id="navbar-frost-range" type="range" min="0" max="100" step="1" value="${frost}" data-path="v3Style.navbarFrost"><div class="navbar-frost-scale"><span>Clear</span><span>Frosted</span></div></div></div>`;}
function footerFields(){
 const links=footerLinks(data);
 return `<div class="studio-panel"><h3>Footer</h3>${field('Copyright name','copyrightName',data.copyrightName??data.name)}<p class="help">The current year is added automatically. Leave the name empty to hide the copyright notice.</p>${field('Footer description (V0.1 / V0.2)','footerDescription',data.footerDescription??'Electrical & Electronic Engineering')}<h4>Version links (Main)</h4><p class="help">Set which versions appear in the main website footer. Use a path like /v0.3/ or a full HTTPS URL. Remove every link to hide the version list.</p>${links.map((l,i)=>`<div class="item-card" data-footer-link-location="${i}"><div class="studio-actions" role="group" aria-label="Reorder ${esc(l.label||'version link')}"><button type="button" data-move-footer-link="${i},-1" ${i===0?'disabled':''}>↑ Move up</button><button type="button" data-move-footer-link="${i},1" ${i===links.length-1?'disabled':''}>↓ Move down</button></div>${field('Version label',`footerVersionLinks.${i}.label`,l.label)}${field('Version URL',`footerVersionLinks.${i}.url`,l.url)}<button type="button" class="danger" data-remove-footer-link="${i}">Remove version</button></div>`).join('')}<button type="button" data-add-footer-link>+ Add version</button></div>`;
}
const analyticsMetrics=[
 {key:'clicks',label:'Total clicks',format:v=>Math.round(v).toLocaleString('en-US'),color:'#5596ed'},
 {key:'impressions',label:'Total impressions',format:v=>Math.round(v).toLocaleString('en-US'),color:'#9b80e8'},
 {key:'ctr',label:'Average CTR',format:v=>v.toFixed(1)+'%',color:'#37a988'},
 {key:'position',label:'Average position',format:v=>v.toFixed(1),color:'#d78b48'}
];
let analyticsDays=30,analyticsMetric='clicks',analyticsDemo=true;
function analyticsExample(days){
 const end=new Date();end.setUTCHours(0,0,0,0);end.setUTCDate(end.getUTCDate()-3);
 const rows=Array.from({length:days*2},(_,i)=>{
  const offset=i-days*2+1,date=new Date(end);date.setUTCDate(date.getUTCDate()+offset);
  const clicks=Math.max(3,Math.round(25+(offset+180)*.25+18*Math.sin(offset*.45)+10*Math.cos(offset*1.1)));
  const impressions=Math.round(clicks*(21+4*Math.sin(offset*.21))+120);
  return {date,clicks,impressions,ctr:clicks/impressions*100,position:Math.max(1,9-offset*.02+1.5*Math.sin(offset*.22))};
 });
 return {current:rows.slice(days),previous:rows.slice(0,days)};
}
function analyticsSummary(rows){
 const clicks=rows.reduce((n,r)=>n+r.clicks,0),impressions=rows.reduce((n,r)=>n+r.impressions,0);
 return {clicks,impressions,ctr:impressions?clicks/impressions*100:0,position:impressions?rows.reduce((n,r)=>n+r.position*r.impressions,0)/impressions:0};
}
function analyticsChart(rows,metric){
 const definition=analyticsMetrics.find(m=>m.key===metric);
 const max=Math.max(1,...rows.map(r=>r[metric])),step=Math.pow(10,Math.floor(Math.log10(max/4)));
 const top=Math.ceil(max/(step*4))*step*4;
 const points=rows.map((r,i)=>[i/(rows.length-1)*1000,300-r[metric]/top*300]);
 const path=points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
 const ticks=Array.from({length:5},(_,i)=>definition.format(top*(4-i)/4));
 const dateLabel=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 return `<div class="analytics-chart" style="--chart-color:${definition.color}"><div class="analytics-axis">${ticks.map(t=>`<span>${esc(t)}</span>`).join('')}</div><div class="analytics-plot"><svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="${esc(definition.label)} trend for the last ${rows.length} days, example data"><title>${esc(definition.label)} over time (example data)</title>${[0,75,150,225,300].map(y=>`<line x1="0" y1="${y}" x2="1000" y2="${y}" class="analytics-gridline" vector-effect="non-scaling-stroke"/>`).join('')}<path d="${path}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="3" fill="currentColor"><title>${dateLabel(rows[i].date)}: ${definition.format(rows[i][metric])}</title></circle>`).join('')}</svg><div class="analytics-dates">${[0,.25,.5,.75,1].map(f=>`<span>${dateLabel(rows[Math.round(f*(rows.length-1))].date)}</span>`).join('')}</div></div></div>`;
}
function analyticsFields(){
 const {current,previous}=analyticsExample(analyticsDays),summary=analyticsSummary(current),comparison=analyticsSummary(previous);
 const change=(m)=>{
  const delta=m.key==='position'?comparison.position-summary.position:summary[m.key]-comparison[m.key];
  const amount=m.key==='position'?Math.abs(delta).toFixed(1)+' places':(Math.abs(delta)/(comparison[m.key]||1)*100).toFixed(1)+'%';
  return `<span class="analytics-change ${delta>=0?'positive':'negative'}">${delta>=0?'↑':'↓'} ${amount}</span>`;
 };
 const card=(m)=>`<button type="button" class="analytics-metric" data-analytics-metric="${m.key}" aria-pressed="${analyticsMetric===m.key}" ${analyticsDemo?'':'disabled'}><span>${m.label}</span><strong>${analyticsDemo?m.format(summary[m.key]):'—'}</strong>${analyticsDemo?change(m):''}</button>`;
 const metric=analyticsMetrics.find(m=>m.key===analyticsMetric);
 const breakdown=(label,items)=>`<div class="analytics-breakdown"><h3>${label}</h3>${items.map(([name,share])=>`<div class="analytics-breakdown-row"><div><span>${esc(name)}</span><strong>${Math.round(summary.clicks*share/100).toLocaleString('en-US')}</strong></div><div class="analytics-track"><span style="width:${share}%"></span></div></div>`).join('')}</div>`;
 return `<div class="analytics-page"><div class="analytics-head"><div><h2>Website Analytics</h2><p>Google Search Console · Google Search performance</p></div><a class="button analytics-external" href="https://search.google.com/search-console?resource_id=https%3A%2F%2Fykimran.github.io%2F" target="_blank" rel="noopener noreferrer">Open Search Console ↗</a></div><div class="analytics-panel"><div class="analytics-toolbar"><div><label for="analytics-range">Date range</label><select id="analytics-range" aria-label="Date range">${[7,30,90].map(d=>`<option value="${d}" ${analyticsDays===d?'selected':''}>Last ${d} days</option>`).join('')}</select></div><span class="analytics-badge">${analyticsDemo?'Demo data':'Not connected'}</span></div><p class="analytics-note">${analyticsDemo?'Illustrative data only · Change compared with the previous '+analyticsDays+' days.':'Connect Search Console to display your actual search performance.'}</p><div class="analytics-metrics">${analyticsMetrics.map(card).join('')}</div><div class="analytics-trend"><h3>${metric.label} over time</h3>${analyticsDemo?analyticsChart(current,analyticsMetric):'<div class="analytics-empty">No search performance data connected yet.</div>'}</div><div class="analytics-details">${analyticsDemo?breakdown('Top pages · clicks',[['/',56],['/notepad/',32],['/v0.1/',8],['/v0.2/',4]])+breakdown('Devices · clicks',[['Mobile',62],['Desktop',35],['Tablet',3]])+breakdown('Top search queries · clicks',[['imran yakub',43],['ykimran notepad',25],['eee portfolio',12],['Other example queries',20]])+breakdown('Countries · clicks',[['Bangladesh',71],['India',13],['United States',9],['Other',7]]):'<div class="analytics-empty">Page, query, country and device breakdowns will appear when connected.</div>'}</div></div><div class="analytics-footer"><p>Search Console measures Google Search activity, not all website visits or on-site clicks. No tracking script is installed on your website.</p><button type="button" id="analytics-demo-toggle">${analyticsDemo?'Hide demo data':'Show demo data'}</button></div></div>`;
}

function showFields(){
 const previousSections=Array.from(fields.querySelectorAll("details[data-key]"));
 const openKeys=new Set(previousSections.filter(d=>d.open).map(d=>d.dataset.key));
 editor.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.tab===tab)));
 studio.classList.toggle('analytics-mode',tab==='analytics');
 if(tab==='analytics'){fields.innerHTML=analyticsFields();$('#publish-panel').hidden=true;publishOpen=false;return;}
 if(tab==='profile')fields.innerHTML=`<h2>Make it yours.</h2><p>Your introduction, photo, and the first impression.</p><div class="studio-panel">${field('Full name','name',data.name)}${field('Field / headline','eyebrow',data.eyebrow)}${field('Introduction','intro',data.intro,'textarea')}${photoField('photo',data.photo,'profile photo')}${field('Tagline','tagline',data.tagline)}${field('Education summary','education',data.education)}</div>${footerFields()}<div class="studio-panel"><h3>V3 content</h3>${field('Portrait caption','v3PortraitCaption',data.v3PortraitCaption??'IIUC · EEE')}${field('Marquee text','v3Marquee',marqueeText(data),'textarea')}<p class="help">One phrase per line, in display order. Leave empty to hide the bar. Independent of the tagline and About tags.</p></div>`;
 if(tab==='typography')fields.innerHTML=`<h2>Find your type.</h2><p>Choose your fonts and see them in the live preview before publishing.</p><div class="studio-panel"><label for="body-font">Body text & navigation</label><select id="body-font" data-path="bodyFont">${fontChoices.map(f=>`<option ${data.bodyFont===f?'selected':''}>${f}</option>`).join('')}</select><label for="heading-font">Headings</label><select id="heading-font" data-path="headingFont">${[...fontChoices,'Georgia'].map(f=>`<option ${data.headingFont===f?'selected':''}>${f}</option>`).join('')}</select><p class="help">Plus Jakarta Sans: modern and geometric.<br>Manrope: clean and polished.<br>DM Sans: soft and understated.<br>Inter: crisp and practical.<br>System: your device's default font.<br>Georgia: classic serif headings.</p></div><div class="studio-panel"><h3>V3 appearance</h3><p class="help">These defaults affect V3 only. Visitor theme and palette preferences take priority.</p>${choice('Default theme','v3Style.theme',data.v3Style?.theme||'dark',[['system','System'],['dark','Dark'],['light','Light']])}${choice('Default color palette','v3Style.accent',data.v3Style?.accent||'lilac',[['lilac','Lilac'],['green','Green'],['blue','Blue'],['ruby','Ruby'],['mono','Monochrome']])}${choice('Content spacing','v3Style.spacing',data.v3Style?.spacing||'comfortable',[['comfortable','Comfortable'],['compact','Compact']])}${choice('Portrait shape','v3Style.portrait',data.v3Style?.portrait||'rounded',[['rounded','Expressive corners'],['soft','Even rounded corners'],['circle','Circle']])}<label class="check-label"><input type="checkbox" data-path="v3Style.featureProject" ${data.v3Style?.featureProject!==false?'checked':''}> Highlight the first project</label>${navbarStyleControls()}</div>`;
 if(tab==='connect')fields.innerHTML=`<h2>Connect with me.</h2><p>Add contact links and use Move up / Move down to set their website order. Publish changes to apply it.</p><div class="studio-panel">${field('Section heading','contactTitle',data.contactTitle)}${field('Contact introduction','contactText',data.contactText,'textarea')}${data.links.map((l,i)=>`<div class="item-card" data-link-location="${i}">${contactOrderControls(l,i)}${field('Button label',`links.${i}.label`,l.label)}${field('URL (https://, mailto:, or tel:)',`links.${i}.url`,l.url,'url')}<button class="danger" data-remove-link="${i}">Remove link</button></div>`).join('')}<button data-add-link>+ Add contact link</button></div>`;
 if(tab==='sections')fields.innerHTML=`<h2>Shape your story.</h2><p>Drag the six-dot handles to reorder sections, or use the arrow buttons. Publish changes to apply them to your website.</p>${data.sections.map((s,i)=>`<details data-key="${esc(s.id)}" class="studio-panel section-card" ${(previousSections.length?openKeys.has(s.id):i===0)?'open':''}>${sectionHeader(s,i)}<div class="pair">${field('Navigation label',`sections.${i}.label`,s.label)}${field('Section heading',`sections.${i}.title`,s.title)}</div>${field('Introduction',`sections.${i}.description`,s.description,'textarea')}<label for="layout-${i}">Layout</label><select id="layout-${i}" data-path="sections.${i}.layout">${['text','projects','timeline','cards'].map(l=>`<option value="${l}" ${s.layout===l?'selected':''}>${{text:'Text',projects:'Projects with images',timeline:'Timeline',cards:'Cards'}[l]}</option>`).join('')}</select>${s.items.map((a,j)=>`<details class="item-card" data-item-location="${i},${j}"><summary>${esc(a.title||'Text block '+(j+1))}</summary>${itemOrderControls(s,i,a,j)}<div class="pair">${field('Title',`sections.${i}.items.${j}.title`,a.title)}${field('Date / subtitle',`sections.${i}.items.${j}.meta`,a.meta)}</div>${field('Description',`sections.${i}.items.${j}.text`,a.text,'textarea')}<div class="pair">${field('Tags (separate with commas)',`sections.${i}.items.${j}.tags`,a.tags)}${field('Highlight / GPA (optional)',`sections.${i}.items.${j}.metric`,a.metric||'')}</div>${itemLinkFields(a,s,`sections.${i}.items.${j}`)}${photoField(`sections.${i}.items.${j}.image`,a.image||'','item image',`<button type="button" class="danger" data-remove-item="${i},${j}">Remove item</button>`)}</details>`).join('')}<button data-add-item="${i}">+ Add ${s.layout==='projects'?'project':'item'}</button></details>`).join('')}<button class="primary" data-add-section>+ Add new section</button>`;
 if(tab==='drafts')fields.innerHTML=`<h2>Your work, saved.</h2><p>Drafts stay on this device. Export a backup to move between devices.</p><div class="studio-panel"><h3>Local draft</h3><p>A saved draft is never loaded over the live site automatically. Restore it here when you want to continue editing.</p><div class="studio-actions"><button id="restore-draft">Restore saved draft</button><button id="discard-draft" class="danger">Discard draft & reset</button></div></div><div class="studio-panel"><h3>Content backup</h3><p class="help">Editable content, settings, embedded images and file links. Does not include linked files.</p><button id="backup-json">Download content backup (.json)</button><label for="import-json">Restore content backup (.json)</label><input id="import-json" type="file" accept="application/json,.json"></div><div class="studio-panel"><h3>Complete backup</h3><p class="help">Content plus referenced images, certificates and PDFs. Ordinary website links remain links. External files must allow downloading; each file can be up to 3 MB (60 MB total).</p><button id="backup-zip">Download complete backup (.zip)</button><label for="import-zip">Restore complete backup (.zip)</label><input id="import-zip" type="file" accept=".zip,application/zip,application/x-zip-compressed">${stagedAssets.length?`<p class="help">${pendingReferencedAssets().length} restored file(s) ready to publish. Files remain private until you publish; the preview may show the currently published files.</p>`:''}<p class="help">Restoring either backup only changes your draft. Publish to apply changes to the live site.</p></div>`;
 fields.querySelectorAll('details[data-key]').forEach(d=>{if(openKeys.has(d.dataset.key))d.open=true;});
}
fields.addEventListener('input',e=>{const input=e.target,path=input.dataset.path;if(!path||(input.type==='radio'&&!input.checked))return;setPath(path,input.type==='checkbox'?input.checked:input.type==='range'?input.valueAsNumber:input.value);if(path==='v3Style.navbarStyle'){const frost=fields.querySelector('#navbar-frost');if(frost)frost.hidden=input.value!=='optical';}if(path==='v3Style.navbarFrost'){const value=fields.querySelector('#navbar-frost-value');if(value)value.textContent=input.value+'%';}if(path.startsWith('footerVersionLinks.')||['v3Style.theme','v3Style.navbarStyle','v3Style.animatedCursor','v3Style.navbarFrost','v3Marquee','v3PortraitCaption'].includes(path))useMainPreview();changed();});
fields.addEventListener('change',async e=>{
 const input=e.target;if(backupBusy||busy)return;if(input.id==='analytics-range'){analyticsDays=Number(input.value);showFields();fields.querySelector('#analytics-range')?.focus();return;}if(input.dataset.photo&&input.files[0]){
  try{const file=input.files[0];if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15000000)throw Error('Choose a JPG, PNG, or WebP image under 15 MB.');
   const image=await createImageBitmap(file),canvas=document.createElement('canvas');const scale=Math.min(1,720/Math.max(image.width,image.height));canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();setPath(input.dataset.photo,canvas.toDataURL('image/jpeg',.82));changed();showFields();}catch(err){message(err.message);}
 }
 if(input.id==='import-json'&&input.files[0]){try{if(input.files[0].size>2000000)throw Error('Backup is too large.');const candidate=JSON.parse(await input.files[0].text());validate(candidate,true);if(!confirm('Replace this draft with the backup?'))return;const old=clearStaged();data=ensureFooterData(candidate,initialData);if(changed())removeStaged(old);showFields();}catch(err){message('Cannot import: '+err.message);}finally{input.value='';}}
 if(input.id==='import-zip'&&input.files[0]){
  try{backupBusy=true;fields.inert=true;if(input.files[0].size>BACKUP_MAX_TOTAL+2000000)throw Error('Complete backup exceeds 60 MB.');message('Checking complete backup and its files…');const restored=await readCompleteBackup(new Uint8Array(await input.files[0].arrayBuffer()),validate);
   if(!confirm('Replace this draft with the complete backup? '+restored.assets.length+' file(s) will be restored only when you publish.'))return;
   const key=restored.assets.length?crypto.randomUUID():null;if(key)await backupStorage('put',key,restored.assets);const old=clearStaged();stagedKey=key;stagedAssets=restored.assets;data=ensureFooterData(restored.candidate,initialData);if(changed())removeStaged(old);showFields();
  }catch(err){message('Cannot restore complete backup: '+err.message);}finally{backupBusy=false;fields.inert=false;input.value='';}
 }
});
function validate(d, allowIncomplete=false){
 if(!d||typeof d.name!=='string'||(!allowIncomplete&&!d.name.trim())||!Array.isArray(d.sections)||!Array.isArray(d.links))throw Error('Enter a name and valid sections and links.');
 for(const k of ['eyebrow','intro','photo','tagline','education','contactTitle','contactText'])if(typeof d[k]!=='string')throw Error('Missing profile field: '+k);
 for(const k of ['v3Marquee','v3PortraitCaption','footerDescription','copyrightName'])if(d[k]!==undefined&&typeof d[k]!=='string')throw Error('Invalid content field: '+k);
 if(d.footerVersionLinks!==undefined){
  if(!Array.isArray(d.footerVersionLinks)||d.footerVersionLinks.length>50)throw Error('Use up to 50 footer version links.');
  for(const l of d.footerVersionLinks){if(!l||typeof l.label!=='string'||typeof l.url!=='string'||(!allowIncomplete&&(!l.label.trim()||!safeFooterURL(l.url)))||(l.url.trim()&&!safeFooterURL(l.url)))throw Error('Each footer version needs a label and a valid /path/ or HTTPS URL.');}
 }
 if(d.bodyFont&&!fontChoices.includes(d.bodyFont))throw Error('Choose a supported body font.');if(d.headingFont&&![...fontChoices,'Georgia'].includes(d.headingFont))throw Error('Choose a supported heading font.');
 const ids=new Set(['home','contact']);
 for(const s of d.sections){if(!s||typeof s.id!=='string'||!/^[-a-z0-9]+$/.test(s.id)||ids.has(s.id)||!['text','projects','cards','timeline'].includes(s.layout)||!Array.isArray(s.items)||typeof s.visible!=='boolean')throw Error('Invalid section.');ids.add(s.id);for(const k of ['label','title','description'])if(typeof s[k]!=='string')throw Error('Invalid section text.');for(const a of s.items){for(const k of ['title','text','meta','tags','url','image'])if(typeof a[k]!=='string')throw Error('Invalid item.');for(const k of ['showLink','linkTitle','linkNewTab'])if(a[k]!==undefined&&typeof a[k]!=='boolean')throw Error('Invalid link option.');if(a.linkLabel!==undefined&&typeof a.linkLabel!=='string')throw Error('Invalid button text.');if(a.metric!==undefined&&typeof a.metric!=='string')throw Error('Invalid highlight.');if(a.url&&!safeURL(a.url))throw Error('Use a valid project link.');if(a.image&&!safeURL(a.image,true))throw Error('Use HTTPS image URLs.');}}
 if(d.v3Style!==undefined){const v=d.v3Style;if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid V3 appearance.');for(const [k,choices] of Object.entries({theme:['system','dark','light'],accent:['lilac','green','blue','ruby','mono'],spacing:['comfortable','compact'],portrait:['rounded','soft','circle'],navbarStyle:['standard','liquid','optical']}))if(v[k]!==undefined&&!choices.includes(v[k]))throw Error('Invalid V3 '+k+'.');if(v.featureProject!==undefined&&typeof v.featureProject!=='boolean')throw Error('Invalid featured project setting.');if(v.animatedCursor!==undefined&&typeof v.animatedCursor!=='boolean')throw Error('Invalid animated cursor setting.');if(v.navbarFrost!==undefined&&(!Number.isInteger(v.navbarFrost)||v.navbarFrost<0||v.navbarFrost>100))throw Error('Invalid optical frost amount.');}
 if(d.photo&&!safeURL(d.photo,true))throw Error('Use an HTTPS profile photo URL or upload an image.');
 for(const l of d.links)if(typeof l.label!=='string'||typeof l.url!=='string'||(!allowIncomplete&&(!l.label.trim()||!safeURL(l.url))))throw Error('Each contact link needs a label and valid URL.');
 if(JSON.stringify(d).length>700000)throw Error('Content is too large. Use image URLs or remove some uploaded images.');
}
fields.addEventListener('click',e=>{
 const b=e.target.closest('button');if(e.target.closest('.section-tools')?.classList?.contains('section-tools'))e.preventDefault();if(!b)return;
 if(b.disabled||'sectionGrip'in b.dataset)return;
 if(b.dataset.analyticsMetric||b.id==='analytics-demo-toggle'){if(b.dataset.analyticsMetric){analyticsMetric=b.dataset.analyticsMetric;showFields();fields.querySelector('[data-analytics-metric="'+analyticsMetric+'"]')?.focus();}else if(b.id==='analytics-demo-toggle'){analyticsDemo=!analyticsDemo;showFields();fields.querySelector('#analytics-demo-toggle')?.focus();}return;}
 let movedItem=null,movedLink=null,movedFooterLink=null,movedSection=null,visibilitySection=null;
 if(b.dataset.clear){setPath(b.dataset.clear,'');}
 else if('addFooterLink'in b.dataset){if(data.footerVersionLinks.length>=50){message('Use up to 50 footer version links.');return;}data.footerVersionLinks.push({label:'',url:''});useMainPreview();}
 else if('moveFooterLink'in b.dataset){
  const [i,delta]=b.dataset.moveFooterLink.split(',').map(Number),list=data.footerVersionLinks,to=i+delta;
  if(!Number.isInteger(i)||![-1,1].includes(delta)||i<0||i>=list.length||to<0||to>=list.length)return;
  list.splice(to,0,list.splice(i,1)[0]);movedFooterLink={index:to,delta};useMainPreview();
 }
 else if('removeFooterLink'in b.dataset){
  const i=Number(b.dataset.removeFooterLink);if(!Number.isInteger(i)||i<0||i>=data.footerVersionLinks.length)return;
  data.footerVersionLinks.splice(i,1);useMainPreview();
 }
 else if('addLink'in b.dataset)data.links.push({label:'New link',url:''});
 else if('moveLink'in b.dataset){
  const [i,delta]=b.dataset.moveLink.split(',').map(Number),to=i+delta;
  if(!Number.isInteger(i)||![-1,1].includes(delta)||i<0||i>=data.links.length||to<0||to>=data.links.length)return;
  data.links.splice(to,0,data.links.splice(i,1)[0]);movedLink={index:to,delta};
 }
 else if('removeLink'in b.dataset){if(!confirm('Remove this contact link?'))return;data.links.splice(+b.dataset.removeLink,1);}
 else if('addSection'in b.dataset){data.sections.push({id:'section-'+Date.now().toString(36),label:'New section',title:'New section',description:'',layout:'cards',visible:true,items:[]});}
 else if('removeSection'in b.dataset){if(!confirm('Remove this section and its items?'))return;data.sections.splice(+b.dataset.removeSection,1);}
 else if('sectionVisibility'in b.dataset){const i=Number(b.dataset.sectionVisibility);if(!data.sections[i])return;data.sections[i].visible=!data.sections[i].visible;visibilitySection=i;}
 else if('move'in b.dataset){const [i,delta]=b.dataset.move.split(',').map(Number);if(![-1,1].includes(delta)||!moveSection(i,i+delta))return;movedSection={index:i+delta,delta};}
 else if('moveItem'in b.dataset){
  const [i,j,delta]=b.dataset.moveItem.split(',').map(Number);
  const items=data.sections[i]?.items,to=j+delta;
  if(!Number.isInteger(i)||!Number.isInteger(j)||![-1,1].includes(delta)||!items||j<0||j>=items.length||to<0||to>=items.length)return;
  items.splice(to,0,items.splice(j,1)[0]);movedItem={section:i,index:to,delta};
 }
 else if('addItem'in b.dataset){data.sections[+b.dataset.addItem].items.push({title:'New item',text:'',meta:'',tags:'',url:'',image:'',metric:''});}
 else if('removeItem'in b.dataset){if(!confirm('Remove this item?'))return;const [i,j]=b.dataset.removeItem.split(',').map(Number);data.sections[i].items.splice(j,1);}
 else if(b.id==='restore-draft'){restoreLocalDraft();return;}
 else if(b.id==='discard-draft'){if(!confirm('Discard this device’s saved draft and reset to the version loaded when you opened the editor?'))return;data=ensureFooterData(structuredClone(initialData));let old=clearStaged();try{const saved=JSON.parse(localStorage.getItem(DRAFT)||'null');old=old||saved?.assetKey;localStorage.removeItem(DRAFT);}catch{}removeStaged(old);updatePreview();showFields();message('Draft discarded.');return;}
 else if(b.id==='backup-json'){download('portfolio-backup.json',JSON.stringify(data,null,2),'application/json');if(stagedAssets.length)message('Content backup saved. Use complete backup to include restored files not yet published.');return;}
 else if(b.id==='backup-zip'){exportCompleteBackup();return;}
 else return;
 changed();showFields();
 if(visibilitySection!==null)fields.querySelector(`[data-section-visibility="${visibilitySection}"]`)?.focus({preventScroll:true});
 if(movedSection){
  const {index,delta}=movedSection,button=fields.querySelector(`[data-move="${index},${delta}"]`);
  (button&&!button.disabled?button:fields.querySelector(`[data-move="${index},${-delta}"]`))?.focus({preventScroll:true});
 }
 if(movedFooterLink){
  const {index,delta}=movedFooterLink,card=fields.querySelector(`[data-footer-link-location="${index}"]`);
  const sameDirection=card?.querySelector(`button[data-move-footer-link="${index},${delta}"]`);
  const focus=sameDirection&&!sameDirection.disabled?sameDirection:card?.querySelector('button[data-move-footer-link]:not(:disabled)');
  focus?.focus({preventScroll:true});
 }
 if(movedLink){
  const {index,delta}=movedLink,card=fields.querySelector(`[data-link-location="${index}"]`);
  const sameDirection=card?.querySelector(`button[data-move-link="${index},${delta}"]`);
  const nextFocus=sameDirection&&!sameDirection.disabled?sameDirection:card?.querySelector('button[data-move-link]:not(:disabled)');
  nextFocus?.focus({preventScroll:true});
 }
 if(movedItem){
  const {section,index,delta}=movedItem;
  const item=fields.querySelector(`details[data-item-location="${section},${index}"]`);
  if(item){
   item.open=true;const parent=item.closest('details[data-key]');if(parent)parent.open=true;
   const sameDirection=item.querySelector(`button[data-move-item="${section},${index},${delta}"]`);
   const nextFocus=sameDirection&&!sameDirection.disabled?sameDirection:item.querySelector('button[data-move-item]:not(:disabled)')||item.querySelector('summary');
   nextFocus?.focus({preventScroll:true});
  }
 }
});
editor.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;showFields();if(tab==='analytics')studio.scrollTop=0;});
// Pointer capture supports mouse, pen and touch without dragging the normal form fields.
let sectionDrag=null;
function clearSectionDrag(){
 if(!sectionDrag)return;
 const {handle,card,cards,frame,pointerId}=sectionDrag;sectionDrag=null;
 cancelAnimationFrame(frame);card.classList.remove('section-dragging');
 cards.forEach(el=>el.classList.remove('section-drop-before','section-drop-after'));
 if(handle.hasPointerCapture(pointerId))handle.releasePointerCapture(pointerId);
}
function updateSectionDrop(){
 const d=sectionDrag;if(!d||!d.active)return;
 const others=d.cards.filter(card=>card!==d.card);
 const target=others.findIndex(card=>{const r=card.getBoundingClientRect();return d.y<r.top+r.height/2;});
 d.to=target===-1?others.length:target;
 d.cards.forEach(el=>el.classList.remove('section-drop-before','section-drop-after'));
 if(d.to!==d.from){
  if(d.to<others.length)others[d.to].classList.add('section-drop-before');
  else others.at(-1)?.classList.add('section-drop-after');
 }
}
function sectionDragFrame(){
 const d=sectionDrag;if(!d||!d.active)return;
 const top=Math.max(0,studio.querySelector('.studio-bar').getBoundingClientRect().bottom),bottom=studio.getBoundingClientRect().bottom;
 const speed=d.y<top+48?-Math.min(18,(top+48-d.y)/3):d.y>bottom-48?Math.min(18,(d.y-bottom+48)/3):0;
 if(speed){studio.scrollTop+=speed;updateSectionDrop();}
 d.frame=requestAnimationFrame(sectionDragFrame);
}
fields.addEventListener('pointerdown',e=>{
 const handle=e.target.closest('[data-section-grip]');
 if(!handle||handle.disabled||!e.isPrimary||e.button!==0||sectionDrag)return;
 const from=Number(handle.dataset.sectionGrip),cards=Array.from(fields.querySelectorAll('.section-card'));
 const card=cards[from];if(!card)return;
 e.preventDefault();handle.focus({preventScroll:true});
 sectionDrag={handle,card,cards,from,to:from,pointerId:e.pointerId,startY:e.clientY,y:e.clientY,active:false,frame:0};
 handle.setPointerCapture(e.pointerId);
});
fields.addEventListener('pointermove',e=>{
 const d=sectionDrag;if(!d||d.pointerId!==e.pointerId)return;
 d.y=e.clientY;if(!d.active&&Math.abs(d.y-d.startY)<5)return;
 if(!d.active){d.active=true;d.card.classList.add('section-dragging');d.frame=requestAnimationFrame(sectionDragFrame);}
 updateSectionDrop();
});
fields.addEventListener('pointerup',e=>{
 const d=sectionDrag;if(!d||d.pointerId!==e.pointerId)return;
 if(d.active){d.y=e.clientY;updateSectionDrop();}
 const {from,to,active}=d;clearSectionDrag();
 if(active&&moveSection(from,to)){changed();showFields();fields.querySelector(`[data-section-grip="${to}"]`)?.focus({preventScroll:true});}
});
for(const event of ['pointercancel','lostpointercapture'])fields.addEventListener(event,e=>{if(sectionDrag?.pointerId===e.pointerId)clearSectionDrag();});
fields.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&sectionDrag){clearSectionDrag();return;}
 const handle=e.target.closest('[data-section-grip]');if(!handle||!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();const from=Number(handle.dataset.sectionGrip),to=from+(e.key==='ArrowUp'?-1:1);
 if(moveSection(from,to)){changed();showFields();const next=fields.querySelector(`[data-section-grip="${to}"]`);next?.focus({preventScroll:true});next?.scrollIntoView({block:'nearest'});}
});
async function restoreLocalDraft(){
 if(backupBusy||busy)return;
 try{backupBusy=true;fields.inert=true;const saved=JSON.parse(localStorage.getItem(DRAFT)||'null');if(!saved)throw Error('No saved draft on this device.');validate(saved.data,true);
  if(!confirm('Restore the saved draft?'))return;
  const pending=saved.assetKey?await backupStorage('get',saved.assetKey):[];
  if(!Array.isArray(pending))throw Error('The saved draft’s files are missing. Restore the original complete ZIP instead.');
  stagedKey=saved.assetKey||null;stagedAssets=pending;data=ensureFooterData(saved.data,initialData);
  message(saved.baseline===baseline?'Draft restored.':'Draft restored from an older version. Review it against the current website before publishing.');updatePreview();showFields();
 }catch(err){message(err.message);}finally{backupBusy=false;fields.inert=false;}
}
async function exportCompleteBackup(){
 if(backupBusy||busy)return;
 try{backupBusy=true;fields.inert=true;const snapshot=structuredClone(data);validate(snapshot,true);message('Preparing complete backup…');
  const zip=await makeCompleteBackup(snapshot,new Map(stagedAssets.map(a=>[a.path,a.bytes])),message);
  download('portfolio-complete-backup.zip',zip,'application/zip');message('Complete backup downloaded.');
 }catch(err){message('Cannot download complete backup: '+err.message);}finally{backupBusy=false;fields.inert=false;}
}
function download(name,content,type='text/html'){const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('#download').onclick=()=>{try{validate(data);if(pendingReferencedAssets().length)throw Error('This draft has restored files. Use the complete backup or Publish to include them.');download('index.html',serialize());message('Website exported. Upload index.html to GitHub to publish manually.');}catch(err){message(err.message);}};
$('#exit-editor').onclick=()=>{if(busy||backupBusy)return;location.href='/api/auth/signout';};
$('#preview-mode').onclick=()=>{studio.classList.toggle('preview-only');$('#preview-mode').textContent=studio.classList.contains('preview-only')?'Back to editor':'Full preview';};
function setPreviewSize(phone){
 $('.studio-preview').classList.toggle('phone',phone);
 $('#phone-preview').setAttribute('aria-pressed',String(phone));
 $('#wide-preview').setAttribute('aria-pressed',String(!phone));
}
$('#phone-preview').onclick=()=>setPreviewSize(true);$('#wide-preview').onclick=()=>setPreviewSize(false);
$('#publish-open').onclick=()=>{publishOpen=!publishOpen;$('#publish-panel').hidden=!publishOpen;if(publishOpen)$('#publish-now').focus({preventScroll:true});};
$('#cancel-publish').onclick=()=>{if(busy)return;publishOpen=false;$('#publish-panel').hidden=true;};
const API='/api/content';
async function github(method,body){const r=await fetch(API,{method,headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(30000)});if(!r.ok){const details=await r.json().catch(()=>({}));throw Error(details.error||(r.status===401?'Your session expired. Export a backup, then sign in again.':r.status===409?'The repository changed. Export a backup and refresh the editor.':'Publishing failed. Your draft is safe.'));}return r.json();}
function decode64(s){return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,'')),c=>c.charCodeAt(0)));}
function encode64(s){const bytes=new TextEncoder().encode(s);let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary);}
$('#publish-now').onclick=async()=>{
 if(busy||backupBusy)return;
 try{
  validate(data);
  busy=true;fields.inert=true;$('#publish-now').disabled=true;message('Checking the latest repository version…');
  const current=await github('GET'), remoteDoc=new DOMParser().parseFromString(decode64(current.content),'text/html'), remoteData=remoteDoc.getElementById('portfolio-data');
  if(!remoteData||JSON.stringify(JSON.parse(remoteData.textContent))!==baseline||Array.from(remoteDoc.querySelectorAll('script,style')).filter(s=>s.id!=='portfolio-data').map(s=>s.textContent).join('')!==Array.from(new DOMParser().parseFromString(template,'text/html').querySelectorAll('script,style')).filter(s=>s.id!=='portfolio-data').map(s=>s.textContent).join(''))throw Error('The live repository has changed. Export a backup, refresh this editor, then restore or reapply your edits to the latest version.');
  message('Saving your changes to GitHub…');
  const assets=[];
  const pending=pendingReferencedAssets();
  for(const [i,asset] of pending.entries()){
   message('Preparing restored file '+(i+1)+' of '+pending.length+'…');
   const result=await github('POST',{path:asset.path,content:backupBytes64(asset.bytes)});
   if(!/^[a-f0-9]{40}$/.test(result.sha))throw Error('GitHub did not confirm the restored file.');
   assets.push({path:asset.path,sha:result.sha});
  }
  message('Saving content and files to GitHub…');
  await github('PUT',{message:'Update portfolio content from content studio',content:encode64(serialize(decode64(current.content))),sha:current.sha,branch:'main',...(assets.length?{assets}:{})});
  baseline=JSON.stringify(data);const old=clearStaged();try{localStorage.removeItem(DRAFT);}catch{}removeStaged(old);showFields();message('Published to GitHub. All three versions will update after GitHub Pages rebuilds.');
 }catch(err){message('Not published: '+(err.name==='TimeoutError'?'Request timed out. Check GitHub before retrying; your draft is safe.':err.message));}
 finally{busy=false;fields.inert=false;$('#publish-now').disabled=false;}
};
setPreviewSize(window.innerWidth<1200);
const studioBarObserver=new ResizeObserver(()=>studio.style.setProperty('--studio-bar-height',$('.studio-bar').offsetHeight+'px'));studioBarObserver.observe($('.studio-bar'));
showFields();updatePreview();
try{if(localStorage.getItem(DRAFT))message('A saved draft is available. Open Drafts & backup to restore it.');}catch{}
})();



