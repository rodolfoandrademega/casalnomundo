const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const enabled=!!process.env.JSDOM_MODULE;const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const tracking=/ data-(track|label|promotion|pick|ref)="[^"]*"/g;
test('panel preview draws the same MegaBio that visitors see',{skip:!enabled},async()=>{
 const {JSDOM}=require(process.env.JSDOM_MODULE);
 const dom=new JSDOM(read('index.html'),{runScripts:'outside-only',url:'https://example.com/'}),{window}=dom;
 try{
  for(const file of ['defaults.js','contact-links.js','social-icons.js','profile-design.js','megabio-analytics.js','promotion-observer.js'])window.eval(read(file));
  window.fetch=async()=>({ok:false});window.eval(read('app.js'));window.eval(read('panel-preview.js'));
  const data=structuredClone(window.CNM_DEFAULT_DATA);
  data.stays.push({title:'<b>Nova</b>',active:true,linkType:'whatsapp',phone:'83982091244',facts:['Vista']},{title:'Oculta',active:false});
  data.highlights=[{_id:'h',title:'Campanha',url:'https://example.com/a',card:{customColors:true,background:'#123456',text:'#ffffff'}}];
  data.contact={label:'Fale conosco',url:'https://example.com/contato'};
  window.CasalPage.render(data);
  const preview=new JSDOM(window.CNM_PREVIEW.shell('https://example.com',{single:false,pickable:true})).window.document;
  window.CNM_PREVIEW.paint(preview,data,{profileTools:window.CNM_PROFILE,contact:window.CNM_CONTACT,icons:window.CNM_SOCIAL_ICONS,mediaUrl:window.CNM_PROFILE.mediaUrl});
  for(const id of ['identity','hero','stays','destination-grid','highlights','products','socials','contact','bio-navigation'])
   assert.equal(preview.getElementById(id).innerHTML.replace(tracking,''),window.document.getElementById(id).innerHTML.replace(tracking,''),id);
  assert.deepEqual([...preview.querySelectorAll('[data-bio-section]')].map(node=>[node.dataset.bioSection,node.hidden,node.querySelector('h2').textContent]),[...window.document.querySelectorAll('[data-bio-section]')].map(node=>[node.dataset.bioSection,node.hidden,node.querySelector('h2').textContent]));
  assert.equal(preview.querySelector('script'),null);
  assert.equal(preview.querySelector('#highlights>*').dataset.ref,'h');
 }finally{dom.window.close();}
});
test('item clicks add up every store link and stay empty without a measurable link',()=>{
 const api=require('../megabio-analytics.js'),a=api.promotionId('products','https://a.test/'),b=api.promotionId('products','https://b.test/');
 const report={totalVisits:40,totalClicks:10,clicks:[{id:a,count:3},{id:b,count:4},{id:'outro',count:9}],promotionViews:[{id:a,count:12}]};
 assert.deepEqual(api.itemStats(report,'products',['https://a.test/','https://b.test/','']),{clicks:7,views:12});
 assert.equal(api.itemStats(report,'products',['']),null);
 assert.equal(api.headline(report).title,'25 cliques a cada 100 visitas');
 assert.match(api.headline({totalVisits:5}).title,/nenhum clique/);
 assert.match(api.headline({}).title,/Ainda não há visitas/);
});
