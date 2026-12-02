import { defineArrayMember, defineField, defineType, useFormValue, type TextInputProps } from 'sanity';
import catalog from '../src/lib/page-fields.json';

const fieldsByPage: Record<string, Record<string, string>> = catalog;
export const pageKeys = Object.keys(fieldsByPage);
export const pageDocumentId = (page: string) => 'pageCopy-' + page;

function pageForDocument(id: unknown): string {
  const publishedId = typeof id === 'string' ? id.split('.').at(-1) : '';
  return pageKeys.find(page => pageDocumentId(page) === publishedId) || '';
}

function label(key: string): string {
  const words = key.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function pageTitle(key: string): string {
  const titles: Record<string, string> = {
    global: 'Navigation and footer', home: 'Homepage', about: 'About the studio',
    work: 'Work portfolio', caseStudy: 'Case study template', article: 'Article template',
    privacy: 'Privacy information', notFound: 'Page unavailable'
  };
  return titles[key] || label(key);
}

// A placeholder shows the template text without saving it as an override.
function CopyInput(props: TextInputProps) {
  const id = useFormValue(['_id']);
  const key = String(props.path.at(-1));
  return props.renderDefault({
    ...props,
    elementProps: { ...props.elementProps, placeholder: fieldsByPage[pageForDocument(id)]?.[key] }
  });
}

const fieldKeys = [...new Set(Object.values(fieldsByPage).flatMap(page => Object.keys(page)))];
const copyFields = fieldKeys.map(key => {
  const pages = pageKeys.filter(page => Object.hasOwn(fieldsByPage[page], key));
  return defineField({
    name: key, title: label(key), type: 'text',
    rows: pages.some(page => fieldsByPage[page][key].length > 90) ? 3 : 1,
    components: { input: CopyInput },
    hidden: ({document}) => !pages.includes(pageForDocument(document?._id))
  });
});

const description = () => defineField({
  name: 'alt', title: 'Description or link label', type: 'string',
  validation: rule => rule.required().max(500)
});
const caption = () => defineField({name: 'caption', title: 'Caption', type: 'text', rows: 2});
const assetPreview = {select: {title: 'alt', subtitle: 'asset.originalFilename'}};

const pageImage = defineType({
  name: 'pageImage', title: 'Image', type: 'image', options: {hotspot: true},
  fields: [description(),caption()], validation: rule => rule.assetRequired(),
  preview: {select: {title: 'alt', media: 'asset'}}
});
const pageVideo = defineType({
  name: 'pageVideo', title: 'Video', type: 'file', options: {accept: 'video/mp4,video/webm'},
  fields: [description(),caption()], validation: rule => rule.assetRequired(),
  preview: assetPreview
});
const pageFile = defineType({
  name: 'pageFile', title: 'PDF download', type: 'file', options: {accept: 'application/pdf'},
  fields: [description(),caption()], validation: rule => rule.assetRequired(),
  preview: assetPreview
});
const pageLink = defineType({
  name: 'pageLink', title: 'Website link', type: 'object',
  fields: [
    defineField({name: 'url', title: 'HTTPS address', type: 'url', validation: rule => rule.required().uri({scheme:['https']})}),
    description(),caption()
  ], preview: {select: {title:'alt',subtitle:'url'}}
});

const pageCopy = defineType({
  name: 'pageCopy', title: 'Page copy and attachments', type: 'document',
  fields: [
    defineField({
      name:'copy', title:'Page text', type:'object', fields:copyFields,
      description:'Enter text to replace a label or paragraph. Clear a field to use its existing site content or template wording.'
    }),
    defineField({
      name:'media', title:'Page attachments', type:'array',
      description:'Add material cleared for this page, then drag the entries into reading order.',
      of: ['pageImage','pageVideo','pageFile','pageLink'].map(type => defineArrayMember({type}))
    })
  ],
  preview: {select:{id:'_id'}, prepare: ({id}) => ({title:pageTitle(pageForDocument(id))})}
});

export const pageCopySchemas = [pageImage,pageVideo,pageFile,pageLink,pageCopy];

