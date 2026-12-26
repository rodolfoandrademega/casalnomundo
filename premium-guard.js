// Acervo autoral: protected public viewer shared by the MegaBio and the Site.
// The browser only ever receives reduced, watermarked previews (originals stay private).
// On top of that: second watermark layer, no right-click/drag/long-press save, blur when the
// page loses focus or a screenshot shortcut is pressed, and blank printing.
(() => {
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safe=value=>/^https:\/\/[^\s"'<>()]+$/i.test(String(value||''))?String(value):'';
  const money=cents=>Number.isSafeInteger(cents)&&cents>0?new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100):'';
  const code=item=>item?.code||('ACV-'+String(item?.id||'').replace(/-/g,'').slice(0,6).toUpperCase());
  const catalogs={};
  function load(channel='site'){channel=channel==='megabio'?'megabio':'site';
    // Only a successful answer is reused; a failed request is retried on the next call.
    catalogs[channel]||=fetch(channel==='megabio'?'/api/premium-catalog?canal=megabio':'/api/premium-catalog').then(response=>{if(!response.ok)throw new Error('unavailable');return response.json();}).then(result=>Array.isArray(result.items)?result.items.filter(item=>safe(item.previewUrl)||safe(item.previewVideoUrl)):[]).catch(()=>{delete catalogs[channel];return [];});
    return catalogs[channel];
  }
  // The order goes to the couple's WhatsApp (or Instagram) with the item's name and code.
  function orderUrl(item,contactUrl){
    const message=`Olá! Tenho interesse no conteúdo do acervo "${String(item?.title||'').slice(0,120)}" (código ${code(item)}). Como faço para adquirir?`;
    let parsed;try{parsed=new URL(String(contactUrl||''));}catch(_){return '';}
    const host=parsed.hostname.replace(/^www\./,'');
    const digits=(host==='wa.me'?parsed.pathname.slice(1):parsed.searchParams.get('phone')||'').replace(/\D/g,'');
    if((host==='wa.me'||host==='api.whatsapp.com'||host==='web.whatsapp.com')&&/^[1-9]\d{7,14}$/.test(digits))return 'https://wa.me/'+digits+'?text='+encodeURIComponent(message);
    const handle=host==='instagram.com'?parsed.pathname.split('/').filter(Boolean)[0]:host==='ig.me'?parsed.pathname.split('/').filter(Boolean)[1]:'';
    if(handle&&/^[A-Za-z0-9._]{1,30}$/.test(handle))return 'https://ig.me/m/'+handle;
    return parsed.protocol==='https:'?parsed.href:'';
  }
  function media(item,{eager=false}={}){
    const image=safe(item.previewUrl),video=item.media_type==='video'?safe(item.previewVideoUrl):'';
    return `<span class="acv-frame acv-protected">${image?`<span class="acv-image" style="background-image:url('${esc(image)}')"></span>`:''}${video?`<video class="acv-video" ${eager?`src="${esc(video)}" autoplay`:`data-acv-src="${esc(video)}"`} muted loop playsinline preload="none" disablepictureinpicture disableremoteplayback controlslist="nodownload noplaybackrate noremoteplayback nofullscreen" tabindex="-1" aria-hidden="true"></video>`:''}<span class="acv-shield" aria-hidden="true"></span></span>`;
  }
  function tile(item){
    const price=money(item.price_cents),video=item.media_type==='video';
    return `<button type="button" class="acv-tile" data-acv-open="${esc(item.id)}" data-media-type="${video?'video':'photo'}" data-track="gallery_${esc(code(item))}" data-label="Acervo · ${esc(item.title)}" aria-label="Ver prévia protegida de ${esc(item.title)}">${media(item)}<span class="acv-type">${video?'▷ Vídeo':'Foto'}</span><span class="acv-copy"><span class="acv-location">${esc(item.location||'Acervo autoral')}</span><strong>${esc(item.title)}</strong>${price?`<span class="acv-price">${price}</span>`:''}</span></button>`;
  }
  const play=video=>{try{const result=video.play?.();result?.catch?.(()=>{});}catch(_){}};
  let observer=null;
  function playVisible(root){
    const videos=[...root.querySelectorAll('video[data-acv-src]')];if(!videos.length)return;
    if(!('IntersectionObserver' in window)){videos.forEach(video=>{video.src=video.dataset.acvSrc;play(video);});return;}
    observer||=new IntersectionObserver(entries=>entries.forEach(entry=>{const video=entry.target;if(entry.isIntersecting){if(!video.src)video.src=video.dataset.acvSrc;play(video);}else video.pause();}),{threshold:.35});
    videos.forEach(video=>observer.observe(video));
  }
  let viewer=null,lastTrigger=null;
  function open(item,{contactUrl='',trigger=null}={}){
    viewer||=Object.assign(document.createElement('dialog'),{className:'acv-viewer'});if(!viewer.isConnected)document.body.append(viewer);
    lastTrigger=trigger;const price=money(item.price_cents),order=orderUrl(item,contactUrl),video=item.media_type==='video';
    viewer.setAttribute('aria-labelledby','acv-viewer-title');
    viewer.innerHTML=`<button type="button" class="acv-close" data-acv-close aria-label="Fechar">×</button><div class="acv-viewer-media">${media(item,{eager:true})}</div><div class="acv-viewer-copy"><span class="acv-eyebrow">${video?'Vídeo':'Fotografia'} autoral${item.location?' · '+esc(item.location):''}</span><h2 id="acv-viewer-title">${esc(item.title)}</h2>${item.description?`<p>${esc(item.description)}</p>`:''}<dl>${item.resolution?`<div><dt>Original</dt><dd>${esc(item.resolution)}</dd></div>`:''}${price?`<div><dt>Valor</dt><dd>${price}</dd></div>`:''}<div><dt>Código</dt><dd>${esc(code(item))}</dd></div>${item.license&&item.license!=='Licenciamento a definir'?`<div class="acv-wide"><dt>Uso permitido</dt><dd>${esc(item.license)}</dd></div>`:''}</dl>${order?`<a class="acv-order" href="${esc(order)}" target="_blank" rel="noopener noreferrer" data-track="gallery_order_${esc(code(item))}" data-label="Pedido · ${esc(item.title)}">Quero este conteúdo</a>`:''}<p class="acv-note">Você está vendo uma prévia reduzida e com marca d’água. Depois do pagamento, o Casal no Mundo envia o arquivo original em alta qualidade, sem marca d’água.</p></div>`;
    if(viewer.showModal&&!viewer.open)viewer.showModal();else viewer.setAttribute('open','');
    viewer.querySelector('[data-acv-close]').focus();
  }
  function close(){if(!viewer)return;viewer.querySelectorAll('video').forEach(video=>{video.pause();video.removeAttribute('src');video.load();});if(viewer.open&&viewer.close)viewer.close();else viewer.removeAttribute('open');lastTrigger?.focus?.();}
  function mount(container,items,{contactUrl='',limit=0}={}){
    const list=limit?items.slice(0,limit):items;container.innerHTML=list.map(tile).join('');container.classList.add('acv-grid');
    container.onclick=event=>{const button=event.target.closest('[data-acv-open]');if(!button)return;const item=items.find(entry=>String(entry.id)===button.dataset.acvOpen);if(item)open(item,{contactUrl,trigger:button});};
    playVisible(container);protect();return list.length;
  }
  let protectedOnce=false,cloakTimer=null;
  function cloak(ms){document.documentElement.classList.add('acv-cloak');clearTimeout(cloakTimer);if(ms)cloakTimer=setTimeout(()=>document.documentElement.classList.remove('acv-cloak'),ms);}
  function protect(){
    if(protectedOnce)return;protectedOnce=true;
    const guarded=target=>target?.closest?.('.acv-protected,.acv-viewer');
    for(const type of ['contextmenu','dragstart','selectstart','copy'])document.addEventListener(type,event=>{if(guarded(event.target))event.preventDefault();},true);
    document.addEventListener('click',event=>{if(event.target.closest?.('[data-acv-close]'))close();});
    document.addEventListener('keydown',event=>{
      const key=String(event.key||'');
      if(key==='Escape'&&viewer?.open){event.preventDefault();close();return;}
      // Screenshot and print shortcuts: hide the previews for a moment.
      if(key==='PrintScreen'||((event.metaKey||event.ctrlKey)&&(event.shiftKey||/^p$/i.test(key)))||(event.metaKey&&event.shiftKey)){cloak(2500);if(key==='PrintScreen'||/^p$/i.test(key))event.preventDefault();}
    },true);
    document.addEventListener('keyup',event=>{if(event.key==='PrintScreen'){cloak(2500);try{navigator.clipboard?.writeText?.('Conteúdo protegido · Casal no Mundo');}catch(_){}}},true);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')cloak();else cloak(400);});
    window.addEventListener('blur',()=>cloak());window.addEventListener('focus',()=>cloak(400));
    window.addEventListener('beforeprint',()=>cloak());window.addEventListener('afterprint',()=>cloak(400));
  }
  window.CNM_ACERVO={load,orderUrl,tile,mount,open,close,protect,code,money};
})();
