import {membershipClient} from './membership';
import {resolveMediaUrl,type Slide} from './online-cms';
import {isImageMedia} from './media-kind';
import {applyLiveRecord} from './live-content';
import baseMenu from '../data/site-menu.json';
type Item={name:string;kind:'board'|'page';id:string;visible?:boolean};
type Group={name:string;slug:string;description:string;visible?:boolean;children:Item[]};
const node=<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string)=>{const element=document.createElement(tag);if(text!==undefined)element.textContent=text;return element;};
const originalGroups=new Set(baseMenu.groups.map(group=>group.slug));
const SARANG_HUB='local-a0e58663-aac1-417f-9a78-aac0609832e6';
function itemUrl(item:Item){if(item.kind==='board'&&item.id===SARANG_HUB)return '/sections/groups/';return /^\d+$/.test(item.id)?item.kind==='page'?`/church/${item.id}/`:`/boards/${item.id}/`:item.kind==='page'?'/content/?key='+encodeURIComponent('page-'+item.id):'/board/?id='+encodeURIComponent(item.id);}
function groupUrl(group:Group){return originalGroups.has(group.slug)?`/sections/${group.slug}/`:'/section/?id='+encodeURIComponent(group.slug);}
function safeLink(value:string){if(value.startsWith('/')&&!value.startsWith('//'))return value;try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}}
function postUrl(record:any){return /^\d+$/.test(record.id)?`/posts/${record.boardId}/${record.id}/`:'/content/?key='+encodeURIComponent(record.key);}
function navigation(groups:Group[]){const nav=document.getElementById('primary-menu');if(!nav)return;nav.replaceChildren();for(const group of groups.filter(group=>group.visible!==false)){
 const details=node('details');details.className='nav-group';const summary=node('summary',group.name);summary.append(node('span','⌄'));const submenu=node('div');submenu.className='submenu';const overview=node('a',group.name+' 전체보기 →');overview.href=groupUrl(group);overview.className='group-overview';submenu.append(overview);
 for(const item of group.children.filter(item=>item.visible!==false)){const link=node('a',item.name);link.href=itemUrl(item);submenu.append(link);}details.append(summary,submenu);details.addEventListener('toggle',()=>{if(details.open)nav.querySelectorAll('details').forEach(other=>{if(other!==details)other.open=false;});});details.addEventListener('keydown',event=>{if(event.key==='Escape'){details.open=false;summary.focus();}});nav.append(details);
 }}
async function media(target:HTMLElement,files:any[]){target.replaceChildren();for(const file of files??[]){const url=await resolveMediaUrl(file.url??'');if(!url)continue;const wrap=node('div');wrap.className='live-media';const mime=file.mime??'';
 if(isImageMedia(file)){const image=node('img');image.src=url;image.alt=file.name??'게시글 사진';image.loading='lazy';wrap.append(image);}
 else if(mime.startsWith('video/')||/\.mp4$/i.test(file.url)){const video=node('video');video.src=url;video.controls=true;video.preload='metadata';wrap.append(video);}
 else if(mime.startsWith('audio/')||/\.(mp3|m4a|wav)$/i.test(file.url)){const audio=node('audio');audio.src=url;audio.controls=true;audio.preload='metadata';wrap.append(audio);}
 else{const link=node('a',(file.name??'첨부파일')+' · 열기·다운로드 ↗');link.href=url;link.target='_blank';link.rel='noopener';wrap.append(link);}target.append(wrap);
 }}
