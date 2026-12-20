-- 2026-12-20 관리자 피드백: 부관리자로 승인된 사람을 주 관리자(마스터)로도 지정할 수 있게 한다.
-- 주 관리자만 다른 관리자를 주 관리자로 지정하거나 내릴 수 있다. 마지막 주 관리자는 내릴 수 없다.
begin;

create or replace function public.set_church_master(target uuid, make_master boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_church_master() then raise exception '주 관리자만 관리자 권한을 바꿀 수 있습니다.' using errcode='42501'; end if;
  if target is null then raise exception '대상을 찾지 못했습니다.'; end if;
  if make_master then
    if not exists(select 1 from private.church_admins where user_id = target) then
      raise exception '관리자로 등록된 계정만 주 관리자로 지정할 수 있습니다. 먼저 관리자로 추가해 주세요.';
    end if;
    update private.church_admins set is_master = true where user_id = target;
  else
    if target = auth.uid() then raise exception '본인은 주 관리자에서 내릴 수 없습니다.'; end if;
    if not exists(select 1 from private.church_admins where user_id = target and is_master) then return; end if;
    if (select count(*) from private.church_admins where is_master) <= 1 then
      raise exception '주 관리자는 최소 한 명은 있어야 합니다.';
    end if;
    update private.church_admins set is_master = false where user_id = target;
  end if;
end; $$;

revoke all on function public.set_church_master(uuid, boolean) from public, anon;
grant execute on function public.set_church_master(uuid, boolean) to authenticated;

commit;
