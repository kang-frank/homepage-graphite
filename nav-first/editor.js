(() => {
  const root = document.body;
  const cardDialog = document.querySelector('#card-dialog');
  const wallDialog = document.querySelector('#background-dialog');
  const card = cardDialog.querySelector('form');
  const wall = wallDialog.querySelector('form');
  const edit = document.querySelector('#edit-cards');
  const cardPreview = card.querySelector('img');
  const wallPreview = wall.querySelector('.wall-preview');
  const remove = card.querySelector('[data-delete]');
  const sections = [...document.querySelectorAll('.services-group')];
  const filters = document.querySelector('.group-filters');
  const groupDialog = document.querySelector('#group-dialog');
  const groupForm = groupDialog.querySelector('form');
  const deleteButton = document.querySelector('#delete-group');
  const deleteDialog = document.querySelector('#delete-group-dialog');
  const deleteForm = deleteDialog.querySelector('form');
  const deleteSource = deleteForm.querySelector('[name="source"]');
  const deleteTarget = deleteForm.querySelector('[name="target"]');
  const deleteMode = deleteForm.querySelector('[name="mode"]');
  function refreshDeleteForm() {
    const group = sections.find(section => section.dataset.group === deleteSource.value);
    const count = group.querySelectorAll('li.service').length;
    deleteForm.querySelector('[data-summary]').textContent = `「${deleteSource.value}」有 ${count} 张卡片。`;
    deleteTarget.replaceChildren(...sections.filter(section => section !== group).map(section => new Option(section.dataset.group, section.dataset.group)));
    deleteForm.querySelector('[data-group-options]').hidden = count === 0;
    deleteTarget.closest('label').hidden = deleteMode.value !== 'move';
    deleteForm.querySelector('[type="submit"]').textContent = count === 0 ? '删除空分组' : deleteMode.value === 'move' ? '移动卡片并删除分组' : `删除分组和 ${count} 张卡片`;
  }
  deleteButton.addEventListener('click', () => {
    if (busy || sections.length <= 1) return;
    deleteForm.reset();
    deleteSource.replaceChildren(...sections.map(section => new Option(section.dataset.group, section.dataset.group)));
    deleteSource.value = activeGroup || sections[0].dataset.group;
    status(deleteForm, '');
    refreshDeleteForm();
    deleteDialog.showModal();
  });
  deleteSource.addEventListener('change', refreshDeleteForm);
  deleteMode.addEventListener('change', refreshDeleteForm);
  deleteForm.addEventListener('submit', event => {
    event.preventDefault();
    const mode = deleteForm.querySelector('[data-group-options]').hidden ? 'delete' : deleteMode.value;
    save(deleteForm, {action:'delete-group',group:deleteSource.value,mode,target:deleteTarget.value}, mode === 'move' ? deleteTarget.value : '');
  });
  let activeGroup = '';
  function showGroup(name) {
    activeGroup = name;
    for (const button of filters.querySelectorAll('[data-filter]')) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === name));
    }
    for (const section of sections) section.hidden = Boolean(name && section.dataset.group !== name);
    refreshAddButtons();
  }
  function refreshAddButtons() {
    const editing = root.classList.contains('editing-cards');
    deleteButton.hidden = !editing;
    deleteButton.disabled = sections.length <= 1;
    deleteButton.title = deleteButton.disabled ? '至少保留一个分组' : '';
    for (const section of sections) {
      const emptySelected = activeGroup === section.dataset.group && !section.querySelector('li.service');
      section.querySelector('.card-add').hidden = !emptySelected && (!editing || !activeGroup);
    }
  }
  for (const button of filters.querySelectorAll('[data-filter]')) button.addEventListener('click', () => showGroup(button.dataset.filter));
  document.querySelector('#new-group').addEventListener('click', () => {
    groupForm.reset();
    status(groupForm, '');
    groupDialog.showModal();
  });
  groupForm.addEventListener('submit', event => {
    event.preventDefault();
    const name = field(groupForm,'name').value.trim().normalize('NFC');
    save(groupForm, {action:'group', name}, name);
  });
  let cardId = '';
  let cardImage = '';
  let wallpaper = '';
  let busy = false;
  const moveStatus = document.createElement('div');
  moveStatus.className = 'move-status';
  moveStatus.setAttribute('role', 'status');
  root.append(moveStatus);
  let statusTimer;
  function announceMove(text) {
    clearTimeout(statusTimer);
    moveStatus.textContent = text;
    statusTimer = setTimeout(() => { moveStatus.textContent = ''; }, 5000);
  }
  const wallLayers = src => `linear-gradient(180deg,#03060a25 0%,#070a1099 48%,#080b10d6 100%),url("${src}")`;
  const currentBackground = document.querySelector('link[rel=preload][as=image]').getAttribute('href');
  const field = (form,name) => form.elements.namedItem(name);
  const status = (form,message) => { form.querySelector('[role=status]').textContent = message; };
  async function encode(file, width, height, max) {
    if (!file || file.size > 16000000) throw new Error('请选择 16 MB 以内的图片');
    const source = await createImageBitmap(file);
    try {
      const scale = Math.min(1,width/source.width,height/source.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(source.width*scale));
      canvas.height = Math.max(1,Math.round(source.height*scale));
      canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
      for (const quality of [.84,.72,.60,.45]) {
        const output = canvas.toDataURL('image/webp',quality);
        if (output.startsWith('data:image/webp;base64,') && output.length <= max) return output;
      }
      throw new Error('图片压缩后仍过大，请换一张');
    } finally { source.close(); }
  }
  async function save(form, values, nextGroup = activeGroup) {
    if (busy) return;
    busy = true;
    for (const control of form.querySelectorAll('button')) control.disabled = true;
    status(form,'正在保存…');
    try {
      const result = await fetch('/nav-edit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:root.dataset.revision,...values})});
      const data = await result.json();
      if (!result.ok) throw new Error(data.error || '保存失败');
      try { sessionStorage.setItem('nav-select-after-save', nextGroup); } catch { /* Default to all groups. */ }
      location.reload();
    } catch (error) {
      status(form,error.message);
      busy = false;
      for (const control of form.querySelectorAll('button')) control.disabled = false;
    }
  }
  function openCard(section,row) {
    card.reset();
    cardId = row?.dataset.id || '';
    cardImage = '';
    remove.hidden = !cardId;
    document.querySelector('#card-heading').textContent = row ? '编辑卡片' : '添加卡片';
    field(card,'group').value = section.dataset.group;
    field(card,'href').value = row?.querySelector('a').getAttribute('href') || '';
    field(card,'label').value = row?.dataset.name || '';
    field(card,'description').value = row?.dataset.description || '';
    const existing = row?.querySelector('img')?.getAttribute('src');
    cardPreview.hidden = !existing;
    if (existing) cardPreview.src = existing;
    status(card,'');
    cardDialog.showModal();
  }
  for (const section of sections) {
    const name = section.dataset.group;
    field(card,'group').add(new Option(name,name));
    section.querySelector('.card-add button').addEventListener('click',()=>openCard(section));
    for (const row of section.querySelectorAll('li.service')) {
      row.querySelector('.card-edit').addEventListener('click',()=>openCard(row.closest('[data-group]'),row));
      row.querySelector('a').addEventListener('click',event=>{
        if (edit.getAttribute('aria-pressed') !== 'true') return;
        event.preventDefault();
        openCard(row.closest('[data-group]'),row);
      });
    }
  }
  edit.addEventListener('click',()=>{
    const active = edit.getAttribute('aria-pressed') !== 'true';
    edit.setAttribute('aria-pressed',String(active));
    root.classList.toggle('editing-cards',active);
    for (const control of document.querySelectorAll('.card-edit,.card-grip')) control.hidden = !active;
    refreshAddButtons();
  });
  async function moveCard(row, section, before) {
    if (busy || row === before || (row.parentElement === before.parentElement && row.nextElementSibling === before)) return;
    busy = true;
    announceMove('正在保存排序…');
    try {
      const response = await fetch('/nav-edit', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action: 'move', revision: root.dataset.revision, id: row.dataset.id,
          group: section.dataset.group, before: before.dataset.id || null})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '保存失败');
      before.before(row);
      refreshAddButtons();
      root.dataset.revision = data.revision;
      announceMove('排序已保存');
    } catch (error) {
      announceMove(error.message);
    } finally {
      busy = false;
    }
  }
  let drag;
  function clearTarget() {
    drag.marker?.classList.remove('drop-before', 'drop-after', 'drop-end', 'drop-group');
    drag.marker = drag.before = drag.section = null;
  }
  function updateDrag() {
    if (!drag?.ghost) return;
    const {x, y, row, ghost} = drag;
    ghost.style.transform = `translate(${x + 12}px, ${y + 12}px)`;
    clearTarget();
    const target = document.elementFromPoint(x,y);
    const filter = target?.closest('[data-filter]');
    if (filter?.dataset.filter) {
      drag.section = sections.find(section => section.dataset.group === filter.dataset.filter);
      drag.before = drag.section?.querySelector('.card-add');
      drag.marker = filter;
      filter.classList.add('drop-group');
      return;
    }
    const section = target?.closest('.services-group');
    if (!section) return;
    const end = section.querySelector('.card-add');
    const tile = target.closest('li.service');
    if (tile === row) return;
    drag.section = section;
    drag.marker = tile || end;
    if (!tile) {
      drag.before = end;
      end.classList.add('drop-end');
      return;
    }
    const rect = tile.getBoundingClientRect();
    const after = x >= rect.left + rect.width / 2;
    drag.before = after ? tile.nextElementSibling : tile;
    tile.classList.add(after ? 'drop-after' : 'drop-before');
  }
  function tickDrag() {
    if (!drag?.ghost) return;
    const edge = 65;
    if (drag.y < edge || drag.y > innerHeight - edge) {
      window.scrollBy(0, drag.y < edge ? -14 : 14);
      updateDrag();
    }
    drag.frame = requestAnimationFrame(tickDrag);
  }
  document.addEventListener('pointerdown', event => {
    const grip = event.target.closest('.card-grip');
    if (!grip || busy || drag || event.button !== 0) return;
    const row = grip.closest('li.service');
    grip.setPointerCapture(event.pointerId);
    drag = {pointer: event.pointerId, row, x: event.clientX, y: event.clientY};
  });
  document.addEventListener('pointermove', event => {
    if (drag?.pointer !== event.pointerId) return;
    if (!drag.ghost && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
    if (!drag.ghost) {
      drag.ghost = document.createElement('div');
      drag.ghost.className = 'card-drag-ghost';
      drag.ghost.textContent = drag.row.dataset.name;
      root.append(drag.ghost);
      drag.row.classList.add('card-dragging');
      drag.frame = requestAnimationFrame(tickDrag);
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    updateDrag();
  });
  function endDrag(event) {
    if (drag?.pointer !== event.pointerId) return;
    if (event.type === 'pointerup' && drag.ghost) {
      drag.x = event.clientX;
      drag.y = event.clientY;
      updateDrag();
    }
    const {row, section, before, ghost, frame} = drag;
    clearTarget();
    ghost?.remove();
    row.classList.remove('card-dragging');
    cancelAnimationFrame(frame);
    drag = null;
    if (event.type === 'pointerup' && section && before) moveCard(row, section, before);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) document.addEventListener(type, endDrag);
  document.addEventListener('keydown', event => {
    if (!event.target.closest('.card-grip') || busy) return;
    const row = event.target.closest('li.service');
    let section = row.closest('[data-group]');
    let before;
    if (event.key === 'ArrowLeft') before = row.previousElementSibling;
    else if (event.key === 'ArrowRight') before = row.nextElementSibling?.nextElementSibling;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      section = sections[sections.indexOf(section) + (event.key === 'ArrowUp' ? -1 : 1)];
      before = section?.querySelector('.card-add');
    } else return;
    event.preventDefault();
    if (section && before) moveCard(row, section, before);
  });
  function imageInput(form, apply, width, height, max) {
    const input = field(form,'image');
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      const submit = form.querySelector('[type=submit]');
      const actions = form.querySelectorAll('[data-reset],[data-delete]');
      submit.disabled = true;
      for (const button of actions) button.disabled = true;
      status(form,'正在处理图片…');
      try {
        apply(await encode(file,width,height,max));
        submit.disabled = false;
        status(form,'');
      } catch (error) {
        apply('');
        status(form,error.message);
        submit.disabled = form === wall;
      } finally { for (const button of actions) button.disabled = false; }
    });
  }
  imageInput(card, image=>{cardImage=image;cardPreview.hidden=!image;if(image) cardPreview.src=image;},192,192,170000);
  imageInput(wall, image=>{wallpaper=image;wallPreview.style.backgroundImage=wallLayers(image || currentBackground);},1920,1400,1900000);
  card.addEventListener('submit',event=>{
    event.preventDefault();
    let href = field(card,'href').value.trim();
    if (!href.includes('://')) href = `https://${href}`;
    save(card,{action:'card',id:cardId,href,label:field(card,'label').value,description:field(card,'description').value,group:field(card,'group').value,image:cardImage});
  });
  remove.addEventListener('click',()=>{
    if (confirm(`删除「${field(card,'label').value}」吗？`)) save(card,{action:'delete',id:cardId});
  });
  document.querySelector('#edit-background').addEventListener('click',()=>{
    wall.reset();
    wallpaper = '';
    wallPreview.style.backgroundImage = wallLayers(currentBackground);
    wall.querySelector('[type=submit]').disabled = true;
    status(wall,'');
    wallDialog.showModal();
  });
  wall.addEventListener('submit',event=>{event.preventDefault();if(wallpaper) save(wall,{action:'background',image:wallpaper});});
  wall.querySelector('[data-reset]').addEventListener('click',()=>{wallpaper='';wallPreview.style.backgroundImage=wallLayers('/icons/bg.webp');save(wall,{action:'background',image:''});});
  for (const dialog of [cardDialog,wallDialog,groupDialog,deleteDialog]) {
    dialog.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('cancel',event=>{if(busy) event.preventDefault();});
  }
  let resumeGroup;
  try {
    resumeGroup = sessionStorage.getItem('nav-select-after-save');
    sessionStorage.removeItem('nav-select-after-save');
  } catch { /* Default to all groups. */ }
  showGroup(sections.some(section => section.dataset.group === resumeGroup) ? resumeGroup : '');
  filters.hidden = false;
  document.querySelector('.nav-edit-tools').hidden = false;
})();
