(() => {
  const contactLinks=window.CNM_CONTACT;
  const destination=item=>contactLinks.destination(item);
  const KEY = 'cnm.pageData.v1';
  const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const record=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
  const text=value=>typeof value==='string'||typeof value==='number'?String(value):'';
  const list=value=>Array.isArray(value)?value.filter(item=>item&&typeof item==='object'&&!Array.isArray(item)):[];
  function normalizeContent(value){const d=record(value),profile=record(d.profile),items=entries=>list(entries).map(item=>({...item,title:text(item.title),label:text(item.label),description:text(item.description),image:text(item.image),url:text(item.url),linkLabel:text(item.linkLabel)})).filter(item=>item.title||item.label||item.description||item.image||item.url||(Array.isArray(item.links)&&item.links.length));return {...d,profile:{...profile,name:text(profile.name),eyebrow:text(profile.eyebrow),subtitle:text(profile.subtitle)},stays:items(d.stays??(d.stay?[d.stay]:[])).map(item=>({...item,facts:Array.isArray(item.facts)?item.facts.map(text).filter(Boolean):[]})),destinations:items(d.destinations),highlights:items(d.highlights),products:items(d.products??(d.product?[d.product]:[])).map(item=>({...item,links:items(item.links)})),socials:items(d.socials),contact:record(d.contact)};}
  function safeUrl(value){const url=text(value).trim();if(!url||/[\\\u0000-\u001f\u007f]/.test(url))return '';if(/^https?:\/\//i.test(url)){try{const parsed=new URL(url);return parsed.hostname?parsed.href:'';}catch(_){return '';}}return /^(\/(?!\/)|\.\.?\/)/.test(url)||/^[\w-]+\.(?:jpe?g|png|webp|gif|mp4|webm)$/i.test(url)?url:'';}
  const placeholder=(alt,cls='')=>`<div class="media-placeholder ${esc(cls)}" role="img" aria-label="${esc(alt||'Imagem indisponível')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/></svg></div>`;
  const image = (src, alt, cls = '') => safeUrl(src)?`<img${cls ? ` class="${esc(cls)}"` : ''} src="${esc(safeUrl(src))}" alt="${esc(alt || '')}" loading="lazy" decoding="async">`:placeholder(alt,cls);
  const seenPromotions=new Set();let stopPromotionObserver=()=>{};
  const anchor = (url, content, cls = '', trackId = '', label = '', trackingUrl = '') => {
    const href=safeUrl(url);if(!href)return `<div class="${esc(cls)} is-unlinked">${content}</div>`;
    const section=window.CNM_ANALYTICS.sectionForLegacy(trackId),promotion=window.CNM_ANALYTICS.promotionId(section,trackingUrl||url),id=promotion||trackId;
    return `<a${cls ? ` class="${esc(cls)}"` : ''} href="${esc(safeUrl(url))}"${id ? ` data-track="${esc(id)}" data-label="${esc(label)}"` : ''}${promotion?` data-promotion="${esc(promotion)}"`:''} target="_blank" rel="noopener noreferrer">${content}</a>`;
  };

  const socialIcon=social=>window.CNM_SOCIAL_ICONS.render(social);
  const socialArrow = '<svg class="social-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 12 4M4 4h8v8"/></svg>';

  function render(value) {
    const d=normalizeContent(value);
    const profile=window.CNM_PROFILE.normalize(d.profile||{});profile.image=safeUrl(profile.image);profile.video=safeUrl(profile.video);
    window.CNM_PROFILE.applySections(document,profile.sections);
    document.title=profile.siteTitle;window.CNM_PROFILE.applyColors(document.documentElement,profile.colors);
    document.querySelector('meta[name="description"]').setAttribute('content',[text(profile.name),text(profile.subtitle)].filter(Boolean).join(' · ').slice(0,180)||'Links, novidades e indicações na MegaBio.');
    document.querySelector('meta[name="theme-color"]').setAttribute('content',profile.colors.background);
    const hero = document.querySelector('#hero');
    window.CNM_PROFILE.renderHero(hero,profile);hero.hidden=!profile.image&&!(profile.heroType==='video'&&profile.video);
    hero.setAttribute('aria-label','Capa de '+(profile.name||'MegaBio'));
    document.querySelector('#identity').innerHTML = `<p class="eyebrow">${esc(d.profile?.eyebrow || '')}</p><h1>${esc(d.profile?.name || 'MegaBio')}</h1><p class="subline">${esc(d.profile?.subtitle || '')}</p>`;

    const stays = d.stays || (d.stay ? [d.stay] : []);
    document.querySelector('#stays').innerHTML = stays.map((s,i) => { if (s.active===false) return ''; const kind = contactLinks.stayLabels(s); return anchor(contactLinks.stayDestination(s), `${image(s.image, s.title, 'stay-photo')}<div class="stay-copy">${kind.badge ? `<span class="stay-badge stay-badge--${kind.type}">${esc(kind.badge)}</span>` : ''}<span class="label">${esc(s.label || '')}</span><strong class="stay-title">${esc(s.title || '')}</strong><p>${esc(s.description || '')}</p><span class="facts">${(s.facts || []).map(f => `<span>${esc(f)}</span>`).join('')}</span>${kind.cta ? `<span class="stay-cta">${esc(kind.cta)} <span aria-hidden="true">→</span></span>` : ''}</div>`, `stay stay--${kind.type}`, `stay_${i}`, s.title || 'Hospedagem', contactLinks.stayTrackingUrl(s, i)); }).join('');

    document.querySelector('#destination-grid').innerHTML = (d.destinations || []).map((x,i) => x.active===false?'':anchor(destination(x), `${image(x.image, x.title)}<div class="destination-copy"><h3>${esc(x.title || '')}</h3><p>${esc(x.description || '')}</p><span class="more">${esc(x.linkLabel || 'Guia do destino')} ↗</span></div>`, 'destination', `destination_${i}`, x.title)).join('');

    document.querySelector('#highlights').innerHTML = (d.highlights || []).map((h,i) => h.active===false?'':anchor(destination(h), `${image(h.image, h.title)}<span class="highlight-copy"><span class="label">${esc(h.label || 'Destaque')}</span><strong>${esc(h.title || '')}</strong><span>${esc(h.description || '')}</span></span><span class="highlight-arrow" aria-hidden="true">↗</span>`, 'highlight', `highlight_${i}`, h.title)).join('');

    document.querySelectorAll('#highlights .highlight').forEach((node,index)=>window.CNM_PROFILE.applyHighlightCard(node,(d.highlights||[]).filter(item=>item.active!==false)[index]?.card));
    document.querySelector('#products').innerHTML = (d.products || (d.product ? [d.product] : [])).map((p,i) => p.active===false?'':`<article class="product">${image(p.image,p.title)}<div><h3>${esc(p.title || '')}</h3><p>${esc(p.description || '')}</p><div class="buy-links">${safeUrl(destination(p))?anchor(destination(p),p.linkType==='whatsapp'?'Falar no WhatsApp ↗':'Ver produto ↗','',`product_${i}`,p.title):''}${(p.links || []).map((l,j) => l.active===false||!safeUrl(destination(l))?'':anchor(destination(l), `${esc(l.label)} ↗`, '', `product_${i}_shop_${j}`, `${p.title} · ${l.label}`)).join('')}</div></div></article>`).join('');
    document.querySelector('#socials').innerHTML = (d.socials || []).map((soc,i) => soc.active===false||!safeUrl(destination(soc))?'':anchor(destination(soc), `${socialIcon(soc)}<span class="social-label">${esc(soc.label)}</span>${socialArrow}`, 'social', `social_${i}`, soc.label)).join('');
    const contact = d.contact || {};
    document.querySelector('#contact').innerHTML = contact.active!==false&&safeUrl(contact.url)?anchor(contact.url, `${esc(text(contact.label) || 'Contato')} ↗`, 'contact', 'contact', text(contact.label)):'';
    lastProfile=profile;lastData=d;syncSections();
    document.body.classList.add('content-ready');
    const loading=document.getElementById('page-load-status');if(loading)loading.hidden=true;
    stopPromotionObserver();stopPromotionObserver=window.CNM_PROMOTION_VIEWS.watch(document,track,seenPromotions);
  }
  // Shows only sections with visible items, and rebuilds the section shortcuts (also after the gallery loads).
  let lastProfile=null,lastData=null;
  function syncSections(){
    const profile=lastProfile;if(!profile)return;
    for(const [key,id] of Object.entries({stays:'stays',destinations:'destination-grid',highlights:'highlights',products:'products',gallery:'megabio-gallery',socials:'socials'})){const section=document.querySelector(`[data-bio-section="${key}"]`);section.hidden=!profile.sections[key].enabled||!(document.getElementById(id).children.length||(key==='socials'&&document.getElementById('contact').children.length));}
    const navigation=document.getElementById('bio-navigation');if(navigation){const visible=[...document.querySelectorAll('[data-bio-section]')].filter(section=>!section.hidden);visible.forEach(section=>section.id='bio-'+section.dataset.bioSection);navigation.hidden=visible.length<2;navigation.innerHTML=visible.map(section=>{const title=profile.sections[section.dataset.bioSection].title;return `<a href="#${section.id}" title="${esc(title)}">${esc(title)}</a>`;}).join('');}
  }

  async function deadline(operation,ms){let timer;try{return await Promise.race([operation,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Content timed out')),ms);})]);}finally{clearTimeout(timer);}}
  // The bundled fallback (defaults.js, ~70 KB) is downloaded only when no saved content can be reached.
  function loadDefaults(){if(window.CNM_DEFAULT_DATA)return Promise.resolve(window.CNM_DEFAULT_DATA);return new Promise(resolve=>{const tag=document.createElement('script');tag.src='/defaults.js';tag.onload=()=>resolve(window.CNM_DEFAULT_DATA||{});tag.onerror=()=>resolve({});document.head.appendChild(tag);});}
  async function fetchContent(url,cache='no-store'){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4000);try{const response=await fetch(url,{cache,signal:controller.signal});return response.ok?await response.json():null;}finally{clearTimeout(timer);}}
  async function init() {
    let data = {};
    let serverLoaded = false;
    try { if (window.CNM_SUPABASE_READY) await deadline(window.CNM_SUPABASE_READY,4000); } catch (_) {}
    if (window.CNM_SUPABASE_CLIENT) {
      try {
        const {data:row,error} = await deadline(window.CNM_SUPABASE_CLIENT.from('site_content').select('payload').eq('id',1).maybeSingle(),6000);
        if (!error && row?.payload) { data = row.payload; serverLoaded = true; }
      } catch (_) {}
    }
    if (!serverLoaded) {
    try { const fallback = await fetchContent('/api/content','default'); if (fallback) { data = fallback; serverLoaded = true; } } catch (_) {}
    }
    if (!serverLoaded) { try { const fallback = await fetchContent('./conteudo.json'); if (fallback) {data = fallback;serverLoaded=true;} } catch (_) {} }
    if (!serverLoaded) { try { const saved = localStorage.getItem(KEY); if (saved) data = JSON.parse(saved); } catch (_) {} }
    if (!serverLoaded && !Object.keys(data || {}).length) data = await loadDefaults();
    render(data);
  }
  window.CasalPage = { KEY, render, normalizeContent, syncSections, current: () => lastData };
  async function track(payload) {
    try { if (window.CNM_SUPABASE_READY) await window.CNM_SUPABASE_READY; } catch (_) {}
    if (window.CNM_SUPABASE_CLIENT) {
      const row = {kind:payload.type, link_id:String(payload.id || '').slice(0,80), label:String(payload.label || '').slice(0,120)};
      if (payload.type === 'location') { row.lat=payload.lat; row.lon=payload.lon; }
      try { await window.CNM_SUPABASE_CLIENT.from('site_events').insert(row); } catch (_) {}
      return;
    }
    // Visitors send events to /api/track, which validates and rate-limits them.
    const endpoint = '/api/track';
    const body = JSON.stringify(payload.type === 'location' ? {type:'location',lat:payload.lat,lon:payload.lon} : {type:payload.type,id:payload.id,label:payload.label});
    try { if (navigator.sendBeacon && navigator.sendBeacon(endpoint, new Blob([body], {type:'application/json'}))) return; } catch (_) {}
    fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});
  }
  document.addEventListener('click', e => {
    const link = e.target.closest?.('[data-track]');
    if (link&&!link.closest('[hidden]')) track({type:'click',id:link.dataset.track,label:link.dataset.label || link.textContent.trim()});

  });
  document.addEventListener('error',event=>{const node=event.target;if(node.tagName==='IMG'&&document.querySelector('.page')?.contains(node)){node.outerHTML=placeholder(node.alt,node.className);}},true);
  track({type:'visit',id:'page',label:'Página'});
  if ('IntersectionObserver' in window) {
    const seen = new Set(), timers = new Map();
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      const node = entry.target;
      if (!node.hidden && entry.isIntersecting && entry.intersectionRatio >= .5 && !seen.has(node) && !timers.has(node)) {
        timers.set(node, setTimeout(() => {
          const r = node.getBoundingClientRect(), visible = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
          if (!node.hidden && r.height && visible / r.height >= .5) {
            seen.add(node);
            const id = node.dataset.section.toLowerCase().replace(/[^a-z0-9]+/g, '-');
            track({type:'section', id, label:node.dataset.section});
          }
          timers.delete(node);
        }, 1000));
      } else if ((!entry.isIntersecting || entry.intersectionRatio < .5) && timers.has(node)) {
        clearTimeout(timers.get(node)); timers.delete(node);
      }
    }), {threshold:[.5]});
    document.querySelectorAll('[data-section]').forEach(section => observer.observe(section));
  }
  init();
})();
