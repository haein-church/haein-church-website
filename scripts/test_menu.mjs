import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// 2026-12-17 관리자 요청에 따른 메뉴 개편이 데이터에 반영됐는지 확인한다.
test('menu changes requested on 2026-12-17',()=>{
 const menu=JSON.parse(readFileSync('src/data/site-menu.json','utf8'));
 const g=slug=>menu.groups.find(group=>group.slug===slug);
 assert.equal(g('training').name,'교육·훈련');
 assert.deepEqual(g('training').children.filter(c=>c.visible!==false).map(c=>c.name),['새가족반','성경공부반','제자훈련반','사역훈련반']);
 assert.equal(g('groups').visible,false);
 assert.equal(g('departments').name,'부서·사랑방');
 assert.deepEqual(g('departments').children.filter(c=>c.visible!==false).map(c=>c.name),['교회학교','청년부','여신도회','남신도회','사랑방']);
 assert.equal(g('community').children.some(c=>c.name==='갤러리'&&c.visible!==false),false);
 const added=g('departments').children.at(-1);
 assert.equal(added.kind,'board');assert.match(added.id,/^local-[a-z0-9-]+$/);
 for(const group of menu.groups)for(const child of group.children)assert.equal(child.group,group.name);
});
