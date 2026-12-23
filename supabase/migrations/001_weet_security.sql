begin;

-- The shared profile remains readable by its owner. Billing and call counters
-- are written by trusted server code.
revoke insert, update, delete, truncate on public.profiles from public, anon, authenticated;
drop policy if exists "Users can update own profile" on public.profiles;
grant select, update on public.profiles to service_role;

revoke all on public.signal_rooms, public.signal_messages, public.reports
  from public, anon, authenticated, service_role;
do $$
declare
  seq_name text := pg_get_serial_sequence('public.signal_messages', 'id');
begin
  if seq_name is not null then
    execute format('revoke all on sequence %s from public, anon, authenticated, service_role', seq_name);
  end if;
end;
$$;

alter table public.signal_rooms
  add column expires_at timestamptz,
  add column reunion_a boolean not null default false,
  add column reunion_b boolean not null default false;

create index weet_room_wait_idx on public.signal_rooms (special_key, updated_at) where status = 'waiting';
create index weet_room_participant_a_idx on public.signal_rooms (user_a, status);
create index weet_room_participant_b_idx on public.signal_rooms (user_b, status);
create index weet_messages_recipient_idx on public.signal_messages (room_id, to_user, id);

create table public.weet_invites (
  token text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  partner_id uuid references auth.users(id) on delete cascade,
  source_room text unique,
  expires_at timestamptz not null
);
create index weet_invites_expiry_idx on public.weet_invites (expires_at);

create table public.weet_stripe_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null unique,
  synced_at timestamptz
);

alter table public.weet_invites enable row level security;
alter table public.weet_stripe_customers enable row level security;
revoke all on public.weet_invites, public.weet_stripe_customers from public, anon, authenticated;
grant select, insert, delete on public.weet_invites to service_role;
grant select, insert on public.weet_stripe_customers to service_role;

