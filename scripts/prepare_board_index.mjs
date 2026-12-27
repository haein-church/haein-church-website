// 게시판별 보관 자료 색인을 만든다.
// 새 글(DB)과 보관 자료를 화면에서 합쳐 한 목록으로 페이지를 넘길 때 쓴다.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const root=process.cwd();
const data=JSON.parse(await readFile(resolve(root,'src/data/onmam.json'),'utf8'));
const menu=JSON.parse(await readFile(resolve(root,'src/data/site-menu.json'),'utf8'));
let hidden=[];
try{hidden=JSON.parse(await readFile(resolve(root,'src/data/hidden-records.json'),'utf8')).hidden??[];}catch{}
const hiddenSet=new Set(hidden);
// 작성자 프로필 사진(아이콘)은 글 사진이 아니므로 색인에서도 뺀다(src/lib/avatar-filter.ts와 같은 목록).
let avatarPaths=new Set();
try{avatarPaths=new Set((JSON.parse(await readFile(resolve(root,'src/data/avatar-images.json'),'utf8')).paths??[]).map(String));}catch{}
const assetBase=String(process.env.PUBLIC_ASSET_BASE??'').trim().replace(/\/+$/,'')||'https://haein-assets.pages.dev';
const assetUrl=value=>String(value??'').startsWith('/onmam-assets/')?assetBase+value:String(value??'');

const boardInfo=new Map();
for(const group of menu.groups??[])for(const item of group.children??[])if(item.kind==='board')boardInfo.set(String(item.id),{name:item.name,slug:group.slug});
const isMediaBoard=id=>{const info=boardInfo.get(id);const name=info?.name??'';const slug=info?.slug??'';return /(사진|갤러리|동영상|영상|찬양)/.test(name)||['29','31','38','53','61'].includes(id)||slug==='departments'||slug==='groups';};
const plain=html=>String(html??'').replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();

const posts=(data.records??[]).filter(record=>record.kind==='post'&&!hiddenSet.has(record.key));
const byBoard=new Map();
for(const post of posts){const id=String(post.boardId);if(!byBoard.has(id))byBoard.set(id,[]);byBoard.get(id).push(post);}
for(const list of byBoard.values())list.sort((a,b)=>(b.date??'').localeCompare(a.date??'')||Number(b.id)-Number(a.id));

// 보관 글이 없는 게시판도 빈 색인을 둔다(새 글만 있는 게시판에서도 합친 목록을 그리기 위함).
const allBoardIds=new Set([...boardInfo.keys(),...byBoard.keys()]);
let written=0;
for(const id of allBoardIds){
 const list=byBoard.get(id)??[];
 const media=isMediaBoard(id);
 const items=list.map(post=>{
  const base={key:post.key,title:post.title??'',date:post.date??'',href:`/posts/${post.boardId}/${post.id}/`};
  if(!media)return base;
  const files=post.files??[];
  const video=(files.find(file=>/\.(mp4|webm|mov|m4v|ogv)$/i.test(file.url??'')||/\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name??''))??{}).url??'';
  return {...base,images:(post.images??[]).filter(Boolean).filter(url=>!avatarPaths.has(url)).map(assetUrl),video:video?assetUrl(video):'',text:plain(post.html).slice(0,400)};
 });
 const dir=resolve(root,'public/boards',id);
 await mkdir(dir,{recursive:true});
 await writeFile(resolve(dir,'list.json'),JSON.stringify({board:id,items}));
 written++;
}
console.log(JSON.stringify({boardIndexes:written}));
