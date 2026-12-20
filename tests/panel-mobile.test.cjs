const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const enabled=!!process.env.JSDOM_MODULE;
function fixture({mobile=true,pending=false}={}){
 const {JSDOM}=require(process.env.JSDOM_MODULE);
 const dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../painel.html'),'utf8'),{runScripts:'outside-only',url:'https://example.com/admin'});
 const {window}=dom;let onChange;
 const media={matches:mobile,addEventListener(event,callback){assert.equal(event,'change');onChange=callback;}};
 window.matchMedia=()=>media;window.scrollTo=()=>{};
 // jsdom does not apply media queries; expose the two mobile controls for focus tests.
 if(mobile){window.document.getElementById('mobile-header').style.display='flex';window.document.getElementById('mobile-menu-close').style.display='inline-flex';}
 if(!pending)window.document.body.classList.remove('auth-pending');
 window.eval(fs.readFileSync(path.join(__dirname,'../panel-mobile.js'),'utf8'));
 const node=id=>window.document.getElementById(id);
 return {dom,window,node,resize(matches){media.matches=matches;onChange();}};
}
test('mobile drawer blocks background interaction, closes with Escape and restores focus',{skip:!enabled},()=>{
 const {dom,window,node}=fixture();try{
  assert.equal(node('panel-sidebar').inert,true);assert.equal(node('data-actions').open,false);
  node('mobile-menu-toggle').click();
  assert.equal(node('panel-sidebar').inert,false);assert.equal(node('main-content').inert,true);
  assert.equal(node('mobile-menu-toggle').getAttribute('aria-expanded'),'true');
  assert.equal(window.document.activeElement,node('mobile-menu-close'));
  window.document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert(node('mobile-menu-backdrop').hidden);assert.equal(node('main-content').inert,false);
  assert.equal(window.document.activeElement,node('mobile-menu-toggle'));
 }finally{dom.window.close();}
});
test('the shared panel actions live in the sidebar and are available in the mobile menu',{skip:!enabled},()=>{
 const {dom,window,node}=fixture();try{
  assert.equal(window.document.querySelector('.workspace-bar'),null);
  assert.equal(node('main-content').querySelector('[data-install-app],.site-link,#logout-button'),null);
  node('logout-button').hidden=false;
  node('mobile-menu-toggle').click();
  const actions=node('panel-sidebar').querySelector('.sidebar-actions');
  assert.match(actions.querySelector('[data-install-app]').textContent,/Instalar app/);
  assert.match(actions.querySelector('a[href="/"]').textContent,/Visitar MegaBio/);
  assert.match(actions.querySelector('#logout-button:not([hidden])').textContent,/Sair/);
  const dialog=window.document.createElement('dialog');
  dialog.id='app-install-dialog';dialog.open=true;window.document.body.append(dialog);
  const escape=new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true});
  dialog.dispatchEvent(escape);
  assert.equal(escape.defaultPrevented,false);
  assert.equal(node('mobile-menu-toggle').getAttribute('aria-expanded'),'true');
 }finally{dom.window.close();}
});
test('section selection closes the menu and moves focus to the selected page',{skip:!enabled},()=>{
 const {dom,window,node}=fixture();try{
  node('mobile-menu-toggle').click();window.CNM_MOBILE.sectionChanged('Destinos');
  assert.equal(node('mobile-section-label').textContent,'Destinos');assert.equal(window.document.activeElement,node('page-title'));
  assert(!window.document.body.classList.contains('mobile-nav-open'));assert(node('mobile-menu-backdrop').hidden);
 }finally{dom.window.close();}
});
test('keyboard focus wraps within the drawer and excludes restricted menu options',{skip:!enabled},()=>{
 const {dom,window,node}=fixture();try{
  window.document.querySelector('[data-view="reports"]').hidden=true;
  node('mobile-menu-toggle').click();
  // The first item is Close; Users and permissions starts hidden by access control.
  const last=window.document.querySelector('[data-panel-theme-toggle]');last.focus();
  window.document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));
  assert.equal(window.document.activeElement,node('mobile-menu-close'));
  window.document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));
  assert.equal(window.document.activeElement,last);
 }finally{dom.window.close();}
});
test('resize restores desktop navigation and native JSON actions without a stuck overlay',{skip:!enabled},()=>{
 const {dom,window,node,resize}=fixture();try{
  node('mobile-menu-toggle').click();resize(false);
  assert.equal(node('panel-sidebar').inert,false);assert.equal(node('main-content').inert,false);assert.equal(node('mobile-header').inert,false);
  assert(!node('panel-sidebar').hasAttribute('aria-modal'));assert(node('mobile-menu-backdrop').hidden);assert.equal(node('data-actions').open,false);assert.equal(window.document.activeElement,window.document.querySelector('.menu button.active'));
  resize(true);assert.equal(node('panel-sidebar').inert,true);assert.equal(node('data-actions').open,false);
 }finally{dom.window.close();}
});
test('drawer stays closed on login and cannot open on desktop',{skip:!enabled},()=>{
 for(const options of [{pending:true},{mobile:false}]){
  const {dom,window,node}=fixture(options);try{node('mobile-menu-toggle').click();assert(!window.document.body.classList.contains('mobile-nav-open'));}finally{dom.window.close();}
 }
});
test('backdrop closes the drawer and JSON actions collapse after selection',{skip:!enabled},()=>{
 const {dom,node}=fixture();try{
  node('mobile-menu-toggle').click();node('mobile-menu-backdrop').click();assert(node('mobile-menu-backdrop').hidden);
  node('data-actions').open=true;node('export-button').click();assert.equal(node('data-actions').open,false);
 }finally{dom.window.close();}
});
async function panelSession(options){
 const result=fixture(),{window}=result;const analyticsReads=[];result.analyticsReads=analyticsReads;
 window.structuredClone=structuredClone;window.fetch=async()=>({ok:false});
 for(const file of ['social-icons.js','contact-links.js','defaults.js','permissions.js','image-upload.js','profile-design.js','megabio-analytics.js','website-model.js','premium-preview.js','premium-editor.js','website-tutorial.js','website-editor.js','panel-records.js','native-center.js','report-reset.js','panel-guide-content.js','panel-guide.js','panel-home.js','panel-command.js','panel-preview.js'])window.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
 delete window.CNM_DEFAULT_DATA.website; // Legacy editor fixtures intentionally start before the portal starter.
 window.CNM_USERS={mount:async()=>{}};
 if(options.mapError)window.L={map(){throw new Error('Map container is not measurable');}};
 window.CNM_SUPABASE_CLIENT={rpc:(name,args)=>({then(resolve){return Promise.resolve(options.rpc?options.rpc(name,args):{error:{code:'PGRST202'}}).then(resolve)}}),auth:{getSession:async()=>({data:{session:{user:{id:'test-id'}}}})},from(table){return {
  select(){return this},eq(){return this},order(){return this},lte(key,value){this.end=value;return this},gte(key,value){this.start=value;return this},async range(first,last){analyticsReads.push({first,last,start:this.start,end:this.end});return options.analyticsError?{error:{message:'unavailable'}}:{data:(options.events||[]).slice(first,last+1)}},async limit(){return {data:[]}},
  async maybeSingle(){return {data:table==='site_admins'?(options.native?{user_id:'test-id'}:null):table==='site_members'?{active:true,permissions:options.permissions||[]}:table==='site_content'?{payload:options.content||window.CNM_DEFAULT_DATA,updated_at:'2026-11-08T12:00:00Z'}:null};}
 }}};
 window.eval(fs.readFileSync(path.join(__dirname,'../panel-app.js'),'utf8'));
 await new Promise(setImmediate);return result;
}
test('restricted editor keeps only permitted mobile menu sections and cannot reveal JSON actions',{skip:!enabled},async()=>{
 const {dom,window,node,resize}=await panelSession({permissions:['profile']});try{
  assert(!window.document.body.classList.contains('auth-pending'));
  assert.equal(node('mobile-section-label').textContent,'Perfil e aparência');
  assert.equal(node('data-actions').hidden,true);assert.equal(node('save-toolbar').hidden,false);
  const buttons=[...window.document.querySelectorAll('.menu button')].filter(button=>!button.hidden&&!button.disabled);
  assert.deepEqual(buttons.map(button=>button.dataset.view),['profile']);
  resize(false);assert(node('data-actions').hidden);
  resize(true);node('mobile-menu-toggle').click();buttons[0].click();assert(node('mobile-menu-backdrop').hidden);
 }finally{dom.window.close();}
});
test('reports-only member has no save toolbar, while native access retains JSON actions',{skip:!enabled},async()=>{
 let session=await panelSession({permissions:['reports']});try{assert(session.node('save-toolbar').hidden);assert(session.node('data-actions').hidden);}finally{session.dom.window.close();}
 session=await panelSession({native:true});try{assert.equal(session.node('data-actions').hidden,false);assert.equal(session.node('save-toolbar').hidden,false);assert.equal(session.window.document.querySelector('[data-view="users"]').hidden,false);}finally{session.dom.window.close();}
});

