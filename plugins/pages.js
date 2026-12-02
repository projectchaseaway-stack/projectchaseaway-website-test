const $ = id => document.getElementById(id);
const form = $('page-form');
const picker = $('page');
const status = $('status');
const titles = {global:'Header and footer',home:'Homepage',capabilities:'Capabilities',about:'About',work:'Work',caseStudy:'Case-study template',insights:'Insights',article:'Article template',contact:'Contact',privacy:'Privacy',notFound:'404 page'};
const routes = {global:'/',home:'/',capabilities:'/capabilities/',about:'/about/',work:'/work/',caseStudy:'/work/cellscope/',insights:'/insights/',contact:'/contact/',privacy:'/privacy/',notFound:'/404'};
let page, fields={}, record, media=[], dirty=false;
const inputs = new Map();

async function api(url, options) {
  const response = await fetch(url,options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not complete this request.');
  return body;
}
function humanize(key) {
  const label = key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_.-]/g,' ');
  return label.charAt(0).toUpperCase()+label.slice(1);
}
function labeled(name, node) {
  const wrapper = document.createElement('label');
  wrapper.append(name,node);
  return wrapper;
}
function button(name,handler) {
  const control = document.createElement('button');
  control.type='button'; control.textContent=name; control.addEventListener('click',handler);
  return control;
}
function clearPreviews() {
  for (const item of media) if (item.preview) URL.revokeObjectURL(item.preview);
}
function renderAttachments() {
  const list = $('attachments'); list.replaceChildren();
  media.forEach((item,index)=>{
    const card = document.createElement('div'); card.className='attachment';
    if (item.kind==='link') {
      const url = document.createElement('input'); url.type='url'; url.required=true;
      url.placeholder='https://'; url.pattern='https://.+'; url.value=item.url || '';
      url.addEventListener('input',()=>item.url=url.value);
      card.append(labeled('Link address',url));
    } else if (['image','video'].includes(item.kind)) {
      const element = document.createElement(item.kind==='image'?'img':'video');
      element.src=item.preview || item.url;
      if (item.kind==='image') element.alt=item.alt;
      else {element.controls=true;element.playsInline=true;element.preload='metadata';}
      card.append(element);
    } else {
      const file=document.createElement('p');file.textContent=item.file?.name || 'PDF document';
      card.append(file);
    }
    const alt=document.createElement('input');alt.value=item.alt;alt.required=true;alt.maxLength=500;
    alt.addEventListener('input',()=>item.alt=alt.value);
    const caption=document.createElement('input');caption.value=item.caption || '';caption.maxLength=1200;
    caption.addEventListener('input',()=>item.caption=caption.value);
    const actions=document.createElement('div');actions.className='attachment-actions';
    const move=direction=>{
      const target=index+direction;
      [media[index],media[target]]=[media[target],media[index]];
      dirty=true;renderAttachments();
      list.children[target]?.querySelector('input')?.focus();
    };
    const up=button('Move up',()=>move(-1)), down=button('Move down',()=>move(1));
    up.disabled=index===0;down.disabled=index===media.length-1;
    actions.append(up,down,button('Remove attachment',()=>{
      if(item.preview) URL.revokeObjectURL(item.preview);
      media.splice(index,1);dirty=true;renderAttachments();$('file').focus();
    }));
    card.append(labeled(item.kind==='image' || item.kind==='video'?'Description':'Link or download label',alt),labeled('Caption (optional)',caption),actions);
    list.append(card);
  });
}
function showState() {
  $('state').textContent=record.applied ? (JSON.stringify(record.applied)===JSON.stringify(record.draft)?'Applied to the local site.':'A draft is saved. The previous version is still applied locally.') : record.revision ? 'Saved draft. The local site uses its original content.' : 'This page uses its original content.';
  $('withdraw').hidden=!record.applied;
}
async function openPage(key) {
  picker.disabled=true;form.inert=true;
  try {
    const data=await api('/cms/pages/api/'+encodeURIComponent(key));
    clearPreviews();page=key;fields=data.fields;record=data.record;
    media=structuredClone(record.draft.media);inputs.clear();$('copy').replaceChildren();
    for(const [field,original] of Object.entries(fields)) {
      const value=record.draft.copy[field] ?? original;
      const box=document.createElement('textarea');box.rows=value.length>80?3:1;
      box.maxLength=12000;box.name=field;box.value=value;
      inputs.set(field,box);$('copy').append(labeled(humanize(field),box));
    }
    renderAttachments();$('page-title').textContent=titles[key] || humanize(key);
    $('scope').textContent=key==='global'?'These edits appear across the website.':key==='caseStudy' || key==='article'?'Template edits apply to every page of this type.':'Clear a text field to restore its original copy.';
    $('visit').hidden=!routes[key];if(routes[key]) $('visit').href=routes[key];
    showState();picker.value=key;form.hidden=false;dirty=false;status.textContent='';
    history.replaceState(null,'','/cms/pages/?page='+encodeURIComponent(key));
  } finally {picker.disabled=false;form.inert=false;}
}
picker.addEventListener('change',async()=>{
  const key=picker.value;
  if(dirty && !confirm('Discard your unsaved page edits?')) {picker.value=page;return;}
  try {await openPage(key);} catch(error){picker.value=page;status.textContent=error.message;}
});
form.addEventListener('input',()=>{dirty=true;});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
$('add-link').addEventListener('click',()=>{
  if(media.length>=50){status.textContent='Use up to 50 attachments.';return;}
  media.push({kind:'link',url:'',alt:'',caption:''});dirty=true;renderAttachments();
  $('attachments').lastElementChild.querySelector('input').focus();
});
$('file').addEventListener('change',()=>{
  const files=[...$('file').files];$('file').value='';
  if(files.length+media.length>50){status.textContent='Use up to 50 attachments.';return;}
  for(const file of files) {
    if(!['image/png','image/jpeg','image/webp','video/mp4','video/webm','application/pdf'].includes(file.type) ||
       file.size>(file.type.startsWith('video/')?32:8)*1024*1024){status.textContent='Check the file format and size.';return;}
  }
  for(const file of files) media.push({kind:file.type==='application/pdf'?'file':file.type.startsWith('image/')?'image':'video',file,preview:URL.createObjectURL(file),alt:'',caption:''});
  dirty=true;renderAttachments();
});
form.addEventListener('submit',async event=>{
  event.preventDefault();if(form.inert)return;
  const action=event.submitter?.value || 'draft';form.inert=true;picker.disabled=true;
  try {
    const copy={};
    for(const [field,box] of inputs) {
      const value=box.value.trim();if(value && value!==fields[field])copy[field]=value;
    }
    for(const item of media) {
      if(item.file && !item.url) {
        status.textContent='Uploading '+item.file.name+'.';
        const stored=await api('/cms/pages/upload',{method:'POST',headers:{'Content-Type':item.file.type},body:item.file});
        item.url=stored.url;
      }
    }
    const draft={copy,media:media.map(({kind,url,alt,caption})=>({kind,url,alt,caption}))};
    record=await api('/cms/pages/api/'+encodeURIComponent(page),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:record.revision,action,draft})});
    clearPreviews();media=structuredClone(record.draft.media);renderAttachments();
    for (const [field,box] of inputs) box.value=record.draft.copy[field] ?? fields[field];
    dirty=false;showState();
    status.textContent={draft:'Page draft saved.',apply:'Changes applied. Open or refresh the local page.',withdraw:'Local changes withdrawn. Your draft is saved.'}[action];
  } catch(error){status.textContent=error.message;}
  finally{form.inert=false;picker.disabled=false;}
});
try {
  const {pages}=await api('/cms/pages/api');
  for(const key of pages)picker.add(new Option(titles[key] || humanize(key),key));
  const requested=new URLSearchParams(location.search).get('page');
  await openPage(pages.includes(requested)? requested : (pages.includes('home')?'home':pages[0]));
} catch(error){status.textContent=error.message;}
