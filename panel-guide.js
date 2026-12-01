(() => {
  const {sections, fields, site} = window.CNM_GUIDE_CONTENT;
  const controls = 'input:not([type="hidden"]), select, textarea, [data-pick-image]';
  const visible = node => {
    if (!node || node.disabled || node.closest('[hidden], [inert], [aria-hidden="true"], [data-tutorial-filtered]')) return false;
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      if (parent.matches('details:not([open])') && !parent.querySelector('summary')?.contains(node)) return false;
    }
    return true;
  };

  function helpFor(node) {
    const {dataset: d, name, id} = node;
    if (d.pickImage) return fields[d.pickImage === 'image-profile-video' ? 'video' : 'image'];
    if (Object.hasOwn(d, 'recordActive')) return fields['record.active'];
    if (d.recordField) return fields['record.' + d.recordField];
    if (d.recordCard) return fields['card.' + d.recordCard];
    if (d.shopKey) return fields['shop.' + d.shopKey];
    if (Object.hasOwn(d, 'reportPeriod')) return fields['analytics-period'];
    if (d.recordSearch) return fields.search;
    if (d.recordSort) return fields.sort;
    if (d.colorText || d.path?.startsWith('profile.colors.')) return fields.colors;
    if (d.path?.startsWith('profile.sections.')) return fields[d.path.endsWith('.title') ? 'sectionTitle' : 'sectionEnabled'];
    if (d.websitePath) {
      const path = d.websitePath;
      return site[/^sections\.\d+\.enabled$/.test(path) ? 'sectionEnabled' : path.split('.').at(-1)];
    }
    if (d.imageUrl !== undefined) return fields[d.path === 'profile.video' ? 'video' : 'image'];
    return fields[d.path || id] || fields[name];
  }

  function labelFor(node) {
    return node.getAttribute('aria-label') || node.labels?.[0]?.textContent.trim()
      || (node.matches('button') ? node.textContent.trim() : '') || 'Campo';
  }

  function moveFocus(node) {
    if (!node) return;
    if (!node.matches('button, input, select, textarea, a[href], summary, [tabindex]')) node.tabIndex = -1;
    node.focus({preventScroll:true});
    node.scrollIntoView?.({block:'center',behavior:'auto'});
  }

  function make(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function button(text, action, className = 'button') {
    const result = make('button', text, className);
    result.type = 'button';
    result.dataset.guideAction = action;
    return result;
  }

  function create({host, main, toggle, getScope, can, title, go, closeMenu}) {
    let view, scope, state, focusedField, linkedField, linkedDescription, panelSignature, position = 0;
    const note = make('div', '', 'panel-guide-field');
    note.id = 'panel-guide-field-description';
    const recordIntro = make('div', '', 'panel-guide-record');
    const noteHeading = make('strong');
    const noteText = make('p');
    const fieldStatus = make('small', '', 'panel-guide-field-status');
    const fieldControls = make('div', '', 'panel-guide-actions');
    const fieldBack = button('Campo anterior', 'field-back');
    const fieldNext = button('Próximo campo', 'field-next');
    const fieldDone = button('Voltar ao passo', 'field-done');
    fieldControls.append(fieldBack, fieldNext, fieldDone);
    note.append(noteHeading, noteText, fieldStatus, fieldControls);

    function load() {
      const nextScope = getScope();
      if (state && scope === nextScope) return;
      scope = nextScope;
      state = {active:false, positions:{}, reviewed:{}};
      try {
        const saved = JSON.parse(localStorage.getItem('cnm.panelGuide.v1.' + scope));
        if (saved) state = {active:saved.active === true, positions:saved.positions || {}, reviewed:saved.reviewed || {}};
      } catch (_) {}
      panelSignature = '';
    }

    function persist() {
      try { localStorage.setItem('cnm.panelGuide.v1.' + scope, JSON.stringify(state)); } catch (_) {}
    }

    const accessible = () => Object.keys(sections).filter(can);
    const activity = () => sections[view]?.[position];
    const currentView = () => document.getElementById('view-' + view);
    const dialog = () => document.getElementById('record-dialog');
    const inRecord = () => dialog()?.open;
    const matchedScope = (node, selector) => !selector || node.matches(selector) || !!node.closest(selector);

    function availableFields(currentStepOnly = true) {
      const root = inRecord() ? dialog() : currentView();
      const filter = inRecord() || !currentStepOnly ? null : activity()?.fields;
      return root ? [...root.querySelectorAll(controls)].filter(node =>
        visible(node) && matchedScope(node, filter) && !!helpFor(node) && !node.closest('[data-guide-ui]')
      ) : [];
    }

    function removeNote() {
      if (linkedField) {
        if (linkedDescription === null) linkedField.removeAttribute('aria-describedby');
        else linkedField.setAttribute('aria-describedby', linkedDescription);
      }
      linkedField = null;
      note.remove();
    }

    function showField(node) {
      const all = availableFields();
      const list = all.includes(node) ? all : availableFields(false);
      const index = list.indexOf(node);
      if (index < 0) return;
      if (linkedField !== node) {
        removeNote();
        linkedField = node;
        linkedDescription = node.getAttribute('aria-describedby');
        node.setAttribute('aria-describedby', [linkedDescription, note.id].filter(Boolean).join(' '));
        const anchor = node.closest('[data-image-editor]') || node.closest('.field, .color-field, label') || node;
        anchor.after(note);
      }
      focusedField = node;
      const label = labelFor(node).replace(/\s+/g,' ').slice(0, 110);
      const limits = [];
      let required = node.required;
      const field = node.dataset.recordField || node.dataset.shopKey;
      if (field === 'url' || field === 'phone') {
        const shop = node.closest('.shop-record');
        const choice = shop ? shop.querySelector('[data-shop-key="linkType"]') : dialog()?.querySelector('[data-record-field="linkType"]');
        if (field === 'phone' && choice?.value === 'whatsapp') required = true;
        if (field === 'url' && choice?.value === 'link' && (shop || view !== 'products')) required = true;
      }
      if (required) limits.push('Obrigatório.');
      if (node.maxLength > 0) limits.push('Até ' + node.maxLength + ' caracteres.');
      noteHeading.textContent = label + ' · ' + (index + 1) + '/' + list.length;
      noteText.textContent = [helpFor(node), ...limits].join(' ');
      const reportValue = node.matches('textarea, input:not([type="checkbox"], [type="radio"], [type="color"], [type="password"])');
      fieldStatus.textContent = reportValue ? (node.value.trim() ? 'Preenchido · confira antes de salvar' : required ? 'Falta preencher' : 'Campo opcional') : '';
      fieldStatus.hidden = !reportValue;
      fieldBack.disabled = index === 0;
      fieldNext.hidden = index === list.length - 1;
      fieldDone.hidden = !fieldNext.hidden;
    }

    function syncRecord() {
      const editor = inRecord() && dialog().querySelector('#record-dialog-body');
      if (!editor) {
        recordIntro.remove();
        if (focusedField && dialog()?.contains(focusedField)) { focusedField = null; removeNote(); }
        return;
      }
      if (recordIntro.parentNode !== editor) {
        const actions = make('div', '', 'panel-guide-actions');
        actions.append(button('Começar pelos campos', 'fields'),button('Revisar antes de salvar', 'record-review'));
        recordIntro.replaceChildren(
          make('strong', 'Guia do cadastro'),
          make('p', 'Confira o destino, preencha os campos e revise a visibilidade. Para sair do rascunho, use Cancelar.'),
          actions
        );
        editor.prepend(recordIntro);
      }
    }

    function render() {
      if (!state?.active || !activity() || !can(view)) return;
      const step = activity();
      const entries = accessible();
      const count = entries.filter(key => sections[key].every((_, i) => state.reviewed[key]?.includes(i))).length;
      const target = [...(step.target?.startsWith('#save-button') ? main : currentView()).querySelectorAll(step.target || 'guide-no-target')].find(visible);
      const canWalkFields = !!step.fields && availableFields().length > 0;
      const reviewed = state.reviewed[view]?.includes(position);
      const signature = JSON.stringify([view, position, entries, count, reviewed, !!target, canWalkFields]);
      if (signature !== panelSignature) {
        panelSignature = signature;
        const header = make('div', '', 'panel-guide-header');
        const heading = make('div');
        heading.append(make('strong','Guia do painel'),make('p',count + ' de ' + entries.length + ' áreas revisadas'));
        const select = make('select');
        select.dataset.guideSection = '';
        select.setAttribute('aria-label','Área do tutorial');
        for (const key of entries) {
          const option = make('option',title(key));
          option.value = key;
          option.selected = key === view;
          select.append(option);
        }
        header.append(heading,select,button('Pausar','pause'));
        const tabs = make('div','','panel-guide-steps');
        tabs.setAttribute('aria-label','Passos desta área');
        sections[view].forEach(({title: text}, i) => {
          const tab = button((i + 1) + '. ' + text,'step','panel-guide-step');
          tab.dataset.guideIndex = i;
          if (i === position) tab.setAttribute('aria-current','step');
          if (state.reviewed[view]?.includes(i)) tab.dataset.reviewed = 'true';
          tabs.append(tab);
        });
        const body = make('div','','panel-guide-body');
        body.append(make('h2',step.title),make('p',step.text));
        const actions = make('div','','panel-guide-actions');
        if (target) actions.append(button(step.open ? 'Abrir novo cadastro' : 'Localizar no painel','locate'));
        if (canWalkFields) actions.append(button('Percorrer campos','fields'));
        actions.append(button(reviewed ? 'Continuar' : 'Marcar revisado e continuar','next','button orange'));
        body.append(actions);
        host.replaceChildren(header,tabs,body);
      }
      syncRecord();
      if (focusedField && (!focusedField.isConnected || !visible(focusedField))) { focusedField = null; removeNote(); }
    }

    function hide() {
      focusedField = null;
      removeNote();
      recordIntro.remove();
      host.hidden = true;
      host.replaceChildren();
      panelSignature = '';
      toggle.setAttribute('aria-expanded','false');
    }

    function setView(name) {
      load();
      view = name;
      const saved = state.positions[name];
      position = Number.isInteger(saved) && sections[name]?.[saved] ? saved : 0;
      hide();
      if (!state.active) return;
      host.hidden = false;
      toggle.setAttribute('aria-expanded','true');
      render();
    }

    function selectStep(index) {
      if (!sections[view]?.[index]) return;
      position = index;
      state.positions[view] = index;
      persist();
      focusedField = null;
      removeNote();
      render();
      moveFocus(host.querySelector('[aria-current="step"]'));
    }

    function next() {
      state.reviewed[view] = [...new Set([...(state.reviewed[view] || []),position])];
      persist();
      if (position + 1 < sections[view].length) { selectStep(position + 1); return; }
      const entries = accessible();
      const ordered = [...entries.slice(entries.indexOf(view) + 1), ...entries.slice(0, entries.indexOf(view) + 1)];
      const nextView = ordered.find(key => sections[key].some((_, i) => !state.reviewed[key]?.includes(i)));
      if (nextView) {
        const firstPending = sections[nextView].findIndex((_, i) => !state.reviewed[nextView]?.includes(i));
        state.positions[nextView] = firstPending;
        persist();
        go(nextView);
        moveFocus(host.querySelector('[aria-current="step"]'));
        return;
      }
      render();
      if (entries.every(key => sections[key].every((_, i) => state.reviewed[key]?.includes(i)))) {
        const done = make('p','Todas as áreas disponíveis foram revisadas. Você pode voltar a qualquer passo.','panel-guide-done');
        done.tabIndex = -1;
        host.querySelector('.panel-guide-done')?.remove();
        host.append(done);
        moveFocus(done);
      }
    }

    function guideField(direction = 0) {
      let list = availableFields();
      if (focusedField && !list.includes(focusedField)) list = availableFields(false);
      const index = direction ? list.indexOf(focusedField) + direction : 0;
      const node = list[index];
      if (node) { showField(node); moveFocus(node); }
    }

    toggle.addEventListener('click', () => {
      if (!state || !can(view)) return;
      closeMenu();
      state.active = !state.active;
      persist();
      setView(view);
      if (state.active) moveFocus(host.querySelector('[aria-current="step"]'));
    });

    main.addEventListener('click', event => {
      const trigger = event.target.closest('[data-guide-action]');
      if (!trigger || !state?.active) return;
      const step = activity();
      switch (trigger.dataset.guideAction) {
        case 'pause': state.active = false; persist(); hide(); moveFocus(document.getElementById('page-title')); break;
        case 'step': selectStep(Number(trigger.dataset.guideIndex)); break;
        case 'next': next(); break;
        case 'fields': guideField(); break;
        case 'field-back': guideField(-1); break;
        case 'field-next': guideField(1); break;
        case 'field-done': {
          focusedField = null;
          removeNote();
          moveFocus(inRecord() ? recordIntro.querySelector('[data-guide-action="record-review"]') : host.querySelector('[data-guide-action="next"]'));
          break;
        }
        case 'record-review': moveFocus(dialog().querySelector('button[type="submit"]')); break;
        case 'locate': {
          const root = step.target === '#save-button' ? main : currentView();
          const target = [...root.querySelectorAll(step.target)].find(visible);
          if (!target) break;
          if (step.open) {
            target.click();
            syncRecord();
            moveFocus(recordIntro.querySelector('button'));
          } else moveFocus(target);
          break;
        }
      }
    });
    host.addEventListener('change', event => {
      if (event.target.matches('[data-guide-section]') && can(event.target.value)) {
        go(event.target.value);
        moveFocus(host.querySelector('[aria-current="step"]'));
      }
    });
    main.addEventListener('focusin', event => {
      if (state?.active && event.target.matches(controls) && helpFor(event.target)) showField(event.target);
    });
    main.addEventListener('input', event => {
      if (state?.active && focusedField === event.target) showField(focusedField);
    });
    const observer = new MutationObserver(records => {
      if (state?.active && !host.hidden && records.some(({target}) => target !== host && !host.contains(target) && !note.contains(target) && !recordIntro.contains(target))) render();
    });
    observer.observe(main, {childList:true, subtree:true, attributes:true, attributeFilter:['open','hidden']});
    return {setView, clear(){hide();view = null;state = null;}};
  }

  window.CNM_PANEL_GUIDE = {create};
})();
