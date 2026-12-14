import sourceData from '../data/onmam.json';
import siteMenu from '../data/site-menu.json';
import { applyContentEdits, type ContentEdit } from './content-edits';

export interface ArchiveRecord {
  key: string; kind: 'page' | 'post'; id: string; boardId: string | null;
  boardName: string | null; group: string; title: string; author: string | null;
  date: string | null; sourceUrl: string; html: string; images: string[];
  files: { name: string; url: string | null }[]; embeds: string[]; unavailableFiles: number;
}
export interface MenuItem { name: string; kind: 'page' | 'board'; id: string; group: string; url: string; visible?:boolean }
export interface MenuGroup {name:string;slug:string;description:string;visible?:boolean;children:MenuItem[]}
const data = sourceData as unknown as {
  groups: { name: string; children: MenuItem[] }[]; records: ArchiveRecord[];
};
// Navigation is versioned separately so uncollected boards remain discoverable.
export const groups = siteMenu.groups as MenuGroup[];
const archivedBoardIds = new Set(data.groups.flatMap(g => g.children).filter(i => i.kind === 'board').map(i => i.id));
export const isBoardArchived = (id: string) => archivedBoardIds.has(id);
const editModules = import.meta.glob<{default:{entries:Record<string,ContentEdit>}}>('../data/onmam-edits.json',{eager:true});
const edits = Object.values(editModules)[0]?.default.entries ?? {};
const contentRecords = applyContentEdits(data.records,edits);
for(const group of groups) for(const item of group.children) {
 if(item.kind==='page'&&!contentRecords.some(record=>record.kind==='page'&&record.id===item.id)) contentRecords.push({key:`page-${item.id}`,kind:'page',id:item.id,boardId:null,boardName:null,group:group.name,title:item.name,author:null,date:null,sourceUrl:'',html:'<p>안내 내용을 준비하고 있습니다.</p>',images:[],files:[],embeds:[],unavailableFiles:0});
}
import { hiddenKeys } from './hidden-records';
// 사진·영상 원본은 저장소(GitHub)에 없다. 그래서 /onmam-assets/... 주소를
// 외부 저장소(별도 Pages 프로젝트 또는 R2) 주소로 바꿔 내보낸다.
// PUBLIC_ASSET_BASE 를 지정하면 그 주소를 쓰고, 없으면 기본 외부 저장소를 쓴다.
const configuredBase = String((import.meta.env.PUBLIC_ASSET_BASE as string | undefined) ?? '').trim();
const assetBase = (import.meta.env.DEV ? configuredBase : configuredBase || 'https://haein-assets.pages.dev').replace(/\/+$/, '');
const assetUrl = (value: string) => (assetBase && value.startsWith('/onmam-assets/') ? assetBase + value : value);
const assetHtml = (html: string) => (assetBase ? html.split('/onmam-assets/').join(assetBase + '/onmam-assets/') : html);
// Links to the old Onmam site are removed from displayed content so the site keeps working after Onmam is cancelled.
// The link text is kept as plain text.
const stripOnmamLinks = (html: string) => html.replace(/<a\b[^>]*\bhref=["']https?:\/\/[^"']*onmam\.com[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi, '$1');
// Post 55 (6572969) contains a copied block of the old Onmam site menu and an Onmam address in the text. Remove them.
const removeCopiedOnmamMenu = (html: string) => html
  .replace(/<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?해인교회 전체메뉴(?:(?!<\/a>)[\s\S])*?haein-church\.onmam\.com[\s\S]*?<\/a>/g, '')
  .replace(/밴드와 홈페이지 (?:<a [^>]*>)?http:\/\/haein-church\.onmam\.com\/m를(?:<\/a>)? 통해서/g, '밴드와 홈페이지를 통해서');
// 작성자 프로필 아이콘이 글 사진처럼 섞여 들어온 경우를 화면에서 제외한다(원본 파일은 그대로 둔다).
import { dropAvatarImages, isAvatarImage } from './avatar-filter';
export const records = contentRecords.filter(record=>!hiddenKeys.has(record.key)).map(record=>{
 const group=groups.find(group=>group.children.some(item=>item.kind===(record.kind==='page'?'page':'board')&&item.id===(record.boardId??record.id)));
 const item=group?.children.find(item=>item.kind===(record.kind==='page'?'page':'board')&&item.id===(record.boardId??record.id));
 return {...record,html:assetHtml(stripOnmamLinks(removeCopiedOnmamMenu(dropAvatarImages(record.html)))),images:(record.images??[]).filter(url=>!isAvatarImage(url)).map(assetUrl),files:(record.files??[]).map(file=>({...file,url:file.url?assetUrl(file.url):file.url})),group:group?.name??record.group,boardName:record.kind==='post'?(item?.name??record.boardName):record.boardName};
});
export const boards = groups.flatMap(g => g.children).filter(i => i.kind === 'board');
export const pages = records.filter(r => r.kind === 'page');
export const posts = records.filter(r => r.kind === 'post').sort((a,b) =>
  (b.date ?? '').localeCompare(a.date ?? '') || Number(b.id) - Number(a.id));
export const postsFor = (id: string) => posts.filter(p => p.boardId === id);
export const postUrl = (p: ArchiveRecord) => `/posts/${p.boardId}/${p.id}/`;
export const menuUrl = (item: MenuItem) => item.kind === 'page' ? `/church/${item.id}/` : `/boards/${item.id}/`;
