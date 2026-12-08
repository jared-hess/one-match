insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-photos', 'member-photos', false, 10485760,
        array['image/jpeg', 'image/png', 'image/webp']);

create policy "members_upload_own_photos"
on storage.objects for insert to authenticated
with check (bucket_id = 'member-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "members_read_profile_photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'member-photos' and (
    (storage.foldername(name))[1] = (select auth.uid())::text or (
      (select public.is_operator()) and exists (
        select 1 from public.profiles p
        join public.relationships r on r.user_id = p.user_id
        where p.user_id::text = (storage.foldername(storage.objects.name))[1]
          and r.operator_user_id = (select auth.uid())
          and storage.objects.name = any(p.photo_urls)
      )
    )
  )
);

create policy "members_remove_own_photos"
on storage.objects for delete to authenticated
using (bucket_id = 'member-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
