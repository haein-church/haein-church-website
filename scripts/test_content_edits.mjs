import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyContentEdits } from '../src/lib/content-edits.ts';
import { isImageMedia } from '../src/lib/media-kind.ts';
const original={key:'post-51-1',kind:'post',id:'1',boardId:'51',title:'원본',group:'교회소식',boardName:'주보',author:'운영자',date:'2026-11-01',sourceUrl:'https://haein-church.onmam.com/bbs/bbsView/51/1',html:'<table><tr><td>원본</td></tr></table><img src="/onmam-assets/photo.jpg"/><audio controls><source src="/onmam-assets/audio.mp3"/></audio>',images:['/onmam-assets/photo.jpg'],files:[{name:'원본.pdf',url:'/onmam-assets/original.pdf'}],embeds:['https://www.youtube.com/embed/test'],unavailableFiles:0};
test('image attachments are identified from MIME type, filename, or URL',()=>{
 assert.equal(isImageMedia({name:'예배안내.JPG',url:'storage:opaque-id',mime:'application/octet-stream'}),true);
 assert.equal(isImageMedia({name:'photo',url:'https://media.example/photo.webp?token=abc'}),true);
 assert.equal(isImageMedia({name:'document.pdf',url:'storage:opaque-id',mime:'application/pdf'}),false);
});
test('title edits preserve original formatting; body edits escape code and preserve media',()=>{
 const edit={...original,bodyText:'<script>alert(1)</script>',replaceBody:false,hidden:false,addedFiles:[]};
 const titleOnly=applyContentEdits([original],{[original.key]:{...edit,title:'새 제목'}})[0];
 assert.equal(titleOnly.html,original.html);assert.equal(titleOnly.title,'새 제목');
 const changed=applyContentEdits([original],{[original.key]:{...edit,replaceBody:true}})[0];
 assert.ok(changed.html.includes('&lt;script&gt;'));assert.ok(!changed.html.includes('<script>'));
 assert.ok(changed.html.includes('/onmam-assets/photo.jpg'));assert.ok(changed.html.includes('/onmam-assets/audio.mp3'));assert.deepEqual(changed.files,original.files);assert.deepEqual(changed.embeds,original.embeds);
 assert.equal(applyContentEdits([original],{[original.key]:{...edit,hidden:true}}).length,0);
 assert.deepEqual(applyContentEdits([original],{}),[original]);
});
test('storage attachments are not written into static html (live content signs them)',()=>{
 const edit={...original,bodyText:'',replaceBody:true,hidden:false,addedFiles:[{name:'새 사진.jpg',url:'storage:user/uuid.jpg'},{name:'문서.pdf',url:'storage:user/uuid.pdf'}]};
 const result=applyContentEdits([original],{[original.key]:edit})[0];
 assert.ok(!result.html.includes('storage:'));
 assert.ok(!JSON.stringify(result.files).includes('storage:'));
});