test('dashboard paginates analytics beyond one thousand rows and applies the selected date range',{skip:!enabled},async()=>{
 const events=Array.from({length:1203},(_,index)=>({id:1203-index,kind:'visit',created_at:new Date().toISOString()}));
 const {dom,window,node,analyticsReads}=await panelSession({native:true,events});try{
  assert.equal(node('total-visits').textContent,'1.203');assert.equal(analyticsReads.length,3);
  assert.deepEqual(analyticsReads.map(read=>[read.first,read.last]),[[0,499],[500,999],[1000,1499]]);
  assert(analyticsReads.every(read=>read.start&&read.end));
  node('analytics-period').value='30';node('analytics-period').dispatchEvent(new window.Event('change'));await new Promise(setImmediate);
  assert.equal(analyticsReads.length,6);assert(analyticsReads[3].start<analyticsReads[0].start);
 }finally{dom.window.close();}
});
test('analytics error is shown as unavailable, not as a zero-result recommendation',{skip:!enabled},async()=>{
 const {dom,node}=await panelSession({native:true,analyticsError:true});try{
  assert.equal(node('total-visits').textContent,'—');assert.match(node('assistant-answer').textContent,/Não consegui/);
 }finally{dom.window.close();}
});

test('map failure never clears successful overview analytics or assistant data',{skip:!enabled},async()=>{
 const events=[{id:2,kind:'visit',created_at:new Date().toISOString()},{id:1,kind:'location',lat:-7.1,lon:-34.8,created_at:new Date().toISOString()}];
 const {dom,window,node}=await panelSession({native:true,events,mapError:true});try{
  assert.equal(node('total-visits').textContent,'1');assert(!node('assistant-answer').textContent.includes('Não consegui'));
  Object.defineProperty(node('heatmap'),'clientWidth',{value:300});Object.defineProperty(node('heatmap'),'clientHeight',{value:300});
  window.document.querySelector('[data-view="reports"]').click();await new Promise(setImmediate);
  assert.equal(node('total-visits').textContent,'1');assert.equal(node('report-visits').textContent,'1');
  assert.match(node('heatmap').textContent,/Mapa indisponível/);assert.match(node('location-list').textContent,/-7.1/);
 }finally{dom.window.close();}
});
test('overview never initializes Leaflet while the reports view is hidden',{skip:!enabled},async()=>{
 const {dom,node,window}=await panelSession({native:true,events:[{id:1,kind:'visit',created_at:new Date().toISOString()}]});try{
  let attempts=0;window.L={map(){attempts++;throw new Error('must not initialize a hidden map');}};
  node('refresh-overview').click();await new Promise(setImmediate);
  assert.equal(attempts,0);assert.equal(node('total-visits').textContent,'1');
 }finally{dom.window.close();}
});
test('map is created only for measurable reports and removed when leaving the tab',{skip:!enabled},async()=>{
 const events=[{id:1,kind:'visit',created_at:new Date().toISOString()}];
 const {dom,window,node}=await panelSession({native:true,events});try{
  let created=0,removed=0,resized=0;
  const instance={setView(){return this},invalidateSize(){resized++},remove(){removed++}};
  window.L={map(){created++;return instance},tileLayer:()=>({addTo(){}})};
  Object.defineProperty(node('heatmap'),'clientWidth',{value:300});Object.defineProperty(node('heatmap'),'clientHeight',{value:300});
  window.document.querySelector('[data-view="reports"]').click();await new Promise(setImmediate);
  assert.equal(created,1);assert.equal(resized,1);assert.equal(node('total-visits').textContent,'1');
  window.document.querySelector('[data-view="overview"]').click();assert.equal(removed,1);
  node('refresh-overview').click();await new Promise(setImmediate);assert.equal(created,1);assert.equal(node('total-visits').textContent,'1');
 }finally{dom.window.close();}
});

