import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';

// 안내 페이지에 사진·문서를 올리고 저장한 뒤 방문객이 볼 수 있는지, 데이터베이스 경로 전체를 확인한다.
test('page upload: photo and link attachments save and become publicly readable',async()=>{
 const db=new PGlite();const admin='00000000-0000-4000-8000-000000000001';
 const actor=async(role,id='')=>{await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec(`set role ${role}`);};
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema public,auth,storage to anon,authenticated;
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
   create table storage.objects(id int primary key,bucket_id text,name text);
   alter table storage.objects enable row level security;grant select,insert,update,delete on storage.objects to anon,authenticated;`);
  for(const file of (await readdir('supabase/migrations')).filter(name=>name.endsWith('.sql')).sort())await db.exec(await readFile('supabase/migrations/'+file,'utf8'));
  await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[admin,'admin@example.invalid']);
  await db.query('insert into private.church_admins(user_id,is_master) values($1,true)',[admin]);
  await actor('authenticated',admin);
  const menus={groups:[{name:'해인교회소개',slug:'about',description:'',children:[{name:'비전',id:'4',kind:'page'}]}]};
  // 메뉴 개편 마이그레이션이 revision 을 올려 두므로 현재 값을 읽어서 저장한다.
  const current=(await db.query("select revision from public.church_cms_site where id='main'")).rows[0].revision;
  const revision=(await db.query("select public.save_church_site('menus',$1,$2) as revision",[menus,current])).rows[0].revision;
  const path=admin+'/00000000-0000-4000-8000-000000000009.jpg';
  await db.query("insert into storage.objects values(1,'church-media',$1)",[path]);
  await db.query("insert into public.church_cms_assets(object_path,owner_key,name,mime,bytes) values($1,'page-4','비전 사진.jpg','image/jpeg',1234)",[path]);
  const payload={key:'page-4',kind:'page',id:'4',boardId:null,title:'비전',date:'',bodyText:'',replaceBody:false,hidden:false,addedFiles:[
   {name:'비전 사진.jpg',url:'storage:'+path},
   {name:'비전 문서.pdf',url:'https://example.org/vision.pdf'}
  ]};
  await db.query('select public.save_church_content($1,$2,$3,false)',['page-4',payload,revision]);
  await actor('anon');
  assert.equal((await db.query('select * from storage.objects')).rows.length,1);
  const items=(await db.query("select public.read_church_content(array['page-4'],null) as items")).rows[0].items;
  assert.equal(items.length,1);assert.equal(items[0].addedFiles.length,2);assert.equal(items[0].title,'비전');
 }finally{await db.close();}
});
