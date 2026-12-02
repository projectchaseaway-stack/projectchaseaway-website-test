import { mediaKeys, normalizeAttachments, serveMedia, uploadAttachment } from './section-media.mjs';
import { handlePages } from './local-pages.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const types = ['Concept', 'Experiment', 'Internal product', 'Client work'];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const rootDir = () => path.resolve(process.env.CHASEAWAY_LOCAL_CASES_DIR || '.local-cases');
const failure = (status, message) => Object.assign(new Error(message), { status });
const escape = value => String(value || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function records(root) {
  let files;
  try { files = await readdir(path.join(root, 'records')); }
  catch (err) { if (err.code === 'ENOENT') return []; throw err; }
  const latest = new Map();
  for (const file of files) {
    const [id, version, suffix] = file.split('.');
    if (!uuid.test(id) || !/^\d+$/.test(version) || !['json', 'rev'].includes(suffix)) continue;
    if ((latest.get(id)?.version || 0) < Number(version)) {
      latest.set(id, {version:Number(version), file:suffix === 'rev' ? path.join(file,'case.json') : file});
    }
  }
  return Promise.all([...latest.values()].map(async entry =>
    JSON.parse(await readFile(path.join(root, 'records', entry.file), 'utf8'))));
}

export async function readLocalPortfolio(root = rootDir()) {
  return (await records(root)).filter(item => item.visible).sort((a, b) => b.updated.localeCompare(a.updated));
}

function textField(body, key, max, required = false) {
  const value = body[key] ?? '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()))
    throw failure(422, 'Check the ' + key + ' field (up to ' + max + ' characters).');
  return value.trim();
}

async function saveImage(root, upload) {
  if (typeof upload !== 'string') throw failure(422, 'Choose a PNG, JPEG or WebP image.');
  const match = /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(upload);
  if (!match) throw failure(422, 'Choose a PNG, JPEG or WebP image.');
  const bytes = Buffer.from(match[1], 'base64');
  if (bytes.length > 2 * 1024 * 1024) throw failure(413, 'Choose a cover smaller than 2 MB.');
  let ext;
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a','hex'))) ext = 'png';
  else if (bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))) ext = 'jpg';
  else if (bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP') ext = 'webp';
  if (!ext) throw failure(422, 'The cover must contain a PNG, JPEG or WebP image.');
  const filename = createHash('sha256').update(bytes).digest('hex') + '.' + ext;
  const directory = path.join(root, 'media');
  await mkdir(directory, { recursive: true });
  const tmp = path.join(directory, randomUUID() + '.tmp');
  await writeFile(tmp, bytes);
  await rename(tmp, path.join(directory, filename));
  return '/cms/media/' + filename;
}

async function save(root, body) {
  if (!body || !uuid.test(body.id) || !Number.isSafeInteger(body.revision) || body.revision < 0)
    throw failure(400, 'Open or create a case study in the editor first.');
  const old = (await records(root)).find(item => item.id === body.id);
  if ((old?.revision || 0) !== body.revision) throw failure(409, 'A newer version was saved. Reopen this case study before editing.');
  const title = textField(body, 'title', 150, true);
  if (typeof body.visible !== 'boolean' || !types.includes(body.projectType)) throw failure(422, 'Choose a project type and visibility.');
  const slugBase = title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'case';
  const record = { id:body.id, revision:body.revision+1, updated:new Date().toISOString(),
    slug:old?.slug || 'local-' + slugBase + '-' + body.id, visible:body.visible, title, projectType:body.projectType,
    industry:textField(body, 'industry', 100), summary:textField(body, 'summary', 600, body.visible),
    challenge:textField(body, 'challenge', 8000), solution:textField(body, 'solution', 8000),
    results:textField(body, 'results', 8000) };
  for (const key of mediaKeys) {
    record[key] = Object.hasOwn(body,key) ? await normalizeAttachments(root,body[key]) : old?.[key] || [];
  }
  const alt = textField(body, 'alt', 250);
  if ((body.upload || (!body.removeCover && old?.cover)) && !alt) throw failure(422, 'Add alternative text for the cover.');
  if (body.upload) record.cover = {url:await saveImage(root, body.upload), alt};
  else if (!body.removeCover && old?.cover) record.cover = {...old.cover, alt};
  const directory = path.join(root, 'records');
  await mkdir(directory, { recursive:true });
  const tmp = path.join(directory, randomUUID()+'.tmp');
  const destination = path.join(directory, record.id + '.' + record.revision + '.rev');
  await mkdir(tmp);
  try {
    await writeFile(path.join(tmp,'case.json'), JSON.stringify(record,null,2));
    await rename(tmp, destination);
  } catch (err) {
    await rm(tmp,{recursive:true,force:true});
    if (await readdir(destination).then(() => true, () => false)) throw failure(409,'This case study changed. Reopen the latest version.');
    throw err;
  }
  return record;
}

