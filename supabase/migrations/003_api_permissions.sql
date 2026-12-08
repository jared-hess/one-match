-- Declare Data API privileges explicitly for projects without automatic grants.
revoke all on public.profiles, public.discovery_profiles, public.swipes,
  public.relationships, public.conversations, public.messages, public.operator_notes,
  public.deletion_requests from anon, authenticated;

grant select on public.discovery_profiles to anon;
grant select on public.profiles, public.discovery_profiles, public.swipes,
  public.relationships, public.conversations, public.messages, public.operator_notes,
  public.deletion_requests to authenticated;
grant insert, update on public.profiles, public.discovery_profiles to authenticated;
grant insert on public.messages, public.operator_notes to authenticated;
grant update (read_at) on public.messages to authenticated;
grant update on public.deletion_requests to authenticated;

-- Workflow mutations go through their RPCs. Policy helpers remain callable by RLS.
revoke execute on function public.record_swipe(uuid, text),
  public.operator_decide_relationship(uuid, text), public.ensure_conversation_for_match(uuid),
  public.request_deletion() from public, anon;