async function slides(items:Slide[]){const container=document.getElementById('hero-slides');if(!container)return;const visible=items.filter(slide=>slide.active&&slide.url);if(!visible.length)return;const staticHero=document.querySelector<HTMLElement>('.hero-slider');if(staticHero){await renderStaticHero(staticHero,visible);return;}container.hidden=false;let index=0,renderId=0;
 const stage=node('div');stage.className='slide-stage';const caption=node('div');caption.className='slide-caption';const controls=node('div');controls.className='slide-controls';const previous=node('button','← 이전'),next=node('button','다음 →'),position=node('span');previous.type=next.type='button';controls.append(previous,position,next);container.replaceChildren(stage,caption,controls);
 async function show(){const id=++renderId;const slide=visible[index],url=await resolveMediaUrl(slide.url);if(id!==renderId||!url)return;const element=slide.type==='video'?node('video'):node('img');element.src=url;if(element instanceof HTMLVideoElement){element.controls=true;element.preload='metadata';element.playsInline=true;}else{element.alt=slide.title;element.loading=index===0?'eager':'lazy';}stage.replaceChildren(element);caption.replaceChildren(node('h2',slide.title));if(slide.description)caption.append(node('p',slide.description));const href=safeLink(slide.link??'');if(href){const link=node('a','자세히 보기 →');link.href=href;caption.append(link);}position.textContent=`${index+1} / ${visible.length}`;controls.hidden=visible.length<2;}
 previous.addEventListener('click',()=>{index=(index+visible.length-1)%visible.length;show();});next.addEventListener('click',()=>{index=(index+1)%visible.length;show();});await show();
}
function updateLists(records:any[]){for(const record of records){document.querySelectorAll<HTMLElement>('[data-post-key]').forEach(row=>{if(row.dataset.postKey!==record.key)return;if(record.hidden){row.hidden=true;return;}const title=row.querySelector('.title');if(title)title.textContent=record.title;const date=row.querySelector('.date');if(date)date.textContent=record.date??'';});}}
async function existingRecord(records:any[]){const main=document.querySelector<HTMLElement>('main[data-record-key]');if(!main)return;const record=records.find(record=>record.key===main.dataset.recordKey);if(!record)return;if(record.hidden){main.replaceChildren(node('p','현재 공개하지 않는 자료입니다.'));return;}
 // 본문·사진 반영은 live-content.ts 의 applyLiveRecord 하나만 사용한다(예전에는 페이지 스크립트와 둘 다 반영해 사진이 두 번 보였다).
 const body=main.querySelector<HTMLElement>('[data-record-body]');if(!body)return;
 const heading=document.getElementById('live-title')??main.querySelector('h1')??document.querySelector('.church-heading h1');
 await applyLiveRecord(record,heading as HTMLElement|null,body);
}
function postSort(records:any[]){return records.filter(record=>!record.hidden).sort((a,b)=>(b.date??'').localeCompare(a.date??'')||String(b.updatedAt??'').localeCompare(String(a.updatedAt??'')));}
async function liveTileList(records:any[],withCaption:boolean){const list=node('ul');list.className='live-tiles';for(const record of records){const item=node('li'),link=node('a');link.className='live-tile';link.href=postUrl(record);const thumb=node('span');thumb.className='live-thumb';const images=(record.addedFiles??[]).filter((file:any)=>isImageMedia(file));let first='';if(images.length){try{first=await resolveMediaUrl(images[0].url??'');}catch{first='';}}if(first){const img=node('img');img.src=first;img.alt=record.title??'';img.loading='lazy';thumb.append(img);}else{thumb.append(node('span','자료'));}link.append(thumb);if(images.length>1){const count=node('span',String(images.length));count.className='live-count';link.append(count);}if(withCaption){const caption=node('span',record.title+(record.date?' · '+record.date:''));caption.className='live-tile-title';link.append(caption);}item.append(link);list.append(item);}return list;}
function liveRowList(records:any[]){const ul=node('ul');ul.className='live-post-list';for(const record of records){const item=node('li'),link=node('a');link.href=postUrl(record);link.append(node('span',record.title),node('small',record.date??''));item.append(link);ul.append(item);}return ul;}
async function listPosts(target:HTMLElement,records:any[],heading=true){target.replaceChildren();const sorted=postSort(records);if(!sorted.length)return;if(heading)target.append(node('h2','새로 올라온 자료'));target.append(await liveTileList(sorted,true));}
// 게시판 한 곳 안에서는 새 글과 보관된 자료를 같은 방식으로 보여 준다.
// · 사진 타일 게시판: 새 글은 사진 타일로 만들어 맨 앞(첫 줄 왼쪽)에 넣는다. 타일에는 제목을 달지 않는다.
// · 목록 게시판: 새 글은 목록 줄로 만들어 보관된 글 목록 위에 최신순으로 쌓는다.
async function fillLiveBoard(board:HTMLElement,records:any[]){const sorted=postSort(records);if(!sorted.length)return;const view=board.querySelector<HTMLElement>('[data-board-view]');if(!view){const host=board.querySelector<HTMLElement>('[data-live-posts]');if(host)host.replaceChildren(liveRowList(sorted));return;}const grid=view.querySelector<HTMLElement>('[data-view-panel="grid"]');const list=view.querySelector<HTMLElement>('[data-view-panel="list"]');if(grid){grid.querySelectorAll('.empty').forEach(element=>element.remove());grid.prepend(await liveTileList(sorted,false));}if(list){list.querySelectorAll('.empty').forEach(element=>element.remove());list.prepend(liveRowList(sorted));}}
function updateArchiveCount(records:any[]){const board=document.querySelector<HTMLElement>('[data-live-board]');if(!board)return;const strong=board.querySelector('.board-meta strong');if(!strong)return;const id=board.dataset.liveBoard;const hiddenStatic=records.filter((record:any)=>record.hidden&&String(record.boardId)===id&&/^\d+$/.test(String(record.id??''))).length;const total=Number((strong.textContent??'').trim());if(hiddenStatic>0&&Number.isFinite(total))strong.textContent=String(Math.max(0,total-hiddenStatic));}
async function studyBoard(target:HTMLElement,records:any[]){const host=target.querySelector<HTMLElement>('[data-study-content]');if(!host)return;const id=target.dataset.studyBoard;const posts=postSort(records.filter((record:any)=>record.kind==='post'&&record.boardId===id));host.replaceChildren();for(const record of posts){const article=node('article');article.className='study-record';const files=node('div');article.append(files);await media(files,record.addedFiles??[]);if(record.bodyText){const body=node('div',record.bodyText);body.className='live-body';article.append(body);}host.append(article);}}
async function genericPages(records:any[],groups:Group[]){const query=new URLSearchParams(location.search);const generic=document.getElementById('online-record');if(generic){const key=query.get('key'),record=records.find(record=>record.key===key);generic.replaceChildren();if(!record||record.hidden){generic.append(node('p','공개된 자료를 찾지 못했습니다.'));return;}generic.append(node('h1',record.title),node('p',record.date??''));const body=node('div',record.bodyText??'');body.className='live-body';generic.append(body);const files=node('div');generic.append(files);await media(files,record.addedFiles);const back=node('a','← 게시판으로');back.href=record.kind==='post'?itemUrl({id:record.boardId,kind:'board',name:''}):'/';generic.append(back);}
 const board=document.getElementById('online-board');if(board){const id=query.get('id');if(id===SARANG_HUB){location.replace('/sections/groups/');return;}const item=groups.flatMap(group=>group.children).find(item=>item.kind==='board'&&item.id===id);board.querySelector('h1')!.textContent=item?.name??'게시판';await listPosts(board.querySelector('[data-live-posts]')!,records.filter(record=>record.boardId===id),false);}
 const section=document.getElementById('online-section');if(section){const group=groups.find(group=>group.slug===query.get('id'));section.replaceChildren();if(!group){section.append(node('p','메뉴를 찾지 못했습니다.'));return;}section.append(node('h1',group.name),node('p',group.description));for(const item of group.children.filter(item=>item.visible!==false)){const link=node('a',item.name+' →');link.href=itemUrl(item);link.className='live-menu-link';section.append(link);}}
}
function refreshPreviewLists(records:any[],groups:Group[]){
 const byKey=new Map(records.map((record:any)=>[record.key,record]));
 const boardName=(id:string)=>groups.flatMap(group=>group.children).find(item=>item.kind==='board'&&item.id===id)?.name??'';
 const isNew=(record:any)=>record.kind==='post'&&!/^\d+$/.test(String(record.id??''))&&!record.hidden;
 const applyEdits=(row:HTMLElement)=>{const record:any=byKey.get(row.dataset.postKey??'');if(record?.hidden)return false;if(record){const title=row.querySelector('.title');if(title&&record.title)title.textContent=record.title;const date=row.querySelector('.date');if(date&&record.date!==undefined)date.textContent=record.date??'';}return true;};
 const cloneRow=(template:HTMLElement,record:any,name:string)=>{const row=template.cloneNode(true) as HTMLElement;row.hidden=false;row.dataset.postKey=record.key;if(record.boardId)row.dataset.boardId=String(record.boardId);const link=row.querySelector('a');if(link)link.href=postUrl(record);const title=row.querySelector('.title');if(title)title.textContent=record.title??'';const date=row.querySelector('.date');if(date)date.textContent=record.date??'';const board=row.querySelector('.board');if(board&&name)board.textContent=name;return row;};
 const sortTrim=(items:{row:HTMLElement;date:string;order:number}[],limit:number)=>items.sort((a,b)=>b.date.localeCompare(a.date)||a.order-b.order).slice(0,Number.isFinite(limit)&&limit>0?limit:items.length).map(item=>item.row);
 // 게시판 하나만 보여 주는 미리보기(홈·주일설교 페이지)
 document.querySelectorAll<HTMLElement>('[data-board-preview]').forEach(container=>{
  const boardId=container.dataset.boardPreview??'';const limit=Number(container.dataset.previewLimit||4);
  const list=container.querySelector<HTMLElement>('ul.post-list');
  const staticRows=Array.from(container.querySelectorAll<HTMLElement>('li[data-post-key]'));
  const added=postSort(records.filter((record:any)=>record.kind==='post'&&String(record.boardId)===boardId&&isNew(record)));
  if(!list){if(added.length){const pending=container.querySelector('.pending');if(pending)pending.remove();container.append(liveRowList(added.slice(0,limit)));}return;}
  const template=staticRows[0]?.cloneNode(true) as HTMLElement|null;
  const items:{row:HTMLElement;date:string;order:number}[]=[];
  staticRows.forEach((row,index)=>{if(!applyEdits(row))return;items.push({row,date:(row.querySelector('.date')?.textContent??'').trim(),order:index});});
  let order=items.length;
  if(template)for(const record of added){items.push({row:cloneRow(template,record,record.boardName??boardName(boardId)),date:String(record.date??''),order:order++});}
  list.replaceChildren(...sortTrim(items,limit));
 });
 // 여러 게시판을 모아 보여 주는 '함께 나누는 이야기'(섹션 전체보기)
 document.querySelectorAll<HTMLElement>('[data-recent-posts]').forEach(container=>{
  const list=container.querySelector<HTMLElement>('ul.post-list');if(!list)return;
  const limit=Number(container.dataset.recentLimit||10);
  const boardIds=(container.dataset.recentBoards??'').split(',').filter(Boolean);
  const staticRows=Array.from(list.querySelectorAll<HTMLElement>('li[data-post-key]'));
  const template=staticRows[0]?.cloneNode(true) as HTMLElement|null;if(!template)return;
  const items:{row:HTMLElement;date:string;order:number}[]=[];
  staticRows.forEach((row,index)=>{if(!applyEdits(row))return;items.push({row,date:(row.querySelector('.date')?.textContent??'').trim(),order:index});});
  let order=items.length;
  for(const record of postSort(records.filter((record:any)=>isNew(record)&&boardIds.includes(String(record.boardId))))){items.push({row:cloneRow(template,record,boardName(String(record.boardId))),date:String(record.date??''),order:order++});}
  list.replaceChildren(...sortTrim(items,limit));
 });
}
async function refreshHomeMoments(records:any[],groups:Group[]){
 const box=document.querySelector<HTMLElement>('[data-home-moments]');if(!box)return;
 const cards=Array.from(box.querySelectorAll<HTMLElement>('a'));if(!cards.length)return;
 const boardId=box.dataset.homeMoments??'';
 const template=cards[0].cloneNode(true) as HTMLElement;
 const byKey=new Map(records.map((record:any)=>[record.key,record]));
 const items:{date:string;order:number;card:HTMLElement}[]=[];
 let order=0;
 for(const card of cards){
  const match=(card.getAttribute('href')??'').match(/^\/posts\/(\d+)\/(\d+)\/$/);if(!match)continue;
  const record:any=byKey.get(`post-${match[1]}-${match[2]}`);if(record?.hidden)continue;
  if(record){const title=card.querySelector('h3');if(title&&record.title)title.textContent=record.title;const time=card.querySelector('time');if(time&&record.date!==undefined){time.textContent=record.date??'';time.setAttribute('datetime',record.date??'');}}
  items.push({date:(card.querySelector('time')?.textContent??'').trim(),order:order++,card});
 }
 const added=postSort(records.filter((record:any)=>record.kind==='post'&&String(record.boardId)===boardId&&!/^\d+$/.test(String(record.id??''))&&!record.hidden));
 for(const record of added){
  const file=(record.addedFiles??[]).find((item:any)=>isImageMedia(item));if(!file)continue;
  const url=await resolveMediaUrl(file.url??'');if(!url)continue;
  const card=template.cloneNode(true) as HTMLElement;card.setAttribute('href',postUrl(record));
  const image=card.querySelector('img');if(image){image.src=url;image.alt='';}
  const label=card.querySelector('.moment-board');if(label)label.textContent=record.boardName??groups.flatMap(group=>group.children).find(item=>item.kind==='board'&&item.id===boardId)?.name??'';
  const title=card.querySelector('h3');if(title)title.textContent=record.title??'';
  const time=card.querySelector('time');if(time){time.textContent=record.date??'';time.setAttribute('datetime',record.date??'');}
  items.push({date:String(record.date??''),order:order++,card});
 }
 items.sort((a,b)=>b.date.localeCompare(a.date)||a.order-b.order);
 box.replaceChildren(...items.slice(0,3).map(item=>item.card));
}
const BOARD_PER_PAGE=15;
type BoardItem={key:string;title:string;date:string;href:string;images?:string[];video?:string;text?:string};
async function boardArchive(id:string):Promise<BoardItem[]|null>{
 try{const response=await fetch('/boards/'+encodeURIComponent(id)+'/list.json',{cache:'no-store'});if(!response.ok||!(response.headers.get('content-type')??'').includes('json'))return null;const data=await response.json();return Array.isArray(data.items)?data.items:[];}catch{return null;}
}
async function liveBoardItems(records:any[],id:string):Promise<BoardItem[]>{
 const posts=postSort(records.filter((record:any)=>record.kind==='post'&&String(record.boardId)===id&&!/^\d+$/.test(String(record.id??''))));
 const items:BoardItem[]=[];
 for(const record of posts){
  const images:string[]=[];let video='';
  for(const file of record.addedFiles??[]){
   if(isImageMedia(file)){const url=await resolveMediaUrl(file.url??'');if(url)images.push(url);}
   else if(!video&&(/^video\//.test(String(file.mime??''))||/\.(mp4|webm|mov)$/i.test(String(file.url??'')))){const url=await resolveMediaUrl(file.url??'');if(url)video=url;}
  }
  items.push({key:String(record.key),title:String(record.title??''),date:String(record.date??''),href:postUrl(record),images,video,text:String(record.bodyText??'').slice(0,400)});
 }
 return items;
}
// 게시판 목록 = 새 글(DB) + 보관 자료(빌드 색인). 한 페이지 15개로 숫자 페이지를 만들고,
// 페이지 번호를 누르면 자리를 옮기지 않고 같은 화면에서 목록만 바꿔 그린다.
// 사랑방 허브: 관리자가 사랑방 게시판에 올린 사진을 자르거나 바꾸지 않고 그대로(원래 비율) 보여 준다.
async function hubPhoto(board:HTMLElement,records:any[],id:string){
 const target=board.querySelector<HTMLElement>('[data-sarang-photo]');if(!target)return;
 for(const record of postSort(records.filter((item:any)=>item.kind==='post'&&String(item.boardId)===id))){
  const file=(record.addedFiles??[]).find((item:any)=>isImageMedia(item));if(!file)continue;
  const url=await resolveMediaUrl(file.url??'');if(!url)continue;
  const image=node('img');image.src=url;image.alt=record.title||'사랑방';image.loading='eager';image.decoding='async';
  target.replaceChildren(image);target.hidden=false;board.dataset.hasPhoto='true';return;
 }
}
async function paginateBoard(board:HTMLElement,records:any[]){
 const id=board.dataset.liveBoard??'';if(board.dataset.boardHub==='true'){await hubPhoto(board,records,id);return;}
 const page=Number(board.dataset.page||'1');
 const live=await liveBoardItems(records,id);
 if(page>1){if(live.length){const merged=Math.floor((live.length+(page-1)*BOARD_PER_PAGE)/BOARD_PER_PAGE)+1;if(merged!==page)location.replace('/boards/'+encodeURIComponent(id)+'/?page='+merged);}return;}
 if(!live.length)return;
 const archive=await boardArchive(id);if(archive===null&&board.dataset.boardHub!=='true')return;
 const items:BoardItem[]=[...live,...(archive??[])];
 const totalPages=Math.max(1,Math.ceil(items.length/BOARD_PER_PAGE));
 const view=board.querySelector<HTMLElement>('[data-board-view]');
 const gridPanel=view?.querySelector<HTMLElement>('[data-view-panel="grid"]')??null;
 const listPanel=view?.querySelector<HTMLElement>('[data-view-panel="list"]')??null;
 Array.from(board.querySelectorAll<HTMLElement>(':scope > ul.post-list, :scope > .empty, :scope > nav.pagination')).forEach(element=>{element.style.display='none';});
 const liveHost=board.querySelector<HTMLElement>(':scope > [data-live-posts]');if(liveHost)liveHost.style.display='none';
 let tilesHost:HTMLElement|null=null;let rowsHost:HTMLElement|null=null;
 if(view){
  if(gridPanel){
   const holder=gridPanel.querySelector<HTMLElement>('[data-post-grid]');
   const old=gridPanel.querySelector<HTMLElement>('ul.post-grid');if(old)old.style.display='none';
   if(holder){const host=node('div');host.className='board-tiles-host';holder.insertBefore(host,holder.querySelector('[data-lightbox]')??old??null);tilesHost=host;}
   else{tilesHost=gridPanel;}
  }
  if(listPanel){const oldList=listPanel.querySelector<HTMLElement>('ul.post-list');if(oldList)oldList.style.display='none';const host=node('div');listPanel.append(host);rowsHost=host;}
 }else{
  const host=node('div');const meta=board.querySelector<HTMLElement>(':scope > .board-meta');
  if(meta)meta.before(host);else board.append(host);rowsHost=host;
 }
 const pages=node('nav');pages.className='board-pages';pages.setAttribute('aria-label','게시판 페이지');
 if(view)view.after(pages);else rowsHost!.after(pages);
 const current=Math.max(1,Math.min(totalPages,Number(new URLSearchParams(location.search).get('page')||'1')));
 const render=async(target:number)=>{
  const slice=items.slice((target-1)*BOARD_PER_PAGE,target*BOARD_PER_PAGE);
  if(tilesHost){
   const ul=node('ul');ul.className='board-tiles';
   for(const item of slice){
    const li=node('li');li.dataset.postKey=item.key;
    const a=node('a');a.href=item.href;a.title=item.title;a.setAttribute('aria-label',item.title);
    a.dataset.tile='1';a.dataset.title=item.title;a.dataset.date=item.date;a.dataset.href=item.href;
    a.dataset.images=JSON.stringify(item.images??[]);a.dataset.video=item.video??'';a.dataset.text=item.text??'';
    const thumb=node('span');thumb.className='thumb';const images=item.images??[];
    if(images.length){const image=node('img');image.src=images[0];image.alt='';image.loading='lazy';image.decoding='async';thumb.append(image);}
    else if(item.video){const video=node('video');video.src=item.video+'#t=0.3';video.preload='metadata';video.muted=true;video.playsInline=true;video.setAttribute('aria-hidden','true');thumb.append(video);const play=node('span','▶');play.className='play';play.setAttribute('aria-hidden','true');thumb.append(play);}
    else{const none=node('span','자료');none.className='no-thumb';thumb.append(none);}
    if(images.length>1){const count=node('span',String(images.length));count.className='count';count.setAttribute('aria-hidden','true');thumb.append(count);}
    a.append(thumb);li.append(a);ul.append(li);
   }
   tilesHost.replaceChildren(ul);
  }
  if(rowsHost){
   const ul=node('ul');ul.className='board-rows';
   for(const item of slice){
    const li=node('li');li.dataset.postKey=item.key;
    const a=node('a');a.href=item.href;
    const title=node('span',item.title);title.className='title';
    const date=node('span',item.date);date.className='date';
    a.append(title,date);li.append(a);ul.append(li);
   }
   rowsHost.replaceChildren(ul);
  }
  pages.replaceChildren();
  const link=(label:string,to:number,active:boolean)=>{const a=node('a',label);a.href=to===1?location.pathname:location.pathname+'?page='+to;a.dataset.livePage=String(to);if(active)a.setAttribute('aria-current','page');return a;};
  if(target>1)pages.append(link('← 이전',target-1,false));
  const shown:number[]=[];for(let k=1;k<=totalPages;k++)if(k===1||k===totalPages||Math.abs(k-target)<=2)shown.push(k);
  shown.forEach((k,index)=>{if(index>0&&k-shown[index-1]>1){const gap=node('span','…');pages.append(gap);}pages.append(link(String(k),k,k===target));});
  if(target<totalPages)pages.append(link('다음 →',target+1,false));
  pages.hidden=totalPages<=1;
 };
 let shownPage=current;
 await render(shownPage);
 pages.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target.closest<HTMLAnchorElement>('a[data-live-page]'):null;if(!target)return;event.preventDefault();
  const next=Math.max(1,Math.min(totalPages,Number(target.dataset.livePage||'1')));if(next===shownPage)return;
  shownPage=next;history.pushState({page:next},'',next===1?location.pathname:location.pathname+'?page='+next);
  void render(next);window.scrollTo({top:Math.max(0,board.getBoundingClientRect().top+window.scrollY-16),behavior:'smooth'});
 });
 window.addEventListener('popstate',()=>{const next=Math.max(1,Math.min(totalPages,Number(new URLSearchParams(location.search).get('page')||'1')));if(next!==shownPage){shownPage=next;void render(next);}});
}
async function initialize(){const client=await membershipClient();if(!client){document.querySelectorAll('#online-record,#online-board,#online-section').forEach(element=>element.textContent='홈페이지 자료 연결을 준비 중입니다.');return;}
 try{const result=await client.from('church_cms_site').select('payload').eq('id','main').single();if(result.error)return;const settings=result.data.payload;const groups:Group[]=settings.menus?.groups?.length?settings.menus.groups:baseMenu.groups as Group[];navigation(groups);await slides(settings.slides??[]);
 const content=await client.rpc('read_church_content',{});if(content.error)return;const records=content.data??[];updateLists(records);updateArchiveCount(records);refreshPreviewLists(records,groups);await refreshHomeMoments(records,groups);await existingRecord(records);await genericPages(records,groups);
 const board=document.querySelector<HTMLElement>('[data-live-board]');if(board)await paginateBoard(board,records);
 const study=document.querySelector<HTMLElement>('[data-study-board]');if(study)await studyBoard(study,records);
 }catch{/* The preserved static archive remains readable during a temporary connection failure. */}
}
initialize();

