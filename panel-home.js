/* Início do painel: pendências de conteúdo e contadores do menu. Só lê o conteúdo; nunca altera. */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const collections = [
    {root:'stays', view:'stay', one:'Hospedagem'},
    {root:'destinations', view:'destinations', one:'Destino'},
    {root:'products', view:'products', one:'Produto'},
    {root:'highlights', view:'highlights', one:'Destaque'},
    {root:'socials', view:'socials', one:'Rede'}
  ];
  const text = value => String(value ?? '').trim();
  const name = item => text(item.title) || text(item.label) || 'Sem título';

  function problems(root, item, destination, broken) {
    const found = [];
    if (!text(item.title) && !text(item.label)) found.push('sem título');
    if (root !== 'socials' && !text(item.image)) found.push('sem foto');
    else if (broken(text(item.image))) found.push('a foto não abre');
    const stayDestination = (typeof window !== 'undefined' && window.CNM_CONTACT?.stayDestination) || (typeof require === 'function' ? require('./contact-links').stayDestination : null);
    const hasLink = !!(root === 'stays' && stayDestination ? stayDestination(item) : destination(item)) || (root === 'products' && (item.links || []).some(link => link.active !== false && destination(link)));
    if (!hasLink) found.push(root === 'products' ? 'sem loja ou link' : 'sem link');
    if (root !== 'socials' && text(item.description).length < 15) found.push(text(item.description) ? 'descrição muito curta' : 'sem descrição');
    return found;
  }

  // Only items visitors can see are listed; hidden items are drafts on purpose.
  function pending(content, {can = () => true, destination = item => text(item.url), broken = () => false} = {}) {
    const rows = [];
    for (const {root, view, one} of collections) {
      if (!can(view)) continue;
      (content[root] || []).forEach((item, index) => {
        if (!item || item.active === false) return;
        const reasons = problems(root, item, destination, broken);
        if (reasons.length) rows.push({root, view, one, ref:item._id || 'legacy:' + index, title:name(item), reasons});
      });
    }
    return rows.sort((a, b) => b.reasons.length - a.reasons.length);
  }

  function counts(content) {
    return Object.fromEntries(collections.map(({root, view}) => [view, (content[root] || []).length]));
  }

  // Fotos hospedadas em outros sites podem sair do ar; cada endereço é conferido uma vez por sessão.
  const photos = new Map();
  let latest;
  function checkPhotos(content, can, done) {
    for (const {root, view} of collections) {
      if (root === 'socials' || !can(view)) continue;
      for (const item of content[root] || []) {
        const url = text(item?.image);
        if (!/^https:\/\//.test(url) || item.active === false || photos.has(url)) continue;
        photos.set(url, true);
        const probe = new Image();
        probe.onerror = () => { photos.set(url, false); done(); };
        probe.src = url;
      }
    }
  }

  function paint(content, {can, destination}) {
    const totals = counts(content);
    document.querySelectorAll('#menu [data-count]').forEach(el => { el.textContent = totals[el.dataset.count] || ''; });
    document.querySelectorAll('#quick-add [data-create]').forEach(button => { button.hidden = !can(button.dataset.jump); });
    const quick = document.getElementById('quick-add');
    if (quick) quick.hidden = ![...quick.querySelectorAll('[data-create]')].some(button => !button.hidden);

    const card = document.getElementById('pending-card');
    if (!card) return;
    const editable = collections.some(({view}) => can(view));
    card.hidden = !editable;
    if (!editable) return;
    latest = [content, {can, destination}];
    checkPhotos(content, can, () => paint(...latest));
    const rows = pending(content, {can, destination, broken:url => photos.get(url) === false}), shown = rows.slice(0, 5);
    document.getElementById('pending-count').textContent = rows.length
      ? (rows.length === 1 ? '1 item visível precisa de atenção' : rows.length + ' itens visíveis precisam de atenção')
      : 'Nenhuma pendência nos itens visíveis';
    document.getElementById('pending-list').innerHTML = shown.length
      ? shown.map(row => `<li><div><strong>${esc(row.title)}</strong><span>${esc(row.one)} · ${esc(row.reasons.join(', '))}</span></div><button type="button" class="button" data-open-root="${row.root}" data-open-ref="${esc(row.ref)}">Corrigir<span class="sr-only"> ${esc(row.title)}</span></button></li>`).join('')
        + (rows.length > shown.length ? `<li class="pending-more">E mais ${rows.length - shown.length}. A lista avança conforme você corrige.</li>` : '')
      : '<li class="pending-done">Todos os itens visíveis têm título, foto, descrição e link.</li>';
  }

  const api = {pending, counts, paint, collections, name};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.CNM_HOME = api;
})();