test('profile keeps browser title independent and restores only colors',{skip:!enabled},async()=>{
 const {dom,window,node}=await panelSession({native:true});try{
  window.document.querySelector('[data-view="profile"]').click();
  const title=node('field-profile.siteTitle'),name=node('field-profile.name');
  const initialTitle=title.value;
  name.value='Nome personalizado';name.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.equal(title.value,initialTitle);assert.equal(node('preview-tab-title').textContent,initialTitle);
  title.value='Título independente';title.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.equal(node('preview-name').textContent,'Nome personalizado');assert.equal(node('preview-tab-title').textContent,'Título independente');
  window.document.querySelector('[data-color-preset="night"]').click();assert.equal(node('color-background').value,'#172822');
  window.document.querySelector('[data-reset-colors]').click();assert.equal(node('color-background').value,'#ffffff');assert.equal(node('color-accent').value,'#f36b35');
  assert.equal(name.value,'Nome personalizado');assert.equal(title.value,'Título independente');
  const mode=window.document.querySelector('[name="cover-type"][value="video"]');mode.checked=true;mode.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.equal(window.document.querySelector('[data-video-field]').hidden,false);
  assert.equal(window.document.querySelector('[data-upload-path="profile.video"]').accept,'video/mp4,video/webm');
 }finally{dom.window.close();}
});

