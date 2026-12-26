const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');const enabled=!!process.env.JSDOM_MODULE;
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
async function megabio(items,content){
 const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://example.com/'}),w=dom.window;
 for(const file of ['defaults.js','contact-links.js','social-icons.js','profile-design.js','megabio-analytics.js','promotion-observer.js','premium-guard.js'])w.eval(read(file));
 w.fetch=async url=>url==='/api/premium-catalog?canal=megabio'?{ok:true,json:async()=>({items})}:url==='/api/content'?{ok:true,json:async()=>content}:{ok:false};
 w.eval(read('app.js'));w.eval(read('megabio-gallery.js'));
 await new Promise(resolve=>setTimeout(resolve,30));return {dom,w,doc:w.document};
}
const item=i=>({id:`0f8c2d4e-1111-4222-8333-94445555666${i}`,title:'Pôr do sol '+i,location:'Pipa',media_type:i%2?'video':'photo',price_cents:4900,previewUrl:'https://example.com/p'+i+'.jpg',previewVideoUrl:i%2?'https://example.com/c'+i+'.webm':''});
test('the MegaBio shows its own protected Acervo autoral showcase: six previews, a show-more button, its shortcut and an order through WhatsApp',{skip:!enabled},async()=>{
 const content=JSON.parse(read('conteudo.json'));content.contact={label:'WhatsApp',url:'https://api.whatsapp.com/send?phone=5583982091244'};content.website={...(content.website||{}),enabled:true,portalEnabled:true,galleryEnabled:true};
 const {dom,doc}=await megabio([1,2,3,4,5,6,7].map(item),content);try{
  const section=doc.querySelector('[data-bio-section="gallery"]');assert.equal(section.hidden,false);
  assert.match(section.querySelector('.acervo-lead').textContent,/Adquira fotos e vídeos exclusivos/);
  assert.equal(section.querySelectorAll('.acv-tile').length,6);assert.equal(section.querySelectorAll('.acv-shield').length,6);assert.equal(section.querySelector('img'),null);
  const more=doc.getElementById('megabio-gallery-more');assert.equal(more.hidden,false);more.click();assert.equal(section.querySelectorAll('.acv-tile').length,7);assert.equal(more.hidden,true);
  assert([...doc.querySelectorAll('#bio-navigation a')].some(link=>link.textContent==='Acervo autoral'),'section shortcut added after loading');
  section.querySelector('.acv-tile').click();const order=doc.querySelector('.acv-viewer .acv-order');assert.match(order.href,/^https:\/\/wa\.me\/5583982091244\?text=/);assert.match(decodeURIComponent(order.href),/Pôr do sol 1.*ACV-0F8C2D/);
 }finally{dom.window.close();}
});
test('the section stays hidden without items or when it is turned off in the profile',{skip:!enabled},async()=>{
 const content=JSON.parse(read('conteudo.json'));let f=await megabio([],content);try{assert.equal(f.doc.querySelector('[data-bio-section="gallery"]').hidden,true,'empty');}finally{f.dom.window.close();}
 content.profile={...content.profile,sections:{...(content.profile?.sections||{}),gallery:{enabled:false}}};f=await megabio([item(1)],content);try{assert.equal(f.doc.querySelector('[data-bio-section="gallery"]').hidden,true,'disabled');}finally{f.dom.window.close();}
});
