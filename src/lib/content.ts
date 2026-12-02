type Media = {url:string;alt:string;caption?:string}
export type SectionMedia = Media & {kind:'image'|'video'}
type Social = {label:string;url:string}
export type RichBlock = {style?:string;children?:{text:string;marks?:string[]}[]}
export interface CaseStudy {
 title:string;slug:string;projectType:string;summary:string;industry?:string;demo?:boolean;featured?:boolean;
 clientName?:string;year?:number;services?:string[];cover?:Media;hero?:Media;video?:string;challenge?:string;
 objectives?:string;strategy?:string;solution?:string;design?:string;development?:string;stack?:string[];
 results?:string;metrics?:{label:string;value:string}[];body?:RichBlock[];gallery?:Media[];liveUrl?:string;
 challengeMedia?:SectionMedia[];solutionMedia?:SectionMedia[];resultsMedia?:SectionMedia[];
 publishedAt?:string;seoTitle?:string;seoDescription?:string;socialImage?:Media;
}
export interface Insight {
 title:string;slug:string;summary:string;category:string;author?:string;cover?:Media;body?:RichBlock[];
 publishedAt:string;seoTitle?:string;seoDescription?:string;socialImage?:Media;
}
interface Service {title:string;pillar:string;description:string;deliverables?:string[];relatedProjects?:CaseStudy[]}
interface Homepage {headline?:string;supportingCopy?:string;primaryCTA?:string;secondaryCTA?:string;manifesto?:string;
 featuredCases?:CaseStudy[];servicesIntro?:string;process?:{title:string;description:string}[];lab?:string;contactCTA?:string}
interface Settings {studioName?:string;logo?:Media;contactEmail?:string;socialLinks?:Social[];seoTitle?:string;seoDescription?:string;footer?:string}
const env = import.meta.env;
const project = process.env.SANITY_PROJECT_ID ?? env.SANITY_PROJECT_ID;
const dataset = process.env.SANITY_DATASET ?? env.SANITY_DATASET;
if (Boolean(project) !== Boolean(dataset)) throw new Error('Set both SANITY_PROJECT_ID and SANITY_DATASET, or leave both empty.');
const demoEnabled = !project && !process.env.CF_PAGES && (env.DEV || (process.env.CHASEAWAY_DEMO ?? env.CHASEAWAY_DEMO) === 'true');
const media = '{"url":asset->url,alt,caption}';
const attachments = '[_type in ["editorialImage","processVideo"] && defined(asset->url)]{"kind":select(_type == "processVideo" => "video","image"),"url":asset->url,alt,caption}';
const caseFields = `title,"slug":slug.current,projectType,summary,industry,year,services,featured,"cover":cover${media},
 "clientName":select(clientApproved == true => clientName), "hero":hero${media},video,challenge,objectives,strategy,solution,design,development,
 "challengeMedia":challengeMedia${attachments},"solutionMedia":solutionMedia${attachments},
 stack,"results":select(resultsVerified == true => results),"metrics":select(resultsVerified == true => metrics[]{label,value}),
 "resultsMedia":select(resultsVerified == true => resultsMedia${attachments}),
 body,gallery[]${media},liveUrl,publishedAt,seoTitle,seoDescription,"socialImage":socialImage${media}`;
