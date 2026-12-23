const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const contact=require('../contact-links.js'),analytics=require('../megabio-analytics.js');const enabled=!!process.env.JSDOM_MODULE;
test('stays resolve to Airbnb, direct booking with @casalhospeda, or another link, keeping old items working',()=>{
 assert.equal(contact.stayType({url:'https://www.airbnb.com.br/rooms/123'}),'airbnb','existing Airbnb links are recognised');
 assert.equal(contact.stayType({url:'https://booking.com/x'}),'link');assert.equal(contact.stayType({linkType:'whatsapp',phone:'+55 83 98209-1244'}),'link');
 assert.equal(contact.stayDestination({bookingType:'direct'}),'https://ig.me/m/casalhospeda');
 assert.equal(contact.stayDestination({bookingType:'direct',instagram:'https://instagram.com/Outra.Conta/'}),'https://ig.me/m/outra.conta');
 assert.match(contact.stayDestination({bookingType:'direct',directChannel:'whatsapp',phone:'+55 (83) 98209-1244',title:'Casa em Lucena'}),/^https:\/\/wa\.me\/5583982091244\?text=.*Casa%20em%20Lucena$/);
 assert.deepEqual(contact.stayLabels({bookingType:'direct'}),{type:'direct',badge:'Reserva com a gente',cta:'Reservar com @casalhospeda'});
 assert.deepEqual(contact.stayLabels({bookingType:'airbnb',url:'https://airbnb.com/rooms/1'}),{type:'airbnb',badge:'Airbnb',cta:'Ver no Airbnb'});
 assert.match(contact.stayError({bookingType:'airbnb',url:'https://booking.com/hotel'}),/Airbnb/);assert.equal(contact.stayError({bookingType:'airbnb',url:'https://abnb.me/abc'}),'');
 assert.match(contact.stayError({bookingType:'direct',directChannel:'whatsapp',phone:'12'}),/WhatsApp/);assert.match(contact.stayError({bookingType:'direct',instagram:'@ x y'}),/Instagram/);
 assert.equal(contact.stayError({bookingType:'direct',instagram:''}),'','empty handle falls back to @casalhospeda');
});
test('each direct stay keeps its own report key while legacy Airbnb stays keep their history',()=>{
 const stays=[{_id:'a',bookingType:'direct',title:'Casa A'},{_id:'b',bookingType:'direct',title:'Casa B'},{_id:'c',url:'https://www.airbnb.com.br/rooms/9',title:'Studio'}];
 const ids=analytics.catalog({stays}).map(item=>item.id);
 assert.equal(new Set(ids).size,3);
 assert.equal(analytics.catalog({stays:[stays[2]]})[0].id,analytics.promotionId('stay','https://www.airbnb.com.br/rooms/9'));
});
function page(){const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),{runScripts:'outside-only',url:'https://example.com/'}),w=dom.window;
 for(const file of ['profile-design.js','contact-links.js','megabio-analytics.js','promotion-observer.js','social-icons.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
 w.fetch=async()=>({ok:false});w.eval(fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'));return {dom,w};}
test('the MegaBio shows the booking badge and button for each kind of stay',{skip:!enabled},async()=>{
 const {dom,w}=page();try{await new Promise(setImmediate);
  w.CasalPage.render({stays:[{_id:'d',title:'Casa de Praia Lucena PB',bookingType:'direct',instagram:'@casalhospeda',image:''},{_id:'e',title:'Studio',url:'https://www.airbnb.com.br/rooms/1'},{_id:'f',title:'Hotel',url:'https://hotel.example/reserva'}]});
  const cards=[...w.document.querySelectorAll('#stays .stay')];assert.equal(cards.length,3);
  assert.equal(cards[0].getAttribute('href'),'https://ig.me/m/casalhospeda');assert.match(cards[0].textContent,/Reserva com a gente/);assert.match(cards[0].querySelector('.stay-cta').textContent,/Reservar com @casalhospeda/);assert(cards[0].classList.contains('stay--direct'));
  assert.match(cards[1].querySelector('.stay-badge').textContent,/Airbnb/);assert.match(cards[1].textContent,/Ver no Airbnb/);
  assert.equal(cards[2].querySelector('.stay-badge'),null);assert.equal(cards[2].getAttribute('href'),'https://hotel.example/reserva');
  assert.notEqual(cards[0].dataset.promotion,undefined);
 }finally{dom.window.close();}
});
function panel(data){const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../painel.html'),'utf8'),{runScripts:'outside-only',url:'https://example.com/admin'}),w=dom.window;
 w.structuredClone=structuredClone;w.document.body.classList.remove('auth-pending');w.document.getElementById('view-stay').classList.add('active');
 for(const file of ['profile-design.js','social-icons.js','contact-links.js','panel-records.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
 const commits=[];const controller=w.CNM_RECORDS.create({main:w.document.querySelector('.main'),getData:()=>data,can:()=>true,isBusy:()=>false,notify(){},mediaField:()=>'',previewMedia(){},async onCommit(root,ref,item){commits.push(item);if(ref)data[root]=data[root].map(row=>row._id===ref?item:row);else data[root].push(item);}});
 controller.renderAll();return {dom,w,commits};}
test('the panel offers Airbnb or direct booking, validates each, filters by type and shows the kind on every card',{skip:!enabled},async()=>{
 const data={stays:[{_id:'s1',title:'Studio',url:'https://www.airbnb.com.br/rooms/1'},{_id:'s2',title:'Casa Lucena',bookingType:'direct'}],products:[],destinations:[],highlights:[],socials:[]};
 const {dom,w,commits}=panel(data);try{
  const doc=w.document,chips=[...doc.querySelectorAll('#view-stay .record-chip')].map(chip=>chip.textContent);
  assert.deepEqual(chips,['Airbnb','Reserva · @casalhospeda']);
  const filter=doc.querySelector('[data-record-filter="stays"]');assert.match(filter.textContent,/Airbnb \(1\)/);assert.match(filter.textContent,/Reserva direta \(1\)/);
  filter.value='direct';filter.dispatchEvent(new w.Event('change',{bubbles:true}));
  assert.equal(doc.querySelectorAll('#view-stay .record-row').length,1);assert.match(doc.querySelector('#view-stay .record-row').textContent,/Casa Lucena/);
  doc.querySelector('[data-record-add="stays"]').click();
  const radio=value=>doc.querySelector(`[name="record-booking"][value="${value}"]`);
  assert(radio('direct').checked,'a new stay starts with the type being filtered');
  assert.equal(doc.querySelector('[data-booking="direct"]').hidden,false);assert.equal(doc.querySelector('[data-booking="airbnb"]').hidden,true);
  const title=doc.getElementById('record-title');title.value='Ecolodge Gravatá';title.dispatchEvent(new w.Event('input',{bubbles:true}));
  radio('airbnb').click();radio('airbnb').dispatchEvent(new w.Event('input',{bubbles:true}));
  assert.equal(doc.querySelector('[data-booking="airbnb"]').hidden,false);
  const url=doc.getElementById('record-airbnb-url');url.value='https://www.booking.com/hotel';url.dispatchEvent(new w.Event('input',{bubbles:true}));
  doc.querySelector('#record-dialog form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.match(doc.querySelector('.record-editor-message').textContent,/Airbnb/);assert.equal(commits.length,0);
  radio('direct').click();radio('direct').dispatchEvent(new w.Event('input',{bubbles:true}));
  doc.querySelector('#record-dialog form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.equal(commits.length,1);assert.equal(commits[0].bookingType,'direct');assert.equal(commits[0].instagram,'@casalhospeda');assert.equal(commits[0].directChannel,'instagram');
 }finally{dom.window.close();}
});