test('saving one list item preserves unrelated profile drafts and sends only that collection',{skip:!enabled},async()=>{
 const original=JSON.parse(fs.readFileSync(path.join(__dirname,'../conteudo.json'),'utf8'));
 original.stays[0]._id='11111111-1111-1111-1111-111111111111';const requests=[];
 const {dom,window,node}=await panelSession({native:true,content:original,rpc(name,args){
  if(name==='content_management_status')return {data:{version:1}};
  if(name==='record_site_access')return {data:null};
  if(name==='save_site_sections'){requests.push(args.patch);return {data:{payload:{...original,...args.patch},updated_at:'2026-11-08T13:00:00Z'}};}
  return {data:null};
 }});try{
  window.document.querySelector('[data-view="profile"]').click();node('field-profile.name').value='Rascunho do perfil';node('field-profile.name').dispatchEvent(new window.Event('input',{bubbles:true}));
  window.document.querySelector('[data-view="stay"]').click();window.document.querySelector('[data-record-edit="stays"]').click();node('record-title').value='Hospedagem atualizada';node('record-title').dispatchEvent(new window.Event('input',{bubbles:true}));
  node('record-form').dispatchEvent(new window.Event('submit',{bubbles:true,cancelable:true}));await new Promise(setImmediate);
  assert.equal(requests.length,1);assert.deepEqual(Object.keys(requests[0]),['stays']);assert.equal(requests[0].stays[0].title,'Hospedagem atualizada');
  assert.equal(node('field-profile.name').value,'Rascunho do perfil');assert.equal(node('save-status').textContent,'Alterações não salvas');
 }finally{dom.window.close();}
});

test('profile section switches save booleans and custom headings without removing collection items',{skip:!enabled},async()=>{
 const original=JSON.parse(fs.readFileSync(path.join(__dirname,'../conteudo.json'),'utf8')),patches=[];delete original.website;
 const {dom,window,node}=await panelSession({permissions:['profile'],content:original,rpc(name,args){
  if(name==='save_site_sections'){patches.push(args.patch);return {data:{payload:{...original,...args.patch},updated_at:'2026-11-09T12:00:00Z'}};}
  return {data:null};
 }});try{
  const toggle=window.document.querySelector('[data-path="profile.sections.stays.enabled"]');assert(toggle.checked);
  toggle.checked=false;toggle.dispatchEvent(new window.Event('input',{bubbles:true}));
  const title=node('section-title-destinations');title.value='Nossos roteiros';title.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert(!window.document.querySelector('.preview-section-list').textContent.includes('Onde ficar'));assert(window.document.querySelector('.preview-section-list').textContent.includes('Nossos roteiros'));
  node('save-button').click();await new Promise(setImmediate);
  assert.equal(patches.length,1);assert.deepEqual(Object.keys(patches[0]),['profile']);assert.equal(patches[0].profile.sections.stays.enabled,false);assert.equal(patches[0].profile.sections.destinations.title,'Nossos roteiros');
  assert.equal(window.document.querySelectorAll('[data-record-edit="stays"]').length,original.stays.length);assert.equal(window.document.querySelector('[data-path="profile.sections.stays.enabled"]').checked,false);
 }finally{dom.window.close();}
});

test('global button controls are removed while profile and highlight editors remain available',{skip:!enabled},async()=>{
 const {dom,window,node}=await panelSession({native:true});try{
  assert.equal(window.document.querySelector('[data-path^="profile.buttons."]'),null);assert.equal(window.document.querySelector('[data-reset-buttons]'),null);assert(!node('view-profile').textContent.includes('Botões e animações'));
  window.document.querySelector('[data-record-add="highlights"]').click();assert(node('highlight-card-preview'));assert(window.document.querySelector('[data-record-card="background"]'));
 }finally{dom.window.close();}
});

