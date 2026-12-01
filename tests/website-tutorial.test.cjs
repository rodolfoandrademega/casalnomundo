const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const enabled=!!process.env.JSDOM_MODULE;

function fixture({saved,legacy,blockedStorage=false,empty=false,complete=false}={}) {
  const {JSDOM}=require(process.env.JSDOM_MODULE);
  const dom=new JSDOM('<main id="editor"></main>',{runScripts:'outside-only',url:'https://example.com/admin'}),w=dom.window;
  w.matchMedia=()=>({matches:true});w.structuredClone=structuredClone;
  for(const file of ['contact-links.js','website-model.js','website-tutorial.js','website-editor.js'])w.eval(fs.readFileSync(path.join(__dirname,'..',file),'utf8'));
  let scope='member-a',allowed=true,saves=0,changes=0,busy=false;
  const base={...w.CNM_WEBSITE.create({name:'Marca'}),designVersion:2,siteTitle:'',tagline:'',sections:[{id:'a',type:'stays',title:'Pousadas',enabled:true,items:[{id:'offer',active:true,demo:true,title:'Exemplo',url:'https://example.com'}]},{id:'b',type:'destinations',title:'Destinos',enabled:true,items:[]}]};
  if(complete)Object.assign(base,{siteTitle:'Marca',tagline:'Viagens pelo Nordeste',heroTitle:'Uma viagem',heroDescription:'Descubra o litoral',heroImage:'/cover.jpg',about:'Nossa história',contactUrl:'https://example.com/contact',sections:[{id:'a',type:'stays',title:'Pousadas',enabled:true,items:[{id:'real',title:'Pousada',location:'Recife',description:'Perto do mar',image:'/pousada.jpg',url:'https://example.com/pousada',active:true}]}]});
  const data={profile:{name:'Marca'},website:empty?null:base};
  if(saved)w.localStorage.setItem('cnm.websiteTutorial.v2.member-a',JSON.stringify(saved));
  if(legacy)w.localStorage.setItem('cnm.websiteTutorial.v1.member-a',JSON.stringify(legacy));
  if(blockedStorage)Object.defineProperty(w,'localStorage',{get(){throw Error('blocked');}});
  const container=w.document.getElementById('editor');
  const editor=w.CNM_WEBSITE_EDITOR.create({container,getData:()=>data,canEdit:()=>allowed,getTutorialScope:()=>scope,onChange:site=>{changes++;data.website=site;},onSave:async()=>{saves++;editor.render();return true;},mediaField:(p,v)=>`<div class="field image-editor" data-image-editor="${p}"><input data-path="${p}" value="${v}"></div>`,isBusy:()=>busy,notify:()=>{}});
  editor.render();
  return {dom,w,container,data,editor,click(action){const node=container.querySelector(`[data-tutorial-action="${action}"]`);assert(node,action);node.click();},step(n){container.querySelector(`[data-tutorial-step="${n}"]`).click();},change(p,value){const input=container.querySelector(`[data-website-path="${p}"]`);input.value=value;input.dispatchEvent(new w.Event('input',{bubbles:true}));return input;},manual(index){const input=container.querySelector(`[data-tutorial-preview-check="${index}"]`);input.checked=true;input.dispatchEvent(new w.Event('change',{bubbles:true}));},get saves(){return saves;},get changes(){return changes;},scope(value){scope=value;},busy(value){busy=value;},revoke(){allowed=false;editor.render();}};
}

test('guide is optional and contains original fields; opening, navigating and pausing never mutate content',{skip:!enabled},()=>{
  const f=fixture();try {
    const before=JSON.stringify(f.data);assert.match(f.container.textContent,/configuração bem feita/);
    f.click('dismiss');f.editor.render();assert(!f.container.querySelector('[data-tutorial-action="dismiss"]'));
    const original=f.container.querySelector('[data-website-path="name"]');f.click('start');
    assert(f.container.classList.contains('website-guided'));assert.equal(f.container.querySelector('[data-tutorial-fields] [data-website-path="name"]'),original);
    f.click('next');f.click('pause');assert(!f.container.classList.contains('website-guided'));
    assert.equal(f.container.querySelector('.website-layout [data-website-path="name"]'),original);
    f.click('start');assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'1');
    assert.equal(JSON.stringify(f.data),before);assert.equal(f.saves,0);assert.equal(f.changes,0);
  }finally{f.dom.window.close();}
});

