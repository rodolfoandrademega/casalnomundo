/* Painel administrativo: lógica principal (antes inline em painel.html, movida para permitir uma CSP sem scripts inline). */
  (()=>{
    const KEY='cnm.pageData.v1';let defaults,data,dirty=false,map,supabaseClient=null,supabaseAdmin=false;
    let tutorialUserId='local';
    let panelAccess=window.CNM_PERMISSIONS.access(),baseline={},contentRevision=null,managementReady=false,contentBusy=false,lastSaveError='';
    const titles={'reports-general':['Relatórios gerais','Compare os resultados de cada canal no mesmo período.'],'reports-site':['Relatório do Site','Acompanhe as páginas visitadas e os cliques nos botões do Site.'],media:['Acervo autoral','Fotos e vídeos com originais privados e prévias protegidas.'],website:['Site','Crie seu site de hospedagens, destinos e ofertas.'],trash:['Lixeira','Conteúdos preservados para consulta e recuperação por acessos nativos.'],activity:['Acessos e atividades','Histórico de acessos, alterações e recuperações no painel.'],users:['Usuários e permissões','Cadastre pessoas e defina o acesso de cada uma.'],overview:['Visão geral','Acompanhe visitas e cliques da MegaBio e do Site no mesmo período.'],profile:['Perfil e aparência','Personalize sua MegaBio, do nome às cores e à capa.'],stay:['Hospedagens','Anúncios do Airbnb e indicações com reserva direta pelo @casalhospeda.'],destinations:['Destinos','Adicione, remova e reorganize os lugares recomendados.'],products:['Produtos','Gerencie vários produtos e links de compra.'],highlights:['Destaques','Crie chamadas visuais para links importantes.'],socials:['Redes e contato','Gerencie seus perfis e o contato comercial.'],reports:['Relatório da MegaBio','Acompanhe cliques, exibições e regiões compartilhadas.']};
    const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const dashboard=window.CNM_ANALYTICS.dashboard(document.getElementById('view-overview'),{onRefresh:()=>refreshReport(true),onPeriodChange:()=>refreshReport(),canEdit:section=>panelAccess.can(section)});
    let analyticsRequest=0,analyticsCache=null,paintedAnalytics=null;
    const imageField=(path,value,section=null)=>{
      const id='image-'+path.replaceAll('.','-'),url=window.CNM_IMAGES.previewUrl(value),video=path==='profile.video';
      const key=section||window.CNM_PERMISSIONS.keys[path.split('.')[0]],format=window.CNM_IMAGES.formatFor(key),tips={website:'Use fotos horizontais e nítidas. A imagem mantém a proporção original, sem cortes, e é otimizada para telas de alta resolução.',profile:'Mantenha rostos e elementos importantes no centro. A capa pode ser recortada nas laterais no celular.',stay:'Prefira uma foto do ambiente, sem textos nas bordas. No celular, ela aparece acima das informações.',destinations:'Centralize o lugar em foco e evite textos na imagem. O enquadramento acompanha o tamanho do card.',products:'Use fundo limpo, produto inteiro e margem ao redor. O produto é ajustado sem cortes.',highlights:'Centralize o logo ou a imagem e deixe boa margem nas laterais. Coloque as chamadas no título do destaque, evitando textos pequenos na imagem.'};
      const limits=window.CNM_IMAGES,mb=bytes=>Math.round(bytes/1048576),ideal=format.fit==='inside'?'Ideal: 2400 px ou mais no lado maior':`Ideal: ${format.width} × ${format.height} px ou maior`;
      const guidance=`<div class="image-size-guide" id="${id}-guide"><strong>${ideal} <span>${esc(format.label)}</span></strong><p>${esc(tips[key]||tips.website)}</p>${!video?`<small>JPG, PNG, WebP, HEIC (iPhone) ou GIF · até ${mb(limits.MAX_INPUT_BYTES)} MB. Ao enviar, a foto é redimensionada e otimizada automaticamente, em alta qualidade e sem ampliar fotos pequenas; GIFs mantêm a animação (até ${mb(limits.MAX_GIF_BYTES)} MB).</small>`:'<small>MP4 ou WebM · até 25 MB. O vídeo mantém o formato original.</small>'}</div>`;
      return `<div class="field image-editor" data-image-editor="${esc(path)}"><label for="${id}">${video?'Vídeo principal':'Imagem'}</label><div class="image-upload"><div class="image-preview${url?'':' is-empty'}">${video?`<video data-video-preview src="${esc(url)}" controls playsinline preload="metadata" aria-label="Prévia do vídeo" ${url?'':'hidden'}></video>`:`<img data-image-preview src="${esc(url)}" alt="Prévia da imagem" ${url?'':'hidden'} loading="lazy">`}</div><div class="image-upload-copy"><strong>${video?'Seu próximo capítulo em movimento':'Escolha uma imagem'}</strong><p>Envie do computador ou celular.</p><div class="image-upload-actions"><button class="button" type="button" data-pick-image="${id}">${video?'Enviar vídeo':'Enviar imagem'}</button><button class="button" type="button" data-clear-image ${value?'':'hidden'}>Remover</button><input id="${id}-file" type="file" accept="${video?'video/mp4,video/webm':window.CNM_IMAGES.ACCEPT}" aria-describedby="${id}-guide" data-image-section="${esc(key||'')}" data-upload-kind="${video?'video':'image'}" data-upload-path="${esc(path)}" hidden></div></div></div>${guidance}<details class="image-url"><summary>${video?'Usar um link de vídeo':'Usar um link de imagem'}</summary><input id="${id}" data-path="${esc(path)}" data-image-url value="${esc(value)}" placeholder="https://..." aria-describedby="${id}-guide" aria-label="Link ${video?'do vídeo':'da imagem'}"></details><p class="image-message" role="status" aria-live="polite"></p></div>`;
    };
    const field=(label,path,value,wide=false,area=false)=>(path.endsWith('.image')||path==='profile.video')?imageField(path,value):`<div class="field${wide?' full':''}"><label for="field-${esc(path)}">${esc(label)}</label>${area?`<textarea id="field-${esc(path)}" data-path="${esc(path)}">${esc(value)}</textarea>`:`<input id="field-${esc(path)}" data-path="${esc(path)}" value="${esc(value)}">`}</div>`;
    let uploadingImage=false;
    const previewTools={profileTools:window.CNM_PROFILE,contact:window.CNM_CONTACT,icons:window.CNM_SOCIAL_ICONS,mediaUrl:value=>window.CNM_PROFILE.mediaUrl(value)};
    let lastReport=null;
    const recordStats=(view,item)=>lastReport&&window.CNM_ANALYTICS.itemStats(lastReport,view,view==='stay'?[window.CNM_CONTACT.stayTrackingUrl(item,(data.stays||[]).indexOf(item))]:[item,...(item.links||[])].map(window.CNM_CONTACT.destination));
    const records=window.CNM_RECORDS.create({main:document.querySelector('.main'),getData:()=>data,can:section=>panelAccess.can(section),mediaField:(...args)=>imageField(...args),previewMedia:(...args)=>updateImagePreview(...args),onCommit:commitRecord,onMove:moveRecord,getStats:recordStats,mountPreview:frame=>window.CNM_PREVIEW?.mount(frame,{single:true,tools:previewTools}),onDelete:trashRecord,isBusy:()=>uploadingImage||contentBusy,notify,renderContact:()=>{renderFields('contact-fields',[['Texto do botão','contact.label',data.contact.label],['URL','contact.url',data.contact.url,true]]);document.getElementById('contact-fields').insertAdjacentHTML('beforeend',`<label class="item-visibility-switch"><input type="checkbox" role="switch" data-path="contact.active" ${data.contact.active!==false?'checked':''}>Exibir contato comercial na MegaBio</label>`);}});
    const premiumEditor=window.CNM_PREMIUM_EDITOR.create({container:document.getElementById('view-media'),getClient:()=>supabaseClient,isNative:()=>panelAccess.native,getData:()=>data,notify,onChannel:channel=>setView('media',channel)});
    const websiteEditor=window.CNM_WEBSITE_EDITOR.create({getTutorialScope:()=>tutorialUserId,onManageMedia:()=>setView('media'),container:document.getElementById('view-website'),getData:()=>data,canEdit:()=>panelAccess.can('website'),canManageMedia:()=>panelAccess.native,onChange:site=>{if(panelAccess.can('website')){data.website=site;markDirty();}},onSave:()=>save(['website']),mediaField:(...args)=>imageField(...args),isBusy:()=>uploadingImage||contentBusy,notify});
    const nativeCenter=window.CNM_NATIVE_CENTER.create({getClient:()=>supabaseClient,isNative:()=>panelAccess.native,onRestore:restoreRecord,onMetrics:trashMetrics,notify});
    const panelGuide=window.CNM_PANEL_GUIDE?.create({
      host:document.getElementById('panel-guide'),
      main:document.getElementById('main-content'),
      toggle:document.getElementById('panel-guide-toggle'),
      getScope:()=>tutorialUserId,
      can:section=>panelAccess.can(section),
      title:section=>titles[section][0],
      go:setView,
      closeMenu:()=>window.CNM_MOBILE.close({restoreFocus:false})
    });

    function updateImagePreview(editor,value){const media=editor.querySelector('[data-image-preview],[data-video-preview]'),url=window.CNM_IMAGES.previewUrl(value);media.hidden=!url;if(url)media.src=url;else media.removeAttribute('src');media.parentElement.classList.toggle('is-empty',!url);editor.querySelector('[data-clear-image]').hidden=!value;if(editor.dataset.imageEditor.startsWith('profile.'))paintProfile();}
    function paintProfile(){
      const container=document.getElementById('view-profile');if(!data?.profile||!container.querySelector('#profile-preview'))return;
      window.CNM_PROFILE.paintPreview(container,data.profile);
      const video=data.profile.heroType==='video';container.querySelector('[data-video-field]').hidden=!video;
      container.querySelector('[data-image-editor="profile.image"]>label').textContent=video?'Imagem de apresentação antes do play':'Imagem principal';
      container.querySelectorAll('[name="cover-type"]').forEach(input=>input.checked=input.value===(video?'video':'image'));
      const c=window.CNM_PROFILE.colors(data.profile.colors);container.querySelectorAll('[data-color-preset]').forEach(button=>button.setAttribute('aria-pressed',String(Object.keys(c).every(key=>c[key]===window.CNM_PROFILE.PRESETS[button.dataset.colorPreset].colors[key]))));
      const lowContrast=window.CNM_PROFILE.contrast(c.text,c.background)<4.5;container.querySelector('#color-contrast-note').textContent=lowContrast?'Texto e fundo estão com pouco contraste. Escolha cores mais diferentes para facilitar a leitura.':'As cores são aplicadas à MegaBio. O painel mantém sua identidade de gestão.';
    }
    function setProfileColors(colors){
      data.profile.colors=window.CNM_PROFILE.colors(colors);
      document.querySelectorAll('[data-color-text]').forEach(input=>{input.value=data.profile.colors[input.dataset.colorText];input.setCustomValidity('');});
      document.querySelectorAll('input[type="color"][data-path^="profile.colors."]').forEach(input=>input.value=data.profile.colors[input.dataset.path.split('.').at(-1)]);paintProfile();markDirty();
    }
    document.querySelector('.main').addEventListener('error',e=>{if(e.target.matches('[data-image-preview],[data-video-preview]')){e.target.hidden=true;e.target.parentElement.classList.add('is-empty');}},true);
    document.querySelector('.main').addEventListener('change',async e=>{
      const input=e.target;if(!input.matches('[data-upload-path]'))return;
      const draftMedia=records.mediaContext(input),file=input.files?.[0],section=draftMedia?.section||input.dataset.imageSection||window.CNM_PERMISSIONS.keys[input.dataset.uploadPath.split('.')[0]],storageSection=input.dataset.uploadPath.startsWith('website.')?'website':section;if(!file||uploadingImage||!panelAccess.can(storageSection))return;
      const editor=input.closest('[data-image-editor]'),message=editor.querySelector('.image-message'),urlInput=editor.querySelector('[data-image-url]'),controls=[...document.querySelectorAll('.main button,.main input[type="file"]')].map(el=>[el,el.disabled]);
      uploadingImage=true;controls.forEach(([el])=>el.disabled=true);urlInput.readOnly=true;editor.querySelector('.image-upload').setAttribute('aria-busy','true');message.dataset.error='false';message.textContent=input.dataset.uploadKind==='video'?'Enviando vídeo. Aguarde a conclusão…':'Otimizando a imagem…';let prepared=null;
      try{
        const url=await window.CNM_IMAGES.upload(file,{client:supabaseClient,admin:panelAccess.can(storageSection),local:localMode,section,storageSection,allowVideo:input.dataset.uploadKind==='video',onPrepared:info=>{prepared=info;message.textContent='Enviando imagem otimizada…';}});
        if(draftMedia)draftMedia.set(url);else{setPath(data,input.dataset.uploadPath,url);markDirty();}urlInput.value=url;updateImagePreview(editor,url);if(input.dataset.uploadPath.startsWith('website.'))websiteEditor.preview();message.textContent=(prepared?window.CNM_IMAGES.describe(prepared)+' ':'')+(draftMedia?'Arquivo enviado. Salve o item para publicar.':'Arquivo enviado. Clique em Salvar alterações para publicar.');
      }catch(error){message.dataset.error='true';message.textContent=error.message || 'Não foi possível enviar a imagem. Tente novamente.';}
      finally{uploadingImage=false;controls.forEach(([el,disabled])=>el.disabled=disabled);urlInput.readOnly=false;editor.querySelector('.image-upload').removeAttribute('aria-busy');input.value='';}
    });
    const box=(title,id)=>`<div class="card"><h3>${title}</h3><div id="${id}"></div></div>`;
    const renderFields=(id,fields)=>document.getElementById(id).innerHTML=fields.map(f=>field(...f)).join('');
    const sitePanelNames={identity:'Identidade e publicação',hero:'Capa e apresentação',sections:'Categorias e indicações',contact:'Sobre e contato'};
    const mediaChannelNames={megabio:'Acervo da MegaBio',site:'Acervo do Site'};
    const subNames=view=>view==='media'?mediaChannelNames:sitePanelNames;
    const reportViews=new Set(['overview','reports-general','reports','reports-site']);
    let activeView;
    function setView(name, sitePanel=''){
      if(!panelAccess.can(name)||!Object.hasOwn(titles,name))return;
      if(!Object.hasOwn(subNames(name),sitePanel))sitePanel=name==='media'?'site':'';
      const previous=activeView,previousChannel=premiumEditor.channel();
      activeView=name;
      // O endereço guarda a tela aberta: recarregar ou usar Voltar mantém o lugar.
      if(location.hash.slice(1)!==name)history[previous?'pushState':'replaceState'](null,'',location.pathname+location.search+'#'+name);
      if(name!=='reports')disposeMap();
      document.querySelectorAll('.view').forEach(view=>view.classList.toggle('active',view.id==='view-'+name));
      document.querySelectorAll('#menu [data-view]').forEach(button=>{
        const active=button.dataset.view===name&&((name!=='website'&&name!=='media')||(button.dataset.sitePanel||'')===sitePanel);
        button.classList.toggle('active',active);
        if(active)button.closest('details')?.setAttribute('open','');
        button.setAttribute('aria-current',active?'page':'false');
      });
      const [heading,description]=titles[name];
      const title=(name==='website'||name==='media')&&sitePanel?subNames(name)[sitePanel]:heading;
      document.getElementById('page-title').textContent=title;
      document.getElementById('page-lead').textContent=description;
      window.CNM_MOBILE.sectionChanged(title);
      if(name==='website')websiteEditor.showPanel(sitePanel);
      else if(previous==='website')websiteEditor.clear();
      if(name==='media'&&(previous!=='media'||previousChannel!==sitePanel))premiumEditor.render(sitePanel);
      else if(previous==='media'&&name!=='media')premiumEditor.clear();
      if((name==='trash'||name==='activity')&&name!==previous)nativeCenter.open(name);
      if(reportViews.has(name)||(!paintedAnalytics&&records.isList(name)))refreshReport();
      if(name==='overview')paintHomePreview();
      panelGuide?.setView(name);
    }
    function render(){
      document.querySelector('.sidebar-profile strong').textContent=data.profile.name||'MegaBio';document.querySelector('.sidebar-profile span').textContent=panelAccess.native?'Acesso nativo':'Acesso por permissões';
      document.getElementById('view-profile').innerHTML=`<div class="profile-workspace"><div class="profile-editor"><div class="card"><div class="editor-card-heading"><span class="editor-step">01</span><div><h3>Informações do perfil</h3><p>Como sua marca aparece na MegaBio.</p></div></div><div id="profile-fields"></div><p class="hint">O título da aba é independente do nome do perfil. Alterar um não modifica o outro.</p></div><div class="card"><div class="editor-card-heading"><span class="editor-step">02</span><div><h3>Sua imagem de apresentação</h3><p>Escolha uma foto ou conte sua história em vídeo.</p></div></div><fieldset class="cover-options"><legend class="sr-only">Formato da capa</legend><label><input type="radio" name="cover-type" data-path="profile.heroType" value="image" ${data.profile.heroType!=='video'?'checked':''}><span><strong>Imagem</strong><small>Uma foto que representa você</small></span></label><label><input type="radio" name="cover-type" data-path="profile.heroType" value="video" ${data.profile.heroType==='video'?'checked':''}><span><strong>Vídeo</strong><small>Movimento, com controle de play</small></span></label></fieldset><div data-video-field ${data.profile.heroType==='video'?'':'hidden'}>${imageField('profile.video',data.profile.video)}</div>${imageField('profile.image',data.profile.image)}<p class="hint">No modo vídeo, a imagem aparece antes do play e como alternativa se o vídeo não carregar. O vídeo não toca automaticamente.</p></div><div class="card"><div class="editor-card-heading"><span class="editor-step">03</span><div><h3>Paleta de cores</h3><p>Comece com uma combinação ou escolha cada cor.</p></div></div>${window.CNM_PROFILE.colorFields(data.profile)}</div><div class="card"><div class="editor-card-heading"><span class="editor-step">04</span><div><h3>Seções da MegaBio</h3><p>Escolha o que aparece e personalize os títulos.</p></div></div>${window.CNM_PROFILE.sectionFields(data.profile)}</div></div><aside class="profile-live-preview" aria-label="Prévia da MegaBio">${window.CNM_PROFILE.previewMarkup()}</aside></div>`;
      renderFields('profile-fields',[['Nome exibido na MegaBio','profile.name',data.profile.name],['Título da aba do navegador','profile.siteTitle',data.profile.siteTitle],['Linha superior','profile.eyebrow',data.profile.eyebrow,true],['Frase curta','profile.subtitle',data.profile.subtitle,true]]);
      document.getElementById('field-profile.siteTitle').maxLength=120;paintProfile();
      records.renderAll();if(document.getElementById('view-website').classList.contains('active'))websiteEditor.render();else websiteEditor.clear();
      paintSaveState();if(activeView==='overview')paintHomePreview();
      window.CNM_HOME?.paint(data,{can:section=>panelAccess.can(section),destination:window.CNM_CONTACT.destination});
    }
    let homePreview=null;
    function paintHomePreview(){
      homePreview||=window.CNM_PREVIEW?.mount(document.getElementById('home-preview'),{tools:previewTools,onPick:(root,ref)=>root==='profile'?setView('profile'):openItem(root,ref)});
      homePreview?.paint(data);
    }
    function setPath(obj,path,value){if(!panelAccess.can(window.CNM_PERMISSIONS.keys[path.split('.')[0]]))return;const p=path.split('.');let t=obj;for(let i=0;i<p.length-1;i++)t=t[p[i]];const k=p.at(-1);t[k]=k==='facts'?value.split(',').map(x=>x.trim()).filter(Boolean):value;}
    function deletePath(obj,path){if(!panelAccess.can(window.CNM_PERMISSIONS.keys[path.split('.')[0]]))return;const p=path.split('.');let t=obj;for(let i=0;i<p.length-1;i++)t=t[p[i]];t.splice(Number(p.at(-1)),1);}
    function notify(msg){const el=document.getElementById('notice');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),4500)}
    function markDirty(){dirty=true;paintSaveState();}
    function paintSaveState(){document.getElementById('save-status').textContent=dirty?'Alterações não salvas':'Tudo salvo';document.body.classList.toggle('has-unsaved',dirty);}
    function applyAccess(){
      document.querySelectorAll('[data-view]').forEach(el=>el.hidden=!panelAccess.can(el.dataset.view));
      document.querySelectorAll('[data-menu-group]').forEach(group=>{
        group.hidden=![...group.querySelectorAll('[data-view]')].some(button=>panelAccess.can(button.dataset.view));
      });
      const websiteMenu=document.getElementById('website-menu');websiteMenu.hidden=false;websiteMenu.disabled=!panelAccess.can('website');websiteMenu.setAttribute('aria-disabled',String(!panelAccess.can('website')));document.getElementById('website-menu-badge').textContent=panelAccess.can('website')?'':'Sem acesso';
      document.querySelectorAll('[data-admin-group]').forEach(el=>el.hidden=!panelAccess.native&&!panelAccess.can('users'));
      document.querySelectorAll('[data-jump]').forEach(el=>el.hidden=!panelAccess.can(el.dataset.jump));
      ['import-button','export-button','data-actions'].forEach(id=>document.getElementById(id).hidden=!panelAccess.native);
      const canEdit=Object.values(window.CNM_PERMISSIONS.keys).some(section=>panelAccess.can(section));
      document.getElementById('save-button').hidden=!canEdit;document.getElementById('save-toolbar').hidden=!canEdit&&!panelAccess.native;document.body.classList.toggle('no-save-toolbar',!canEdit&&!panelAccess.native);
      reportReset.sync();
      const requested=location.hash.slice(1);
      setView(Object.hasOwn(titles,requested)&&panelAccess.can(requested)?requested:panelAccess.firstView());
    }
    function clearReport(){
      ['report-visits','report-clicks','report-locations'].forEach(id=>document.getElementById(id).textContent='—');
      ['click-table','section-table'].forEach(id=>document.getElementById(id).innerHTML='<tr><td colspan="2">Relatórios indisponíveis. Tente atualizar novamente.</td></tr>');
      document.getElementById('location-list').textContent='';disposeMap();paintChannels(null);
    }
    function showLogin(message=''){activeView=null;lastReport=null;analyticsCache=null;paintedAnalytics=null;panelGuide?.clear();reportReset.clear();records.closeOnLogout();nativeCenter.clear();websiteEditor.clear();premiumEditor.clear();try{localStorage.removeItem(window.CNM_WEBSITE.PREVIEW_KEY);}catch(_){}document.getElementById('view-users').replaceChildren();managementReady=false;analyticsRequest++;dashboard.fail();clearReport();window.CNM_MOBILE.close({restoreFocus:false});panelAccess=window.CNM_PERMISSIONS.access();supabaseAdmin=false;reportReset.sync();document.body.classList.add('auth-pending');document.getElementById('login-wall').hidden=false;document.getElementById('login-error').textContent=message;}
    function openPanel(){document.getElementById('logout-button').hidden=false;document.body.classList.remove('auth-pending');document.getElementById('login-wall').hidden=true;document.getElementById('login-password').value='';}
    let localMode=false;
    const reportReset=window.CNM_REPORT_RESET.create({canReset:()=>panelAccess.native&&!!supabaseClient&&!localMode,getClient:()=>supabaseClient,onReset:()=>refreshReport(true),notify});
    const isLocal=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
    async function load(){
      let serverLoaded=false;
      try{if(window.CNM_SUPABASE_READY)await window.CNM_SUPABASE_READY;}catch(_){}
      supabaseClient=window.CNM_SUPABASE_CLIENT||null;
      if(supabaseClient){
        const {data:{session}}=await supabaseClient.auth.getSession();
        if(!session){showLogin();return;}
        tutorialUserId=session.user.id;
        const {data:adminRow,error:adminError}=await supabaseClient.from('site_admins').select('user_id').eq('user_id',session.user.id).maybeSingle();
        if(adminError)throw adminError;
        supabaseAdmin=!!adminRow;
        if(supabaseAdmin){panelAccess=window.CNM_PERMISSIONS.access({native:true});}
        else{
          const {data:member,error}=await supabaseClient.from('site_members').select('active,permissions').eq('user_id',session.user.id).maybeSingle();
          if(error||!member?.active){await supabaseClient.auth.signOut();showLogin('Esta conta não tem acesso ativo ao painel. Fale com o administrador.');return;}
          panelAccess=window.CNM_PERMISSIONS.access(member);
          if(!panelAccess.firstView()){await supabaseClient.auth.signOut();showLogin('Nenhuma seção foi liberada para esta conta. Fale com o administrador.');return;}
        }

        const {data:row,error}=await supabaseClient.from('site_content').select('payload,updated_at').eq('id',1).maybeSingle();
        if(error)throw error;contentRevision=row?.updated_at||null;
        if(row?.payload){defaults=row.payload;serverLoaded=true;}else defaults=window.CNM_DEFAULT_DATA;
      }else{
        if(!localMode){document.getElementById('local-access').hidden=!isLocal;showLogin(isLocal?'':'O acesso está indisponível no momento. Tente novamente mais tarde.');return;}
        tutorialUserId='local';panelAccess=window.CNM_PERMISSIONS.access({native:true});
        try{const r=await fetch('/api/content');if(r.ok){defaults=await r.json();serverLoaded=true;}}catch(_){}
        if(!serverLoaded)defaults=window.CNM_DEFAULT_DATA;
      }
      try{data=serverLoaded?structuredClone(defaults):(JSON.parse(localStorage.getItem(KEY))||structuredClone(defaults))}catch(_){data=structuredClone(defaults)}
      if(supabaseClient?.rpc){const status=await Promise.resolve(supabaseClient.rpc('content_management_status')).catch(()=>({}));managementReady=!!status.data?.version;}else managementReady=false;
      if(!data.products&&data.product){data.products=[data.product];delete data.product}if(!data.stays&&data.stay){data.stays=[data.stay];delete data.stay}if(!data.stays)data.stays=[];if(!data.highlights)data.highlights=[];data.profile=window.CNM_PROFILE.normalize(data.profile);if(data.website)data.website=window.CNM_WEBSITE.normalize(data.website);dirty=false;baseline=structuredClone(data);render();applyAccess();openPanel();if(panelAccess.can('users'))window.CNM_USERS.mount({client:supabaseClient,native:panelAccess.native,canCreate:panelAccess.can('users'),permissions:Object.keys(window.CNM_PERMISSIONS.sections).filter(section=>panelAccess.can(section)),container:document.getElementById('view-users')}).catch(()=>notify('Não foi possível carregar os usuários.'));if(supabaseClient?.rpc)Promise.resolve(supabaseClient.rpc('record_site_access')).catch(()=>{});
    }
    const normalizePayload=payload=>{const result=structuredClone(payload);if(result.website)result.website=window.CNM_WEBSITE.normalize(result.website);result.profile=window.CNM_PROFILE.normalize(result.profile);['stays','destinations','products','highlights','socials'].forEach(key=>result[key]||=[]);return result;};
    function adoptContent(result,savedKeys){
      const pending=panelAccess.patch(data,baseline),canonical=normalizePayload(result.payload);
      contentRevision=result.updated_at;baseline=structuredClone(canonical);data=canonical;
      Object.entries(pending).forEach(([key,value])=>{if(!savedKeys.includes(key))data[key]=value;});
      dirty=!!Object.keys(panelAccess.patch(data,baseline)).length;render();
    }
    async function save(onlyKeys=null){
      if(contentBusy||uploadingImage){notify('Aguarde a operação em andamento.');return false;}
      const keys=Array.isArray(onlyKeys)?onlyKeys:null;
      if(!keys||keys.includes('profile')){const invalid=[...document.querySelectorAll('[data-color-text]')].find(input=>!input.checkValidity());if(invalid){invalid.reportValidity();return false;}}
      const all=panelAccess.patch(data,baseline),patch=supabaseClient&&panelAccess.native&&!contentRevision?structuredClone(data):keys?Object.fromEntries(Object.entries(all).filter(([key])=>keys.includes(key))):all;
      if(Object.hasOwn(patch,'website')){const error=window.CNM_WEBSITE.validate(patch.website);if(error){notify(error);return false;}}
      if(!Object.keys(patch).length){notify('Nenhuma alteração para salvar.');return true;}
      const status=document.getElementById('save-status');status.textContent='Salvando…';contentBusy=true;lastSaveError='';
      const controls=[...document.querySelectorAll('.main button,.main input,.main textarea,.main select')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);
      try{
        if(supabaseClient){
          const {data:result,error}=await supabaseClient.rpc('save_site_sections',{patch,expected_updated_at:contentRevision});
          if(error){
            if(error.code==='PGRST202'&&panelAccess.native&&!managementReady){
              const {error:legacyError}=await supabaseClient.from('site_content').upsert({id:1,payload:data,updated_at:new Date().toISOString()});if(legacyError)throw legacyError;
              const {data:latest,error:readError}=await supabaseClient.from('site_content').select('payload,updated_at').eq('id',1).maybeSingle();if(readError)throw readError;adoptContent(latest,Object.keys(patch));
            }else throw error;
          }else adoptContent(result,Object.keys(patch));
        }else if(localMode&&panelAccess.native){const response=await fetch('/api/content',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(!response.ok)throw new Error('local');baseline=structuredClone(data);dirty=false;render();}
        else throw new Error('denied');
        if(panelAccess.native){try{localStorage.setItem(KEY,JSON.stringify(data));}catch(_){}}notify(keys?.includes('website')?'Site salvo.':'Alterações salvas.');return true;
      }catch(error){status.textContent='Falha ao salvar';lastSaveError=error.code==='40001'?'O conteúdo foi alterado por outra pessoa. Recarregue o painel antes de continuar.':'Não foi possível salvar. Confira as permissões e tente novamente.';notify(lastSaveError);return false;}
      finally{contentBusy=false;controls.forEach(([el,disabled])=>el.disabled=disabled);}
    }
    async function commitRecord(root,reference,item){
      if(supabaseClient&&!managementReady)throw new Error('Ative a configuração da lixeira no Supabase antes de salvar itens nesta nova área.');
      const previous=structuredClone(data[root]||[]),next=structuredClone(previous);
      if(reference){const index=reference.startsWith('legacy:')?Number(reference.slice(7)):next.findIndex(row=>row._id===reference);if(index<0||!next[index])throw new Error('Item não encontrado. Atualize a lista.');next[index]=item;}else next.push(item);
      data[root]=next;
      if(!await save([root])){data[root]=previous;dirty=!!Object.keys(panelAccess.patch(data,baseline)).length;throw new Error(lastSaveError||'Não foi possível salvar o item.');}
    }
    async function moveRecord(root,from,to){
      const previous=data[root]||[];
      if(to<0||to>=previous.length)return;
      const next=structuredClone(previous);next.splice(to,0,...next.splice(from,1));
      data[root]=next;
      if(!await save([root])){data[root]=previous;dirty=!!Object.keys(panelAccess.patch(data,baseline)).length;paintSaveState();throw new Error(lastSaveError||'Não foi possível mudar a ordem.');}
    }
    async function mutateNativeContent(name,args,savedKeys){
      if(contentBusy||uploadingImage)throw new Error('Aguarde a operação em andamento.');
      if(dirty)throw new Error('Salve suas alterações pendentes antes de excluir ou recuperar um item.');
      if(!supabaseClient||!managementReady)throw new Error('A lixeira precisa estar ativa no Supabase para esta operação.');
      contentBusy=true;const controls=[...document.querySelectorAll('.main button,.main input,.main textarea,.main select')].map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);try{const {data:result,error}=await supabaseClient.rpc(name,{...args,expected_updated_at:contentRevision});if(error)throw error;adoptContent(result,savedKeys);}
      catch(error){throw new Error(error.code==='40001'?'O conteúdo mudou. Recarregue o painel antes de continuar.':error.message?.includes('parent product')?'Recupere o produto original antes de recuperar esta loja.':'Não foi possível concluir. Confira as permissões e atualize o painel.');}finally{contentBusy=false;controls.forEach(([el,disabled])=>el.disabled=disabled);}
    }
    async function trashRecord(root,item){if(!panelAccess.can(window.CNM_PERMISSIONS.keys[root]))throw new Error('Acesso não permitido.');if(!item._id)throw new Error('Atualize o painel após ativar a configuração da lixeira.');await mutateNativeContent('trash_site_item',{section_name:root,item_identity:item._id},[root]);}
    async function restoreRecord(id){if(!panelAccess.native)throw new Error('Apenas acessos nativos podem recuperar itens.');await mutateNativeContent('restore_site_item',{trash_identity:id},Object.keys(window.CNM_PERMISSIONS.keys));}
    async function trashMetrics(item){
      if(!panelAccess.native||!supabaseClient)throw new Error('Acesso não permitido.');
      const section={stays:'stay',destinations:'destinations',products:'products',product_links:'products',highlights:'highlights',socials:'socials'}[item.section];
      const links=item.section==='products'?(item.payload.links||[]).map(link=>link.url):[item.payload.url];
      const ids=[...new Set(links.map(url=>window.CNM_ANALYTICS.promotionId(section,url)).filter(Boolean))];if(!ids.length)return 'Este item não tem um link com medição individual.';
      const records=[];for(let offset=0;offset<10000;offset+=500){const {data:page,error}=await supabaseClient.from('site_events').select('kind,link_id').in('link_id',[...ids,...ids.map(id=>'view:'+id)]).order('id',{ascending:false}).range(offset,offset+499);if(error)throw error;records.push(...page);if(page.length<500)break;}
      const clicks=records.filter(row=>row.kind==='click').length,views=records.filter(row=>row.kind==='section').length;
      return `${clicks} clique(s) · ${views} exibição(ões) individual(is). Histórico da medição por divulgação; eventos antigos por posição não são atribuídos ao item.${records.length>=10000?' Consulta limitada a 10 mil eventos.':''}`;
    }
    const periodSelect=document.getElementById('analytics-period');
    const reportFilters=[...document.querySelectorAll('[data-report-filters]')].map((root,index)=>{
      const select=periodSelect.cloneNode(true);
      select.id='report-filter-period-'+index;
      select.dataset.reportPeriod='';
      const label=document.createElement('label');
      label.htmlFor=select.id;
      label.textContent='Período';
      root.append(label,select);
      select.addEventListener('change',()=>{
        periodSelect.value=select.value;
        refreshReport();
      });
      if(root.dataset.reportFilters!=='period-only'){
        const refresh=document.createElement('button');
        refresh.className='button';
        refresh.type='button';
        refresh.textContent='Atualizar';
        refresh.onclick=()=>refreshReport(true);
        root.append(refresh);
      }
      return select;
    });

    async function getAnalytics(client, period) {
      if(!client){
        const response=await fetch('/api/analytics',{cache:'no-store'});
        if(!response.ok)throw new Error('Relatórios locais indisponíveis');
        return window.CNM_ANALYTICS.splitLocal(await response.json());
      }
      const start=window.CNM_ANALYTICS.rangeStart(period);
      const end=new Date().toISOString();
      const events=[];
      for(let offset=0;offset<10000;offset+=500){
        if(!panelAccess.can('reports')||client!==supabaseClient)throw new Error('Sessão finalizada');
        let query=client.from('site_events').select('id,kind,link_id,label,lat,lon,created_at').lte('created_at',end).order('id',{ascending:false});
        if(start)query=query.gte('created_at',start);
        const {data:page,error}=await query.range(offset,offset+499);
        if(error)throw error;
        events.push(...(page||[]));
        if(!page||page.length<500)break;
      }
      return window.CNM_ANALYTICS.splitEvents(events,events.length>=10000);
    }

    function reportData(period, force) {
      const now=Date.now();
      const client=supabaseClient;
      if(!force&&analyticsCache?.period===period&&analyticsCache.client===client&&analyticsCache.expires>now){
        return analyticsCache.promise;
      }
      const entry={period,client,expires:Infinity};
      entry.promise=getAnalytics(client,period).then(result=>{
        entry.expires=Date.now()+30000;
        return result;
      },error=>{
        if(analyticsCache===entry)analyticsCache=null;
        throw error;
      });
      analyticsCache=entry;
      return entry.promise;
    }

    const reportNumber=new Intl.NumberFormat('pt-BR');
    function reportRows(rows, empty, site=false) {
      return (rows||[]).map(row=>{
        const label=String(row.label||'');
        return `<tr><td>${esc(site?label.replace(/^Site · /,''):label)}</td><td>${reportNumber.format(row.count)}</td></tr>`;
      }).join('')||`<tr><td colspan="2">${empty}</td></tr>`;
    }
    function channelStatus(channel) {
      if(channel==='site'){
        if(!baseline.website)return 'Publicação ainda não configurada no painel';
        return baseline.website.enabled?'Site publicado':'Site não publicado';
      }
      const listed=Object.entries(window.CNM_PERMISSIONS.keys).filter(([key,permission])=>permission!=='website'&&Array.isArray(baseline[key]))
        .reduce((sum,[key])=>sum+baseline[key].filter(item=>item&&item.active!==false&&baseline.profile?.sections?.[key]?.enabled!==false).length,0);
      return listed+' itens ativos em seções visíveis';
    }
    function channelCard(channel, report, link=true) {
      const isSite=channel==='site';
      const title=isSite?'Site':'MegaBio';
      const address=isSite?'/site':'/';
      const reportView=isSite?'reports-site':'reports';
      const metric=value=>report?reportNumber.format(value??0):'—';
      const rows=[['Visitas',metric(report?.totalVisits)],['Cliques',metric(report?.totalClicks)]];
      if(!isSite)rows.push(['Exibições',metric(report?.promotionViews?.reduce((sum,row)=>sum+row.count,0))]);
      return `<article class="card report-channel-card" data-report-channel="${channel}">
        <header><h3>${title}</h3><a class="button" href="${address}" target="_blank" rel="noopener">Visitar ${title} ↗</a></header>
        <p class="hint">${channelStatus(channel)}</p>
        <dl class="report-channel-stats">${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
        ${link?`<div class="actions"><button type="button" class="button" data-jump="${reportView}">Abrir relatório</button></div>`:''}
        ${report?.truncated?'<p class="hint">A consulta compartilhada está limitada aos 10 mil eventos mais recentes do período.</p>':''}
      </article>`;
    }
    function paintChannels(result) {
      const comparison=channelCard('megabio',result?.megabio)+channelCard('site',result?.site);
      document.getElementById('general-channels').innerHTML=comparison;
      document.getElementById('total-site-visits').textContent=result?reportNumber.format(result.site.totalVisits):'—';
      document.getElementById('total-site-note').textContent=result?reportNumber.format(result.site.totalClicks)+(result.site.totalClicks===1?' clique':' cliques')+' nos botões do Site':'Páginas abertas em /site';
      document.getElementById('site-channels').innerHTML=channelCard('site',result?.site,false);
      const empty=result?'Nenhum evento registrado neste período.':'Relatório indisponível ou em carregamento.';
      document.getElementById('site-page-table').innerHTML=reportRows(result?.site.pages,empty);
      document.getElementById('site-click-table').innerHTML=reportRows(result?.site.clicks,empty,true);
    }
    async function refreshReport(force=false) {
      if(!panelAccess.can('reports'))return;
      const request=++analyticsRequest;
      if(!supabaseClient)periodSelect.value='all';
      periodSelect.disabled=!supabaseClient;
      for(const select of reportFilters){
        select.value=periodSelect.value;
        select.disabled=periodSelect.disabled;
      }
      const pending=reportData(periodSelect.value,force);
      if(paintedAnalytics?.pending!==pending||paintedAnalytics.baseline!==baseline)dashboard.loading();
      try{
        const result=await pending;
        if(request!==analyticsRequest||!panelAccess.can('reports'))return;
        const report=result.megabio;
        const locations=report.locations;
        if(paintedAnalytics?.pending===pending&&paintedAnalytics.baseline===baseline){
          if(activeView==='reports')renderMap(locations);
          return;
        }
        dashboard.paint(report,{content:baseline,local:!supabaseClient});
        lastReport=report;records.paintStats();
        paintChannels(result);
        document.getElementById('report-visits').textContent=reportNumber.format(report.totalVisits||0);
        document.getElementById('report-clicks').textContent=reportNumber.format(report.totalClicks||0);
        document.getElementById('report-locations').textContent=locations.reduce((sum,item)=>sum+item.count,0);
        document.getElementById('click-table').innerHTML=reportRows(report.clicks,'Ainda não há cliques registrados neste período.');
        document.getElementById('section-table').innerHTML=reportRows(report.sections,'Ainda não há visualizações de seções neste período.');
        document.getElementById('report-period-label').textContent='Período selecionado: '+periodSelect.selectedOptions[0].textContent;
        renderMap(locations);
        paintedAnalytics={pending,baseline};
      }catch(_){
        if(request!==analyticsRequest)return;
        paintedAnalytics=null;lastReport=null;records.paintStats();
        dashboard.fail();
        clearReport();
      }
    }
    let leafletLoading=null;
    function loadLeaflet(){
      const asset=(tag,attrs)=>new Promise((resolve,reject)=>{const node=Object.assign(document.createElement(tag),attrs);node.onload=resolve;node.onerror=()=>reject(new Error('leaflet'));document.head.appendChild(node);});
      return Promise.all([asset('link',{rel:'stylesheet',href:'/vendor/leaflet/leaflet-1.9.4.css'}),asset('script',{src:'/vendor/leaflet/leaflet-1.9.4.js'})]).then(()=>asset('script',{src:'/vendor/leaflet/leaflet-heat-0.2.0.js'}));
    }
    function disposeMap(){if(map){try{map.remove();}catch(_){}map=null;}}
    function renderMap(locations){
      const el=document.getElementById('heatmap');
      const regions=locations.filter(item=>Number.isFinite(Number(item.lat))&&Number.isFinite(Number(item.lon)));
      document.getElementById('location-list').textContent=regions.length?regions.map(item=>`${Number(item.lat).toFixed(1)}, ${Number(item.lon).toFixed(1)} · ${item.count} visita(s)`).join('  |  '):'Nenhuma região compartilhada até agora.';
      // Leaflet heatmaps cannot draw on a hidden/zero-sized canvas. Keep this
      // optional visualization separate from successfully loaded analytics.
      if(!document.getElementById('view-reports').classList.contains('active'))return;
      if(!el.clientWidth||!el.clientHeight)return;
      if(!window.L){
        // Leaflet (~150 KB) is downloaded only when the map is actually shown.
        el.innerHTML='<p class="hint" style="padding:20px">Carregando mapa…</p>';
        (leafletLoading||=loadLeaflet()).then(()=>{if(window.L){el.innerHTML='';renderMap(locations);}},()=>{leafletLoading=null;el.innerHTML='<p class="hint" style="padding:20px">Mapa indisponível sem conexão. As regiões permanecem listadas abaixo.</p>';});
        return;
      }
      try{
        if(!map){map=L.map(el,{scrollWheelZoom:false}).setView([-12,-35],3);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);}
        if(map._heat){map.removeLayer(map._heat);map._heat=null;}
        map.invalidateSize({pan:false});
        if(regions.length&&L.heatLayer){map._heat=L.heatLayer(regions.map(item=>[Number(item.lat),Number(item.lon),Math.min(1,.25+item.count/10)]),{radius:32,blur:22,maxZoom:8,gradient:{0.25:'#ffd1bd',0.55:'#f36b35',1:'#9d2600'}}).addTo(map);}
      }catch(_){disposeMap();el.innerHTML='<p class="hint" style="padding:20px">Mapa indisponível neste momento. Os dados e as regiões continuam disponíveis.</p>';}
    }
    document.getElementById('menu').addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b&&!b.disabled&&!b.hidden)setView(b.dataset.view,b.dataset.sitePanel)});
    document.addEventListener('error',e=>{if(e.target.matches?.('.record-thumb img')){const note=document.createElement('span');note.textContent='Foto não abre';e.target.replaceWith(note);}},true);
    document.addEventListener('click',e=>{const j=e.target.closest('[data-jump]');if(j){setView(j.dataset.jump);if(j.dataset.create)records.open(j.dataset.create);}
      const item=e.target.closest('[data-open-root]');if(item)openItem(item.dataset.openRoot,item.dataset.openRef);
    });
    function openItem(root,ref){setView(records.schemas[root].view);records.open(root,ref);}
    const signedIn=()=>!document.body.classList.contains('auth-pending');
    window.CNM_COMMAND?.create({enabled:signedIn,getEntries(){
      const usable=button=>!button.hidden&&!button.disabled&&!button.closest('[hidden]');
      const screens=[...document.querySelectorAll('#menu [data-view]')].filter(usable).map(button=>{
        const view=button.dataset.view,panel=button.dataset.sitePanel||'';
        return {label:panel?subNames(view)[panel]:titles[view][0],group:button.closest('details')?.querySelector('summary').textContent||'Painel',run:()=>setView(view,panel)};
      });
      const lists=window.CNM_HOME.collections.filter(({view})=>panelAccess.can(view));
      return [...screens,
        ...lists.map(({root,view})=>({label:'Adicionar '+records.schemas[root].one,group:'Criar',run(){setView(view);records.open(root);}})),
        ...lists.flatMap(({root,one})=>(data[root]||[]).map((item,index)=>({label:window.CNM_HOME.name(item),group:'Editar '+one.toLowerCase(),run:()=>openItem(root,item._id||'legacy:'+index)})))];
    }});
    if(/Mac|iPhone|iPad/.test(navigator.platform||''))document.querySelector('.command-trigger kbd').textContent='⌘ K';
    window.addEventListener('popstate',()=>{const name=location.hash.slice(1);if(signedIn()&&name!==activeView&&Object.hasOwn(titles,name)&&panelAccess.can(name)&&!document.querySelector('dialog[open]'))setView(name);});
    window.addEventListener('beforeunload',event=>{if(dirty&&signedIn())event.preventDefault();});
    document.addEventListener('keydown',event=>{
      if(!(event.ctrlKey||event.metaKey)||event.altKey||event.shiftKey||event.key.toLowerCase()!=='s'||!signedIn())return;
      event.preventDefault();
      if(!document.querySelector('dialog[open]')&&!document.getElementById('save-button').hidden)save();
    });
    document.querySelector('.main').addEventListener('input',e=>{
      const target=e.target;
      if(target.dataset.colorText&&panelAccess.can('profile')){
        const valid=window.CNM_PROFILE.validColor(target.value);target.setCustomValidity(valid?'':'Use uma cor com # e seis caracteres, por exemplo #f36b35.');
        if(valid){setPath(data,'profile.colors.'+target.dataset.colorText,target.value);document.getElementById('color-'+target.dataset.colorText).value=target.value;markDirty();paintProfile();}return;
      }
      if(target.dataset.path&&panelAccess.can(window.CNM_PERMISSIONS.keys[target.dataset.path.split('.')[0]])){
        setPath(data,target.dataset.path,target.type==='checkbox'?target.checked:target.value);markDirty();
        if(target.type==='color'&&target.dataset.path.startsWith('profile.colors.')){const key=target.dataset.path.split('.').at(-1),text=document.querySelector(`[data-color-text="${key}"]`);text.value=target.value;text.setCustomValidity('');}
        if(target.matches('[data-image-url]')){const editor=target.closest('[data-image-editor]');updateImagePreview(editor,target.value);editor.querySelector('.image-message').textContent='';}
        if(target.dataset.path.startsWith('profile.'))paintProfile();if(target.dataset.path.startsWith('website.'))websiteEditor.preview();
      }
    });
    document.querySelector('.main').addEventListener('click',e=>{
      if(uploadingImage)return;
      const view=e.target.closest('.view');if(view&&!panelAccess.can(view.id.replace('view-','')))return;
      const preset=e.target.closest('[data-color-preset]');if(preset&&panelAccess.can('profile')){setProfileColors(window.CNM_PROFILE.PRESETS[preset.dataset.colorPreset].colors);return;}
      if(e.target.closest('[data-reset-colors]')&&panelAccess.can('profile')){setProfileColors(window.CNM_PROFILE.DEFAULT_COLORS);return;}
      const pick=e.target.closest('[data-pick-image]');if(pick){document.getElementById(pick.dataset.pickImage+'-file').click();return;}
      const clear=e.target.closest('[data-clear-image]');if(clear){const editor=clear.closest('[data-image-editor]'),input=editor.querySelector('[data-image-url]');input.value='';const draftMedia=records.mediaContext(input);if(draftMedia)draftMedia.set('');else setPath(data,input.dataset.path,'');updateImagePreview(editor,'');editor.querySelector('.image-message').dataset.error='false';editor.querySelector('.image-message').textContent='Imagem removida. Salve para publicar.';if(!draftMedia)markDirty();if(input.dataset.path.startsWith('website.'))websiteEditor.preview();return;}

    });
    document.getElementById('save-button').onclick=save;document.getElementById('refresh-report').onclick=()=>refreshReport(true);
    document.getElementById('export-button').onclick=()=>{if(!panelAccess.native)return;const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='conteudo.json';a.click();URL.revokeObjectURL(a.href);notify('JSON exportado.');};
    document.getElementById('import-button').onclick=()=>{if(panelAccess.native)document.getElementById('import-file').click();};
    document.getElementById('import-file').onchange=async e=>{if(!panelAccess.native)return;try{data=JSON.parse(await e.target.files[0].text());if(!data.products&&data.product){data.products=[data.product];delete data.product}data.highlights=data.highlights||[];data.profile=window.CNM_PROFILE.normalize(data.profile);if(data.website)data.website=window.CNM_WEBSITE.normalize(data.website);render();applyAccess();markDirty();notify('JSON carregado. Clique em Salvar para aplicar.');}catch(_){notify('Arquivo JSON inválido.')}};
    document.getElementById('password-toggle').onclick=()=>{const input=document.getElementById('login-password'),button=document.getElementById('password-toggle'),visible=input.type==='password';input.type=visible?'text':'password';button.textContent=visible?'Ocultar':'Mostrar';button.setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha');button.setAttribute('aria-pressed',String(visible));};
    document.getElementById('local-access').onclick=async()=>{if(!isLocal||supabaseClient)return;localMode=true;await load();};
    document.getElementById('login-form').addEventListener('submit',async e=>{
      e.preventDefault();const button=document.getElementById('login-submit'),label=document.getElementById('login-submit-label');
      if(button.disabled)return;
      button.disabled=true;label.textContent='Entrando…';e.currentTarget.setAttribute('aria-busy','true');document.getElementById('login-error').textContent='';
      try{
        if(window.CNM_SUPABASE_READY)await window.CNM_SUPABASE_READY;
        supabaseClient=window.CNM_SUPABASE_CLIENT;
        if(!supabaseClient){showLogin('O acesso está indisponível no momento. Tente novamente mais tarde.');return;}
        const {error}=await supabaseClient.auth.signInWithPassword({email:document.getElementById('login-email').value.trim(),password:document.getElementById('login-password').value});
        if(error){
          const message=error.status===429?'Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.':error.code==='invalid_credentials'?'E-mail ou senha inválidos. Use Esqueci minha senha para recuperar o acesso.':error.code==='email_not_confirmed'?'Confirme seu e-mail antes de entrar.':!error.status||error.status>=500?'Não foi possível conectar ao serviço de acesso. Tente mais tarde ou confira a configuração do Supabase.':'Não foi possível entrar. Confira seu acesso ou solicite a recuperação de senha.';
          showLogin(message);return;
        }
        await load();
      }catch(_){showLogin('Não foi possível conectar. Verifique sua conexão e tente novamente.');}
      finally{document.getElementById('login-password').value='';button.disabled=false;label.textContent='Entrar no painel';document.getElementById('login-form').removeAttribute('aria-busy');}
    });
    document.getElementById('logout-button').onclick=async()=>{try{if(supabaseClient){const {error}=await supabaseClient.auth.signOut();if(error)throw error;}supabaseAdmin=false;localMode=false;document.getElementById('logout-button').hidden=true;showLogin();document.getElementById('login-email').focus();}catch(_){notify('Não foi possível sair. Tente novamente.');}};
    load().catch(()=>showLogin('Não foi possível carregar o acesso. Atualize a página e tente novamente.'));
  })();
