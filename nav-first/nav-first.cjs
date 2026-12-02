const fs = require('node:fs');
const path = require('node:path');
const yaml = require('/app/node_modules/js-yaml');
const editor = require('./editor.cjs');
const config = '/app/config';
const read = name => fs.readFileSync(path.join(config, name), 'utf8');
const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function href(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch { return ''; }
}
const baseGroups = () => yaml.load(read('services.yaml'));
function groupsMarkup(groups) {
  return groups.map(({name,cards}) => {
    const markup = cards.map(({id,label,href:address,icon,description,legacy}) => {
      const link = href(address);
      if (!link) return '';
      const picture = /^\/icons\/[\w.-]+$/.test(icon) || editor.assetId.test(icon)
        ? `<img src="${escape(icon)}" alt="" width="24" height="24" decoding="async">`
        : escape([...label][0]?.toUpperCase());
      return `<li class="service" data-name="${escape(label)}" data-id="${escape(id)}" data-legacy="${escape(legacy)}" data-description="${escape(description)}"><div class="service-card"><a class="service-title service-title-text" href="${escape(link)}" target="_blank" rel="noreferrer" title="${escape(description || label)}"><span class="service-icon">${picture}</span><span class="service-name">${escape(label)}</span></a><button type="button" class="card-grip" hidden aria-label="移动 ${escape(label)}" title="拖动排序">⠿</button><button type="button" class="card-edit" hidden aria-label="编辑 ${escape(label)}">✎</button></div></li>`;
    }).join('');
    return `<section class="services-group" data-group="${escape(name)}"><ul class="services-list" aria-label="${escape(name)}">${markup}<li class="card-add" hidden><button type="button">＋ 添加卡片</button></li></ul></section>`;
  }).join('');
}
function groupNavigation(groups) {
  const buttons = groups.map(({name}) => `<button type="button" data-filter="${escape(name)}" aria-pressed="false">${escape(name)}</button>`).join('');
  return `<nav class="group-filters" aria-label="导航分组" hidden><button type="button" data-filter="" aria-pressed="true">全部</button>${buttons}<button type="button" id="new-group">＋ 新建分组</button><button type="button" id="delete-group" hidden>删除分组</button></nav>`;
}
const meters = [['cpu','CPU','▤'],['memory','内存','▥'],['disk','硬盘','▱']];
function resourcesMarkup() {
  return meters.map(([type, label, icon]) => `<div class="information-widget-resource" data-resource="${type}"><span class="resource-icon" aria-hidden="true">${icon}</span><div><div class="meter-label"><span class="resource-value">—</span><span class="pr-1">${label}</span></div><div class="resource-usage"><span></span></div></div></div>`).join('');
}
const layoutCSS = `
*{box-sizing:border-box}html{color-scheme:dark;background:#090c12}body{margin:0;min-height:100vh}a{color:inherit;text-decoration:none}button,input{font:inherit;color:inherit}button{cursor:pointer}ul{list-style:none;margin:0;padding:0}h1{margin:0} 
body.graphite-preview{background-color:#090c12!important} .graphite-preview .graphite-resources .meter-label{display:flex;justify-content:space-between;gap:4px;white-space:nowrap}.resource-usage{height:4px;border-radius:4px;background:#ffffff28}.resource-usage span{display:block;width:0;height:100%;border-radius:inherit;background:#ffffff62;transition:width .25s}.resource-icon{margin-right:3px} 
.graphite-preview #layout-groups .service-title.service-title-text{display:grid!important;min-height:inherit!important}.graphite-preview #layout-groups .services-group>button{color:inherit;background:none;border:0}.graphite-preview #layout-groups .services-list[hidden]{display:none!important}.graphite-preview #layout-groups [hidden]{display:none!important}
.graphite-preview form.graphite-search button{border:0;pointer-events:auto!important}.graphite-search button svg{width:16px;height:16px}.nav-personal__screen-reader{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.nav-personal__dialog{max-width:min(95vw,560px);max-height:85vh;border:1px solid #ffffff45;border-radius:12px;padding:1em}.nav-personal__dialog-header{display:flex;justify-content:space-between;align-items:center;gap:1em}.nav-personal__options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.4em}.nav-personal__option{display:flex;align-items:center;gap:.35em}.nav-placeholder{min-height:45px}.quick-nav{color:#fff;background:#17202c;border:1px solid #ffffff45;border-radius:10px;width:min(90vw,530px)}.quick-nav input{width:100%;padding:8px}.quick-nav a{display:block;padding:6px}.quick-nav ul{max-height:50vh;overflow:auto}.quick-nav::backdrop{background:#0008}
`;
function page() {
  const {groups,background,revision} = editor.load(baseGroups);
  const wall = editor.assetId.test(background) ? background : '/icons/bg.webp';
  const settings = yaml.load(read('settings.yaml'));
  const widgets = yaml.load(read('widgets.yaml'));
  const search = new URL(href(widgets.find(w => w.search)?.search.url));
  search.searchParams.delete('q');
  const searchFields = Array.from(search.searchParams, ([key,value]) => `<input type="hidden" name="${escape(key)}" value="${escape(value)}">`).join('');
  search.search = '';
  const css = read('custom.css').split('/* Hide the default layout while custom.js prepares the graphite layout.')[0].replaceAll('/icons/bg.webp',wall);
  const date = new Intl.DateTimeFormat('zh-CN', {month:'long',day:'numeric',weekday:'short',timeZone:'Asia/Shanghai'}).format(new Date());
  const title = escape(settings.title || '我的导航');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><link rel="icon" href="/homepage.ico"><link rel="preload" as="image" href="${wall}"><style>${css}\n${layoutCSS}\n${fs.readFileSync(path.join(__dirname,'editor.css'),'utf8')}</style><script defer src="/nav-first.js"></script></head><body class="graphite-preview" data-revision="${escape(revision)}"><div id="page_wrapper"><div id="inner_wrapper"><main class="container graphite-shell"><header class="graphite-header"><h1>${title}</h1><time class="graphite-date">${date}</time><div class="graphite-resources" aria-label="宿主机状态">${resourcesMarkup()}</div><div class="nav-edit-tools" hidden><button type="button" id="edit-cards" aria-label="编辑卡片" aria-pressed="false" title="编辑卡片">✎</button><button type="button" id="edit-background" aria-label="更换背景" title="更换背景"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="vertical-align:middle"><path d="M12 3a9 9 0 1 0 0 18h1.1a1.6 1.6 0 0 0 1.2-2.7 1.5 1.5 0 0 1 1.1-2.5H18a3 3 0 0 0 3-3.1A9 9 0 0 0 12 3Z"/><circle cx="7.5" cy="12" r=".8"/><circle cx="9.6" cy="7.7" r=".8"/><circle cx="14.4" cy="7.5" r=".8"/><circle cx="17.4" cy="10.8" r=".8"/></svg></button></div></header>
<form class="graphite-search" action="${escape(search)}" method="get" target="_blank" rel="noopener"><div><div></div><input name="q" aria-label="搜索网页" placeholder="搜索网页" type="search" required><div><div><button aria-label="搜索" type="submit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg></button></div></div></div>${searchFields}</form>
<div class="nav-placeholder" aria-hidden="true"></div>${groupNavigation(groups)}<div id="layout-groups" class="group-grid">${groupsMarkup(groups)}</div><dialog class="quick-nav" aria-label="搜索导航"><input type="search" aria-label="搜索导航" placeholder="搜索导航"><ul></ul></dialog>${fs.readFileSync(path.join(__dirname,'editor.html'),'utf8')}</main></div></div></body></html>`;
}
function client() {
  const existing = read('custom.js');
  const start = existing.indexOf('  function start() {');
  const mount = existing.indexOf('    const response = await fetch');
  const guard = existing.indexOf('    if (!services.size');
  if (start === -1 || mount === -1 || guard === -1) throw new Error('Unexpected Homepage custom.js format');
  const layoutStart = existing.indexOf('  // =====');
  const keysStart = existing.indexOf('  const keys');
  if (layoutStart === -1 || keysStart === -1) throw new Error('Unexpected Homepage custom.js layout marker');
  return existing.slice(0, layoutStart) + existing.slice(keysStart, mount).replace("    if (!/^", "    if (!/^\\/nav-media\\/[a-f0-9]{64}$$/.test(service.icon ?? '') && !/^") + `    const services = new Map([...layout.querySelectorAll('li[data-name]')].map(row => {
      const link = row.querySelector('a');
      const name = row.dataset.id;
      return [name, { name, label: row.dataset.name, legacy: row.dataset.legacy, href: link.href, icon: link.querySelector('img')?.getAttribute('src') }];
    }));
` + existing.slice(guard, start)
  .replace('stored.filter(name => services.has(name))', "stored.map(name => services.has(name) ? name : [...services.values()].find(service => service.legacy === name)?.name).filter(Boolean)")
  .replace('    function recordClick(event) {', '    function recordClick(event) {\n      if (document.body.classList.contains("editing-cards")) return;')
  .replaceAll("element('span', '', service.name)", "element('span', '', service.label)")
  .replaceAll('${service.name}', '${service.label}')
  .replace('${name} 移到', '${services.get(name)?.label || name} 移到')
  .replaceAll('row.dataset.name))', '(row.dataset.id || row.dataset.name)))')
  .replace('visit(row.dataset.name)', 'visit(row.dataset.id || row.dataset.name)')
  .replace('if (event.defaultPrevented', 'if (document.body.classList.contains("editing-cards")) return;\n      if (event.defaultPrevented')
  .replace('    layout.before(section);', '    document.querySelector(".nav-placeholder").replaceWith(section);') + `  mount(document.querySelector('#layout-groups')).catch(error => console.warn(error));\n})();\n` + fs.readFileSync(path.join(__dirname, 'nav-first-client.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname,'editor.js'),'utf8');
}
module.exports = function handleNav(req, res) {
  const route = req.url?.split('?')[0];
  const allowed = process.env.HOMEPAGE_ALLOWED_HOSTS?.split(',').map(s => s.trim().toLowerCase()) ?? [];
  if (!allowed.includes(req.headers.host?.toLowerCase())) return false;
  try {
    if (editor.handle(req,res,route,baseGroups)) return true;
    if (!['GET','HEAD'].includes(req.method) || !['/','/en','/en/','/nav-first.js'].includes(route)) return false;
    const script = route === '/nav-first.js';
    const body = script ? client() : page();
    res.writeHead(200, {'Content-Type': script ? 'application/javascript; charset=utf-8' : 'text/html; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Length': Buffer.byteLength(body)});
    res.end(req.method === 'HEAD' ? undefined : body);
    return true;
  } catch (error) {
    console.error('Homepage first render:', error.message);
    return false;
  }
};
