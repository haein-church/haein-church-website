-- 2026-12-17 메뉴 개편 SQL(20261217000100)이 menus 를 {"groups": [...]} 가 아니라 배열로 넣어
-- 구조가 어긋난 경우를 고친다. 배열이면 {"groups": [...]} 로 감싼다. 이미 올바르면 아무것도 바꾸지 않는다.
begin;

update public.church_cms_site
   set payload = jsonb_set(payload, '{menus}', jsonb_build_object('groups', payload->'menus')),
       revision = revision + 1,
       updated_at = now()
 where id = 'main'
   and jsonb_typeof(payload->'menus') = 'array';

commit;
