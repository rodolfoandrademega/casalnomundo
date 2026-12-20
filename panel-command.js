/* Busca rápida do painel (Ctrl+K ou ⌘K): abre telas, cadastros e ações sem passar pelo menu. */
(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plain = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function match(entries, query, limit = 9) {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return entries
      .map((entry, index) => ({entry, index, label:plain(entry.label), all:plain(entry.label + ' ' + entry.group)}))
      .filter(row => words.every(word => row.all.includes(word)))
      .sort((a, b) => Number(b.label.startsWith(words[0] || '')) - Number(a.label.startsWith(words[0] || '')) || a.index - b.index)
      .slice(0, limit).map(row => row.entry);
  }

  function create({getEntries, enabled}) {
    const dialog = document.createElement('dialog');
    dialog.className = 'command-dialog';
    dialog.setAttribute('aria-label', 'Busca rápida');
    dialog.innerHTML = '<input type="text" id="command-input" role="combobox" aria-expanded="true" aria-controls="command-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Buscar tela, hospedagem, destino ou ação" aria-label="Buscar no painel"><ul id="command-list" role="listbox" aria-label="Resultados"></ul>';
    document.body.append(dialog);
    const input = dialog.querySelector('input'), list = dialog.querySelector('ul');
    let entries = [], shown = [], selected = 0;

    function paint() {
      shown = match(entries, input.value);
      selected = Math.max(0, Math.min(selected, shown.length - 1));
      list.innerHTML = shown.length
        ? shown.map((entry, index) => `<li role="option" id="command-${index}" data-index="${index}" aria-selected="${index === selected}"><span>${esc(entry.label)}</span><small>${esc(entry.group)}</small></li>`).join('')
        : '<li class="command-empty">Nada encontrado. Tente outro nome.</li>';
      if (shown.length) input.setAttribute('aria-activedescendant', 'command-' + selected);
      else input.removeAttribute('aria-activedescendant');
    }
    function close() { if (dialog.close) dialog.close(); else dialog.removeAttribute('open'); }
    function open() {
      if (!enabled() || dialog.open || document.querySelector('dialog[open]')) return;
      entries = getEntries(); selected = 0; input.value = ''; paint();
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
      input.focus();
    }
    function run(index) { const entry = shown[index]; if (!entry) return; close(); entry.run(); }

    input.addEventListener('input', () => { selected = 0; paint(); });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!shown.length) return;
        selected = (selected + (event.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
        paint(); list.children[selected].scrollIntoView?.({block:'nearest'});
      } else if (event.key === 'Enter') { event.preventDefault(); run(selected); }
    });
    dialog.addEventListener('click', event => {
      const row = event.target.closest('[data-index]');
      if (row) run(Number(row.dataset.index)); else if (event.target === dialog) close();
    });
    document.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k' && enabled()) { event.preventDefault(); open(); }
    });
    document.addEventListener('click', event => { if (event.target.closest('[data-open-command]')) open(); });
    return {open, close};
  }

  const api = {match, create};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.CNM_COMMAND = api;
})();