test('Site menu follows the Sites permission for native and delegated accounts',{skip:!enabled},async()=>{
 let f=await panelSession({permissions:['profile','users']});try{assert.equal(f.node('website-menu').hidden,false);assert.equal(f.node('website-menu').disabled,true);assert.match(f.node('website-menu').textContent,/Sem acesso/);f.node('website-menu').click();assert.notEqual(f.node('page-title').textContent,'Site');assert.equal(f.node('view-website').textContent,'');}finally{f.dom.window.close();}
 for(const options of [{native:true},{permissions:['profile','website']}]){f=await panelSession(options);try{assert.equal(f.node('website-menu').disabled,false);f.node('website-menu').click();assert.equal(f.node('page-title').textContent,'Site');f.window.document.querySelector('[data-website-create]').click();assert(f.node('website-preview'));assert(f.window.document.querySelector('[data-website-add-section]'));assert.equal(!!f.window.document.querySelector('[data-website-media]'),!!options.native);}finally{f.dom.window.close();}}
});
test('native site edits save only the website and preserve unrelated MegaBio drafts',{skip:!enabled},async()=>{
 const original=JSON.parse(fs.readFileSync(path.join(__dirname,'../conteudo.json'),'utf8')),patches=[];delete original.website;
 const f=await panelSession({native:true,content:original,rpc(name,args){if(name==='save_site_sections'){patches.push(args.patch);return {data:{payload:{...original,...args.patch},updated_at:'2026-11-10T15:00:00Z'}};}return {data:null};}});try{
  const input=f.node('field-profile.name');input.value='Rascunho MegaBio';input.dispatchEvent(new f.window.Event('input',{bubbles:true}));f.node('website-menu').click();f.window.document.querySelector('[data-website-create]').click();const title=f.window.document.querySelector('[data-website-path="heroTitle"]');title.value='Meu novo site';title.dispatchEvent(new f.window.Event('input',{bubbles:true}));f.window.document.querySelector('[data-website-save]').click();await new Promise(setImmediate);
  assert.equal(patches.length,1);assert.deepEqual(Object.keys(patches[0]),['website']);assert.equal(patches[0].website.heroTitle,'Meu novo site');assert.equal(patches[0].website.enabled,false);assert.equal(f.node('field-profile.name').value,'Rascunho MegaBio');assert.equal(f.node('save-status').textContent,'Alterações não salvas');
 }finally{f.dom.window.close();}
});

test('native builder adds and archives offers with section-specific image uploads and publication controls',{skip:!enabled},async()=>{
 const original=JSON.parse(fs.readFileSync(path.join(__dirname,'../conteudo.json'),'utf8')),patches=[];delete original.website;
 const f=await panelSession({native:true,content:original,rpc(name,args){if(name==='save_site_sections'){patches.push(args.patch);return {data:{payload:{...original,...args.patch},updated_at:'2026-11-10T16:00:00Z'}};}return {data:null};}});try{
  f.node('website-menu').click();f.window.document.querySelector('[data-website-create]').click();f.window.document.querySelector('[data-website-add-offer="0"]').click();
  const set=(path,value)=>{const input=f.window.document.querySelector('[data-website-path="'+path+'"]');if(input.type==='checkbox')input.checked=value;else input.value=value;input.dispatchEvent(new f.window.Event('input',{bubbles:true}));};
  set('sections.0.items.'+original.stays.length+'.title','Pousada nova');set('sections.0.items.'+original.stays.length+'.url','https://example.com/pousada');set('sections.0.items.'+original.stays.length+'.price','R$ 350');set('sections.0.items.'+original.stays.length+'.active',false);set('enabled',true);
  assert.equal(f.window.document.querySelector('[data-upload-path="website.sections.0.items.0.image"]').dataset.imageSection,'stay');assert.equal(f.window.document.querySelector('[data-upload-path="website.heroImage"]').dataset.imageSection,'profile');
  f.window.document.querySelector('[data-website-save]').click();await new Promise(setImmediate);assert.equal(patches[0].website.enabled,true);assert.equal(patches[0].website.sections[0].items[original.stays.length].title,'Pousada nova');assert.equal(patches[0].website.sections[0].items[original.stays.length].active,false);assert.equal(patches[0].website.sections[0].items[original.stays.length].price,'R$ 350');
 }finally{f.dom.window.close();}
});

test('native appearance controls preserve content on reset and interactive preview stores the current draft',{skip:!enabled},async()=>{
 const content=JSON.parse(fs.readFileSync(path.join(__dirname,'../conteudo.json'),'utf8'));content.website={enabled:false,heroTitle:'Título preservado',sections:[]};
 const f=await panelSession({native:true,content});try{
  f.node('website-menu').click();const q=selector=>f.window.document.querySelector(selector),set=(path,value)=>{const field=q('[data-website-path="'+path+'"]');field.value=value;field.dispatchEvent(new f.window.Event('input',{bubbles:true}));};
  assert.equal(q('[data-website-path="accent"]').value,'#ff6b2b');assert.equal(q('[data-website-path="sections.0.items.0.title"]').value,content.stays[0].title);
  set('background','#e0e0e0');set('heroLayout','split');set('typeface','editorial');
  const preview=q('[data-website-preview]');preview.dispatchEvent(new f.window.MouseEvent('click',{bubbles:true,cancelable:true}));let draft=JSON.parse(f.window.localStorage.getItem(f.window.CNM_WEBSITE.PREVIEW_KEY));assert.equal(draft.site.background,'#e0e0e0');assert.equal(draft.site.heroLayout,'split');assert.equal(draft.site.typeface,'editorial');assert.equal(draft.site.enabled,false);
  const items=JSON.stringify(draft.site.sections);q('[data-website-travel-preset]').click();assert.equal(q('[data-website-path="background"]').value,'#ffffff');assert.equal(q('[data-website-path="heroTitle"]').value,'Título preservado');
  q('[data-website-preview]').dispatchEvent(new f.window.MouseEvent('click',{bubbles:true,cancelable:true}));draft=JSON.parse(f.window.localStorage.getItem(f.window.CNM_WEBSITE.PREVIEW_KEY));assert.equal(JSON.stringify(draft.site.sections),items);assert.equal(draft.site.heroLayout,'panorama');
 }finally{f.dom.window.close();}
});

