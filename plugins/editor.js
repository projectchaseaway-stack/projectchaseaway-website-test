const form = document.querySelector('#editor');
const fields = form.elements;
const status = document.querySelector('#status');
const list = document.querySelector('#records');
const image = document.querySelector('#image');
const cover = document.querySelector('#cover-preview');
const remove = document.querySelector('#remove');
let current;
let cases = [];
let dirty = false;
const attachmentGroups = [...form.querySelectorAll('[data-attachments]')];
const attachments = new Map();

function fieldLabel(labelText, control) {
  const label = document.createElement('label');
  label.append(labelText, control);
  return label;
}

function renderAttachments(group) {
  const items = attachments.get(group.dataset.attachments);
  const container = group.querySelector('.attachment-list');
  container.replaceChildren();
  for (const [index,item] of items.entries()) {
    const card = document.createElement('div');
    card.className = 'attachment';
    const player = document.createElement(item.kind === 'video' ? 'video' : 'img');
    if (item.kind === 'video') {
      player.controls = true; player.playsInline = true; player.preload = 'metadata';
      player.setAttribute('aria-label',item.alt || 'Video preview');
    } else player.alt = item.alt || '';
    player.src = item.preview || item.url;
    const description = document.createElement('input');
    description.required = true; description.maxLength = 500; description.value = item.alt;
    description.addEventListener('input',()=>{
      item.alt = description.value;
      if(item.kind==='video') player.setAttribute('aria-label',item.alt || 'Video preview');
      else player.alt = item.alt;
    });
    const caption = document.createElement('input');
    caption.maxLength = 1200; caption.value = item.caption || '';
    caption.addEventListener('input',()=>{item.caption = caption.value;});
    const discard = document.createElement('button');
    discard.type = 'button'; discard.textContent = 'Remove attachment';
    discard.addEventListener('click',()=>{
      if(item.preview) URL.revokeObjectURL(item.preview);
      items.splice(index,1); dirty = true; renderAttachments(group);
      group.querySelector('input[type=file]').focus();
    });
    card.append(player,fieldLabel('Description',description),fieldLabel('Caption (optional)',caption),discard);
    container.append(card);
  }
}

for (const group of attachmentGroups) {
  const picker = group.querySelector('input[type=file]');
  picker.addEventListener('change',()=>{
    const items = attachments.get(group.dataset.attachments);
    const files = [...picker.files]; picker.value = '';
    if(items.length+files.length>50) {status.textContent='Use up to 50 attachments per section.';return;}
    const valid = ['image/png','image/jpeg','image/webp','video/mp4','video/webm'];
    for(const file of files) {
      if(!valid.includes(file.type)) {status.textContent='Choose a PNG, JPEG, WebP, MP4 or WebM file.';return;}
      if(file.size>(file.type.startsWith('video/')?32:8)*1024*1024) {status.textContent=file.name+' exceeds the size limit.';return;}
    }
    items.push(...files.map(file=>({file,preview:URL.createObjectURL(file),kind:file.type.startsWith('video/')?'video':'image',alt:'',caption:''})));
    dirty=true;status.textContent='';renderAttachments(group);
  });
}

async function attachmentPayload(group) {
  const items = attachments.get(group.dataset.attachments);
  for(const item of items) {
    if(!item.url) {
      status.textContent='Uploading '+item.file.name+'…';
      const response=await fetch('/cms/api/attachments',{method:'POST',headers:{'Content-Type':item.file.type},body:item.file});
      const result=await response.json();
      if(!response.ok) throw new Error(result.error || 'Could not upload the attachment.');
      item.url=result.url;
    }
  }
  return items.map(({kind,url,alt,caption})=>({kind,url,alt,caption}));
}

