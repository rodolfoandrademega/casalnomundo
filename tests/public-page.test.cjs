const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const enabled=!!process.env.JSDOM_MODULE;
async function fixture({backendError=false,staticContent=null,saved=null}={}){
 const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{runScripts:'outside-only',url:'https://example.com/'}),{window}=dom,sent=[];
 for(const file of ['defaults.js','profile-design.js','megabio-analytics.js','promotion-observer.js'])window.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
 if(saved)window.localStorage.setItem('cnm.pageData.v1',JSON.stringify(saved));window.fetch=async url=>url==='./conteudo.json'&&staticContent?{ok:true,json:async()=>staticContent}:{ok:false};window.CNM_SUPABASE_CLIENT={from(){return {select(){return this},eq(){return this},maybeSingle:async()=>backendError?{error:{message:'unavailable'}}:{data:{payload:window.CNM_DEFAULT_DATA}},insert:async row=>{sent.push(row);return {}}}}};
 window.eval(fs.readFileSync(path.join(__dirname,'../social-icons.js'),'utf8')); window.eval(fs.readFileSync(path.join(__dirname,'../contact-links.js'),'utf8'));window.eval(fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'));await new Promise(setImmediate);
 return {dom,window,doc:window.document,sent,render:window.CasalPage.render};
}
test('empty and malformed public content never breaks the page or leaves empty section headings',{skip:!enabled},async()=>{
 const f=await fixture();try{
  for(const input of [null,[],{},'bad',{profile:null,stays:{bad:true},products:[null,{},'bad',{links:'bad'}],destinations:[null,[]],highlights:false,socials:42,contact:[]}])assert.doesNotThrow(()=>f.render(input));
  f.render({});assert([...f.doc.querySelectorAll('[data-bio-section]')].every(section=>section.hidden));assert.equal(f.doc.querySelector('#contact').children.length,0);assert(f.doc.querySelector('#hero').hidden);
  f.render({profile:{name:{bad:true},subtitle:[]},stays:[{title:'Hospedagem',facts:'wrong',url:'https://example.com/stay'}]});assert.equal(f.doc.querySelectorAll('.stay').length,1);assert(!f.doc.querySelector('#identity').textContent.includes('[object Object]'));
 }finally{f.dom.window.close();}
});
test('broken or unsafe URLs never create fake links and ordinary local image filenames work',{skip:!enabled},async()=>{
 const f=await fixture();try{
  for(const url of ['javascript:alert(1)','//evil.example','/\\evil.example','data:text/html,bad','https://','https://exa\nmple.com']){
   f.render({highlights:[{title:'Oferta',url,image:'photo.webp'}],socials:[{label:'Rede',url}],contact:{url}});
   assert.equal(f.doc.querySelector('#highlights a'),null,url);assert.equal(f.doc.querySelector('#socials a'),null,url);assert.equal(f.doc.querySelector('#contact a'),null,url);assert.equal(f.doc.querySelector('#highlights img').getAttribute('src'),'photo.webp');
  }
  f.render({contact:{url:'https://example.com/?text=ola mundo'}});assert.equal(f.doc.querySelector('.contact').getAttribute('href'),'https://example.com/?text=ola%20mundo');assert.match(f.doc.querySelector('.contact').rel,/noreferrer/);
 }finally{f.dom.window.close();}
});
test('missing and failed images have a bounded placeholder while keeping the content and link usable',{skip:!enabled},async()=>{
 const f=await fixture();try{
  f.render({highlights:[{title:'Oferta',url:'https://example.com/offer',image:'https://example.com/missing.jpg'}],destinations:[{title:'Lugar',url:'https://example.com/place'}]});
  const image=f.doc.querySelector('#highlights img');image.dispatchEvent(new f.window.Event('error'));
  assert.equal(f.doc.querySelector('#highlights img'),null);assert(f.doc.querySelector('#highlights .media-placeholder'));assert.equal(f.doc.querySelector('#highlights a').href,'https://example.com/offer');assert.match(f.doc.querySelector('#highlights').textContent,/Oferta/);assert(f.doc.querySelector('#destination-grid .media-placeholder'));
 }finally{f.dom.window.close();}
});
test('valid content and section toggles survive repeated rendering without mutating published data',{skip:!enabled},async()=>{
 const f=await fixture();try{
  const data={profile:{name:'Minha MegaBio',subtitle:'Meus roteiros',sections:{highlights:{enabled:false,title:'Novidades'}}},highlights:[{title:'Oferta',url:'https://example.com/offer',card:{customColors:true,background:'#123456',animation:'shine'}}]};
  const before=JSON.stringify(data);f.render(data);assert.equal(JSON.stringify(data),before);assert(f.doc.querySelector('[data-bio-section="highlights"]').hidden);assert.equal(f.doc.querySelector('meta[name="description"]').content,'Minha MegaBio · Meus roteiros');
  data.profile.sections.highlights.enabled=true;f.render(data);assert.equal(f.doc.querySelector('[data-bio-section="highlights"]').hidden,false);assert.equal(f.doc.querySelector('.highlight').dataset.cardEffect,'shine');assert.equal(f.doc.querySelectorAll('h1').length,1);
  assert.equal(f.sent.filter(event=>event.kind==='visit').length,1);
 }finally{f.dom.window.close();}
});

