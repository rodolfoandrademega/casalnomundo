(() => {
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const schemas={
    stays:{view:'stay',one:'hospedagem',title:'Hospedagens',description:'Anúncios do Airbnb e hospedagens com reserva direta pelo @casalhospeda.',fields:[['label','Localização'],['title','Nome da hospedagem',true],['description','Descrição',false,'textarea'],['facts','Detalhes separados por vírgula'],['url','Link do anúncio']]},
    destinations:{view:'destinations',one:'destino',title:'Destinos',description:'Seus guias e lugares favoritos, prontos para explorar.',fields:[['title','Nome do destino',true],['description','Descrição',false,'textarea'],['url','Link do guia ou mapa'],['linkLabel','Texto do link']]},
    products:{view:'products',one:'produto',title:'Produtos',description:'Gerencie os achados que você recomenda e suas lojas.',fields:[['title','Nome do produto',true],['description','Descrição',false,'textarea'],['url','Link do produto (opcional)']]},
    highlights:{view:'highlights',one:'destaque',title:'Destaques',description:'Campanhas e novidades que merecem atenção.',fields:[['label','Chamada curta'],['title','Título do destaque',true],['description','Descrição',false,'textarea'],['url','Link de destino']]},
    socials:{view:'socials',one:'rede',title:'Redes e contato',description:'Mantenha seus perfis e canais de contato organizados.',fields:[['label','Nome da rede',true],['url','Link do perfil']]}
  };
  const safeUrl=value=>{const url=String(value||'').trim();return /^(https?:\/\/|\.?\/)/i.test(url)?url:'';};
  const contact=window.CNM_CONTACT;
  const socialIcons=window.CNM_SOCIAL_ICONS;
  function socialIconField(item){return `<div class="field full"><label for="record-icon">Ícone da rede</label><div class="social-icon-picker"><span class="social-icon-preview" aria-hidden="true">${socialIcons.render(item)}</span><select id="record-icon" data-record-field="icon">${socialIcons.options.map(([key,label])=>`<option value="${key}" ${socialIcons.normalize(item.icon)===key?'selected':''}>${label}</option>`).join('')}</select></div><p class="hint">Escolha o ícone que aparece no botão da MegaBio.</p></div>`;}

  function contactFields(item,shop=false){const attr=key=>shop?`data-shop-id="${esc(item._id)}" data-shop-key="${key}"`:`data-record-field="${key}"`;return `<div class="field destination-field"><label>Ao tocar, abrir<span class="destination-select"><svg class="destination-icon destination-icon-link" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m10 13 4-4m-6 7-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 1 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"/></svg><svg class="destination-icon destination-icon-whatsapp" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a9 9 0 0 1-13.5 7.8L3 21l1.7-4.5A9 9 0 1 1 21 11.5Z"/><path d="M8 8c0 4 2 6 6 7l2-2-3-1-1 1-2-2 1-1-1-3-2 1Z"/></svg><select ${attr('linkType')}><option value="link" ${item.linkType!=='whatsapp'?'selected':''}>Link externo</option><option value="whatsapp" ${item.linkType==='whatsapp'?'selected':''}>WhatsApp</option></select><span class="destination-chevron" aria-hidden="true"></span></span></label></div><div class="field" data-when="whatsapp"><label>Telefone / WhatsApp<input type="tel" ${attr('phone')} value="${esc(item.phone||'')}" maxlength="80" placeholder="+55 (83) 98209-1244"></label><p class="hint">O DDI +55 do Brasil é preenchido automaticamente. Digite o DDD e o número. Para outro país, informe + e o DDI.</p></div>`;}
  // Hospedagens: escolha de como o hóspede reserva (Airbnb, reserva direta com o Casal ou outro link).
  const BOOKING_ICONS={airbnb:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17c-1.5-2-4-5.5-4-8a4 4 0 0 1 8 0c0 2.5-2.5 6-4 8Z"/><path d="M12 17c2 2.5 5 4 6.5 2.5S19 14 16 9M12 17c-2 2.5-5 4-6.5 2.5S5 14 8 9"/></svg>',direct:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/></svg>',link:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m10 13 4-4m-6 7-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 1 1-1a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"/></svg>'};
  const BOOKING_NAMES={airbnb:'Airbnb',direct:'Reserva direta',link:'Outro link'};
  function bookingFields(item){
    const type=contact.stayType(item),handle='@'+(contact.instagramHandle(item.instagram)||contact.DIRECT_HANDLE);
    const option=(value,title,text)=>`<label class="booking-option"><input type="radio" name="record-booking" value="${value}" data-record-field="bookingType" ${type===value?'checked':''}><span class="booking-option-icon" aria-hidden="true">${BOOKING_ICONS[value]}</span><span class="booking-option-copy"><strong>${title}</strong><small>${text}</small></span></label>`;
    return `<fieldset class="booking-choice"><legend>Como o hóspede reserva?</legend><div class="booking-options">${option('airbnb','Airbnb','Abre o anúncio no Airbnb')}${option('direct','Reserva com '+esc(handle),'Vocês recebem o pedido e fazem a reserva')}${option('link','Outro link','Booking, site do hotel ou WhatsApp')}</div></fieldset>
      <div class="fields" data-booking="airbnb"><div class="field full"><label for="record-airbnb-url">Link do anúncio no Airbnb</label><input id="record-airbnb-url" data-record-field="url" value="${esc(item.url||'')}" inputmode="url" placeholder="https://www.airbnb.com.br/rooms/..."><p class="hint">Na MegaBio, o card ganha o selo Airbnb e o botão "Ver no Airbnb".</p></div></div>
      <div class="fields" data-booking="direct"><div class="field"><label for="record-direct-channel">O botão abre</label><select id="record-direct-channel" data-record-field="directChannel"><option value="instagram" ${item.directChannel!=='whatsapp'?'selected':''}>Direct do Instagram</option><option value="whatsapp" ${item.directChannel==='whatsapp'?'selected':''}>WhatsApp</option></select></div><div class="field" data-direct="instagram"><label for="record-instagram">Instagram das reservas</label><input id="record-instagram" data-record-field="instagram" value="${esc(item.instagram||handle)}" placeholder="@${contact.DIRECT_HANDLE}" autocapitalize="off" spellcheck="false"></div><div class="field" data-direct="whatsapp"><label for="record-direct-phone">WhatsApp das reservas</label><input id="record-direct-phone" type="tel" data-record-field="phone" value="${esc(item.phone||'')}" maxlength="80" placeholder="+55 (83) 98209-1244"></div><p class="hint full">Na MegaBio, o card mostra o selo "Reserva com a gente" e o botão leva direto para a conversa. No WhatsApp, a mensagem já chega com o nome da hospedagem.</p></div>
      <div class="fields" data-booking="link">${contactFields(item)}<div class="field" data-when="link"><label for="record-url">Link do anúncio</label><input id="record-url" data-record-field="url" value="${esc(item.url||'')}" inputmode="url" placeholder="https://"></div></div>`;
  }
  function bookingChip(item){
    const type=contact.stayType(item);
    const text=type==='direct'?(item.directChannel==='whatsapp'?'Reserva · WhatsApp':'Reserva · @'+(contact.instagramHandle(item.instagram)||contact.DIRECT_HANDLE)):BOOKING_NAMES[type];
    return `<span class="record-chip record-chip--${type}">${esc(text)}</span>`;
  }
  const name=item=>String(item.title||item.label||'Sem título');
  function create({main,getData,can,mediaField,previewMedia,onCommit,onMove,getStats,mountPreview,onDelete,isBusy,notify,renderContact}){
    const state={};let editor=null,changed=false,saving=false,deleteTarget=null;
    // Cards or list view of each section, remembered in this browser only (panel display, not the MegaBio).
    const LAYOUT_KEY='cnm.panelRecordLayout.v1',LAYOUT_ROOTS=['stays','destinations','products','highlights'];
    const savedLayouts=(()=>{try{const value=JSON.parse(localStorage.getItem(LAYOUT_KEY)||'{}');return value&&typeof value==='object'?value:{};}catch(_){return {};}})();
    const layoutOf=root=>LAYOUT_ROOTS.includes(root)&&savedLayouts[root]==='list'?'list':'cards';
    function setLayout(root,layout){savedLayouts[root]=layout==='list'?'list':'cards';try{localStorage.setItem(LAYOUT_KEY,JSON.stringify(savedLayouts));}catch(_){}}
    const layoutToggle=root=>{if(!LAYOUT_ROOTS.includes(root))return '';const current=layoutOf(root),option=(value,label,icon)=>`<button type="button" data-record-layout="${value}" data-record-layout-root="${root}" aria-pressed="${current===value}" title="Ver em ${label.toLowerCase()}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg><span>${label}</span></button>`;return `<div class="record-layout-toggle" role="group" aria-label="Visualização">${option('cards','Cards','<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>')}${option('list','Lista','<rect x="3" y="4" width="5" height="4" rx="1"/><rect x="3" y="10" width="5" height="4" rx="1"/><rect x="3" y="16" width="5" height="4" rx="1"/><path d="M11 6h10M11 12h10M11 18h10"/>')}</div>`;};
    main.insertAdjacentHTML('beforeend','<dialog class="record-dialog" id="record-dialog" aria-labelledby="record-dialog-title"><form id="record-form"><div class="record-dialog-header"><div><h2 id="record-dialog-title"></h2></div><button type="button" class="icon-button" data-close-record aria-label="Fechar editor">×</button></div><div class="record-dialog-main"><div class="record-dialog-body" id="record-dialog-body"></div><aside class="record-preview" aria-label="Prévia do item"><strong>Na sua MegaBio</strong><iframe id="record-preview" title="Prévia do item na MegaBio" sandbox="allow-same-origin" tabindex="-1"></iframe><p id="record-preview-note" role="status"></p></aside></div><div class="discard-confirm" hidden><p>Descartar as alterações deste item?</p><button type="button" class="button" data-continue-record>Continuar editando</button><button type="button" class="button" data-discard-record>Descartar</button></div><div class="record-dialog-footer"><span class="record-editor-message" role="status" aria-live="polite"></span><button type="button" class="button" data-close-record>Cancelar</button><button type="submit" class="button orange">Salvar item</button></div></form></dialog><dialog class="delete-dialog" id="delete-record-dialog" aria-labelledby="delete-dialog-title"><div class="delete-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></svg></div><h2 id="delete-dialog-title">Mover para a lixeira?</h2><p id="delete-dialog-copy"></p><p class="hint">O item sairá da MegaBio. Apenas um acesso nativo poderá visualizar e recuperar o conteúdo na lixeira.</p><p class="delete-message" role="status" aria-live="polite"></p><div class="actions"><button class="button" type="button" data-cancel-delete>Cancelar</button><button class="button danger" type="button" data-confirm-delete>Mover para lixeira</button></div></dialog>');
    const dialog=main.querySelector('#record-dialog'),deleteDialog=main.querySelector('#delete-record-dialog');
    const show=element=>element.showModal?element.showModal():element.setAttribute('open','');
    const hide=element=>element.close?element.close():element.removeAttribute('open');
    const values=root=>getData()[root]||[];
    const record=(root,ref)=>ref.startsWith('legacy:')?values(root)[Number(ref.slice(7))]:values(root).find(item=>item._id===ref);
    const reference=(item,index)=>item._id||'legacy:'+index;
    function moveButton(root,item,index,step,total){
      const before=step<0,edge=before?index===0:index===total-1;
      return `<button type="button" data-record-move="${root}" data-record-ref="${esc(reference(item,index))}" data-step="${step}" aria-label="Mover ${esc(name(item))} para ${before?'antes':'depois'}" title="Mover para ${before?'antes':'depois'}" ${edge?'disabled':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${before?'<path d="m14 6-6 6 6 6"/>':'<path d="m10 6 6 6-6 6"/>'}</svg></button>`;
    }
    // Mostra só o campo que vale para o tipo de botão escolhido. O outro valor fica guardado.
    function syncDestinations(){
      dialog.querySelectorAll('.fields').forEach(group=>{
        const select=group.querySelector('[data-record-field="linkType"],[data-shop-key="linkType"]');if(!select)return;
        group.querySelectorAll('[data-when]').forEach(field=>field.hidden=field.dataset.when!==select.value);
      });
      if(editor?.root==='stays'){
        const type=contact.stayType(editor.draft);
        dialog.querySelectorAll('[data-booking]').forEach(block=>block.hidden=block.dataset.booking!==type);
        dialog.querySelectorAll('[data-direct]').forEach(field=>field.hidden=field.dataset.direct!==(editor.draft.directChannel==='whatsapp'?'whatsapp':'instagram'));
      }
    }
    function linkSummary(root,item){
      if(root==='products'&&(item.links||[]).length)return item.links.length===1?'1 loja':item.links.length+' lojas';
      if(root==='stays'&&contact.stayType(item)==='direct')return item.directChannel==='whatsapp'?'Reserva direta pelo WhatsApp':'Reserva direta pelo Instagram';
      if(item.linkType==='whatsapp')return 'WhatsApp';
      try{return new URL(item.url).hostname.replace(/^www\./,'');}catch(_){return item.url?'Página do site':'Sem link';}
    }
    function card(root,item,index,movable,total){
      const schema=schemas[root],ref=esc(reference(item,index)),title=esc(name(item)),hidden=item.active===false;
      const photo=root==='socials'?socialIcons.render(item):safeUrl(item.image)||/^[\w-]+\.(webp|png|jpe?g)$/i.test(item.image||'')?`<img src="${esc(item.image)}" alt="" loading="lazy" draggable="false">`:'<span>Sem foto</span>';
      const eye=hidden?'<path d="m3 3 18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.7M6.500 6.600A17 17 0 0 0 2 12s4 7 10 7a9.600 9.600 0 0 0 4-.9M9.900 9.900a3 3 0 0 0 4.200 4.200"/>':'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
      return `<article class="record-row" data-active="${!hidden}" data-root="${root}" data-index="${index}" ${movable?'draggable="true"':''}>
        <div class="record-thumb">${photo}${movable?`<span class="record-place" aria-hidden="true">${index+1}</span>`:''}</div>
        <div class="record-summary"><h3>${title}</h3><p>${esc(linkSummary(root,item))}</p><div class="record-facts">${root==='stays'?bookingChip(item):''}<span class="record-visibility ${hidden?'is-hidden':''}">${hidden?'Oculto':'Visível'}</span><span class="record-stats" data-record-stats="${root}" data-record-ref="${ref}"></span></div></div>
        <div class="record-actions"><button type="button" class="button" data-record-edit="${root}" data-record-ref="${ref}">Editar<span class="sr-only"> ${title}</span></button>${movable?`<div class="record-order">${moveButton(root,item,index,-1,total)}${moveButton(root,item,index,1,total)}</div>`:''}<button type="button" class="record-icon" data-record-toggle="${root}" data-record-ref="${ref}" aria-label="${hidden?'Reativar':'Ocultar'} ${title}" title="${hidden?'Mostrar na MegaBio':'Ocultar da MegaBio'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${eye}</svg></button><button type="button" class="record-icon record-trash" data-record-delete="${root}" data-record-ref="${ref}" aria-label="Excluir ${title}" title="Excluir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></svg></button></div>
      </article>`;
    }
    function paintStats(){
      main.querySelectorAll('[data-record-stats]').forEach(node=>{
        const root=node.dataset.recordStats,item=record(root,node.dataset.recordRef),stats=item&&getStats?.(schemas[root].view,item);
        node.textContent=stats?stats.clicks.toLocaleString('pt-BR')+(stats.clicks===1?' clique':' cliques'):'';
      });
    }
    function render(root){
      const schema=schemas[root],container=document.getElementById('view-'+schema.view);if(!container)return;
      state[root]||={query:'',sort:'position',filter:'all'};
      const all=values(root),query=state[root].query.toLocaleLowerCase('pt-BR');
      const filter=root==='stays'?state[root].filter||'all':'all';
      let rows=all.map((item,index)=>({item,index})).filter(({item})=>(filter==='all'||contact.stayType(item)===filter)&&[item.title,item.label,item.description,item.url,item.instagram].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(query)));
      if(state[root].sort==='name')rows.sort((a,b)=>name(a.item).localeCompare(name(b.item),'pt-BR'));
      const movable=!!onMove&&all.length>1&&!query&&filter==='all'&&state[root].sort==='position';
      const counts=root==='stays'?all.reduce((total,item)=>{total[contact.stayType(item)]++;return total;},{airbnb:0,direct:0,link:0}):null;
      const filterSelect=counts?`<select data-record-filter="${root}" aria-label="Filtrar por tipo de reserva"><option value="all">Todas (${all.length})</option><option value="airbnb" ${filter==='airbnb'?'selected':''}>Airbnb (${counts.airbnb})</option><option value="direct" ${filter==='direct'?'selected':''}>Reserva direta (${counts.direct})</option>${counts.link||filter==='link'?`<option value="link" ${filter==='link'?'selected':''}>Outro link (${counts.link})</option>`:''}</select>`:'';
      container.innerHTML=`<div class="collection-toolbar"><label class="collection-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input type="search" data-record-search="${root}" value="${esc(state[root].query)}" placeholder="Buscar ${schema.title.toLowerCase()}" aria-label="Buscar ${schema.title.toLowerCase()}"></label>${filterSelect}<select data-record-sort="${root}" aria-label="Ordenar ${schema.title.toLowerCase()}"><option value="position" ${state[root].sort==='position'?'selected':''}>Ordem na MegaBio</option><option value="name" ${state[root].sort==='name'?'selected':''}>Nome A–Z</option></select>${layoutToggle(root)}<button type="button" class="button orange" data-record-add="${root}"><span aria-hidden="true">+</span> Adicionar ${schema.one}</button></div><div class="collection-meta"><div class="collection-summary"><span class="collection-count">${all.length}</span><span>${all.length===1?'item':'itens'}${query||filter!=='all'?` · ${rows.length} ${filter!=='all'&&!query?'neste filtro':'na busca'}`:''}</span></div><span>${movable?`Arraste ${layoutOf(root)==='list'?'uma linha':'um cartão'} ou use as setas para mudar a ordem na MegaBio`:''}</span></div><div class="record-list" data-list="${root}" data-layout="${layoutOf(root)}">${rows.length?rows.map(({item,index})=>card(root,item,index,movable,all.length)).join(''):`<div class="collection-empty"><span class="collection-empty-icon" aria-hidden="true">＋</span><h3>${all.length?'Nenhum resultado encontrado':'Sua lista começa aqui'}</h3><p>${all.length?'Tente buscar por outro nome ou limpe a pesquisa.':`Adicione seu primeiro ${schema.one} e organize o conteúdo da MegaBio.`}</p>${all.length?`<button class="button" type="button" data-clear-search="${root}">Limpar busca</button>`:`<button class="button orange" type="button" data-record-add="${root}">Adicionar ${schema.one}</button>`}</div>`}</div>${root==='socials'?'<div class="card contact-editor-card"><div class="editor-card-heading"><span class="editor-step">↗</span><div><h3>Contato comercial</h3><p>O canal de contato da sua MegaBio.</p></div></div><div id="contact-fields"></div></div>':''}`;
      if(root==='socials'&&renderContact)renderContact();
      paintStats();
    }
    function focusList(){if(!editor)return;const schema=schemas[editor.root],row=[...main.querySelectorAll('[data-record-edit]')].find(button=>button.dataset.recordEdit===editor.root&&button.dataset.recordRef===editor.ref),target=row||document.querySelector(`[data-record-add="${editor.root}"]`)||document.getElementById('view-'+schema.view);target?.focus({preventScroll:true});}
    function close(){hide(dialog);focusList();editor=null;changed=false;}
    function requestClose(){if(isBusy()||saving)return;if(changed){dialog.querySelector('.discard-confirm').hidden=false;}else close();}
    function shopFields(){if(!editor||editor.root!=='products')return;const list=dialog.querySelector('#record-shops');list.innerHTML=(editor.draft.links||[]).map(shop=>`<div class="shop-record"><details ${shop._editing?'open':''}><summary><span>${esc(shop.label||'Nova loja')}</span><span>Editar</span></summary><label class="item-visibility-switch"><input type="checkbox" role="switch" data-shop-id="${esc(shop._id)}" data-shop-key="active" ${shop.active!==false?'checked':''}>Exibir link desta loja</label><div class="fields"><div class="field"><label>Nome da loja<input data-shop-id="${esc(shop._id)}" data-shop-key="label" value="${esc(shop.label||'')}" required></label></div><div class="field" data-when="link"><label>Link da loja<input data-shop-id="${esc(shop._id)}" data-shop-key="url" value="${esc(shop.url||'')}" inputmode="url"></label></div>${contactFields(shop,true)}</div></details><button class="button record-trash" type="button" data-record-remove-shop="${esc(shop._id)}">Excluir loja</button></div>`).join('')||'<p class="hint">Nenhuma loja adicionada.</p>';syncDestinations();}
    function paintSocialIcon(){if(editor?.root==='socials')dialog.querySelector('.social-icon-preview').innerHTML=socialIcons.render(editor.draft);}
    function paintCard(){paintLive();if(editor?.root!=='highlights')return;const node=dialog.querySelector('#highlight-card-preview');if(!node)return;const item=editor.draft,url=window.CNM_PROFILE.mediaUrl(item.image);node.innerHTML=`${url?`<img src="${esc(url)}" alt="">`:'<div class="highlight-preview-placeholder">Imagem</div>'}<span class="highlight-copy"><span class="label">${esc(item.label||'Destaque')}</span><strong>${esc(item.title||'Título do destaque')}</strong><span class="highlight-preview-description">${esc(item.description||'A descrição do destaque aparece aqui.')}</span></span><span class="highlight-arrow" aria-hidden="true">↗</span>`;window.CNM_PROFILE.applyHighlightCard(node,item.card);const c=window.CNM_PROFILE.highlightCard(item.card);dialog.querySelector('#card-contrast-note').textContent=c.customColors&&window.CNM_PROFILE.contrast(c.background,c.text)<4.5?'Ajuste o texto ou o fundo para melhorar o contraste.':'';}
    let live=null;
    function paintLive(){
      if(!editor||!mountPreview)return;
      live||=mountPreview(dialog.querySelector('#record-preview'));
      live?.paint({profile:{...getData().profile,sections:undefined},[editor.root]:[{...editor.draft,active:true}]});
      const contactless=editor.root==='socials'&&!safeUrl(contact.destination(editor.draft));
      dialog.querySelector('#record-preview-note').textContent=contactless?'Informe o link para ver o botão.':editor.draft.active===false?'Este item está oculto para os visitantes.':'';
    }
    function open(root,ref){
      const schema=schemas[root];if(!schema||!can(schema.view)||isBusy())return;
      const source=ref?record(root,ref):null;if(ref&&!source)return;
      editor={root,ref,draft:structuredClone(source||{_id:crypto.randomUUID(),active:true,title:'',label:'',description:'',url:'',image:'',facts:[],links:[],linkLabel:'Guia do destino'})};changed=false;
      if(root==='products')editor.draft.links=(editor.draft.links||[]).map(shop=>({...shop,_id:shop._id||crypto.randomUUID()}));
      if(root==='stays'&&!source){editor.draft.bookingType=state.stays?.filter&&state.stays.filter!=='all'?state.stays.filter:'airbnb';editor.draft.directChannel='instagram';editor.draft.instagram='@'+contact.DIRECT_HANDLE;}
      dialog.querySelector('#record-dialog-title').textContent=(source?'Editar ':'Adicionar ')+schema.one;
      dialog.querySelector('.record-editor-message').textContent='';dialog.querySelector('.discard-confirm').hidden=true;
      dialog.querySelector('#record-dialog-body').innerHTML=`<label class="item-visibility-switch"><input type="checkbox" role="switch" data-record-active ${editor.draft.active!==false?'checked':''}><span><strong>Visível na MegaBio</strong></span></label>${root==='stays'?bookingFields(editor.draft):''}${root!=='socials'?mediaField('draft.image',editor.draft.image,schema.view):''}<div class="fields">${schema.fields.filter(([key])=>key!=='url').map(([key,label,required,type])=>`<div class="field${type==='textarea'?' full':''}"><label for="record-${key}">${label}</label>${type==='textarea'?`<textarea id="record-${key}" data-record-field="${key}">${esc(editor.draft[key]||'')}</textarea>`:`<input id="record-${key}" data-record-field="${key}" value="${esc(Array.isArray(editor.draft[key])?editor.draft[key].join(', '):editor.draft[key]||'')}" ${required?'required':''}>`}</div>`).join('')}${root==='socials'?socialIconField(editor.draft):''}</div>${root==='stays'?'':`<div class="fields">${contactFields(editor.draft)}<div class="field" data-when="link"><label for="record-url">${schema.fields.find(([key])=>key==='url')[1]}</label><input id="record-url" data-record-field="url" value="${esc(editor.draft.url||'')}" inputmode="url" placeholder="https://"></div></div>`}${root==='products'?'<div class="shop-list-heading"><div><h3>Lojas e links</h3><p>Edite as lojas deste produto.</p></div><button class="button" type="button" data-record-add-shop>+ Adicionar loja</button></div><div id="record-shops"></div><p class="hint">Lojas excluídas vão para a lixeira quando você salvar o produto.</p>':''}`;
      if(root==='highlights'){editor.draft.card=window.CNM_PROFILE.highlightCard(editor.draft.card);dialog.querySelector('#record-dialog-body').insertAdjacentHTML('beforeend',`<div class="highlight-card-editor">${window.CNM_PROFILE.highlightCardFields(editor.draft.card)}</div>`);}shopFields();syncDestinations();show(dialog);dialog.querySelector('.record-dialog-main').scrollTop=0;dialog.querySelector('#record-dialog-body').scrollTop=0;paintCard();
    }
    dialog.addEventListener('cancel',event=>{event.preventDefault();requestClose();});
    deleteDialog.addEventListener('cancel',event=>{if(saving){event.preventDefault();}});
    main.addEventListener('input',event=>{
      const target=event.target;
      if(target.dataset.recordSearch){const root=target.dataset.recordSearch,selection=target.selectionStart;state[root].query=target.value;render(root);const replacement=main.querySelector(`[data-record-search="${root}"]`);replacement.focus();try{replacement.setSelectionRange(selection,selection);}catch(_){}return;}
      if(!editor||!dialog.contains(target))return;
      if(target.dataset.recordField==='phone'||target.dataset.shopKey==='phone')contact.preparePhoneInput(target);
      if(target.matches('[data-record-active]')){editor.draft.active=target.checked;changed=true;paintLive();}
      if(target.dataset.recordField){editor.draft[target.dataset.recordField]=target.value;if(['url','phone'].includes(target.dataset.recordField))dialog.querySelectorAll(`[data-record-field="${target.dataset.recordField}"]`).forEach(input=>{if(input!==target)input.value=target.value;});changed=true;syncDestinations();paintCard();paintSocialIcon();}
      if(target.dataset.recordCard&&editor.root==='highlights'){editor.draft.card[target.dataset.recordCard]=target.type==='checkbox'?target.checked:target.value;if(['background','text','border'].includes(target.dataset.recordCard)){editor.draft.card.customColors=true;dialog.querySelector('[data-record-card="customColors"]').checked=true;}changed=true;paintCard();}
      if(target.dataset.shopId){const shop=editor.draft.links.find(item=>item._id===target.dataset.shopId);if(shop){shop[target.dataset.shopKey]=target.type==='checkbox'?target.checked:target.value;changed=true;syncDestinations();paintLive();}}
      if(target.matches('[data-image-url]')){editor.draft.image=target.value;changed=true;paintCard();previewMedia(target.closest('[data-image-editor]'),target.value);}
    });
    main.addEventListener('change',event=>{if(event.target.dataset.recordSort){const root=event.target.dataset.recordSort;state[root].sort=event.target.value;render(root);}if(event.target.dataset.recordFilter){const root=event.target.dataset.recordFilter;state[root].filter=event.target.value;render(root);main.querySelector(`[data-record-filter="${root}"]`)?.focus();}});
    async function move(root,from,to){
      if(!schemas[root]||!can(schemas[root].view)||isBusy()||saving||from<0||from===to)return false;
      saving=true;
      try{await onMove(root,from,to);render(root);return true;}
      catch(error){notify(error.message||'Não foi possível mudar a ordem.');return false;}
      finally{saving=false;}
    }
    let dragged=null;
    const dropTarget=event=>{const row=event.target.closest?.('.record-row');return dragged&&row&&row!==dragged&&row.dataset.root===dragged.dataset.root?row:null;};
    const clearDrop=()=>main.querySelectorAll('.is-drop').forEach(row=>row.classList.remove('is-drop'));
    main.addEventListener('dragstart',event=>{const row=event.target.closest?.('.record-row[draggable]');if(!row)return;dragged=row;row.classList.add('is-dragging');event.dataTransfer.effectAllowed='move';event.dataTransfer.setData('text/plain','');});
    main.addEventListener('dragover',event=>{const row=dropTarget(event);if(!row)return;event.preventDefault();if(!row.classList.contains('is-drop')){clearDrop();row.classList.add('is-drop');}});
    main.addEventListener('drop',event=>{const row=dropTarget(event);if(!row)return;event.preventDefault();move(row.dataset.root,Number(dragged.dataset.index),Number(row.dataset.index));});
    main.addEventListener('dragend',()=>{dragged?.classList.remove('is-dragging');dragged=null;clearDrop();});
    main.addEventListener('click',async event=>{
      const target=event.target;
      const layoutButton=target.closest('[data-record-layout]');if(layoutButton){const root=layoutButton.dataset.recordLayoutRoot;setLayout(root,layoutButton.dataset.recordLayout);render(root);main.querySelector(`[data-record-layout-root="${root}"][data-record-layout="${layoutOf(root)}"]`)?.focus();return;}
      if(target.closest('[data-close-record]')){requestClose();return;}
      if(target.closest('[data-continue-record]')){dialog.querySelector('.discard-confirm').hidden=true;return;}
      if(target.closest('[data-discard-record]')){close();return;}
      if(target.closest('[data-reset-card]')&&editor?.root==='highlights'){editor.draft.card=window.CNM_PROFILE.highlightCard();dialog.querySelectorAll('[data-record-card]').forEach(input=>{const value=editor.draft.card[input.dataset.recordCard];if(input.type==='checkbox')input.checked=value;else input.value=value;});changed=true;paintCard();return;}
      const add=target.closest('[data-record-add]');if(add){open(add.dataset.recordAdd);return;}
      const arrow=target.closest('[data-record-move]');
      if(arrow){
        const root=arrow.dataset.recordMove,step=Number(arrow.dataset.step),from=values(root).indexOf(record(root,arrow.dataset.recordRef));
        if(!await move(root,from,from+step))return;
        const button=main.querySelectorAll(`[data-record-move="${root}"][data-step="${step}"]`)[from+step];
        (button?.disabled?button.parentElement.querySelector('button:not(:disabled)'):button)?.focus({preventScroll:true});
        return;
      }
      const visibility=target.closest('[data-record-toggle]');if(visibility){const root=visibility.dataset.recordToggle,schema=schemas[root];if(!schema||!can(schema.view)||isBusy()||saving)return;const ref=visibility.dataset.recordRef,item=record(root,ref);if(!item)return;saving=true;visibility.disabled=true;try{const next={...structuredClone(item),active:item.active===false};await onCommit(root,ref,next);render(root);notify(next.active?'Item reativado na MegaBio.':'Item ocultado. Os dados foram preservados.');}catch(error){notify(error.message||'Não foi possível alterar a visibilidade.');}finally{saving=false;visibility.disabled=false;}return;}
      const edit=target.closest('[data-record-edit]');if(edit){open(edit.dataset.recordEdit,edit.dataset.recordRef);return;}
      const clear=target.closest('[data-clear-search]');if(clear){state[clear.dataset.clearSearch].query='';state[clear.dataset.clearSearch].filter='all';render(clear.dataset.clearSearch);return;}
      const remove=target.closest('[data-record-delete]');if(remove){const root=remove.dataset.recordDelete,schema=schemas[root];if(!can(schema.view)||isBusy())return;deleteTarget={root,ref:remove.dataset.recordRef,item:record(root,remove.dataset.recordRef)};if(!deleteTarget.item)return;deleteDialog.querySelector('#delete-dialog-copy').textContent='“'+name(deleteTarget.item)+'” será removido da lista publicada.';deleteDialog.querySelector('.delete-message').textContent='';show(deleteDialog);return;}
      if(target.closest('[data-cancel-delete]')){if(!saving)hide(deleteDialog);return;}
      if(target.closest('[data-confirm-delete]')){
        if(!deleteTarget||saving||isBusy())return;saving=true;const button=deleteDialog.querySelector('[data-confirm-delete]');button.disabled=true;
        try{await onDelete(deleteTarget.root,deleteTarget.item);hide(deleteDialog);render(deleteTarget.root);notify('Item movido para a lixeira.');}catch(error){deleteDialog.querySelector('.delete-message').textContent=error.message||'Não foi possível excluir.';}finally{saving=false;button.disabled=false;}return;
      }
      if(target.closest('[data-record-add-shop]')&&editor?.root==='products'){editor.draft.links.push({_id:crypto.randomUUID(),label:'',url:'',active:true,_editing:true});changed=true;shopFields();return;}
      const shopRemove=target.closest('[data-record-remove-shop]');if(shopRemove&&editor?.root==='products'){editor.draft.links=editor.draft.links.filter(item=>item._id!==shopRemove.dataset.recordRemoveShop);changed=true;shopFields();paintLive();return;}
      // O cartão inteiro abre o editor com o mouse; no teclado, o botão Editar.
      const row=target.closest('.record-row');if(row&&!target.closest('button,a')&&!getSelection()?.toString())row.querySelector('[data-record-edit]').click();
    });
    dialog.querySelector('form').addEventListener('submit',async event=>{
      event.preventDefault();event.stopPropagation();if(!editor||saving||isBusy())return;
      const message=dialog.querySelector('.record-editor-message'),item=structuredClone(editor.draft),schema=schemas[editor.root];
      if(editor.root==='stays'){
        const bookingError=contact.stayError(item);if(bookingError){message.textContent=bookingError;return;}
        item.bookingType=contact.stayType(item);
        if(item.bookingType==='direct'){item.directChannel=item.directChannel==='whatsapp'?'whatsapp':'instagram';item.instagram='@'+(contact.instagramHandle(item.instagram)||contact.DIRECT_HANDLE);}
      }else{const contactError=contact.error(item,{required:editor.root!=='products'});if(contactError){message.textContent=contactError;return;}}
      if(item.linkType!=='whatsapp'&&item.bookingType!=='direct'&&item.url&&!safeUrl(item.url)){message.textContent='Informe um link com https:// ou um caminho válido.';return;}
      if(schema.fields.some(([key,,required])=>required&&!String(item[key]||'').trim())){message.textContent='Preencha os campos obrigatórios.';return;}
      if(editor.root==='products'&&(item.links||[]).some(shop=>!shop.label.trim()||contact.error(shop,{required:true})||!safeUrl(contact.destination(shop)))){message.textContent='Informe o nome e um link ou WhatsApp válido de cada loja.';return;}
      if(editor.root==='socials')item.icon=socialIcons.normalize(item.icon);
      if(editor.root==='highlights')item.card=window.CNM_PROFILE.highlightCard(item.card);
      if(typeof item.facts==='string')item.facts=item.facts.split(',').map(value=>value.trim()).filter(Boolean);
      if(item.links)item.links=item.links.map(({_editing,...shop})=>shop);
      saving=true;const buttons=[...dialog.querySelectorAll('button')];buttons.forEach(button=>button.disabled=true);message.textContent='Salvando item…';
      try{await onCommit(editor.root,editor.ref,item);const root=editor.root;if(!editor.ref)state[root].query='';changed=false;close();render(root);notify('Item salvo na MegaBio.');}catch(error){message.textContent=error.message||'Não foi possível salvar.';}finally{saving=false;buttons.forEach(button=>button.disabled=false);}
    });
    return {open,paintStats,isList:view=>Object.values(schemas).some(schema=>schema.view===view),renderAll(){Object.keys(schemas).forEach(render);},render,mediaContext(input){if(!editor||!dialog.contains(input))return null;return {section:schemas[editor.root].view,set(value){editor.draft.image=value;changed=true;paintCard();}};},closeOnLogout(){hide(dialog);hide(deleteDialog);editor=null;deleteTarget=null;changed=false;},schemas};
  }
  window.CNM_RECORDS={create};
})();
