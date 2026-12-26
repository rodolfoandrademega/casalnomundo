const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const api=require('../website-model');const domEnabled=!!process.env.JSDOM_MODULE;
const day=new Date('2026-11-10T15:00:00Z');
function site(){return {...api.create({name:'Nossas viagens'}),enabled:true,sections:[{id:'stays',type:'stays',title:'Pousadas',enabled:true,items:[{id:'one',active:true,title:'Pousada A',location:'Recife',url:'https://example.com/a',price:'R$ 350',features:['Café da manhã']}]},{id:'destinations',type:'destinations',title:'Roteiros',enabled:true,items:[{id:'two',active:true,title:'Praia B',location:'João Pessoa',url:'https://example.com/b'}]}]};}
test('website defaults are unpublished, independent from MegaBio and contain no invented offers',()=>{const profile={name:'Minha marca',colors:{accent:'#123456'}};const created=api.create(profile);assert.equal(created.enabled,false);assert.equal(created.accent,'#ff6b2b');assert.equal(created.sections.length,8);assert(created.sections.every(section=>section.items.length===0));assert.equal(profile.website,undefined);assert.equal(api.normalize(null).enabled,false);});
test('public website escapes content and rejects unsafe links and styles',()=>{const value=site();value.name='<img src=x onerror=alert(1)>';value.accent='red; color:blue';value.sections[0].items[0].url='javascript:alert(1)';value.sections[0].items[0].description='<script>bad</script>';const html=api.markup(value,{now:day});assert(!html.includes('<script>'));assert(!html.includes('href="javascript:'));assert(html.includes('&lt;script&gt;'));assert(!html.includes('red; color'));assert.equal(api.url('//evil.example'),'');assert.equal(api.url('/\\evil.example'),'');assert.match(api.validate(value),/links/);});
test('scheduling respects Recife dates, active flags and hidden sections',()=>{assert.equal(api.today(new Date('2026-11-11T02:30:00Z')),'2026-11-10');assert.equal(api.visibleItem(api.item({title:'Oferta',endsAt:'2026-11-10'}),'2026-11-10'),true);assert.equal(api.visibleItem(api.item({title:'Oferta',endsAt:'2026-11-09'}),'2026-11-10'),false);assert.equal(api.visibleItem(api.item({title:'Oferta',startsAt:'2026-11-11'}),'2026-11-10'),false);assert.equal(api.visibleItem(api.item({title:'Oferta',active:false}),'2026-11-10'),false);const value=site();value.sections[0].enabled=false;assert(!api.markup(value,{now:day}).includes('Pousada A'));value.enabled=false;assert(!api.markup(value).includes('Praia B'));assert.match(api.markup(value),/em breve/);});
test('validation blocks invalid publication and reversed offer dates',()=>{assert.match(api.validate({enabled:true}),/nome/);const value=site();value.sections[0].items[0].startsAt='2026-11-11';value.sections[0].items[0].endsAt='2026-11-10';assert.match(api.validate(value),/data/);assert.equal(api.item({startsAt:'2026-02-30'}).startsAt,'');});
async function page(options={}){const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../site.html'),'utf8'),{runScripts:'outside-only',url:'https://example.com/site'+(options.preview?'?preview=1':'')}),w=dom.window;w.eval(fs.readFileSync(path.join(__dirname,'../contact-links.js'),'utf8'));w.eval(fs.readFileSync(path.join(__dirname,'../premium-guard.js'),'utf8'));w.eval(fs.readFileSync(path.join(__dirname,'../website-model.js'),'utf8'));if(options.draft)w.localStorage.setItem(api.PREVIEW_KEY,JSON.stringify(options.draft));w.fetch=async()=>({ok:false});w.CNM_SUPABASE_CLIENT={rpc:async(name,args)=>{assert.equal(name,'has_site_permission');assert.equal(args.permission_name,'website');return {data:!!(options.native||options.website),error:options.permissionError?{message:'denied'}:null};},from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:{payload:{website:options.value||site()}}})})};w.eval(fs.readFileSync(path.join(__dirname,'../website-page.js'),'utf8'));await new Promise(setImmediate);return {dom,w,doc:w.document};}
test('published website search and filters work together and clear to all visible offers',{skip:!domEnabled},async()=>{const f=await page();try{assert.equal(f.doc.querySelector('meta[name="robots"]').content,'index,follow');const search=f.doc.querySelector('#ws-search');search.value='Recife';search.dispatchEvent(new f.w.Event('input',{bubbles:true}));assert.equal([...f.doc.querySelectorAll('.ws-offer')].filter(card=>!card.hidden).length,1);f.doc.querySelectorAll('[data-ws-filter]')[2].click();assert.equal(f.doc.querySelector('#ws-no-results').hidden,false);f.doc.querySelector('#ws-clear-search').click();assert.equal([...f.doc.querySelectorAll('.ws-offer')].filter(card=>!card.hidden).length,2);assert.equal(f.doc.querySelector('[data-ws-filter="all"]').getAttribute('aria-pressed'),'true');search.value='Joao';search.dispatchEvent(new f.w.Event('input',{bubbles:true}));assert.equal([...f.doc.querySelectorAll('.ws-offer')].filter(card=>!card.hidden).length,1);f.doc.querySelector('.ws-header nav a').click();assert.equal(search.value,'');assert.equal(f.doc.querySelector('[data-ws-section="ws-section-0"]').hidden,false);}finally{f.dom.window.close();}});
test('unpublished website hides offers, sets noindex and failed images have a safe placeholder',{skip:!domEnabled},async()=>{const f=await page();try{let value=site();value.sections[0].items[0].image='https://example.com/missing.jpg';f.w.CNM_WEBSITE_PAGE.render(value);const image=f.doc.querySelector('.ws-offer img');image.dispatchEvent(new f.w.Event('error'));assert.equal(f.doc.querySelector('.ws-offer img'),null);assert(f.doc.querySelector('.ws-offer .ws-photo-placeholder'));value.enabled=false;f.w.CNM_WEBSITE_PAGE.render(value);assert.equal(f.doc.querySelectorAll('.ws-offer').length,0);assert.equal(f.doc.querySelector('meta[name="robots"]').content,'noindex');}finally{f.dom.window.close();}});


test('travel details and the mobile menu open and close accessibly without losing content',{skip:!domEnabled},async()=>{
 const value=site();value.sections[0].items[0].duration='3 horas';value.sections[0].items[0].included='Transporte e guia';value.sections[0].items[0].mapUrl='https://example.com/map';const f=await page({value});try{
  const toggle=f.doc.getElementById('ws-menu-toggle');toggle.click();assert.equal(toggle.getAttribute('aria-expanded'),'true');toggle.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal(toggle.getAttribute('aria-expanded'),'false');
  const button=f.doc.querySelector('[data-ws-details]');button.click();const dialog=f.doc.getElementById('ws-detail-dialog');assert(dialog.open);assert.match(dialog.textContent,/3 horas/);assert.match(dialog.textContent,/Transporte e guia/);assert.equal(dialog.querySelector('a[href="https://example.com/map"]').textContent,'Abrir localização ↗');dialog.querySelector('[data-ws-close]').click();assert.equal(dialog.open,false);assert.equal(f.doc.activeElement,button);
 }finally{f.dom.window.close();}
});
test('permitted preview can inspect an unpublished site but visitors cannot bypass publication',{skip:!domEnabled},async()=>{
 const value={...site(),enabled:false};let f=await page({value,preview:true,native:false});try{assert.equal(f.doc.querySelectorAll('.ws-offer').length,0);}finally{f.dom.window.close();}
 f=await page({value,preview:true,native:true});try{assert.equal(f.doc.querySelectorAll('.ws-offer').length,2);assert.equal(f.doc.querySelector('meta[name="robots"]').content,'noindex');}finally{f.dom.window.close();}
});
test('premium gallery shows only protected watermarked previews and orders through the couple without exposing originals',{skip:!domEnabled},async()=>{
 const f=await page();try{const requests=[];f.w.fetch=async url=>{requests.push(url);return {ok:true,json:async()=>({ordering:'contact',items:[{id:'0f8c2d4e-1111-4222-8333-944455556666',code:'ACV-0F8C2D',title:'Foto exclusiva',media_type:'video',location:'Recife',previewUrl:'https://example.com/watermarked.jpg',previewVideoUrl:'https://example.com/watermarked-clip.webm',original_path:'originals/secret-fullres.mp4',price_cents:3500,license:'Uso pessoal'}]})};};
  const value={...site(),galleryEnabled:true,contactUrl:'https://api.whatsapp.com/send?phone=5583982091244'};f.w.CNM_WEBSITE_PAGE.render(value);await new Promise(resolve=>setTimeout(resolve,30));
  assert.equal(requests[0],'/api/premium-catalog');assert(!f.doc.documentElement.innerHTML.includes('originals/secret-fullres'));
  const tile=f.doc.querySelector('[data-acv-open]');assert(tile.querySelector('.acv-protected .acv-shield'),'watermark layer over every preview');assert.equal(tile.querySelector('img'),null,'no plain image element to save');
  tile.click();const viewer=f.doc.querySelector('.acv-viewer');assert(viewer);
  const order=viewer.querySelector('.acv-order');assert.match(order.href,/^https:\/\/wa\.me\/5583982091244\?text=/);assert.match(decodeURIComponent(order.href),/ACV-0F8C2D/);
  const video=viewer.querySelector('video');assert.equal(video.getAttribute('src'),'https://example.com/watermarked-clip.webm');assert(!video.hasAttribute('controls'));assert.match(video.getAttribute('controlslist'),/nodownload/);
  assert.match(viewer.textContent,/prévia reduzida e com marca d’água/);assert(!viewer.innerHTML.includes('originals/'));
  const menu=new f.w.MouseEvent('contextmenu',{bubbles:true,cancelable:true});viewer.querySelector('.acv-shield').dispatchEvent(menu);assert.equal(menu.defaultPrevented,true,'right-click save is blocked');
  f.w.dispatchEvent(new f.w.Event('blur'));assert(f.doc.documentElement.classList.contains('acv-cloak'),'previews blur when the page loses focus');
 }finally{f.dom.window.close();}
});
test('importing existing MegaBio indications is explicit, idempotent and excludes private media',()=>{
 const source={stays:[{_id:'one',title:'Hospedagem real',url:'https://example.com/stay',image:'/hotel.jpg'}],premium_media:[{original_path:'private-secret'}]};const first=api.importMegabio(api.create({name:'Marca'}),source),second=api.importMegabio(first,source);assert.equal(second.sections.find(section=>section.type==='stays').items.length,1);assert(!JSON.stringify(second).includes('private-secret'));assert.equal(source.website,undefined);
});

test('travel redesign prepares real indications without publishing or importing broken links',()=>{
 const source={profile:{name:'Nossa viagem',image:'/portrait.jpg'},destinations:[{_id:'beach',title:'Praia real',image:'/beach.jpg',url:'https://example.com/praia'}],stays:[{title:'Cadastro incompleto',url:'bad address',image:'broken image'}]};
 const result=api.prepareTravel({enabled:false,heroTitle:'Minha chamada',sections:[]},source);
 assert.equal(result.enabled,false);assert.equal(result.heroTitle,'Minha chamada');assert.equal(result.heroImage,'/beach.jpg');assert.equal(result.designVersion,2);assert.equal(result.accent,'#ff6b2b');assert.equal(result.background,'#ffffff');assert.equal(result.textColor,'#111111');assert.equal(api.validate(result),'');
 assert.equal(result.sections.find(s=>s.type==='stays').items[0].active,false);assert.equal(api.prepareTravel(result,source).sections.flatMap(s=>s.items).length,2);assert.equal(source.website,undefined);
});
test('appearance options sanitize CSS values and compute legible button and gallery text',()=>{
 const result=api.normalize({background:'red;position:fixed',textColor:'<script>',surface:'#ABCDEF',heroLayout:'bad',heroHeight:'bad',typeface:'bad'});
 assert.equal(result.background,'#ffffff');assert.equal(result.textColor,'#111111');assert.equal(result.surface,'#abcdef');assert.equal(result.heroLayout,'panorama');assert.equal(result.heroHeight,'immersive');assert.equal(result.typeface,'modern');
 assert.equal(api.palette({accent:'#ffffff'})['--ws-accent-ink'],'#000000');assert.equal(api.palette({accent:'#000000'})['--ws-accent-ink'],'#ffffff');assert.equal(api.palette({galleryBackground:'#ffffff'})['--ws-gallery-text'],'#000000');
});
test('interactive draft preview requires Sites permission, expires and leaves public content untouched',{skip:!domEnabled},async()=>{
 const draft={savedAt:Date.now(),site:{...site(),heroTitle:'Rascunho sem salvar',enabled:false}};
 for(const [native,age,expected]of [[true,0,true],[false,0,false],[true,16*60*1000,false]]){
  const f=await page({preview:true,native,draft:{...draft,savedAt:Date.now()-age}});try{assert.equal(f.doc.querySelector('.ws-hero h1').textContent==='Rascunho sem salvar',expected);if(native)assert.equal(f.doc.querySelector('meta[name="robots"]').content,'noindex');}finally{f.dom.window.close();}
 }
 const f=await page({draft});try{assert.notEqual(f.doc.querySelector('.ws-hero h1').textContent,'Rascunho sem salvar');}finally{f.dom.window.close();}
});
test('modern travel markup has one working search form and the stylesheet parses',{skip:!domEnabled},async()=>{
 const f=await page();try{
  const style=f.doc.createElement('style');style.textContent=fs.readFileSync(path.join(__dirname,'../website.css'),'utf8');f.doc.head.append(style);assert(style.sheet.cssRules.length>100);
  assert.equal(f.doc.querySelector('.travel-site').dataset.wsTypeface,'modern');assert.equal(f.doc.querySelectorAll('#ws-search').length,1);
  f.doc.querySelector('#ws-search').value='Recife';f.doc.querySelector('#ws-search-form').dispatchEvent(new f.w.Event('submit',{bubbles:true,cancelable:true}));assert.equal([...f.doc.querySelectorAll('.ws-offer')].filter(card=>!card.hidden).length,1);assert.equal(f.doc.querySelector('#ws-results-summary').textContent,'1 indicação encontrada');
 }finally{f.dom.window.close();}
});

test('all website categories preserve phone contacts and switch button destinations',()=>{
 const contact=require('../contact-links');
 assert.equal(contact.whatsapp('+55 (83) 98209-1244'),'https://wa.me/5583982091244');
 for(const phone of ['abc5583982091244','123','+55<script>123456789','00000000000'])assert.equal(contact.whatsapp(phone),'');
 for(const type of Object.keys(api.TYPES)){
  const offer=api.item({title:'Indicação',phone:'+55 (83) 98209-1244',linkType:'whatsapp',url:'https://example.com/booking'}),value={...site(),sections:[{type,items:[offer]}]};
  assert.equal(api.validate(value),'');
  assert.match(api.markup(value),/href="https:\/\/wa.me\/5583982091244"/);
  assert(!api.detailMarkup(offer).includes('href="https://example.com/booking"'));
  offer.linkType='link';assert(api.detailMarkup(offer).includes('href="https://example.com/booking"'));
  offer.phone='invalid';assert.match(api.validate(value),/telefone/);
 }
 const missing=site();missing.sections[0].items[0].linkType='whatsapp';assert.match(api.validate(missing),/número do WhatsApp/);
});

test('Sites members can preview unpublished drafts and permission failures refuse drafts',{skip:!domEnabled},async()=>{
 const draft={savedAt:Date.now(),site:{...site(),enabled:false,heroTitle:'Prévia do editor'}};
 for(const permissionError of [false,true]){
  const f=await page({preview:true,website:true,permissionError,draft});try{
   assert.equal(f.doc.querySelector('.ws-hero h1').textContent==='Prévia do editor',!permissionError);
  }finally{f.dom.window.close();}
 }
});
