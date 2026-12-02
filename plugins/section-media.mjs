import {createHash, randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir, rename, rm, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const mediaKeys = ['challengeMedia', 'solutionMedia', 'resultsMedia'];
const mime = {png:'image/png', jpg:'image/jpeg', webp:'image/webp', mp4:'video/mp4', webm:'video/webm', pdf:'application/pdf'};
const mediaUrl = /^\/cms\/media\/([a-f0-9]{64}\.(png|jpg|webp|mp4|webm|pdf))$/;
const problem = (status, message) => Object.assign(new Error(message), {status});

function detect(bytes) {
  if (bytes.toString('ascii',0,5)==='%PDF-') return 'pdf';
  if (bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) return 'png';
  if (bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))) return 'jpg';
  if (bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') return 'webp';
  if (bytes.length >= 12 && bytes.toString('ascii',4,8)==='ftyp') return 'mp4';
  if (bytes.subarray(0,4).equals(Buffer.from('1a45dfa3','hex')) && bytes.subarray(0,4096).includes(Buffer.from('webm'))) return 'webm';
}

const mediaKind = type => type==='application/pdf' ? 'file' : (type.startsWith('image/') ? 'image' : 'video');

export async function uploadAttachment(req, root, allowPdf = false) {
  const type=req.headers['content-type'];
  if (!Object.values(mime).includes(type) || (type === 'application/pdf' && !allowPdf)) throw problem(415,'Choose a supported file type.');
  const max=(type.startsWith('video/') ? 32 : 8)*1024*1024;
  if (Number(req.headers['content-length'])>max) throw problem(413,'File exceeds the size limit.');
  const chunks=[];
  let length=0;
  for await (const chunk of req) {
    length+=chunk.length;
    if (length>max) throw problem(413,'File exceeds the size limit.');
    chunks.push(chunk);
  }
  const bytes=Buffer.concat(chunks);
  const ext=detect(bytes);
  if (!ext || mime[ext]!==type) throw problem(422,'File contents do not match the chosen image or video format.');
  const filename=createHash('sha256').update(bytes).digest('hex')+'.'+ext;
  const directory=path.join(root,'media');
  await mkdir(directory,{recursive:true});
  const temp=path.join(directory,randomUUID()+'.tmp');
  try {
    await writeFile(temp,bytes);
    await rename(temp,path.join(directory,filename));
  } finally { await rm(temp,{force:true}); }
  return {kind:mediaKind(type),url:'/cms/media/'+filename};
}

export async function normalizeAttachments(root, items, allowPdf = false) {
  if (!Array.isArray(items) || items.length>50) throw problem(422,'Use up to 50 attachments per section.');
  return Promise.all(items.map(async item=>{
    const match=typeof item?.url==='string' && mediaUrl.exec(item.url);
    if (!match) throw problem(422,'Choose an uploaded image or video.');
    const kind=mediaKind(mime[match[2]]);
    if (kind==='file' && !allowPdf) throw problem(422,'Choose an uploaded image or video.');
    if (item.kind!==kind || typeof item.alt!=='string' || !item.alt.trim() || item.alt.length>500)
      throw problem(422,'Add a description of up to 500 characters for each attachment.');
    const caption=item.caption ?? '';
    if (typeof caption!=='string' || caption.length>1200) throw problem(422,'Keep attachment captions within 1,200 characters.');
    try { await stat(path.join(root,'media',match[1])); }
    catch(err) { if(err.code==='ENOENT') throw problem(422,'An attached file is missing. Please select it again.'); throw err; }
    return {kind,url:item.url,alt:item.alt.trim(),caption:caption.trim()};
  }));
}

export async function serveMedia(req,res,root,pathname) {
  const match=mediaUrl.exec(pathname);
  if (!match) return false;
  const file=path.join(root,'media',match[1]);
  const {size}=await stat(file);
  const headers={'Content-Type':mime[match[2]],'Accept-Ranges':'bytes','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  if (match[2]==='pdf') headers['Content-Disposition']='attachment; filename="document.pdf"';
  let start=0,end=size-1;
  const range=req.headers.range;
  if (range) {
    const parts=/^bytes=(\d*)-(\d*)$/.exec(range);
    if (parts && (parts[1] || parts[2])) {
      if (!parts[1]) start=Math.max(0,size-Number(parts[2]));
      else {start=Number(parts[1]); if(parts[2]) end=Math.min(end,Number(parts[2]));}
    } else start=size;
    if (start>=size || start>end) {
      res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});res.end();return true;
    }
    headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
  }
  res.writeHead(range?206:200,{...headers,'Content-Length':end-start+1});
  if(req.method==='HEAD') res.end();
  else {
    const stream=createReadStream(file,{start,end});
    stream.on('error',()=>res.destroy());
    res.on('close',()=>stream.destroy());
    stream.pipe(res);
  }
  return true;
}
