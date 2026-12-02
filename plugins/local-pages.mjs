import {randomUUID} from 'node:crypto';
import {mkdir, readFile, readdir, rename, rm, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {normalizeAttachments, uploadAttachment} from './section-media.mjs';

const catalog = async () => JSON.parse(await readFile(path.resolve('src/lib/page-fields.json'),'utf8'));
const fail = (status, message) => Object.assign(new Error(message),{status});
const emptyRecord = () => ({revision:0, draft:{copy:{},media:[]}, applied:null});

async function readRecord(page, root) {
  if (!/^[a-z0-9_-]+$/i.test(page)) throw fail(404,'Unknown page.');
  const dir = path.join(root,'pages',page);
  let revisions;
  try { revisions = await readdir(dir); }
  catch (error) { if (error.code==='ENOENT') return emptyRecord(); throw error; }
  const versions = revisions.filter(name=>/^\d+\.rev$/.test(name)).map(name=>Number.parseInt(name,10));
  if (!versions.length) return emptyRecord();
  return JSON.parse(await readFile(path.join(dir,Math.max(...versions)+'.rev','page.json'),'utf8'));
}

export async function readLocalPage(page, root = path.resolve(process.env.CHASEAWAY_LOCAL_CASES_DIR || '.local-cases')) {
  return (await readRecord(page,root)).applied;
}

async function normalizePage(root, fields, input) {
  if (!input || !input.copy || Array.isArray(input.copy) || typeof input.copy!=='object')
    throw fail(422,'Check the page text.');
  const copy = {};
  for (const [key,value] of Object.entries(input.copy)) {
    if (!Object.hasOwn(fields,key) || typeof value!=='string' || !value.trim() || value.length>12000)
      throw fail(422,'Each custom text field must contain 1 to 12,000 characters.');
    copy[key] = value.trim();
  }
  if (!Array.isArray(input.media) || input.media.length>50) throw fail(422,'Use up to 50 page attachments.');
  const media = await Promise.all(input.media.map(async item=>{
    if (item?.kind!=='link') return (await normalizeAttachments(root,[item],true))[0];
    let url;
    try { url = new URL(item.url); } catch { throw fail(422,'Use a complete HTTPS link.'); }
    if (url.protocol!=='https:' || url.username || url.password || url.href.length>4000)
      throw fail(422,'Use an HTTPS link without embedded credentials.');
    if (typeof item.alt!=='string' || !item.alt.trim() || item.alt.length>500 ||
        typeof (item.caption??'')!=='string' || (item.caption??'').length>1200)
      throw fail(422,'Give each link a label of up to 500 characters and a caption of up to 1,200.');
    return {kind:'link',url:url.href,alt:item.alt.trim(),caption:(item.caption??'').trim()};
  }));
  return {copy,media};
}

export async function savePage(page, root, fields, body) {
  const old = await readRecord(page,root);
  if (body?.revision!==old.revision) throw fail(409,'This page has changed. Reload it before saving your edits.');
  if (!['draft','apply','withdraw'].includes(body.action)) throw fail(422,'Choose a page action.');
  const draft = await normalizePage(root,fields,body.draft);
  const applied = body.action==='apply' ? draft : (body.action==='withdraw' ? null : old.applied);
  const record = {revision:old.revision+1,updated:new Date().toISOString(),draft,applied};
  const dir = path.join(root,'pages',page);
  await mkdir(dir,{recursive:true});
  const staged = path.join(dir,randomUUID()+'.tmp');
  const final = path.join(dir,record.revision+'.rev');
  await mkdir(staged);
  try {
    await writeFile(path.join(staged,'page.json'),JSON.stringify(record,null,2));
    await rename(staged,final);
  } catch(error) {
    await rm(staged,{recursive:true,force:true});
    if (await readdir(final).then(()=>true,()=>false)) throw fail(409,'A newer revision exists. Reload the page.');
    throw error;
  }
  return record;
}

export async function handlePages(req, root, pathname, send) {
  const assets = {'/cms/pages':['pages.html','text/html'],'/cms/pages/':['pages.html','text/html'],
    '/cms/pages/editor.js':['pages.js','text/javascript'],'/cms/pages/editor.css':['pages.css','text/css']};
  if (req.method==='GET' && Object.hasOwn(assets,pathname)) {
    const [file,type] = assets[pathname];
    return send(200,type+'; charset=utf-8',await readFile(path.resolve('plugins',file)));
  }
  if (req.method==='POST' && req.headers.origin!=='http://'+req.headers.host)
    throw fail(403,'Use the local page editor to save.');
  if (req.method==='POST' && pathname==='/cms/pages/upload')
    return send(201,'application/json',JSON.stringify(await uploadAttachment(req,root,true)));
  const fields = await catalog();
  if (req.method==='GET' && pathname==='/cms/pages/api')
    return send(200,'application/json',JSON.stringify({pages:Object.keys(fields)}));
  const page = /^\/cms\/pages\/api\/([a-z0-9_-]+)$/i.exec(pathname)?.[1];
  if (!page || !Object.hasOwn(fields,page)) throw fail(404,'Unknown page.');
  if (req.method==='GET')
    return send(200,'application/json',JSON.stringify({fields:fields[page],record:await readRecord(page,root)}));
  if (req.method!=='POST') throw fail(405,'Unsupported method.');
  if (req.headers['content-type']?.split(';')[0]!=='application/json') throw fail(415,'Use the page editor form.');
  const chunks=[]; let size=0;
  for await (const chunk of req) {
    size+=chunk.length;
    if(size>3*1024*1024) throw fail(413,'Page content exceeds the save limit.');
    chunks.push(chunk);
  }
  let body;
  try {body=JSON.parse(Buffer.concat(chunks).toString());} catch {throw fail(400,'Invalid page data.');}
  return send(200,'application/json',JSON.stringify(await savePage(page,root,fields[page],body)));
}