test('menu pages use one page heading while retaining filters and content actions',{skip:!enabled},async()=>{
 const f=await panelSession({native:true});try{
  const doc=f.window.document;
  for(const view of ['overview','profile','stay','destinations','products','highlights','socials','reports','website','trash','activity','media']){
   if(view==='media')f.node('website-menu').click();
   doc.querySelector(view==='media'?'[data-website-media]':'[data-view="'+view+'"]').click();await new Promise(setImmediate);
   assert(f.node('page-title').textContent.trim());assert(f.node('page-lead').textContent.trim());
   assert.equal(doc.querySelectorAll('#view-'+view+' > .view-title h2, #view-'+view+' > .collection-heading h2, #view-'+view+' > .website-toolbar h2, #view-'+view+' > .dashboard-heading h2').length,0,view);
  }
  assert.equal(doc.querySelector('.page-eyebrow'),null);assert.equal(doc.querySelector('#view-profile > .profile-title'),null);
  assert(f.node('analytics-period'));assert(f.node('refresh-overview'));assert(f.node('refresh-report'));assert(doc.querySelector('[data-record-add="stays"]'));assert(doc.querySelector('[data-record-search="stays"]'));assert(doc.querySelector('.collection-summary .collection-count'));
  f.window.eval(fs.readFileSync(path.join(__dirname,'../user-management.js'),'utf8'));await f.window.CNM_USERS.mount({client:f.window.CNM_SUPABASE_CLIENT,native:true,canCreate:true,container:f.node('view-users')});assert.equal(f.node('view-users').querySelector('h2'),null);assert(f.node('create-member-form'));
 }finally{f.dom.window.close();}
});