test('appearance fields restore in the original order without duplicates or lost values',{skip:!enabled},()=>{
  const f=fixture();try {
    const order=()=>[...f.container.querySelectorAll('[data-tutorial-panel="identity"] .fields [data-website-path]')].map(node=>node.dataset.websitePath);
    const before=order();f.click('start');
    assert(f.container.querySelector('[data-tutorial-appearance] [data-website-path="accent"]'));
    f.change('accent','#334455');f.change('name','Nova marca');f.click('pause');
    assert.deepEqual(order(),before);assert.equal(f.data.website.accent,'#334455');
    assert.equal(f.container.querySelectorAll('[data-website-path="accent"]').length,1);
    f.click('start');f.editor.render();assert.equal(f.container.querySelector('[data-website-path="name"]').value,'Nova marca');
    assert.equal(f.container.querySelectorAll('[data-website-path="accent"]').length,1);
  }finally{f.dom.window.close();}
});

test('field completion is detected and regresses when required data is removed without losing typing focus',{skip:!enabled},()=>{
  const f=fixture();try {
    f.click('start');const baseline=f.container.querySelector('progress').value;
    f.change('siteTitle','Marca');const input=f.change('tagline','Descubra o Nordeste');input.focus();
    assert.equal(f.container.querySelector('progress').value,baseline+1);
    assert.match(f.container.querySelector('[data-tutorial-step="0"]').textContent,/Dados preenchidos/);
    f.change('tagline','');assert.equal(f.w.document.activeElement,input);assert.equal(f.container.querySelector('progress').value,baseline);
    f.click('next');assert.equal(f.container.querySelector('progress').value,baseline);assert.equal(f.saves,0);
  }finally{f.dom.window.close();}
});

test('offer category selection works with add, edit, rerender and switching back to the full editor',{skip:!enabled},()=>{
  const f=fixture();try {
    f.click('start');f.step(4);f.click('fields');
    assert(f.container.querySelector('[data-website-offer]').open);assert.equal(f.w.document.activeElement.dataset.websitePath,'sections.0.items.0.title');
    const select=f.container.querySelector('[data-tutorial-category]');select.value='1';select.dispatchEvent(new f.w.Event('change',{bubbles:true}));
    assert(f.container.querySelectorAll('[data-tutorial-fields] .website-section')[0].hasAttribute('data-tutorial-filtered'));
    f.container.querySelector('[data-tutorial-fields] .website-section:not([data-tutorial-filtered]) [data-website-add-offer]').click();
    assert.equal(f.data.website.sections[1].items.length,1);assert.equal(f.container.querySelector('[data-tutorial-category]').value,'1');
    f.change('sections.1.items.0.title','Praia real');f.click('pause');
    assert.equal(f.container.querySelectorAll('[data-tutorial-filtered]').length,0);assert.equal(f.data.website.sections[1].items[0].title,'Praia real');
  }finally{f.dom.window.close();}
});

test('manual preview confirmations persist and are invalidated after content changes',{skip:!enabled},()=>{
  const f=fixture({complete:true});try {
    f.click('start');assert.equal(f.container.querySelector('progress').value,5);f.step(5);
    for(let i=0;i<3;i++)f.manual(i);
    assert.equal(f.container.querySelector('progress').value,6);
    f.step(6);const checkbox=f.container.querySelector('[data-tutorial-final-check]');checkbox.checked=true;checkbox.dispatchEvent(new f.w.Event('change',{bubbles:true}));
    assert.equal(f.container.querySelector('progress').value,7);
    f.step(0);f.change('name','Outra marca');assert.equal(f.container.querySelector('progress').value,5);
    f.step(5);assert([...f.container.querySelectorAll('[data-tutorial-preview-check]')].every(input=>!input.checked));
    assert.equal(f.saves,0);
  }finally{f.dom.window.close();}
});

test('review points to actionable stages and tutorial completion never saves or publishes',{skip:!enabled},()=>{
  const f=fixture();try {
    f.click('start');f.step(6);assert.match(f.container.querySelector('[data-tutorial-review]').textContent,/indicação de exemplo/);
    f.container.querySelector('[data-tutorial-jump="2"]').click();
    assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'2');
    const contact=f.container.querySelector('[data-website-path="contactUrl"]');contact.focus();f.change('contactUrl','https://wa.me/5583982091244');assert.equal(f.w.document.activeElement,contact);
    f.change('about','Nossa história');f.step(6);assert(!f.container.querySelector('[data-tutorial-jump="2"]'));
    f.click('next');assert.match(f.container.textContent,/Orientação encerrada/);assert.equal(f.data.website.enabled,false);assert.equal(f.saves,0);
    f.click('start');assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'0');
  }finally{f.dom.window.close();}
});

