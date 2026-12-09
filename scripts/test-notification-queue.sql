-- Run against the migrated staging database. All fixtures and leases roll back.
begin;
do $$
declare
  member uuid := gen_random_uuid();
  partner uuid := gen_random_uuid();
  member_session uuid := gen_random_uuid();
  partner_session uuid := gen_random_uuid();
  handset uuid := gen_random_uuid();
  other_handset uuid := gen_random_uuid();
  relationship uuid := gen_random_uuid();
  chat uuid := gen_random_uuid();
  msg uuid := gen_random_uuid();
  leases integer;
begin
  if has_table_privilege('authenticated','public.push_devices','SELECT') or
     has_function_privilege('authenticated','public.claim_push_deliveries()','EXECUTE') then
    raise exception 'Private delivery data is exposed';
  end if;
  insert into auth.users(id) values(member),(partner);
  insert into auth.sessions(id,user_id) values(member_session,member),(partner_session,partner);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',member,'session_id',member_session)::text,true);
  perform public.set_push_device(handset,handset::text,member);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',partner,'session_id',partner_session)::text,true);
  perform public.set_push_device(other_handset,other_handset::text,partner);
  insert into public.relationships(id,user_id,operator_user_id,status,decided_at)
    values(relationship,member,partner,'matched',now());
  insert into public.conversations(id,relationship_id,user_id,operator_user_id)
    values(chat,relationship,member,partner);
  insert into public.messages(id,conversation_id,sender_id,body) values(msg,chat,member,'Test');
  if (select count(*) from public.push_deliveries where conversation_id=chat) <> 2
    or not exists(select from public.push_deliveries where installation=handset and message_id is null)
    or not exists(select from public.push_deliveries where installation=other_handset and message_id=msg) then
    raise exception 'Incorrect notification recipients';
  end if;
  select count(*) into leases from public.claim_push_deliveries() where conversation_id=chat;
  if leases <> 2 or exists(select from public.claim_push_deliveries() where conversation_id=chat) then
    raise exception 'Incorrect delivery lease';
  end if;
  update public.messages set read_at=now() where id=msg;
  perform public.claim_push_deliveries();
  if exists(select from public.push_deliveries where message_id=msg) then raise exception 'Read message still pending'; end if;
  perform public.set_push_device(other_handset,null,partner);
  if exists(select from public.push_devices where installation=other_handset) then raise exception 'Device still registered'; end if;
  delete from auth.sessions where id=member_session;
  if exists(select from public.push_deliveries where conversation_id=chat) then raise exception 'Signed-out device still queued'; end if;
end;
$$;
rollback;
