(() => {
  'use strict';

  // ===== 布局重排：紧凑 Apple 风 header + 状态贴标题 + 搜索框 =====
  function applyLayout() {
    const inner = document.querySelector('.container');
    const widgets = document.querySelector('#information-widgets');
    if (!inner || !widgets || inner.classList.contains('graphite-shell')) return;
    const form = widgets.querySelector('.information-widget-search');
    const row = widgets.querySelector('.information-widget-resource')?.parentElement;
    if (!form || !row) return;
    inner.classList.add('graphite-shell');
    const header = document.createElement('header');
    header.className = 'graphite-header';
    header.innerHTML = '<h1>我的导航</h1>';
    const date = document.createElement('time');
    date.className = 'graphite-date';
    date.textContent = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date());
    row.classList.add('graphite-resources');
    header.append(date, row);
    form.classList.add('graphite-search');
    const input = form.querySelector('input');
    if (input) { input.placeholder = '搜索网页'; input.setAttribute('aria-label', '搜索网页'); }
    inner.insertBefore(header, widgets);
    header.after(form);
    widgets.hidden = true;
    document.body.classList.add('graphite-preview');
  }

  const keys = { favorites: 'homepage-nav:favorites:v1', recent: 'homepage-nav:recent:v1' };
  const limit = 8;
  const serviceLink = 'a.service-title-text, a.service-icon';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function button(text, action) {
    const node = element('button', 'nav-personal__control', text);
    node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }

  function linkIcon(service) {
    if (!/^\/icons\/[a-z0-9_-]+\.(svg|png|webp)$/i.test(service.icon ?? '')) return null;
    const icon = element('img');
    icon.src = service.icon;
    icon.alt = '';
    icon.loading = 'lazy';
    return icon;
  }

  async function mount(layout) {
    const response = await fetch('/api/services', { credentials: 'same-origin' });
    if (!response.ok) throw new Error(`Homepage services HTTP ${response.status}`);
    const groups = await response.json();
    const services = new Map();
    for (const group of groups) {
      for (const entry of group.services ?? []) {
        if (!entry.name || !/^https?:\/\//i.test(entry.href ?? '')) continue;
        const href = new URL(entry.href).href;
        services.set(entry.name, { name: entry.name, href, icon: entry.icon });
      }
    }
    if (!services.size || document.querySelector('.nav-personal') || !layout.isConnected) return;

    const volatile = { favorites: [], recent: [] };
    let storageAvailable = true;
    let view = 'favorites';
    let sorting = false;
    let dragged = null;

    const section = element('section', 'nav-personal');
    section.setAttribute('aria-label', '个人导航');
    const toolbar = element('div', 'nav-personal__toolbar');
    const tabs = element('div', 'nav-personal__tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', '个人导航视图');
    const actions = element('div', 'nav-personal__actions');
    const list = element('ul', 'nav-personal__list');
    const empty = element('p', 'nav-personal__empty');
    const live = element('span', 'nav-personal__screen-reader');
    live.setAttribute('role', 'status');
    live.setAttribute('aria-atomic', 'true');
    const storageNotice = element('p', 'nav-personal__empty', '此浏览器暂时无法保存，刷新后会清空。');
    storageNotice.hidden = true;

    function read(kind) {
      if (storageAvailable) {
        try {
          const stored = JSON.parse(localStorage.getItem(keys[kind]) ?? '[]');
          volatile[kind] = Array.isArray(stored) ? [...new Set(stored.filter(name => services.has(name)))] : [];
        } catch {
          storageAvailable = false;
          storageNotice.hidden = false;
        }
      }
      return volatile[kind];
    }

    function save(kind, names) {
      volatile[kind] = names;
      if (storageAvailable) {
        try {
          localStorage.setItem(keys[kind], JSON.stringify(names));
        } catch {
          storageAvailable = false;
          storageNotice.hidden = false;
        }
      }
    }

    function visit(name) {
      save('recent', [name, ...read('recent').filter(item => item !== name)].slice(0, limit));
      if (view === 'recent') setTimeout(() => { if (view === 'recent') render(); }, 0);
    }

    function move(name, target, direction) {
      const favorites = [...read('favorites')];
      const from = favorites.indexOf(name);
      const to = favorites.indexOf(target);
      if (from < 0 || to < 0 || from === to) return;
      favorites.splice(from, 1);
      favorites.splice(to, 0, name);
      save('favorites', favorites);
      live.textContent = `${name} 移到第 ${to + 1} 位`;
      render();
      const row = [...list.children].find(item => item.dataset.name === name);
      const next = row?.querySelector(`[data-direction="${direction}"]:not(:disabled)`) ?? row?.querySelector('button:not(:disabled)');
      if (direction) next?.focus({ preventScroll: true });
    }

    function renderSortRow(row, service, index, names) {
      row.className = 'nav-personal__chip nav-personal__sort';
      row.draggable = true;
      const label = element('span', '', service.name);
      const left = button('←', () => move(service.name, names[index - 1], 'left'));
      const right = button('→', () => move(service.name, names[index + 1], 'right'));
      left.dataset.direction = 'left';
      right.dataset.direction = 'right';
      left.setAttribute('aria-label', `${service.name} 前移`);
      right.setAttribute('aria-label', `${service.name} 后移`);
      left.disabled = index === 0;
      right.disabled = index === names.length - 1;
      row.append(label, left, right);
    }

    function render() {
      const names = read(view);
      favoritesButton.setAttribute('aria-pressed', String(view === 'favorites'));
      recentButton.setAttribute('aria-pressed', String(view === 'recent'));
      manageButton.hidden = view !== 'favorites';
      sortButton.hidden = view !== 'favorites' || names.length < 2;
      sortButton.textContent = sorting ? '完成排序' : '排序';
      sortButton.setAttribute('aria-pressed', String(sorting));
      list.hidden = names.length === 0;
      empty.hidden = names.length > 0;
      empty.textContent = view === 'favorites' ? '点「管理收藏」添加常用入口。' : '访问的入口会显示在这里。';
      list.replaceChildren();
      names.forEach((name, index) => {
        const service = services.get(name);
        const row = element('li');
        row.dataset.name = name;
        if (sorting && view === 'favorites') {
          renderSortRow(row, service, index, names);
        } else {
          const link = element('a', 'nav-personal__chip');
          link.href = service.href;
          link.target = '_blank';
          link.rel = 'noreferrer';
          const icon = linkIcon(service);
          if (icon) link.append(icon);
          link.append(element('span', '', service.name));
          row.append(link);
        }
        list.append(row);
      });
    }

    const dialog = element('dialog', 'nav-personal__dialog');
    const heading = element('h2', '', '管理收藏');
    heading.id = 'nav-personal-manage-title';
    dialog.setAttribute('aria-labelledby', heading.id);
    const dialogHeader = element('div', 'nav-personal__dialog-header');
    const options = element('div', 'nav-personal__options');
    dialogHeader.append(heading, button('完成', () => dialog.close()));
    dialog.append(dialogHeader, options);

    function openManager() {
      const favorites = read('favorites');
      options.replaceChildren();
      for (const service of services.values()) {
        const label = element('label', 'nav-personal__option');
        const checkbox = element('input');
        checkbox.type = 'checkbox';
        checkbox.checked = favorites.includes(service.name);
        checkbox.addEventListener('change', () => {
          const names = read('favorites').filter(name => name !== service.name);
          if (checkbox.checked) names.push(service.name);
          if (names.length < 2) sorting = false;
          save('favorites', names);
          render();
        });
        const icon = linkIcon(service);
        label.append(checkbox);
        if (icon) label.append(icon);
        label.append(element('span', '', service.name));
        options.append(label);
      }
      dialog.showModal();
    }

    function changeView(next) {
      view = next;
      sorting = false;
      render();
    }

    const favoritesButton = button('收藏', () => changeView('favorites'));
    const recentButton = button('最近访问', () => changeView('recent'));
    const manageButton = button('管理收藏', openManager);
    const sortButton = button('排序', () => { sorting = !sorting; render(); });
    tabs.append(favoritesButton, recentButton);
    actions.append(manageButton, sortButton);
    toolbar.append(tabs, actions);
    section.append(toolbar, list, empty, storageNotice, live, dialog);
    layout.before(section);
    render();

    function recordClick(event) {
      if (event.type === 'auxclick' && event.button !== 1) return;
      const anchor = event.target.closest('a[href]');
      const row = anchor?.closest('li[data-name]');
      if (!row || !services.has(row.dataset.name)) return;
      if (row.closest('.nav-personal__list') === list || (layout.contains(row) && anchor.matches(serviceLink))) {
        visit(row.dataset.name);
      }
    }
    for (const event of ['click', 'auxclick']) document.addEventListener(event, recordClick, true);
    layout.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const card = event.target.closest('#layout-groups li.service > .service-card');
      if (!card || !layout.contains(card) || event.target.closest('a,button,input,select,textarea')) return;
      card.querySelector('a.service-title-text, a.service-icon')?.click();
    });
    window.addEventListener('storage', event => {
      if (event.key === keys[view] || event.key === null) render();
    });

    function dragRow(event) {
      return event.target.closest('.nav-personal__sort');
    }
    function resetDrag() {
      dragged = null;
      list.querySelector('[data-drop]')?.removeAttribute('data-drop');
    }
    list.addEventListener('dragstart', event => {
      const row = dragRow(event);
      if (!sorting || !row) return;
      dragged = row.dataset.name;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', dragged);
    });
    list.addEventListener('dragover', event => {
      const row = dragRow(event);
      if (!dragged || !row || row.dataset.name === dragged) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      list.querySelector('[data-drop]')?.removeAttribute('data-drop');
      row.setAttribute('data-drop', '');
    });
    list.addEventListener('drop', event => {
      const row = dragRow(event);
      if (!dragged || !row) return;
      event.preventDefault();
      const name = dragged;
      resetDrag();
      move(name, row.dataset.name);
    });
    list.addEventListener('dragend', resetDrag);
  }

  function start() {
    const layout = document.querySelector('#layout-groups');
    const widgets = document.querySelector('#information-widgets');
    if (!layout || !widgets) return false;
    applyLayout();
    mount(layout).catch(error => console.warn('Homepage personal navigation unavailable:', error.message));
    return true;
  }

  if (!start()) {
    const observer = new MutationObserver(() => { if (start()) observer.disconnect(); });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    window.setTimeout(() => observer.disconnect(), 10000);
  }
})();
