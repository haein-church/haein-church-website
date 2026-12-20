-- 2026-12-20 관리자 피드백: 교육·훈련 하위 탭 이름 변경
--   제자훈련(20) -> 제자훈련반, 사역훈련(21) -> 사역훈련반
-- 메뉴(payload.menus)에서 해당 게시판 이름만 바꾸고 버전(revision)을 올린다.
begin;

update public.church_cms_site as s
set payload = jsonb_set(
      s.payload,
      '{menus,groups}',
      coalesce((
        select jsonb_agg(
                 case
                   when g->>'slug' = 'training' then
                     jsonb_set(g, '{children}', coalesce((
                       select jsonb_agg(
                                case c->>'id'
                                  when '20' then jsonb_set(c, '{name}', to_jsonb('제자훈련반'::text))
                                  when '21' then jsonb_set(c, '{name}', to_jsonb('사역훈련반'::text))
                                  else c
                                end
                                order by ord)
                       from jsonb_array_elements(g->'children') with ordinality as t(c, ord)
                     ), g->'children'))
                   else g
                 end
                 order by ord)
        from jsonb_array_elements(s.payload->'menus'->'groups') with ordinality as tg(g, ord)
      ), s.payload->'menus'->'groups')
    ),
    revision = s.revision + 1,
    updated_at = now()
where s.id = 'main';

commit;
