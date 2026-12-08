revoke select on public.discovery_profiles from anon;

alter policy discovery_profiles_select_active on public.discovery_profiles to authenticated;
