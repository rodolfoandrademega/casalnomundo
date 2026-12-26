const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const api=require('../website-model'),starter=require('../website-starter'),portal=require('../website-portal');const enabled=!!process.env.JSDOM_MODULE;
function fresh(){return api.starter();}
async function page(pagina='inicio',options={}){
 const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../site.html'),'utf8'),{url:'https://example.com/site?pagina='+pagina,runScripts:'outside-only'}),w=dom.window;
 w.scrollTo=()=>{};w.HTMLMediaElement.prototype.pause=function(){};
 for(const file of ['contact-links.js','premium-guard.js','website-starter.js','website-portal.js','website-model.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
 w.fetch=async()=>({ok:true,json:async()=>({items:options.items||[]})});w.CNM_SUPABASE_CLIENT={from:table=>({insert:async row=>options.events?.push({table,...row}),select(){return this},eq(){return this},maybeSingle:async()=>({data:{payload:{website:options.site||{name:'Casal no Mundo',enabled:false,sections:[]}}}})})};
 w.eval(fs.readFileSync(path.join(__dirname,'../website-page.js'),'utf8'));await new Promise(setImmediate);return {dom,w,doc:w.document};
}
test('the complete starter fills eight editable sections, identifies fictional stays and never repopulates saved removals',()=>{
 const site=fresh();assert.equal(site.enabled,true);assert.equal(site.portalEnabled,true);assert.equal(api.validate(site),'');assert.equal(site.sections.reduce((n,s)=>n+s.items.length,0),39);assert.equal(site.gallerySamples.length,8);assert(site.sections.find(s=>s.type==='stays').items.every(x=>x.demo&&!x.url));
 site.sections[0].items=[];site.gallerySamples=[];site.enabled=false;const saved=api.starter(JSON.parse(JSON.stringify(site)));assert.equal(saved.enabled,false);assert.equal(saved.sections[0].items.length,0);assert.equal(saved.gallerySamples.length,0);
 const imported=starter.hydrate({sections:[{type:'stays',items:[{id:'real',title:'Minha hospedagem real'}]}]});assert(imported.sections.find(s=>s.type==='stays').items.some(x=>x.id==='real'));
});
test('portal routes contain navigation, useful content and escaped rich article details',()=>{
 const site=fresh();for(const page of Object.keys(portal.PAGES)){const html=api.markup(site,{pageState:{page}});assert(html.includes('portal-main'));assert(html.includes('ws-detail-dialog'));assert(!html.includes('href="javascript:'));}
 const article=site.sections.find(s=>s.type==='custom').items[0];article.body='<script>alert(1)</script>\n\nOutro parágrafo';const html=api.detailMarkup(article);assert(!html.includes('<script>'));assert(html.includes('&lt;script&gt;'));assert(api.detailMarkup(site.sections.find(s=>s.type==='combos').items[0]).includes('Dia 1'));
 for(const sample of site.gallerySamples){assert(fs.existsSync(path.join(__dirname,'..',sample.image)));if(sample.video)assert(fs.statSync(path.join(__dirname,'..',sample.video)).size>1000);}
});
test('home keeps separate content grids and navigation opens distinct pages with combined search and filters',{skip:!enabled},async()=>{
 const f=await page();try{
  assert.equal(f.doc.querySelectorAll('h1').length,1);assert.equal(f.doc.querySelectorAll('.portal-section .portal-grid').length,4);for(const grid of f.doc.querySelectorAll('.portal-section .portal-grid'))assert.equal(grid.children.length,3);
  f.doc.querySelector('#ws-primary-nav [data-portal-page="hospedagens"]').click();assert.match(f.w.location.search,/pagina=hospedagens/);assert.equal(f.doc.querySelectorAll('[data-portal-search]').length,6);
  const query=f.doc.querySelector('#ws-search');query.value='brisa';query.dispatchEvent(new f.w.Event('input',{bubbles:true}));assert.equal([...f.doc.querySelectorAll('[data-portal-search]')].filter(x=>!x.hidden).length,1);
  f.doc.querySelector('#portal-region').value='Pipa · Rio Grande do Norte';f.doc.querySelector('#portal-region').dispatchEvent(new f.w.Event('change',{bubbles:true}));assert.equal(f.doc.querySelector('#portal-no-results').hidden,false);
  f.doc.querySelector('[data-portal-reset]').click();assert.equal([...f.doc.querySelectorAll('[data-portal-search]')].filter(x=>!x.hidden).length,6);assert.equal(f.doc.querySelector('#portal-no-results').hidden,true);
  f.doc.querySelector('[data-ws-details]').click();assert(f.doc.querySelector('#ws-detail-dialog').open);assert.match(f.doc.querySelector('#ws-detail-dialog').textContent,/fictício/);f.doc.querySelector('[data-ws-close]').click();assert.equal(f.doc.querySelector('#ws-detail-dialog').open,false);
 }finally{f.dom.window.close();}
});
test('home search navigates to results and route details contain the full day-by-day itinerary',{skip:!enabled},async()=>{
 const f=await page();try{
  f.doc.querySelector('#ws-search').value='alagoas';f.doc.querySelector('#ws-search-form').dispatchEvent(new f.w.Event('submit',{bubbles:true,cancelable:true}));assert.match(f.w.location.search,/pagina=explorar/);assert.match(f.w.location.search,/q=alagoas/);assert([...f.doc.querySelectorAll('[data-portal-search]')].filter(x=>!x.hidden).length>0);
  f.doc.querySelector('#ws-primary-nav [data-portal-page="roteiros"]').click();f.doc.querySelector('[data-ws-details]').click();assert(f.doc.querySelectorAll('.portal-itinerary article').length>=4);
 }finally{f.dom.window.close();}
});
test('demo gallery filters photos and playable clips while real premium records remain separated',{skip:!enabled},async()=>{
 const f=await page('acervo',{items:[{id:'real',title:'Autoral real',media_type:'photo',previewUrl:'https://example.com/preview.jpg',original_path:'private/secret'}]});try{
  assert.equal(f.doc.querySelectorAll('.portal-media-card').length,8);assert.equal(f.doc.querySelector('#premium-gallery').children.length,1);assert(!f.doc.documentElement.innerHTML.includes('private/secret'));
  f.doc.querySelector('[data-media-filter="video"]').click();assert.equal([...f.doc.querySelectorAll('[data-media-type]')].filter(x=>!x.hidden).length,2);
  f.doc.querySelector('[data-sample-detail]').click();assert(f.doc.querySelector('dialog video[controls]'));assert.match(f.doc.querySelector('dialog').textContent,/produzido com fotografia ilustrativa/);f.doc.querySelector('[data-ws-close]').click();assert.equal(f.doc.querySelector('dialog').open,false);
  f.doc.querySelector('[data-media-filter="photo"]').click();assert.equal([...f.doc.querySelectorAll('[data-media-type]')].filter(x=>!x.hidden).length,7);
 }finally{f.dom.window.close();}
});
test('portal setup in the editor is editable and manual changes are preserved across normalization',{skip:!enabled},()=>{
 const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM('<div id="editor"></div>',{runScripts:'outside-only',url:'https://example.com/admin'}),w=dom.window,data={website:{enabled:false,sections:[]}};
 try{
  for(const file of ['contact-links.js','website-starter.js','website-portal.js','website-model.js','website-editor.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
  const editor=w.CNM_WEBSITE_EDITOR.create({container:w.document.getElementById('editor'),getData:()=>data,canEdit:()=>true,onChange:value=>data.website=value,onSave:async()=>{},mediaField:()=>'',isBusy:()=>false,notify(){}});editor.render();assert.equal(data.website.portalEnabled,true);assert(w.document.querySelector('[data-website-path="sections.0.items.0.title"]'));assert(w.document.querySelector('[data-website-path="gallerySamples.0.title"]'));
  const field=w.document.querySelector('[data-website-path="sections.0.items.0.title"]');field.value='Meu destino editado';field.dispatchEvent(new w.Event('input',{bubbles:true}));editor.render();assert.equal(w.document.querySelector('[data-website-path="sections.0.items.0.title"]').value,'Meu destino editado');assert.equal(data.website.starterVersion,1);editor.clear();
 }finally{dom.window.close();}
});

test('planner leads to the selected category and keeps the destination in the shareable search',{skip:!enabled},async()=>{
 const f=await page();try{
  f.doc.querySelector('#planner-destination').value='João Pessoa';f.doc.querySelector('#planner-interest').value='hospedagens';
  f.doc.querySelector('#portal-planner-form').dispatchEvent(new f.w.Event('submit',{bubbles:true,cancelable:true}));
  const params=new URLSearchParams(f.w.location.search);assert.equal(params.get('pagina'),'hospedagens');assert.equal(params.get('q'),'João Pessoa');
  const visible=[...f.doc.querySelectorAll('[data-portal-key]')].filter(card=>!card.hidden);assert(visible.length>0);assert(visible.every(card=>/João Pessoa/.test(card.dataset.portalRegion)));
 }finally{f.dom.window.close();}
});
test('saved ideas survive render and storage synchronization and disappear when unpublished',{skip:!enabled},async()=>{
 const f=await page('hospedagens');try{
  const button=f.doc.querySelector('[data-portal-save]'),key=button.dataset.portalSave;button.click();assert.equal(button.getAttribute('aria-pressed'),'true');assert.deepEqual(JSON.parse(f.w.localStorage.getItem('cnm.travelIdeas.v1')),[key]);
  f.doc.querySelector('.portal-saved-link').click();assert.equal(f.doc.querySelectorAll('[data-portal-key]').length,1);assert.equal(f.doc.querySelector('[data-saved-count]').textContent,'1');
  f.w.CNM_WEBSITE_PAGE.render(fresh());assert.equal(f.doc.querySelectorAll('[data-portal-key]').length,1);
  f.w.localStorage.setItem('cnm.travelIdeas.v1','[]');f.w.dispatchEvent(new f.w.StorageEvent('storage',{key:'cnm.travelIdeas.v1'}));assert.equal(f.doc.querySelectorAll('[data-portal-key]').length,0);assert.match(f.doc.querySelector('h1').textContent,/próxima viagem/);
  f.w.localStorage.setItem('cnm.travelIdeas.v1',JSON.stringify([key]));f.w.dispatchEvent(new f.w.StorageEvent('storage',{key:'cnm.travelIdeas.v1'}));
  const site=fresh();site.sections.find(section=>section.type==='stays').enabled=false;f.w.CNM_WEBSITE_PAGE.render(site);assert.equal(f.doc.querySelectorAll('[data-portal-key]').length,0);assert.equal(f.doc.querySelector('[data-saved-count]').textContent,'0');
 }finally{f.dom.window.close();}
});
test('detail links reopen the exact visible item and copy fallback exposes a clean URL',{skip:!enabled},async()=>{
 const f=await page('roteiros');try{
  const title=f.doc.querySelector('.portal-card h3').textContent;f.doc.querySelector('[data-ws-details]').click();
  const key=new URLSearchParams(f.w.location.search).get('ideia');assert(key);assert.equal(f.doc.querySelector('#ws-detail-title').textContent,title);
  f.doc.querySelector('[data-portal-copy]').click();const field=f.doc.querySelector('.portal-detail-tools input');assert(field);assert.equal(new URL(field.value).searchParams.get('ideia'),key);
  f.w.CNM_WEBSITE_PAGE.render(fresh());assert(f.doc.querySelector('dialog').open);assert.equal(f.doc.querySelector('#ws-detail-title').textContent,title);
  f.doc.querySelector('[data-ws-close]').click();assert.equal(new URLSearchParams(f.w.location.search).get('ideia'),null);assert.equal(f.doc.querySelector('dialog').open,false);
 }finally{f.dom.window.close();}
});
test('real listings link directly to configured destinations while demos never accept contact or reservations',{skip:!enabled},async()=>{
 const site=fresh(),offer=site.sections.find(section=>section.type==='stays').items[0];Object.assign(offer,{demo:false,phone:'+55 (83) 98209-1244',linkType:'whatsapp',buttonLabel:'Consultar disponibilidade'});
 const f=await page('hospedagens',{site});try{
  const cta=f.doc.querySelector('.portal-card-cta');assert.equal(cta.href,'https://wa.me/5583982091244');assert.equal(cta.textContent,'Consultar disponibilidade');assert.equal(cta.target,'_blank');
  const demo=api.item({...offer,demo:true,url:'https://example.com/book'}),html=api.detailMarkup(demo);assert(!html.includes('href="https://wa.me/'));assert(!html.includes('href="https://example.com/book"'));assert.match(html,/não aceita reservas/);
 }finally{f.dom.window.close();}
});
test('category, location, ordering and query restore from URL and reset together',{skip:!enabled},async()=>{
 const f=await page('experiencias');try{
  f.doc.querySelector('[data-portal-filter="tours"]').click();const region=f.doc.querySelector('#portal-region');region.value='João Pessoa · Paraíba';region.dispatchEvent(new f.w.Event('change',{bubbles:true}));const sort=f.doc.querySelector('#portal-sort');sort.value='name';sort.dispatchEvent(new f.w.Event('change',{bubbles:true}));
  const url=f.w.location.search;assert.match(url,/categoria=tours/);assert.match(url,/ordem=name/);f.w.CNM_WEBSITE_PAGE.render(fresh());assert.equal(f.doc.querySelector('#portal-sort').value,'name');assert.equal(f.doc.querySelector('#portal-region').value,'João Pessoa · Paraíba');assert.equal(f.doc.querySelector('[data-portal-filter="tours"]').getAttribute('aria-pressed'),'true');
  f.doc.querySelector('[data-portal-reset]').click();assert.equal(f.doc.querySelector('#portal-sort').value,'featured');for(const key of ['q','categoria','local','ordem'])assert.equal(new URLSearchParams(f.w.location.search).get(key),null);
 }finally{f.dom.window.close();}
});
test('saving remains usable when browser storage is unavailable',{skip:!enabled},async()=>{
 const f=await page('roteiros');try{
  f.w.Storage.prototype.setItem=()=>{throw new Error('Storage blocked');};const button=f.doc.querySelector('[data-portal-save]');button.click();assert.equal(button.getAttribute('aria-pressed'),'true');assert.match(f.doc.querySelector('#portal-toast').textContent,/nesta aba/);
  f.doc.querySelector('.portal-saved-link').click();assert.equal(f.doc.querySelectorAll('[data-portal-key]').length,1);
 }finally{f.dom.window.close();}
});
test('portal omits empty home collections and never shows expired or inactive ideas in saved views',()=>{
 const site=fresh(),item=site.sections.find(section=>section.type==='stays').items[0],key=encodeURIComponent(site.sections.find(section=>section.type==='stays').id)+'/'+encodeURIComponent(item.id);item.active=false;let html=api.markup(site,{pageState:{page:'viagem',savedIds:[key]}});assert(!html.includes('data-portal-key='));
 site.sections.forEach(section=>section.items=[]);html=api.markup(site);assert(!html.includes('portal-destination-mosaic'));assert(!html.includes('portal-grid'));assert(html.includes('portal-planner-form'));
});

test('removing an idea inside its dialog refreshes the saved list after closing',{skip:!enabled},async()=>{
 const f=await page('roteiros');try{
  f.doc.querySelector('[data-portal-save]').click();f.doc.querySelector('.portal-saved-link').click();f.doc.querySelector('[data-ws-details]').click();
  f.doc.querySelector('dialog [data-portal-save]').click();assert(f.doc.querySelector('dialog').open);f.doc.querySelector('[data-ws-close]').click();assert.equal(f.doc.querySelectorAll('[data-portal-key]').length,0);assert.equal(f.doc.activeElement.id,'portal-main');
 }finally{f.dom.window.close();}
});
test('commercial clicks use the existing report schema and preview clicks are excluded',{skip:!enabled},async()=>{
 for(const preview of [false,true]){
  const site=fresh(),offer=site.sections.find(section=>section.type==='stays').items[0];Object.assign(offer,{demo:false,url:'https://example.com/book',buttonLabel:'Consultar disponibilidade'});
  const f=await page('hospedagens'+(preview?'&preview=1':''),{site}),sent=[];try{
   f.w.CNM_SUPABASE_CLIENT.from=table=>({insert:async row=>sent.push({table,...row})});const cta=f.doc.querySelector('.portal-card-cta');cta.addEventListener('click',event=>event.preventDefault());cta.click();await new Promise(setImmediate);
   assert.equal(sent.length,preview?0:1);if(!preview){assert.equal(sent[0].table,'site_events');assert.equal(sent[0].kind,'click');assert.equal(sent[0].link_id,'site:'+offer.id);assert.equal(sent[0].label,'Site · '+offer.title);}
  }finally{f.dom.window.close();}
 }
});

test('Site visits count navigation by page and exclude preview, unpublished sites and filter changes',{skip:!enabled},async()=>{
 const live=fresh(),events=[];
 let f=await page('hospedagens',{site:live,events});
 try{
  assert.deepEqual(events.map(row=>[row.kind,row.link_id]),[['visit','site:visit:hospedagens']]);
  const search=f.doc.getElementById('ws-search');
  search.value='Praia';search.dispatchEvent(new f.w.Event('input',{bubbles:true}));
  assert.equal(events.length,1);
  f.doc.querySelector('a[data-portal-page="destinos"]').click();
  assert.deepEqual(events.map(row=>row.link_id),['site:visit:hospedagens','site:visit:destinos']);
 }finally{f.dom.window.close();}
 for(const [route,site] of [['hospedagens&preview=1',live],['hospedagens',{...live,enabled:false}]]){
  const ignored=[];
  f=await page(route,{site,events:ignored});
  try{assert.equal(ignored.length,0);}finally{f.dom.window.close();}
 }
});
