import type { ArchiveRecord } from './onmam';
export interface ContentEdit {
 key:string;kind:'page'|'post';id:string;boardId:string|null;title:string;bodyText:string;date:string|null;hidden:boolean;
 addedFiles:{name:string;url:string}[];
 replaceBody?:boolean;
}
/**
 * 관리자 화면에서 "사진 빼기"를 하면 본문 끝에 <!--haein:drop=주소--> 표시를 남긴다.
 * 저장 함수가 정해진 항목만 보관하기 때문에, 별도 항목을 추가하려면 데이터베이스를 고쳐야 한다.
 * 그래서 이미 허용된 본문(bodyText)에 표시만 남기고, 내보낼 때 이 표시를 지우고 사진을 뺀다.
 */
const DROP_MARK=/<!--haein:drop=(.*?)-->/g;
export const parseDroppedImages=(text:string)=>{const out:string[]=[];String(text??'').replace(DROP_MARK,(_match,value)=>{out.push(String(value));return '';});return out;};
export const stripDroppedImages=(text:string)=>String(text??'').replace(/<!--haein:drop=(.*?)-->/g,'');
const removeDroppedImages=(html:string,dropped:Set<string>)=>{
 if(dropped.size===0)return html;
 return html.replace(/<img\b[^>]*>/gi,tag=>{const src=/src=["']([^"']+)["']/i.exec(tag)?.[1];return src&&dropped.has(src)?'':tag;});
};
export function applyContentEdits(original:ArchiveRecord[],entries:Record<string,ContentEdit>):ArchiveRecord[]{
 const merged=new Map(original.map(record=>[record.key,record]));
 for(const edit of Object.values(entries)){
  if(edit.hidden&&edit.kind==='post'){merged.delete(edit.key);continue;}
  const record=merged.get(edit.key);
  const dropped=new Set(parseDroppedImages(edit.bodyText));
  const bodyText=stripDroppedImages(edit.bodyText);
  const escape=(value:string)=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  // storage: 주소는 로그인한 관리자만 서명 주소로 바꿀 수 있으므로 정적 HTML에는 넣지 않는다.
  // (공개 화면에서는 live-content.ts 가 서명 주소로 바꿔 보여 준다.)
  const images=edit.addedFiles.filter(file=>!file.url.startsWith('storage:')&&/\.(jpe?g|png|webp|gif)$/i.test(file.url));
  const videos=edit.addedFiles.filter(file=>/\.mp4$/i.test(file.url)&&!file.url.startsWith('storage:')).map(file=>`<video controls preload="metadata" playsinline src="${escape(file.url)}" style="max-width:100%"></video>`).join('');
  const preserve=edit.replaceBody===false&&record;
  const keptImages=(record?.images??[]).filter(url=>!dropped.has(url));
  const body=preserve?removeDroppedImages(record.html,dropped):bodyText.split('\n').map(line=>`<p>${escape(line)||'&nbsp;'}</p>`).join('')+keptImages.map(url=>`<img src="${escape(url)}" alt="${escape(edit.title)}" loading="lazy"/>`).join('')+(record?.html.match(/<(video|audio)\b[^>]*>[\s\S]*?<\/\1>/gi)??[]).join('');
  merged.set(edit.key,{key:edit.key,kind:edit.kind,id:edit.id,boardId:edit.boardId,boardName:record?.boardName??null,group:record?.group??'',author:record?.author??'운영자',sourceUrl:record?.sourceUrl??'',embeds:record?.embeds??[],unavailableFiles:record?.unavailableFiles??0,
   title:edit.title,date:edit.date,html:body+images.map(file=>`<img src="${escape(file.url)}" alt="${escape(file.name)}" loading="lazy"/>`).join('')+videos,
   images:[...keptImages,...images.map(file=>file.url)],files:[...(record?.files??[]),...edit.addedFiles.filter(file=>!file.url.startsWith('storage:'))]});
 }
 return [...merged.values()];
}