test('guide keeps the actual preview and delegates save only to the existing explicit save action',{skip:!enabled},async()=>{
  const f=fixture();try {
    f.click('start');const preview=f.container.querySelector('#website-preview');f.step(5);assert.equal(f.container.querySelector('[data-tutorial-fields] #website-preview'),preview);
    f.click('pause');assert.equal(f.container.querySelector('.website-layout #website-preview'),preview);
    f.click('start');f.step(6);f.container.querySelector('[data-tutorial-fields] [data-website-path="enabled"]').checked=true;
    f.container.querySelector('[data-website-save]').click();await new Promise(setImmediate);assert.equal(f.saves,1);
    assert(!f.container.querySelector('[data-tutorial-fields] .wt-primary')?.disabled);assert(f.container.classList.contains('website-guided'));
  }finally{f.dom.window.close();}
});

test('progress is isolated by account and resumes after remount; revoked access clears the guide',{skip:!enabled},()=>{
  const f=fixture();try {
    f.click('start');f.click('next');f.editor.clear();assert.equal(f.container.childElementCount,0);f.editor.render();
    assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'1');
    f.scope('member-b');f.editor.render();assert(f.container.querySelector('[data-tutorial-action="dismiss"]'));
    f.scope('member-a');f.editor.render();assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'1');
    const saved=JSON.parse(f.w.localStorage.getItem('cnm.websiteTutorial.v2.member-a'));assert.equal(saved.step,1);
    const reload=fixture({saved});try{assert.equal(reload.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'1');}finally{reload.dom.window.close();}
    f.revoke();assert.equal(f.container.childElementCount,0);assert(!f.container.classList.contains('website-guided'));
  }finally{f.dom.window.close();}
});

test('legacy manual progress migrates without treating self-reported completion as detected field completion',{skip:!enabled},()=>{
  const f=fixture({legacy:{mode:'paused',step:4,done:[0,1,2,3]}});try {
    f.click('start');assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'4');
    assert.equal(f.container.querySelector('[data-tutorial-step="0"] small').textContent,'A preencher');
    assert(f.w.localStorage.getItem('cnm.websiteTutorial.v2.member-a'));
  }finally{f.dom.window.close();}
});

test('blocked storage and corrupted saved values do not prevent using the guide',{skip:!enabled},()=>{
  for(const options of [{blockedStorage:true},{saved:{mode:'active',step:999,preview:[null,2,2,'0',-1],category:999}}]){
    const f=fixture(options);try {
      if(options.blockedStorage){f.click('start');f.click('next');assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'1');}
      else {assert.equal(f.container.querySelector('[aria-current="step"]').dataset.tutorialStep,'6');f.step(4);assert.equal(f.container.querySelectorAll('.website-section:not([data-tutorial-filtered])').length,1);}
    }finally{f.dom.window.close();}
  }
});

test('empty sites retain the choice, can create a site inside the guide and styles parse',{skip:!enabled},()=>{
  const f=fixture({empty:true});try{
    f.click('start');f.click('fields');assert(f.w.document.activeElement.hasAttribute('data-website-create'));
    f.container.querySelector('[data-website-create]').click();f.click('fields');assert.equal(f.w.document.activeElement.dataset.websitePath,'name');
    const style=f.w.document.createElement('style');style.textContent=fs.readFileSync(path.join(__dirname,'../website-tutorial.css'),'utf8');f.w.document.head.append(style);assert(style.sheet.cssRules.length>90);
  }finally{f.dom.window.close();}
});

test('navigation cannot detach editor controls while a save or upload is running',{skip:!enabled},()=>{
  const f=fixture();try {f.click('start');const name=f.container.querySelector('[data-website-path="name"]');f.busy(true);f.step(2);assert.equal(f.container.querySelector('[data-tutorial-fields] [data-website-path="name"]'),name);f.busy(false);f.step(2);assert(f.container.querySelector('[data-tutorial-fields] [data-website-path="contactUrl"]'));}finally{f.dom.window.close();}
});


test('a guide with no categories can add one before entering offer details',{skip:!enabled},()=>{
 const f=fixture();try {
  f.data.website.sections=[];f.editor.render();f.click('start');f.step(4);
  assert.equal(f.container.querySelector('[data-tutorial-category]'),null);
  const select=f.container.querySelector('#website-new-section');select.value='stays';
  f.container.querySelector('[data-tutorial-fields] [data-website-add-section]').click();
  assert.equal(f.data.website.sections.length,1);assert(f.container.querySelector('[data-tutorial-category]'));
 }finally{f.dom.window.close();}
});

test('public image edits from the host panel refresh checks and invalidate manual reviews',{skip:!enabled},()=>{
 const f=fixture({complete:true});try {
  f.click('start');f.step(5);for(let i=0;i<3;i++)f.manual(i);
  f.data.website.heroImage='';f.editor.preview();
  assert([...f.container.querySelectorAll('[data-tutorial-preview-check]')].every(input=>!input.checked));
  f.step(1);assert.match(f.container.querySelector('[data-tutorial-checks]').textContent,/Imagem de capaPendente/);
 }finally{f.dom.window.close();}
});
