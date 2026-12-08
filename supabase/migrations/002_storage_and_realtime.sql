insert into storage.buckets (id, name, public)
values ('discovery-profile-photos', 'discovery-profile-photos', true)
on conflict (id) do nothing;

create policy "discovery_photos_operator_insert"
on storage.objects for insert to authenticated
with check (bucket_id = 'discovery-profile-photos' and public.is_operator());

alter publication supabase_realtime add table public.messages;
