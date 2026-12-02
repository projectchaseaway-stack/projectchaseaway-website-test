import {defineConfig} from 'sanity';
import {structureTool} from 'sanity/structure';
import {schemaTypes} from './schema';
import {DraftPreview} from './DraftPreview';
import {pageCopySchemas, pageDocumentId, pageKeys, pageTitle} from './pageCopy';
const projectId=(process.env.SANITY_STUDIO_PROJECT_ID || 'e930w6lv');
const dataset=(process.env.SANITY_STUDIO_DATASET || 'production');
const singletons=['homepage','siteSettings'];
const singletonTypes = [...singletons, 'pageCopy'];
export default defineConfig({
 name:'chaseaway',title:'Chaseaway editorial studio',projectId,dataset,
 plugins:[structureTool({
  structure:S=>S.list().title('Content').items([
   S.listItem().title('Pages').child(S.list().title('Page copy and attachments').items(
     pageKeys.map(page => S.listItem().id(pageDocumentId(page)).title(pageTitle(page)).child(
       S.document().schemaType('pageCopy').documentId(pageDocumentId(page)).title(pageTitle(page))
     ))
   )),
   S.documentTypeListItem('caseStudy').title('Case studies'),
   S.divider(),
   ...singletons.map(id=>S.listItem().id(id).title(id==='homepage'?'Homepage':'Site settings').child(S.document().schemaType(id).documentId(id))),
   S.divider(),...S.documentTypeListItems().filter(item=>!['caseStudy',...singletonTypes].includes(item.getId()||''))]),
  defaultDocumentNode:(S,{schemaType})=>['caseStudy','insight'].includes(schemaType)
    ? S.document().views([S.view.form(),S.view.component(DraftPreview).title('Draft preview')]) : S.document()
 })],
 schema:{types:[...schemaTypes,...pageCopySchemas],templates:t=>t.filter(item=>!singletonTypes.includes(item.schemaType))},
 document:{actions:(actions,{schemaType})=>singletonTypes.includes(schemaType)?actions.filter(a=>!['delete','duplicate'].includes(a.action||'')):actions}
});

