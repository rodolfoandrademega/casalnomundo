const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const enabled=!!process.env.JSDOM_MODULE;
function fixture({allowed=true,failDelete=false,onMove}={}){
 const {JSDOM}=require(process.env.JSDOM_MODULE),dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../painel.html'),'utf8'),{runScripts:'outside-only',url:'https://example.com/admin'}),{window}=dom;
 window.structuredClone=structuredClone;window.document.body.classList.remove('auth-pending');window.document.getElementById('view-stay').classList.add('active');
 window.eval(fs.readFileSync(path.join(__dirname,'../profile-design.js'),'utf8'));
 window.eval(fs.readFileSync(path.join(__dirname,'../social-icons.js'),'utf8')); window.eval(fs.readFileSync(path.join(__dirname,'../contact-links.js'),'utf8'));window.eval(fs.readFileSync(path.join(__dirname,'../panel-records.js'),'utf8'));
 const data={stays:[{_id:'stay-one',title:'Hospedagem A',description:'Descrição',url:'https://example.com/a',image:''}],products:[{_id:'product-one',title:'Produto A',links:[{_id:'shop-one',label:'Loja A',url:'https://example.com/shop'}]}],destinations:[],highlights:[],socials:[]},trash=[],commits=[];
 const controller=window.CNM_RECORDS.create({main:window.document.querySelector('.main'),getData:()=>data,can:()=>allowed,isBusy:()=>false,notify(){},mediaField:()=>'',previewMedia(){},async onCommit(root,ref,item){commits.push({root,ref,item});if(ref)data[root]=data[root].map(row=>row._id===ref?item:row);else data[root].push(item);},onMove,async onDelete(root,item){if(failDelete)throw new Error('Falha segura');trash.push(structuredClone(item));data[root]=data[root].filter(row=>row._id!==item._id);}});
 controller.renderAll();return {dom,window,data,trash,commits,controller,node:id=>window.document.getElementById(id)};
}
test('lists open an isolated editor and commit an edit only when Save item is submitted',{skip:!enabled},async()=>{
 const {dom,window,data,node,commits}=fixture();try{
  assert.equal(window.document.querySelectorAll('#view-stay .record-row').length,1);assert.equal(window.document.querySelectorAll('#view-stay input[data-path]').length,0);
  window.document.querySelector('[data-record-edit="stays"]').click();assert(node('record-dialog').hasAttribute('open'));
  const title=node('record-title');title.value='Nome atualizado';title.dispatchEvent(new window.Event('input',{bubbles:true}));assert.equal(data.stays[0].title,'Hospedagem A');
  node('record-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.equal(data.stays[0].title,'Nome atualizado');assert.equal(commits.length,1);assert(!node('record-dialog').hasAttribute('open'));
 }finally{dom.window.close();}
});
test('canceling an edited draft asks before discarding and does not modify the list',{skip:!enabled},()=>{
 const {dom,window,data,node}=fixture();try{
  window.document.querySelector('[data-record-edit="stays"]').click();node('record-title').value='Rascunho';node('record-title').dispatchEvent(new window.Event('input',{bubbles:true}));
  node('record-dialog').querySelector('[data-close-record]').click();assert.equal(node('record-dialog').querySelector('.discard-confirm').hidden,false);
  node('record-dialog').querySelector('[data-discard-record]').click();assert.equal(data.stays[0].title,'Hospedagem A');
 }finally{dom.window.close();}
});
test('delete requires confirmation, preserves the item on failure and archives on success',{skip:!enabled},async()=>{
 for(const failDelete of [true,false]){
  const {dom,window,data,node,trash}=fixture({failDelete});try{
   window.document.querySelector('[data-record-delete="stays"]').click();assert.equal(data.stays.length,1);assert(node('delete-record-dialog').hasAttribute('open'));
   node('delete-record-dialog').querySelector('[data-confirm-delete]').click();await new Promise(setImmediate);
   assert.equal(data.stays.length,failDelete?1:0);assert.equal(trash.length,failDelete?0:1);
   if(failDelete)assert.match(node('delete-record-dialog').textContent,/Falha segura/);
  }finally{dom.window.close();}
 }
});
test('search filters safely and section permissions prevent opening unauthorized editors',{skip:!enabled},()=>{
 const {dom,window,node}=fixture();try{const input=window.document.querySelector('[data-record-search="stays"]');input.value='inexistente';input.dispatchEvent(new window.Event('input',{bubbles:true}));assert.equal(window.document.querySelectorAll('#view-stay .record-row').length,0);}finally{dom.window.close();}
 const restricted=fixture({allowed:false});try{restricted.window.document.querySelector('[data-record-edit="stays"]').click();assert(!restricted.node('record-dialog').hasAttribute('open'));}finally{restricted.dom.window.close();}
});
test('shop deletion remains a draft until the parent product is saved',{skip:!enabled},async()=>{
 const {dom,window,data,node}=fixture();try{
  window.document.querySelector('[data-record-edit="products"]').click();node('record-dialog').querySelector('[data-record-remove-shop]').click();assert.equal(data.products[0].links.length,1);
  node('record-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);assert.equal(data.products[0].links.length,0);
 }finally{dom.window.close();}
});

test('highlight appearance edits the whole card in an isolated draft without adding an inner button',{skip:!enabled},async()=>{
 const {dom,window,data,node,controller,commits}=fixture();try{
  data.highlights=[{_id:'h1',title:'Oferta A',url:'https://example.com/a',image:'https://example.com/photo.jpg'},{_id:'h2',title:'Oferta B',url:'https://example.com/b',card:{customColors:true,background:'#112233',animation:'pulse'}}];controller.render('highlights');
  window.document.querySelector('[data-record-edit="highlights"]').click();
  const edit=(key,value)=>{const input=window.document.querySelector('[data-record-card="'+key+'"]');if(input.type==='checkbox')input.checked=value;else input.value=value;input.dispatchEvent(new window.Event('input',{bubbles:true}));};
  edit('background','#336699');assert.equal(window.document.querySelector('[data-record-card="customColors"]').checked,true);edit('text','#ffffff');edit('animation','shine');
  const card=node('highlight-card-preview');assert.equal(card.dataset.cardEffect,'shine');assert.equal(card.style.getPropertyValue('--highlight-card-bg'),'#336699');assert(card.querySelector('img'));assert.equal(card.querySelector('button'),null);assert.equal(card.querySelector('.highlight-cta'),null);assert.equal(data.highlights[0].card,undefined);
  node('record-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.equal(commits.length,1);assert.equal(data.highlights[0].card.background,'#336699');assert.equal(data.highlights[0].card.animation,'shine');assert.equal(data.highlights[1].card.background,'#112233');assert.equal(data.highlights[1].card.animation,'pulse');
  window.document.querySelector('[data-record-edit="highlights"]').click();window.document.querySelector('[data-reset-card]').click();assert.equal(node('highlight-card-preview').dataset.cardEffect,'none');assert.equal(data.highlights[0].card.animation,'shine');
 }finally{dom.window.close();}
});

test('visibility toggles preserve records and do not send items to trash',{skip:!enabled},async()=>{
 const f=fixture();try{const id=f.data.stays[0]._id;f.window.document.querySelector('[data-record-toggle="stays"]').click();await new Promise(setImmediate);assert.equal(f.data.stays.length,1);assert.equal(f.data.stays[0].active,false);assert.equal(f.data.stays[0]._id,id);assert.equal(f.trash.length,0);assert.equal(f.commits.length,1);assert.match(f.window.document.querySelector('#view-stay .record-visibility').textContent,/Oculto/);f.window.document.querySelector('[data-record-toggle="stays"]').click();await new Promise(setImmediate);assert.equal(f.data.stays[0].active,true);assert.equal(f.data.stays[0].title,'Hospedagem A');}finally{f.dom.window.close();}
 const denied=fixture({allowed:false});try{denied.window.document.querySelector('[data-record-toggle="stays"]').click();await new Promise(setImmediate);assert.equal(denied.commits.length,0);}finally{denied.dom.window.close();}
});
test('item and shop visibility remain isolated drafts until the parent is saved',{skip:!enabled},async()=>{
 const f=fixture();try{f.window.document.querySelector('[data-record-edit="products"]').click();const product=f.node('record-dialog').querySelector('[data-record-active]'),shop=f.node('record-dialog').querySelector('[data-shop-key="active"]');for(const field of [product,shop]){field.checked=false;field.dispatchEvent(new f.window.Event('input',{bubbles:true}));}assert.equal(f.data.products[0].active,undefined);assert.equal(f.data.products[0].links[0].active,undefined);f.node('record-form').dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);assert.equal(f.data.products[0].active,false);assert.equal(f.data.products[0].links[0].active,false);assert.equal(f.data.products[0].links.length,1);assert.equal(f.trash.length,0);}finally{f.dom.window.close();}
});

test('WhatsApp-only records save, reject missing numbers and preserve the alternate external link',{skip:!enabled},async()=>{
 const f=fixture();try{
  f.window.document.querySelector('[data-record-edit="stays"]').click();
  const edit=(key,value)=>{const input=f.node('record-dialog').querySelector(`[data-record-field="${key}"]`);input.value=value;input.dispatchEvent(new f.window.Event('input',{bubbles:true}));};
  edit('linkType','whatsapp');edit('url','');
  f.node('record-form').dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);assert.equal(f.commits.length,0);
  edit('phone','+55 (83) 98209-1244');
  f.node('record-form').dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.equal(f.data.stays[0].linkType,'whatsapp');assert.equal(f.data.stays[0].phone,'+55 (83) 98209-1244');assert.equal(f.data.stays[0].url,'');
  f.window.document.querySelector('[data-record-edit="stays"]').click();edit('url','https://example.com/booking');edit('linkType','link');
  f.node('record-form').dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.equal(f.data.stays[0].phone,'+55 (83) 98209-1244');assert.equal(f.data.stays[0].url,'https://example.com/booking');
 }finally{f.dom.window.close();}
});

test('social icon selection previews, persists only on save and reopens with the selected icon',{skip:!enabled},async()=>{
 const f=fixture();try{
  f.data.socials=[{_id:'social-one',label:'Minha rede',url:'https://facebook.com/example'}];f.controller.render('socials');
  f.window.document.querySelector('[data-record-edit="socials"]').click();
  const select=f.node('record-icon');assert.equal(select.value,'auto');assert(f.node('record-dialog').querySelector('[data-social-icon="facebook"]'));
  select.value='instagram';select.dispatchEvent(new f.window.Event('input',{bubbles:true}));
  assert(f.node('record-dialog').querySelector('[data-social-icon="instagram"]'));assert.equal(f.data.socials[0].icon,undefined);
  f.node('record-form').dispatchEvent(new f.window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.equal(f.data.socials[0].icon,'instagram');assert(f.window.document.querySelector('#view-socials .record-thumb [data-social-icon="instagram"]'));
  f.window.document.querySelector('[data-record-edit="socials"]').click();assert.equal(f.node('record-icon').value,'instagram');
 }finally{f.dom.window.close();}
});
test('arrows move one item at a time, stop at the edges and disappear while searching or sorting by name',{skip:!enabled},async()=>{
 const moves=[];let data;const fx=fixture({async onMove(root,from,to){moves.push([root,from,to]);data[root].splice(to,0,...data[root].splice(from,1));}});data=fx.data;
 const {dom,window,controller,node}=fx,doc=window.document;try{
  assert.equal(doc.querySelectorAll('#view-stay [data-record-move]').length,0);
  data.stays.push({_id:'stay-two',title:'Hospedagem B'});controller.renderAll();
  const buttons=()=>[...doc.querySelectorAll('#view-stay [data-record-move]')];
  assert.deepEqual(buttons().map(button=>button.disabled),[true,false,false,true]);
  buttons()[1].click();await new Promise(setImmediate);
  assert.deepEqual(moves,[['stays',0,1]]);assert.deepEqual(data.stays.map(item=>item.title),['Hospedagem B','Hospedagem A']);
  assert.equal(doc.activeElement.getAttribute('aria-label'),'Mover Hospedagem A para antes');
  const sort=doc.querySelector('#view-stay [data-record-sort]');sort.value='name';sort.dispatchEvent(new window.Event('change',{bubbles:true}));
  assert.equal(buttons().length,0);
 }finally{dom.window.close();}
});
test('editor shows only the field that matches the button type and keeps the other value',{skip:!enabled},()=>{
 const {dom,window,node}=fixture();try{
  window.document.querySelector('[data-record-edit="stays"]').click();
  const body=node('record-dialog-body'),state=()=>Object.fromEntries([...body.querySelectorAll('[data-when]')].map(field=>[field.dataset.when,!field.hidden]));
  assert.deepEqual(state(),{whatsapp:false,link:true});
  const select=body.querySelector('[data-record-field="linkType"]');select.value='whatsapp';select.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.deepEqual(state(),{whatsapp:true,link:false});assert.equal(node('record-url').value,'https://example.com/a');
 }finally{dom.window.close();}
});
test('each section switches between cards and a compact list, remembered in this browser without touching the content',{skip:!enabled},async()=>{
 const {dom,window,data,commits}=fixture();try{
  const list=()=>window.document.querySelector('#view-stay [data-list="stays"]'),button=layout=>window.document.querySelector(`#view-stay [data-record-layout="${layout}"]`);
  assert.equal(list().dataset.layout,'cards');assert.equal(button('cards').getAttribute('aria-pressed'),'true');
  button('list').click();
  assert.equal(list().dataset.layout,'list');assert.equal(button('list').getAttribute('aria-pressed'),'true');assert.equal(window.document.activeElement,button('list'));
  assert.equal(window.document.querySelectorAll('#view-stay .record-row').length,1);
  assert.deepEqual(JSON.parse(window.localStorage.getItem('cnm.panelRecordLayout.v1')),{stays:'list'});
  const products=window.document.querySelector('[data-list="products"]');if(products)assert.equal(products.dataset.layout,'cards','other sections keep their own choice');
  assert.equal(window.document.querySelector('[data-record-layout-root="socials"]'),null,'social networks keep their compact rows');
  assert.equal(commits.length,0);assert.equal(data.stays.length,1);
  window.localStorage.setItem('cnm.panelRecordLayout.v1','not json');
 }finally{dom.window.close();}
 const second=fixture();try{assert.equal(second.window.document.querySelector('[data-list="stays"]').dataset.layout,'cards','invalid saved values fall back to cards');}finally{second.dom.window.close();}
});
