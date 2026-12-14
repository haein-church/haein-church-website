-- Keep the database constraint and Storage policy aligned with the CMS upload path.
begin;

alter table public.church_cms_assets
  drop constraint if exists church_cms_assets_object_path_check;
alter table public.church_cms_assets
  add constraint church_cms_assets_object_path_check
  check (object_path ~ '^(members|[a-f0-9-]+)/[a-f0-9-]+\.(jpg|jpeg|png|webp|gif|pdf|hwp|hwpx|doc|docx|xls|xlsx|ppt|pptx|zip|mp3|mp4|m4a|wav)$');

drop policy if exists church_media_members_upload on storage.objects;
create policy church_media_members_upload on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'church-media'
    and public.is_church_admin()
    and name ~ '^members/[a-f0-9-]+\.(jpg|jpeg|png|webp|gif|pdf|hwp|hwpx|doc|docx|xls|xlsx|ppt|pptx|zip|mp3|mp4|m4a|wav)$'
  );

commit;
