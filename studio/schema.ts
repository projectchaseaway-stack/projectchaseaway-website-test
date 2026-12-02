import {defineArrayMember, defineField, defineType} from 'sanity';

const line = (name:string,title:string,required=false) => defineField({name,title,type:'string',validation:r=>required?r.required():r});
const paragraph = (name:string,title:string,required=false) => defineField({name,title,type:'text',rows:3,validation:r=>required?r.required():r});
const list = (name:string,title:string) => defineField({name,title,type:'array',of:[{type:'string'}]});
const order = defineField({name:'displayOrder',title:'Display order',type:'number',initialValue:100,validation:r=>r.integer().min(0)});
const slug = defineField({name:'slug',title:'Page address',type:'slug',options:{source:'title',maxLength:80},validation:r=>r.required().custom(v=>!v?.current||/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.current)||'Use lowercase letters, numbers and hyphens.')});
const approved = defineField({name:'approved',title:'Founder approved for public use',type:'boolean',initialValue:false,description:'Confirm text, classification, image rights, confidentiality and permissions before publishing.',validation:r=>r.custom(v=>v===true||'Founder approval is required to publish.')});
const publishedAt = defineField({name:'publishedAt',title:'Publication date and time',type:'datetime',validation:r=>r.required()});
const art = defineType({name:'editorialImage',title:'Image',type:'image',options:{hotspot:true},fields:[line('alt','Alternative text',true),line('caption','Caption')]});
const processVideo = defineType({
 name:'processVideo',title:'Process video',type:'file',options:{accept:'video/mp4,video/webm'},
 fields:[line('alt','Describe what the video demonstrates',true),paragraph('caption','Caption or written walkthrough')],
 preview:{select:{title:'alt',subtitle:'asset.originalFilename'}}
});
const sectionMedia = (name:string,title:string,verified=false) => defineField({
 name,title,type:'array',
 description:'Add screenshots or MP4/WebM process videos in reading order.',
 of:[defineArrayMember({type:'editorialImage'}),defineArrayMember({type:'processVideo'})],
 hidden:({document})=>verified && document?.resultsVerified!==true
});
const picture = (name:string,title:string,required=false)=>defineField({name,title,type:'editorialImage',validation:r=>required?r.required():r});
const link = (name:string,title:string)=>defineField({name,title,type:'url',validation:r=>r.uri({scheme:['https']})});
const copy = defineType({name:'editorialBody',title:'Rich text',type:'array',of:[defineArrayMember({type:'block',
 styles:[{title:'Paragraph',value:'normal'},{title:'Heading',value:'h2'},{title:'Subheading',value:'h3'},{title:'Quote',value:'blockquote'}],lists:[],
 marks:{decorators:[{title:'Bold',value:'strong'},{title:'Italic',value:'em'}],annotations:[]}
})]});
const seo = [line('seoTitle','Search title'),paragraph('seoDescription','Search description'),picture('socialImage','Social sharing image')];
const cases = (name:string,title:string)=>defineField({name,title,type:'array',of:[{type:'reference',to:[{type:'caseStudy'}]}],validation:r=>r.unique()});
const caseStudy = defineType({name:'caseStudy',title:'Case study',type:'document',fields:[
 line('title','Project title',true),slug,defineField({name:'projectType',title:'Project type',type:'string',validation:r=>r.required(),options:{list:['Client work','Internal product','Concept','Experiment']}}),
 defineField({name:'clientApproved',title:'Client name approved for public use',type:'boolean',initialValue:false}),
 defineField({name:'clientName',title:'Approved client name',type:'string',hidden:({document})=>document?.clientApproved!==true}),
 line('industry','Industry'),defineField({name:'year',title:'Project year',type:'number',validation:r=>r.integer().min(1900).max(2199)}),list('services','Services provided'),
 paragraph('summary','Short summary',true),picture('cover','Cover image',true),picture('hero','Hero image'),link('video','Approved project video URL'),
 paragraph('challenge','Challenge'),sectionMedia('challengeMedia','Challenge media'),paragraph('objectives','Objectives'),paragraph('strategy','Strategy'),paragraph('solution','Solution'),sectionMedia('solutionMedia','Solution media'),paragraph('design','Design process'),paragraph('development','Development process'),
 list('stack','Technology used'),defineField({name:'resultsVerified',title:'Results verified and cleared for public use',type:'boolean',initialValue:false}),
 defineField({name:'results',title:'Verified results',type:'text',hidden:({document})=>document?.resultsVerified!==true}),
 sectionMedia('resultsMedia','Verified results media',true),
 defineField({name:'metrics',title:'Verified metrics',type:'array',hidden:({document})=>document?.resultsVerified!==true,of:[{type:'object',name:'metric',fields:[line('label','Measure',true),line('value','Measured result',true)]}]}),
 defineField({name:'body',title:'Additional story',type:'editorialBody'}),defineField({name:'gallery',title:'Gallery',type:'array',of:[{type:'editorialImage'}]}),
 link('liveUrl','Live project URL'),defineField({name:'featured',title:'Featured project',type:'boolean',initialValue:false}),order,publishedAt,...seo,approved],
 preview:{select:{title:'title',subtitle:'projectType',media:'cover'}}
});
const insight = defineType({name:'insight',title:'Insight',type:'document',fields:[line('title','Title',true),slug,line('category','Category',true),line('author','Author',true),paragraph('summary','Introduction',true),picture('cover','Cover image'),defineField({name:'body',title:'Article',type:'editorialBody',validation:r=>r.required()}),publishedAt,...seo,approved]});
const service = defineType({name:'service',title:'Service',type:'document',fields:[line('title','Service title',true),defineField({name:'pillar',title:'Pillar or channel',type:'string',options:{list:['CREATE','EVOLVE','BUILD','PARTNER']},validation:r=>r.required()}),paragraph('description','Buyer outcome',true),list('deliverables','Deliverables'),cases('relatedProjects','Related projects'),order]});
const homepage = defineType({name:'homepage',title:'Homepage',type:'document',fields:[line('headline','Hero headline'),paragraph('supportingCopy','Hero introduction'),line('primaryCTA','Primary action label'),line('secondaryCTA','Secondary action label'),paragraph('manifesto','Studio manifesto'),cases('featuredCases','Featured case studies'),paragraph('servicesIntro','Capabilities introduction'),defineField({name:'process',title:'How we work',type:'array',of:[{type:'object',name:'stage',fields:[line('title','Stage',true),paragraph('description','Expected outcome',true)]}]}),paragraph('lab','Lab introduction'),line('contactCTA','Contact headline')]});
const settings = defineType({name:'siteSettings',title:'Site settings',type:'document',fields:[line('studioName','Studio name'),picture('logo','Studio logo'),defineField({name:'contactEmail',title:'Public contact email',type:'string',validation:r=>r.email()}),defineField({name:'socialLinks',title:'Social links',type:'array',of:[{type:'object',name:'social',fields:[line('label','Label',true),defineField({name:'url',title:'URL',type:'url',validation:r=>r.required().uri({scheme:['https']})})]}]}),line('seoTitle','Default search title'),paragraph('seoDescription','Default search description'),paragraph('footer','Footer content')]});
export const schemaTypes=[art,processVideo,copy,caseStudy,insight,service,homepage,settings];

