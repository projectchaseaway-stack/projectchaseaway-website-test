import {useClient} from 'sanity';
import imageUrlBuilder from '@sanity/image-url';
import {useEffect,useState} from 'react';

type Art={asset?:{_ref?:string};alt?:string;caption?:string};
type Attachment=Art & {_key:string;_type:'processVideo'|'editorialImage'};
function VideoProof({item}:{item:Attachment}) {
 const client=useClient({apiVersion:'2025-02-19'});
 const ref=item.asset?._ref;
 const [asset,setAsset]=useState<{id:string;url:string}|null>(null);
 useEffect(()=>{
   if(!ref)return;
   let active=true;
   client.getDocument<{_id:string;url:string}>(ref).then(file=>{
     if(active && file?.url.startsWith('https://')) setAsset({id:ref,url:file.url});
   }).catch(()=>{if(active)setAsset(null)});
   return ()=>{active=false};
 },[client,ref]);
 return <figure style={{margin:'2rem 0'}}>
   {asset && asset.id===ref ? <video controls playsInline preload="metadata" aria-label={item.alt} src={asset.url} style={{width:'100%'}}/> : <p>Video preview unavailable.</p>}
   <figcaption>{item.caption || item.alt}</figcaption>
 </figure>;
}
interface Draft {
 title?:string; projectType?:string; author?:string; category?:string; year?:number; summary?:string;
 cover?:Art; hero?:Art; gallery?:Art[]; challenge?:string; objectives?:string; strategy?:string;solution?:string; design?:string; development?:string;
 results?:string; resultsVerified?:boolean; metrics?:{value?:string;label?:string}[]; clientApproved?:boolean;clientName?:string;
 challengeMedia?:Attachment[];solutionMedia?:Attachment[];resultsMedia?:Attachment[];
 body?:{_key:string;style?:string;children?:{text?:string}[]}[];
}
export function DraftPreview({document}:{document:{displayed:Draft}}){
 const d=document.displayed||{};
 const builder=imageUrlBuilder(useClient({apiVersion:'2025-02-19'}));
 function image(art?:Art){return art?.asset?._ref ? <figure style={{margin:'2rem 0'}}><img src={builder.image(art.asset._ref).width(1000).url()} alt={art.alt||''} style={{width:'100%',height:'auto'}}/>{art.caption&&<figcaption>{art.caption}</figcaption>}</figure>:null}
 const sections: [string,string|undefined,Attachment[]?][]=[
   ['Challenge',d.challenge,d.challengeMedia],['Objectives',d.objectives],['Strategy',d.strategy],
   ['Solution',d.solution,d.solutionMedia],['Design process',d.design],['Development process',d.development],
   ['Verified results',d.resultsVerified?d.results:undefined,d.resultsVerified?d.resultsMedia:undefined]
 ];
 return <article style={{maxWidth:760,margin:'auto',padding:'3rem 2rem',fontFamily:'system-ui',lineHeight:1.55}}>
 <p>Editorial draft preview · visible in Studio</p><p>{[d.projectType||d.category,d.author,d.year,d.clientApproved&&d.clientName].filter(Boolean).join(' / ')}</p><h1 style={{fontSize:'clamp(2rem,6vw,5rem)',lineHeight:1.05}}>{d.title||'Untitled draft'}</h1><p>{d.summary}</p>
 {image(d.hero||d.cover)}{sections.map(([title,body,attachments])=>body||attachments?.length?<section key={title}><h2>{title}</h2>{body&&<p>{body}</p>}
 {attachments?.map(item=>item._type==='processVideo'?<VideoProof key={item._key} item={item}/>:<div key={item._key}>{image(item)}</div>)}
 </section>:null)}
 {d.resultsVerified&&d.metrics?.map((metric,i)=><p key={i}><b>{metric.value}</b> {metric.label}</p>)}
 {d.body?.map(b=>{const Tag=b.style==='h2'?'h2':b.style==='h3'?'h3':b.style==='blockquote'?'blockquote':'p';return <Tag key={b._key}>{b.children?.map(s=>s.text).join('')}</Tag>})}
 {d.gallery?.map((art,i)=><div key={i}>{image(art)}</div>)}</article>
}

