import catalog from './page-fields.json';
import { readPublishedContent } from './content';

export type PageKey = keyof typeof catalog;
export type PageMedia = {
  kind: 'image' | 'video' | 'file' | 'link';
  url: string;
  alt: string;
  caption?: string;
};
type PageRecord = { copy?: Record<string,string> | null; media?: PageMedia[] | null };
type PublishedPage = PageRecord & { _id: string };
const query = `*[_type == "pageCopy"]{
  _id,copy,
  media[]{"kind":select(_type=="pageImage"=>"image",_type=="pageVideo"=>"video",_type=="pageFile"=>"file",_type=="pageLink"=>"link"),
         "url":coalesce(asset->url,url),alt,caption}
}`;
let buildPages: Promise<PublishedPage[]> | undefined;

async function resolvePage(page: PageKey) {
  const fetchPages = () => readPublishedContent<PublishedPage[]>(query, []);
  const pages = await (import.meta.env.DEV ? fetchPages() : (buildPages ??= fetchPages()));
  const published = pages.find(record => record._id === 'pageCopy-' + page);
  const local = import.meta.env.DEV
    ? await (await import('../../plugins/local-pages.mjs')).readLocalPage(page) as PageRecord | null
    : null;
  return { published, local };
}

export async function getPageCopy(page: PageKey, legacyDefaults: Record<string,string | null | undefined> = {}): Promise<Record<string,string>> {
  const { published, local } = await resolvePage(page);
  const copy: Record<string,string> = { ...catalog[page] };
  for (const source of [legacyDefaults, published?.copy, local?.copy]) {
    for (const [field, value] of Object.entries(source ?? {})) {
      if (Object.hasOwn(copy,field) && typeof value === 'string' && value.trim()) copy[field] = value;
    }
  }
  return copy;
}

export async function getPageMedia(page: PageKey): Promise<PageMedia[]> {
  const { published, local } = await resolvePage(page);
  return (local?.media ?? published?.media ?? []).filter(item =>
    item && ['image','video','file','link'].includes(item.kind) && typeof item.alt === 'string' &&
    (item.url?.startsWith('https://') || (local && /^\/cms\/media\//.test(item.url))));
}
