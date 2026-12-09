alter publication supabase_realtime add table public.conversations, public.relationships;

create table public.push_devices (
  installation uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  session_id uuid not null references auth.sessions on delete cascade,
  token text not null unique check (length(token) between 1 and 4096),
  unique (installation,user_id)
);
create index push_devices_user on public.push_devices(user_id);
create table public.push_deliveries (
  id bigint generated always as identity primary key,
  installation uuid not null,
  user_id uuid not null,
  conversation_id uuid not null references public.conversations on delete cascade,
  message_id uuid references public.messages on delete cascade,
  created_at timestamptz not null default now(),
  next_attempt timestamptz not null default now(),
  attempts integer not null default 0,
  foreign key (installation,user_id) references public.push_devices(installation,user_id) on delete cascade
);
create index push_deliveries_due on public.push_deliveries(next_attempt);
alter table public.push_devices enable row level security;
alter table public.push_deliveries enable row level security;
revoke all on public.push_devices, public.push_deliveries from public, anon, authenticated;
grant select,delete on public.push_devices, public.push_deliveries to service_role;

-- Installation IDs stay on the device. Replace a previous account binding before registering.
create function public.set_push_device(p_installation uuid,p_token text,p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_user then raise exception 'Account changed'; end if;
  if p_token is null then
    delete from public.push_devices where installation=p_installation and user_id=p_user;
    return;
  end if;
  delete from public.push_devices where (installation=p_installation and user_id<>p_user)
    or (token=p_token and installation<>p_installation);
  insert into public.push_devices(installation,user_id,session_id,token) values(p_installation,p_user,(auth.jwt()->>'session_id')::uuid,p_token)
    on conflict(installation) do update set token=excluded.token, session_id=excluded.session_id where push_devices.user_id=p_user;
end;
$$;
revoke all on function public.set_push_device(uuid,text,uuid) from public, anon;
grant execute on function public.set_push_device(uuid,text,uuid) to authenticated;

create function public.enqueue_chat_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  chat public.conversations;
  recipient uuid;
  message uuid;
begin
  if tg_table_name='messages' then
    select * into strict chat from public.conversations where id=new.conversation_id;
    recipient := case when new.sender_id=chat.user_id then chat.operator_user_id else chat.user_id end;
    message := new.id;
  else
    chat := new;
    recipient := chat.user_id;
  end if;
  insert into public.push_deliveries(installation,user_id,conversation_id,message_id)
    select installation,recipient,chat.id,message from public.push_devices where user_id=recipient;
  return new;
end;
$$;
revoke all on function public.enqueue_chat_notification() from public, anon, authenticated;
create trigger notify_message after insert on public.messages for each row execute function public.enqueue_chat_notification();
create trigger notify_match after insert on public.conversations for each row execute function public.enqueue_chat_notification();
create trigger notify_reopened_match after update on public.conversations for each row
  when (old.status <> 'open' and new.status='open') execute function public.enqueue_chat_notification();

-- Lease work atomically. A failed invocation becomes eligible again after backoff.
create function public.claim_push_deliveries()
returns table(id bigint, attempts integer, token text, user_id uuid, conversation_id uuid, message_id uuid)
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_deliveries q where q.created_at < now()-interval '1 day'
    or q.attempts>=10 and q.next_attempt<=now()
    or exists (select 1 from public.messages m where m.id=q.message_id and m.read_at is not null)
    or exists (select 1 from public.conversations c join public.relationships r on r.id=c.relationship_id
      where c.id=q.conversation_id and (c.status<>'open' or r.status<>'matched'));
  return query with due as (
    select q.id from public.push_deliveries q where q.next_attempt<=now()
    order by q.next_attempt,q.id limit 30 for update skip locked
  ), leased as (
    update public.push_deliveries q set attempts=q.attempts+1,
      next_attempt=now()+make_interval(secs=>least(3600,120*(1<<least(q.attempts,5))))
    from due where q.id=due.id returning q.*
  )
  select q.id,q.attempts,d.token,q.user_id,q.conversation_id,q.message_id from leased q
    join public.push_devices d on d.installation=q.installation and d.user_id=q.user_id;
end;
$$;
revoke all on function public.claim_push_deliveries() from public, anon, authenticated;
grant execute on function public.claim_push_deliveries() to service_role;