test('a failed backend uses the bundled content before stale local drafts and finishes loading',{skip:!enabled},async()=>{
 const f=await fixture({backendError:true,staticContent:{profile:{name:'Conteúdo publicado'}},saved:{profile:{name:'Rascunho antigo'}}});try{
  assert.equal(f.doc.querySelector('h1').textContent,'Conteúdo publicado');assert.equal(f.doc.querySelector('#page-load-status').hidden,true);assert(f.doc.body.classList.contains('content-ready'));
 }finally{f.dom.window.close();}
});

test('professional navigation includes only visible content sections and keeps their custom titles',{skip:!enabled},async()=>{
 const f=await fixture();try{
  f.render({profile:{sections:{highlights:{title:'Ofertas <especiais>'},destinations:{enabled:false}}},stays:[{title:'Hospedagem',url:'https://example.com/stay'}],destinations:[{title:'Oculto',url:'https://example.com/place'}],highlights:[{title:'Oferta',url:'https://example.com/offer'}]});
  const nav=f.doc.querySelector('#bio-navigation');assert.equal(nav.hidden,false);assert.equal(nav.querySelectorAll('a').length,2);assert.equal(nav.querySelector('a[href="#bio-destinations"]'),null);assert.equal(nav.querySelector('a[href="#bio-highlights"]').textContent,'Ofertas <especiais>');assert.equal(nav.querySelector('especiais'),null);
  for(const link of nav.querySelectorAll('a')){assert(f.doc.querySelector(link.getAttribute('href')));assert.equal(link.hasAttribute('data-track'),false);}
  f.render({highlights:[{title:'Único',url:'https://example.com/one'}]});assert(nav.hidden);
 }finally{f.dom.window.close();}
});

test('the professional stylesheet preserves custom highlight colors and keeps contact styling independent',{skip:!enabled},async()=>{
 const f=await fixture();try{
  for(const file of ['button-design.css','megabio.css']){const style=f.doc.createElement('style');style.textContent=fs.readFileSync(path.join(__dirname,'..',file),'utf8');f.doc.head.append(style);}
  f.render({profile:{colors:f.window.CNM_PROFILE.PRESETS.night.colors},highlights:[{title:'Oferta',url:'https://example.com/offer',card:{customColors:true,background:'#123456',text:'#ffffff',animation:'shine'}}],contact:{url:'https://example.com/contact'},socials:[{label:'Rede',url:'https://example.com/social'}]});
  assert.equal(f.window.getComputedStyle(f.doc.querySelector('.highlight')).backgroundColor,'rgb(18, 52, 86)');assert.equal(f.window.getComputedStyle(f.doc.querySelector('.highlight strong')).color,'rgb(255, 255, 255)');assert.equal(f.window.getComputedStyle(f.doc.querySelector('.contact')).backgroundColor,'rgb(244, 167, 122)');assert.equal(f.doc.querySelector('.contact').hasAttribute('data-card-effect'),false);assert.equal(f.doc.querySelector('.social').hasAttribute('data-card-effect'),false);
 }finally{f.dom.window.close();}
});

