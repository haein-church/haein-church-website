-- 2026-12-27 회원 관리: 승인된 회원 퇴출, 부관리자 승격 (주 관리자 전용)
begin;

-- 1) 회원 상태에 'removed'(퇴출)를 추가한다.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.join_requests'::regclass and contype = 'c'
       and pg_get_constraintdef(oid) like '%status%'
  loop
    execute format('alter table public.join_requests drop constraint %I', c.conname);
  end loop;
  alter table public.join_requests
    add constraint join_requests_status_check check (status in ('pending','approved','rejected','removed'));
end $$;

-- 2) 승인된 회원을 부관리자로 승격한다 (주 관리자만).
create or replace function public.promote_church_member(target uuid) returns void
language plpgsql security definer set search_path='' as $$
declare member public.join_requests%rowtype;
begin
  if not public.is_church_master() then raise exception '주 관리자만 부관리자로 승격할 수 있습니다.' using errcode='42501'; end if;
  if target is null then raise exception '대상을 찾지 못했습니다.' using errcode='22023'; end if;
  select * into member from public.join_requests where user_id = target;
  if not found or member.status <> 'approved' then
    raise exception '승인된 회원만 부관리자로 승격할 수 있습니다.' using errcode='22023';
  end if;
  if exists(select 1 from private.church_admins where user_id = target) then
    raise exception '이미 관리자입니다.' using errcode='22023';
  end if;
  insert into private.church_admins(user_id, is_master) values (target, false);
end; $$;
revoke all on function public.promote_church_member(uuid) from public, anon;
grant execute on function public.promote_church_member(uuid) to authenticated;

-- 3) 회원을 퇴출한다 (주 관리자만). 승인 상태를 'removed'로 바꾸고, 부관리자였다면 관리자 권한도 함께 내린다.
create or replace function public.expel_church_member(target uuid) returns void
language plpgsql security definer set search_path='' as $$
declare member public.join_requests%rowtype;
begin
  if not public.is_church_master() then raise exception '주 관리자만 회원을 퇴출할 수 있습니다.' using errcode='42501'; end if;
  if target is null then raise exception '대상을 찾지 못했습니다.' using errcode='22023'; end if;
  if exists(select 1 from private.church_admins where user_id = target and is_master) then
    raise exception '주 관리자 계정은 퇴출할 수 없습니다. 관리자 관리에서 주 관리자 자리를 먼저 정리해 주세요.' using errcode='22023';
  end if;
  select * into member from public.join_requests where user_id = target for update;
  if not found then raise exception '가입 신청 기록이 없습니다.' using errcode='P0002'; end if;
  if member.status <> 'approved' then raise exception '승인된 회원만 퇴출할 수 있습니다.' using errcode='22023'; end if;
  update public.join_requests set status = 'removed', reviewed_at = now(), reviewed_by = auth.uid() where user_id = target;
  delete from private.church_admins where user_id = target and not is_master;
end; $$;
revoke all on function public.expel_church_member(uuid) from public, anon;
grant execute on function public.expel_church_member(uuid) to authenticated;

commit;