create function public.weet_match(
  actor_id uuid, action text, mood text, invite_token text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me public.profiles%rowtype;
  room public.signal_rooms%rowtype;
  invitation public.weet_invites%rowtype;
  my_tag text;
  my_key text;
  today text := to_char(now() at time zone 'Asia/Tokyo', 'YYYY-MM-DD');
  max_seconds integer;
begin
  perform pg_advisory_xact_lock(145008311, 1);

  if action = 'cancel' then
    delete from public.signal_rooms where status = 'waiting' and user_a = actor_id::text;
    with closed as (
      update public.signal_rooms set status = 'closed', updated_at = now()
      where status = 'matched' and actor_id::text in (user_a, user_b)
      returning id
    )
    delete from public.signal_messages m using closed where m.room_id = closed.id;
    return jsonb_build_object('status', 'closed');
  end if;

  select * into me from public.profiles where id = actor_id;
  if not found or me.is_banned is distinct from false then
    return jsonb_build_object('status', 'forbidden');
  end if;

  select * into room from public.signal_rooms
  where status = 'matched' and expires_at > now() and actor_id::text in (user_a, user_b)
  order by updated_at desc limit 1;
  if found then
    return jsonb_build_object('status', 'matched', 'roomId', room.id,
      'isInitiator', room.user_a = actor_id::text,
      'maxSeconds', extract(epoch from (room.expires_at - room.updated_at))::integer - 30, 'count', me.daily_calls_count, 'date', me.last_call_date);
  end if;

  if me.last_call_date = today and coalesce(me.daily_calls_count, 0) >=
    (case when me.is_pro then 120 else 25 end) then
    return jsonb_build_object('status', 'limit');
  end if;

  if invite_token is not null then
    select * into invitation from public.weet_invites where token = invite_token and expires_at > now();
    if not found or not exists (
      select 1 from public.profiles where id = invitation.owner_id and is_pro is true and is_banned is false
    ) or (invitation.partner_id is not null and actor_id not in (invitation.owner_id, invitation.partner_id)) then
      return jsonb_build_object('status', 'invalid_invite');
    end if;
    my_key := invite_token;
  end if;

  my_tag := case when me.is_pro and mood in ('chill', 'midnight', 'hobby') then mood else 'any' end;
  select r.* into room
  from public.signal_rooms r
  join public.profiles p on p.id::text = r.user_a
  where r.status = 'waiting' and r.updated_at > now() - interval '2 minutes'
    and r.user_a <> actor_id::text and p.is_banned is false
    and (p.last_call_date is distinct from today or coalesce(p.daily_calls_count, 0) < (case when p.is_pro then 120 else 25 end))
    and r.special_key is not distinct from my_key
    and (my_key is null or actor_id = invitation.owner_id or p.id = invitation.owner_id)
    and (my_key is null or invitation.partner_id is null or p.id in (invitation.owner_id, invitation.partner_id))
    and (my_key is not null or my_tag = 'any' or r.mood_tag = 'any' or r.mood_tag = my_tag)
    and not exists (select 1 from public.reports q where
      (q.reporter_id = actor_id and q.reported_id = p.id) or (q.reporter_id = p.id and q.reported_id = actor_id))
    and not exists (select 1 from public.signal_rooms active
      where active.status = 'matched' and active.expires_at > now() and r.user_a in (active.user_a, active.user_b))
  order by p.is_pro desc nulls last, r.created_at, r.id
  limit 1 for update of r;

  if found then
    select case when me.is_pro and p.is_pro then 600 else 150 end into max_seconds
    from public.profiles p where p.id::text = room.user_a;
    update public.signal_rooms
    set user_b = actor_id::text, status = 'matched', updated_at = now(),
        expires_at = now() + make_interval(secs => max_seconds + 30)
    where id = room.id;
    delete from public.signal_rooms
    where status = 'waiting' and user_a in (actor_id::text, room.user_a);

    update public.profiles
    set daily_calls_count = case when last_call_date = today then greatest(coalesce(daily_calls_count, 0), 0) + 1 else 1 end,
        last_call_date = today
    where id::text in (actor_id::text, room.user_a);
    select * into me from public.profiles where id = actor_id;
    return jsonb_build_object('status', 'matched', 'roomId', room.id, 'isInitiator', false, 'maxSeconds', max_seconds,
      'count', me.daily_calls_count, 'date', me.last_call_date);
  end if;

  select * into room from public.signal_rooms
  where status = 'waiting' and user_a = actor_id::text and special_key is not distinct from my_key
  order by created_at limit 1;
  if found then
    update public.signal_rooms set updated_at = now(), mood_tag = my_tag, is_pro = me.is_pro where id = room.id;
  else
    delete from public.signal_rooms where status = 'waiting' and user_a = actor_id::text;
    insert into public.signal_rooms(id, user_a, special_key, mood_tag, is_pro, status)
    values ('room_' || gen_random_uuid()::text, actor_id::text, my_key, my_tag, me.is_pro, 'waiting');
  end if;
  return jsonb_build_object('status', 'waiting');
end;
$$;

create function public.weet_room_action(
  actor_id uuid, room_id text, action text, message_type text, payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.signal_rooms%rowtype;
  other_user uuid;
  invite text;
  messages jsonb;
begin
  if action = 'report' then
    perform pg_advisory_xact_lock(145008311, 1);
  end if;
  select * into room from public.signal_rooms r
  where r.id = room_id and actor_id::text in (r.user_a, r.user_b)
  for update;
  if not found or room.user_b is null then
    return jsonb_build_object('status', 'closed', 'messages', '[]'::jsonb);
  end if;
  other_user := (case when room.user_a = actor_id::text then room.user_b else room.user_a end)::uuid;

  if action = 'report' and room.updated_at > now() - interval '15 minutes' then
    insert into public.reports(reporter_id, reported_id, reason)
    values (actor_id, other_user, payload #>> '{}')
    on conflict (reporter_id, reported_id) do nothing;
    update public.signal_rooms set status = 'closed', updated_at = now() where id = room.id;
    delete from public.signal_messages m where m.room_id = room.id;
    return jsonb_build_object('status', 'reported');
  end if;

  if room.status <> 'matched' or room.expires_at is null or room.expires_at <= now()
    or (select count(*) from public.profiles where id in (actor_id, other_user) and is_banned is false) <> 2
    or exists (select 1 from public.reports where
      (reporter_id = actor_id and reported_id = other_user) or (reporter_id = other_user and reported_id = actor_id))
  then
    if room.status = 'matched' then
      update public.signal_rooms set status = 'closed', updated_at = now() where id = room.id;
      delete from public.signal_messages m where m.room_id = room.id;
    end if;
    return jsonb_build_object('status', 'closed', 'messages', '[]'::jsonb);
  end if;

  if action = 'turn' then
    return jsonb_build_object('status', 'open');
  end if;

  if action = 'send' then
    if message_type = 'leave' then
      update public.signal_rooms set status = 'closed', updated_at = now() where id = room.id;
      delete from public.signal_messages m where m.room_id = room.id;
      return jsonb_build_object('status', 'closed');
    end if;
    if (message_type = 'offer' and room.user_a <> actor_id::text)
      or (message_type = 'answer' and room.user_b <> actor_id::text)
      or (select count(*) from public.signal_messages m where m.room_id = room.id and m.to_user = other_user::text) >= 100
    then
      return jsonb_build_object('status', 'invalid_message');
    end if;
    insert into public.signal_messages(room_id, to_user, from_user, type, data)
    values (room.id, other_user::text, actor_id::text, message_type, payload);
    return jsonb_build_object('status', 'open');
  end if;

  if action = 'agree' then
    if not exists (select 1 from public.profiles where id = actor_id and is_pro is true)
      or room.special_key is not null then
      return jsonb_build_object('status', 'forbidden');
    end if;
    update public.signal_rooms set
      reunion_a = case when room.user_a = actor_id::text then payload = 'true'::jsonb else reunion_a end,
      reunion_b = case when room.user_b = actor_id::text then payload = 'true'::jsonb else reunion_b end
    where id = room.id returning * into room;

    if room.reunion_a and room.reunion_b
      and (select count(*) from public.profiles where id in (actor_id, other_user) and is_pro is true) = 2 then
      insert into public.weet_invites(token, owner_id, partner_id, source_room, expires_at)
      values ('pass_' || replace(gen_random_uuid()::text, '-', ''), room.user_a::uuid, room.user_b::uuid,
        room.id, now() + interval '7 days')
      on conflict (source_room) do nothing;
    end if;
    return jsonb_build_object('status', 'open');
  end if;

  if action = 'poll' then
    with consumed as (
      delete from public.signal_messages m
      where m.id in (
        select pending.id from public.signal_messages pending
        where pending.room_id = room.id and pending.to_user = actor_id::text
        order by pending.id limit 50
      )
      returning m.id, m.type, m.data
    )
    select coalesce(jsonb_agg(jsonb_build_object('type', type, 'data', data) order by id), '[]'::jsonb)
    into messages from consumed;
    select token into invite from public.weet_invites where source_room = room.id and expires_at > now();
    return jsonb_build_object('status', 'open', 'messages', messages, 'reunionToken', invite,
      'partnerAgreed', case when room.user_a = actor_id::text then room.reunion_b else room.reunion_a end);
  end if;
  return jsonb_build_object('status', 'invalid_action');
end;
$$;

create function public.weet_sync_subscription(
  stripe_customer text, subscribed boolean, checked_at timestamptz
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid;
begin
  update public.weet_stripe_customers
  set synced_at = checked_at
  where customer_id = stripe_customer and (synced_at is null or synced_at < checked_at)
  returning user_id into owner_id;
  if found then
    update public.profiles set is_pro = subscribed where id = owner_id;
  end if;
end;
$$;
grant update (synced_at) on public.weet_stripe_customers to service_role;

revoke all on function public.weet_match(uuid, text, text, text),
  public.weet_room_action(uuid, text, text, text, jsonb),
  public.weet_sync_subscription(text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.weet_match(uuid, text, text, text),
  public.weet_room_action(uuid, text, text, text, jsonb),
  public.weet_sync_subscription(text, boolean, timestamptz) to service_role;

commit;