test('hidden items, shop links and contact are omitted without mutating saved data or mixing highlight colors',{skip:!enabled},async()=>{
 const f=await fixture();try{
  const sample={profile:{name:'Marca'},stays:[{title:'Hospedagem oculta',active:false,url:'https://example.com/hidden'},{title:'Hospedagem visível',url:'https://example.com/live'}],destinations:[{title:'Destino oculto',active:false}],highlights:[{title:'Destaque oculto',active:false,card:{customColors:true,background:'#ff0000'}},{title:'Destaque visível',card:{customColors:true,background:'#112233'}}],products:[{title:'Produto oculto',active:false},{title:'Produto visível',links:[{label:'Loja oculta',url:'https://example.com/store-hidden',active:false},{label:'Loja visível',url:'https://example.com/store-live'}]}],socials:[{label:'Rede oculta',url:'https://example.com/social-hidden',active:false}],contact:{url:'https://example.com/contact',active:false}};
  const before=JSON.stringify(sample);f.render(sample);assert.equal(JSON.stringify(sample),before);assert.equal(f.doc.querySelectorAll('.stay').length,1);assert.equal(f.doc.querySelectorAll('.highlight').length,1);assert.equal(f.doc.querySelector('.highlight').style.getPropertyValue('--highlight-card-bg'),'#112233');assert.equal(f.doc.querySelectorAll('.product').length,1);assert.equal(f.doc.querySelectorAll('.buy-links a').length,1);assert(f.doc.querySelector('[data-bio-section=destinations]').hidden);assert(f.doc.querySelector('[data-bio-section=socials]').hidden);assert(!f.doc.body.textContent.includes('Hospedagem oculta'));assert(!f.doc.querySelector('a[href="https://example.com/store-hidden"]'));assert(!f.doc.querySelector('a[href="https://example.com/contact"]'));sample.stays[0].active=true;f.render(sample);assert.equal(f.doc.querySelectorAll('.stay').length,2);
 }finally{f.dom.window.close();}
});

test('MegaBio hides phone numbers while cards respect the chosen WhatsApp or link destination',{skip:!enabled},async()=>{
 const f=await fixture();try{
  const item={title:'Contato',label:'Loja',phone:'+55 (83) 98209-1244',linkType:'whatsapp',url:'https://example.com/booking'};
  const value={stays:[item],destinations:[item],highlights:[item],products:[{...item,links:[item]}],socials:[item]};f.render(value);
  for(const selector of ['#stays .stay','#destination-grid .destination','#highlights .highlight','#socials .social','#products .buy-links a'])assert.equal(f.doc.querySelector(selector).href,'https://wa.me/5583982091244');
  assert.equal(f.doc.querySelectorAll('a a').length,0);assert.equal(f.doc.querySelector('#destination-grid').children.length,1);
  assert.equal(f.doc.querySelector('.item-phone'),null);assert(!f.doc.body.textContent.includes(item.phone));
  item.linkType='link';f.render(value);assert.equal(f.doc.querySelector('#stays .stay').href,'https://example.com/booking');assert.equal(f.doc.querySelector('.item-phone'),null);
  assert.equal(value.stays[0].phone,'+55 (83) 98209-1244');
 }finally{f.dom.window.close();}
});

test('published social icons override detection, support no icon and safely fall back for unknown values',{skip:!enabled},async()=>{
 const f=await fixture();try{
  const render=icon=>f.render({socials:[{label:'Rede',url:'https://facebook.com/example',...(icon===undefined?{}:{icon})}]});
  render('instagram');assert(f.doc.querySelector('#socials [data-social-icon="instagram"]'));
  render('none');assert.equal(f.doc.querySelector('#socials .social-icon'),null);assert(f.doc.querySelector('#socials a'));
  for(const icon of [undefined,'auto','<img src=x onerror=alert(1)>']){render(icon);assert(f.doc.querySelector('#socials [data-social-icon="facebook"]'));assert.equal(f.doc.querySelector('#socials img'),null);}
 }finally{f.dom.window.close();}
});
