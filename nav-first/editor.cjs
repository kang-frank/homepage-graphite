const fs = require('node:fs');
const {createHash, randomUUID} = require('node:crypto');
const file = '/app/config/nav-editor.json';
const digest = value => createHash('sha256').update(value).digest('hex');
const assetPath = id => `/nav-media/${id}`;
const assetId = /^\/nav-media\/([a-f0-9]{64})$/;
const limit = 2600000;
function load(groups) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const normalized = groups().flatMap(group => Object.entries(group)).map(([name, entries]) => ({
    name,
    cards: entries.flatMap(entry => Object.entries(entry)).map(([label,item]) => ({
      id: digest(JSON.stringify([name,label,item.href])), label, href:item.href,
      icon:item.icon || '', description:item.description || '', legacy:label
    }))
  }));
  return {revision:'initial',background:'',assets:{},groups:normalized};
}
function respond(res, status, body, type = 'application/json', head = false) {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  res.writeHead(status, {'Content-Type':type,'Content-Length':data.length,'X-Content-Type-Options':'nosniff','Cache-Control':status===200 && type==='image/webp' ? 'private, max-age=86400, immutable' : 'no-store'});
  res.end(head ? undefined : data);
}
function image(raw, state, max) {
  const match = /^data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})$/.exec(raw || '');
  if (!match || match[1].length > max) throw new Error('图片大小超出限制或格式不受支持');
  const data = Buffer.from(match[1], 'base64');
  if (data.length < 26 || data.toString('ascii',0,4) !== 'RIFF' || data.toString('ascii',8,12) !== 'WEBP' || data.readUInt32LE(4) !== data.length - 8 || !['VP8 ', 'VP8L', 'VP8X'].includes(data.toString('ascii',12,16))) throw new Error('图片内容无效');
  const hash = digest(data);
  state.assets[hash] = data.toString('base64');
  return assetPath(hash);
}
function value(input, max) {
  if (typeof input !== 'string' || input.length > max) throw new Error('输入内容太长或格式不正确');
  return input.trim();
}
function update(state, body) {
  if (body.action === 'background') { state.background = body.image ? image(body.image,state,2000000) : ''; return; }
  if (body.action === 'group') {
    const name = value(body.name, 24).normalize('NFC');
    if (!name || /[\p{Cc}]/u.test(name) || ['全部','新建分组'].includes(name)) throw new Error('请输入有效的分组名称');
    if (state.groups.some(group => group.name.toLowerCase() === name.toLowerCase())) throw new Error('已有同名分组');
    if (state.groups.length >= 24) throw new Error('最多保存 24 个分组');
    state.groups.push({name, cards: []});
    return;
  }
  const group = state.groups.find(item => item.name === body.group);
  if (body.action === 'delete-group') {
    if (!group) throw new Error('分组已不存在');
    if (state.groups.length <= 1) throw new Error('至少保留一个分组');
    if (body.mode === 'move') {
      const target = state.groups.find(item => item.name === body.target && item !== group);
      if (!target) throw new Error('请选择接收卡片的分组');
      target.cards.push(...group.cards);
    } else if (body.mode !== 'delete') {
      throw new Error('请选择卡片处理方式');
    }
    state.groups.splice(state.groups.indexOf(group), 1);
    return;
  }
  const previous = state.groups.find(item => item.cards.some(card => card.id === body.id));
  const index = previous?.cards.findIndex(card => card.id === body.id);
  if (body.id && !previous) throw new Error('卡片已不存在');
  if (body.action === 'delete' && previous) { previous.cards.splice(index,1); return; }
  if (body.action === 'move') {
    if (!previous || !group || body.before === body.id) throw new Error('请选择有效的移动位置');
    if (body.before !== null && !group.cards.some(card => card.id === body.before)) throw new Error('目标位置已变化，请刷新后重试');
    const [card] = previous.cards.splice(index, 1);
    const target = body.before === null ? group.cards.length : group.cards.findIndex(item => item.id === body.before);
    group.cards.splice(target, 0, card);
    return;
  }
  if (body.action !== 'card' || !group) throw new Error('请选择分组');
  const href = new URL(value(body.href,2048));
  if (!['http:','https:'].includes(href.protocol) || href.username || href.password) throw new Error('请输入有效的 HTTP 或 HTTPS 网址');
  const card = previous?.cards[index] || {id:randomUUID(),legacy:'',icon:''};
  Object.assign(card, {href:href.href,label:value(body.label,80) || href.hostname,description:value(body.description,150)});
  if (body.image) card.icon = image(body.image,state,180000);
  if (!previous && state.groups.reduce((n,item)=>n+item.cards.length,0) >= 80) throw new Error('最多保存 80 张卡片');
  if (previous !== group) { if (previous) previous.cards.splice(index,1); group.cards.push(card); }
}
function save(state) {
  const used = new Set([state.background,...state.groups.flatMap(g=>g.cards.map(c=>c.icon))].map(src=>assetId.exec(src)?.[1]));
  for (const key of Object.keys(state.assets)) if (!used.has(key)) delete state.assets[key];
  const data = JSON.stringify(state);
  if (data.length > 16000000) throw new Error('图片总量超出限制，请缩小图片');
  const temp = `${file}.${randomUUID()}`;
  fs.writeFileSync(temp,data,{flag:'wx',mode:0o600});
  try { fs.renameSync(temp,file); } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}
async function write(req,res,groups) {
  if (!['http','https'].some(scheme=>req.headers.origin===`${scheme}://${req.headers.host}`) || req.headers['sec-fetch-site'] === 'cross-site' || req.headers['content-type'] !== 'application/json') {
    respond(res,403,{error:'请在导航页内操作'}); return;
  }
  let size=0;
  const chunks=[];
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= limit) chunks.push(chunk);
    else { respond(res,413,{error:'图片过大'}); return; }
  }
  try {
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const state=load(groups);
    if (body.revision !== state.revision) { respond(res,409,{error:'页面已在其他设备上更新，请刷新后重试'}); return; }
    update(state,body);
    state.revision=randomUUID();
    save(state);
    respond(res,200,{revision:state.revision});
  } catch (error) { respond(res,400,{error:error instanceof TypeError ? '请检查网址和输入内容' : error.code ? '保存失败' : error.message}); }
}
function handle(req,res,route,groups) {
  if (route === '/nav-edit' && req.method === 'POST') {
    write(req,res,groups).catch(()=>{ if (!res.headersSent) respond(res,400,{error:'无法读取请求'}); });
    return true;
  }
  const match = assetId.exec(route);
  if (!match || !['GET','HEAD'].includes(req.method)) return false;
  const media=load(groups).assets[match[1]];
  if (media) respond(res,200,Buffer.from(media,'base64'),'image/webp',req.method==='HEAD');
  else respond(res,404,{error:'图片不存在'});
  return true;
}
module.exports = {load,handle,assetId};