function preview(record) {
  const sections = [['Challenge','challenge'],['Solution','solution'],['Verified results','results']];
  const stories = sections.map(([label,key])=>{
    const items=record[key+'Media'] || [];
    if (!record[key] && !items.length) return '';
    const gallery=items.map(item=>{
      const url=escape(item.url), alt=escape(item.alt);
      const player=item.kind==='image' ? '<img loading="lazy" src="'+url+'" alt="'+alt+'">' : '<video controls playsinline preload="metadata" src="'+url+'" aria-label="'+alt+'"></video>';
      return '<figure>'+player+(item.caption?'<figcaption>'+escape(item.caption)+'</figcaption>':'')+'</figure>';
    }).join('');
    return '<section><h2>'+label+'</h2><p>'+escape(record[key])+'</p>'+gallery+'</section>';
  }).join('');
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+escape(record.title)+' | Chaseaway draft preview</title><link rel="stylesheet" href="/cms/editor.css"></head><body><header><a href="/cms/">Chaseaway / Case studies</a><a href="/work/">Work</a></header><main class="proof"><p class="eyebrow">Local case study preview</p><h1>'+escape(record.title)+'</h1><p>'+escape(record.projectType)+' · '+escape(record.industry)+'</p><p class="lede">'+escape(record.summary)+'</p>'+(record.cover?'<img src="'+escape(record.cover.url)+'" alt="'+escape(record.cover.alt)+'">':'')+stories+'<a href="/cms/?edit='+record.id+'">Edit this case study</a></main></body></html>';
}

const loopback = value => ['localhost','127.0.0.1','[::1]','::1','::ffff:127.0.0.1'].includes(value);
export function localCasesPlugin({ root = rootDir() } = {}) {
  return {
    name:'chaseaway-local-case-editor',
    apply:'serve',
    config() { return {server:{fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.local-cases/**']}}}; },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        if (pathname !== '/cms' && !pathname.startsWith('/cms/')) return next();
        const send = (status, type, data) => { res.writeHead(status, {'Content-Type':type,'Cache-Control':'no-store',
          'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'same-origin',
          'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'"});res.end(data); };
        try {
          const host = req.headers.host || '';
          if (!loopback(req.socket.remoteAddress) || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host))
            throw failure(403, 'Open this editor on the local computer.');
          if (pathname==='/cms/pages' || pathname.startsWith('/cms/pages/')) return await handlePages(req,root,pathname,send);
          if (req.method === 'POST' && pathname === '/cms/api/attachments') {
            if (req.headers.origin !== 'http://'+host) throw failure(403,'Use the local case-study editor.');
            return send(201,'application/json',JSON.stringify(await uploadAttachment(req,root)));
          }
          if (['GET','HEAD'].includes(req.method) && await serveMedia(req,res,root,pathname)) return;
          if (req.method === 'POST' && pathname === '/cms/api/cases') {
            if (req.headers.origin !== 'http://'+host || req.headers['content-type']?.split(';')[0] !== 'application/json')
              throw failure(403, 'Use the local case-study form to save changes.');
            let size = 0; const chunks = [];
            for await (const chunk of req) {
              size += chunk.length;
              if (size > 3 * 1024 * 1024) throw failure(413, 'The form exceeds the upload limit.');
              chunks.push(chunk);
            }
            let body;
            try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch { throw failure(400,'Invalid form data.'); }
            const record = await save(root, body);
            // getStaticPaths() is cached for the life of the dev route module.
            // A page reload must resolve newly added and withdrawn local slugs.
            server.moduleGraph.invalidateAll();
            server.watcher.emit('change',path.resolve('src/pages/work/[slug].astro'));
            return send(200, 'application/json', JSON.stringify(record));
          }
          if (req.method !== 'GET') throw failure(405,'Unsupported method.');
          if (pathname === '/cms/api/cases') return send(200,'application/json',JSON.stringify((await records(root)).sort((a,b)=>b.updated.localeCompare(a.updated))));
          if (pathname.startsWith('/cms/preview/')) {
            const id = pathname.split('/')[3];
            const record = (await records(root)).find(item=>item.id===id);
            if (!record) throw failure(404,'Case study was not found.');
            return send(200,'text/html; charset=utf-8',preview(record));
          }
          const assets = {'/cms':['editor.html','text/html'], '/cms/':['editor.html','text/html'], '/cms/editor.css':['editor.css','text/css'], '/cms/editor.js':['editor.js','text/javascript']};
          if (!Object.hasOwn(assets, pathname)) throw failure(404,'Page unavailable.');
          const [file,type] = assets[pathname];
          return send(200,type+'; charset=utf-8',await readFile(path.resolve('plugins',file)));
        } catch (err) {
          const code = err.status || (err.code === 'ENOENT' ? 404 : 500);
          if (code === 500) server.config.logger.error('Local case editor: ' + err.message);
          return send(code,'application/json',JSON.stringify({error:err.status ? err.message : (code===404?'File unavailable.':'Could not open or save local files.')}));
        }
      });
    },
  };
}
