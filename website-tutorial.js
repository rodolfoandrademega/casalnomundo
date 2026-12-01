(() => {
  const STEPS = [
    {short:'Identidade',group:'Sua marca',title:'Apresente sua marca com clareza.',description:'Defina como o projeto será reconhecido no site e na aba do navegador.',panel:'identity',target:'[data-website-path="name"]',action:'Preencher identidade',
      tip:'Na chamada curta, combine o que você oferece com a região ou o público que atende.',example:'Experiências e hospedagens para explorar o Nordeste.'},
    {short:'Capa e apresentação',group:'Primeira impressão',title:'Dê ao visitante um motivo para explorar.',description:'Combine uma chamada objetiva, uma apresentação breve e uma imagem que represente a experiência.',panel:'hero',target:'[data-website-path="heroTitle"]',action:'Editar apresentação',
      tip:'Mostre o benefício no título. Na foto, mantenha o assunto principal centralizado para preservar o recorte no celular.',example:'Descubra lugares que valem a viagem. / Indicações para planejar seus próximos dias no litoral.'},
    {short:'História e contato',group:'Confiança e atendimento',title:'Facilite o próximo passo da conversa.',description:'Apresente quem está por trás do projeto e escolha um canal de atendimento que você acompanha.',panel:'contact',target:'[data-website-path="contactUrl"]',action:'Configurar contato',
      tip:'O botão precisa antecipar a ação. Para WhatsApp, use https://wa.me/55 seguido do DDD e número, sem espaços.',example:'Texto do botão: Planejar minha viagem. / Mensagem: Conte seu destino e quando pretende viajar.'},
    {short:'Categorias',group:'Organização do conteúdo',title:'Organize o site pela intenção de quem visita.',description:'Escolha os assuntos que ajudam seu público a encontrar uma boa indicação. Você pode preparar novas categorias ou aproveitar cadastros da MegaBio.',panel:'sections',target:'#website-new-section',action:'Organizar categorias',
      tip:'Comece com as categorias que você consegue manter atualizadas. Oculte as demais em “Exibir esta seção”; os dados serão preservados.',example:'Destinos para escolher a região. Hospedagens para planejar a estadia. Experiências para completar a viagem.'},
    {short:'Indicações',group:'Conteúdo que ajuda a decidir',title:'Transforme uma indicação em informação útil.',description:'Selecione uma categoria e revise seus cadastros. Use fotos, descrições e condições reais; configure o destino do botão quando houver atendimento ou oferta.',panel:'sections',target:'[data-website-offer] [data-website-path$=".title"]',action:'Editar indicação',
      tip:'No preço, explique a unidade e as condições. Preencha datas apenas quando houver validade. Substitua ou oculte exemplos antes de divulgar ofertas reais.',example:'A partir de R$ 350 por diária para duas pessoas, com café da manhã. Valor sujeito à disponibilidade.'},
    {short:'Experiência do visitante',group:'Revisão manual',title:'Veja o site como seu visitante vai ver.',description:'Confira a composição abaixo e abra a prévia interativa para testar navegação, busca, detalhes e contatos.',target:'[data-tutorial-preview]',action:'Abrir prévia interativa',
      tip:'Faça a conferência também no celular. A prévia interativa mostra o rascunho; o visitante público continua vendo o conteúdo que foi salvo.',example:''},
    {short:'Revisão e publicação',group:'Última conferência',title:'Revise os detalhes. Escolha quando publicar.',description:'Confira as pendências e decida se quer guardar o conteúdo como rascunho ou disponibilizá-lo no endereço /site.',panel:'identity',target:'[data-website-path="enabled"]',action:'Revisar publicação',
      tip:'Com a publicação ativada, “Salvar site” atualiza o conteúdo público. Para guardar sem exibir ao público, desative a publicação antes de salvar.',example:''}
  ];
  const ICONS = [
    '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 8h8M8 12h5M8 16h7"/>',
    '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 15 5-5 5 5 3-3 5 5"/><circle cx="16" cy="9" r="1"/>',
    '<path d="M21 11a8 8 0 0 1-8 8H6l-4 3V11a9 9 0 0 1 19 0Z"/><path d="M7 10h10M7 14h6"/>',
    '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    '<path d="M8 4h12v16H4V8M8 2v8H2M8 14h8M8 17h6"/>',
    '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    '<path d="M9 4H5v16h14V4h-4M9 2h6v5H9zM8 13l3 3 5-5"/>'
  ];
  const icon=index=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[index]}</svg>`;
  const checkIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
  const PREVIEW_TASKS=['Conferi a navegação, a busca e os detalhes das indicações.','Testei os links e confirmei os destinatários dos contatos.','Revisei a leitura e o recorte das fotos no celular.'];

  function create({container,getSite,canEdit,getScope=()=> 'local',isBusy=()=>false}) {
    const api=window.CNM_WEBSITE,esc=api.esc;
    let scope,state,highlighted,moves=[];
    const key=()=> 'cnm.websiteTutorial.v2.'+scope;
    function load(){
      const nextScope=String(getScope()||'local');if(scope===nextScope&&state)return;
      scope=nextScope;state={mode:'new',step:0,preview:[],reviewed:false,category:0};
      try{
        const saved=JSON.parse(localStorage.getItem(key())||localStorage.getItem('cnm.websiteTutorial.v1.'+scope));
        if(saved&&['active','paused','dismissed','complete'].includes(saved.mode))state={
          mode:saved.mode,step:Number.isInteger(saved.step)?Math.max(0,Math.min(6,saved.step)):0,
          preview:Array.isArray(saved.preview)?[...new Set(saved.preview.filter(n=>Number.isInteger(n)&&n>=0&&n<3))]:[],
          reviewed:saved.reviewed===true,category:Number.isInteger(saved.category)?Math.max(0,saved.category):0
        };
      }catch(_){}
    }
    function persist(){try{localStorage.setItem(key(),JSON.stringify(state));}catch(_) {}}
    function unhighlight(){highlighted?.classList.remove('website-tutorial-target');highlighted=null;}
    function focus(node){if(!node)return;node.focus({preventScroll:true});node.scrollIntoView?.({block:'nearest',behavior:'auto'});}
    function restore(){
      unhighlight();
      for(const {node,anchor} of moves.reverse())if(anchor.isConnected){anchor.replaceWith(node);}
      moves=[];container.classList.remove('website-guided');delete container.dataset.tutorialCurrent;
      container.querySelectorAll('[data-tutorial-filtered]').forEach(node=>node.removeAttribute('data-tutorial-filtered'));
    }
    function move(node,destination){if(!node||!destination)return;const anchor=document.createComment('guided-editor-position');node.before(anchor);moves.push({node,anchor});destination.append(node);}
    function visibleEntries(site){return site.sections.flatMap((section,sectionIndex)=>section.enabled?section.items.map((item,itemIndex)=>({item,section,sectionIndex,itemIndex})).filter(({item})=>api.visibleItem(item,api.today())):[]);}
    const commercial=section=>['stays','tours','combos','food','shops','offers'].includes(section.type);
    const validContact=item=>!!(item.linkType==='whatsapp'?window.CNM_CONTACT.whatsapp(item.phone):api.url(item.url));
    const contentReady=({item,section})=>!item.demo&&!!(item.title&&item.location&&item.description&&api.url(item.image))&&(!commercial(section)||validContact(item));
    function checks(site){
      const entries=visibleEntries(site);
      return [
        [{label:'Nome da marca',ok:!!site.name},{label:'Título da aba',ok:!!site.siteTitle},{label:'Chamada curta',ok:!!site.tagline}],
        [{label:'Título principal',ok:!!site.heroTitle},{label:'Texto de apresentação',ok:!!site.heroDescription},{label:'Imagem de capa',ok:!!api.url(site.heroImage)}],
        [{label:'História do projeto',ok:!!site.about},{label:'Texto do botão',ok:!!site.contactLabel},{label:'Link de contato válido',ok:!!api.url(site.contactUrl)}],
        [{label:'Ao menos uma categoria visível',ok:site.sections.some(s=>s.enabled&&s.title)},{label:'Categoria com conteúdo disponível',ok:entries.length>0}],
        [{label:'Ao menos uma indicação real com título, localização, descrição e foto',ok:entries.some(contentReady)},{label:'Exemplos de indicações ocultos ou substituídos',ok:entries.length>0&&!entries.some(({item})=>item.demo)}],
        PREVIEW_TASKS.map((label,index)=>({label,ok:state.preview.includes(index)})),
        [{label:'Informações e condições revisadas por você',ok:state.reviewed}]
      ];
    }
    function statuses(site){return checks(site).map(list=>list.every(check=>check.ok));}
    function checklistMarkup(site){return `<div class="wt-checks" data-tutorial-checks><div class="wt-checks-heading"><span class="wt-label">${state.step<5?'Preenchimento detectado':'Sua conferência'}</span><button type="button" class="wt-text-button" data-tutorial-action="fields">Editar campos</button></div>${checks(site)[state.step].map(check=>`<div class="wt-check ${check.ok?'is-done':''}"><span class="wt-check-symbol">${check.ok?checkIcon:'<span></span>'}</span><span>${esc(check.label)}</span><small>${check.ok?'OK':'Pendente'}</small></div>`).join('')}<p>Campos preenchidos não substituem a revisão das informações.</p></div>`;}
    function reviewMarkup(site){
      const entries=visibleEntries(site),demos=entries.filter(({item})=>item.demo),incomplete=entries.filter(entry=>!entry.item.demo&&!contentReady(entry));
      const issues=[];
      if(!site.name||!site.siteTitle||!site.tagline)issues.push({step:0,text:'Complete a identificação da marca.'});
      if(!site.heroTitle||!site.heroDescription||!api.url(site.heroImage))issues.push({step:1,text:'Complete a apresentação e a foto de capa.'});
      if(!site.about||!api.url(site.contactUrl))issues.push({step:2,text:'Revise a história e o canal de contato.'});
      if(!entries.length)issues.push({step:3,text:'Não há indicações disponíveis em categorias visíveis.'});
      if(demos.length)issues.push({step:4,text:`${demos.length} ${demos.length===1?'indicação de exemplo ainda disponível':'indicações de exemplo ainda disponíveis'}. Substitua ou oculte.`});
      if(incomplete.length)issues.push({step:4,text:`Revise ${incomplete.length} ${incomplete.length===1?'indicação real com dados incompletos':'indicações reais com dados incompletos'}.`});
      if(site.galleryEnabled&&site.gallerySamples.some(item=>item.active&&item.demo))issues.push({step:null,text:'O acervo contém prévias demonstrativas ativas. Revise no editor completo.'});
      if(state.preview.length<3)issues.push({step:5,text:'Conclua a conferência manual da experiência do visitante.'});
      const validation=api.validate(site);if(validation)issues.push({step:null,text:validation});
      return `<section class="website-tutorial-review" data-tutorial-review aria-label="Conferência do rascunho"><div class="wt-review-heading"><span class="wt-review-icon">${icon(6)}</span><div><h4>${issues.length?'Pontos para conferir':'Dados básicos preenchidos'}</h4><p>${issues.length?'Revise estes pontos antes de divulgar o site.':'Faça a conferência final de fotos, preços, condições e atendimento.'}</p></div><span class="wt-count">${issues.length}</span></div>${issues.length?`<ul>${issues.map(issue=>`<li><span>${esc(issue.text)}</span>${issue.step!==null?`<button type="button" data-tutorial-jump="${issue.step}" aria-label="Revisar: ${esc(issue.text)}">Revisar</button>`:''}</li>`).join('')}</ul>`:''}</section>`;
    }
    function navigation(site){const ready=statuses(site);return `<nav class="wt-navigation" aria-label="Etapas do tutorial">${STEPS.map((step,index)=>`<button type="button" data-tutorial-step="${index}" ${state.step===index?'aria-current="step"':''}><span class="wt-nav-icon">${ready[index]?checkIcon:icon(index)}</span><span><strong>${step.short}</strong><small>${ready[index]?(index<5?'Dados preenchidos':'Revisão registrada'):index<5?'A preencher':'Revisão manual'}</small></span></button>`).join('')}</nav>`;}
    function progress(site){const count=statuses(site).filter(Boolean).length;return `<div data-tutorial-progress><div class="wt-progress-caption"><strong>${count} de 7</strong><span>etapas verificadas</span></div><progress value="${count}" max="7" aria-label="Etapas com dados preenchidos ou revisão registrada">${count} de 7</progress></div>`;}
    function invite(site){
      const fresh=state.mode==='new',complete=state.mode==='complete',paused=state.mode==='paused',count=statuses(site).filter(Boolean).length;
      if(!fresh&&!complete)return `<div class="wt-resume"><div class="wt-resume-icon">${icon(paused?state.step:6)}</div><div><strong>${paused?'Continue a configuração':'Configuração guiada'}</strong><p>${paused?`Próxima etapa: ${STEPS[state.step].short}. Seu progresso está guardado neste navegador.`:'Um roteiro para preparar identidade, conteúdo e publicação.'}</p></div><button class="wt-primary" type="button" data-tutorial-action="start">${paused?'Retomar tutorial':'Abrir tutorial'}</button></div>`;
      return `<div class="wt-welcome"><div class="wt-welcome-copy"><span class="wt-eyebrow">${complete?'Sua configuração':'Assistente de configuração'}</span><h3 tabindex="-1" data-tutorial-heading>${complete?'Orientação encerrada. Seu editor continua disponível.':'Um bom site começa com uma configuração bem feita.'}</h3><p>${complete?'Confira as pendências quando precisar. As alterações entram em vigor ao salvar no editor.':'Da identidade à publicação, prepare cada detalhe com orientação no momento certo. Edite os dados dentro de cada etapa e acompanhe o que falta conferir.'}</p><div class="wt-welcome-actions"><button class="wt-primary" type="button" data-tutorial-action="start">${complete?'Revisar configuração':'Iniciar configuração guiada'}</button>${fresh?'<button class="wt-text-button" type="button" data-tutorial-action="dismiss">Usar o editor por conta própria</button>':''}</div><span class="wt-welcome-note">7 etapas · No seu ritmo · Você decide quando publicar</span></div><div class="wt-roadmap"><span class="wt-label">Seu caminho até a publicação</span>${[0,3,6].map((index,i)=>`<div class="wt-roadmap-item"><span>${icon(index)}</span><div><strong>${['Apresente sua marca','Prepare seu conteúdo','Revise e publique'][i]}</strong><p>${['Identidade, capa e atendimento','Categorias e indicações reais','Prévia, conferência e salvamento'][i]}</p></div></div>`).join('')}<div class="wt-roadmap-status"><span>Preenchimento e revisão</span><strong>${count}/7 etapas</strong></div></div></div>`;
    }
    function mountFields(){
      const slot=container.querySelector('[data-tutorial-fields]');if(!slot)return;
      const step=STEPS[state.step],panel=container.querySelector(`[data-tutorial-panel="${step.panel}"]`);
      if(state.step===5){move(container.querySelector('.website-preview-pane'),slot);return;}
      if(!panel){move(container.querySelector('.website-onboarding'),slot);return;}
      move(panel,slot);
      if(state.step===0){
        const appearance=container.querySelector('[data-tutorial-appearance]');
        panel.querySelectorAll('.fields>.field').forEach(field=>{const path=field.querySelector('[data-website-path]')?.dataset.websitePath;if(!['name','siteTitle','tagline'].includes(path))move(field,appearance);});
        move(panel.querySelector('[data-website-travel-preset]'),appearance);
      }
      if(state.step===3)panel.querySelectorAll('.website-section').forEach(section=>section.open=false);
      if(state.step===4)filterCategory();
    }
    function filterCategory(){
      const sections=[...container.querySelectorAll('[data-tutorial-fields] .website-section')];
      state.category=Math.min(state.category,Math.max(0,sections.length-1));
      sections.forEach((section,index)=>{section.toggleAttribute('data-tutorial-filtered',index!==state.category);if(index===state.category)section.open=true;});
    }
    function render({focusHeading=false}={}){
      restore();if(!canEdit())return;load();
      const host=container.querySelector('[data-website-tutorial]');if(!host)return;const site=getSite();
      if(state.mode!=='active'){host.innerHTML=invite(site);if(focusHeading)focus(host.querySelector('[data-tutorial-heading]')||host.querySelector('button'));return;}
      const step=STEPS[state.step];container.classList.add('website-guided');container.dataset.tutorialCurrent=String(state.step);
      host.innerHTML=`<div class="wt-workspace"><aside class="wt-rail"><div class="wt-rail-title"><span class="wt-rail-mark">${icon(6)}</span><div><span class="wt-eyebrow">Seu site</span><strong>Configuração guiada</strong></div></div>${progress(site)}${navigation(site)}<div class="wt-rail-footer"><p>Seu progresso fica neste navegador, separado por conta.</p><button class="wt-text-button" type="button" data-tutorial-action="pause">Continuar no editor completo</button></div></aside><div class="wt-stage"><header class="wt-stage-header"><div class="wt-stage-meta"><span class="wt-eyebrow">${step.group}</span><span>Etapa ${state.step+1} de 7</span></div><h3 tabindex="-1" data-tutorial-heading>${step.title}</h3><p>${step.description}</p></header><div class="wt-guidance"><span class="wt-guidance-icon">${icon(state.step)}</span><div><strong>${state.step<5?'Como preencher':'O que conferir'}</strong><p>${step.tip}</p>${step.example?`<details><summary>Ver um exemplo de preenchimento</summary><p>${step.example}</p></details>`:''}</div></div>${state.step<5?checklistMarkup(site):''}${state.step===4&&site.sections.length?`<div class="wt-category"><label for="wt-category">Categoria em edição</label><select id="wt-category" data-tutorial-category>${site.sections.map((section,index)=>`<option value="${index}" ${index===Math.min(state.category,site.sections.length-1)?'selected':''}>${esc(section.title)} · ${section.items.length} indicações</option>`).join('')}</select></div>`:''}${state.step===5?`<div class="wt-preview-actions"><a class="wt-primary" data-website-preview data-tutorial-preview href="/site?preview=1" target="_blank" rel="noopener noreferrer">Abrir prévia interativa</a><span>Abre o rascunho em outra aba.</span></div><fieldset class="wt-manual"><legend>Depois de testar, registre sua conferência</legend>${PREVIEW_TASKS.map((task,index)=>`<label><input type="checkbox" data-tutorial-preview-check="${index}" ${state.preview.includes(index)?'checked':''}><span>${task}</span></label>`).join('')}</fieldset>`:''}${state.step===6?reviewMarkup(site):''}<div class="website-fields wt-fields" data-tutorial-fields></div>${state.step===0?'<details class="wt-appearance"><summary>Personalizar cores, fontes e formato da capa<span>Opcional</span></summary><div class="fields" data-tutorial-appearance></div></details>':''}${state.step===6?`<div class="wt-publish"><label class="wt-final-check"><input type="checkbox" data-tutorial-final-check ${state.reviewed?'checked':''}><span>Conferi fotos, valores, condições e informações de atendimento.</span></label><div class="wt-publish-actions"><button class="wt-primary" type="button" data-website-save>Salvar site</button><a class="wt-text-button" href="/site" target="_blank" rel="noopener noreferrer">Visitar site</a><p>Salvar grava os dados. Encerrar a orientação apenas fecha o tutorial.</p></div></div>`:''}<footer class="wt-stage-footer"><button class="wt-text-button" type="button" data-tutorial-action="back" ${state.step===0?'disabled':''}>Etapa anterior</button><div><button class="wt-text-button" type="button" data-tutorial-action="pause">Pausar</button>${state.step<6?'<button class="wt-primary" type="button" data-tutorial-action="next">Continuar</button>':'<button class="wt-secondary" type="button" data-tutorial-action="next">Encerrar orientação</button>'}</div></footer><div class="wt-live" role="status" aria-live="polite" data-tutorial-live></div></div></div>`;
      mountFields();if(focusHeading)focus(host.querySelector('[data-tutorial-heading]'));
    }
    function showFields(){
      unhighlight();const step=STEPS[state.step],selected=container.querySelector('[data-tutorial-fields] .website-section:not([data-tutorial-filtered])');
      const node=(state.step===4?selected?.querySelector('[data-website-offer] [data-website-path$=".title"]'):container.querySelector(step.target))||selected?.querySelector('[data-website-add-offer]')||container.querySelector('[data-website-add-section],[data-website-create]');
      if(!node)return;for(let parent=node.parentElement;parent&&parent!==container;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
      highlighted=node.closest('.field,.website-toggle,.website-section-add')||node;highlighted.classList.add('website-tutorial-target');focus(node);
    }
    function refresh(){
      if(!canEdit()||!state)return;
      if(state.mode!=='active')return;
      const site=getSite(),oldCount=container.querySelector('progress')?.value;
      const nav=container.querySelector('.wt-navigation');if(nav)nav.outerHTML=navigation(site);
      const meter=container.querySelector('[data-tutorial-progress]');if(meter)meter.outerHTML=progress(site);
      const list=container.querySelector('[data-tutorial-checks]');if(list)list.outerHTML=checklistMarkup(site);
      const review=container.querySelector('[data-tutorial-review]');if(review)review.outerHTML=reviewMarkup(site);
      const count=statuses(site).filter(Boolean).length;if(oldCount!==count){const live=container.querySelector('[data-tutorial-live]');if(live)live.textContent=`${count} de 7 etapas com preenchimento ou revisão registrados.`;}
    }
    container.addEventListener('click',event=>{
      const button=event.target.closest('[data-tutorial-action],[data-tutorial-step],[data-tutorial-jump]');if(!button||button.disabled||!canEdit()||isBusy())return;load();
      const action=button.dataset.tutorialAction;
      if(action==='fields'){showFields();return;}
      if(button.hasAttribute('data-tutorial-step'))state.step=Number(button.dataset.tutorialStep);
      else if(button.hasAttribute('data-tutorial-jump'))state.step=Number(button.dataset.tutorialJump);
      else if(action==='start'){if(state.mode==='complete')state.step=0;state.mode='active';}
      else if(action==='dismiss')state.mode='dismissed';
      else if(action==='pause')state.mode='paused';
      else if(action==='back')state.step=Math.max(0,state.step-1);
      else if(action==='next'){if(state.step===6)state.mode='complete';else state.step++;}
      persist();render({focusHeading:true});
    });
    container.addEventListener('change',event=>{
      const target=event.target;if(!canEdit()||isBusy())return;
      if(target.hasAttribute('data-tutorial-category')){state.category=Number(target.value);persist();filterCategory();return;}
      if(target.hasAttribute('data-tutorial-preview-check')){const index=Number(target.dataset.tutorialPreviewCheck);state.preview=state.preview.filter(n=>n!==index);if(target.checked)state.preview.push(index);persist();refresh();}
      if(target.hasAttribute('data-tutorial-final-check')){state.reviewed=target.checked;persist();refresh();}
    });
    // New site edits invalidate manual confirmations; detected field completion is recalculated live.
    function contentChanged(){if(!canEdit())return;load();if(state&&(state.preview.length||state.reviewed)){state.preview=[];state.reviewed=false;persist();container.querySelectorAll('[data-tutorial-preview-check],[data-tutorial-final-check]').forEach(input=>input.checked=false);}refresh();}
    return {render,refresh:contentChanged,clear:restore,showFields};
  }
  window.CNM_WEBSITE_TUTORIAL={create};
})();