test('report reset controls are exclusive to connected native accounts and MegaBio has no install button',{skip:!enabled},async()=>{
 for(const native of [false,true]){const f=await panelSession({native,permissions:['reports']});try{assert.equal(f.window.document.querySelectorAll('[data-reset-reports]').length,2);for(const button of f.window.document.querySelectorAll('[data-reset-reports]'))assert.equal(button.hidden,!native);}finally{f.dom.window.close();}}
 const {JSDOM}=require(process.env.JSDOM_MODULE),d=new JSDOM(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'));try{assert.equal(d.window.document.querySelector('[data-install-app]'),null);}finally{d.window.close();}
});

test('Sites-only member edits, uploads and saves the website without MegaBio or private media privileges',{skip:!enabled},async()=>{
 const original=JSON.parse(fs.readFileSync(path.join(__dirname,'../conteudo.json'),'utf8')),patches=[],uploads=[];delete original.website;
 const f=await panelSession({permissions:['website'],content:original,rpc(name,args){if(name==='save_site_sections'){patches.push(args.patch);return {data:{payload:{...original,...args.patch},updated_at:'2026-11-24T18:00:00Z'}};}return {data:null};}});try{
  const q=selector=>f.window.document.querySelector(selector);
  assert.equal(f.node('page-title').textContent,'Site');assert.equal(f.node('save-button').hidden,false);
  assert.equal(f.node('import-button').hidden,true);assert.equal(f.node('export-button').hidden,true);
  q('[data-website-create]').click();assert.equal(q('[data-website-media]'),null);
  const title=q('[data-website-path="heroTitle"]');title.value='Site da equipe';title.dispatchEvent(new f.window.Event('input',{bubbles:true}));
  const image=q('[data-upload-path="website.heroImage"]');
  f.window.CNM_IMAGES.upload=async(file,options)=>{uploads.push(options);return 'https://example.com/team.png';};
  Object.defineProperty(image,'files',{value:[new f.window.File(['image'],'team.png',{type:'image/png'})]});
  image.dispatchEvent(new f.window.Event('change',{bubbles:true}));await new Promise(setImmediate);
  assert.equal(uploads.length,1);assert.equal(uploads[0].admin,true);assert.equal(uploads[0].storageSection,'website');assert.equal(uploads[0].section,'profile');
  q('[data-website-save]').click();await new Promise(setImmediate);
  assert.equal(patches.length,1);assert.deepEqual(Object.keys(patches[0]),['website']);
  assert.equal(patches[0].website.heroTitle,'Site da equipe');assert.equal(patches[0].website.heroImage,'https://example.com/team.png');
  assert.equal(f.node('field-profile.name').value,original.profile.name);
  assert.equal(f.node('save-status').textContent,'Tudo salvo');
 }finally{f.dom.window.close();}
});


test('Sites tutorial starts optionally in the panel and retains account progress when switching views',{skip:!enabled},async()=>{
 const {dom,window}=await panelSession({permissions:['profile','website']});try{
  window.document.querySelector('[data-view="website"]').click();
  assert(window.document.querySelector('[data-tutorial-action="dismiss"]'));
  window.document.querySelector('[data-tutorial-action="start"]').click();
  window.document.querySelector('[data-tutorial-action="next"]').click();
  assert.equal(JSON.parse(window.localStorage.getItem('cnm.websiteTutorial.v2.test-id')).step,1);
  window.document.querySelector('[data-view="profile"]').click();assert.equal(window.document.querySelector('[data-tutorial-action="return"]'),null);
  window.document.querySelector('[data-view="website"]').click();assert.equal(window.document.querySelector('[aria-current="step"]').dataset.tutorialStep,'1');
 }finally{dom.window.close();}
});


test('panel tutorial follows available sections, walks live fields, and pauses without saving',{skip:!enabled},async()=>{
 const {dom,window,node}=await panelSession({permissions:['profile','stay']});
 try{
  const host=node('panel-guide'),doc=window.document;
  assert(host.hidden);
  node('mobile-menu-toggle').click();
  node('panel-guide-toggle').click();
  assert(!host.hidden);
  assert.equal(node('mobile-menu-toggle').getAttribute('aria-expanded'),'false');
  assert.deepEqual([...host.querySelectorAll('option')].map(el=>el.value),['profile','stay']);
  host.querySelector('[data-guide-action="fields"]').click();
  assert.equal(doc.activeElement.id,'field-profile.name');
  assert.match(node('panel-guide-field-description').textContent,/Casal no Mundo/);
  doc.querySelector('[data-guide-action="field-next"]').click();
  assert.equal(doc.activeElement.id,'field-profile.siteTitle');
  assert.match(node('panel-guide-field-description').textContent,/120 caracteres/);
  host.querySelector('[data-guide-action="next"]').click();
  assert.match(host.querySelector('h2').textContent,/Escolha a capa/);
  host.querySelector('[data-guide-action="pause"]').click();
  assert(host.hidden);
  assert.equal(node('panel-guide-field-description'),null);
  node('panel-guide-toggle').click();
  assert.match(host.querySelector('h2').textContent,/Escolha a capa/);
  assert.equal(node('save-status').textContent,'Tudo salvo');
  assert.match(window.localStorage.getItem('cnm.panelGuide.v1.test-id'),/"profile":1/);

  const select=host.querySelector('select');select.value='stay';
  select.dispatchEvent(new window.Event('change',{bubbles:true}));
  assert.equal(node('page-title').textContent,'Hospedagens');
  host.querySelector('[data-guide-index="1"]').click();
  host.querySelector('[data-guide-action="locate"]').click();
  assert(node('record-dialog').open);
  node('record-dialog').querySelector('[data-guide-action="fields"]').click();
  assert.match(node('panel-guide-field-description').textContent,/preserva o cadastro/);
  node('record-title').focus();
  assert.match(node('panel-guide-field-description').textContent,/Obrigatório/);
  node('record-dialog').querySelector('[data-guide-action="record-review"]').click();
  assert.equal(doc.activeElement.type,'submit');
  node('record-dialog').querySelector('[data-close-record]').click();
  await new Promise(setImmediate);
  assert.equal(node('panel-guide-field-description'),null);
  assert.equal(node('save-status').textContent,'Tudo salvo');
 }finally{dom.window.close();}
});

test('report navigation separates Site and MegaBio and reuses a shared request for the period',{skip:!enabled},async()=>{
 const at=new Date().toISOString();
 const events=[
  {id:5,kind:'visit',link_id:'site:visit:destinos',label:'Destinos',created_at:at},
  {id:4,kind:'click',link_id:'site:old-offer',label:'Site · Reserva antiga',created_at:at},
  {id:3,kind:'visit',link_id:'page',label:'Página',created_at:at},
  {id:2,kind:'visit',link_id:'page',label:'Página',created_at:at},
  {id:1,kind:'click',link_id:'highlight_0',label:'Campanha Bio',created_at:at}
 ];
 const {dom,window,node,analyticsReads}=await panelSession({permissions:['reports'],events});
 try{
  const doc=window.document;
  assert.equal(doc.querySelector('[data-menu-group="reports"]').hidden,false);
  assert.equal(doc.querySelector('[data-menu-group="megabio"]').hidden,true);
  const totals=id=>[...node(id).querySelectorAll('dd')].map(el=>el.textContent);
  assert.deepEqual(['total-visits','total-clicks','total-promo-views','total-site-visits'].map(id=>node(id).textContent),['2','1','0','1']);
  assert.equal(node('total-site-note').textContent,'1 clique nos botões do Site');
  doc.querySelector('[data-view="reports-general"]').click();
  await new Promise(setImmediate);
  assert.deepEqual(totals('general-channels'),['2','1','0','1','1']);
  doc.querySelector('#general-channels [data-jump="reports-site"]').click();
  await new Promise(setImmediate);
  assert.equal(node('page-title').textContent,'Relatório do Site');
  assert.match(node('site-page-table').textContent,/Destinos/);
  assert.match(node('site-click-table').textContent,/Reserva antiga/);
  assert.doesNotMatch(node('site-click-table').textContent,/Campanha Bio/);
  assert.match(node('click-table').textContent,/Campanha Bio/);
  assert.doesNotMatch(node('click-table').textContent,/Reserva antiga/);
  assert.equal(analyticsReads.length,1);
  const period=node('view-reports-site').querySelector('[data-report-period]');
  period.value='30';period.dispatchEvent(new window.Event('change'));
  await new Promise(setImmediate);
  assert.equal(analyticsReads.length,2);
  assert.equal(node('analytics-period').value,'30');
  assert([...doc.querySelectorAll('[data-report-period]')].every(select=>select.value==='30'));
 }finally{dom.window.close();}
});

test('Site submenus focus the corresponding editor area and preserve its draft',{skip:!enabled},async()=>{
 const {dom,window,node}=await panelSession({permissions:['website','profile']});
 try{
  const doc=window.document;
  node('website-menu').click();
  doc.querySelector('[data-website-create]').click();
  const field=doc.querySelector('[data-website-path="heroTitle"]');
  field.value='Rascunho da capa';
  field.dispatchEvent(new window.Event('input',{bubbles:true}));
  doc.querySelector('[data-site-panel="hero"]').click();
  assert.equal(node('page-title').textContent,'Capa e apresentação');
  assert.deepEqual([...doc.querySelectorAll('[data-tutorial-panel]:not([hidden])')].map(el=>el.dataset.tutorialPanel),['hero']);
  doc.querySelector('[data-site-panel="contact"]').click();
  assert.equal(node('page-title').textContent,'Sobre e contato');
  assert.equal(field.value,'Rascunho da capa');
  assert(field.isConnected);
  assert(doc.querySelector('[data-view="media"]').hidden);
  assert(doc.querySelector('[data-menu-group="reports"]').hidden);
  assert.equal(doc.querySelector('.sidebar-actions a[href="/site"]').textContent.trim(),'Visitar Site');
 }finally{dom.window.close();}
});

test('quick search opens only permitted screens and items, and the address keeps the current screen',{skip:!enabled},async()=>{
 const {dom,window,node}=await panelSession({permissions:['destinations']});try{
  const doc=window.document,press=(target,key,extra={})=>target.dispatchEvent(new window.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...extra}));
  assert.equal(window.location.hash,'#destinations');
  press(doc,'k',{ctrlKey:true});assert(doc.querySelector('.command-dialog').open);
  const options=()=>[...doc.querySelectorAll('#command-list [role=option]')].map(el=>el.textContent);
  assert(options().length);assert(options().every(text=>/destino/i.test(text)),options().join('|'));
  const input=node('command-input');input.value='adicionar';input.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert.equal(options().length,1);press(input,'Enter');
  assert(!doc.querySelector('.command-dialog').open);assert(node('record-dialog').open);
 }finally{dom.window.close();}
});
test('quick search stays closed on the login screen',{skip:!enabled},async()=>{
 const {dom,window}=await panelSession({permissions:[]});try{
  window.document.body.classList.add('auth-pending');
  window.document.dispatchEvent(new window.KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}));
  assert(!window.document.querySelector('.command-dialog').open);
 }finally{dom.window.close();}
});
test('unsaved edits mark the page and ask before leaving',{skip:!enabled},async()=>{
 const {dom,window,node}=await panelSession({permissions:['profile']});try{
  const leave=()=>{const event=new window.Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;};
  assert.equal(leave(),false);
  const field=node('view-profile').querySelector('input[type=text],input:not([type])');field.value='Outro nome';field.dispatchEvent(new window.Event('input',{bubbles:true}));
  assert(window.document.body.classList.contains('has-unsaved'));assert.equal(node('save-status').textContent,'Alterações não salvas');assert.equal(leave(),true);
 }finally{dom.window.close();}
});
test('JSON file input never shows as a raw control',{skip:!enabled},async()=>{
 const {dom,node}=await panelSession({native:true});try{assert.equal(node('import-file').hidden,true);}finally{dom.window.close();}
});