function renderList() {
  list.replaceChildren();
  for (const item of cases) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'case';
    button.textContent = item.title;
    button.setAttribute('aria-current',String(item.id === current?.id));
    const state = document.createElement('small');
    state.textContent = item.visible ? 'Visible on local portfolio' : 'Draft';
    button.append(state);
    button.addEventListener('click', () => switchRecord(item));
    list.append(button);
  }
  if (!cases.length) list.textContent = 'Your saved drafts will appear here.';
}

function openRecord(item) {
  current = item || {id:crypto.randomUUID(), revision:0, projectType:'Concept'};
  form.reset();
  for (const group of attachmentGroups) {
    const key=group.dataset.attachments;
    for (const item of attachments.get(key) || []) if(item.preview) URL.revokeObjectURL(item.preview);
    attachments.set(key,(current[key] || []).map(item=>({...item})));
    renderAttachments(group);
  }
  for (const key of ['title','projectType','industry','summary','challenge','solution','results']) {
    fields.namedItem(key).value = current[key] || '';
  }
  fields.namedItem('alt').value = current.cover?.alt || '';
  fields.namedItem('visible').checked = Boolean(current.visible);
  updateRequired();
  cover.hidden = !current.cover;
  if (current.cover) {cover.src=current.cover.url;cover.alt=current.cover.alt;} else cover.removeAttribute('src');
  document.querySelector('#remove-wrap').hidden = !current.cover;
  document.querySelector('#form-title').textContent = current.revision ? 'Edit case study' : 'New case study';
  const preview = document.querySelector('#draft');
  preview.hidden = !current.revision;
  preview.href = '/cms/preview/' + current.id + '/';
  const page = document.querySelector('#page');
  page.hidden = !current.visible;
  page.href = '/work/' + current.slug + '/';
  history.replaceState(null,'',current.revision ? '/cms/?edit='+current.id : '/cms/');
  dirty = false;
  renderList();
}
function switchRecord(item) {
  if (dirty && !confirm('Discard your unsaved changes?')) return;
  status.textContent = '';
  openRecord(item);
  fields.namedItem('title').focus();
}
function updateRequired() {
  fields.namedItem('summary').required = fields.namedItem('visible').checked;
  fields.namedItem('alt').required = Boolean(image.files[0] || (current?.cover && !remove.checked));
}
form.addEventListener('input',()=>{dirty=true;updateRequired();});
document.querySelector('#new').addEventListener('click',()=>switchRecord());
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});

function toDataUrl(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('The selected image could not be read.'));
    reader.readAsDataURL(file);
  });
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button=form.querySelector('[type=submit]');
  if (button.disabled) return;
  button.disabled = true;
  form.inert = true;
  document.querySelector('aside').inert = true;
  try {
    const payload=Object.fromEntries(new FormData(form));
    Object.assign(payload,{id:current.id,revision:current.revision,visible:fields.namedItem('visible').checked,removeCover:remove.checked});
    for(const group of attachmentGroups) payload[group.dataset.attachments]=await attachmentPayload(group);
    const file=image.files[0];
    if (file) {
      if (file.size > 2*1024*1024) throw new Error('Choose a cover smaller than 2 MB.');
      payload.upload=await toDataUrl(file);
    }
    const response=await fetch('/cms/api/cases',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const saved=await response.json();
    if(!response.ok) throw new Error(saved.error);
    cases=[saved,...cases.filter(item=>item.id!==saved.id)];
    openRecord(saved);
    status.textContent=saved.visible?'Saved. This case study has its own page in the local portfolio.':'Draft saved. You can preview this case study.';
  } catch (error) {status.textContent=error.message || 'Unable to save. Your edits are still in the form.';}
  finally {button.disabled=false;form.inert=false;document.querySelector('aside').inert=false;}
});
try {
  const response=await fetch('/cms/api/cases');
  if(!response.ok) throw new Error('Could not load the local case-study list.');
  cases=await response.json();
  openRecord(cases.find(item=>item.id===new URLSearchParams(location.search).get('edit')) || cases[0]);
} catch(error) {
  status.textContent=error.message;
  form.querySelector('[type=submit]').disabled=true;
}