const visible = 'defined(slug.current) && approved == true && defined(publishedAt) && publishedAt <= now()';
const insightFields = `title,"slug":slug.current,summary,category,author,body,publishedAt,"cover":cover${media},seoTitle,seoDescription,"socialImage":socialImage${media}`;
async function read<T>(query:string, fallback:T):Promise<T> {
 if (!project) return fallback;
 if (!/^[a-z0-9]+$/.test(project) || !/^[a-z0-9_-]+$/.test(dataset)) throw new Error('Invalid Sanity project or dataset.');
 const url = new URL(`https://${project}.api.sanity.io/v2025-02-19/data/query/${dataset}`);
 url.searchParams.set('query',query);
 url.searchParams.set('perspective','published');
 const token = process.env.SANITY_READ_TOKEN ?? env.SANITY_READ_TOKEN;
 const response = await fetch(url,{headers:token ? {Authorization:`Bearer ${token}`} : {},signal:AbortSignal.timeout(15000)});
 if (!response.ok) throw new Error(`Sanity returned ${response.status}. Previous deployed content should remain active.`);
 return (await response.json()).result as T;
}
export const readPublishedContent = read;
const demoStories: Record<string, Pick<CaseStudy, 'challenge' | 'objectives' | 'solution'>> = {
 'lets-get-snorkle': {
   challenge: 'A first-time snorkeler choosing a destination has several questions at once. What might I see there? What should I know before I go? How would a stop fit into a trip?',
   objectives: 'Let a traveler move from a region to a specific destination and use the same research when planning an itinerary.',
   solution: 'The concept connects destination guides and marine-life content with a trip generator. A traveler can explore a destination first and use that choice as the starting point for a suggested itinerary.'
 },
 cellscope: {
   challenge: 'An electric-vehicle battery is difficult to picture from technical descriptions alone. A diagram that reads well on a desktop can lose its context on a phone.',
   objectives: 'Make the battery explanation easy to follow on both screen sizes while keeping the desktop view available.',
   solution: 'This experiment explores two presentations of the same battery information. A responsive reading layout supports a small screen, with a desktop view for readers who want the wider composition.'
 },
 'bean-run': {
   challenge: 'A café customer waiting for an order has time for a short distraction. A long tutorial or a game that demands several minutes would interrupt that moment.',
   objectives: 'Design a browser game with a target run of 20 to 45 seconds and controls a player can use on a phone.',
   solution: 'The concept follows Bruno, a coffee bean in safety goggles, through a side-scrolling café. A short run, touch controls and a score at the finish give the player a complete round during the wait.'
 },
 'casa-verde': {
   challenge: 'A prospective interiors client may like an image and still have questions about how a studio makes sustainable design choices.',
   objectives: 'Give the reader a way to explore the design approach at different levels of detail.',
   solution: 'This editorial concept pairs a short visual overview with a longer prospect guide. The two formats let a reader start with a design question and follow it into an explanation of the studio’s approach.'
 }
};
const demos:CaseStudy[] = [
 {title:"Let’s Get Snorkle",slug:'lets-get-snorkle',industry:'Travel planning',summary:'An exploration of how destination research, marine life and itinerary planning can fit into one snorkeling guide.',cover:{url:'/assets/studies/snorkle.svg',alt:'Illustrative contour map of an island reef'},projectType:'Concept',featured:true},
 {title:'CellScope',slug:'cellscope',industry:'Electric mobility',summary:'A browser-based exploration of how to present electric vehicle battery information across devices.',cover:{url:'/assets/studies/cellscope.svg',alt:'Illustrative cross section of cylindrical battery cells'},projectType:'Experiment',featured:true},
 {title:'Bean Run',slug:'bean-run',industry:'Interactive play',summary:'A short browser-game concept built around a coffee bean mascot and the time spent waiting for an order.',cover:{url:'/assets/studies/bean-run.svg',alt:'Abstract diagram of a coffee bean following a game trajectory'},projectType:'Concept'},
 {title:'Casa Verde',slug:'casa-verde',industry:'Design communication',summary:'An editorial concept exploring how a design studio could communicate its approach to sustainable interiors.',cover:{url:'/assets/studies/casa-verde.svg',alt:'Illustrative architectural study of nested arches'},projectType:'Concept'}
].map(d=>({...d,...demoStories[d.slug],demo:true}));
export const getCases = () => read<CaseStudy[]>(`*[_type=="caseStudy" && ${visible}] | order(displayOrder asc,publishedAt desc){${caseFields}}`,demoEnabled?demos:[]);
export const getInsights = () => read<Insight[]>(`*[_type=="insight" && ${visible}] | order(publishedAt desc){${insightFields}}`,[]);
export const getServices = () => read<Service[]>(`*[_type=="service"] | order(displayOrder asc){title,pillar,description,deliverables,"relatedProjects":relatedProjects[@->._type == "caseStudy" && defined(@->.slug.current) && @->.approved == true && @->.publishedAt <= now()]->{${caseFields}}}`,[]);
export const getHomepage = () => read<Homepage|null>(`*[_type=="homepage" && _id=="homepage"][0]{headline,supportingCopy,primaryCTA,secondaryCTA,manifesto,"featuredCases":featuredCases[@->._type == "caseStudy" && defined(@->.slug.current) && @->.approved == true && @->.publishedAt <= now()]->{${caseFields}},servicesIntro,process,lab,contactCTA}`,null);
export const getSettings = () => read<Settings|null>(`*[_type=="siteSettings" && _id=="siteSettings"][0]{studioName,"logo":logo${media},contactEmail,socialLinks,seoTitle,seoDescription,footer}`,null);
export function imageUrl(url:string,width:number){
 if (!url.startsWith('https://cdn.sanity.io/images/')) return url;
 const image = new URL(url); image.searchParams.set('w',String(width)); image.searchParams.set('auto','format'); image.searchParams.set('fit','max'); return image.href;
}