// 관리자 슬라이드를 원래 대표 슬라이더(사진 가득 + 문구 옆) 화면에 채운다.
async function renderStaticHero(hero:HTMLElement,items:Slide[]){
  const track=hero.querySelector('.slider-track');
  const articles=Array.from(hero.querySelectorAll<HTMLElement>('.slide'));
  if(!track||!articles.length)return;
  // 관리자 슬라이드 수에 맞춰 슬라이드를 복제한다. 점(dot)은 HeroSlider 쪽 refreshSlides가 다시 만든다.
  while(articles.length<items.length){
    const clone=articles[0].cloneNode(true) as HTMLElement;
    clone.hidden=true;clone.classList.remove('is-active');delete clone.dataset.removed;
    track.appendChild(clone);articles.push(clone);
  }
  for(let i=0;i<articles.length;i++){
    const article=articles[i],item=items[i];
    if(!item){article.hidden=true;article.dataset.removed='true';continue;}
    article.hidden=i!==0;
    const img=article.querySelector<HTMLImageElement>('img.slide-art');
    if(img){const url=await resolveMediaUrl(item.url);if(url){img.src=url;article.style.setProperty('--art',`url("${url}")`);}img.alt=item.title||'대표 사진';}
    // 제목과 설명이 모두 비어 있으면 문구 영역을 없애고 사진만 보여준다.
    const hasTitle=Boolean((item.title??'').trim());
    const hasBody=Boolean((item.description??'').trim());
    article.classList.toggle('photo-only',!(hasTitle||hasBody));
    const quote=article.querySelector('blockquote.scripture');
    if(quote)quote.replaceChildren(...(item.description||'').split('\n').filter(line=>line.trim()).map(line=>{const span=document.createElement('span');span.textContent=line;return span;}));
    const ref=article.querySelector('.slide-ref');
    if(ref)ref.textContent=item.title??'';
  }
  hero.hidden=false;
  // 슬라이드 수가 바뀌었으니 점(dot)과 내부 상태를 다시 계산한다.
  (window as unknown as {__haeinHeroRefresh?:()=>void}).__haeinHeroRefresh?.();
}
