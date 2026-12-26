/* Prévia fiel da MegaBio dentro do painel. Usa o CSS público e repete a marcação de app.js;
   tests/panel-preview.test.cjs falha se as duas versões ficarem diferentes. */
(() => {
  const esc = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const shown = (data, root) => (data[root] || []).map((item, index) => ({item, ref:item._id || 'legacy:' + index})).filter(({item}) => item && item.active !== false);
  const containers = {stays:'stays', destinations:'destination-grid', highlights:'highlights', products:'products', socials:'socials'};

  const sectionShell = (root, title, note = '') => `<section class="section" data-bio-section="${root}"><div class="section-heading"><h2>${title}</h2>${note ? `<span>${note}</span>` : ''}</div><div class="${{stays:'stay-list',destinations:'destination-grid',highlights:'highlight-list',products:'product-list',socials:'socials'}[root]}" id="${containers[root]}"></div>${root === 'socials' ? '<div id="contact"></div>' : ''}</section>`;
  const body = `<main class="page"><header class="hero" id="hero" hidden></header><section class="identity" id="identity"></section><nav class="bio-navigation" id="bio-navigation" hidden></nav>${sectionShell('stays','Onde ficar','Hospedagens selecionadas')}${sectionShell('destinations','Explore por perto','Destinos selecionados')}${sectionShell('highlights','Destaques')}<section class="section" data-bio-section="gallery" hidden><div class="section-heading"><h2>Acervo autoral</h2><span>Fotos e vídeos exclusivos</span></div></section>${sectionShell('products','Achados para viajar')}${sectionShell('socials','Continue a viagem','Redes e contato')}<div class="bio-brand"><span class="brand-plate"><img class="brand-wordmark" src="/assets/brand/logo.png" alt="Casal no Mundo" width="180" height="84"></span></div></main>`;

  function shell(origin, {single, pickable}) {
    const css = ['/vendor/fonts/fonts.css', '/button-design.css', '/megabio.css', '/brand.css'].map(href => `<link rel="stylesheet" href="${origin}${href}">`).join('');
    const extra = 'html{scrollbar-width:none;scroll-behavior:auto}'
      + (pickable ? '[data-pick]{cursor:pointer}[data-pick]:hover{outline:3px solid #0b6478;outline-offset:3px}.identity[data-pick]:hover,.hero[data-pick]:hover{outline-offset:-3px}' : 'a{cursor:default}')
      + (single ? 'body{background:transparent}.page{width:100%;min-height:0;margin:0;padding:2px;border:0;background:transparent}.hero,.identity,.bio-navigation,.bio-brand,.section-heading{display:none!important}.section{margin:0}' : '');
    return `<!doctype html><html lang="pt-BR"><head><meta name="viewport" content="width=device-width,initial-scale=1">${css}<style>${extra}</style></head><body class="content-ready">${body}</body></html>`;
  }

  const placeholder = (alt, cls = '') => `<div class="media-placeholder ${esc(cls)}" role="img" aria-label="${esc(alt || 'Imagem indisponível')}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/></svg></div>`;

  function paint(doc, data, {profileTools, contact, icons, mediaUrl}) {
    const url = mediaUrl, destination = item => contact.destination(item);
    const image = (src, alt, cls = '') => url(src) ? `<img${cls ? ` class="${esc(cls)}"` : ''} src="${esc(url(src))}" alt="${esc(alt || '')}" loading="lazy" decoding="async">` : placeholder(alt, cls);
    const anchor = (href, content, cls = '') => url(href) ? `<a${cls ? ` class="${esc(cls)}"` : ''} href="${esc(url(href))}" target="_blank" rel="noopener noreferrer">${content}</a>` : `<div class="${esc(cls)} is-unlinked">${content}</div>`;
    const cards = {
      stays:s => { const kind = contact.stayLabels(s); return anchor(contact.stayDestination(s), `${image(s.image, s.title, 'stay-photo')}<div class="stay-copy">${kind.badge ? `<span class="stay-badge stay-badge--${kind.type}">${esc(kind.badge)}</span>` : ''}<span class="label">${esc(s.label || '')}</span><strong class="stay-title">${esc(s.title || '')}</strong><p>${esc(s.description || '')}</p><span class="facts">${(Array.isArray(s.facts) ? s.facts : String(s.facts || '').split(',').map(f => f.trim()).filter(Boolean)).map(f => `<span>${esc(f)}</span>`).join('')}</span>${kind.cta ? `<span class="stay-cta">${esc(kind.cta)} <span aria-hidden="true">→</span></span>` : ''}</div>`, `stay stay--${kind.type}`); },
      destinations:x => anchor(destination(x), `${image(x.image, x.title)}<div class="destination-copy"><h3>${esc(x.title || '')}</h3><p>${esc(x.description || '')}</p><span class="more">${esc(x.linkLabel || 'Guia do destino')} ↗</span></div>`, 'destination'),
      highlights:h => anchor(destination(h), `${image(h.image, h.title)}<span class="highlight-copy"><span class="label">${esc(h.label || 'Destaque')}</span><strong>${esc(h.title || '')}</strong><span>${esc(h.description || '')}</span></span><span class="highlight-arrow" aria-hidden="true">↗</span>`, 'highlight'),
      products:p => `<article class="product">${image(p.image, p.title)}<div><h3>${esc(p.title || '')}</h3><p>${esc(p.description || '')}</p><div class="buy-links">${url(destination(p)) ? anchor(destination(p), p.linkType === 'whatsapp' ? 'Falar no WhatsApp ↗' : 'Ver produto ↗') : ''}${(p.links || []).map(l => l.active === false || !url(destination(l)) ? '' : anchor(destination(l), `${esc(l.label)} ↗`)).join('')}</div></div></article>`,
      socials:s => url(destination(s)) ? anchor(destination(s), `${icons.render(s)}<span class="social-label">${esc(s.label)}</span><svg class="social-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 12 12 4M4 4h8v8"/></svg>`, 'social') : ''
    };

    const profile = profileTools.normalize(data.profile || {});
    profile.image = url(profile.image); profile.video = url(profile.video);
    profileTools.applySections(doc, profile.sections);
    profileTools.applyColors(doc.documentElement, profile.colors);
    const hero = doc.getElementById('hero'), identity = doc.getElementById('identity');
    profileTools.renderHero(hero, profile);
    hero.hidden = !profile.image && !(profile.heroType === 'video' && profile.video);
    identity.innerHTML = `<p class="eyebrow">${esc(data.profile?.eyebrow || '')}</p><h1>${esc(data.profile?.name || 'MegaBio')}</h1><p class="subline">${esc(data.profile?.subtitle || '')}</p>`;
    hero.dataset.pick = identity.dataset.pick = 'profile';

    for (const [root, id] of Object.entries(containers)) {
      const box = doc.getElementById(id), rows = shown(data, root).filter(({item}) => root !== 'socials' || url(destination(item)));
      box.innerHTML = rows.map(({item}) => cards[root](item)).join('');
      rows.forEach(({item, ref}, index) => {
        const node = box.children[index];
        node.dataset.pick = root; node.dataset.ref = ref;
        if (root === 'highlights') profileTools.applyHighlightCard(node, item.card);
      });
    }
    const link = data.contact || {}, contactBox = doc.getElementById('contact');
    contactBox.innerHTML = link.active !== false && url(link.url) ? anchor(link.url, `${esc(link.label || 'Contato')} ↗`, 'contact') : '';

    const visible = [...doc.querySelectorAll('[data-bio-section]')].filter(section => {
      const root = section.dataset.bioSection;
      // The protected collection loads only on the live page, never inside the panel preview.
      section.hidden = root === 'gallery' || !profile.sections[root].enabled || !(doc.getElementById(containers[root]).children.length || (root === 'socials' && contactBox.children.length));
      section.id = 'bio-' + root;
      return !section.hidden;
    });
    const nav = doc.getElementById('bio-navigation');
    nav.hidden = visible.length < 2;
    nav.innerHTML = visible.map(section => { const title = profile.sections[section.dataset.bioSection].title; return `<a href="#${section.id}" title="${esc(title)}">${esc(title)}</a>`; }).join('');
  }

  // O iframe não executa scripts: o painel desenha dentro dele e trata os cliques.
  function mount(frame, {single = false, onPick, tools}) {
    let data = null, doc = null;
    const fit = () => { if (single && doc) frame.style.height = doc.documentElement.querySelector('.page').offsetHeight + 'px'; };
    const draw = () => { if (doc && data) { paint(doc, data, tools); fit(); } };
    frame.addEventListener('load', () => {
      if (!frame.contentDocument?.getElementById('hero')) return;
      doc = frame.contentDocument;
      doc.addEventListener('click', event => {
        event.preventDefault();
        const jump = event.target.closest('#bio-navigation a');
        if (jump) { doc.getElementById(jump.getAttribute('href').slice(1))?.scrollIntoView(); return; }
        const pick = event.target.closest('[data-pick]');
        if (pick && onPick) onPick(pick.dataset.pick, pick.dataset.ref);
      });
      doc.addEventListener('load', fit, true);
      // Igual à página pública: foto que não abre vira um espaço neutro.
      doc.addEventListener('error', event => { if (event.target.tagName === 'IMG') { event.target.outerHTML = placeholder(event.target.alt, event.target.className); fit(); } }, true);
      draw();
    });
    frame.srcdoc = shell(location.origin, {single, pickable:!!onPick});
    return {paint(next) { data = next; draw(); }};
  }

  const api = {paint, shell, mount};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.CNM_PREVIEW = api;
})();
