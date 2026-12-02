(() => {
  const groups = document.getElementById('layout-groups');
  const dialog = document.querySelector('.quick-nav');
  const input = dialog.querySelector('input');
  const results = dialog.querySelector('ul');
  const links = [...groups.querySelectorAll('a[href]')];
  function filter() {
    const term = input.value.trim().toLowerCase();
    results.replaceChildren(...links.filter(link => `${link.textContent} ${link.title}`.toLowerCase().includes(term)).map(link => {
      const row = document.createElement('li');
      const result = document.createElement('a');
      result.textContent = link.textContent;
      result.href = link.href;
      result.target = '_blank';
      result.rel = 'noreferrer';
      row.append(result);
      return row;
    }));
  }
  input.addEventListener('input', filter);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
    if (event.key === 'Enter') results.querySelector('a')?.click();
  });
  document.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || !/^[\p{L}\p{N}/]$/u.test(event.key) || event.target.closest('input,textarea,select,[contenteditable],dialog')) return;
    event.preventDefault();
    dialog.showModal();
    input.value = event.key === '/' ? '' : event.key;
    filter();
    input.focus();
  });
  const clamp = value => Math.max(0, Math.min(100, value));
  const loaders = {
    cpu: ({cpu}) => [`${Math.round(cpu.usage)}%`, cpu.usage],
    memory: ({memory}) => [`${(memory.available / 1024 ** 3).toFixed(1)} GiB`, (1 - memory.available / memory.total) * 100],
    disk: ({drive}) => [`${Math.round(drive.available / 10 ** 9)} GB`, drive.use]
  };
  async function update(resource) {
    const kind = resource.dataset.resource;
    try {
      const response = await fetch(`/api/widgets/resources?type=${kind}${kind === 'disk' ? '&disk=%2F' : ''}`, {signal:AbortSignal.timeout(5000)});
      if (!response.ok) return;
      const [value, percent] = loaders[kind](await response.json());
      if (!Number.isFinite(percent)) return;
      resource.querySelector('.resource-value').textContent = value;
      resource.querySelector('.resource-usage span').style.width = `${clamp(percent)}%`;
    } catch { /* Preserve the last successful sample. */ }
  }
  function refresh() {
    if (!document.hidden) document.querySelectorAll('[data-resource]').forEach(update);
  }
  refresh();
  setInterval(refresh, 15000);
  document.addEventListener('visibilitychange', refresh);
})();
